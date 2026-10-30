use std::fs;
use std::path::{Path, PathBuf};

#[derive(Debug, Clone, Copy, PartialEq, Eq)]
pub enum WatchedFolderAction {
    RenameAdded,
    MoveProcessed,
    Delete,
}

impl Default for WatchedFolderAction {
    fn default() -> Self {
        WatchedFolderAction::RenameAdded
    }
}

pub fn parse_action_str(s: &str) -> WatchedFolderAction {
    match s.to_lowercase().as_str() {
        "move" => WatchedFolderAction::MoveProcessed,
        "delete" => WatchedFolderAction::Delete,
        _ => WatchedFolderAction::RenameAdded,
    }
}

#[derive(Debug, Clone)]
pub struct IngestedItem {
    pub source_file: PathBuf,
    pub urls: Vec<String>,
    pub is_torrent: bool,
    pub torrent_bytes: Option<Vec<u8>>,
    pub is_metalink: bool,
    pub metalink_content: Option<String>,
}

/// Parses an ingested trigger file (.txt, .torrent, .metalink, .url) and extracts its downloadable resources
pub fn parse_watched_file(file_path: &Path) -> Result<IngestedItem, String> {
    let ext = file_path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_lowercase();

    match ext.as_str() {
        "torrent" => {
            let bytes = fs::read(file_path).map_err(|e| e.to_string())?;
            Ok(IngestedItem {
                source_file: file_path.to_path_buf(),
                urls: Vec::new(),
                is_torrent: true,
                torrent_bytes: Some(bytes),
                is_metalink: false,
                metalink_content: None,
            })
        }
        "metalink" | "meta4" => {
            let content = fs::read_to_string(file_path).map_err(|e| e.to_string())?;
            Ok(IngestedItem {
                source_file: file_path.to_path_buf(),
                urls: Vec::new(),
                is_torrent: false,
                torrent_bytes: None,
                is_metalink: true,
                metalink_content: Some(content),
            })
        }
        "url" | "crawljob" => {
            let content = fs::read_to_string(file_path).map_err(|e| e.to_string())?;
            let mut extracted = Vec::new();
            for line in content.lines() {
                let trimmed = line.trim();
                if let Some(pos) = trimmed.to_lowercase().find("url=") {
                    let u = trimmed[pos + 4..].trim();
                    if u.starts_with("http") || u.starts_with("magnet:") {
                        extracted.push(u.to_string());
                    }
                } else if trimmed.starts_with("http") || trimmed.starts_with("magnet:") {
                    extracted.push(trimmed.to_string());
                }
            }
            if extracted.is_empty() {
                return Err("Aucune URL valide trouvée dans le raccourci".to_string());
            }
            Ok(IngestedItem {
                source_file: file_path.to_path_buf(),
                urls: extracted,
                is_torrent: false,
                torrent_bytes: None,
                is_metalink: false,
                metalink_content: None,
            })
        }
        "txt" => {
            let content = fs::read_to_string(file_path).map_err(|e| e.to_string())?;
            let mut extracted = Vec::new();
            for line in content.lines() {
                let trimmed = line.trim();
                if trimmed.starts_with("http://") || trimmed.starts_with("https://") || trimmed.starts_with("magnet:") {
                    extracted.push(trimmed.to_string());
                }
            }
            if extracted.is_empty() {
                return Err("Le fichier .txt ne contient aucune URL valide".to_string());
            }
            Ok(IngestedItem {
                source_file: file_path.to_path_buf(),
                urls: extracted,
                is_torrent: false,
                torrent_bytes: None,
                is_metalink: false,
                metalink_content: None,
            })
        }
        _ => Err(format!("Extension non prise en charge : {}", ext)),
    }
}

/// Applies post-ingest file operation (rename, move to processed/, or delete)
pub fn handle_processed_file(file_path: &Path, action: WatchedFolderAction, success: bool) -> Result<(), String> {
    if !file_path.exists() {
        return Ok(());
    }

    if !success {
        let failed_path = file_path.with_extension(format!(
            "{}.failed",
            file_path.extension().and_then(|e| e.to_str()).unwrap_or("")
        ));
        let _ = fs::rename(file_path, failed_path);
        return Ok(());
    }

    match action {
        WatchedFolderAction::Delete => {
            fs::remove_file(file_path).map_err(|e| e.to_string())?;
        }
        WatchedFolderAction::RenameAdded => {
            let mut new_name = file_path.as_os_str().to_os_string();
            new_name.push(".added");
            fs::rename(file_path, new_name).map_err(|e| e.to_string())?;
        }
        WatchedFolderAction::MoveProcessed => {
            if let Some(parent) = file_path.parent() {
                let processed_dir = parent.join("processed");
                let _ = fs::create_dir_all(&processed_dir);
                if let Some(file_name) = file_path.file_name() {
                    let dest = processed_dir.join(file_name);
                    fs::rename(file_path, dest).map_err(|e| e.to_string())?;
                }
            }
        }
    }

    Ok(())
}

/// Scans a directory for watched files (.torrent, .metalink, .txt, .url) and ingests them
pub fn scan_watched_folder(watched_dir: &Path) -> Result<Vec<IngestedItem>, String> {
    if !watched_dir.exists() || !watched_dir.is_dir() {
        return Ok(Vec::new());
    }

    let entries = fs::read_dir(watched_dir).map_err(|e| e.to_string())?;
    let mut items = Vec::new();

    for entry in entries.flatten() {
        let path = entry.path();
        if path.is_file() {
            let ext = path
                .extension()
                .and_then(|e| e.to_str())
                .unwrap_or("")
                .to_lowercase();

            // Ignore processed files (.added, .failed)
            if ext == "added" || ext == "failed" || ext.is_empty() {
                continue;
            }

            if ["torrent", "metalink", "meta4", "txt", "url", "crawljob"].contains(&ext.as_str()) {
                if let Ok(item) = parse_watched_file(&path) {
                    items.push(item);
                }
            }
        }
    }

    Ok(items)
}

#[cfg(test)]
pub mod tests {
    use super::*;

    #[test]
    fn test_parse_watched_txt_file() {
        let temp_dir = std::env::temp_dir().join(format!("hdm_watch_test_{}", uuid::Uuid::new_v4()));
        let _ = fs::create_dir_all(&temp_dir);

        let txt_file = temp_dir.join("urls.txt");
        fs::write(
            &txt_file,
            "https://site.com/iso1.iso\n# Comment\nhttps://site.com/iso2.iso\nmagnet:?xt=urn:btih:abc\n",
        )
        .unwrap();

        let item = parse_watched_file(&txt_file).unwrap();
        assert_eq!(item.urls.len(), 3);
        assert_eq!(item.urls[0], "https://site.com/iso1.iso");
        assert_eq!(item.urls[2], "magnet:?xt=urn:btih:abc");

        handle_processed_file(&txt_file, WatchedFolderAction::RenameAdded, true).unwrap();
        assert!(!txt_file.exists());
        assert!(temp_dir.join("urls.txt.added").exists());

        let _ = fs::remove_dir_all(&temp_dir);
    }

    #[test]
    fn test_parse_watched_url_shortcut() {
        let temp_dir = std::env::temp_dir().join(format!("hdm_watch_test_{}", uuid::Uuid::new_v4()));
        let _ = fs::create_dir_all(&temp_dir);

        let url_file = temp_dir.join("shortcut.url");
        fs::write(
            &url_file,
            "[InternetShortcut]\nURL=https://releases.ubuntu.com/ubuntu-24.04.iso\n",
        )
        .unwrap();

        let item = parse_watched_file(&url_file).unwrap();
        assert_eq!(item.urls.len(), 1);
        assert_eq!(item.urls[0], "https://releases.ubuntu.com/ubuntu-24.04.iso");

        let _ = fs::remove_dir_all(&temp_dir);
    }
}
