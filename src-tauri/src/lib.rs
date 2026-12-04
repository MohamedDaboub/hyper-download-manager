pub mod commands;
pub mod engine;
pub mod state;

use std::sync::Arc;
use parking_lot::Mutex;
use tauri::{Emitter, Manager};

use engine::{start_capture_server, DownloadEngine, Storage};
use state::AppState;

pub fn run_native_messaging() {
    engine::native_messaging::run_native_messaging_host_loop();
}

pub fn run_cli(args: &[String]) -> Result<bool, String> {
    engine::cli::handle_cli_command(args)
}

#[cfg_attr(mobile, tauri::mobile_entry_point)]
pub fn run() {
    // Log unexpected panics to local app data crash.log instead of silent exit
    let default_hook = std::panic::take_hook();
    std::panic::set_hook(Box::new(move |info| {
        if let Some(dir) = dirs::data_local_dir() {
            let log_dir = dir.join("HyperDownloadManager");
            let _ = std::fs::create_dir_all(&log_dir);
            let log_path = log_dir.join("crash.log");
            let entry = format!(
                "[{}] PANIC: {}\n",
                chrono::Utc::now().to_rfc3339(),
                info
            );
            let _ = std::fs::OpenOptions::new()
                .create(true)
                .append(true)
                .open(&log_path)
                .and_then(|mut f| std::io::Write::write_all(&mut f, entry.as_bytes()));
        }
        default_hook(info);
    }));

    tauri::Builder::default()
        .setup(|app| {
            // Determine storage path
            let app_dir = dirs::data_local_dir()
                .unwrap_or_else(|| std::path::PathBuf::from("."))
                .join("HyperDownloadManager");

            let db_path = app_dir.join("hdm.db");
            let storage = match Storage::open_or_create(&db_path) {
                Ok(s) => Arc::new(s),
                Err(e) => {
                    eprintln!("Avertissement : échec ouverture DB sur disque ({}), utilisation in-memory", e);
                    let temp_db = std::env::temp_dir().join(format!("hdm_{}.db", uuid::Uuid::new_v4()));
                    Arc::new(Storage::open_or_create(&temp_db).expect("Failed to initialize temp storage"))
                }
            };

            let settings = storage.load_settings().unwrap_or_default();
            let engine = Arc::new(DownloadEngine::new(storage, settings.clone()));

            // Start capture server if enabled
            let capture_handle = if settings.local_server_enabled {
                Some(start_capture_server(
                    engine.clone(),
                    settings.local_server_port,
                    settings.local_server_token.clone(),
                ))
            } else {
                None
            };

            let app_handle = app.handle().clone();
            let mut event_rx = engine.subscribe_events();

            // Forward engine events to Tauri frontend (resilient against broadcast lag)
            tauri::async_runtime::spawn(async move {
                loop {
                    match event_rx.recv().await {
                        Ok(event) => {
                            let _ = app_handle.emit("download-progress", event);
                        }
                        Err(tokio::sync::broadcast::error::RecvError::Lagged(skipped)) => {
                            eprintln!("[EventForwarder] Ignoré {} événement(s) en retard pour éviter le blocage", skipped);
                            continue;
                        }
                        Err(tokio::sync::broadcast::error::RecvError::Closed) => break,
                    }
                }
            });

            let app_state = AppState {
                engine,
                capture_server: Arc::new(Mutex::new(capture_handle)),
            };

            app.manage(app_state);
            Ok(())
        })
        .invoke_handler(tauri::generate_handler![
            commands::analyze_url,
            commands::add_download,
            commands::pause_download,
            commands::resume_download,
            commands::update_download_url,
            commands::retry_single_stream,
            commands::cancel_download,
            commands::cancel_all_downloads,
            commands::remove_download,
            commands::pause_all_downloads,
            commands::resume_all_downloads,
            commands::clear_completed_downloads,
            commands::check_server_status,
            commands::get_downloads,
            commands::get_download,
            commands::verify_sha256,
            commands::get_settings,
            commands::update_settings,
            commands::open_download_folder,
            commands::trigger_system_action,
            commands::parse_torrent_file,
            commands::parse_torrent_bytes_data,
            commands::parse_metalink_content,
            commands::test_debrid_account,
            commands::resolve_debrid_link,
            commands::test_proxy_connection,
            commands::check_app_update,
            commands::get_app_version_info,
            commands::check_github_updates,
            commands::download_and_install_update,
            commands::test_webhook,
            commands::scan_file_antivirus,
            commands::extract_archive,
            commands::inspect_archive_file,
            commands::get_security_tools_status,
            commands::check_ytdlp_status,
            commands::install_ytdlp,
            commands::get_video_metadata,
            commands::inspect_preview_readiness,
            commands::open_preview_external,
            commands::get_active_declarative_rules,
            commands::reload_signed_declarative_rules,
            commands::get_endgame_status,
            commands::get_filesystem_info,
            commands::check_vpn_killswitch_status,
            commands::get_resolvers_health,
            commands::set_system_keepawake,
            commands::verify_executable_signature,
            commands::verify_minisign,
            commands::check_virustotal_reputation,
            commands::recheck_and_repair_segments,
            commands::write_file_motw,
            commands::probe_links_bulk,
            commands::extract_links_from_content,
            commands::grab_links_from_url,
            commands::check_url_duplicate,
            commands::install_native_messaging,
            commands::uninstall_native_messaging,
            commands::get_native_messaging_status,
            commands::get_rules,
            commands::save_rule,
            commands::delete_rule,
            commands::get_rss_feeds,
            commands::save_rss_feed,
            commands::delete_rss_feed,
            commands::check_rss_feed_now,
            commands::get_rclone_status,
            commands::trigger_watched_folder_scan,
            commands::inspect_extended_url,
            commands::list_webdav_directory,
            commands::resolve_s3_url,
            commands::register_hdm_protocol,
            commands::detect_network_interfaces,
            commands::get_ledbat_status,
            commands::resolve_doh,
            commands::test_proxy_pac_route,
            commands::get_download_groups,
            commands::save_download_group,
            commands::delete_download_group,
            commands::set_download_group,
            commands::save_links_to_group,
            commands::start_group_downloads,
            commands::get_torrent_swarm_status,
            commands::set_torrent_options,
            commands::set_os_taskbar_progress,
            commands::get_local_ip_addresses,
            commands::create_api_token,
            commands::list_api_tokens,
            commands::revoke_api_token,
            commands::list_security_audit_logs,
            commands::clear_security_audit_logs,
            commands::get_totp_status,
            commands::setup_totp,
            commands::verify_and_enable_totp,
            commands::disable_totp,
            commands::get_hosters_health,
            commands::export_diagnostic_bundle,
            commands::export_prometheus_metrics,
            commands::export_har_trace,
            commands::get_cyclonedx_sbom,
            commands::run_dependency_security_audit,
            commands::get_slsa_provenance,
            commands::verify_binary_authenticity,
            commands::run_network_ping,
            commands::run_multi_stream_benchmark,
            commands::export_browser_extension,
        ])
        .run(tauri::generate_context!())
        .expect("error while running tauri application");
}
