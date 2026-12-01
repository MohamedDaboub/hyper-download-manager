use std::path::{Path, PathBuf};
use std::sync::atomic::{AtomicBool, Ordering};
use serde::{Deserialize, Serialize};

static KEEP_AWAKE_ACTIVE: AtomicBool = AtomicBool::new(false);

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct FileSystemReport {
    pub fs_type: String,
    pub is_fat32: bool,
    pub path_checked: String,
    pub max_file_size: Option<u64>,
}

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct VpnStatusReport {
    pub is_vpn_active: bool,
    pub active_vpn_interfaces: Vec<String>,
    pub killswitch_enabled: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ResolverHealthItem {
    pub id: String,
    pub name: String,
    pub status: String, // "operational" | "degraded" | "down"
    pub latency_ms: u64,
    pub last_checked: String,
    pub notes: String,
}

/// Sets system keepawake state to prevent OS sleep/hibernation while downloads are active.
/// Uses a dedicated OS thread on Windows because SetThreadExecutionState is thread-affine.
pub fn set_system_keepawake(active: bool) {
    KEEP_AWAKE_ACTIVE.store(active, Ordering::SeqCst);

    #[cfg(target_os = "windows")]
    {
        use std::sync::{mpsc, OnceLock};

        static KEEPAWAKE_TX: OnceLock<mpsc::Sender<bool>> = OnceLock::new();
        let tx = KEEPAWAKE_TX.get_or_init(|| {
            let (sender, receiver) = mpsc::channel::<bool>();
            let _ = std::thread::Builder::new()
                .name("hdm-keepawake".to_string())
                .spawn(move || {
                    const ES_CONTINUOUS: u32 = 0x80000000;
                    const ES_SYSTEM_REQUIRED: u32 = 0x00000001;
                    const ES_AWAYMODE_REQUIRED: u32 = 0x00000040;

                    extern "system" {
                        fn SetThreadExecutionState(esFlags: u32) -> u32;
                    }

                    let mut current_active = false;
                    loop {
                        let timeout = if current_active {
                            std::time::Duration::from_secs(30)
                        } else {
                            std::time::Duration::from_secs(300)
                        };

                        match receiver.recv_timeout(timeout) {
                            Ok(new_state) => {
                                current_active = new_state;
                            }
                            Err(mpsc::RecvTimeoutError::Timeout) => {
                                // Periodically re-assert keepawake on the exact same thread if active
                            }
                            Err(mpsc::RecvTimeoutError::Disconnected) => break,
                        }

                        unsafe {
                            if current_active {
                                SetThreadExecutionState(
                                    ES_CONTINUOUS | ES_SYSTEM_REQUIRED | ES_AWAYMODE_REQUIRED,
                                );
                            } else {
                                SetThreadExecutionState(ES_CONTINUOUS);
                            }
                        }
                    }
                });
            sender
        });

        let _ = tx.send(active);
    }
}

pub fn is_system_keepawake_active() -> bool {
    KEEP_AWAKE_ACTIVE.load(Ordering::SeqCst)
}

/// Detects the filesystem type (NTFS, FAT32, exFAT, etc.) for a target directory.
pub fn detect_filesystem(target_path: &Path) -> FileSystemReport {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::ffi::OsStrExt;

        let root_str = target_path
            .components()
            .next()
            .map(|c| c.as_os_str())
            .unwrap_or_else(|| std::ffi::OsStr::new("C:"));

        let mut root_w: Vec<u16> = root_str.encode_wide().collect();
        if !root_w.ends_with(&[0x005C]) && !root_w.ends_with(&[0x002F]) {
            root_w.push(0x005C);
        }
        root_w.push(0);

        let mut fs_name_buf = [0u16; 256];

        extern "system" {
            fn GetVolumeInformationW(
                lpRootPathName: *const u16,
                lpVolumeNameBuffer: *mut u16,
                nVolumeNameSize: u32,
                lpVolumeSerialNumber: *mut u32,
                lpMaximumComponentLength: *mut u32,
                lpFileSystemFlags: *mut u32,
                lpFileSystemNameBuffer: *mut u16,
                nFileSystemNameSize: u32,
            ) -> i32;
        }

        let success = unsafe {
            GetVolumeInformationW(
                root_w.as_ptr(),
                std::ptr::null_mut(),
                0,
                std::ptr::null_mut(),
                std::ptr::null_mut(),
                std::ptr::null_mut(),
                fs_name_buf.as_mut_ptr(),
                fs_name_buf.len() as u32,
            )
        };

        if success != 0 {
            let len = fs_name_buf.iter().position(|&c| c == 0).unwrap_or(fs_name_buf.len());
            let fs_type = String::from_utf16_lossy(&fs_name_buf[..len]).trim().to_string();
            let upper = fs_type.to_uppercase();
            let is_fat32 = upper.contains("FAT32") || (upper.contains("FAT") && !upper.contains("EXFAT"));

            return FileSystemReport {
                fs_type: fs_type.clone(),
                is_fat32,
                path_checked: target_path.to_string_lossy().to_string(),
                max_file_size: if is_fat32 { Some(4_294_967_295) } else { None },
            };
        }
    }

    // Default fallback for unix or unresolvable paths
    FileSystemReport {
        fs_type: "Standard".to_string(),
        is_fat32: false,
        path_checked: target_path.to_string_lossy().to_string(),
        max_file_size: None,
    }
}

/// Pre-flight validation: returns an error if target is FAT32 and requested file size exceeds 4 GiB.
pub fn validate_fat32_limits(target_path: &Path, file_size: Option<u64>) -> Result<(), String> {
    if let Some(size) = file_size {
        const FAT32_LIMIT: u64 = 4_294_967_295; // 4 GiB - 1 byte
        if size > FAT32_LIMIT {
            let report = detect_filesystem(target_path);
            if report.is_fat32 {
                return Err(format!(
                    "Volume de destination ({}) formaté en FAT32 : la taille du fichier ({:.2} Go) dépasse la limite maximale de 4 Gio par fichier. Veuillez sélectionner un lecteur NTFS ou exFAT.",
                    report.path_checked,
                    size as f64 / (1024.0 * 1024.0 * 1024.0)
                ));
            }
        }
    }
    Ok(())
}

/// Normalizes long Windows paths to bypass MAX_PATH (260 chars) limitation.
pub fn normalize_windows_long_path(path: &Path) -> PathBuf {
    #[cfg(target_os = "windows")]
    {
        let path_str = path.to_string_lossy();
        if path_str.len() > 240 && !path_str.starts_with(r"\\?\") {
            if let Ok(canon) = path.canonicalize() {
                return canon;
            }
            if path_str.chars().nth(1) == Some(':') {
                return PathBuf::from(format!(r"\\?\{}", path_str));
            }
        }
    }
    path.to_path_buf()
}

/// Detects if VPN interfaces (WireGuard, OpenVPN, TUN/TAP, Proton, Nord, Tailscale) are active.
pub fn check_vpn_status(killswitch_enabled: bool, custom_interface: Option<&str>) -> VpnStatusReport {
    let mut vpn_interfaces = Vec::new();

    // Inspect network interfaces via standard sys/ip or socket enumeration
    #[cfg(target_os = "windows")]
    {
        // Check network adapters on Windows
        // In practice, VPN interfaces typically contain: wintun, tun, tap, wireguard, vpn, ppp
        // We can inspect active interfaces through ipconfig or adapter names
        let mut ps_cmd = std::process::Command::new("powershell");
        ps_cmd.args(["-NoProfile", "-Command", "Get-NetAdapter | Where-Object { $_.Status -eq 'Up' } | Select-Object -ExpandProperty InterfaceDescription"]);
        {
            use std::os::windows::process::CommandExt;
            const CREATE_NO_WINDOW: u32 = 0x08000000;
            ps_cmd.creation_flags(CREATE_NO_WINDOW);
        }
        if let Ok(output) = ps_cmd.output()
        {
            let desc = String::from_utf8_lossy(&output.stdout);
            for line in desc.lines() {
                let lower = line.to_lowercase();
                if lower.contains("vpn")
                    || lower.contains("wireguard")
                    || lower.contains("wintun")
                    || lower.contains("tap-windows")
                    || lower.contains("nordlynx")
                    || lower.contains("proton")
                    || lower.contains("tailscale")
                    || lower.contains("zerotier")
                {
                    vpn_interfaces.push(line.trim().to_string());
                }
            }
        }
    }

    #[cfg(not(target_os = "windows"))]
    {
        // On Unix, check /sys/class/net or ip link
        if let Ok(entries) = std::fs::read_dir("/sys/class/net") {
            for entry in entries.flatten() {
                let name = entry.file_name().to_string_lossy().to_string();
                if name.starts_with("tun")
                    || name.starts_with("tap")
                    || name.starts_with("wg")
                    || name.starts_with("tailscale")
                {
                    vpn_interfaces.push(name);
                }
            }
        }
    }

    if let Some(custom) = custom_interface {
        if !custom.trim().is_empty() && !vpn_interfaces.iter().any(|i| i.eq_ignore_ascii_case(custom)) {
            // Also check if custom interface matches
            vpn_interfaces.push(custom.to_string());
        }
    }

    let is_vpn_active = !vpn_interfaces.is_empty();

    VpnStatusReport {
        is_vpn_active,
        active_vpn_interfaces: vpn_interfaces,
        killswitch_enabled,
    }
}

/// Evaluates health status for all registered resolvers (v1.25 / roadmap pro recommendation).
pub async fn evaluate_resolvers_health() -> Vec<ResolverHealthItem> {
    use std::time::Instant;

    let now_str = chrono::Local::now().format("%Y-%m-%d %H:%M:%S").to_string();
    let mut results = Vec::new();

    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(5))
        .build()
        .unwrap_or_default();

    let probes = vec![
        ("direct", "Téléchargement Direct (HTTP/HTTPS)", "https://speed.cloudflare.com"),
        ("gdrive", "Google Drive", "https://drive.google.com"),
        ("mega", "Mega.nz (AES-128)", "https://mega.nz"),
        ("gofile", "GoFile.io", "https://api.gofile.io"),
        ("1fichier", "1fichier.com", "https://1fichier.com"),
        ("mailru", "Cloud Mail.ru (Cloclo)", "https://cloud.mail.ru"),
        ("swisstransfer", "SwissTransfer", "https://www.swisstransfer.com"),
        ("pixeldrain", "Pixeldrain", "https://pixeldrain.com"),
    ];

    for (id, name, url) in probes {
        let t0 = Instant::now();
        match client.head(url).send().await {
            Ok(resp) => {
                let ms = t0.elapsed().as_millis() as u64;
                let status_code = resp.status().as_u16();
                let status = if status_code < 400 || status_code == 405 || status_code == 403 {
                    // 405 Method Not Allowed or 403 on HEAD is common for CDNs, but host is UP
                    "operational"
                } else if status_code < 500 {
                    "degraded"
                } else {
                    "down"
                };

                results.push(ResolverHealthItem {
                    id: id.to_string(),
                    name: name.to_string(),
                    status: status.to_string(),
                    latency_ms: ms,
                    last_checked: now_str.clone(),
                    notes: format!("HTTP {} ({} ms)", status_code, ms),
                });
            }
            Err(e) => {
                let ms = t0.elapsed().as_millis() as u64;
                results.push(ResolverHealthItem {
                    id: id.to_string(),
                    name: name.to_string(),
                    status: "down".to_string(),
                    latency_ms: ms,
                    last_checked: now_str.clone(),
                    notes: format!("Échec connexion : {}", e),
                });
            }
        }
    }

    results
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_keepawake_toggle() {
        set_system_keepawake(true);
        assert!(is_system_keepawake_active());

        set_system_keepawake(false);
        assert!(!is_system_keepawake_active());
    }

    #[test]
    fn test_detect_filesystem_current_drive() {
        let report = detect_filesystem(Path::new("C:\\"));
        assert!(!report.fs_type.is_empty());
        println!("Detected filesystem for C:\\ : {:?}", report);
    }

    #[test]
    fn test_validate_fat32_limits_allows_small_files() {
        // Small file (1 GB) should always pass on any filesystem
        let res = validate_fat32_limits(Path::new("C:\\"), Some(1024 * 1024 * 1024));
        assert!(res.is_ok());
    }

    #[test]
    fn test_normalize_windows_long_path() {
        let short_path = Path::new("C:\\Downloads\\file.zip");
        let normalized = normalize_windows_long_path(short_path);
        assert_eq!(normalized, short_path);
    }
}
