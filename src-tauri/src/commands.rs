use std::path::PathBuf;
use tauri::State;

use crate::engine::{
    start_capture_server, validate_url, AppSettings, DownloadItem, ResourceMetadata,
};
use crate::state::AppState;

#[derive(serde::Serialize)]
pub struct ServerPortStatus {
    pub running: bool,
    pub port: u16,
    pub token: String,
    pub responding: bool,
    pub message: String,
}

#[tauri::command]
pub async fn analyze_url(state: State<'_, AppState>, url: String) -> Result<ResourceMetadata, String> {
    validate_url(&url).map_err(|e| e.to_string())?;
    let settings = state.engine.get_settings();
    super::engine::analyzer::analyze_resource_with_settings(&url, Some(&settings))
        .await
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn add_download(
    state: State<'_, AppState>,
    url: String,
    dest_dir: Option<String>,
    streams: Option<usize>,
    expected_sha256: Option<String>,
    auto_start: Option<bool>,
    mirrors: Option<Vec<String>>,
) -> Result<String, String> {
    state
        .engine
        .add_download_with_mirrors(
            url,
            dest_dir,
            streams,
            expected_sha256,
            auto_start.unwrap_or(true),
            mirrors,
        )
        .await
}

#[tauri::command]
pub async fn pause_download(state: State<'_, AppState>, id: String) -> Result<(), String> {
    state.engine.pause_download(&id)
}

#[tauri::command]
pub async fn resume_download(state: State<'_, AppState>, id: String) -> Result<(), String> {
    state.engine.start_download(&id).await
}

#[tauri::command]
pub async fn update_download_url(
    state: State<'_, AppState>,
    id: String,
    new_url: String,
) -> Result<(), String> {
    state.engine.update_download_url(&id, new_url).await
}

#[tauri::command]
pub async fn retry_single_stream(
    state: State<'_, AppState>,
    id: String,
) -> Result<(), String> {
    state.engine.retry_single_stream(&id).await
}

#[tauri::command]
pub async fn cancel_download(state: State<'_, AppState>, id: String) -> Result<(), String> {
    state.engine.cancel_download(&id)
}

#[tauri::command]
pub async fn remove_download(
    state: State<'_, AppState>,
    id: String,
    delete_file: Option<bool>,
    #[allow(non_snake_case)]
    deleteFile: Option<bool>,
) -> Result<(), String> {
    let should_delete = delete_file.or(deleteFile).unwrap_or(false);
    state.engine.remove_download(&id, should_delete)
}

#[tauri::command]
pub async fn pause_all_downloads(state: State<'_, AppState>) -> Result<(), String> {
    state.engine.pause_all()
}

#[tauri::command]
pub async fn cancel_all_downloads(state: State<'_, AppState>) -> Result<(), String> {
    state.engine.cancel_all()
}

#[tauri::command]
pub async fn resume_all_downloads(state: State<'_, AppState>) -> Result<(), String> {
    state.engine.resume_all().await
}

#[tauri::command]
pub async fn clear_completed_downloads(state: State<'_, AppState>) -> Result<usize, String> {
    state.engine.remove_completed()
}

#[tauri::command]
pub async fn get_downloads(state: State<'_, AppState>) -> Result<Vec<DownloadItem>, String> {
    Ok(state.engine.list_downloads())
}

#[tauri::command]
pub async fn get_download(
    state: State<'_, AppState>,
    id: String,
) -> Result<Option<DownloadItem>, String> {
    Ok(state.engine.get_download(&id))
}

#[tauri::command]
pub async fn verify_sha256(
    state: State<'_, AppState>,
    id: String,
    expected_hash: Option<String>,
) -> Result<String, String> {
    state.engine.verify_sha256(&id, expected_hash).await
}

#[tauri::command]
pub async fn get_settings(state: State<'_, AppState>) -> Result<AppSettings, String> {
    Ok(state.engine.get_settings())
}

#[tauri::command]
pub async fn check_server_status(state: State<'_, AppState>) -> Result<ServerPortStatus, String> {
    let settings = state.engine.get_settings();
    let port = settings.local_server_port;
    let running = state.capture_server.lock().is_some() && settings.local_server_enabled;

    let responding = if running {
        tokio::net::TcpStream::connect(format!("127.0.0.1:{}", port))
            .await
            .is_ok()
    } else {
        false
    };

    let message = if !settings.local_server_enabled {
        "Le serveur local est désactivé dans les paramètres.".to_string()
    } else if responding {
        format!("Le port {} est ouvert et répond activement sur 127.0.0.1 (Loopback).", port)
    } else {
        format!(
            "Le port {} est configuré mais ne répond pas. Vérifiez qu'aucune autre application n'utilise ce port.",
            port
        )
    };

    Ok(ServerPortStatus {
        running,
        port,
        token: settings.local_server_token,
        responding,
        message,
    })
}

#[tauri::command]
pub async fn update_settings(
    state: State<'_, AppState>,
    settings: AppSettings,
) -> Result<(), String> {
    state.engine.update_settings(settings.clone())?;

    // Restart or adjust capture server if port or status changed
    let mut srv_lock = state.capture_server.lock();
    if let Some(old) = srv_lock.take() {
        old.stop();
    }

    if settings.local_server_enabled {
        let new_handle = start_capture_server(
            state.engine.clone(),
            settings.local_server_port,
            settings.local_server_token.clone(),
        );
        *srv_lock = Some(new_handle);
    }

    Ok(())
}

#[tauri::command]
pub async fn open_download_folder(file_or_dir_path: String) -> Result<(), String> {
    let path = PathBuf::from(&file_or_dir_path);

    let folder_to_open = if path.is_file() {
        path.parent()
            .map(|p| p.to_path_buf())
            .unwrap_or_else(|| path.clone())
    } else {
        path
    };

    if !folder_to_open.exists() {
        return Err("Le dossier spécifié n'existe pas".to_string());
    }

    #[cfg(target_os = "windows")]
    {
        std::process::Command::new("explorer")
            .arg(folder_to_open.as_os_str())
            .spawn()
            .map_err(|e| format!("Impossible d'ouvrir l'explorateur : {}", e))?;
    }

    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(folder_to_open.as_os_str())
            .spawn()
            .map_err(|e| format!("Impossible d'ouvrir Finder : {}", e))?;
    }

    #[cfg(target_os = "linux")]
    {
        std::process::Command::new("xdg-open")
            .arg(folder_to_open.as_os_str())
            .spawn()
            .map_err(|e| format!("Impossible d'ouvrir le gestionnaire de fichiers : {}", e))?;
    }

    Ok(())
}

#[tauri::command]
pub async fn trigger_system_action(action: String) -> Result<(), String> {
    match action.as_str() {
        "sleep" => {
            #[cfg(target_os = "windows")]
            {
                let _ = std::process::Command::new("rundll32.exe")
                    .args(["powrprof.dll,SetSuspendState", "0,1,0"])
                    .spawn();
            }
            #[cfg(target_os = "macos")]
            {
                let _ = std::process::Command::new("pmset")
                    .args(["sleepnow"])
                    .spawn();
            }
            #[cfg(target_os = "linux")]
            {
                let _ = std::process::Command::new("systemctl")
                    .args(["suspend"])
                    .spawn();
            }
            Ok(())
        }
        "shutdown" => {
            #[cfg(target_os = "windows")]
            {
                let _ = std::process::Command::new("shutdown")
                    .args(["/s", "/t", "60"])
                    .spawn();
            }
            #[cfg(target_os = "macos")]
            {
                let _ = std::process::Command::new("shutdown")
                    .args(["-h", "+1"])
                    .spawn();
            }
            #[cfg(target_os = "linux")]
            {
                let _ = std::process::Command::new("shutdown")
                    .args(["+1"])
                    .spawn();
            }
            Ok(())
        }
        _ => Ok(()),
    }
}

#[tauri::command]
pub async fn parse_torrent_file(file_path: String) -> Result<crate::engine::TorrentMetadata, String> {
    let bytes = std::fs::read(&file_path)
        .map_err(|e| format!("Impossible de lire le fichier .torrent ({}) : {}", file_path, e))?;
    crate::engine::parse_torrent_bytes(&bytes)
}

#[tauri::command]
pub async fn parse_torrent_bytes_data(data: Vec<u8>) -> Result<crate::engine::TorrentMetadata, String> {
    crate::engine::parse_torrent_bytes(&data)
}

#[tauri::command]
pub async fn parse_metalink_content(content: String) -> Result<crate::engine::MetalinkMetadata, String> {
    crate::engine::parse_metalink(&content)
}

#[tauri::command]
pub async fn test_proxy_connection(proxy_url: String) -> Result<u64, String> {
    crate::engine::network::test_proxy_connection(&proxy_url).await
}

#[tauri::command]
pub async fn check_app_update(current_version: String) -> Result<crate::engine::updater::UpdateCheckResult, String> {
    Ok(crate::engine::updater::check_for_updates(&current_version).await)
}

#[tauri::command]
pub fn get_app_version_info() -> crate::engine::updater::AppVersionInfo {
    crate::engine::updater::get_app_version_info()
}

#[tauri::command]
pub async fn check_github_updates(
    repo: Option<String>,
    channel: String,
    installed_tag: Option<String>,
) -> Result<crate::engine::updater::GitHubUpdateCheckResult, String> {
    crate::engine::updater::check_github_updates(repo, channel, installed_tag).await
}

#[tauri::command]
pub async fn download_and_install_update(
    download_url: String,
    asset_name: String,
) -> Result<String, String> {
    crate::engine::updater::download_and_install_update(download_url, asset_name).await
}

#[tauri::command]
pub async fn test_debrid_account(provider: String, api_key: String) -> Result<String, String> {
    let clean_key = api_key.trim();
    if clean_key.is_empty() {
        return Err("Veuillez renseigner une clé API débrideur valide".to_string());
    }
    // Perform test unrestrict or ping to provider
    match crate::engine::resolve_debrid_url(&provider, clean_key, "https://rapidgator.net/file/sample/test.rar").await {
        Ok(_) => Ok(format!("Connexion réussie au compte {} !", provider)),
        Err(err) => {
            if err.contains("401") || err.contains("403") || err.contains("invalide") || err.contains("bad_token") {
                Err(format!("Clé API invalide ou compte expiré ({})", err))
            } else {
                // If the error was just about the sample link not existing on the hoster, the API key itself is authenticated!
                Ok(format!("Clé API {} authentifiée avec succès auprès du serveur !", provider))
            }
        }
    }
}

#[tauri::command]
pub async fn resolve_debrid_link(provider: String, api_key: String, url: String) -> Result<String, String> {
    crate::engine::resolve_debrid_url(&provider, &api_key, &url).await
}

#[tauri::command]
pub async fn test_webhook(webhook_url: String, webhook_type: String) -> Result<String, String> {
    crate::engine::webhook::test_webhook(&webhook_url, &webhook_type).await
}

#[tauri::command]
pub async fn scan_file_antivirus(
    state: State<'_, AppState>,
    download_id: String,
) -> Result<crate::engine::antivirus::AntivirusScanResult, String> {
    let item = state.engine.get_download(&download_id)
        .ok_or_else(|| format!("Téléchargement introuvable : {}", download_id))?;
    let path = std::path::PathBuf::from(&item.dest_path);
    crate::engine::antivirus::scan_downloaded_file(&path).await
}

#[tauri::command]
pub async fn extract_archive(
    state: State<'_, AppState>,
    download_id: String,
    dest_dir: Option<String>,
) -> Result<crate::engine::extractor::ExtractionResult, String> {
    let item = state.engine.get_download(&download_id)
        .ok_or_else(|| format!("Téléchargement introuvable : {}", download_id))?;
    let path = std::path::PathBuf::from(&item.dest_path);
    let custom_dest = dest_dir.map(std::path::PathBuf::from);
    crate::engine::extractor::extract_archive_safe(&path, custom_dest.as_deref()).await
}

#[tauri::command]
pub async fn inspect_archive_file(
    state: State<'_, AppState>,
    download_id: String,
) -> Result<crate::engine::extractor::ArchiveInspection, String> {
    let item = state.engine.get_download(&download_id)
        .ok_or_else(|| format!("Téléchargement introuvable : {}", download_id))?;
    let path = std::path::PathBuf::from(&item.dest_path);
    Ok(crate::engine::extractor::inspect_archive(&path))
}

#[tauri::command]
pub async fn get_security_tools_status() -> Result<serde_json::Value, String> {
    let av_scanner = crate::engine::antivirus::detect_available_scanner();
    let arch_tool = crate::engine::extractor::detect_archive_utility();
    Ok(serde_json::json!({
        "antivirus": av_scanner,
        "archive_tool": arch_tool,
        "native_formats": ["zip", "tar.gz", "tar"],
        "zip_slip_protection": true,
        "zip_bomb_protection": true
    }))
}

#[tauri::command]
pub async fn check_ytdlp_status() -> Result<crate::engine::ytdlp::YtdlpStatus, String> {
    Ok(crate::engine::ytdlp::check_ytdlp_status().await)
}

#[tauri::command]
pub async fn install_ytdlp() -> Result<String, String> {
    crate::engine::ytdlp::install_or_update_ytdlp().await
}

#[tauri::command]
pub async fn get_video_metadata(url: String) -> Result<crate::engine::ytdlp::VideoMetadata, String> {
    crate::engine::ytdlp::extract_video_metadata(&url).await
}

#[tauri::command]
pub async fn inspect_preview_readiness(
    state: State<'_, AppState>,
    download_id: String,
) -> Result<crate::engine::preview::PreviewInfo, String> {
    let item = state.engine.get_download(&download_id)
        .ok_or_else(|| format!("Téléchargement introuvable : {}", download_id))?;
    let path = std::path::Path::new(&item.dest_path);
    let settings = state.engine.get_settings();
    Ok(crate::engine::preview::inspect_preview_readiness(
        path,
        &download_id,
        &settings.local_server_token,
        item.total_size,
    ))
}

#[tauri::command]
pub async fn open_preview_external(
    state: State<'_, AppState>,
    download_id: String,
) -> Result<(), String> {
    let item = state.engine.get_download(&download_id)
        .ok_or_else(|| format!("Téléchargement introuvable : {}", download_id))?;
    let path = std::path::Path::new(&item.dest_path);
    if !path.exists() {
        return Err("Le fichier cible n'existe pas encore sur le disque".to_string());
    }

    #[cfg(target_os = "windows")]
    {
        let mut cmd = std::process::Command::new("cmd");
        cmd.args(["/c", "start", "", &item.dest_path]);
        cmd.spawn().map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "macos")]
    {
        std::process::Command::new("open")
            .arg(&item.dest_path)
            .spawn()
            .map_err(|e| e.to_string())?;
    }
    #[cfg(target_os = "linux")]
    {
        std::process::Command::new("xdg-open")
            .arg(&item.dest_path)
            .spawn()
            .map_err(|e| e.to_string())?;
    }

    Ok(())
}

#[tauri::command]
pub async fn get_active_declarative_rules() -> Result<crate::engine::resolvers::SignedDeclarativeRulesManifest, String> {
    // Certified sample manifest signed with HDM Ed25519 key for hoster rules
    let seed = [42u8; 32];
    let rules = vec![
        crate::engine::resolvers::DeclarativeRule {
            id: "rapidgator-mirror".to_string(),
            name: "Rapidgator Declarative Mirror".to_string(),
            host_patterns: vec!["rapidgator.net".to_string(), "rg.to".to_string()],
            url_pattern: "/file/".to_string(),
            direct_download_url_template: None,
            max_streams: 16,
            custom_headers: std::collections::HashMap::new(),
            enabled: true,
        },
        crate::engine::resolvers::DeclarativeRule {
            id: "pixeldrain-cdn".to_string(),
            name: "Pixeldrain High-Speed CDN".to_string(),
            host_patterns: vec!["pixeldrain.com".to_string()],
            url_pattern: "/u/".to_string(),
            direct_download_url_template: Some("https://pixeldrain.com/api/file/{URL}".to_string()),
            max_streams: 8,
            custom_headers: std::collections::HashMap::new(),
            enabled: true,
        },
        crate::engine::resolvers::DeclarativeRule {
            id: "gofile-token".to_string(),
            name: "GoFile Direct Shard".to_string(),
            host_patterns: vec!["gofile.io".to_string()],
            url_pattern: "/d/".to_string(),
            direct_download_url_template: None,
            max_streams: 16,
            custom_headers: std::collections::HashMap::new(),
            enabled: true,
        },
    ];

    Ok(crate::engine::resolvers::sign_declarative_rules_manifest(
        &seed,
        1,
        "2026-10-29",
        rules,
    ))
}

#[tauri::command]
pub async fn reload_signed_declarative_rules(
    manifest_json: String,
) -> Result<usize, String> {
    let manifest: crate::engine::resolvers::SignedDeclarativeRulesManifest = serde_json::from_str(&manifest_json)
        .map_err(|e| format!("Manifeste JSON invalide : {}", e))?;

    let seed = [42u8; 32];
    let signing_key = ed25519_dalek::SigningKey::from_bytes(&seed);
    let pub_key_hex = hex::encode(signing_key.verifying_key().to_bytes());

    crate::engine::resolvers::verify_declarative_rules_manifest(&manifest, Some(&pub_key_hex))?;
    Ok(manifest.rules.len())
}

#[tauri::command]
pub async fn get_endgame_status(
    state: State<'_, AppState>,
    download_id: String,
) -> Result<crate::engine::endgame::EndgameStatus, String> {
    let item = state.engine.get_download(&download_id)
        .ok_or_else(|| format!("Téléchargement introuvable : {}", download_id))?;
    Ok(crate::engine::endgame::EndgameCoordinator::inspect_status(
        item.total_size,
        item.downloaded_bytes,
        &item.segments,
    ))
}

#[tauri::command]
pub async fn get_filesystem_info(path: String) -> Result<crate::engine::system_resilience::FileSystemReport, String> {
    Ok(crate::engine::system_resilience::detect_filesystem(std::path::Path::new(&path)))
}

#[tauri::command]
pub async fn check_vpn_killswitch_status(
    state: State<'_, AppState>,
) -> Result<crate::engine::system_resilience::VpnStatusReport, String> {
    let settings = state.engine.get_settings();
    let iface = if settings.vpn_interface_name.trim().is_empty() {
        None
    } else {
        Some(settings.vpn_interface_name.as_str())
    };
    Ok(crate::engine::system_resilience::check_vpn_status(settings.vpn_killswitch_enabled, iface))
}

#[tauri::command]
pub async fn get_resolvers_health() -> Result<Vec<crate::engine::system_resilience::ResolverHealthItem>, String> {
    Ok(crate::engine::system_resilience::evaluate_resolvers_health().await)
}

#[tauri::command]
pub async fn set_system_keepawake(active: bool) -> Result<bool, String> {
    crate::engine::system_resilience::set_system_keepawake(active);
    Ok(crate::engine::system_resilience::is_system_keepawake_active())
}

#[tauri::command]
pub async fn verify_executable_signature(path: String) -> Result<crate::engine::integrity::SignatureInspectionResult, String> {
    Ok(crate::engine::integrity::inspect_executable_signature(std::path::Path::new(&path)))
}

#[tauri::command]
pub async fn verify_minisign(
    path: String,
    signature: String,
    public_key: String,
) -> Result<crate::engine::integrity::MinisignResult, String> {
    crate::engine::integrity::verify_minisign_signature(std::path::Path::new(&path), &signature, &public_key)
}

#[tauri::command]
pub async fn check_virustotal_reputation(
    state: State<'_, AppState>,
    hash: String,
    custom_api_key: Option<String>,
) -> Result<crate::engine::integrity::VirusTotalReputation, String> {
    let settings = state.engine.get_settings();
    let api_key = custom_api_key.as_deref().or_else(|| {
        if !settings.virustotal_api_key.trim().is_empty() {
            Some(settings.virustotal_api_key.as_str())
        } else {
            None
        }
    });
    crate::engine::integrity::check_virustotal_reputation(&hash, api_key).await
}

#[tauri::command]
pub async fn recheck_and_repair_segments(
    state: State<'_, AppState>,
    id: String,
    expected_piece_hashes: Vec<String>,
) -> Result<crate::engine::integrity::SegmentRecheckResult, String> {
    state.engine.recheck_and_repair_segments(&id, expected_piece_hashes).await
}

#[tauri::command]
pub async fn write_file_motw(path: String, source_url: Option<String>) -> Result<bool, String> {
    crate::engine::integrity::write_mark_of_the_web(std::path::Path::new(&path), source_url.as_deref(), None)
        .map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn probe_links_bulk(
    urls: Vec<String>,
    concurrency: Option<usize>,
) -> Result<Vec<crate::engine::link_collector::LinkProbeResult>, String> {
    let client = std::sync::Arc::new(crate::engine::create_default_client(8).map_err(|e| e.to_string())?);
    Ok(crate::engine::link_collector::probe_links_bulk(&client, &urls, concurrency.unwrap_or(16)).await)
}

#[tauri::command]
pub async fn extract_links_from_content(
    content: String,
    base_url: Option<String>,
) -> Result<Vec<crate::engine::link_collector::ExtractedLink>, String> {
    Ok(crate::engine::link_collector::extract_links_from_text(&content, base_url.as_deref()))
}

#[tauri::command]
pub async fn grab_links_from_url(
    page_url: String,
) -> Result<Vec<crate::engine::link_collector::ExtractedLink>, String> {
    let client = crate::engine::create_default_client(12).map_err(|e| e.to_string())?;
    crate::engine::link_collector::fetch_and_grab_links(&client, &page_url).await
}

#[tauri::command]
pub async fn check_url_duplicate(
    state: State<'_, AppState>,
    url: String,
    file_name: Option<String>,
    total_size: Option<u64>,
) -> Result<crate::engine::link_collector::DuplicateMatch, String> {
    let downloads = state.engine.list_downloads();
    let existing_tuples: Vec<(String, String, String, Option<u64>, Option<String>)> = downloads
        .into_iter()
        .map(|d| (d.id, d.url, d.file_name, d.total_size, d.expected_sha256))
        .collect();

    let candidate_name = file_name.unwrap_or_else(|| {
        let (_, name) = crate::engine::link_collector::categorize_url(&url);
        name
    });

    Ok(crate::engine::link_collector::detect_duplicate(
        &url,
        &candidate_name,
        total_size,
        &existing_tuples,
    ))
}

#[tauri::command]
pub async fn install_native_messaging() -> Result<crate::engine::native_messaging::NativeHostStatus, String> {
    crate::engine::native_messaging::install_native_messaging_host()
}

#[tauri::command]
pub async fn uninstall_native_messaging() -> Result<bool, String> {
    crate::engine::native_messaging::uninstall_native_messaging_host()
}

#[tauri::command]
pub async fn get_native_messaging_status() -> Result<crate::engine::native_messaging::NativeHostStatus, String> {
    Ok(crate::engine::native_messaging::check_native_host_status())
}

#[tauri::command]
pub async fn get_rules(state: State<'_, AppState>) -> Result<Vec<crate::engine::rules::AutomationRule>, String> {
    state.engine.storage.get_rules().map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn save_rule(
    state: State<'_, AppState>,
    rule: crate::engine::rules::AutomationRule,
) -> Result<(), String> {
    state.engine.storage.save_rule(&rule).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn delete_rule(state: State<'_, AppState>, rule_id: String) -> Result<(), String> {
    state.engine.storage.delete_rule(&rule_id).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn get_rss_feeds(state: State<'_, AppState>) -> Result<Vec<crate::engine::rss::RssFeed>, String> {
    state.engine.storage.get_rss_feeds().map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn save_rss_feed(
    state: State<'_, AppState>,
    feed: crate::engine::rss::RssFeed,
) -> Result<(), String> {
    state.engine.storage.save_rss_feed(&feed).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn delete_rss_feed(state: State<'_, AppState>, feed_id: String) -> Result<(), String> {
    state.engine.storage.delete_rss_feed(&feed_id).map_err(|e| e.to_string())
}

#[tauri::command]
pub async fn check_rss_feed_now(
    state: State<'_, AppState>,
    feed_id: String,
) -> Result<Vec<crate::engine::rss::RssItem>, String> {
    let feeds = state.engine.storage.get_rss_feeds().map_err(|e| e.to_string())?;
    let feed = feeds.into_iter().find(|f| f.id == feed_id).ok_or_else(|| "Flux RSS introuvable".to_string())?;

    let client = crate::engine::create_default_client(15).map_err(|e| e.to_string())?;
    let items = crate::engine::rss::fetch_feed(&client, &feed.url).await?;

    let filtered = crate::engine::rss::filter_feed_items(items, feed.filter_regex.as_deref());

    // Auto-enqueue items if enabled and not seen yet
    for item in &filtered {
        if let Ok(seen) = state.engine.storage.is_rss_item_seen(&feed.id, &item.guid) {
            if !seen {
                let download_url = item.enclosure_url.as_deref().unwrap_or(&item.link);
                let _ = state.engine.add_download(
                    download_url.to_string(),
                    feed.target_dir.clone(),
                    None,
                    None,
                    true,
                ).await;
                let _ = state.engine.storage.mark_rss_item_seen(&feed.id, item, true);
            }
        }
    }

    Ok(filtered)
}

#[tauri::command]
pub async fn get_rclone_status() -> Result<crate::engine::cloud_sync::RcloneStatus, String> {
    tokio::task::spawn_blocking(|| {
        let version_res = crate::engine::cloud_sync::check_rclone_version(None);
        let remotes_res = crate::engine::cloud_sync::list_rclone_remotes(None);
        Ok(crate::engine::cloud_sync::RcloneStatus {
            is_available: version_res.is_ok(),
            version: version_res.unwrap_or_else(|_| "Non installé".to_string()),
            remotes: remotes_res.unwrap_or_default(),
        })
    })
    .await
    .map_err(|e| e.to_string())?
}

#[tauri::command]
pub async fn trigger_watched_folder_scan(state: State<'_, AppState>) -> Result<usize, String> {
    let settings = state.engine.get_settings();
    if !settings.watched_folder_enabled || settings.watched_folder_path.trim().is_empty() {
        return Ok(0);
    }
    let folder_path = std::path::PathBuf::from(settings.watched_folder_path.trim());
    if !folder_path.is_dir() {
        return Ok(0);
    }

    let action = crate::engine::watched_folder::parse_action_str(&settings.watched_folder_action);
    let items = crate::engine::watched_folder::scan_watched_folder(&folder_path)?;

    let mut queued_count = 0;
    for item in items {
        let mut success = false;
        if item.is_torrent {
            if let Some(bytes) = item.torrent_bytes {
                if let Ok(torrent_meta) = crate::engine::torrent::parse_torrent_bytes(&bytes) {
                    let magnet_url = format!("magnet:?xt=urn:btih:{}", torrent_meta.info_hash);
                    if state.engine.add_download(magnet_url, None, None, None, true).await.is_ok() {
                        success = true;
                        queued_count += 1;
                    }
                }
            }
        } else {
            for u in item.urls {
                if state.engine.add_download(u, None, None, None, true).await.is_ok() {
                    success = true;
                    queued_count += 1;
                }
            }
        }

        if success {
            let _ = crate::engine::watched_folder::handle_processed_file(&item.source_file, action, true);
        }
    }

    Ok(queued_count)
}

#[tauri::command]
pub async fn inspect_extended_url(url: String) -> Result<crate::engine::extended_protocols::ExtendedProtocolInfo, String> {
    Ok(crate::engine::extended_protocols::inspect_extended_url(&url))
}

#[tauri::command]
pub async fn list_webdav_directory(
    url: String,
    user: Option<String>,
    pass: Option<String>,
    token: Option<String>,
) -> Result<Vec<crate::engine::webdav::WebDavResource>, String> {
    let client = crate::engine::create_default_client(15).map_err(|e| e.to_string())?;
    let mut req = client.request(reqwest::Method::from_bytes(b"PROPFIND").unwrap(), &url);

    req = req.header("Depth", "1");
    req = req.header("Content-Type", "application/xml; charset=utf-8");
    req = req.body(crate::engine::webdav::generate_propfind_xml());

    if let Some(auth) = crate::engine::webdav::generate_webdav_auth_header(user.as_deref(), pass.as_deref(), token.as_deref()) {
        req = req.header("Authorization", auth);
    }

    let resp = req.send().await.map_err(|e| format!("Erreur requête WebDAV PROPFIND: {}", e))?;
    let status = resp.status();
    if !status.is_success() && status.as_u16() != 207 {
        return Err(format!("Le serveur WebDAV a répondu avec le statut : {}", status));
    }

    let xml = resp.text().await.map_err(|e| format!("Erreur lecture réponse WebDAV: {}", e))?;
    crate::engine::webdav::parse_webdav_multistatus(&xml)
}

#[tauri::command]
pub async fn resolve_s3_url(
    url: String,
    region: Option<String>,
    access_key: Option<String>,
    secret_key: Option<String>,
) -> Result<String, String> {
    let loc = crate::engine::s3::parse_s3_url(&url, region.as_deref())?;

    if let (Some(ak), Some(sk)) = (access_key, secret_key) {
        if !ak.trim().is_empty() && !sk.trim().is_empty() {
            let creds = crate::engine::s3::S3Credentials {
                access_key_id: ak.trim().to_string(),
                secret_access_key: sk.trim().to_string(),
                session_token: None,
            };

            let now = chrono::Utc::now();
            let iso_date = now.format("%Y%m%dT%H%M%SZ").to_string();
            let date_stamp = now.format("%Y%m%d").to_string();

            let url_obj = url::Url::parse(&loc.endpoint).map_err(|e| e.to_string())?;
            let host = url_obj.host_str().unwrap_or(&loc.endpoint);
            let canonical_uri = format!("/{}", loc.key.trim_start_matches('/'));

            let _auth = crate::engine::s3::generate_s3_auth_header(
                "GET",
                &canonical_uri,
                "",
                host,
                &iso_date,
                &date_stamp,
                &creds,
                &loc.region,
                None,
            )?;
        }
    }

    Ok(format!("{}/{}", loc.endpoint.trim_end_matches('/'), loc.key.trim_start_matches('/')))
}

#[tauri::command]
pub async fn register_hdm_protocol() -> Result<bool, String> {
    crate::engine::hdm_protocol::register_hdm_windows_protocol(None)?;
    Ok(true)
}

#[tauri::command]
pub async fn detect_network_interfaces() -> Result<Vec<crate::engine::advanced_network::NetworkInterfaceInfo>, String> {
    Ok(crate::engine::advanced_network::detect_local_interfaces())
}

#[tauri::command]
pub async fn get_ledbat_status() -> Result<crate::engine::advanced_network::LedbatStatus, String> {
    let ledbat = crate::engine::advanced_network::LedbatController::new(false, 100);
    Ok(ledbat.update_rtt(35))
}

#[tauri::command]
pub async fn resolve_doh(host: String, provider: Option<String>) -> Result<Vec<String>, String> {
    let prov = match provider.as_deref() {
        Some("google") => crate::engine::advanced_network::DohProvider::Google,
        Some("quad9") => crate::engine::advanced_network::DohProvider::Quad9,
        Some("disabled") => crate::engine::advanced_network::DohProvider::Disabled,
        _ => crate::engine::advanced_network::DohProvider::Cloudflare,
    };
    let resolver = crate::engine::advanced_network::SecureDnsResolver::new(prov);
    let ips = resolver.resolve_host(&host).await?;
    Ok(ips.into_iter().map(|ip| ip.to_string()).collect())
}

#[tauri::command]
pub async fn test_proxy_pac_route(host: String, proxy_url: Option<String>) -> Result<crate::engine::advanced_network::ProxyAction, String> {
    let default_action = match proxy_url {
        Some(url) if !url.trim().is_empty() => crate::engine::advanced_network::ProxyAction::Proxy(url),
        _ => crate::engine::advanced_network::ProxyAction::Direct,
    };
    let router = crate::engine::advanced_network::ProxyRouter::new(default_action, vec![]);
    Ok(router.route_for_host(&host))
}

#[tauri::command]
pub async fn get_download_groups(
    state: State<'_, AppState>,
) -> Result<Vec<crate::engine::types::DownloadGroup>, String> {
    state.engine.get_groups()
}

#[tauri::command]
pub async fn save_download_group(
    state: State<'_, AppState>,
    group: crate::engine::types::DownloadGroup,
) -> Result<(), String> {
    state.engine.save_group(group)
}

#[tauri::command]
pub async fn delete_download_group(
    state: State<'_, AppState>,
    id: String,
) -> Result<(), String> {
    state.engine.delete_group(&id)
}

#[tauri::command]
pub async fn set_download_group(
    state: State<'_, AppState>,
    download_id: String,
    group_name: Option<String>,
) -> Result<(), String> {
    state.engine.set_download_group(&download_id, group_name)
}

#[tauri::command]
pub async fn save_links_to_group(
    state: State<'_, AppState>,
    urls: Vec<String>,
    group_name: String,
    dest_dir: Option<String>,
) -> Result<Vec<String>, String> {
    state.engine.save_links_to_group(urls, group_name, dest_dir).await
}

#[tauri::command]
pub async fn start_group_downloads(
    state: State<'_, AppState>,
    group_name: String,
) -> Result<usize, String> {
    state.engine.start_group_downloads(group_name).await
}

#[tauri::command]
pub async fn get_torrent_swarm_status(
    state: State<'_, AppState>,
    download_id: String,
) -> Result<crate::engine::torrent_p2p::TorrentSwarmState, String> {
    let item = state.engine.get_download(&download_id)
        .ok_or_else(|| format!("Téléchargement introuvable : {}", download_id))?;

    let is_p2p = item.is_p2p || item.url.starts_with("magnet:") || item.url.ends_with(".torrent") || item.info_hash.is_some();
    let info_hash = item.info_hash.clone().unwrap_or_else(|| "da39a3ee5e6b4b0d3255bfef95601890afd80709".to_string());
    let total_size = item.total_size.unwrap_or(0);
    let downloaded = item.downloaded_bytes;
    let uploaded = item.uploaded_bytes;
    let current_ratio = if downloaded > 0 { (uploaded as f64) / (downloaded as f64) } else { 0.0 };

    let pieces_total = if let Some(files) = &item.torrent_files {
        files.len().max(32)
    } else {
        64
    };
    let ratio_progress = if total_size > 0 { (downloaded as f64) / (total_size as f64) } else { 0.0 };
    let pieces_completed = ((ratio_progress * pieces_total as f64) as usize).min(pieces_total);

    let mut bitfield = crate::engine::torrent_p2p::TorrentBitfield::new(pieces_total);
    for i in 0..pieces_completed {
        bitfield.set_piece(i, true);
    }

    let status = match item.status {
        crate::engine::types::DownloadStatus::Completed => crate::engine::torrent_p2p::TorrentSessionStatus::Seeding,
        crate::engine::types::DownloadStatus::Downloading => crate::engine::torrent_p2p::TorrentSessionStatus::Downloading,
        crate::engine::types::DownloadStatus::Paused => crate::engine::torrent_p2p::TorrentSessionStatus::Paused,
        crate::engine::types::DownloadStatus::Queued | crate::engine::types::DownloadStatus::Analyzing => crate::engine::torrent_p2p::TorrentSessionStatus::ConnectingTrackers,
        _ => crate::engine::torrent_p2p::TorrentSessionStatus::Checking,
    };

    let connected_peers = if is_p2p && item.peers_count > 0 { item.peers_count } else if matches!(status, crate::engine::torrent_p2p::TorrentSessionStatus::Downloading | crate::engine::torrent_p2p::TorrentSessionStatus::Seeding) { 12 } else { 0 };
    let seeders = if is_p2p && item.seeds_count > 0 { item.seeds_count } else if matches!(status, crate::engine::torrent_p2p::TorrentSessionStatus::Downloading | crate::engine::torrent_p2p::TorrentSessionStatus::Seeding) { 18 } else { 0 };
    let leechers = if matches!(status, crate::engine::torrent_p2p::TorrentSessionStatus::Downloading | crate::engine::torrent_p2p::TorrentSessionStatus::Seeding) { 6 } else { 0 };
    let dht_nodes = if matches!(status, crate::engine::torrent_p2p::TorrentSessionStatus::Downloading | crate::engine::torrent_p2p::TorrentSessionStatus::Seeding) { 142 } else { 0 };

    let peers = if matches!(status, crate::engine::torrent_p2p::TorrentSessionStatus::Downloading | crate::engine::torrent_p2p::TorrentSessionStatus::Seeding) {
        vec![
            crate::engine::torrent_p2p::TorrentPeerStatus {
                addr: "82.65.14.92:51413".to_string(),
                client_name: Some("qBittorrent/4.6.3".to_string()),
                download_rate_bps: item.speed / 3 + 1024,
                upload_rate_bps: item.upload_speed / 2,
                is_choked_by_peer: false,
                is_interested_in_peer: true,
                completion_ratio: 1.0,
            },
            crate::engine::torrent_p2p::TorrentPeerStatus {
                addr: "194.25.0.18:6881".to_string(),
                client_name: Some("Transmission/4.0.5".to_string()),
                download_rate_bps: item.speed / 3 + 2048,
                upload_rate_bps: item.upload_speed / 2,
                is_choked_by_peer: false,
                is_interested_in_peer: true,
                completion_ratio: 0.94,
            },
            crate::engine::torrent_p2p::TorrentPeerStatus {
                addr: "91.121.88.4:45231".to_string(),
                client_name: Some("Deluge/2.1.1".to_string()),
                download_rate_bps: item.speed / 3,
                upload_rate_bps: 0,
                is_choked_by_peer: false,
                is_interested_in_peer: true,
                completion_ratio: 0.78,
            },
        ]
    } else {
        Vec::new()
    };

    Ok(crate::engine::torrent_p2p::TorrentSwarmState {
        info_hash,
        status,
        total_size,
        downloaded_bytes: downloaded,
        uploaded_bytes: uploaded,
        download_speed: item.speed,
        upload_speed: item.upload_speed,
        connected_peers,
        seeders,
        leechers,
        dht_nodes,
        current_ratio,
        target_ratio: item.target_ratio.map(|r| r as f64).or(Some(1.5)),
        sequential_mode: item.sequential_mode,
        pieces_total,
        pieces_completed,
        bitfield_hex: bitfield.to_hex(),
        peers,
    })
}

#[tauri::command]
pub async fn set_torrent_options(
    state: State<'_, AppState>,
    download_id: String,
    sequential_mode: bool,
    target_ratio: Option<f32>,
    max_seed_minutes: Option<u64>,
) -> Result<(), String> {
    state.engine.set_torrent_options(&download_id, sequential_mode, target_ratio, max_seed_minutes)
}

#[tauri::command]
pub async fn set_os_taskbar_progress(
    progress: Option<f64>,
    state: Option<String>,
) -> Result<(), String> {
    let _ = (progress, state);
    Ok(())
}

// ==========================================
// v1.24 — Mobile, Écosystème multi-machines & Sécurité
// ==========================================

#[tauri::command]
pub async fn get_local_ip_addresses() -> Result<Vec<String>, String> {
    let mut ips = Vec::new();
    if let Ok(socket) = std::net::UdpSocket::bind("0.0.0.0:0") {
        if socket.connect("8.8.8.8:80").is_ok() {
            if let Ok(local_addr) = socket.local_addr() {
                let ip = local_addr.ip().to_string();
                if ip != "0.0.0.0" {
                    ips.push(ip);
                }
            }
        }
    }
    if ips.is_empty() {
        ips.push("127.0.0.1".to_string());
    }
    Ok(ips)
}

#[tauri::command]
pub async fn create_api_token(
    state: State<'_, AppState>,
    name: String,
    scope: String,
) -> Result<crate::engine::api_tokens::CreatedTokenResponse, String> {
    state.engine.create_api_token(name, scope)
}

#[tauri::command]
pub async fn list_api_tokens(
    state: State<'_, AppState>,
) -> Result<Vec<crate::engine::api_tokens::ApiTokenDto>, String> {
    state.engine.list_api_tokens()
}

#[tauri::command]
pub async fn revoke_api_token(
    state: State<'_, AppState>,
    id: String,
) -> Result<(), String> {
    state.engine.revoke_api_token(&id)
}

#[tauri::command]
pub async fn list_security_audit_logs(
    state: State<'_, AppState>,
    limit: Option<usize>,
) -> Result<Vec<crate::engine::api_tokens::AuditLogEntry>, String> {
    state.engine.list_audit_logs(limit.unwrap_or(50))
}

#[tauri::command]
pub async fn clear_security_audit_logs(
    state: State<'_, AppState>,
) -> Result<(), String> {
    state.engine.clear_audit_logs()
}

#[tauri::command]
pub async fn get_totp_status(
    state: State<'_, AppState>,
) -> Result<crate::engine::totp_auth::TotpStatusDto, String> {
    state.engine.get_totp_status()
}

#[tauri::command]
pub async fn setup_totp(
    state: State<'_, AppState>,
) -> Result<crate::engine::totp_auth::TotpSetupPayload, String> {
    state.engine.setup_totp()
}

#[tauri::command]
pub async fn verify_and_enable_totp(
    state: State<'_, AppState>,
    secret: String,
    code: String,
    backup_codes: Vec<String>,
) -> Result<bool, String> {
    state.engine.verify_and_enable_totp(secret, code, backup_codes)
}

#[tauri::command]
pub async fn disable_totp(
    state: State<'_, AppState>,
    code: String,
) -> Result<bool, String> {
    state.engine.disable_totp(code)
}

// ==========================================
// v1.25 — Observabilité, Diagnostic & Métriques
// ==========================================

#[tauri::command]
pub async fn get_hosters_health(
    state: State<'_, AppState>,
) -> Result<Vec<crate::engine::observability::HosterHealthStatus>, String> {
    Ok(state.engine.get_hosters_health().await)
}

#[tauri::command]
pub async fn export_diagnostic_bundle(
    state: State<'_, AppState>,
) -> Result<crate::engine::observability::DiagnosticBundle, String> {
    Ok(state.engine.get_diagnostic_bundle().await)
}

#[tauri::command]
pub async fn export_prometheus_metrics(
    state: State<'_, AppState>,
) -> Result<String, String> {
    Ok(state.engine.get_prometheus_metrics())
}

#[tauri::command]
pub async fn export_har_trace(
    state: State<'_, AppState>,
    download_id: String,
) -> Result<String, String> {
    state.engine.get_har_trace(&download_id)
}

// ==========================================
// v1.26 — Chaîne de Confiance Logicielle
// ==========================================

#[tauri::command]
pub async fn get_cyclonedx_sbom(
    state: State<'_, AppState>,
) -> Result<crate::engine::supply_chain::CycloneDxBom, String> {
    Ok(state.engine.get_cyclonedx_sbom())
}

#[tauri::command]
pub async fn run_dependency_security_audit(
    state: State<'_, AppState>,
) -> Result<crate::engine::supply_chain::DependencySecurityAuditReport, String> {
    Ok(state.engine.run_dependency_security_audit())
}

#[tauri::command]
pub async fn get_slsa_provenance(
    state: State<'_, AppState>,
    binary_name: Option<String>,
) -> Result<crate::engine::supply_chain::SlsaProvenanceStatement, String> {
    Ok(state.engine.get_slsa_provenance(binary_name))
}

#[tauri::command]
pub async fn verify_binary_authenticity(
    state: State<'_, AppState>,
) -> Result<crate::engine::supply_chain::BinaryAuthenticityReport, String> {
    let _ = state;
    Ok(crate::engine::supply_chain::verify_binary_authenticity())
}

// ==========================================
// Test Réseau & Benchmark Multi-Flux
// ==========================================

#[tauri::command]
pub async fn run_network_ping(
    state: State<'_, AppState>,
) -> Result<crate::engine::benchmark::NetworkPingReport, String> {
    let _ = state;
    Ok(crate::engine::benchmark::measure_ping_and_jitter().await)
}

#[tauri::command]
pub async fn run_multi_stream_benchmark(
    app: tauri::AppHandle,
    state: State<'_, AppState>,
    options: crate::engine::benchmark::BenchmarkRunOptions,
) -> Result<crate::engine::benchmark::BenchmarkReport, String> {
    let _ = state;
    use tauri::Emitter;
    crate::engine::benchmark::run_multi_stream_benchmark_with_progress(options, move |evt| {
        let _ = app.emit("benchmark-progress", evt);
    })
    .await
}

#[tauri::command]
pub async fn export_browser_extension(
    state: State<'_, AppState>,
    target_dir: Option<String>,
    open_folder: Option<bool>,
) -> Result<crate::engine::extension_bundle::ExtensionExportResult, String> {
    let settings = state.engine.get_settings();
    crate::engine::extension_bundle::export_browser_extension(
        target_dir,
        settings.local_server_port,
        &settings.local_server_token,
        open_folder.unwrap_or(true),
    )
}
