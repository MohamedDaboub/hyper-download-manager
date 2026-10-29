use std::sync::Arc;
use serde::{Deserialize, Serialize};
use serde_json::{json, Value};

use super::scheduler::DownloadEngine;
use super::types::{DownloadItem, DownloadStatus};

#[derive(Debug, Deserialize)]
pub struct JsonRpcRequest {
    pub jsonrpc: Option<String>,
    pub id: Option<Value>,
    pub method: String,
    #[serde(default)]
    pub params: Vec<Value>,
}

#[derive(Debug, Serialize)]
pub struct JsonRpcResponse {
    pub jsonrpc: String,
    pub id: Value,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub result: Option<Value>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<JsonRpcError>,
}

#[derive(Debug, Serialize)]
pub struct JsonRpcError {
    pub code: i32,
    pub message: String,
}

impl JsonRpcResponse {
    pub fn success(id: Value, result: Value) -> Self {
        Self {
            jsonrpc: "2.0".to_string(),
            id,
            result: Some(result),
            error: None,
        }
    }

    pub fn err(id: Value, code: i32, message: impl Into<String>) -> Self {
        Self {
            jsonrpc: "2.0".to_string(),
            id,
            result: None,
            error: Some(JsonRpcError {
                code,
                message: message.into(),
            }),
        }
    }
}

/// Converts an internal DownloadItem to aria2-compatible status dictionary
pub fn item_to_aria2_status(item: &DownloadItem) -> Value {
    let status_str = match &item.status {
        DownloadStatus::Downloading => "active",
        DownloadStatus::Queued | DownloadStatus::Idle => "waiting",
        DownloadStatus::Paused => "paused",
        DownloadStatus::Completed => "complete",
        DownloadStatus::Failed { .. } => "error",
        DownloadStatus::Cancelled => "removed",
        DownloadStatus::VerifyingSha256 => "active",
        DownloadStatus::Analyzing => "active",
    };

    let total_len = item.total_size.unwrap_or(0).to_string();
    let completed_len = item.downloaded_bytes.to_string();
    let speed_str = item.speed.to_string();
    let upload_speed_str = item.upload_speed.to_string();

    let files = vec![json!({
        "index": "1",
        "path": item.dest_path,
        "length": total_len,
        "completedLength": completed_len,
        "selected": "true",
        "uris": [
            {
                "uri": item.url,
                "status": "used"
            }
        ]
    })];

    json!({
        "gid": item.id,
        "status": status_str,
        "totalLength": total_len,
        "completedLength": completed_len,
        "uploadLength": "0",
        "downloadSpeed": speed_str,
        "uploadSpeed": upload_speed_str,
        "dir": item.dest_path,
        "files": files,
        "numPieces": item.segments.len().max(1).to_string(),
        "pieceLength": "1048576",
        "errorCode": if let DownloadStatus::Failed { .. } = item.status { "1" } else { "0" },
        "errorMessage": item.error_message.clone().unwrap_or_default(),
    })
}

/// Dispatches an aria2 JSON-RPC method call to the underlying HDM engine
pub async fn handle_aria2_rpc_call(
    engine: &Arc<DownloadEngine>,
    req: JsonRpcRequest,
    configured_secret: &str,
) -> JsonRpcResponse {
    let req_id = req.id.unwrap_or(Value::Null);
    let mut params = req.params;

    // 1. Authenticate "token:<secret>" parameter if configured
    if !configured_secret.is_empty() {
        let expected_token = format!("token:{}", configured_secret);
        let has_token = params.first().and_then(|v| v.as_str()) == Some(&expected_token);

        if !has_token {
            return JsonRpcResponse::err(req_id, 1, "Non autorisé : jeton secret token:<secret> manquant ou invalide");
        }
        // Strip the token from parameter list for standard method processing
        params.remove(0);
    }

    match req.method.as_str() {
        "aria2.addUri" => {
            // params: [ [ "http://...", ... ], { options }? ]
            let uris = match params.first().and_then(|v| v.as_array()) {
                Some(arr) if !arr.is_empty() => arr,
                _ => return JsonRpcResponse::err(req_id, -32602, "Paramètre invalide : liste d'URIs requise"),
            };

            let primary_url = match uris[0].as_str() {
                Some(u) => u.to_string(),
                None => return JsonRpcResponse::err(req_id, -32602, "URI invalide"),
            };

            let dest_dir = params.get(1)
                .and_then(|o| o.get("dir"))
                .and_then(|d| d.as_str())
                .map(|s| s.to_string());

            let streams = params.get(1)
                .and_then(|o| o.get("split"))
                .and_then(|s| s.as_str().and_then(|n| n.parse::<usize>().ok()))
                .or(Some(8));

            match engine.add_download(primary_url, dest_dir, streams, None, true).await {
                Ok(gid) => JsonRpcResponse::success(req_id, json!(gid)),
                Err(e) => JsonRpcResponse::err(req_id, 1, e),
            }
        }

        "aria2.tellStatus" => {
            let gid = match params.first().and_then(|v| v.as_str()) {
                Some(g) => g,
                None => return JsonRpcResponse::err(req_id, -32602, "GID requis"),
            };

            if let Some(item) = engine.get_download(gid) {
                JsonRpcResponse::success(req_id, item_to_aria2_status(&item))
            } else {
                JsonRpcResponse::err(req_id, 1, format!("Téléchargement GID {} introuvable", gid))
            }
        }

        "aria2.tellActive" => {
            let list = engine.list_downloads();
            let active_items: Vec<Value> = list
                .iter()
                .filter(|d| matches!(d.status, DownloadStatus::Downloading | DownloadStatus::VerifyingSha256))
                .map(item_to_aria2_status)
                .collect();
            JsonRpcResponse::success(req_id, json!(active_items))
        }

        "aria2.tellWaiting" => {
            let list = engine.list_downloads();
            let waiting_items: Vec<Value> = list
                .iter()
                .filter(|d| matches!(d.status, DownloadStatus::Queued | DownloadStatus::Idle | DownloadStatus::Paused))
                .map(item_to_aria2_status)
                .collect();
            JsonRpcResponse::success(req_id, json!(waiting_items))
        }

        "aria2.tellStopped" => {
            let list = engine.list_downloads();
            let stopped_items: Vec<Value> = list
                .iter()
                .filter(|d| matches!(d.status, DownloadStatus::Completed | DownloadStatus::Failed { .. } | DownloadStatus::Cancelled))
                .map(item_to_aria2_status)
                .collect();
            JsonRpcResponse::success(req_id, json!(stopped_items))
        }

        "aria2.pause" => {
            let gid = match params.first().and_then(|v| v.as_str()) {
                Some(g) => g,
                None => return JsonRpcResponse::err(req_id, -32602, "GID requis"),
            };
            match engine.pause_download(gid) {
                Ok(_) => JsonRpcResponse::success(req_id, json!(gid)),
                Err(e) => JsonRpcResponse::err(req_id, 1, e),
            }
        }

        "aria2.unpause" => {
            let gid = match params.first().and_then(|v| v.as_str()) {
                Some(g) => g,
                None => return JsonRpcResponse::err(req_id, -32602, "GID requis"),
            };
            match engine.start_download(gid).await {
                Ok(_) => JsonRpcResponse::success(req_id, json!(gid)),
                Err(e) => JsonRpcResponse::err(req_id, 1, e),
            }
        }

        "aria2.remove" => {
            let gid = match params.first().and_then(|v| v.as_str()) {
                Some(g) => g,
                None => return JsonRpcResponse::err(req_id, -32602, "GID requis"),
            };
            match engine.cancel_download(gid) {
                Ok(_) => JsonRpcResponse::success(req_id, json!(gid)),
                Err(e) => JsonRpcResponse::err(req_id, 1, e),
            }
        }

        "aria2.pauseAll" => {
            match engine.pause_all() {
                Ok(_) => JsonRpcResponse::success(req_id, json!("OK")),
                Err(e) => JsonRpcResponse::err(req_id, 1, e),
            }
        }

        "aria2.unpauseAll" => {
            match engine.resume_all().await {
                Ok(_) => JsonRpcResponse::success(req_id, json!("OK")),
                Err(e) => JsonRpcResponse::err(req_id, 1, e),
            }
        }

        "aria2.getGlobalStat" => {
            let list = engine.list_downloads();
            let mut total_speed = 0u64;
            let mut total_up = 0u64;
            let mut active = 0usize;
            let mut waiting = 0usize;
            let mut stopped = 0usize;

            for d in list {
                match d.status {
                    DownloadStatus::Downloading => {
                        active += 1;
                        total_speed += d.speed;
                        total_up += d.upload_speed;
                    }
                    DownloadStatus::Queued | DownloadStatus::Idle | DownloadStatus::Paused => waiting += 1,
                    _ => stopped += 1,
                }
            }

            JsonRpcResponse::success(req_id, json!({
                "downloadSpeed": total_speed.to_string(),
                "uploadSpeed": total_up.to_string(),
                "numActive": active.to_string(),
                "numWaiting": waiting.to_string(),
                "numStopped": stopped.to_string(),
            }))
        }

        "aria2.getVersion" => {
            JsonRpcResponse::success(req_id, json!({
                "version": "1.36.0-hdm",
                "enabledFeatures": [
                    "Async DNS",
                    "BitTorrent",
                    "Firefox3 Cookie",
                    "GZip",
                    "HTTPS",
                    "MessageDigest",
                    "Metalink",
                    "XML-RPC"
                ]
            }))
        }

        "system.multicall" => {
            // Allows batch JSON-RPC calls used by AriaNg
            let calls = match params.first().and_then(|v| v.as_array()) {
                Some(arr) => arr,
                None => return JsonRpcResponse::err(req_id, -32602, "Multicall array parameter expected"),
            };

            let mut results = Vec::new();
            for call_obj in calls {
                if let (Some(m), Some(p)) = (call_obj.get("methodName").and_then(|m| m.as_str()), call_obj.get("params").and_then(|p| p.as_array())) {
                    let sub_req = JsonRpcRequest {
                        jsonrpc: Some("2.0".to_string()),
                        id: Some(Value::Null),
                        method: m.to_string(),
                        params: p.clone(),
                    };
                    let sub_res = Box::pin(handle_aria2_rpc_call(engine, sub_req, configured_secret)).await;
                    if let Some(res) = sub_res.result {
                        results.push(json!([res]));
                    } else if let Some(err) = sub_res.error {
                        results.push(json!({"faultCode": err.code, "faultString": err.message}));
                    }
                }
            }
            JsonRpcResponse::success(req_id, json!(results))
        }

        _ => JsonRpcResponse::err(req_id, -32601, format!("Méthode JSON-RPC '{}' non trouvée", req.method)),
    }
}
