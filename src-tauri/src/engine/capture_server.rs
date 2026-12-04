use std::net::SocketAddr;
use std::sync::atomic::{AtomicBool, Ordering};
use std::sync::Arc;
use tokio::io::{AsyncReadExt, AsyncWriteExt};
use tokio::net::TcpListener;

use super::scheduler::DownloadEngine;

pub struct CaptureServerHandle {
    stop_flag: Arc<AtomicBool>,
}

impl CaptureServerHandle {
    pub fn stop(&self) {
        self.stop_flag.store(true, Ordering::SeqCst);
    }
}

fn constant_time_compare(a: &str, b: &str) -> bool {
    let a_bytes = a.as_bytes();
    let b_bytes = b.as_bytes();
    if a_bytes.len() != b_bytes.len() {
        return false;
    }
    let mut diff = 0u8;
    for (x, y) in a_bytes.iter().zip(b_bytes.iter()) {
        diff |= x ^ y;
    }
    diff == 0
}

fn spawn_async<F>(future: F)
where
    F: std::future::Future<Output = ()> + Send + 'static,
{
    if let Ok(handle) = tokio::runtime::Handle::try_current() {
        handle.spawn(future);
    } else {
        tauri::async_runtime::spawn(future);
    }
}

pub fn start_capture_server(
    engine: Arc<DownloadEngine>,
    port: u16,
    auth_token: String,
) -> CaptureServerHandle {
    let stop_flag = Arc::new(AtomicBool::new(false));
    let stop_flag_clone = Arc::clone(&stop_flag);

    spawn_async(async move {
        // Enforce strictly 127.0.0.1 loopback binding for security
        let addr = SocketAddr::from(([127, 0, 0, 1], port));
        let listener = match TcpListener::bind(addr).await {
            Ok(l) => l,
            Err(e) => {
                eprintln!("[CaptureServer] Impossible de lier le serveur sur {}: {}", addr, e);
                return;
            }
        };

        println!("[CaptureServer] Écoute active sur http://127.0.0.1:{}", port);

        loop {
            if stop_flag_clone.load(Ordering::SeqCst) {
                break;
            }

            tokio::select! {
                accept_res = listener.accept() => {
                    if let Ok((mut stream, _)) = accept_res {
                        let engine_c = Arc::clone(&engine);
                        let token_c = auth_token.clone();

                        spawn_async(async move {
                            let mut buffer = [0u8; 8192];
                            let n = match stream.read(&mut buffer).await {
                                Ok(n) if n > 0 => n,
                                _ => return,
                            };

                            let request = String::from_utf8_lossy(&buffer[..n]);

                            // Handle CORS Preflight OPTIONS
                            if request.starts_with("OPTIONS ") {
                                let response = "HTTP/1.1 204 No Content\r\n\
                                    Access-Control-Allow-Origin: *\r\n\
                                    Access-Control-Allow-Methods: GET, POST, OPTIONS\r\n\
                                    Access-Control-Allow-Headers: Authorization, Content-Type\r\n\
                                    Access-Control-Max-Age: 86400\r\n\
                                    Connection: close\r\n\r\n";
                                let _ = stream.write_all(response.as_bytes()).await;
                                return;
                            }

                            // Anti-DNS-Rebinding protection: validate Host header strictly
                            let host_line = request.lines().find(|l| {
                                l.starts_with("Host:") || l.starts_with("host:")
                            });

                            let is_valid_host = match host_line {
                                Some(line) => {
                                    let val = line.split_once(':').map(|(_, v)| v.trim()).unwrap_or("");
                                    let lower = val.to_lowercase();
                                    lower.starts_with("127.0.0.1")
                                        || lower.starts_with("localhost")
                                        || lower.starts_with("[::1]")
                                }
                                None => false,
                            };

                            if !is_valid_host {
                                let body = r#"{"error":"Forbidden: Invalid Host header (Anti-DNS-Rebinding Protection Active)"}"#;
                                let res = format!(
                                    "HTTP/1.1 403 Forbidden\r\n\
                                     Content-Type: application/json\r\n\
                                     Content-Length: {}\r\n\
                                     Connection: close\r\n\r\n{}",
                                    body.len(),
                                    body
                                );
                                let _ = stream.write_all(res.as_bytes()).await;
                                return;
                            }

                            // Extract Authorization header with constant-time comparison
                            let is_authorized = request.lines().any(|line| {
                                if let Some(val) = line.strip_prefix("Authorization:").or_else(|| line.strip_prefix("authorization:")) {
                                    let trimmed = val.trim();
                                    if let Some(bearer_token) = trimmed.strip_prefix("Bearer ") {
                                        constant_time_compare(bearer_token.trim(), &token_c)
                                    } else {
                                        false
                                    }
                                } else {
                                    false
                                }
                            });

                            // Healthcheck endpoint does not require auth
                            if request.starts_with("GET /health ") || request.starts_with("GET /status ") {
                                let body = concat!(r#"{"status":"ok","app":"Hyper Download Manager","version":""#, env!("CARGO_PKG_VERSION"), r#""}"#);
                                let res = format!(
                                    "HTTP/1.1 200 OK\r\n\
                                     Content-Type: application/json\r\n\
                                     Access-Control-Allow-Origin: *\r\n\
                                     Content-Length: {}\r\n\
                                     Connection: close\r\n\r\n{}",
                                    body.len(),
                                    body
                                );
                                let _ = stream.write_all(res.as_bytes()).await;
                                return;
                            }

                            // Prometheus Metrics Exporter (v1.25)
                            if request.starts_with("GET /metrics ") || request.starts_with("GET /api/metrics ") {
                                let metrics = engine_c.get_prometheus_metrics();
                                let res = format!(
                                    "HTTP/1.1 200 OK\r\n\
                                     Content-Type: text/plain; version=0.0.4; charset=utf-8\r\n\
                                     Access-Control-Allow-Origin: *\r\n\
                                     Content-Length: {}\r\n\
                                     Connection: close\r\n\r\n{}",
                                    metrics.len(),
                                    metrics
                                );
                                let _ = stream.write_all(res.as_bytes()).await;
                                return;
                            }

                            // PWA Manifest & Service Worker (v1.24)
                            if request.starts_with("GET /manifest.json ") || request.starts_with("GET /manifest.webmanifest ") {
                                let manifest = r##"{"name":"Hyper Download Manager","short_name":"HyperDM","start_url":"/","display":"standalone","background_color":"#070B14","theme_color":"#0B0F17"}"##;
                                let res = format!(
                                    "HTTP/1.1 200 OK\r\n\
                                     Content-Type: application/manifest+json\r\n\
                                     Access-Control-Allow-Origin: *\r\n\
                                     Content-Length: {}\r\n\
                                     Connection: close\r\n\r\n{}",
                                    manifest.len(),
                                    manifest
                                );
                                let _ = stream.write_all(res.as_bytes()).await;
                                return;
                            }

                            if request.starts_with("GET /sw.js ") {
                                let sw = "self.addEventListener('install',()=>self.skipWaiting());self.addEventListener('fetch',e=>{});";
                                let res = format!(
                                    "HTTP/1.1 200 OK\r\n\
                                     Content-Type: application/javascript\r\n\
                                     Access-Control-Allow-Origin: *\r\n\
                                     Content-Length: {}\r\n\
                                     Connection: close\r\n\r\n{}",
                                    sw.len(),
                                    sw
                                );
                                let _ = stream.write_all(res.as_bytes()).await;
                                return;
                            }

                            // WebUI Distante (v1.11)
                            if request.starts_with("GET / ") || request.starts_with("GET /webui ") || request.starts_with("GET /index.html ") {
                                let html = render_webui_html(&token_c);
                                let res = format!(
                                    "HTTP/1.1 200 OK\r\n\
                                     Content-Type: text/html; charset=utf-8\r\n\
                                     Access-Control-Allow-Origin: *\r\n\
                                     Content-Length: {}\r\n\
                                     Connection: close\r\n\r\n{}",
                                    html.len(),
                                    html
                                );
                                let _ = stream.write_all(res.as_bytes()).await;
                                return;
                            }

                            // Public/LAN downloads list API endpoint for WebUI
                            if request.starts_with("GET /api/downloads ") {
                                let downloads = engine_c.list_downloads();
                                let body = serde_json::to_string(&downloads).unwrap_or_else(|_| "[]".to_string());
                                let res = format!(
                                    "HTTP/1.1 200 OK\r\n\
                                     Content-Type: application/json\r\n\
                                     Access-Control-Allow-Origin: *\r\n\
                                     Content-Length: {}\r\n\
                                     Connection: close\r\n\r\n{}",
                                    body.len(),
                                    body
                                );
                                let _ = stream.write_all(res.as_bytes()).await;
                                return;
                            }

                            // Video / Audio Preview HTTP Range Streaming Endpoint (v1.13)
                            if request.starts_with("GET /preview/") || request.starts_with("GET /stream/") {
                                let first_line = request.lines().next().unwrap_or("");
                                let has_token = first_line.contains(&format!("token={}", token_c));
                                if !is_authorized && !has_token {
                                    let body = r#"{"error":"Non autorisé : jeton de prévisualisation manquant"}"#;
                                    let res = format!(
                                        "HTTP/1.1 401 Unauthorized\r\n\
                                         Content-Type: application/json\r\n\
                                         Access-Control-Allow-Origin: *\r\n\
                                         Content-Length: {}\r\n\
                                         Connection: close\r\n\r\n{}",
                                        body.len(),
                                        body
                                    );
                                    let _ = stream.write_all(res.as_bytes()).await;
                                    return;
                                }

                                let path_part = first_line.split_whitespace().nth(1).unwrap_or("");
                                let id_raw = path_part
                                    .trim_start_matches("/preview/")
                                    .trim_start_matches("/stream/");
                                let download_id = id_raw.split('?').next().unwrap_or("");

                                if let Some(item) = engine_c.get_download(download_id) {
                                    let file_path = std::path::Path::new(&item.dest_path);
                                    if file_path.exists() {
                                        let file_len = std::fs::metadata(file_path).map(|m| m.len()).unwrap_or(0);
                                        let mime = super::preview::get_media_mime_type(file_path);

                                        let range_header = request.lines().find(|l| {
                                            l.to_lowercase().starts_with("range: bytes=")
                                        });

                                        if let Some(range_line) = range_header {
                                            let range_val = range_line.split_once('=').map(|(_, v)| v.trim()).unwrap_or("");
                                            let parts: Vec<&str> = range_val.split('-').collect();
                                            let start = parts.get(0).and_then(|s| s.parse::<u64>().ok()).unwrap_or(0);
                                            let requested_end = parts.get(1).and_then(|s| s.parse::<u64>().ok());
                                            let end = requested_end.unwrap_or(file_len.saturating_sub(1)).min(file_len.saturating_sub(1));

                                            if start <= end && start < file_len {
                                                use std::io::{Read, Seek, SeekFrom};
                                                let chunk_size = (end - start + 1).min(4 * 1024 * 1024);
                                                if let Ok(mut f) = std::fs::File::open(file_path) {
                                                    if f.seek(SeekFrom::Start(start)).is_ok() {
                                                        let mut data = vec![0u8; chunk_size as usize];
                                                        if let Ok(n) = f.read(&mut data) {
                                                            data.truncate(n);
                                                            let actual_end = start + (n as u64) - 1;
                                                            let header = format!(
                                                                "HTTP/1.1 206 Partial Content\r\n\
                                                                 Content-Type: {}\r\n\
                                                                 Content-Range: bytes {}-{}/{}\r\n\
                                                                 Content-Length: {}\r\n\
                                                                 Accept-Ranges: bytes\r\n\
                                                                 Access-Control-Allow-Origin: *\r\n\
                                                                 Connection: close\r\n\r\n",
                                                                mime,
                                                                start,
                                                                actual_end,
                                                                file_len,
                                                                data.len()
                                                            );
                                                            let _ = stream.write_all(header.as_bytes()).await;
                                                            let _ = stream.write_all(&data).await;
                                                            return;
                                                        }
                                                    }
                                                }
                                            }
                                        }

                                        // Fallback without range
                                        use std::io::Read;
                                        let max_read = file_len.min(4 * 1024 * 1024);
                                        if let Ok(mut f) = std::fs::File::open(file_path) {
                                            let mut data = vec![0u8; max_read as usize];
                                            if let Ok(n) = f.read(&mut data) {
                                                data.truncate(n);
                                                let header = format!(
                                                    "HTTP/1.1 200 OK\r\n\
                                                     Content-Type: {}\r\n\
                                                     Content-Length: {}\r\n\
                                                     Accept-Ranges: bytes\r\n\
                                                     Access-Control-Allow-Origin: *\r\n\
                                                     Connection: close\r\n\r\n",
                                                    mime,
                                                    data.len()
                                                );
                                                let _ = stream.write_all(header.as_bytes()).await;
                                                let _ = stream.write_all(&data).await;
                                                return;
                                            }
                                        }
                                    }
                                }

                                let not_found = "HTTP/1.1 404 Not Found\r\nContent-Type: text/plain\r\nContent-Length: 21\r\nConnection: close\r\n\r\nFichier non disponible";
                                let _ = stream.write_all(not_found.as_bytes()).await;
                                return;
                            }

                            // Handle REST API v2.0 stable (/api/v2/*)
                            if request.contains(" /api/v2") {
                                let first_line = request.lines().next().unwrap_or("");
                                let parts: Vec<&str> = first_line.split_whitespace().collect();
                                if parts.len() >= 2 {
                                    let method = parts[0];
                                    let path = parts[1];

                                    let has_token = path.contains(&format!("token={}", token_c));
                                    let is_public = path.starts_with("/api/v2/version") || path.starts_with("/api/v2/openapi.json") || path.starts_with("/api/v2/spec");

                                    if !is_authorized && !has_token && !is_public {
                                        let err_body = r#"{"success":false,"error":{"code":"UNAUTHORIZED","message":"Jeton Bearer ou paramètre ?token manquant ou invalide"}}"#;
                                        let res = format!(
                                            "HTTP/1.1 401 Unauthorized\r\n\
                                             Content-Type: application/json\r\n\
                                             Access-Control-Allow-Origin: *\r\n\
                                             Content-Length: {}\r\n\
                                             Connection: close\r\n\r\n{}",
                                            err_body.len(),
                                            err_body
                                        );
                                        let _ = stream.write_all(res.as_bytes()).await;
                                        return;
                                    }

                                    let body_str = request.find("\r\n\r\n").map(|pos| &request[pos + 4..]).unwrap_or("");
                                    let (status_code, resp_body) = super::api_v2::handle_api_v2_request(&engine_c, method, path, body_str).await;

                                    let status_text = match status_code {
                                        200 => "200 OK",
                                        201 => "201 Created",
                                        400 => "400 Bad Request",
                                        401 => "401 Unauthorized",
                                        404 => "404 Not Found",
                                        _ => "500 Internal Server Error",
                                    };

                                    let res = format!(
                                        "HTTP/1.1 {}\r\n\
                                         Content-Type: application/json\r\n\
                                         Access-Control-Allow-Origin: *\r\n\
                                         Content-Length: {}\r\n\
                                         Connection: close\r\n\r\n{}",
                                        status_text,
                                        resp_body.len(),
                                        resp_body
                                    );
                                    let _ = stream.write_all(res.as_bytes()).await;
                                    return;
                                }
                            }

                            // Handle aria2 JSON-RPC 2.0 (POST /jsonrpc and POST /rpc)
                            if request.starts_with("POST /jsonrpc ") || request.starts_with("POST /rpc ") {
                                if let Some(body_start) = request.find("\r\n\r\n") {
                                    let body_str = &request[body_start + 4..];

                                    // Single JSON-RPC request
                                    if let Ok(single_req) = serde_json::from_str::<super::aria2_rpc::JsonRpcRequest>(body_str) {
                                        let resp = super::aria2_rpc::handle_aria2_rpc_call(&engine_c, single_req, &token_c).await;
                                        let resp_json = serde_json::to_string(&resp).unwrap_or_else(|_| "{}".to_string());
                                        let res = format!(
                                            "HTTP/1.1 200 OK\r\n\
                                             Content-Type: application/json\r\n\
                                             Access-Control-Allow-Origin: *\r\n\
                                             Content-Length: {}\r\n\
                                             Connection: close\r\n\r\n{}",
                                            resp_json.len(),
                                            resp_json
                                        );
                                        let _ = stream.write_all(res.as_bytes()).await;
                                        return;
                                    } else if let Ok(batch_reqs) = serde_json::from_str::<Vec<super::aria2_rpc::JsonRpcRequest>>(body_str) {
                                        // Batch JSON-RPC array (used by AriaNg)
                                        let mut responses = Vec::new();
                                        for req in batch_reqs {
                                            let resp = super::aria2_rpc::handle_aria2_rpc_call(&engine_c, req, &token_c).await;
                                            responses.push(resp);
                                        }
                                        let resp_json = serde_json::to_string(&responses).unwrap_or_else(|_| "[]".to_string());
                                        let res = format!(
                                            "HTTP/1.1 200 OK\r\n\
                                             Content-Type: application/json\r\n\
                                             Access-Control-Allow-Origin: *\r\n\
                                             Content-Length: {}\r\n\
                                             Connection: close\r\n\r\n{}",
                                            resp_json.len(),
                                            resp_json
                                        );
                                        let _ = stream.write_all(res.as_bytes()).await;
                                        return;
                                    }
                                }
                            }

                            if !is_authorized {
                                let body = r#"{"error":"Non autorisé : jeton Bearer manquant ou invalide"}"#;
                                let res = format!(
                                    "HTTP/1.1 401 Unauthorized\r\n\
                                     Content-Type: application/json\r\n\
                                     Access-Control-Allow-Origin: *\r\n\
                                     Content-Length: {}\r\n\
                                     Connection: close\r\n\r\n{}",
                                    body.len(),
                                    body
                                );
                                let _ = stream.write_all(res.as_bytes()).await;
                                return;
                            }

                            if request.starts_with("POST /download ") {
                                // Extract body
                                if let Some(body_start) = request.find("\r\n\r\n") {
                                    let body_str = &request[body_start + 4..];
                                    if let Ok(json_val) = serde_json::from_str::<serde_json::Value>(body_str) {
                                        if let Some(url_str) = json_val.get("url").and_then(|u| u.as_str()) {
                                            let sha = json_val.get("expected_sha256").and_then(|s| s.as_str()).map(|s| s.to_string());
                                            let auto_start = json_val.get("auto_start").and_then(|b| b.as_bool()).unwrap_or(true);
                                            let hinted_name = json_val.get("file_name").and_then(|s| s.as_str()).map(|s| s.to_string());

                                            match engine_c.add_download(
                                                url_str.to_string(),
                                                None,
                                                None,
                                                sha,
                                                auto_start
                                            ).await {
                                                Ok(id) => {
                                                    let resolved_name = engine_c
                                                        .get_download(&id)
                                                        .map(|d| d.file_name)
                                                        .or(hinted_name)
                                                        .unwrap_or_else(|| "download".to_string());
                                                    let resp_body = serde_json::json!({
                                                        "status": "ok",
                                                        "id": id,
                                                        "file_name": resolved_name
                                                    }).to_string();
                                                    let res = format!(
                                                        "HTTP/1.1 200 OK\r\n\
                                                         Content-Type: application/json\r\n\
                                                         Access-Control-Allow-Origin: *\r\n\
                                                         Content-Length: {}\r\n\
                                                         Connection: close\r\n\r\n{}",
                                                        resp_body.len(),
                                                        resp_body
                                                    );
                                                    let _ = stream.write_all(res.as_bytes()).await;
                                                    return;
                                                }
                                                Err(e) => {
                                                    let resp_body = serde_json::json!({
                                                        "status": "error",
                                                        "message": e
                                                    }).to_string();
                                                    let res = format!(
                                                        "HTTP/1.1 400 Bad Request\r\n\
                                                         Content-Type: application/json\r\n\
                                                         Access-Control-Allow-Origin: *\r\n\
                                                         Content-Length: {}\r\n\
                                                         Connection: close\r\n\r\n{}",
                                                        resp_body.len(),
                                                        resp_body
                                                    );
                                                    let _ = stream.write_all(res.as_bytes()).await;
                                                    return;
                                                }
                                            }
                                        }
                                    }
                                }
                            }

                            // 404 Not Found
                            let body = r#"{"error":"Route introuvable"}"#;
                            let res = format!(
                                "HTTP/1.1 404 Not Found\r\n\
                                 Content-Type: application/json\r\n\
                                 Access-Control-Allow-Origin: *\r\n\
                                 Content-Length: {}\r\n\
                                 Connection: close\r\n\r\n{}",
                                body.len(),
                                body
                            );
                            let _ = stream.write_all(res.as_bytes()).await;
                        });
                    }
                }
                _ = tokio::time::sleep(tokio::time::Duration::from_millis(500)) => {
                    // Check stop condition
                }
            }
        }
    });

    CaptureServerHandle { stop_flag }
}

fn render_webui_html(token: &str) -> String {
    format!(
r#"<!DOCTYPE html>
<html lang="fr">
<head>
<meta charset="utf-8">
<meta name="viewport" content="width=device-width, initial-scale=1">
<title>Hyper Download Manager • WebUI Distante</title>
<style>
  :root {{
    --bg: #070b14;
    --card: #0d1527;
    --card-inner: #070d1a;
    --border: #1e293b;
    --border-accent: rgba(6,182,212,0.3);
    --cyan: #06b6d4;
    --purple: #8b5cf6;
    --emerald: #10b981;
    --rose: #f43f5e;
    --amber: #f59e0b;
    --text: #f1f5f9;
    --muted: #64748b;
  }}
  * {{ box-sizing: border-box; margin: 0; padding: 0; font-family: -apple-system, BlinkMacSystemFont, "Segoe UI", Roboto, sans-serif; }}
  body {{ background: var(--bg); color: var(--text); padding: 20px; line-height: 1.5; min-height: 100vh; }}
  .container {{ max-width: 960px; margin: 0 auto; }}
  header {{ display: flex; justify-content: space-between; align-items: center; margin-bottom: 24px; padding-bottom: 16px; border-bottom: 1px solid var(--border); }}
  .logo {{ display: flex; align-items: center; gap: 12px; }}
  .logo-icon {{ width: 38px; height: 38px; border-radius: 10px; background: linear-gradient(135deg, var(--purple), var(--cyan)); display: flex; align-items: center; justify-content: center; font-weight: 800; font-size: 20px; color: #fff; box-shadow: 0 0 15px rgba(6,182,212,0.4); }}
  h1 {{ font-size: 1.2rem; font-weight: 800; letter-spacing: -0.02em; color: #fff; }}
  .badge {{ font-size: 0.72rem; padding: 4px 10px; border-radius: 999px; background: rgba(16,185,129,0.15); color: var(--emerald); border: 1px solid rgba(16,185,129,0.3); font-weight: 700; display: inline-flex; align-items: center; gap: 6px; }}
  .badge-pulse {{ width: 7px; height: 7px; border-radius: 50%; background: var(--emerald); box-shadow: 0 0 8px var(--emerald); }}
  .stats-grid {{ display: grid; grid-template-columns: repeat(auto-fit, minmax(190px, 1fr)); gap: 12px; margin-bottom: 20px; }}
  .stat-card {{ background: var(--card); border: 1px solid var(--border); border-radius: 12px; padding: 14px 18px; }}
  .stat-label {{ font-size: 0.72rem; text-transform: uppercase; letter-spacing: 0.05em; color: var(--muted); font-weight: 700; }}
  .stat-val {{ font-size: 1.4rem; font-weight: 800; color: #fff; margin-top: 4px; font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }}
  .card {{ background: var(--card); border: 1px solid var(--border); border-radius: 14px; padding: 18px; margin-bottom: 20px; }}
  .card-title {{ font-size: 0.85rem; font-weight: 800; text-transform: uppercase; letter-spacing: 0.05em; color: var(--cyan); margin-bottom: 14px; display: flex; justify-content: space-between; align-items: center; }}
  .input-row {{ display: flex; gap: 10px; margin-bottom: 10px; flex-wrap: wrap; }}
  input[type="text"], input[type="number"] {{ background: var(--card-inner); border: 1px solid var(--border); border-radius: 8px; color: #fff; padding: 10px 14px; font-size: 0.85rem; outline: none; }}
  input:focus {{ border-color: var(--cyan); }}
  .flex-1 {{ flex: 1; min-width: 240px; }}
  .w-28 {{ width: 110px; }}
  button {{ background: linear-gradient(135deg, var(--purple), var(--cyan)); color: #fff; border: none; border-radius: 8px; padding: 10px 18px; font-size: 0.85rem; font-weight: 700; cursor: pointer; transition: all 0.2s; }}
  button:hover {{ opacity: 0.9; transform: translateY(-1px); }}
  button:active {{ transform: translateY(0); }}
  button.danger {{ background: rgba(244,63,94,0.15); border: 1px solid rgba(244,63,94,0.3); color: #fda4af; }}
  button.danger:hover {{ background: rgba(244,63,94,0.3); }}
  button.secondary {{ background: #1e293b; color: #cbd5e1; }}
  button.secondary:hover {{ background: #334155; }}
  .btn-group {{ display: flex; gap: 8px; }}
  .dl-item {{ background: var(--card-inner); border: 1px solid var(--border); border-radius: 10px; padding: 14px; margin-bottom: 10px; transition: border-color 0.2s; }}
  .dl-item:hover {{ border-color: rgba(6,182,212,0.4); }}
  .dl-header {{ display: flex; justify-content: space-between; align-items: center; margin-bottom: 8px; gap: 10px; }}
  .dl-name {{ font-weight: 700; font-size: 0.88rem; color: #f1f5f9; overflow: hidden; text-overflow: ellipsis; white-space: nowrap; }}
  .dl-tag {{ font-size: 0.72rem; font-weight: 700; padding: 2px 8px; border-radius: 6px; text-transform: uppercase; }}
  .status-downloading {{ background: rgba(6,182,212,0.15); color: var(--cyan); border: 1px solid rgba(6,182,212,0.3); }}
  .status-completed {{ background: rgba(16,185,129,0.15); color: var(--emerald); border: 1px solid rgba(16,185,129,0.3); }}
  .status-paused {{ background: rgba(245,158,11,0.15); color: var(--amber); border: 1px solid rgba(245,158,11,0.3); }}
  .status-failed {{ background: rgba(244,63,94,0.15); color: var(--rose); border: 1px solid rgba(244,63,94,0.3); }}
  .progress-bg {{ background: #1e293b; height: 7px; border-radius: 999px; overflow: hidden; margin-bottom: 8px; }}
  .progress-fill {{ background: linear-gradient(90deg, var(--purple), var(--cyan)); height: 100%; transition: width 0.3s; border-radius: 999px; }}
  .dl-meta {{ display: flex; justify-content: space-between; font-size: 0.75rem; color: var(--muted); font-family: ui-monospace, SFMono-Regular, Menlo, monospace; }}
  .empty-state {{ text-align: center; padding: 36px 20px; color: var(--muted); font-size: 0.85rem; }}
</style>
</head>
<body>
<div class="container">
  <header>
    <div class="logo">
      <div class="logo-icon">&#x26A1;</div>
      <div>
        <h1>Hyper Download Manager</h1>
        <p style="font-size: 0.72rem; color: var(--muted);">Interface WebUI Distante & Daemon (v1.11)</p>
      </div>
    </div>
    <div class="badge">
      <span class="badge-pulse"></span>
      <span>Cœur Rust Actif</span>
    </div>
  </header>

  <div class="stats-grid">
    <div class="stat-card">
      <div class="stat-label">Débit global</div>
      <div class="stat-val" id="global-speed">0.0 Mo/s</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Téléchargements actifs</div>
      <div class="stat-val" id="active-count">0</div>
    </div>
    <div class="stat-card">
      <div class="stat-label">Total terminés</div>
      <div class="stat-val" id="completed-count">0</div>
    </div>
  </div>

  <div class="card">
    <div class="card-title">
      <span>Ajouter un téléchargement distant</span>
    </div>
    <form id="add-form" onsubmit="handleAdd(event)">
      <div class="input-row">
        <input type="text" id="url-input" class="flex-1" placeholder="Collez l'URL de téléchargement direct (HTTP, HTTPS, HLS, Cloud)..." required />
        <input type="number" id="streams-input" class="w-28" min="1" max="64" value="8" title="Nombre de flux parallèles" />
        <button type="submit">&#x2B; Télécharger</button>
      </div>
    </form>
  </div>

  <div class="card">
    <div class="card-title">
      <span>File de téléchargements</span>
      <div class="btn-group">
        <button type="button" class="secondary" style="padding: 6px 12px; font-size: 0.75rem;" onclick="callRpc('aria2.pauseAll')">Mettre tout en pause</button>
        <button type="button" class="secondary" style="padding: 6px 12px; font-size: 0.75rem;" onclick="callRpc('aria2.unpauseAll')">Reprendre tout</button>
      </div>
    </div>
    <div id="downloads-list">
      <div class="empty-state">Chargement de la file d'attente...</div>
    </div>
  </div>
</div>

<script>
  const AUTH_TOKEN = "{token}";

  function formatBytes(bytes) {{
    if (!bytes || bytes === 0) return '0 octet';
    const k = 1024;
    const sizes = ['octets', 'Ko', 'Mo', 'Go', 'To'];
    const i = Math.floor(Math.log(bytes) / Math.log(k));
    return parseFloat((bytes / Math.pow(k, i)).toFixed(2)) + ' ' + sizes[i];
  }}

  async function callRpc(method, params = []) {{
    try {{
      await fetch('/jsonrpc', {{
        method: 'POST',
        headers: {{ 'Content-Type': 'application/json' }},
        body: JSON.stringify({{
          jsonrpc: '2.0',
          id: 'webui-' + Date.now(),
          method: method,
          params: ['token:' + AUTH_TOKEN, ...params]
        }})
      }});
      refresh();
    }} catch (e) {{
      console.error(e);
    }}
  }}

  async function handleAdd(e) {{
    e.preventDefault();
    const url = document.getElementById('url-input').value.trim();
    if (!url) return;
    try {{
      await fetch('/download', {{
        method: 'POST',
        headers: {{
          'Content-Type': 'application/json',
          'Authorization': 'Bearer ' + AUTH_TOKEN
        }},
        body: JSON.stringify({{ url: url, auto_start: true }})
      }});
      document.getElementById('url-input').value = '';
      refresh();
    }} catch (err) {{
      alert('Erreur ajout téléchargement: ' + err);
    }}
  }}

  async function refresh() {{
    try {{
      const res = await fetch('/api/downloads');
      if (!res.ok) return;
      const list = await res.json();

      let active = 0;
      let completed = 0;
      let totalSpeed = 0;

      const container = document.getElementById('downloads-list');
      if (!list || list.length === 0) {{
        container.innerHTML = '<div class="empty-state">Aucun téléchargement en cours ou terminé.</div>';
        document.getElementById('global-speed').innerText = '0.0 Mo/s';
        document.getElementById('active-count').innerText = '0';
        document.getElementById('completed-count').innerText = '0';
        return;
      }}

      let html = '';
      for (const d of list) {{
        const isDownloading = d.status === 'Downloading';
        const isCompleted = d.status === 'Completed';
        const isPaused = d.status === 'Paused';

        if (isDownloading) {{
          active++;
          totalSpeed += (d.speed || 0);
        }}
        if (isCompleted) completed++;

        let statusClass = 'status-paused';
        let statusText = 'En pause';
        if (isDownloading) {{ statusClass = 'status-downloading'; statusText = 'En cours'; }}
        else if (isCompleted) {{ statusClass = 'status-completed'; statusText = 'Terminé'; }}
        else if (typeof d.status === 'object' && d.status.Failed) {{ statusClass = 'status-failed'; statusText = 'Échec'; }}

        const pct = d.total_size && d.total_size > 0 
          ? Math.min(100, Math.round((d.downloaded_bytes / d.total_size) * 100)) 
          : (isCompleted ? 100 : 0);

        html += `
          <div class="dl-item">
            <div class="dl-header">
              <span class="dl-name" title="${{d.file_name}}">${{d.file_name}}</span>
              <span class="dl-tag ${{statusClass}}">${{statusText}}</span>
            </div>
            <div class="progress-bg">
              <div class="progress-fill" style="width: ${{pct}}%;"></div>
            </div>
            <div class="dl-meta">
              <span>${{formatBytes(d.downloaded_bytes)}} / ${{d.total_size ? formatBytes(d.total_size) : 'Taille inconnue'}} (${{pct}}%)</span>
              <span>${{isDownloading ? (formatBytes(d.speed) + '/s • ' + d.streams + ' flux') : ''}}</span>
            </div>
          </div>
        `;
      }}

      container.innerHTML = html;
      document.getElementById('global-speed').innerText = formatBytes(totalSpeed) + '/s';
      document.getElementById('active-count').innerText = active;
      document.getElementById('completed-count').innerText = completed;
    }} catch (e) {{
      console.error(e);
    }}
  }}

  setInterval(refresh, 2000);
  refresh();
</script>
</body>
</html>"#,
        token = token
    )
}
