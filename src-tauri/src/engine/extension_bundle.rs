use serde::{Deserialize, Serialize};
use std::fs;
use std::path::{Path, PathBuf};

const EMBEDDED_MANIFEST: &str = include_str!("../../../browser-extension/manifest.json");
const EMBEDDED_BACKGROUND: &str = include_str!("../../../browser-extension/background.js");
const EMBEDDED_POPUP_HTML: &str = include_str!("../../../browser-extension/popup.html");
const EMBEDDED_POPUP_JS: &str = include_str!("../../../browser-extension/popup.js");
const EMBEDDED_ICON_48: &[u8] = include_bytes!("../../../browser-extension/icons/icon-48.png");
const EMBEDDED_ICON_128: &[u8] = include_bytes!("../../../browser-extension/icons/icon-128.png");

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExtensionExportResult {
    pub base_dir: String,
    pub chrome_dir: String,
    pub firefox_dir: String,
    pub version: String,
    pub files_written: usize,
}

fn inject_connection_defaults(script: &str, port: u16, token: &str) -> String {
    let serialized_token = serde_json::to_string(token).unwrap_or_else(|_| "\"\"".to_string());
    let patched_port = format!("const DEFAULT_PORT = {};", port);
    let patched_token = format!("const DEFAULT_TOKEN = {};", serialized_token);

    script
        .replace("const DEFAULT_PORT = 9654;", &patched_port)
        .replace("const DEFAULT_TOKEN = '';", &patched_token)
}

fn build_firefox_manifest(base_manifest: &str) -> Result<String, String> {
    let mut val: serde_json::Value = serde_json::from_str(base_manifest)
        .map_err(|e| format!("Manifest invalide: {}", e))?;

    if let Some(obj) = val.as_object_mut() {
        obj.insert(
            "browser_specific_settings".to_string(),
            serde_json::json!({
                "gecko": {
                    "id": "hdm-connector@hyperdownloadmanager.internal",
                    "strict_min_version": "115.0"
                }
            }),
        );
        obj.insert(
            "background".to_string(),
            serde_json::json!({
                "scripts": ["background.js"]
            }),
        );
    }

    serde_json::to_string_pretty(&val)
        .map_err(|e| format!("Erreur sérialisation manifest Firefox: {}", e))
}

fn write_variant(
    target_dir: &Path,
    manifest_content: &str,
    background_content: &str,
    popup_js_content: &str,
) -> Result<usize, String> {
    let icons_dir = target_dir.join("icons");
    fs::create_dir_all(&icons_dir)
        .map_err(|e| format!("Impossible de créer {}: {}", icons_dir.display(), e))?;

    fs::write(target_dir.join("manifest.json"), manifest_content.as_bytes())
        .map_err(|e| format!("Écriture manifest.json échouée: {}", e))?;
    fs::write(target_dir.join("background.js"), background_content.as_bytes())
        .map_err(|e| format!("Écriture background.js échouée: {}", e))?;
    fs::write(target_dir.join("popup.html"), EMBEDDED_POPUP_HTML.as_bytes())
        .map_err(|e| format!("Écriture popup.html échouée: {}", e))?;
    fs::write(target_dir.join("popup.js"), popup_js_content.as_bytes())
        .map_err(|e| format!("Écriture popup.js échouée: {}", e))?;
    fs::write(icons_dir.join("icon-48.png"), EMBEDDED_ICON_48)
        .map_err(|e| format!("Écriture icon-48.png échouée: {}", e))?;
    fs::write(icons_dir.join("icon-128.png"), EMBEDDED_ICON_128)
        .map_err(|e| format!("Écriture icon-128.png échouée: {}", e))?;

    Ok(6)
}

fn open_directory_in_os(dir: &Path) {
    #[cfg(target_os = "windows")]
    {
        use std::os::windows::process::CommandExt;
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        let _ = std::process::Command::new("explorer")
            .arg(dir)
            .creation_flags(CREATE_NO_WINDOW)
            .spawn();
    }
    #[cfg(target_os = "macos")]
    {
        let _ = std::process::Command::new("open").arg(dir).spawn();
    }
    #[cfg(target_os = "linux")]
    {
        let _ = std::process::Command::new("xdg-open").arg(dir).spawn();
    }
}

/// Exports ready-to-load Chrome/Edge & Firefox v0.2.0 browser extensions preconfigured
/// with the user's current capture port and Bearer token.
pub fn export_browser_extension(
    target_dir: Option<String>,
    port: u16,
    token: &str,
    open_folder: bool,
) -> Result<ExtensionExportResult, String> {
    let version = env!("CARGO_PKG_VERSION").to_string();
    let folder_name = format!("HyperDM-Extension-v{}", version);

    let base_dir = match target_dir {
        Some(custom) if !custom.trim().is_empty() => PathBuf::from(custom.trim()).join(&folder_name),
        _ => dirs::download_dir()
            .or_else(dirs::data_local_dir)
            .unwrap_or_else(std::env::temp_dir)
            .join(&folder_name),
    };

    let chrome_dir = base_dir.join("chrome-edge");
    let firefox_dir = base_dir.join("firefox");

    let background_js = inject_connection_defaults(EMBEDDED_BACKGROUND, port, token);
    let popup_js = inject_connection_defaults(EMBEDDED_POPUP_JS, port, token);
    let firefox_manifest = build_firefox_manifest(EMBEDDED_MANIFEST)?;

    let mut files_written = 0usize;
    files_written += write_variant(&chrome_dir, EMBEDDED_MANIFEST, &background_js, &popup_js)?;
    files_written += write_variant(&firefox_dir, &firefox_manifest, &background_js, &popup_js)?;

    let install_txt = format!(
        "Hyper Download Manager Browser Extension v{ver}\r\n\
        ============================================\r\n\
        Preconfigured Port: {port}\r\n\
        Preconfigured Token: injected automatically\r\n\r\n\
        1) Chrome / Edge / Brave:\r\n\
           - Open chrome://extensions (or edge://extensions)\r\n\
           - Enable Developer mode\r\n\
           - Click Load unpacked and select: {chrome}\r\n\r\n\
        2) Mozilla Firefox:\r\n\
           - Open about:debugging#/runtime/this-firefox\r\n\
           - Click Load Temporary Add-on...\r\n\
           - Select: {firefox}\\manifest.json\r\n",
        ver = version,
        port = port,
        chrome = chrome_dir.display(),
        firefox = firefox_dir.display()
    );
    fs::write(base_dir.join("INSTALL.txt"), install_txt.as_bytes())
        .map_err(|e| format!("Écriture INSTALL.txt échouée: {}", e))?;
    files_written += 1;

    if open_folder {
        open_directory_in_os(&base_dir);
    }

    Ok(ExtensionExportResult {
        base_dir: base_dir.to_string_lossy().to_string(),
        chrome_dir: chrome_dir.to_string_lossy().to_string(),
        firefox_dir: firefox_dir.to_string_lossy().to_string(),
        version,
        files_written,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_export_browser_extension_writes_chrome_and_firefox_variants() {
        let temp_root = std::env::temp_dir().join(format!("hdm_ext_test_{}", uuid::Uuid::new_v4()));
        let res = export_browser_extension(
            Some(temp_root.to_string_lossy().to_string()),
            9777,
            "tok\"special_123",
            false,
        )
        .expect("export_browser_extension should succeed");

        assert_eq!(res.files_written, 13);
        let chrome_manifest: serde_json::Value = serde_json::from_str(
            &fs::read_to_string(Path::new(&res.chrome_dir).join("manifest.json")).unwrap(),
        )
        .unwrap();
        assert_eq!(chrome_manifest["manifest_version"], 3);
        assert_eq!(chrome_manifest["version"], env!("CARGO_PKG_VERSION"));
        assert!(chrome_manifest["background"]["service_worker"].is_string());

        let firefox_manifest: serde_json::Value = serde_json::from_str(
            &fs::read_to_string(Path::new(&res.firefox_dir).join("manifest.json")).unwrap(),
        )
        .unwrap();
        assert_eq!(
            firefox_manifest["browser_specific_settings"]["gecko"]["id"],
            "hdm-connector@hyperdownloadmanager.internal"
        );
        assert!(firefox_manifest["background"]["scripts"].is_array());

        let bg = fs::read_to_string(Path::new(&res.chrome_dir).join("background.js")).unwrap();
        assert!(bg.contains("const DEFAULT_PORT = 9777;"));
        assert!(bg.contains("tok\\\"special_123"));
        assert!(Path::new(&res.chrome_dir).join("icons/icon-128.png").exists());

        let _ = fs::remove_dir_all(&temp_root);
    }
}
