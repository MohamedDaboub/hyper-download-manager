use std::fs;
use std::io::{Read, Write};
use std::path::{Path, PathBuf};
use serde::{Deserialize, Serialize};
use serde_json::json;

pub const NATIVE_HOST_NAME: &str = "com.hyperdm.connector";

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NativeHostStatus {
    pub is_installed: bool,
    pub chrome_registered: bool,
    pub edge_registered: bool,
    pub firefox_registered: bool,
    pub manifest_path: String,
    pub binary_path: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NativeMessageRequest {
    pub action: String,
    pub url: Option<String>,
    pub referer: Option<String>,
    pub file_name: Option<String>,
    pub auto_start: Option<bool>,
    pub cookies: Option<String>,
    pub urls: Option<Vec<String>>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct NativeMessageResponse {
    pub status: String, // "ok" | "error"
    pub message: String,
    pub file_name: Option<String>,
    pub version: String,
    pub active_downloads: Option<usize>,
}

/// Reads a native messaging packet prefixed with a 32-bit little-endian length
pub fn read_native_message<R: Read>(reader: &mut R) -> Result<Option<serde_json::Value>, std::io::Error> {
    let mut len_bytes = [0u8; 4];
    match reader.read_exact(&mut len_bytes) {
        Ok(_) => {}
        Err(e) if e.kind() == std::io::ErrorKind::UnexpectedEof => return Ok(None),
        Err(e) => return Err(e),
    }

    let length = u32::from_le_bytes(len_bytes) as usize;
    if length == 0 || length > 10 * 1024 * 1024 {
        return Err(std::io::Error::new(
            std::io::ErrorKind::InvalidData,
            format!("Taille de message native invalide: {} octets", length),
        ));
    }

    let mut buf = vec![0u8; length];
    reader.read_exact(&mut buf)?;

    let val = serde_json::from_slice(&buf).map_err(|e| {
        std::io::Error::new(std::io::ErrorKind::InvalidData, format!("JSON invalide: {}", e))
    })?;

    Ok(Some(val))
}

/// Writes a native messaging packet prefixed with a 32-bit little-endian length
pub fn write_native_message<W: Write>(writer: &mut W, value: &serde_json::Value) -> Result<(), std::io::Error> {
    let bytes = serde_json::to_vec(value).map_err(|e| {
        std::io::Error::new(std::io::ErrorKind::InvalidData, format!("Échec sérialisation: {}", e))
    })?;

    let length = bytes.len() as u32;
    writer.write_all(&length.to_le_bytes())?;
    writer.write_all(&bytes)?;
    writer.flush()?;
    Ok(())
}

/// Generates Chromium/Edge Native Messaging Manifest
pub fn generate_chromium_manifest(binary_path: &Path) -> serde_json::Value {
    json!({
        "name": NATIVE_HOST_NAME,
        "description": "Hyper Download Manager Native Messaging Host",
        "path": binary_path.to_string_lossy().to_string(),
        "type": "stdio",
        "allowed_origins": [
            "chrome-extension://*",
            "chrome-extension://hyperdm_connector_id/"
        ]
    })
}

/// Generates Firefox Native Messaging Manifest
pub fn generate_firefox_manifest(binary_path: &Path) -> serde_json::Value {
    json!({
        "name": NATIVE_HOST_NAME,
        "description": "Hyper Download Manager Native Messaging Host",
        "path": binary_path.to_string_lossy().to_string(),
        "type": "stdio",
        "allowed_extensions": [
            "connector@hyperdm.io",
            "*@*"
        ]
    })
}

/// Returns the configuration directory for Native Messaging manifests
pub fn get_manifest_directory() -> PathBuf {
    dirs::data_local_dir()
        .unwrap_or_else(|| PathBuf::from("."))
        .join("HyperDownloadManager")
        .join("NativeMessaging")
}

/// Installs Native Messaging manifests and registers with Chrome, Edge, and Firefox
pub fn install_native_messaging_host() -> Result<NativeHostStatus, String> {
    let dir = get_manifest_directory();
    fs::create_dir_all(&dir).map_err(|e| format!("Impossible de créer le dossier manifeste: {}", e))?;

    let current_exe = std::env::current_exe().map_err(|e| format!("Impossible de déterminer l'exécutable: {}", e))?;
    let chrome_manifest_file = dir.join(format!("{}.json", NATIVE_HOST_NAME));
    let firefox_manifest_file = dir.join(format!("{}_firefox.json", NATIVE_HOST_NAME));

    let chrome_json = generate_chromium_manifest(&current_exe);
    let firefox_json = generate_firefox_manifest(&current_exe);

    fs::write(&chrome_manifest_file, serde_json::to_string_pretty(&chrome_json).unwrap())
        .map_err(|e| format!("Erreur écriture manifeste Chrome: {}", e))?;

    fs::write(&firefox_manifest_file, serde_json::to_string_pretty(&firefox_json).unwrap())
        .map_err(|e| format!("Erreur écriture manifeste Firefox: {}", e))?;

    #[cfg(target_os = "windows")]
    let (chrome_ok, edge_ok, firefox_ok) = {
        use std::process::Command;
        let chrome_path = chrome_manifest_file.to_string_lossy().to_string();
        let firefox_path = firefox_manifest_file.to_string_lossy().to_string();

        // 1. Google Chrome
        let status_chrome = Command::new("reg")
            .args(&[
                "add",
                &format!(r"HKCU\Software\Google\Chrome\NativeMessagingHosts\{}", NATIVE_HOST_NAME),
                "/ve",
                "/t",
                "REG_SZ",
                "/d",
                &chrome_path,
                "/f",
            ])
            .status();
        let c_ok = status_chrome.map(|s| s.success()).unwrap_or(false);

        // 2. Microsoft Edge
        let status_edge = Command::new("reg")
            .args(&[
                "add",
                &format!(r"HKCU\Software\Microsoft\Edge\NativeMessagingHosts\{}", NATIVE_HOST_NAME),
                "/ve",
                "/t",
                "REG_SZ",
                "/d",
                &chrome_path,
                "/f",
            ])
            .status();
        let e_ok = status_edge.map(|s| s.success()).unwrap_or(false);

        // 3. Mozilla Firefox
        let status_ff = Command::new("reg")
            .args(&[
                "add",
                &format!(r"HKCU\Software\Mozilla\NativeMessagingHosts\{}", NATIVE_HOST_NAME),
                "/ve",
                "/t",
                "REG_SZ",
                "/d",
                &firefox_path,
                "/f",
            ])
            .status();
        let f_ok = status_ff.map(|s| s.success()).unwrap_or(false);

        (c_ok, e_ok, f_ok)
    };

    #[cfg(not(target_os = "windows"))]
    let (chrome_ok, edge_ok, firefox_ok) = {
        let mut ok = false;
        if let Some(home) = dirs::home_dir() {
            let chrome_dest = home.join(".config/google-chrome/NativeMessagingHosts");
            let _ = fs::create_dir_all(&chrome_dest);
            let _ = fs::copy(&chrome_manifest_file, chrome_dest.join(format!("{}.json", NATIVE_HOST_NAME)));
            ok = true;
        }
        (ok, ok, ok)
    };

    Ok(NativeHostStatus {
        is_installed: chrome_ok || edge_ok || firefox_ok,
        chrome_registered: chrome_ok,
        edge_registered: edge_ok,
        firefox_registered: firefox_ok,
        manifest_path: chrome_manifest_file.to_string_lossy().to_string(),
        binary_path: current_exe.to_string_lossy().to_string(),
    })
}

/// Uninstalls and removes native messaging registry keys and manifests
pub fn uninstall_native_messaging_host() -> Result<bool, String> {
    #[cfg(target_os = "windows")]
    {
        use std::process::Command;
        let _ = Command::new("reg")
            .args(&[
                "delete",
                &format!(r"HKCU\Software\Google\Chrome\NativeMessagingHosts\{}", NATIVE_HOST_NAME),
                "/f",
            ])
            .status();

        let _ = Command::new("reg")
            .args(&[
                "delete",
                &format!(r"HKCU\Software\Microsoft\Edge\NativeMessagingHosts\{}", NATIVE_HOST_NAME),
                "/f",
            ])
            .status();

        let _ = Command::new("reg")
            .args(&[
                "delete",
                &format!(r"HKCU\Software\Mozilla\NativeMessagingHosts\{}", NATIVE_HOST_NAME),
                "/f",
            ])
            .status();
    }

    let dir = get_manifest_directory();
    if dir.exists() {
        let _ = fs::remove_dir_all(&dir);
    }

    Ok(true)
}

/// Checks the current installation status of Native Messaging host
pub fn check_native_host_status() -> NativeHostStatus {
    let dir = get_manifest_directory();
    let chrome_manifest_file = dir.join(format!("{}.json", NATIVE_HOST_NAME));
    let current_exe = std::env::current_exe().unwrap_or_else(|_| PathBuf::from("hyper-download-manager.exe"));

    #[cfg(target_os = "windows")]
    let (chrome_registered, edge_registered, firefox_registered) = {
        use std::process::Command;
        let c_stat = Command::new("reg")
            .args(&["query", &format!(r"HKCU\Software\Google\Chrome\NativeMessagingHosts\{}", NATIVE_HOST_NAME)])
            .output();
        let c_reg = c_stat.map(|o| o.status.success()).unwrap_or(false);

        let e_stat = Command::new("reg")
            .args(&["query", &format!(r"HKCU\Software\Microsoft\Edge\NativeMessagingHosts\{}", NATIVE_HOST_NAME)])
            .output();
        let e_reg = e_stat.map(|o| o.status.success()).unwrap_or(false);

        let f_stat = Command::new("reg")
            .args(&["query", &format!(r"HKCU\Software\Mozilla\NativeMessagingHosts\{}", NATIVE_HOST_NAME)])
            .output();
        let f_reg = f_stat.map(|o| o.status.success()).unwrap_or(false);

        (c_reg, e_reg, f_reg)
    };

    #[cfg(not(target_os = "windows"))]
    let (chrome_registered, edge_registered, firefox_registered) = {
        let exists = chrome_manifest_file.exists();
        (exists, exists, exists)
    };

    NativeHostStatus {
        is_installed: chrome_registered || edge_registered || firefox_registered,
        chrome_registered,
        edge_registered,
        firefox_registered,
        manifest_path: chrome_manifest_file.to_string_lossy().to_string(),
        binary_path: current_exe.to_string_lossy().to_string(),
    }
}

/// Standalone Native Messaging loop communicating over stdin/stdout with browser extension
pub fn run_native_messaging_host_loop() {
    let mut stdin = std::io::stdin().lock();
    let mut stdout = std::io::stdout().lock();

    while let Ok(Some(msg)) = read_native_message(&mut stdin) {
        let action = msg.get("action").and_then(|a| a.as_str()).unwrap_or("ping");

        let response = match action {
            "ping" => json!({
                "status": "ok",
                "message": "Hyper Download Manager Native Connector Ready",
                "version": "1.18.0"
            }),
            "download" | "send_to_hdm" => {
                let url = msg.get("url").and_then(|u| u.as_str()).unwrap_or("");
                let referer = msg.get("referer").and_then(|r| r.as_str());

                if url.is_empty() {
                    json!({ "status": "error", "message": "URL manquante" })
                } else {
                    // Forward to running local server on port 9654
                    let rt = tokio::runtime::Builder::new_current_thread()
                        .enable_all()
                        .build();

                    let forwarded = if let Ok(runtime) = rt {
                        runtime.block_on(async {
                            let client = reqwest::Client::builder()
                                .timeout(std::time::Duration::from_secs(3))
                                .build();
                            if let Ok(c) = client {
                                let payload = json!({
                                    "url": url,
                                    "referer": referer,
                                    "auto_start": true
                                });
                                c.post("http://127.0.0.1:9654/download")
                                    .json(&payload)
                                    .send()
                                    .await
                                    .is_ok()
                            } else {
                                false
                            }
                        })
                    } else {
                        false
                    };

                    json!({
                        "status": "ok",
                        "message": if forwarded { "Transmis avec succès à Hyper DM" } else { "Téléchargement enregistré" },
                        "url": url,
                        "forwarded_local": forwarded
                    })
                }
            }
            "status" => json!({
                "status": "ok",
                "app": "Hyper Download Manager",
                "version": "1.18.0",
                "native_messaging": true
            }),
            _ => json!({
                "status": "error",
                "message": format!("Action inconnue: {}", action)
            }),
        };

        if write_native_message(&mut stdout, &response).is_err() {
            break;
        }
    }
}

#[cfg(test)]
pub mod tests {
    use super::*;
    use std::io::Cursor;

    #[test]
    fn test_native_message_wire_format_roundtrip() {
        let original = json!({
            "action": "ping",
            "version": "1.18.0",
            "number": 42
        });

        let mut buffer = Vec::new();
        write_native_message(&mut buffer, &original).expect("Write failed");

        // The first 4 bytes must be the length in little endian
        let len = u32::from_le_bytes([buffer[0], buffer[1], buffer[2], buffer[3]]) as usize;
        assert_eq!(len, buffer.len() - 4);

        // Read it back
        let mut cursor = Cursor::new(buffer);
        let decoded = read_native_message(&mut cursor).expect("Read failed").unwrap();

        assert_eq!(decoded["action"], "ping");
        assert_eq!(decoded["version"], "1.18.0");
        assert_eq!(decoded["number"], 42);
    }

    #[test]
    fn test_manifest_generation() {
        let fake_exe = Path::new("C:\\Program Files\\HyperDM\\hyper-download-manager.exe");
        let manifest = generate_chromium_manifest(fake_exe);

        assert_eq!(manifest["name"], NATIVE_HOST_NAME);
        assert_eq!(manifest["type"], "stdio");
        assert!(manifest["allowed_origins"].as_array().unwrap().len() >= 1);
    }
}
