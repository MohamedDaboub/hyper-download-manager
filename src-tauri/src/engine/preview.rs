use std::fs::File;
use std::io::{Read, Seek, SeekFrom};
use std::path::Path;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct Mp4Atom {
    pub name: String,
    pub offset: u64,
    pub size: u64,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct PreviewInfo {
    pub can_preview: bool,
    pub is_video: bool,
    pub is_faststart: bool,
    pub moov_detected: bool,
    pub format: String,
    pub downloaded_bytes: u64,
    pub total_size: Option<u64>,
    pub stream_url: String,
    pub message: String,
}

/// Detects if a filename or path indicates a playable video or audio file.
pub fn is_playable_media_path(path: &Path) -> bool {
    let ext = path
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_lowercase())
        .unwrap_or_default();

    matches!(
        ext.as_str(),
        "mp4" | "m4v" | "mov" | "webm" | "mkv" | "ts" | "avi" | "flv" | "mp3" | "m4a" | "aac" | "ogg" | "wav"
    )
}

/// Parses MP4 top-level atoms to verify faststart / moov placement.
pub fn scan_mp4_atoms(file_path: &Path) -> Result<Vec<Mp4Atom>, String> {
    let mut file = File::open(file_path).map_err(|e| e.to_string())?;
    let file_len = file.metadata().map_err(|e| e.to_string())?.len();

    let mut atoms = Vec::new();
    let mut current_offset = 0u64;

    while current_offset + 8 <= file_len {
        if file.seek(SeekFrom::Start(current_offset)).is_err() {
            break;
        }

        let mut header = [0u8; 8];
        if file.read_exact(&mut header).is_err() {
            break;
        }

        let size32 = u32::from_be_bytes([header[0], header[1], header[2], header[3]]) as u64;
        let atom_name = String::from_utf8_lossy(&header[4..8]).to_string();

        let atom_size = if size32 == 1 {
            // Extended 64-bit size
            let mut ext = [0u8; 8];
            if file.read_exact(&mut ext).is_err() {
                break;
            }
            u64::from_be_bytes(ext)
        } else if size32 == 0 {
            // Extends to EOF
            file_len - current_offset
        } else {
            size32
        };

        if atom_size < 8 {
            break;
        }

        atoms.push(Mp4Atom {
            name: atom_name,
            offset: current_offset,
            size: atom_size,
        });

        current_offset += atom_size;
    }

    Ok(atoms)
}

/// Inspects whether a partially or completely downloaded file is ready for video preview.
pub fn inspect_preview_readiness(
    file_path: &Path,
    download_id: &str,
    token: &str,
    total_size: Option<u64>,
) -> PreviewInfo {
    let stream_url = format!("http://127.0.0.1:9654/preview/{}?token={}", download_id, token);

    if !file_path.exists() {
        return PreviewInfo {
            can_preview: false,
            is_video: false,
            is_faststart: false,
            moov_detected: false,
            format: "Inconnu".to_string(),
            downloaded_bytes: 0,
            total_size,
            stream_url,
            message: "Fichier cible non encore créé sur le disque.".to_string(),
        };
    }

    let file_len = std::fs::metadata(file_path).map(|m| m.len()).unwrap_or(0);
    let ext = file_path
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_lowercase())
        .unwrap_or_default();

    let is_video = matches!(ext.as_str(), "mp4" | "m4v" | "mov" | "webm" | "mkv" | "ts" | "avi");

    // MPEG-TS files (M3U8 / HLS segments) are playable immediately from the first packet
    if ext == "ts" {
        return PreviewInfo {
            can_preview: file_len > 1024,
            is_video: true,
            is_faststart: true,
            moov_detected: false,
            format: "MPEG-TS".to_string(),
            downloaded_bytes: file_len,
            total_size,
            stream_url,
            message: "Flux MPEG-TS prêt pour la lecture continue.".to_string(),
        };
    }

    // WebM / Matroska MKV files
    if ext == "webm" || ext == "mkv" {
        let has_ebml = if file_len >= 4 {
            let mut buf = [0u8; 4];
            if let Ok(mut f) = File::open(file_path) {
                f.read_exact(&mut buf).is_ok() && buf == [0x1A, 0x45, 0xDF, 0xA3]
            } else {
                false
            }
        } else {
            false
        };

        return PreviewInfo {
            can_preview: file_len > 64 * 1024 && has_ebml,
            is_video: true,
            is_faststart: has_ebml,
            moov_detected: false,
            format: ext.to_uppercase(),
            downloaded_bytes: file_len,
            total_size,
            stream_url,
            message: if has_ebml {
                "En-tête EBML détecté : aperçu vidéo disponible.".to_string()
            } else {
                "Attente des premiers octets du conteneur...".to_string()
            },
        };
    }

    // MP4 / MOV / M4V files: analyze atoms (ftyp, moov, mdat)
    if matches!(ext.as_str(), "mp4" | "m4v" | "mov") {
        if file_len < 16 {
            return PreviewInfo {
                can_preview: false,
                is_video: true,
                is_faststart: false,
                moov_detected: false,
                format: "MP4".to_string(),
                downloaded_bytes: file_len,
                total_size,
                stream_url,
                message: "Volume de données initial insuffisant pour l'aperçu.".to_string(),
            };
        }

        let atoms = scan_mp4_atoms(file_path).unwrap_or_default();
        let moov_pos = atoms.iter().position(|a| a.name == "moov");
        let mdat_pos = atoms.iter().position(|a| a.name == "mdat");

        let is_faststart = match (moov_pos, mdat_pos) {
            (Some(moov), Some(mdat)) => moov < mdat,
            (Some(_), None) => true,
            _ => false,
        };

        let moov_detected = moov_pos.is_some();
        let can_preview = moov_detected || file_len > 2 * 1024 * 1024;

        let message = if is_faststart {
            "Atom Moov en tête (Faststart) : lecture instantanée disponible pendant le téléchargement !".to_string()
        } else if moov_detected {
            "Atom Moov indexé : prévisualisation disponible.".to_string()
        } else {
            "Téléchargement des premiers blocs en cours...".to_string()
        };

        return PreviewInfo {
            can_preview,
            is_video: true,
            is_faststart,
            moov_detected,
            format: "MP4".to_string(),
            downloaded_bytes: file_len,
            total_size,
            stream_url,
            message,
        };
    }

    // Default fallback
    PreviewInfo {
        can_preview: file_len > 1024 * 1024,
        is_video,
        is_faststart: false,
        moov_detected: false,
        format: ext.to_uppercase(),
        downloaded_bytes: file_len,
        total_size,
        stream_url,
        message: "Fichier multimédia disponible pour la lecture.".to_string(),
    }
}

/// Helper that infers standard MIME type from media file extension.
pub fn get_media_mime_type(file_path: &Path) -> &'static str {
    let ext = file_path
        .extension()
        .and_then(|e| e.to_str())
        .map(|s| s.to_lowercase())
        .unwrap_or_default();

    match ext.as_str() {
        "mp4" | "m4v" => "video/mp4",
        "webm" => "video/webm",
        "mkv" => "video/x-matroska",
        "ts" => "video/mp2t",
        "mov" => "video/quicktime",
        "avi" => "video/x-msvideo",
        "mp3" => "audio/mpeg",
        "m4a" => "audio/mp4",
        "aac" => "audio/aac",
        "ogg" => "audio/ogg",
        "wav" => "audio/wav",
        _ => "application/octet-stream",
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_is_playable_media_path() {
        assert!(is_playable_media_path(Path::new("video.mp4")));
        assert!(is_playable_media_path(Path::new("movie.webm")));
        assert!(is_playable_media_path(Path::new("clip.mkv")));
        assert!(is_playable_media_path(Path::new("live.ts")));
        assert!(is_playable_media_path(Path::new("song.mp3")));
        assert!(!is_playable_media_path(Path::new("data.zip")));
        assert!(!is_playable_media_path(Path::new("setup.exe")));
    }

    #[test]
    fn test_get_media_mime_type() {
        assert_eq!(get_media_mime_type(Path::new("test.mp4")), "video/mp4");
        assert_eq!(get_media_mime_type(Path::new("test.webm")), "video/webm");
        assert_eq!(get_media_mime_type(Path::new("test.ts")), "video/mp2t");
        assert_eq!(get_media_mime_type(Path::new("test.mp3")), "audio/mpeg");
    }

    #[test]
    fn test_scan_mp4_faststart_atoms() {
        // Construct mock MP4 with ftyp + moov + mdat
        let mut buffer = Vec::new();

        // 1. ftyp atom (size 16)
        buffer.extend_from_slice(&16u32.to_be_bytes());
        buffer.extend_from_slice(b"ftypisom");
        buffer.extend_from_slice(&[0, 0, 0, 0]);

        // 2. moov atom (size 24)
        buffer.extend_from_slice(&24u32.to_be_bytes());
        buffer.extend_from_slice(b"moov");
        buffer.extend_from_slice(&[0u8; 16]);

        // 3. mdat atom (size 32)
        buffer.extend_from_slice(&32u32.to_be_bytes());
        buffer.extend_from_slice(b"mdat");
        buffer.extend_from_slice(&[0u8; 24]);

        let temp_path = std::env::temp_dir().join(format!("test_faststart_{}.mp4", uuid::Uuid::new_v4()));
        std::fs::write(&temp_path, &buffer).unwrap();

        let atoms = scan_mp4_atoms(&temp_path).unwrap();
        assert_eq!(atoms.len(), 3);
        assert_eq!(atoms[0].name, "ftyp");
        assert_eq!(atoms[1].name, "moov");
        assert_eq!(atoms[2].name, "mdat");

        let readiness = inspect_preview_readiness(&temp_path, "mock-id", "mock-token", Some(buffer.len() as u64));
        assert!(readiness.can_preview);
        assert!(readiness.is_faststart);
        assert!(readiness.moov_detected);

        let _ = std::fs::remove_file(temp_path);
    }
}
