use std::sync::Arc;
use serde::{Deserialize, Serialize};
use super::scheduler::DownloadEngine;

#[derive(Debug, Serialize, Deserialize)]
pub struct ApiV2Response<T> {
    pub success: bool,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub data: Option<T>,
    #[serde(skip_serializing_if = "Option::is_none")]
    pub error: Option<ApiV2Error>,
    pub timestamp: String,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct ApiV2Error {
    pub code: String,
    pub message: String,
}

impl<T: Serialize> ApiV2Response<T> {
    pub fn ok(data: T) -> Self {
        Self {
            success: true,
            data: Some(data),
            error: None,
            timestamp: chrono::Utc::now().to_rfc3339(),
        }
    }

    pub fn err(code: &str, message: &str) -> ApiV2Response<serde_json::Value> {
        ApiV2Response {
            success: false,
            data: None,
            error: Some(ApiV2Error {
                code: code.to_string(),
                message: message.to_string(),
            }),
            timestamp: chrono::Utc::now().to_rfc3339(),
        }
    }
}

#[derive(Debug, Serialize, Deserialize)]
pub struct GlobalStatsV2 {
    pub active_downloads: usize,
    pub total_downloads: usize,
    pub total_speed_bytes_sec: u64,
    pub total_downloaded_bytes: u64,
}

#[derive(Debug, Serialize, Deserialize)]
pub struct AddDownloadV2Payload {
    pub url: String,
    pub dest_dir: Option<String>,
    pub streams: Option<usize>,
    pub expected_sha256: Option<String>,
    pub auto_start: Option<bool>,
    pub mirrors: Option<Vec<String>>,
}

/// Dispatches HTTP requests under `/api/v2/*` and returns `(status_code, json_body)`.
pub async fn handle_api_v2_request(
    engine: &Arc<DownloadEngine>,
    method: &str,
    path: &str,
    body_str: &str,
) -> (u16, String) {
    let clean_path = path.trim_start_matches("/api/v2");
    let (route, query) = clean_path.split_once('?').unwrap_or((clean_path, ""));

    match (method, route) {
        ("GET", "/version") | ("GET", "/version/") => {
            let info = serde_json::json!({
                "app": "Hyper Download Manager",
                "api_version": "2.0.0",
                "engine_version": "1.15.0",
                "supported_features": [
                    "parallel_streams",
                    "work_stealing",
                    "aimd_congestion",
                    "endgame_mode",
                    "ed25519_signed_rules",
                    "hls_aes128",
                    "yt_dlp_sidecar",
                    "aria2_rpc",
                    "webui"
                ]
            });
            let resp = ApiV2Response::ok(info);
            (200, serde_json::to_string_pretty(&resp).unwrap())
        }

        ("GET", "/openapi.json") | ("GET", "/spec") => {
            let spec = generate_openapi_v2_spec();
            (200, spec)
        }

        ("GET", "/stats") | ("GET", "/stats/") => {
            let downloads = engine.list_downloads();
            let active = downloads.iter().filter(|d| matches!(d.status, super::types::DownloadStatus::Downloading)).count();
            let total_speed: u64 = downloads.iter().map(|d| d.speed).sum();
            let total_bytes: u64 = downloads.iter().map(|d| d.downloaded_bytes).sum();

            let stats = GlobalStatsV2 {
                active_downloads: active,
                total_downloads: downloads.len(),
                total_speed_bytes_sec: total_speed,
                total_downloaded_bytes: total_bytes,
            };
            let resp = ApiV2Response::ok(stats);
            (200, serde_json::to_string(&resp).unwrap())
        }

        ("GET", "/downloads") | ("GET", "/downloads/") => {
            let mut downloads = engine.list_downloads();

            // Support ?status= filter
            if !query.is_empty() {
                for pair in query.split('&') {
                    if let Some((k, v)) = pair.split_once('=') {
                        if k == "status" {
                            downloads.retain(|d| {
                                let st = match d.status {
                                    super::types::DownloadStatus::Downloading => "downloading",
                                    super::types::DownloadStatus::Completed => "completed",
                                    super::types::DownloadStatus::Paused => "paused",
                                    super::types::DownloadStatus::Queued => "queued",
                                    _ => "other",
                                };
                                st.eq_ignore_ascii_case(v)
                            });
                        }
                    }
                }
            }

            let resp = ApiV2Response::ok(serde_json::json!({
                "count": downloads.len(),
                "items": downloads
            }));
            (200, serde_json::to_string(&resp).unwrap())
        }

        ("POST", "/downloads") | ("POST", "/downloads/") => {
            let payload: AddDownloadV2Payload = match serde_json::from_str(body_str) {
                Ok(p) => p,
                Err(e) => {
                    let err = ApiV2Response::<()>::err("INVALID_JSON", &format!("Payload JSON invalide : {}", e));
                    return (400, serde_json::to_string(&err).unwrap());
                }
            };

            let auto_start = payload.auto_start.unwrap_or(true);
            match engine.add_download_with_mirrors(
                payload.url,
                payload.dest_dir,
                payload.streams,
                payload.expected_sha256,
                auto_start,
                payload.mirrors,
            ).await {
                Ok(id) => {
                    let resp = ApiV2Response::ok(serde_json::json!({
                        "id": id,
                        "message": "Téléchargement créé avec succès"
                    }));
                    (201, serde_json::to_string(&resp).unwrap())
                }
                Err(e) => {
                    let err = ApiV2Response::<()>::err("DOWNLOAD_ERROR", &e);
                    (400, serde_json::to_string(&err).unwrap())
                }
            }
        }

        ("POST", "/downloads/pause-all") => {
            match engine.pause_all() {
                Ok(_) => {
                    let resp = ApiV2Response::ok(serde_json::json!({
                        "message": "Tous les téléchargements actifs ont été mis en pause"
                    }));
                    (200, serde_json::to_string(&resp).unwrap())
                }
                Err(e) => (500, serde_json::to_string(&ApiV2Response::<()>::err("ERROR", &e)).unwrap()),
            }
        }

        ("POST", "/downloads/resume-all") => {
            match engine.resume_all().await {
                Ok(_) => {
                    let resp = ApiV2Response::ok(serde_json::json!({
                        "message": "Tous les téléchargements ont été relancés"
                    }));
                    (200, serde_json::to_string(&resp).unwrap())
                }
                Err(e) => (500, serde_json::to_string(&ApiV2Response::<()>::err("ERROR", &e)).unwrap()),
            }
        }

        ("POST", "/analyze") => {
            #[derive(Deserialize)]
            struct AnalyzeReq { url: String }
            let req: AnalyzeReq = match serde_json::from_str(body_str) {
                Ok(r) => r,
                Err(e) => return (400, serde_json::to_string(&ApiV2Response::<()>::err("BAD_REQUEST", &e.to_string())).unwrap()),
            };

            let settings = engine.get_settings();
            match super::analyzer::analyze_resource_with_settings(&req.url, Some(&settings)).await {
                Ok(meta) => {
                    let resp = ApiV2Response::ok(meta);
                    (200, serde_json::to_string(&resp).unwrap())
                }
                Err(e) => (400, serde_json::to_string(&ApiV2Response::<()>::err("ANALYZE_ERROR", &e.to_string())).unwrap()),
            }
        }

        // Subroutes on specific download: /downloads/{id}/...
        (method, path) if path.starts_with("/downloads/") => {
            let subpath = &path["/downloads/".len()..];
            let parts: Vec<&str> = subpath.split('/').collect();
            let id = parts[0];

            if parts.len() == 1 && method == "GET" {
                if let Some(item) = engine.get_download(id) {
                    let resp = ApiV2Response::ok(item);
                    return (200, serde_json::to_string(&resp).unwrap());
                } else {
                    let err = ApiV2Response::<()>::err("NOT_FOUND", &format!("Téléchargement #{} introuvable", id));
                    return (404, serde_json::to_string(&err).unwrap());
                }
            }

            if parts.len() == 1 && method == "DELETE" {
                let delete_file = query.contains("delete_file=true");
                match engine.remove_download(id, delete_file) {
                    Ok(_) => {
                        let resp = ApiV2Response::ok(serde_json::json!({
                            "id": id,
                            "deleted_from_disk": delete_file,
                            "message": "Téléchargement retiré de la liste"
                        }));
                        return (200, serde_json::to_string(&resp).unwrap());
                    }
                    Err(e) => {
                        let err = ApiV2Response::<()>::err("DELETE_ERROR", &e);
                        return (400, serde_json::to_string(&err).unwrap());
                    }
                }
            }

            if parts.len() >= 2 && method == "POST" {
                let action = parts[1];
                match action {
                    "pause" => {
                        match engine.pause_download(id) {
                            Ok(_) => {
                                let resp = ApiV2Response::ok(serde_json::json!({ "id": id, "status": "paused" }));
                                return (200, serde_json::to_string(&resp).unwrap());
                            }
                            Err(e) => return (400, serde_json::to_string(&ApiV2Response::<()>::err("PAUSE_ERROR", &e)).unwrap()),
                        }
                    }
                    "resume" => {
                        match engine.start_download(id).await {
                            Ok(_) => {
                                let resp = ApiV2Response::ok(serde_json::json!({ "id": id, "status": "resumed" }));
                                return (200, serde_json::to_string(&resp).unwrap());
                            }
                            Err(e) => return (400, serde_json::to_string(&ApiV2Response::<()>::err("RESUME_ERROR", &e)).unwrap()),
                        }
                    }
                    "cancel" => {
                        match engine.cancel_download(id) {
                            Ok(_) => {
                                let resp = ApiV2Response::ok(serde_json::json!({ "id": id, "status": "cancelled" }));
                                return (200, serde_json::to_string(&resp).unwrap());
                            }
                            Err(e) => return (400, serde_json::to_string(&ApiV2Response::<()>::err("CANCEL_ERROR", &e)).unwrap()),
                        }
                    }
                    _ => {}
                }
            }

            let err = ApiV2Response::<()>::err("NOT_FOUND", "Action ou ressource inconnue");
            (404, serde_json::to_string(&err).unwrap())
        }

        _ => {
            let err = ApiV2Response::<()>::err("ROUTE_NOT_FOUND", &format!("Route non trouvée : {} {}", method, path));
            (404, serde_json::to_string(&err).unwrap())
        }
    }
}

/// Generates certified OpenAPI 3.0.3 specification for HDM API v2.0.
pub fn generate_openapi_v2_spec() -> String {
    let spec = serde_json::json!({
        "openapi": "3.0.3",
        "info": {
            "title": "Hyper Download Manager API v2.0",
            "version": "2.0.0",
            "description": "API REST officielle stable v2.0 haute performance pour Hyper Download Manager."
        },
        "servers": [
            { "url": "http://127.0.0.1:9654", "description": "Serveur local loopback" }
        ],
        "paths": {
            "/api/v2/version": {
                "get": {
                    "summary": "Obtenir la version et fonctionnalités supportées",
                    "responses": { "200": { "description": "Informations de version" } }
                }
            },
            "/api/v2/stats": {
                "get": {
                    "summary": "Statistiques globales en direct (débit, flux, progression)",
                    "responses": { "200": { "description": "Statistiques moteur" } }
                }
            },
            "/api/v2/downloads": {
                "get": {
                    "summary": "Lister les téléchargements",
                    "responses": { "200": { "description": "Liste ordonnée" } }
                },
                "post": {
                    "summary": "Ajouter un nouveau téléchargement",
                    "requestBody": {
                        "required": true,
                        "content": {
                            "application/json": {
                                "schema": {
                                    "type": "object",
                                    "required": ["url"],
                                    "properties": {
                                        "url": { "type": "string" },
                                        "streams": { "type": "integer", "default": 8 },
                                        "expected_sha256": { "type": "string" },
                                        "auto_start": { "type": "boolean", "default": true }
                                    }
                                }
                            }
                        }
                    },
                    "responses": { "201": { "description": "Téléchargement créé" } }
                }
            },
            "/api/v2/downloads/{id}": {
                "get": { "summary": "Obtenir les détails d'un téléchargement" },
                "delete": { "summary": "Supprimer un téléchargement" }
            },
            "/api/v2/downloads/{id}/pause": {
                "post": { "summary": "Mettre en pause un téléchargement" }
            },
            "/api/v2/downloads/{id}/resume": {
                "post": { "summary": "Reprendre un téléchargement" }
            },
            "/api/v2/downloads/{id}/cancel": {
                "post": { "summary": "Annuler un téléchargement" }
            },
            "/api/v2/analyze": {
                "post": { "summary": "Analyser une URL cible avant téléchargement" }
            }
        }
    });

    serde_json::to_string_pretty(&spec).unwrap()
}

#[cfg(test)]
mod tests {
    use super::*;
    use serde_json::json;

    #[test]
    fn test_openapi_spec_structure() {
        let spec_str = generate_openapi_v2_spec();
        let val: serde_json::Value = serde_json::from_str(&spec_str).expect("Valid JSON");
        assert_eq!(val["openapi"], "3.0.3");
        assert_eq!(val["info"]["version"], "2.0.0");
        assert!(val["paths"]["/api/v2/version"].is_object());
        assert!(val["paths"]["/api/v2/stats"].is_object());
        assert!(val["paths"]["/api/v2/downloads"].is_object());
        assert!(val["paths"]["/api/v2/analyze"].is_object());
    }

    #[test]
    fn test_api_v2_response_envelope() {
        let ok_resp = ApiV2Response::ok(json!({"foo": "bar"}));
        assert!(ok_resp.success);
        assert_eq!(ok_resp.data.unwrap()["foo"], "bar");
        assert!(ok_resp.error.is_none());

        let err_resp = ApiV2Response::<()>::err("NOT_FOUND", "Resource missing");
        assert!(!err_resp.success);
        assert!(err_resp.data.is_none());
        assert_eq!(err_resp.error.as_ref().unwrap().code, "NOT_FOUND");
        assert_eq!(err_resp.error.as_ref().unwrap().message, "Resource missing");
    }
}
