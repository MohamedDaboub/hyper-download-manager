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

                            // Extract Authorization header
                            let is_authorized = request.lines().any(|line| {
                                if let Some(val) = line.strip_prefix("Authorization:") {
                                    let trimmed = val.trim();
                                    trimmed == format!("Bearer {}", token_c)
                                } else if let Some(val) = line.strip_prefix("authorization:") {
                                    let trimmed = val.trim();
                                    trimmed == format!("Bearer {}", token_c)
                                } else {
                                    false
                                }
                            });

                            // Healthcheck endpoint does not require auth
                            if request.starts_with("GET /health ") || request.starts_with("GET /status ") {
                                let body = r#"{"status":"ok","app":"Hyper Download Manager","version":"1.0.0"}"#;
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

                                            match engine_c.add_download(
                                                url_str.to_string(),
                                                None,
                                                None,
                                                sha,
                                                auto_start
                                            ).await {
                                                Ok(id) => {
                                                    let resp_body = format!(r#"{{"status":"ok","id":"{}"}}"#, id);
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
                                                    let resp_body = format!(r#"{{"status":"error","message":"{}"}}"#, e);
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
