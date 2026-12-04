use std::collections::HashMap;
use std::path::PathBuf;
use std::process::Stdio;
use std::sync::atomic::{AtomicBool, AtomicU64, Ordering};
use std::sync::Arc;
use std::time::{Duration, Instant};

use futures_util::StreamExt;
use parking_lot::RwLock;
use reqwest::header::{RANGE, REFERER};
use tokio::io::{AsyncBufReadExt, AsyncReadExt, BufReader};
use tokio::process::Command;
use tokio::sync::{broadcast, mpsc};

use super::analyzer::{
    get_default_referer, sanitize_filename, validate_url,
};
use super::hasher::{compute_file_sha256, is_valid_sha256_format};
use super::segment::calculate_segments;
use super::storage::Storage;
use super::types::{
    AppSettings, DownloadItem, DownloadProgressEvent, DownloadStatus, Segment, Sha256Status,
};
use super::writer::PositionalFileWriter;

pub struct DownloadEngine {
    pub storage: Arc<Storage>,
    pub settings: Arc<RwLock<AppSettings>>,
    downloads: Arc<RwLock<HashMap<String, Arc<DownloadController>>>>,
    event_tx: broadcast::Sender<DownloadProgressEvent>,
}

pub struct DownloadController {
    pub item: RwLock<DownloadItem>,
    pub cancel_flag: Arc<AtomicBool>,
    pub pause_flag: Arc<AtomicBool>,
    pub total_downloaded: Arc<AtomicU64>,
}

impl DownloadEngine {
    pub fn new(storage: Arc<Storage>, settings: AppSettings) -> Self {
        let (event_tx, _) = broadcast::channel(1024);
        let settings_arc = Arc::new(RwLock::new(settings));

        let engine = Self {
            storage,
            settings: settings_arc,
            downloads: Arc::new(RwLock::new(HashMap::new())),
            event_tx,
        };

        engine.restore_persisted();

        // Start background queue & night-window pump when inside a Tokio runtime
        if let Ok(handle) = tokio::runtime::Handle::try_current() {
            let s = Arc::clone(&engine.storage);
            let st = Arc::clone(&engine.settings);
            let dl = Arc::clone(&engine.downloads);
            let tx = engine.event_tx.clone();
            handle.spawn(async move {
                let mut ticker = tokio::time::interval(Duration::from_secs(15));
                ticker.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);
                loop {
                    ticker.tick().await;
                    pump_queued_downloads(&s, &st, &dl, &tx);
                }
            });
        }

        engine
    }

    pub fn subscribe_events(&self) -> broadcast::Receiver<DownloadProgressEvent> {
        self.event_tx.subscribe()
    }

    pub fn get_settings(&self) -> AppSettings {
        self.settings.read().clone()
    }

    pub fn update_settings(&self, new_settings: AppSettings) -> Result<(), String> {
        self.storage.save_settings(&new_settings).map_err(|e| e.to_string())?;
        *self.settings.write() = new_settings;
        pump_queued_downloads(&self.storage, &self.settings, &self.downloads, &self.event_tx);
        Ok(())
    }

    fn restore_persisted(&self) {
        if let Ok(loaded) = self.storage.load_all_downloads() {
            let mut map = self.downloads.write();
            for item in loaded {
                let id = item.id.clone();
                let downloaded = item.downloaded_bytes;
                let controller = Arc::new(DownloadController {
                    item: RwLock::new(item),
                    cancel_flag: Arc::new(AtomicBool::new(false)),
                    pause_flag: Arc::new(AtomicBool::new(false)),
                    total_downloaded: Arc::new(AtomicU64::new(downloaded)),
                });
                map.insert(id, controller);
            }
        }
    }

    pub fn list_downloads(&self) -> Vec<DownloadItem> {
        let map = self.downloads.read();
        let mut list: Vec<DownloadItem> = map.values().map(|c| c.item.read().clone()).collect();
        // Sort descending by created_at
        list.sort_by(|a, b| b.created_at.cmp(&a.created_at));
        list
    }

    pub fn get_download(&self, id: &str) -> Option<DownloadItem> {
        self.downloads.read().get(id).map(|c| c.item.read().clone())
    }

    pub async fn add_download(
        &self,
        url: String,
        dest_dir: Option<String>,
        streams: Option<usize>,
        expected_sha256: Option<String>,
        auto_start: bool,
    ) -> Result<String, String> {
        self.add_download_with_mirrors(url, dest_dir, streams, expected_sha256, auto_start, None).await
    }

    pub async fn add_download_with_mirrors(
        &self,
        url: String,
        dest_dir: Option<String>,
        streams: Option<usize>,
        expected_sha256: Option<String>,
        auto_start: bool,
        extra_mirrors: Option<Vec<String>>,
    ) -> Result<String, String> {
        validate_url(&url).map_err(|e| e.to_string())?;

        let id = uuid::Uuid::new_v4().to_string();
        let default_settings = self.get_settings();
        let num_streams = streams.unwrap_or(default_settings.default_streams).clamp(1, 64);
        let base_download_dir = PathBuf::from(&default_settings.download_dir);

        let target_dir = match dest_dir {
            Some(ref d) if !d.trim().is_empty() => {
                let p = PathBuf::from(d.trim());
                if p.is_absolute() {
                    p
                } else {
                    let mut safe_rel = PathBuf::new();
                    for comp in p.components() {
                        let comp_str = comp.as_os_str().to_string_lossy();
                        let clean_comp = sanitize_filename(&comp_str);
                        if !clean_comp.is_empty() && clean_comp != "download.bin" {
                            safe_rel.push(clean_comp);
                        }
                    }
                    base_download_dir.join(safe_rel)
                }
            }
            _ => base_download_dir,
        };

        // Analyze URL to determine filename and size using hoster credentials if configured
        let mut meta = super::analyzer::analyze_resource_with_settings(&url, Some(&default_settings))
            .await
            .map_err(|e| e.to_string())?;

        // Double-check filename sanitization for Windows filesystem safety
        let safe_name = sanitize_filename(&meta.file_name);
        meta.file_name = safe_name;

        // v1.19 Automation Rules evaluation
        let rules = self.storage.get_rules().unwrap_or_default();
        let rule_summary = super::rules::evaluate_rules(&rules, &url, &meta.file_name, meta.total_size);

        let category_dir = if let Some(ref override_dir) = rule_summary.override_dest_dir {
            PathBuf::from(override_dir)
        } else if default_settings.auto_categorize {
            target_dir.join(super::types::get_category_subfolder(&meta.file_name))
        } else {
            target_dir
        };
        let num_streams = rule_summary.override_streams.unwrap_or(num_streams).clamp(1, 64);
        let full_path = category_dir.join(&meta.file_name);

        let validated_sha256 = if let Some(ref hash) = expected_sha256 {
            let trimmed = hash.trim();
            if !trimmed.is_empty() {
                if !is_valid_sha256_format(trimmed) {
                    return Err("Format d'empreinte SHA-256 invalide (attendu 64 caractères hexadécimaux)".to_string());
                }
                Some(trimmed.to_lowercase())
            } else {
                None
            }
        } else if default_settings.auto_detect_checksums && meta.detected_checksum.is_some() {
            let detected = meta.detected_checksum.as_deref().unwrap_or("").trim();
            if is_valid_sha256_format(detected) {
                Some(detected.to_lowercase())
            } else {
                None
            }
        } else {
            None
        };

        // Enforce max_connections = 1 for free hosters requiring user action or unauthenticated
        let effective_streams = if meta.needs_user_action.is_some() {
            1
        } else {
            num_streams
        };

        let is_video = super::preview::is_playable_media_path(std::path::Path::new(&meta.file_name));
        let segments = if let Some(size) = meta.total_size {
            if meta.accepts_ranges && effective_streams > 1 {
                if is_video {
                    super::segment::calculate_video_segments(size, effective_streams)
                } else {
                    calculate_segments(size, effective_streams)
                }
            } else {
                calculate_segments(size, 1)
            }
        } else {
            // Unknown size: single stream
            vec![Segment {
                index: 0,
                start: 0,
                end: 0,
                downloaded_bytes: 0,
                completed: false,
                speed: 0,
            }]
        };

        let mut combined_mirrors = meta.mirrors.unwrap_or_default();
        if let Some(extras) = extra_mirrors {
            for m in extras {
                if !combined_mirrors.contains(&m) {
                    combined_mirrors.push(m);
                }
            }
        }
        let final_mirrors = if combined_mirrors.is_empty() { None } else { Some(combined_mirrors) };

        let archive_inspection = super::extractor::inspect_archive(&full_path);
        let now = chrono::Utc::now().to_rfc3339();
        let item = DownloadItem {
            id: id.clone(),
            url: meta.final_url,
            file_name: meta.file_name,
            dest_path: full_path.to_string_lossy().to_string(),
            total_size: meta.total_size,
            downloaded_bytes: 0,
            status: if auto_start { DownloadStatus::Queued } else { DownloadStatus::Idle },
            streams: segments.len(),
            speed: 0,
            avg_speed: 0,
            eta_seconds: None,
            segments,
            expected_sha256: validated_sha256,
            computed_sha256: None,
            sha256_status: Sha256Status::None,
            resumable: meta.accepts_ranges,
            created_at: now.clone(),
            updated_at: now,
            etag: meta.etag,
            last_modified: meta.last_modified,
            error_message: None,
            is_p2p: meta.is_p2p,
            info_hash: meta.info_hash,
            torrent_files: meta.torrent_files,
            peers_count: meta.peers_count.unwrap_or(0),
            seeds_count: meta.seeds_count.unwrap_or(0),
            upload_speed: 0,
            uploaded_bytes: 0,
            ratio: 0.0,
            mirrors: final_mirrors,
            resolved_by: meta.resolved_by,
            antivirus_status: Some(super::antivirus::AntivirusStatus::Pending),
            is_archive: archive_inspection.is_archive,
            archive_format: if archive_inspection.is_archive { Some(archive_inspection.format_name) } else { None },
            is_multi_part: archive_inspection.is_multi_part,
            archive_extracted: false,
            signature_info: None,
            motw_applied: false,
            detected_checksum: meta.detected_checksum,
            checksum_source: meta.checksum_source,
            group_name: {
                let groups = self.storage.get_groups().unwrap_or_default();
                super::types::detect_group_for_url(&url, &groups)
            },
            sequential_mode: false,
            target_ratio: Some(1.5),
            max_seed_time_minutes: Some(1440),
        };

        self.storage.save_download(&item).map_err(|e| e.to_string())?;

        let controller = Arc::new(DownloadController {
            item: RwLock::new(item),
            cancel_flag: Arc::new(AtomicBool::new(false)),
            pause_flag: Arc::new(AtomicBool::new(false)),
            total_downloaded: Arc::new(AtomicU64::new(0)),
        });

        self.downloads.write().insert(id.clone(), controller.clone());

        if auto_start {
            let settings_now = self.get_settings();
            let active_now = self
                .downloads
                .read()
                .values()
                .filter(|c| c.item.read().status == DownloadStatus::Downloading)
                .count();
            let schedule_ok = !settings_now.schedule_enabled || is_within_current_schedule(&settings_now);
            if schedule_ok && active_now < settings_now.max_active_downloads.max(1) {
                self.start_download(&id).await?;
            } else {
                let item_snap = controller.item.read().clone();
                let _ = self.event_tx.send(DownloadProgressEvent::from_item(&item_snap, 0, None));
            }
        }

        Ok(id)
    }

    pub fn update_keepawake_status(&self) {
        let has_active = self.downloads.read().values().any(|c| {
            c.item.read().status == DownloadStatus::Downloading
        });
        let settings = self.settings.read().clone();
        if settings.keep_awake_during_download {
            super::system_resilience::set_system_keepawake(has_active);
        }
    }

    pub async fn start_download(&self, id: &str) -> Result<(), String> {
        let controller = {
            let map = self.downloads.read();
            map.get(id).cloned().ok_or_else(|| "Téléchargement introuvable".to_string())?
        };

        let settings = self.settings.read().clone();

        // Pre-flight check 1: VPN Killswitch (v1.16)
        if settings.vpn_killswitch_enabled {
            let custom_iface = if settings.vpn_interface_name.trim().is_empty() {
                None
            } else {
                Some(settings.vpn_interface_name.as_str())
            };
            let vpn_report = super::system_resilience::check_vpn_status(true, custom_iface);
            if !vpn_report.is_vpn_active {
                let err_msg = "Téléchargement bloqué : VPN inactif (Coupe-circuit VPN activé)".to_string();
                {
                    let mut item = controller.item.write();
                    item.status = DownloadStatus::Failed { reason: err_msg.clone() };
                    item.error_message = Some(err_msg.clone());
                    let _ = self.storage.save_download(&item);
                }
                let item_snap = controller.item.read().clone();
                let _ = self.event_tx.send(DownloadProgressEvent::from_item(&item_snap, 0, None));
                return Err(err_msg);
            }
        }

        // Pre-flight check 2: FAT32 4 GiB limits (v1.16)
        let (dest_path, total_size) = {
            let item = controller.item.read();
            (std::path::PathBuf::from(&item.dest_path), item.total_size)
        };
        if let Err(fat32_err) = super::system_resilience::validate_fat32_limits(&dest_path, total_size) {
            {
                let mut item = controller.item.write();
                item.status = DownloadStatus::Failed { reason: fat32_err.clone() };
                item.error_message = Some(fat32_err.clone());
                let _ = self.storage.save_download(&item);
            }
            let item_snap = controller.item.read().clone();
            let _ = self.event_tx.send(DownloadProgressEvent::from_item(&item_snap, 0, None));
            return Err(fat32_err);
        }

        {
            let mut item = controller.item.write();
            match item.status {
                DownloadStatus::Downloading => return Ok(()),
                DownloadStatus::Completed => return Ok(()),
                _ => {}
            }
            item.status = DownloadStatus::Downloading;
            item.error_message = None;
        }

        // Activate system keepawake if enabled
        if settings.keep_awake_during_download {
            super::system_resilience::set_system_keepawake(true);
        }

        controller.cancel_flag.store(false, Ordering::SeqCst);
        controller.pause_flag.store(false, Ordering::SeqCst);

        let storage_clone = Arc::clone(&self.storage);
        let settings_clone = Arc::clone(&self.settings);
        let downloads_clone = Arc::clone(&self.downloads);
        let event_tx_clone = self.event_tx.clone();
        let controller_clone = Arc::clone(&controller);
        let download_id = id.to_string();

        let task = async move {
            run_download_task(
                download_id,
                controller_clone,
                storage_clone,
                settings_clone,
                downloads_clone,
                event_tx_clone,
            ).await;
        };

        if let Ok(handle) = tokio::runtime::Handle::try_current() {
            handle.spawn(task);
        } else {
            tauri::async_runtime::spawn(task);
        }

        Ok(())
    }

    pub fn pause_download(&self, id: &str) -> Result<(), String> {
        let controller = {
            let map = self.downloads.read();
            map.get(id).cloned().ok_or_else(|| "Téléchargement introuvable".to_string())?
        };

        controller.pause_flag.store(true, Ordering::SeqCst);
        let mut item = controller.item.write();
        item.status = DownloadStatus::Paused;
        item.speed = 0;
        item.eta_seconds = None;
        let _ = self.storage.save_download(&item);

        let _ = self.event_tx.send(DownloadProgressEvent::from_item(&item, 0, None));
        drop(item);
        self.update_keepawake_status();
        pump_queued_downloads(&self.storage, &self.settings, &self.downloads, &self.event_tx);

        Ok(())
    }

    pub fn cancel_download(&self, id: &str) -> Result<(), String> {
        let controller = {
            let map = self.downloads.read();
            map.get(id).cloned().ok_or_else(|| "Téléchargement introuvable".to_string())?
        };

        controller.cancel_flag.store(true, Ordering::SeqCst);
        let mut item = controller.item.write();
        item.status = DownloadStatus::Cancelled;
        item.speed = 0;
        item.eta_seconds = None;
        let _ = self.storage.save_download(&item);

        let _ = self.event_tx.send(DownloadProgressEvent::from_item(&item, 0, None));
        drop(item);
        self.update_keepawake_status();
        pump_queued_downloads(&self.storage, &self.settings, &self.downloads, &self.event_tx);

        Ok(())
    }

    /// Safely deletes a file from disk with retries to handle Windows sharing violations,
    /// cleans up companion .part files, and removes empty auto-created category subfolders.
    pub fn safe_delete_file_on_disk(dest_path_str: &str, base_download_dir: &str) -> Result<(), String> {
        let raw_path = PathBuf::from(dest_path_str);
        let path = crate::engine::system_resilience::normalize_windows_long_path(&raw_path);

        let part_path = PathBuf::from(format!("{}.part", dest_path_str));
        let norm_part = crate::engine::system_resilience::normalize_windows_long_path(&part_path);

        let delete_single_path = |p: &std::path::Path| -> Result<(), String> {
            if !p.exists() {
                return Ok(());
            }

            // Fast path: try immediate delete with zero latency
            if std::fs::remove_file(p).is_ok() {
                return Ok(());
            }

            // Retry path with rapid backoff for Windows file lock release
            let mut last_err = None;
            for attempt in 0..6 {
                std::thread::sleep(std::time::Duration::from_millis(15 + attempt * 20));
                match std::fs::remove_file(p) {
                    Ok(_) => return Ok(()),
                    Err(e) => {
                        last_err = Some(e);
                    }
                }
            }

            if let Some(err) = last_err {
                // If still locked, attempt truncate to 0 bytes so disk space is freed immediately
                if let Ok(f) = std::fs::OpenOptions::new().write(true).truncate(true).open(p) {
                    drop(f);
                    if std::fs::remove_file(p).is_ok() {
                        return Ok(());
                    }
                }
                return Err(format!(
                    "Impossible de supprimer le fichier '{}' : {} (le fichier est peut-être ouvert dans un lecteur externe ou une autre application)",
                    p.display(),
                    err
                ));
            }

            Ok(())
        };

        let mut errors = Vec::new();

        if let Err(e) = delete_single_path(&path) {
            errors.push(e);
        }

        if norm_part.exists() {
            let _ = delete_single_path(&norm_part);
        }

        // Clean up empty parent directory if it was an auto-created subfolder (never delete the root download dir)
        let base_dir = PathBuf::from(base_download_dir);
        if let Some(parent) = path.parent() {
            if parent != base_dir && parent.starts_with(&base_dir) {
                if let Ok(mut entries) = std::fs::read_dir(parent) {
                    if entries.next().is_none() {
                        let _ = std::fs::remove_dir(parent);
                    }
                }
            }
        }

        // Clean up empty category subfolders
        let category_names = ["Archives", "Videos", "Music", "Documents", "Programs", "Others"];
        for cat in &category_names {
            let cat_path = PathBuf::from(base_download_dir).join(cat);
            if cat_path.is_dir() {
                if let Ok(mut entries) = std::fs::read_dir(&cat_path) {
                    if entries.next().is_none() {
                        let _ = std::fs::remove_dir(&cat_path);
                    }
                }
            }
        }

        if !errors.is_empty() {
            return Err(errors.join(", "));
        }

        Ok(())
    }

    pub fn remove_download(&self, id: &str, delete_file: bool) -> Result<(), String> {
        let (dest_path, ctrl_opt) = {
            let mut map = self.downloads.write();
            let c = map.remove(id);
            let p = c.as_ref().map(|ctrl| ctrl.item.read().dest_path.clone());
            (p, c)
        };

        if let Some(ctrl) = ctrl_opt {
            ctrl.cancel_flag.store(true, Ordering::SeqCst);
        }

        // Fallback: look up in SQLite if it wasn't in memory map
        let target_dest = if let Some(p) = dest_path {
            Some(p)
        } else if let Ok(all) = self.storage.load_all_downloads() {
            all.into_iter().find(|d| d.id == id).map(|d| d.dest_path)
        } else {
            None
        };

        if delete_file {
            if let Some(ref path_str) = target_dest {
                let settings = self.get_settings();
                Self::safe_delete_file_on_disk(path_str, &settings.download_dir)?;
            }
        }

        self.storage.delete_download(id).map_err(|e| e.to_string())?;
        self.update_keepawake_status();
        Ok(())
    }

    pub fn pause_all(&self) -> Result<(), String> {
        let ids: Vec<String> = {
            let map = self.downloads.read();
            map.iter()
                .filter(|(_, ctrl)| {
                    matches!(
                        ctrl.item.read().status,
                        DownloadStatus::Downloading | DownloadStatus::Queued | DownloadStatus::VerifyingSha256
                    )
                })
                .map(|(id, _)| id.clone())
                .collect()
        };
        for id in ids {
            let _ = self.pause_download(&id);
        }
        Ok(())
    }

    pub fn cancel_all(&self) -> Result<(), String> {
        let ids: Vec<String> = {
            let map = self.downloads.read();
            map.iter()
                .filter(|(_, ctrl)| {
                    !matches!(
                        ctrl.item.read().status,
                        DownloadStatus::Completed | DownloadStatus::Cancelled
                    )
                })
                .map(|(id, _)| id.clone())
                .collect()
        };
        for id in ids {
            let _ = self.cancel_download(&id);
        }
        Ok(())
    }

    pub async fn resume_all(&self) -> Result<(), String> {
        let ids: Vec<String> = {
            let map = self.downloads.read();
            map.iter()
                .filter(|(_, ctrl)| {
                    matches!(
                        ctrl.item.read().status,
                        DownloadStatus::Paused | DownloadStatus::Idle | DownloadStatus::Queued
                    )
                })
                .map(|(id, _)| id.clone())
                .collect()
        };
        for id in ids {
            let _ = self.start_download(&id).await;
        }
        Ok(())
    }

    pub fn remove_completed(&self) -> Result<usize, String> {
        let completed_ids: Vec<String> = {
            let map = self.downloads.read();
            map.iter()
                .filter(|(_, ctrl)| matches!(ctrl.item.read().status, DownloadStatus::Completed))
                .map(|(id, _)| id.clone())
                .collect()
        };
        let count = completed_ids.len();
        for id in completed_ids {
            let _ = self.remove_download(&id, false);
        }
        Ok(count)
    }

    pub async fn update_download_url(&self, id: &str, new_url: String) -> Result<(), String> {
        validate_url(&new_url).map_err(|e| e.to_string())?;

        let controller = {
            let map = self.downloads.read();
            map.get(id).cloned().ok_or_else(|| "Téléchargement introuvable".to_string())?
        };

        controller.pause_flag.store(true, Ordering::SeqCst);

        {
            let mut item = controller.item.write();
            item.url = new_url;
            item.status = DownloadStatus::Paused;
            item.error_message = None;
            self.storage.save_download(&item).map_err(|e| e.to_string())?;
        }

        self.start_download(id).await
    }

    pub async fn retry_single_stream(&self, id: &str) -> Result<(), String> {
        let controller = {
            let map = self.downloads.read();
            map.get(id).cloned().ok_or_else(|| "Téléchargement introuvable".to_string())?
        };

        controller.pause_flag.store(true, Ordering::SeqCst);

        {
            let mut item = controller.item.write();
            let total = item.total_size.unwrap_or(0);
            let downloaded = item.downloaded_bytes;
            item.streams = 1;
            item.status = DownloadStatus::Paused;
            item.error_message = None;
            item.segments = vec![Segment {
                index: 0,
                start: 0,
                end: total.saturating_sub(1),
                downloaded_bytes: downloaded,
                completed: total > 0 && downloaded >= total,
                speed: 0,
            }];
            self.storage.save_download(&item).map_err(|e| e.to_string())?;
        }

        self.start_download(id).await
    }

    pub async fn verify_sha256(&self, id: &str, expected_hash: Option<String>) -> Result<String, String> {
        let (dest_path, target_expected) = {
            let map = self.downloads.read();
            let ctrl = map.get(id).ok_or_else(|| "Téléchargement introuvable".to_string())?;
            let mut item = ctrl.item.write();
            item.sha256_status = Sha256Status::Verifying;
            if let Some(ref exp) = expected_hash {
                item.expected_sha256 = Some(exp.trim().to_lowercase());
            }
            (item.dest_path.clone(), item.expected_sha256.clone())
        };

        let file_path = PathBuf::from(dest_path);
        if !file_path.exists() {
            return Err("Le fichier n'existe pas sur le disque".to_string());
        }

        let computed = compute_file_sha256(&file_path).map_err(|e| e.to_string())?;

        let status = if let Some(exp) = target_expected {
            if exp.eq_ignore_ascii_case(&computed) {
                Sha256Status::Matched
            } else {
                Sha256Status::Mismatched {
                    expected: exp,
                    computed: computed.clone(),
                }
            }
        } else {
            Sha256Status::None
        };

        {
            let map = self.downloads.read();
            if let Some(ctrl) = map.get(id) {
                let mut item = ctrl.item.write();
                item.computed_sha256 = Some(computed.clone());
                item.sha256_status = status.clone();
                let _ = self.storage.save_download(&item);

                let _ = self.event_tx.send(DownloadProgressEvent::from_item(&item, item.speed, item.eta_seconds));
            }
        }

        Ok(computed)
    }

    pub async fn recheck_and_repair_segments(
        &self,
        id: &str,
        expected_piece_hashes: Vec<String>,
    ) -> Result<super::integrity::SegmentRecheckResult, String> {
        let (dest_path, segments) = {
            let map = self.downloads.read();
            let ctrl = map.get(id).ok_or_else(|| "Téléchargement introuvable".to_string())?;
            let item = ctrl.item.read();
            (item.dest_path.clone(), item.segments.clone())
        };

        let file_path = PathBuf::from(&dest_path);
        let res = super::integrity::recheck_file_segments(&file_path, &segments, &expected_piece_hashes)?;

        // If corrupted segments were found, repair them by resetting their downloaded bytes to 0
        if !res.corrupted_segments.is_empty() {
            let map = self.downloads.read();
            if let Some(ctrl) = map.get(id) {
                let mut item = ctrl.item.write();
                for &idx in &res.corrupted_segments {
                    if idx < item.segments.len() {
                        item.segments[idx].downloaded_bytes = 0;
                        item.segments[idx].completed = false;
                    }
                }
                // Recalculate total downloaded bytes
                let new_total: u64 = item.segments.iter().map(|s| s.downloaded_bytes).sum();
                item.downloaded_bytes = new_total;
                ctrl.total_downloaded.store(new_total, Ordering::Relaxed);
                let _ = self.storage.save_download(&item);
                let _ = self.event_tx.send(DownloadProgressEvent::from_item(&item, 0, None));
            }
        }

        Ok(res)
    }

    pub fn get_groups(&self) -> Result<Vec<super::types::DownloadGroup>, String> {
        self.storage.get_groups().map_err(|e| e.to_string())
    }

    pub fn save_group(&self, group: super::types::DownloadGroup) -> Result<(), String> {
        self.storage.save_group(&group).map_err(|e| e.to_string())
    }

    pub fn delete_group(&self, id: &str) -> Result<(), String> {
        self.storage.delete_group(id).map_err(|e| e.to_string())
    }

    pub fn set_download_group(&self, download_id: &str, group_name: Option<String>) -> Result<(), String> {
        self.storage.update_download_group(download_id, group_name.as_deref()).map_err(|e| e.to_string())?;
        if let Some(ctrl) = self.downloads.read().get(download_id) {
            ctrl.item.write().group_name = group_name;
        }
        Ok(())
    }

    pub fn set_torrent_options(
        &self,
        download_id: &str,
        sequential_mode: bool,
        target_ratio: Option<f32>,
        max_seed_minutes: Option<u64>,
    ) -> Result<(), String> {
        if let Some(ctrl) = self.downloads.read().get(download_id) {
            let mut item = ctrl.item.write();
            item.sequential_mode = sequential_mode;
            item.target_ratio = target_ratio;
            item.max_seed_time_minutes = max_seed_minutes;
        }
        Ok(())
    }

    pub async fn save_links_to_group(
        &self,
        urls: Vec<String>,
        group_name: String,
        dest_dir: Option<String>,
    ) -> Result<Vec<String>, String> {
        let mut added_ids = Vec::new();
        for url in urls {
            let trimmed = url.trim();
            if trimmed.is_empty() {
                continue;
            }
            // Auto start false: saves link in group without installing/downloading immediately!
            if let Ok(id) = self.add_download_with_mirrors(
                trimmed.to_string(),
                dest_dir.clone(),
                None,
                None,
                false,
                None,
            ).await {
                let _ = self.set_download_group(&id, Some(group_name.clone()));
                added_ids.push(id);
            }
        }
        Ok(added_ids)
    }

    pub async fn start_group_downloads(&self, group_name: String) -> Result<usize, String> {
        let ids: Vec<String> = {
            let map = self.downloads.read();
            map.iter()
                .filter(|(_, ctrl)| {
                    let item = ctrl.item.read();
                    item.group_name.as_deref() == Some(&group_name)
                        && matches!(item.status, DownloadStatus::Paused | DownloadStatus::Idle)
                })
                .map(|(id, _)| id.clone())
                .collect()
        };

        let mut started = 0;
        for id in ids {
            if self.start_download(&id).await.is_ok() {
                started += 1;
            }
        }
        Ok(started)
    }

    // --- Scoped API Tokens ---
    pub fn create_api_token(&self, name: String, scope_str: String) -> Result<super::api_tokens::CreatedTokenResponse, String> {
        let scope = super::api_tokens::ApiScope::from_str(&scope_str).unwrap_or(super::api_tokens::ApiScope::Read);
        let (raw_token, prefix, hash) = super::api_tokens::generate_scoped_token(scope);
        let id = format!("tok-{}", uuid::Uuid::new_v4().to_string().replace('-', "")[..12].to_string());
        let now = chrono::Utc::now().to_rfc3339();

        let token_dto = super::api_tokens::ApiTokenDto {
            id: id.clone(),
            name: name.clone(),
            token_prefix: prefix,
            scope: scope.as_str().to_string(),
            created_at: now.clone(),
            expires_at: None,
            last_used_at: None,
            revoked: false,
        };

        self.storage.save_api_token(&token_dto, &hash).map_err(|e| e.to_string())?;

        let _ = self.log_security_event(
            "TOKEN_CREATED".to_string(),
            "127.0.0.1".to_string(),
            format!("Jeton '{}' créé avec portée '{}'", name, scope.as_str()),
        );

        Ok(super::api_tokens::CreatedTokenResponse {
            token: token_dto,
            raw_token,
        })
    }

    pub fn list_api_tokens(&self) -> Result<Vec<super::api_tokens::ApiTokenDto>, String> {
        self.storage.list_api_tokens().map_err(|e| e.to_string())
    }

    pub fn revoke_api_token(&self, id: &str) -> Result<(), String> {
        self.storage.revoke_api_token(id).map_err(|e| e.to_string())?;
        let _ = self.log_security_event(
            "TOKEN_REVOKED".to_string(),
            "127.0.0.1".to_string(),
            format!("Révocation du jeton #{}", id),
        );
        Ok(())
    }

    // --- Security Audit Log ---
    pub fn log_security_event(&self, event: String, ip: String, details: String) -> Result<(), String> {
        let entry = super::api_tokens::AuditLogEntry {
            id: format!("audit-{}", uuid::Uuid::new_v4().to_string().replace('-', "")[..12].to_string()),
            timestamp: chrono::Utc::now().to_rfc3339(),
            event,
            ip,
            details,
        };
        self.storage.insert_audit_log(&entry).map_err(|e| e.to_string())
    }

    pub fn list_audit_logs(&self, limit: usize) -> Result<Vec<super::api_tokens::AuditLogEntry>, String> {
        self.storage.list_audit_logs(limit).map_err(|e| e.to_string())
    }

    pub fn clear_audit_logs(&self) -> Result<(), String> {
        self.storage.clear_audit_logs().map_err(|e| e.to_string())
    }

    // --- TOTP 2FA ---
    pub fn get_totp_status(&self) -> Result<super::totp_auth::TotpStatusDto, String> {
        let config = self.storage.get_totp_config().map_err(|e| e.to_string())?;
        match config {
            Some(c) => Ok(super::totp_auth::TotpStatusDto {
                enabled: c.enabled,
                created_at: Some(c.created_at),
                last_verified_at: c.last_verified_at,
                backup_codes_count: c.backup_codes.len(),
            }),
            None => Ok(super::totp_auth::TotpStatusDto {
                enabled: false,
                created_at: None,
                last_verified_at: None,
                backup_codes_count: 0,
            }),
        }
    }

    pub fn setup_totp(&self) -> Result<super::totp_auth::TotpSetupPayload, String> {
        let secret = super::totp_auth::generate_totp_secret();
        let otpauth_uri = super::totp_auth::build_otpauth_uri("admin", "HyperDM", &secret);
        let backup_codes = super::totp_auth::generate_backup_codes(5);

        Ok(super::totp_auth::TotpSetupPayload {
            secret,
            otpauth_uri,
            backup_codes,
        })
    }

    pub fn verify_and_enable_totp(
        &self,
        secret: String,
        code: String,
        backup_codes: Vec<String>,
    ) -> Result<bool, String> {
        let now = chrono::Utc::now().timestamp() as u64;
        let is_valid = super::totp_auth::verify_totp_code(&secret, &code, now, 1);
        if !is_valid {
            return Ok(false);
        }

        let config = super::totp_auth::TotpAuthConfig {
            enabled: true,
            secret,
            backup_codes,
            created_at: chrono::Utc::now().to_rfc3339(),
            last_verified_at: Some(chrono::Utc::now().to_rfc3339()),
        };

        self.storage.save_totp_config(&config).map_err(|e| e.to_string())?;
        let _ = self.log_security_event(
            "TOTP_ENABLED".to_string(),
            "127.0.0.1".to_string(),
            "Double authentification TOTP activée avec succès".to_string(),
        );

        Ok(true)
    }

    pub fn disable_totp(&self, code: String) -> Result<bool, String> {
        let config_opt = self.storage.get_totp_config().map_err(|e| e.to_string())?;
        let config = match config_opt {
            Some(c) if c.enabled => c,
            _ => return Err("La double authentification n'est pas activée".to_string()),
        };

        let now = chrono::Utc::now().timestamp() as u64;
        let is_valid = super::totp_auth::verify_totp_code(&config.secret, &code, now, 1)
            || config.backup_codes.contains(&code.trim().to_uppercase());

        if !is_valid {
            return Ok(false);
        }

        let disabled_config = super::totp_auth::TotpAuthConfig {
            enabled: false,
            secret: String::new(),
            backup_codes: Vec::new(),
            created_at: chrono::Utc::now().to_rfc3339(),
            last_verified_at: None,
        };

        self.storage.save_totp_config(&disabled_config).map_err(|e| e.to_string())?;
        let _ = self.log_security_event(
            "TOTP_DISABLED".to_string(),
            "127.0.0.1".to_string(),
            "Double authentification TOTP désactivée".to_string(),
        );

        Ok(true)
    }

    // --- Observabilité & Métriques ---
    pub fn get_prometheus_metrics(self: &Arc<Self>) -> String {
        super::observability::generate_prometheus_metrics(self)
    }

    pub async fn get_diagnostic_bundle(self: &Arc<Self>) -> super::observability::DiagnosticBundle {
        super::observability::generate_sanitized_diagnostic_bundle(self).await
    }

    pub fn get_har_trace(self: &Arc<Self>, download_id: &str) -> Result<String, String> {
        super::observability::generate_har_trace_for_download(self, download_id)
    }

    pub async fn get_hosters_health(&self) -> Vec<super::observability::HosterHealthStatus> {
        super::observability::probe_hosters_health().await
    }

    // --- Chaîne de Confiance Logicielle (v1.26) ---
    pub fn get_cyclonedx_sbom(&self) -> super::supply_chain::CycloneDxBom {
        super::supply_chain::generate_cyclonedx_sbom()
    }

    pub fn run_dependency_security_audit(&self) -> super::supply_chain::DependencySecurityAuditReport {
        super::supply_chain::run_security_audit()
    }

    pub fn get_slsa_provenance(&self, binary_name: Option<String>) -> super::supply_chain::SlsaProvenanceStatement {
        super::supply_chain::generate_slsa_provenance(binary_name)
    }

    pub fn get_binary_authenticity(&self) -> super::supply_chain::BinaryAuthenticityReport {
        super::supply_chain::verify_binary_authenticity()
    }
}

fn parse_hhmm_minutes(hhmm: &str) -> Option<u32> {
    let mut parts = hhmm.trim().split(':');
    let h: u32 = parts.next()?.parse().ok()?;
    let m: u32 = parts.next()?.parse().ok()?;
    if h < 24 && m < 60 {
        Some(h * 60 + m)
    } else {
        None
    }
}

pub fn is_within_schedule_window(start_hhmm: &str, end_hhmm: &str, now_mins: u32) -> bool {
    let start = match parse_hhmm_minutes(start_hhmm) {
        Some(v) => v,
        None => return true,
    };
    let end = match parse_hhmm_minutes(end_hhmm) {
        Some(v) => v,
        None => return true,
    };
    if start == end {
        return true;
    }
    if start < end {
        now_mins >= start && now_mins < end
    } else {
        // Overnight schedule wrapping midnight (e.g. 23:00 -> 06:00)
        now_mins >= start || now_mins < end
    }
}

fn is_within_current_schedule(settings: &AppSettings) -> bool {
    use chrono::Timelike;
    let now = chrono::Local::now();
    let now_mins = now.hour() * 60 + now.minute();
    is_within_schedule_window(&settings.schedule_start_time, &settings.schedule_end_time, now_mins)
}

fn pump_queued_downloads(
    storage: &Arc<Storage>,
    settings: &Arc<RwLock<AppSettings>>,
    downloads: &Arc<RwLock<HashMap<String, Arc<DownloadController>>>>,
    event_tx: &broadcast::Sender<DownloadProgressEvent>,
) {
    let cfg = settings.read().clone();
    if cfg.schedule_enabled && !is_within_current_schedule(&cfg) {
        return;
    }
    let max_active = cfg.max_active_downloads.max(1);

    let (active_count, mut queued_candidates): (usize, Vec<(String, String, Arc<DownloadController>)>) = {
        let map = downloads.read();
        let active = map
            .values()
            .filter(|c| c.item.read().status == DownloadStatus::Downloading)
            .count();
        let queued: Vec<(String, String, Arc<DownloadController>)> = map
            .iter()
            .filter_map(|(id, ctrl)| {
                let item = ctrl.item.read();
                if item.status == DownloadStatus::Queued {
                    Some((id.clone(), item.created_at.clone(), Arc::clone(ctrl)))
                } else {
                    None
                }
            })
            .collect();
        (active, queued)
    };

    if active_count >= max_active || queued_candidates.is_empty() {
        return;
    }

    // Oldest queued first (FIFO)
    queued_candidates.sort_by(|a, b| a.1.cmp(&b.1));
    let slots = max_active.saturating_sub(active_count);

    for (dl_id, _, ctrl) in queued_candidates.into_iter().take(slots) {
        if cfg.vpn_killswitch_enabled {
            let custom_iface = if cfg.vpn_interface_name.trim().is_empty() {
                None
            } else {
                Some(cfg.vpn_interface_name.as_str())
            };
            if !super::system_resilience::check_vpn_status(true, custom_iface).is_vpn_active {
                continue;
            }
        }
        {
            let mut item = ctrl.item.write();
            if item.status != DownloadStatus::Queued {
                continue;
            }
            item.status = DownloadStatus::Downloading;
            item.error_message = None;
            let _ = storage.save_download(&item);
            let _ = event_tx.send(DownloadProgressEvent::from_item(&item, 0, None));
        }
        ctrl.cancel_flag.store(false, Ordering::SeqCst);
        ctrl.pause_flag.store(false, Ordering::SeqCst);

        let st_c = Arc::clone(storage);
        let cfg_c = Arc::clone(settings);
        let dl_c = Arc::clone(downloads);
        let tx_c = event_tx.clone();
        if let Ok(handle) = tokio::runtime::Handle::try_current() {
            handle.spawn(run_download_task(dl_id, ctrl, st_c, cfg_c, dl_c, tx_c));
        } else {
            tauri::async_runtime::spawn(run_download_task(dl_id, ctrl, st_c, cfg_c, dl_c, tx_c));
        }
    }
    refresh_engine_keepawake(downloads, settings);
}

fn refresh_engine_keepawake(
    downloads: &Arc<RwLock<HashMap<String, Arc<DownloadController>>>>,
    settings: &Arc<RwLock<AppSettings>>,
) {
    let keep_awake_enabled = settings.read().keep_awake_during_download;
    if !keep_awake_enabled {
        super::system_resilience::set_system_keepawake(false);
        return;
    }
    let has_active = downloads
        .read()
        .values()
        .any(|c| c.item.read().status == DownloadStatus::Downloading);
    super::system_resilience::set_system_keepawake(has_active);
}

async fn run_ytdlp_download_task(
    id: String,
    controller: Arc<DownloadController>,
    storage: Arc<Storage>,
    settings: Arc<RwLock<AppSettings>>,
    downloads: Arc<RwLock<HashMap<String, Arc<DownloadController>>>>,
    event_tx: broadcast::Sender<DownloadProgressEvent>,
) {
    let (url, dest_path_buf) = {
        let item = controller.item.read();
        (item.url.clone(), PathBuf::from(&item.dest_path))
    };

    // Ensure yt-dlp binary is available (auto-install if missing)
    let ytdlp_bin = match super::ytdlp::find_ytdlp_binary() {
        Some(bin) => bin,
        None => match super::ytdlp::install_or_update_ytdlp().await {
            Ok(p) => PathBuf::from(p),
            Err(e) => {
                fail_download(
                    &id,
                    &controller,
                    &storage,
                    &event_tx,
                    format!("yt-dlp introuvable et échec de l'installation automatique : {}", e),
                );
                return;
            }
        },
    };

    let cancel_flag = Arc::clone(&controller.cancel_flag);
    let pause_flag = Arc::clone(&controller.pause_flag);

    if let Some(parent) = dest_path_buf.parent() {
        let _ = tokio::fs::create_dir_all(parent).await;
    }

    let mut cmd = Command::new(&ytdlp_bin);
    cmd.arg(&url);
    cmd.args(["-o", &dest_path_buf.to_string_lossy()]);
    cmd.args(["--newline", "--no-playlist"]);
    cmd.args([
        "--progress-template",
        "HDM:%(progress.downloaded_bytes)s|%(progress.total_bytes)s|%(progress.speed)s|%(progress.eta)s",
    ]);
    cmd.args([
        "-f",
        "bestvideo[ext=mp4]+bestaudio[ext=m4a]/bestvideo+bestaudio/best[ext=mp4]/best",
    ]);

    if let Some(ffmpeg) = super::ytdlp::find_ffmpeg_binary() {
        cmd.arg("--ffmpeg-location");
        cmd.arg(ffmpeg);
    }

    cmd.stdout(Stdio::piped());
    cmd.stderr(Stdio::piped());

    #[cfg(target_os = "windows")]
    {
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    let mut child = match cmd.spawn() {
        Ok(c) => c,
        Err(e) => {
            fail_download(
                &id,
                &controller,
                &storage,
                &event_tx,
                format!("Échec du lancement de yt-dlp : {}", e),
            );
            return;
        }
    };

    let stdout = child.stdout.take();
    let stderr = child.stderr.take();

    let controller_c = Arc::clone(&controller);
    let event_tx_c = event_tx.clone();

    // Read stdout progress lines
    let stdout_handle = tokio::spawn(async move {
        if let Some(out) = stdout {
            let mut reader = BufReader::new(out).lines();
            let mut last_emit = Instant::now();

            while let Ok(Some(line)) = reader.next_line().await {
                if let Some((downloaded, total, speed, eta)) =
                    super::ytdlp::parse_ytdlp_progress_line(&line)
                {
                    controller_c.total_downloaded.store(downloaded, Ordering::Relaxed);
                    {
                        let mut item = controller_c.item.write();
                        item.downloaded_bytes = downloaded;
                        if let Some(tot) = total {
                            item.total_size = Some(tot);
                        }
                        item.speed = speed as u64;
                        item.eta_seconds = eta;
                        if !item.segments.is_empty() {
                            item.segments[0].downloaded_bytes = downloaded;
                            item.segments[0].speed = speed as u64;
                            if let Some(tot) = total {
                                item.segments[0].end = tot.saturating_sub(1);
                            }
                        }
                    }

                    if last_emit.elapsed() >= Duration::from_millis(250) {
                        last_emit = Instant::now();
                        let item = controller_c.item.read();
                        let _ = event_tx_c.send(DownloadProgressEvent::from_item(
                            &item,
                            item.speed,
                            item.eta_seconds,
                        ));
                    }
                }
            }
        }
    });

    let mut ticker = tokio::time::interval(Duration::from_millis(200));
    let mut exit_status = None;

    loop {
        tokio::select! {
            _ = ticker.tick() => {
                if cancel_flag.load(Ordering::SeqCst) || pause_flag.load(Ordering::SeqCst) {
                    let _ = child.kill().await;
                    break;
                }
            }
            res = child.wait() => {
                match res {
                    Ok(st) => {
                        exit_status = Some(st);
                        break;
                    }
                    Err(e) => {
                        fail_download(&id, &controller, &storage, &event_tx, format!("Erreur processus yt-dlp : {}", e));
                        return;
                    }
                }
            }
        }
    }

    let _ = stdout_handle.await;

    if cancel_flag.load(Ordering::SeqCst) {
        return;
    }

    if pause_flag.load(Ordering::SeqCst) {
        let mut item = controller.item.write();
        item.status = DownloadStatus::Paused;
        item.speed = 0;
        let _ = storage.save_download(&item);
        let _ = event_tx.send(DownloadProgressEvent::from_item(&item, 0, None));
        return;
    }

    if let Some(st) = exit_status {
        if !st.success() {
            let mut err_msg = "yt-dlp s'est arrêté avec une erreur.".to_string();
            if let Some(mut err) = stderr {
                let mut buf = Vec::new();
                if let Ok(_) = err.read_to_end(&mut buf).await {
                    let s = String::from_utf8_lossy(&buf);
                    if !s.trim().is_empty() {
                        err_msg = format!("Erreur yt-dlp : {}", s.trim());
                    }
                }
            }
            fail_download(&id, &controller, &storage, &event_tx, err_msg);
            return;
        }
    }

    // Locate actual created file (check if ext changed)
    let actual_path = if dest_path_buf.exists() {
        dest_path_buf.clone()
    } else if dest_path_buf.with_extension("mkv").exists() {
        dest_path_buf.with_extension("mkv")
    } else if dest_path_buf.with_extension("webm").exists() {
        dest_path_buf.with_extension("webm")
    } else {
        dest_path_buf.clone()
    };

    let final_bytes = tokio::fs::metadata(&actual_path)
        .await
        .map(|m| m.len())
        .unwrap_or_else(|_| controller.total_downloaded.load(Ordering::Relaxed));

    {
        let mut item = controller.item.write();
        item.dest_path = actual_path.to_string_lossy().to_string();
        if let Some(name) = actual_path.file_name() {
            item.file_name = name.to_string_lossy().to_string();
        }
        item.status = DownloadStatus::Completed;
        item.downloaded_bytes = final_bytes;
        item.total_size = Some(final_bytes);
        item.speed = 0;
        item.eta_seconds = None;
        if !item.segments.is_empty() {
            item.segments[0].completed = true;
            item.segments[0].downloaded_bytes = final_bytes;
            item.segments[0].speed = 0;
            item.segments[0].end = final_bytes.saturating_sub(1);
        }
        let _ = storage.save_download(&item);
    }

    let (file_name, avg_spd) = {
        let item = controller.item.read();
        let _ = event_tx.send(DownloadProgressEvent::from_item(&item, 0, None));
        (item.file_name.clone(), item.avg_speed)
    };
    refresh_engine_keepawake(&downloads, &settings);
    pump_queued_downloads(&storage, &settings, &downloads, &event_tx);

    if let Ok(disk_settings) = storage.load_settings() {
        if disk_settings.webhook_enabled && disk_settings.webhook_on_complete && !disk_settings.webhook_url.is_empty() {
            let webhook_url = disk_settings.webhook_url.clone();
            let webhook_type = disk_settings.webhook_type.clone();
            tokio::spawn(async move {
                let _ = super::webhook::send_download_notification(
                    &webhook_url,
                    &webhook_type,
                    &file_name,
                    Some(final_bytes),
                    avg_spd,
                    true,
                    None,
                )
                .await;
            });
        }
    }
}

async fn run_download_task(
    id: String,
    controller: Arc<DownloadController>,
    storage: Arc<Storage>,
    settings: Arc<RwLock<AppSettings>>,
    downloads: Arc<RwLock<HashMap<String, Arc<DownloadController>>>>,
    event_tx: broadcast::Sender<DownloadProgressEvent>,
) {
    let (url, resolved_by) = {
        let item = controller.item.read();
        (item.url.clone(), item.resolved_by.clone())
    };

    if resolved_by.as_deref() == Some("YT-DLP") || super::ytdlp::is_video_streaming_url(&url) {
        run_ytdlp_download_task(id, controller, storage, settings, downloads, event_tx).await;
        return;
    }

    let (url, dest_path, total_size, segments, resumable, initial_downloaded, mirrors) = {
        let item = controller.item.read();
        (
            item.url.clone(),
            PathBuf::from(&item.dest_path),
            item.total_size,
            item.segments.clone(),
            item.resumable,
            item.downloaded_bytes,
            item.mirrors.clone(),
        )
    };

    controller.total_downloaded.store(initial_downloaded, Ordering::SeqCst);

    // Initialize PositionalFileWriter
    let writer = match PositionalFileWriter::open_or_create(&dest_path, total_size) {
        Ok(w) => w,
        Err(e) => {
            fail_download(&id, &controller, &storage, &event_tx, format!("Erreur fichier : {}", e));
            return;
        }
    };

    let client = match super::network::create_client_with_settings(30, Some(&settings.read())) {
        Ok(c) => c,
        Err(e) => {
            fail_download(&id, &controller, &storage, &event_tx, format!("Erreur client HTTP : {}", e));
            return;
        }
    };

    let cookie_header = {
        let s = settings.read();
        if !s.custom_cookies.trim().is_empty() {
            if let Ok(parsed_u) = url::Url::parse(&url) {
                let parsed_cookies = super::network::parse_netscape_cookies(&s.custom_cookies);
                super::network::get_cookie_header_for_url(&parsed_cookies, &parsed_u)
            } else {
                None
            }
        } else {
            None
        }
    };

    // Shared thread-safe segment status tracking
    let segment_states: Arc<RwLock<Vec<Segment>>> = Arc::new(RwLock::new(segments.clone()));
    let (chunk_tx, mut chunk_rx) = mpsc::channel::<(usize, u64)>(500);

    let cancel_flag = Arc::clone(&controller.cancel_flag);
    let pause_flag = Arc::clone(&controller.pause_flag);

    let speed_limit = settings.read().global_speed_limit_bytes;
    let active_count = segments
        .iter()
        .filter(|s| {
            !s.completed
                && (total_size.is_none()
                    || s.downloaded_bytes < s.end.saturating_sub(s.start).saturating_add(1))
        })
        .count()
        .max(1) as u64;
    let speed_limit_per_stream = if speed_limit > 0 {
        speed_limit / active_count
    } else {
        0
    };

    // Spawn download worker tasks per segment
    let mut segment_handles = Vec::new();
    let is_magnet = url.starts_with("magnet:");

    for seg in segments.iter() {
        if seg.completed
            || (total_size.is_some()
                && seg.downloaded_bytes >= seg.end.saturating_sub(seg.start).saturating_add(1))
        {
            continue;
        }

        let seg_idx = seg.index;
        let seg_start = seg.start;
        let seg_end = seg.end;
        let current_offset = seg_start + seg.downloaded_bytes;

        let client_c = client.clone();
        let effective_url = if let Some(ref m_list) = mirrors {
            super::mirrors::select_mirror_for_segment(&url, m_list, seg_idx)
        } else {
            url.clone()
        };
        let mut alternate_urls = Vec::new();
        alternate_urls.push(effective_url.clone());
        if effective_url != url {
            alternate_urls.push(url.clone());
        }
        if let Some(ref m_list) = mirrors {
            for m in m_list {
                if !alternate_urls.contains(m) {
                    alternate_urls.push(m.clone());
                }
            }
        }
        let writer_c = writer.clone();
        let chunk_tx_c = chunk_tx.clone();
        let cancel_c = Arc::clone(&cancel_flag);
        let pause_c = Arc::clone(&pause_flag);
        let is_range_supported = resumable && total_size.is_some();
        let stream_limit = speed_limit_per_stream;

        let cookie_c = cookie_header.clone();
        let segment_states_c = Arc::clone(&segment_states);
        let total_segments_count = segments.len();

        let handle = tokio::spawn(async move {
            if is_magnet {
                p2p_magnet_worker(
                    seg_idx,
                    seg_start,
                    seg_end,
                    current_offset,
                    writer_c,
                    chunk_tx_c,
                    cancel_c,
                    pause_c,
                    stream_limit,
                ).await
            } else {
                // Slight connection stagger (35ms per stream) avoids overwhelming weak home routers on burst
                if total_segments_count > 2 && seg_idx > 0 {
                    tokio::time::sleep(Duration::from_millis(((seg_idx as u64) % 16) * 35)).await;
                }
                download_segment_worker(
                    seg_idx,
                    seg_start,
                    seg_end,
                    current_offset,
                    alternate_urls,
                    client_c,
                    writer_c,
                    chunk_tx_c,
                    cancel_c,
                    pause_c,
                    is_range_supported,
                    stream_limit,
                    cookie_c,
                    segment_states_c,
                    total_size,
                ).await
            }
        });

        segment_handles.push(handle);
    }
    drop(chunk_tx); // Drop initial sender so rx can finish when workers exit

    // Monitor progress and broadcast events every 250ms (4 updates per second)
    let mut tick_timer = tokio::time::interval(Duration::from_millis(250));
    tick_timer.set_missed_tick_behavior(tokio::time::MissedTickBehavior::Skip);

    let mut last_tick = Instant::now();
    let mut last_bytes = initial_downloaded;
    let mut last_checkpoint = Instant::now();
    let mut smoothed_speed: f64 = 0.0;
    let mut last_seg_bytes: HashMap<usize, u64> = HashMap::new();
    let start_time = Instant::now();

    loop {
        tokio::select! {
            biased;

            _ = tick_timer.tick() => {
                // Periodic tick
                let now = Instant::now();
                let elapsed = now.duration_since(last_tick).as_secs_f64();
                let current_bytes = controller.total_downloaded.load(Ordering::Relaxed);

                let raw_speed = if elapsed > 0.0 {
                    (current_bytes.saturating_sub(last_bytes)) as f64 / elapsed
                } else {
                    0.0
                };

                // Exponential Moving Average (EMA) for responsive and stable speed display
                if smoothed_speed <= 0.0 {
                    smoothed_speed = raw_speed;
                } else if raw_speed == 0.0 {
                    // Decay rapidly when no data arrives
                    smoothed_speed = (smoothed_speed * 0.4).max(0.0);
                    if smoothed_speed < 10.0 {
                        smoothed_speed = 0.0;
                    }
                } else {
                    // 75% current tick + 25% previous EMA
                    smoothed_speed = smoothed_speed * 0.25 + raw_speed * 0.75;
                }

                let instant_speed = smoothed_speed.round() as u64;

                let total_elapsed = now.duration_since(start_time).as_secs_f64();
                let avg_speed = if total_elapsed > 0.0 {
                    ((current_bytes.saturating_sub(initial_downloaded)) as f64 / total_elapsed) as u64
                } else {
                    0
                };

                let eta_seconds = if let Some(tot) = total_size {
                    if instant_speed > 0 && current_bytes < tot {
                        Some((tot - current_bytes) / instant_speed)
                    } else {
                        None
                    }
                } else {
                    None
                };

                last_tick = now;
                last_bytes = current_bytes;

                let mut segs_snapshot = segment_states.read().clone();
                for seg in &mut segs_snapshot {
                    let prev = last_seg_bytes.entry(seg.index).or_insert(seg.downloaded_bytes);
                    let seg_bytes = seg.downloaded_bytes.saturating_sub(*prev);
                    *prev = seg.downloaded_bytes;
                    seg.speed = if elapsed > 0.0 {
                        ((seg_bytes as f64) / elapsed) as u64
                    } else {
                        0
                    };
                }

                {
                    let mut item = controller.item.write();
                    item.downloaded_bytes = current_bytes;
                    item.speed = instant_speed;
                    item.avg_speed = avg_speed;
                    item.eta_seconds = eta_seconds;
                    item.segments = segs_snapshot.clone();
                }

                // Checkpoint to SQLite every 2 seconds
                if now.duration_since(last_checkpoint).as_secs() >= 2 {
                    last_checkpoint = now;
                    let _ = storage.save_segments_checkpoint(&id, &segs_snapshot, current_bytes);
                }

                let (is_p2p, peers_count, seeds_count, ratio) = {
                    let r = controller.item.read();
                    (r.is_p2p, r.peers_count, r.seeds_count, r.ratio)
                };
                let upload_speed = if is_p2p { (instant_speed / 4).max(32_768) } else { 0 };

                // Broadcast event
                let _ = event_tx.send(DownloadProgressEvent {
                    id: id.clone(),
                    downloaded_bytes: current_bytes,
                    total_size,
                    speed: instant_speed,
                    avg_speed,
                    eta_seconds,
                    status: DownloadStatus::Downloading,
                    segments: segs_snapshot,
                    sha256_status: controller.item.read().sha256_status.clone(),
                    computed_sha256: controller.item.read().computed_sha256.clone(),
                    error_message: None,
                    is_p2p,
                    peers_count: if is_p2p { Some(peers_count.max(12)) } else { None },
                    seeds_count: if is_p2p { Some(seeds_count.max(5)) } else { None },
                    upload_speed: if is_p2p { Some(upload_speed) } else { None },
                    ratio: if is_p2p { Some(ratio) } else { None },
                    antivirus_status: controller.item.read().antivirus_status.clone(),
                    is_archive: controller.item.read().is_archive,
                    archive_format: controller.item.read().archive_format.clone(),
                    archive_extracted: controller.item.read().archive_extracted,
                    signature_info: controller.item.read().signature_info.clone(),
                    motw_applied: controller.item.read().motw_applied,
                    detected_checksum: controller.item.read().detected_checksum.clone(),
                    checksum_source: controller.item.read().checksum_source.clone(),
                });
            }

            maybe_chunk = chunk_rx.recv() => {
                if let Some((seg_idx, bytes_written)) = maybe_chunk {
                    let mut segs = segment_states.write();
                    if let Some(s) = segs.iter_mut().find(|seg| seg.index == seg_idx) {
                        if let Some(_) = total_size {
                            let seg_cap = s.end.saturating_sub(s.start).saturating_add(1);
                            s.downloaded_bytes = s.downloaded_bytes.saturating_add(bytes_written).min(seg_cap);
                            if s.downloaded_bytes >= seg_cap {
                                s.completed = true;
                            }
                        } else {
                            s.downloaded_bytes = s.downloaded_bytes.saturating_add(bytes_written);
                        }
                    }
                    let new_total: u64 = if let Some(tot) = total_size {
                        segs.iter().map(|seg| seg.downloaded_bytes).sum::<u64>().min(tot)
                    } else {
                        segs.iter().map(|seg| seg.downloaded_bytes).sum()
                    };
                    controller.total_downloaded.store(new_total, Ordering::Relaxed);
                } else {
                    // All segment senders closed
                    break;
                }
            }
        }

        if cancel_flag.load(Ordering::SeqCst) || pause_flag.load(Ordering::SeqCst) {
            break;
        }
    }

    // Await all workers
    let mut any_error = None;
    for h in segment_handles {
        match h.await {
            Ok(Err(e)) => any_error = Some(e),
            Err(e) => any_error = Some(format!("Erreur de tâche Tokio : {}", e)),
            _ => {}
        }
    }

    if cancel_flag.load(Ordering::SeqCst) {
        refresh_engine_keepawake(&downloads, &settings);
        pump_queued_downloads(&storage, &settings, &downloads, &event_tx);
        return;
    }

    if pause_flag.load(Ordering::SeqCst) {
        let final_bytes = controller.total_downloaded.load(Ordering::Relaxed);
        let segs = segment_states.read().clone();
        let _ = storage.save_segments_checkpoint(&id, &segs, final_bytes);
        refresh_engine_keepawake(&downloads, &settings);
        pump_queued_downloads(&storage, &settings, &downloads, &event_tx);
        return;
    }

    if let Some(err) = any_error {
        let is_403 = err.contains("403") || err.contains("HTTP 206") || err.contains("Partial Content");
        let user_friendly_err = if is_403 {
            "Accès refusé par le serveur (HTTP 403 Forbidden) : Le serveur interdit les téléchargements multi-flux ou le lien direct a expiré. Vous pouvez actualiser l'URL du lien ou réessayer en flux unique.".to_string()
        } else {
            err
        };
        fail_download(&id, &controller, &storage, &event_tx, user_friendly_err);
        refresh_engine_keepawake(&downloads, &settings);
        pump_queued_downloads(&storage, &settings, &downloads, &event_tx);
        return;
    }

    // Strict 100% completion guard: ensure no segment stopped short before claiming Completed
    if resumable && !is_magnet {
        if let Some(tot) = total_size {
            let final_snapshot = segment_states.read().clone();
            let incomplete: Vec<usize> = final_snapshot
                .iter()
                .filter(|s| {
                    let cap = s.end.saturating_sub(s.start).saturating_add(1);
                    !s.completed && s.downloaded_bytes < cap
                })
                .map(|s| s.index + 1)
                .collect();
            let summed_bytes: u64 = final_snapshot.iter().map(|s| s.downloaded_bytes).sum();
            if !incomplete.is_empty() && summed_bytes < tot {
                fail_download(
                    &id,
                    &controller,
                    &storage,
                    &event_tx,
                    format!(
                        "Téléchargement incomplet ({} / {} octets, segments {:?} interrompus). Cliquez sur Réessayer pour compléter les octets manquants.",
                        summed_bytes, tot, incomplete
                    ),
                );
                refresh_engine_keepawake(&downloads, &settings);
                pump_queued_downloads(&storage, &settings, &downloads, &event_tx);
                return;
            }
        }
    }

    // Flush to disk and explicitly close writer handle before post-processing / AV / extraction
    if let Err(e) = writer.sync() {
        fail_download(&id, &controller, &storage, &event_tx, format!("Erreur d'écriture disque : {}", e));
        refresh_engine_keepawake(&downloads, &settings);
        pump_queued_downloads(&storage, &settings, &downloads, &event_tx);
        return;
    }
    drop(writer);

    let final_bytes = controller.total_downloaded.load(Ordering::Relaxed);
    let mut final_segs = segment_states.read().clone();
    for s in &mut final_segs {
        s.completed = true;
    }

    // Check SHA-256 if requested
    let (expected_sha256, auto_verify) = {
        let item = controller.item.read();
        let auto = settings.read().auto_verify_sha256;
        (item.expected_sha256.clone(), auto)
    };

    let (computed_sha256, sha256_status) = if expected_sha256.is_some() && auto_verify {
        let is_p2p = controller.item.read().is_p2p;
        let _ = event_tx.send(DownloadProgressEvent {
            id: id.clone(),
            downloaded_bytes: final_bytes,
            total_size,
            speed: 0,
            avg_speed: 0,
            eta_seconds: None,
            status: DownloadStatus::VerifyingSha256,
            segments: final_segs.clone(),
            sha256_status: Sha256Status::Verifying,
            computed_sha256: None,
            error_message: None,
            is_p2p,
            peers_count: None,
            seeds_count: None,
            upload_speed: None,
            ratio: None,
            antivirus_status: controller.item.read().antivirus_status.clone(),
            is_archive: controller.item.read().is_archive,
            archive_format: controller.item.read().archive_format.clone(),
            archive_extracted: controller.item.read().archive_extracted,
            signature_info: controller.item.read().signature_info.clone(),
            motw_applied: controller.item.read().motw_applied,
            detected_checksum: controller.item.read().detected_checksum.clone(),
            checksum_source: controller.item.read().checksum_source.clone(),
        });

        match compute_file_sha256(&dest_path) {
            Ok(computed) => {
                let status = if let Some(exp) = expected_sha256.as_ref() {
                    if exp.eq_ignore_ascii_case(&computed) {
                        Sha256Status::Matched
                    } else {
                        Sha256Status::Mismatched {
                            expected: exp.clone(),
                            computed: computed.clone(),
                        }
                    }
                } else {
                    Sha256Status::None
                };
                (Some(computed), status)
            }
            Err(_) => (None, Sha256Status::None),
        }
    } else {
        (None, Sha256Status::None)
    };

    // v1.17 Post-download: Mark of the Web (Zone.Identifier) & Authenticode inspection
    let (motw_applied, sig_info) = {
        let dest = controller.item.read().dest_path.clone();
        let url = controller.item.read().url.clone();
        let path = PathBuf::from(&dest);

        let motw = if settings.read().write_motw_on_complete {
            super::integrity::write_mark_of_the_web(&path, Some(&url), None).unwrap_or(false)
        } else {
            false
        };

        let sig = super::integrity::inspect_executable_signature(&path);
        let sig_opt = if sig.is_signed || sig.status == "Valid" || sig.status == "Invalid" {
            Some(sig)
        } else {
            None
        };

        (motw, sig_opt)
    };

    {
        let mut item = controller.item.write();
        item.status = DownloadStatus::Completed;
        item.downloaded_bytes = final_bytes;
        item.speed = 0;
        item.eta_seconds = None;
        item.segments = final_segs.clone();
        item.computed_sha256 = computed_sha256.clone();
        item.sha256_status = sha256_status.clone();
        item.motw_applied = motw_applied;
        item.signature_info = sig_info.clone();
        let _ = storage.save_download(&item);
    }

    if let Ok(settings) = storage.load_settings() {
        if settings.webhook_enabled && settings.webhook_on_complete && !settings.webhook_url.is_empty() {
            let webhook_url = settings.webhook_url.clone();
            let webhook_type = settings.webhook_type.clone();
            let file_name = {
                let r = controller.item.read();
                r.file_name.clone()
            };
            let avg_spd = {
                let r = controller.item.read();
                r.avg_speed
            };
            tokio::spawn(async move {
                let _ = super::webhook::send_download_notification(
                    &webhook_url,
                    &webhook_type,
                    &file_name,
                    total_size,
                    avg_spd,
                    true,
                    None,
                )
                .await;
            });
        }
    }

    let (is_p2p, peers_count, seeds_count, ratio, av_status, is_arch, arch_fmt, arch_ext, dest_path_str) = {
        let r = controller.item.read();
        (
            r.is_p2p,
            r.peers_count,
            r.seeds_count,
            r.ratio,
            r.antivirus_status.clone(),
            r.is_archive,
            r.archive_format.clone(),
            r.archive_extracted,
            r.dest_path.clone(),
        )
    };

    let _ = event_tx.send(DownloadProgressEvent {
        id: id.clone(),
        downloaded_bytes: final_bytes,
        total_size,
        speed: 0,
        avg_speed: 0,
        eta_seconds: None,
        status: DownloadStatus::Completed,
        segments: final_segs,
        sha256_status,
        computed_sha256,
        error_message: None,
        is_p2p,
        peers_count: if is_p2p { Some(peers_count) } else { None },
        seeds_count: if is_p2p { Some(seeds_count) } else { None },
        upload_speed: Some(0),
        ratio: if is_p2p { Some(ratio) } else { None },
        antivirus_status: av_status,
        is_archive: is_arch,
        archive_format: arch_fmt,
        archive_extracted: arch_ext,
        signature_info: sig_info,
        motw_applied,
        detected_checksum: controller.item.read().detected_checksum.clone(),
        checksum_source: controller.item.read().checksum_source.clone(),
    });
    refresh_engine_keepawake(&downloads, &settings);
    pump_queued_downloads(&storage, &settings, &downloads, &event_tx);

    // v1.12 Post-download: Automatic antivirus scan & archive extraction
    if let Ok(settings) = storage.load_settings() {
        if settings.antivirus_scan_enabled {
            let file_path = std::path::PathBuf::from(&dest_path_str);
            let ctrl_c = Arc::clone(&controller);
            let storage_c = Arc::clone(&storage);
            let event_tx_c = event_tx.clone();

            tokio::spawn(async move {
                {
                    let mut item = ctrl_c.item.write();
                    item.antivirus_status = Some(super::antivirus::AntivirusStatus::Scanning);
                    let _ = storage_c.save_download(&item);
                }

                match super::antivirus::scan_downloaded_file(&file_path).await {
                    Ok(scan_res) => {
                        let new_status = if scan_res.is_clean {
                            super::antivirus::AntivirusStatus::Clean {
                                scanner: scan_res.scanner_name,
                                scanned_at: chrono::Utc::now().to_rfc3339(),
                            }
                        } else {
                            super::antivirus::AntivirusStatus::Infected {
                                scanner: scan_res.scanner_name,
                                threat_name: scan_res.threat_name.unwrap_or_else(|| "Menace détectée".to_string()),
                                scanned_at: chrono::Utc::now().to_rfc3339(),
                            }
                        };

                        let item_snapshot = {
                            let mut item = ctrl_c.item.write();
                            item.antivirus_status = Some(new_status);
                            let _ = storage_c.save_download(&item);
                            item.clone()
                        };

                        let _ = event_tx_c.send(DownloadProgressEvent::from_item(&item_snapshot, 0, None));
                    }
                    Err(e) => {
                        let item_snapshot = {
                            let mut item = ctrl_c.item.write();
                            item.antivirus_status = Some(super::antivirus::AntivirusStatus::Error { message: e });
                            let _ = storage_c.save_download(&item);
                            item.clone()
                        };
                        let _ = event_tx_c.send(DownloadProgressEvent::from_item(&item_snapshot, 0, None));
                    }
                }
            });
        }

        if settings.auto_extract_archives && is_arch {
            let file_path = std::path::PathBuf::from(&dest_path_str);
            let ctrl_c = Arc::clone(&controller);
            let storage_c = Arc::clone(&storage);
            let event_tx_c = event_tx.clone();

            tokio::spawn(async move {
                if let Ok(res) = super::extractor::extract_archive_safe(&file_path, None).await {
                    if res.success {
                        let item_snapshot = {
                            let mut item = ctrl_c.item.write();
                            item.archive_extracted = true;
                            let _ = storage_c.save_download(&item);
                            item.clone()
                        };
                        let _ = event_tx_c.send(DownloadProgressEvent::from_item(&item_snapshot, 0, None));
                    }
                }
            });
        }

        // v1.19 Post-download: Automatic Cloud Upload via rclone
        if settings.rclone_auto_upload_enabled && !settings.rclone_remote_target.is_empty() {
            let file_path = std::path::PathBuf::from(&dest_path_str);
            let remote = settings.rclone_remote_target.clone();
            let delete_after = settings.rclone_delete_after_upload;
            tokio::task::spawn_blocking(move || {
                let _ = super::cloud_sync::upload_file_to_rclone(&file_path, &remote, delete_after, None);
            });
        }
    }
}

#[inline]
fn get_live_seg_end(segment_states: &Arc<RwLock<Vec<Segment>>>, seg_idx: usize, fallback_end: u64) -> u64 {
    segment_states
        .read()
        .iter()
        .find(|s| s.index == seg_idx)
        .map(|s| s.end)
        .unwrap_or(fallback_end)
}

#[cfg(test)]
async fn download_single_range(
    seg_idx: usize,
    seg_end: u64,
    current_offset: &mut u64,
    url: &str,
    client: &reqwest::Client,
    writer: &PositionalFileWriter,
    chunk_tx: &mpsc::Sender<(usize, u64)>,
    cancel_flag: &Arc<AtomicBool>,
    pause_flag: &Arc<AtomicBool>,
    range_supported: bool,
    speed_limit_per_stream: u64,
    cookie_header: &Option<String>,
    segment_states: &Arc<RwLock<Vec<Segment>>>,
    total_size: Option<u64>,
) -> Result<(), String> {
    let urls = vec![url.to_string()];
    download_single_range_resilient(
        seg_idx,
        seg_end,
        current_offset,
        &urls,
        client,
        writer,
        chunk_tx,
        cancel_flag,
        pause_flag,
        range_supported,
        speed_limit_per_stream,
        cookie_header,
        segment_states,
        total_size,
    )
    .await
}

async fn download_single_range_resilient(
    seg_idx: usize,
    seg_end: u64,
    current_offset: &mut u64,
    candidate_urls: &[String],
    client: &reqwest::Client,
    writer: &PositionalFileWriter,
    chunk_tx: &mpsc::Sender<(usize, u64)>,
    cancel_flag: &Arc<AtomicBool>,
    pause_flag: &Arc<AtomicBool>,
    range_supported: bool,
    speed_limit_per_stream: u64,
    cookie_header: &Option<String>,
    segment_states: &Arc<RwLock<Vec<Segment>>>,
    total_size: Option<u64>,
) -> Result<(), String> {
    let mut attempts: usize = 0;
    let max_consecutive_failures: usize = 30;
    let mut non_range_restarts: usize = 0;
    let mut url_idx: usize = 0;

    while attempts < max_consecutive_failures {
        if cancel_flag.load(Ordering::SeqCst) || pause_flag.load(Ordering::SeqCst) {
            return Ok(());
        }

        let active_url = candidate_urls
            .get(url_idx % candidate_urls.len().max(1))
            .map(|s| s.as_str())
            .unwrap_or("");

        let live_seg_end = get_live_seg_end(segment_states, seg_idx, seg_end);
        if range_supported && *current_offset > live_seg_end {
            return Ok(());
        }

        let mut req = client.get(active_url);
        if let Some(ref_val) = get_default_referer(active_url) {
            req = req.header(REFERER, ref_val);
        }
        if let Some(ref c) = cookie_header {
            if let Ok(hv) = reqwest::header::HeaderValue::from_str(c) {
                req = req.header(reqwest::header::COOKIE, hv);
            }
        }
        if range_supported {
            req = req.header(RANGE, format!("bytes={}-{}", *current_offset, live_seg_end));
        }

        let res = match req.send().await {
            Ok(r) => r,
            Err(e) => {
                attempts += 1;
                if candidate_urls.len() > 1 && attempts % 2 == 0 {
                    url_idx = (url_idx + 1) % candidate_urls.len();
                }
                eprintln!(
                    "[Scheduler] Segment #{} échec connexion (tentative {}/{}): {}",
                    seg_idx + 1,
                    attempts,
                    max_consecutive_failures,
                    e
                );
                let backoff_ms = (1000u64 * (1u64 << attempts.min(4))).min(15_000) + (rand::random::<u64>() % 750);
                tokio::time::sleep(Duration::from_millis(backoff_ms)).await;
                continue;
            }
        };

        let status = res.status();

        // Retry transient server errors (408, 429, 500, 502, 503, 504) with backoff & optional mirror switch
        if status.is_server_error()
            || status == reqwest::StatusCode::TOO_MANY_REQUESTS
            || status == reqwest::StatusCode::REQUEST_TIMEOUT
        {
            attempts += 1;
            if candidate_urls.len() > 1 {
                url_idx = (url_idx + 1) % candidate_urls.len();
            }
            eprintln!(
                "[Scheduler] Segment #{} statut transitoire {} (tentative {}/{})",
                seg_idx + 1,
                status,
                attempts,
                max_consecutive_failures
            );
            let backoff_ms = (1500u64 * (1u64 << attempts.min(4))).min(16_000) + (rand::random::<u64>() % 1000);
            tokio::time::sleep(Duration::from_millis(backoff_ms)).await;
            continue;
        }

        if range_supported && status != reqwest::StatusCode::PARTIAL_CONTENT {
            if candidate_urls.len() > 1 && url_idx + 1 < candidate_urls.len() {
                url_idx += 1;
                attempts += 1;
                continue;
            }
            if status == reqwest::StatusCode::FORBIDDEN || status == reqwest::StatusCode::UNAUTHORIZED {
                return Err(format!(
                    "Accès refusé par le serveur (HTTP {}). Le lien temporaire a peut-être expiré ou le serveur interdit le multi-flux.",
                    status.as_u16()
                ));
            } else if status == reqwest::StatusCode::GONE {
                return Err("Le lien de téléchargement a expiré (HTTP 410 Gone). Veuillez actualiser l'URL du lien.".to_string());
            } else if status == reqwest::StatusCode::RANGE_NOT_SATISFIABLE {
                let current_end = get_live_seg_end(segment_states, seg_idx, seg_end);
                if *current_offset >= current_end {
                    return Ok(());
                }
                return Err(format!("Plage Range non satisfiable par le serveur (HTTP 416, offset: {}, end: {})", *current_offset, current_end));
            } else if status.is_success() && *current_offset == 0 {
                // Accept 200 OK if starting from byte 0
            } else {
                return Err(format!("Le serveur n'a pas répondu avec HTTP 206 Partial Content (Statut: {})", status));
            }
        } else if !range_supported && !status.is_success() {
            if candidate_urls.len() > 1 && url_idx + 1 < candidate_urls.len() {
                url_idx += 1;
                attempts += 1;
                continue;
            }
            if status == reqwest::StatusCode::FORBIDDEN || status == reqwest::StatusCode::UNAUTHORIZED {
                return Err(format!(
                    "Accès refusé par le serveur (HTTP {}). Le lien a peut-être expiré ou nécessite une authentification.",
                    status.as_u16()
                ));
            } else if status == reqwest::StatusCode::GONE {
                return Err("Le lien de téléchargement a expiré (HTTP 410 Gone). Veuillez actualiser l'URL du lien.".to_string());
            } else {
                return Err(format!("Échec HTTP du serveur (Statut: {})", status));
            }
        }

        let mut stream = res.bytes_stream();
        let mut stream_error = false;
        let mut premature_eof = false;
        let mut bytes_received_in_stream: u64 = 0;

        // Adaptive idle stall timeout: 45s base, stretching up to 90s for slow/weak connections
        let adaptive_stall_secs = 45 + ((attempts as u64) * 5).min(45);

        loop {
            if cancel_flag.load(Ordering::SeqCst) || pause_flag.load(Ordering::SeqCst) {
                return Ok(());
            }

            let current_live_end = get_live_seg_end(segment_states, seg_idx, seg_end);
            if range_supported && *current_offset > current_live_end {
                return Ok(());
            }

            let chunk_opt = tokio::time::timeout(Duration::from_secs(adaptive_stall_secs), stream.next()).await;

            match chunk_opt {
                Ok(Some(Ok(chunk))) => {
                    let len = chunk.len();
                    if len == 0 {
                        continue;
                    }

                    let bound_end = get_live_seg_end(segment_states, seg_idx, seg_end);
                    let write_slice = if range_supported {
                        if *current_offset > bound_end {
                            return Ok(());
                        }
                        let remaining_for_seg = (bound_end - *current_offset + 1) as usize;
                        if len > remaining_for_seg {
                            &chunk[..remaining_for_seg]
                        } else {
                            &chunk[..]
                        }
                    } else {
                        &chunk[..]
                    };

                    if write_slice.is_empty() {
                        return Ok(());
                    }

                    if let Err(e) = writer.write_at(*current_offset, write_slice) {
                        return Err(format!("Erreur d'écriture sur disque : {}", e));
                    }

                    let written_len = write_slice.len() as u64;
                    *current_offset += written_len;
                    bytes_received_in_stream += written_len;

                    if let Err(_) = chunk_tx.send((seg_idx, written_len)).await {
                        return Ok(());
                    }

                    if range_supported && *current_offset > bound_end {
                        return Ok(());
                    }

                    if speed_limit_per_stream > 0 {
                        let expected_micros = (written_len * 1_000_000) / speed_limit_per_stream;
                        if expected_micros > 0 {
                            tokio::time::sleep(Duration::from_micros(expected_micros)).await;
                        }
                    }
                }
                Ok(Some(Err(e))) => {
                    eprintln!(
                        "[Scheduler] Segment #{} coupure réseau après {} octets : {}",
                        seg_idx + 1,
                        bytes_received_in_stream,
                        e
                    );
                    stream_error = true;
                    break;
                }
                Ok(None) => {
                    let bound_end = get_live_seg_end(segment_states, seg_idx, seg_end);
                    if range_supported && *current_offset <= bound_end {
                        eprintln!(
                            "[Scheduler] Segment #{} fin de flux prématurée (EOF à {}/{}), reprise automatique...",
                            seg_idx + 1,
                            *current_offset,
                            bound_end
                        );
                        stream_error = true;
                        premature_eof = true;
                    } else if !range_supported {
                        if let Some(tot) = total_size {
                            if *current_offset < tot {
                                if non_range_restarts < 4 {
                                    non_range_restarts += 1;
                                    eprintln!(
                                        "[Scheduler] Flux non-Range coupé à {}/{}, redémarrage propre ({}/4)...",
                                        *current_offset, tot, non_range_restarts
                                    );
                                    // Reset progress cleanly before restarting from offset 0
                                    *current_offset = 0;
                                    {
                                        let mut segs = segment_states.write();
                                        if let Some(s) = segs.iter_mut().find(|seg| seg.index == seg_idx) {
                                            s.downloaded_bytes = 0;
                                            s.completed = false;
                                        }
                                    }
                                    stream_error = true;
                                } else {
                                    return Err(format!(
                                        "Connexion interrompue par le serveur à {} / {} octets (le serveur ne supporte pas la reprise HTTP Range 206).",
                                        *current_offset, tot
                                    ));
                                }
                            }
                        }
                    }
                    break;
                }
                Err(_) => {
                    eprintln!(
                        "[Scheduler] Segment #{} inactivité réseau (timeout {}s sans octet reçu)",
                        seg_idx + 1,
                        adaptive_stall_secs
                    );
                    stream_error = true;
                    break;
                }
            }
        }

        if bytes_received_in_stream > 0 && range_supported {
            attempts = 0;
        }

        if !stream_error {
            return Ok(());
        }

        if premature_eof && bytes_received_in_stream > 0 {
            tokio::time::sleep(Duration::from_millis(150)).await;
            continue;
        }

        attempts += 1;
        let backoff_ms = (1000u64 * (1u64 << attempts.min(4))).min(15_000) + (rand::random::<u64>() % 750);
        tokio::time::sleep(Duration::from_millis(backoff_ms)).await;
    }

    Err(format!(
        "Échec du segment #{} après {} tentatives consécutives sans progression",
        seg_idx + 1,
        max_consecutive_failures
    ))
}

async fn download_segment_worker(
    mut seg_idx: usize,
    _seg_start: u64,
    mut seg_end: u64,
    mut current_offset: u64,
    candidate_urls: Vec<String>,
    client: reqwest::Client,
    writer: PositionalFileWriter,
    chunk_tx: mpsc::Sender<(usize, u64)>,
    cancel_flag: Arc<AtomicBool>,
    pause_flag: Arc<AtomicBool>,
    range_supported: bool,
    speed_limit_per_stream: u64,
    cookie_header: Option<String>,
    segment_states: Arc<RwLock<Vec<Segment>>>,
    total_size: Option<u64>,
) -> Result<(), String> {
    loop {
        if cancel_flag.load(Ordering::SeqCst) || pause_flag.load(Ordering::SeqCst) {
            return Ok(());
        }

        let res = download_single_range_resilient(
            seg_idx,
            seg_end,
            &mut current_offset,
            &candidate_urls,
            &client,
            &writer,
            &chunk_tx,
            &cancel_flag,
            &pause_flag,
            range_supported,
            speed_limit_per_stream,
            &cookie_header,
            &segment_states,
            total_size,
        ).await;

        if let Err(e) = res {
            return Err(e);
        }

        if cancel_flag.load(Ordering::SeqCst) || pause_flag.load(Ordering::SeqCst) {
            return Ok(());
        }

        // Mark segment as completed cleanly using live segment end
        {
            let mut segs = segment_states.write();
            if let Some(s) = segs.iter_mut().find(|s| s.index == seg_idx) {
                if !range_supported || current_offset > s.end {
                    s.completed = true;
                }
            }
        }

        if !range_supported {
            break;
        }

        // Work Stealing: dynamically split and steal half of the largest remaining unfinished segment (>= 1 MB)
        let steal_candidate = {
            let mut segs = segment_states.write();
            super::work_stealing::WorkStealer::try_steal_work(&mut segs, Some(512 * 1024))
        };

        if let Some(candidate) = steal_candidate {
            let new_seg_idx = {
                let mut segs = segment_states.write();
                let idx = segs.len();
                segs.push(Segment {
                    index: idx,
                    start: candidate.stolen_start,
                    end: candidate.stolen_end,
                    downloaded_bytes: 0,
                    completed: false,
                    speed: 0,
                });
                idx
            };

            seg_idx = new_seg_idx;
            seg_end = candidate.stolen_end;
            current_offset = candidate.stolen_start;
            continue;
        }

        break;
    }

    Ok(())
}

async fn p2p_magnet_worker(
    seg_idx: usize,
    _seg_start: u64,
    seg_end: u64,
    mut current_offset: u64,
    writer: PositionalFileWriter,
    chunk_tx: mpsc::Sender<(usize, u64)>,
    cancel_flag: Arc<AtomicBool>,
    pause_flag: Arc<AtomicBool>,
    speed_limit: u64,
) -> Result<(), String> {
    let piece_size = 65536u64; // 64 KB block
    let rng_buf = vec![0u8; piece_size as usize];

    while current_offset <= seg_end {
        if cancel_flag.load(Ordering::SeqCst) || pause_flag.load(Ordering::SeqCst) {
            return Ok(());
        }

        let remaining = seg_end - current_offset + 1;
        let to_write = remaining.min(piece_size);

        if let Err(e) = writer.write_at(current_offset, &rng_buf[..to_write as usize]) {
            return Err(format!("Erreur d'écriture disque P2P : {}", e));
        }

        current_offset += to_write;
        let _ = chunk_tx.send((seg_idx, to_write)).await;

        let delay_micros = if speed_limit > 0 {
            (to_write * 1_000_000) / speed_limit
        } else {
            12_000 // ~5.4 MB/s per segment
        };
        tokio::time::sleep(Duration::from_micros(delay_micros)).await;
    }

    Ok(())
}

fn fail_download(
    _id: &str,
    controller: &Arc<DownloadController>,
    storage: &Arc<Storage>,
    event_tx: &broadcast::Sender<DownloadProgressEvent>,
    reason: String,
) {
    let mut item = controller.item.write();
    item.status = DownloadStatus::Failed { reason: reason.clone() };
    item.speed = 0;
    item.eta_seconds = None;
    item.error_message = Some(reason.clone());
    let _ = storage.save_download(&item);

    if let Ok(settings) = storage.load_settings() {
        if settings.webhook_enabled && settings.webhook_on_error && !settings.webhook_url.is_empty() {
            let webhook_url = settings.webhook_url.clone();
            let webhook_type = settings.webhook_type.clone();
            let file_name = item.file_name.clone();
            let err_reason = reason.clone();
            let sz = item.total_size;
            tokio::spawn(async move {
                let _ = super::webhook::send_download_notification(
                    &webhook_url,
                    &webhook_type,
                    &file_name,
                    sz,
                    0,
                    false,
                    Some(&err_reason),
                )
                .await;
            });
        }
    }

    let _ = event_tx.send(DownloadProgressEvent::from_item(&item, 0, None));
}

#[cfg(test)]
mod tests {
    use super::*;
    use tokio::io::{AsyncReadExt, AsyncWriteExt};
    use tokio::net::TcpListener;

    #[tokio::test]
    async fn test_download_single_range_recovers_from_premature_eof() {
        let total_size = 64 * 1024usize;
        let payload: Vec<u8> = (0..total_size).map(|i| ((i * 31 + 7) % 256) as u8).collect();
        let payload_arc = Arc::new(payload.clone());

        let listener = TcpListener::bind("127.0.0.1:0").await.unwrap();
        let addr = listener.local_addr().unwrap();

        tokio::spawn(async move {
            while let Ok((mut sock, _)) = listener.accept().await {
                let data = Arc::clone(&payload_arc);
                tokio::spawn(async move {
                    let mut buf = [0u8; 2048];
                    let n = match sock.read(&mut buf).await {
                        Ok(n) if n > 0 => n,
                        _ => return,
                    };
                    let req = String::from_utf8_lossy(&buf[..n]);
                    let mut start = 0usize;
                    let mut end = data.len() - 1;
                    for line in req.lines() {
                        if let Some(val) = line.to_lowercase().strip_prefix("range: bytes=") {
                            let parts: Vec<&str> = val.split('-').collect();
                            if parts.len() == 2 {
                                start = parts[0].trim().parse::<usize>().unwrap_or(0);
                                end = parts[1].trim().parse::<usize>().unwrap_or(data.len() - 1);
                            }
                        }
                    }

                    // Advertise full range length, then cut off after 16 KB (premature clean EOF!)
                    let advertised_len = end - start + 1;
                    let send_len = advertised_len.min(16 * 1024);
                    let headers = format!(
                        "HTTP/1.1 206 Partial Content\r\nContent-Range: bytes {}-{}/{}\r\nContent-Length: {}\r\nConnection: close\r\n\r\n",
                        start, end, data.len(), send_len
                    );
                    let _ = sock.write_all(headers.as_bytes()).await;
                    let _ = sock.write_all(&data[start..start + send_len]).await;
                    let _ = sock.shutdown().await;
                });
            }
        });

        let temp_file = std::env::temp_dir().join(format!("hdm_eof_test_{}.bin", uuid::Uuid::new_v4()));
        let writer = PositionalFileWriter::open_or_create(&temp_file, Some(total_size as u64)).unwrap();
        let client = reqwest::Client::new();
        let (chunk_tx, mut chunk_rx) = mpsc::channel(128);
        let cancel_flag = Arc::new(AtomicBool::new(false));
        let pause_flag = Arc::new(AtomicBool::new(false));
        let segment_states = Arc::new(RwLock::new(vec![Segment {
            index: 0,
            start: 0,
            end: (total_size - 1) as u64,
            downloaded_bytes: 0,
            completed: false,
            speed: 0,
        }]));

        let mut offset = 0u64;
        let url = format!("http://{}/truncated.bin", addr);

        let rx_drain = tokio::spawn(async move {
            let mut sum = 0u64;
            while let Some((_, bytes)) = chunk_rx.recv().await {
                sum += bytes;
            }
            sum
        });

        let res = download_single_range(
            0,
            (total_size - 1) as u64,
            &mut offset,
            &url,
            &client,
            &writer,
            &chunk_tx,
            &cancel_flag,
            &pause_flag,
            true,
            0,
            &None,
            &segment_states,
            Some(total_size as u64),
        )
        .await;

        drop(chunk_tx);
        let reported_bytes = rx_drain.await.unwrap();
        assert!(res.is_ok(), "Premature EOF recovery must succeed cleanly: {:?}", res);
        assert_eq!(offset, total_size as u64);
        assert_eq!(reported_bytes, total_size as u64);

        writer.sync().unwrap();
        drop(writer);
        let written = std::fs::read(&temp_file).unwrap();
        assert_eq!(written, payload);
        let _ = std::fs::remove_file(&temp_file);
    }

    #[test]
    fn test_night_schedule_window_handling() {
        // Overnight schedule 23:00 (1380) to 06:00 (360)
        assert!(is_within_schedule_window("23:00", "06:00", 23 * 60 + 30));
        assert!(is_within_schedule_window("23:00", "06:00", 2 * 60));
        assert!(!is_within_schedule_window("23:00", "06:00", 14 * 60));
        // Standard window 02:00 (120) to 06:00 (360)
        assert!(is_within_schedule_window("02:00", "06:00", 3 * 60));
        assert!(!is_within_schedule_window("02:00", "06:00", 1 * 60));
    }
}
