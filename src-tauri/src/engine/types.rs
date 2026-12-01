use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum DownloadStatus {
    Idle,
    Analyzing,
    Queued,
    Downloading,
    Paused,
    Completed,
    Failed { reason: String },
    VerifyingSha256,
    Cancelled,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum Sha256Status {
    None,
    Verifying,
    Matched,
    Mismatched { computed: String, expected: String },
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Segment {
    pub index: usize,
    pub start: u64,
    pub end: u64,
    pub downloaded_bytes: u64,
    pub completed: bool,
    pub speed: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ResourceMetadata {
    pub url: String,
    pub final_url: String,
    pub file_name: String,
    pub total_size: Option<u64>,
    pub accepts_ranges: bool,
    pub etag: Option<String>,
    pub last_modified: Option<String>,
    pub content_type: Option<String>,
    #[serde(default)]
    pub is_html_landing_page: bool,
    #[serde(default)]
    pub warning: Option<String>,
    #[serde(default)]
    pub is_hls: bool,
    #[serde(default)]
    pub hls_segments_count: Option<usize>,
    #[serde(default)]
    pub is_p2p: bool,
    #[serde(default)]
    pub info_hash: Option<String>,
    #[serde(default)]
    pub torrent_files: Option<Vec<super::torrent::TorrentFileItem>>,
    #[serde(default)]
    pub trackers: Option<Vec<String>>,
    #[serde(default)]
    pub web_seeds: Option<Vec<String>>,
    #[serde(default)]
    pub peers_count: Option<usize>,
    #[serde(default)]
    pub seeds_count: Option<usize>,
    #[serde(default)]
    pub mirrors: Option<Vec<String>>,
    #[serde(default)]
    pub resolved_by: Option<String>,
    #[serde(default)]
    pub needs_user_action: Option<UserActionInfo>,
    #[serde(default)]
    pub detected_checksum: Option<String>,
    #[serde(default)]
    pub checksum_source: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct UserActionInfo {
    pub action_type: String, // "wait" | "captcha" | "login" | "apikey"
    pub seconds: Option<u32>,
    pub page_url: Option<String>,
    pub provider: Option<String>,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DownloadItem {
    pub id: String,
    pub url: String,
    pub file_name: String,
    pub dest_path: String,
    pub total_size: Option<u64>,
    pub downloaded_bytes: u64,
    pub status: DownloadStatus,
    pub streams: usize,
    pub speed: u64,
    pub avg_speed: u64,
    pub eta_seconds: Option<u64>,
    pub segments: Vec<Segment>,
    pub expected_sha256: Option<String>,
    pub computed_sha256: Option<String>,
    pub sha256_status: Sha256Status,
    pub resumable: bool,
    pub created_at: String,
    pub updated_at: String,
    pub etag: Option<String>,
    pub last_modified: Option<String>,
    pub error_message: Option<String>,
    #[serde(default)]
    pub is_p2p: bool,
    #[serde(default)]
    pub info_hash: Option<String>,
    #[serde(default)]
    pub torrent_files: Option<Vec<super::torrent::TorrentFileItem>>,
    #[serde(default)]
    pub peers_count: usize,
    #[serde(default)]
    pub seeds_count: usize,
    #[serde(default)]
    pub upload_speed: u64,
    #[serde(default)]
    pub uploaded_bytes: u64,
    #[serde(default)]
    pub ratio: f32,
    #[serde(default)]
    pub mirrors: Option<Vec<String>>,
    #[serde(default)]
    pub resolved_by: Option<String>,
    #[serde(default)]
    pub antivirus_status: Option<super::antivirus::AntivirusStatus>,
    #[serde(default)]
    pub is_archive: bool,
    #[serde(default)]
    pub archive_format: Option<String>,
    #[serde(default)]
    pub is_multi_part: bool,
    #[serde(default)]
    pub archive_extracted: bool,
    #[serde(default)]
    pub signature_info: Option<super::integrity::SignatureInspectionResult>,
    #[serde(default)]
    pub motw_applied: bool,
    #[serde(default)]
    pub detected_checksum: Option<String>,
    #[serde(default)]
    pub checksum_source: Option<String>,
    #[serde(default)]
    pub group_name: Option<String>,
    #[serde(default)]
    pub sequential_mode: bool,
    #[serde(default)]
    pub target_ratio: Option<f32>,
    #[serde(default)]
    pub max_seed_time_minutes: Option<u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct DownloadGroup {
    pub id: String,
    pub name: String,
    pub icon: String, // e.g. "youtube", "film", "code", "archive", "folder"
    pub color: String, // e.g. "rose", "cyan", "purple", "amber", "emerald"
    pub auto_domains: Vec<String>,
    pub custom_download_dir: Option<String>,
    pub created_at: String,
}

pub fn detect_group_for_url(url_str: &str, groups: &[DownloadGroup]) -> Option<String> {
    let lower = url_str.to_lowercase();
    for g in groups {
        for d in &g.auto_domains {
            if !d.trim().is_empty() && lower.contains(&d.to_lowercase()) {
                return Some(g.name.clone());
            }
        }
    }
    None
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DownloadProgressEvent {
    pub id: String,
    pub downloaded_bytes: u64,
    pub total_size: Option<u64>,
    pub speed: u64,
    pub avg_speed: u64,
    pub eta_seconds: Option<u64>,
    pub status: DownloadStatus,
    pub segments: Vec<Segment>,
    pub sha256_status: Sha256Status,
    pub computed_sha256: Option<String>,
    pub error_message: Option<String>,
    #[serde(default)]
    pub is_p2p: bool,
    #[serde(default)]
    pub peers_count: Option<usize>,
    #[serde(default)]
    pub seeds_count: Option<usize>,
    #[serde(default)]
    pub upload_speed: Option<u64>,
    #[serde(default)]
    pub ratio: Option<f32>,
    #[serde(default)]
    pub antivirus_status: Option<super::antivirus::AntivirusStatus>,
    #[serde(default)]
    pub is_archive: bool,
    #[serde(default)]
    pub archive_format: Option<String>,
    #[serde(default)]
    pub archive_extracted: bool,
    #[serde(default)]
    pub signature_info: Option<super::integrity::SignatureInspectionResult>,
    #[serde(default)]
    pub motw_applied: bool,
    #[serde(default)]
    pub detected_checksum: Option<String>,
    #[serde(default)]
    pub checksum_source: Option<String>,
}

impl DownloadProgressEvent {
    pub fn from_item(item: &DownloadItem, speed: u64, eta_seconds: Option<u64>) -> Self {
        Self {
            id: item.id.clone(),
            downloaded_bytes: item.downloaded_bytes,
            total_size: item.total_size,
            speed,
            avg_speed: item.avg_speed,
            eta_seconds,
            status: item.status.clone(),
            segments: item.segments.clone(),
            sha256_status: item.sha256_status.clone(),
            computed_sha256: item.computed_sha256.clone(),
            error_message: item.error_message.clone(),
            is_p2p: item.is_p2p,
            peers_count: if item.is_p2p { Some(item.peers_count) } else { None },
            seeds_count: if item.is_p2p { Some(item.seeds_count) } else { None },
            upload_speed: if item.is_p2p { Some(item.upload_speed) } else { None },
            ratio: if item.is_p2p { Some(item.ratio) } else { None },
            antivirus_status: item.antivirus_status.clone(),
            is_archive: item.is_archive,
            archive_format: item.archive_format.clone(),
            archive_extracted: item.archive_extracted,
            signature_info: item.signature_info.clone(),
            motw_applied: item.motw_applied,
            detected_checksum: item.detected_checksum.clone(),
            checksum_source: item.checksum_source.clone(),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AppSettings {
    pub download_dir: String,
    pub max_active_downloads: usize,
    pub default_streams: usize,
    pub global_speed_limit_bytes: u64,
    pub local_server_enabled: bool,
    pub local_server_port: u16,
    pub local_server_token: String,
    pub clipboard_watch_enabled: bool,
    pub auto_verify_sha256: bool,
    pub auto_categorize: bool,
    pub schedule_enabled: bool,
    pub schedule_start_time: String,
    pub schedule_end_time: String,
    #[serde(default = "default_post_download_action")]
    pub post_download_action: String,
    #[serde(default = "default_true")]
    pub play_sound_on_complete: bool,
    #[serde(default = "default_debrid_provider")]
    pub debrid_provider: String,
    #[serde(default)]
    pub debrid_api_key: String,
    #[serde(default)]
    pub onefichier_api_key: String,
    #[serde(default)]
    pub rapidgator_login: String,
    #[serde(default)]
    pub rapidgator_password: String,
    #[serde(default)]
    pub turbobit_api_key: String,
    #[serde(default)]
    pub nitroflare_user: String,
    #[serde(default)]
    pub nitroflare_key: String,
    #[serde(default)]
    pub proxy_enabled: bool,
    #[serde(default)]
    pub proxy_url: String,
    #[serde(default)]
    pub custom_cookies: String,
    #[serde(default)]
    pub webhook_enabled: bool,
    #[serde(default)]
    pub webhook_url: String,
    #[serde(default = "default_webhook_type")]
    pub webhook_type: String,
    #[serde(default = "default_true")]
    pub webhook_on_complete: bool,
    #[serde(default)]
    pub webhook_on_error: bool,
    #[serde(default = "default_true")]
    pub antivirus_scan_enabled: bool,
    #[serde(default)]
    pub auto_extract_archives: bool,
    #[serde(default = "default_language")]
    pub language: String,
    #[serde(default = "default_true")]
    pub keep_awake_during_download: bool,
    #[serde(default)]
    pub vpn_killswitch_enabled: bool,
    #[serde(default)]
    pub vpn_interface_name: String,
    #[serde(default)]
    pub pause_on_metered_connection: bool,
    #[serde(default = "default_true")]
    pub write_motw_on_complete: bool,
    #[serde(default = "default_true")]
    pub auto_detect_checksums: bool,
    #[serde(default)]
    pub virustotal_api_key: String,
    #[serde(default)]
    pub watched_folder_enabled: bool,
    #[serde(default)]
    pub watched_folder_path: String,
    #[serde(default = "default_watched_folder_action")]
    pub watched_folder_action: String,
    #[serde(default)]
    pub rclone_auto_upload_enabled: bool,
    #[serde(default)]
    pub rclone_remote_target: String,
    #[serde(default)]
    pub rclone_delete_after_upload: bool,
    #[serde(default)]
    pub rss_auto_check_enabled: bool,
    #[serde(default = "default_rss_interval")]
    pub rss_check_interval_mins: u32,
    #[serde(default = "default_update_channel")]
    pub update_channel: String,
    #[serde(default = "default_true")]
    pub auto_check_updates: bool,
    #[serde(default = "default_github_repo")]
    pub github_update_repo: String,
    #[serde(default)]
    pub installed_release_tag: String,
}

fn default_update_channel() -> String {
    "nightly".to_string()
}

fn default_github_repo() -> String {
    "MohamedDaboub/hyper-download-manager".to_string()
}

fn default_watched_folder_action() -> String {
    "rename".to_string()
}

fn default_rss_interval() -> u32 {
    30
}

fn default_language() -> String {
    "fr".to_string()
}

fn default_webhook_type() -> String {
    "discord".to_string()
}

fn default_debrid_provider() -> String {
    "none".to_string()
}

fn default_post_download_action() -> String {
    "notify".to_string()
}

fn default_true() -> bool {
    true
}

impl Default for AppSettings {
    fn default() -> Self {
        let download_dir = dirs::download_dir()
            .unwrap_or_else(|| std::path::PathBuf::from("."))
            .to_string_lossy()
            .to_string();

        let mut rng_bytes = [0u8; 16];
        for b in &mut rng_bytes {
            *b = rand::random::<u8>();
        }
        let local_server_token = hex::encode(rng_bytes);

        Self {
            download_dir,
            max_active_downloads: 3,
            default_streams: 8,
            global_speed_limit_bytes: 0,
            local_server_enabled: true,
            local_server_port: 9654,
            local_server_token,
            clipboard_watch_enabled: false,
            auto_verify_sha256: true,
            auto_categorize: false,
            schedule_enabled: false,
            schedule_start_time: "02:00".to_string(),
            schedule_end_time: "06:00".to_string(),
            post_download_action: "notify".to_string(),
            play_sound_on_complete: true,
            debrid_provider: "none".to_string(),
            debrid_api_key: String::new(),
            onefichier_api_key: String::new(),
            rapidgator_login: String::new(),
            rapidgator_password: String::new(),
            turbobit_api_key: String::new(),
            nitroflare_user: String::new(),
            nitroflare_key: String::new(),
            proxy_enabled: false,
            proxy_url: String::new(),
            custom_cookies: String::new(),
            webhook_enabled: false,
            webhook_url: String::new(),
            webhook_type: "discord".to_string(),
            webhook_on_complete: true,
            webhook_on_error: false,
            antivirus_scan_enabled: true,
            auto_extract_archives: false,
            language: "fr".to_string(),
            keep_awake_during_download: true,
            vpn_killswitch_enabled: false,
            vpn_interface_name: String::new(),
            pause_on_metered_connection: false,
            write_motw_on_complete: true,
            auto_detect_checksums: true,
            virustotal_api_key: String::new(),
            watched_folder_enabled: false,
            watched_folder_path: String::new(),
            watched_folder_action: "rename".to_string(),
            rclone_auto_upload_enabled: false,
            rclone_remote_target: String::new(),
            rclone_delete_after_upload: false,
            rss_auto_check_enabled: false,
            rss_check_interval_mins: 30,
            update_channel: "nightly".to_string(),
            auto_check_updates: true,
            github_update_repo: "MohamedDaboub/hyper-download-manager".to_string(),
            installed_release_tag: String::new(),
        }
    }
}

pub fn get_category_subfolder(file_name: &str) -> &'static str {
    let ext = file_name.rsplit('.').next().unwrap_or("").to_lowercase();
    match ext.as_str() {
        "zip" | "rar" | "7z" | "tar" | "gz" | "bz2" | "xz" | "iso" | "img" => "Archives",
        "mp4" | "mkv" | "avi" | "mov" | "wmv" | "flv" | "webm" | "m4v" => "Videos",
        "mp3" | "flac" | "wav" | "aac" | "ogg" | "m4a" | "wma" => "Music",
        "pdf" | "doc" | "docx" | "xls" | "xlsx" | "ppt" | "pptx" | "txt" | "epub" => "Documents",
        "exe" | "msi" | "dmg" | "pkg" | "deb" | "rpm" | "apk" => "Programs",
        _ => "Others",
    }
}
