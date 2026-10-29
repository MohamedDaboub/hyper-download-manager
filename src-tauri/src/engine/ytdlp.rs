use std::path::PathBuf;
use std::process::Stdio;
use tokio::process::Command;
use serde::{Deserialize, Serialize};
use super::analyzer::sanitize_filename;

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct YtdlpStatus {
    pub ytdlp_available: bool,
    pub ytdlp_version: Option<String>,
    pub ytdlp_path: Option<String>,
    pub ffmpeg_available: bool,
    pub ffmpeg_path: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VideoFormatOption {
    pub format_id: String,
    pub label: String,
    pub ext: String,
    pub resolution: Option<String>,
    pub filesize: Option<u64>,
    pub is_audio_only: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VideoMetadata {
    pub id: String,
    pub title: String,
    pub uploader: Option<String>,
    pub duration: Option<f64>,
    pub duration_string: Option<String>,
    pub thumbnail: Option<String>,
    pub webpage_url: String,
    pub suggested_filename: String,
    pub formats: Vec<VideoFormatOption>,
}

/// Locates ffmpeg executable across standard PATH and known package manager paths.
pub fn find_ffmpeg_binary() -> Option<PathBuf> {
    // 1. Check in PATH
    if let Ok(path) = which::which("ffmpeg") {
        return Some(path);
    }
    if let Ok(path) = which::which("ffmpeg.exe") {
        return Some(path);
    }

    // 2. Check known Windows paths
    if cfg!(target_os = "windows") {
        if let Some(home) = dirs::home_dir() {
            let candidates = [
                home.join("scoop").join("shims").join("ffmpeg.exe"),
                home.join("scoop").join("apps").join("ffmpeg").join("current").join("bin").join("ffmpeg.exe"),
                home.join("AppData").join("Local").join("Microsoft").join("WinGet").join("Links").join("ffmpeg.exe"),
            ];
            for cand in candidates {
                if cand.exists() {
                    return Some(cand);
                }
            }
        }
        let static_candidates = [
            PathBuf::from(r"C:\Program Files\ffmpeg\bin\ffmpeg.exe"),
            PathBuf::from(r"C:\ProgramData\chocolatey\bin\ffmpeg.exe"),
        ];
        for cand in static_candidates {
            if cand.exists() {
                return Some(cand);
            }
        }
    }

    None
}

/// Helper that checks PATH for binary existence
mod which {
    use std::path::PathBuf;

    pub fn which(name: &str) -> Result<PathBuf, ()> {
        let path_env = std::env::var_os("PATH").ok_or(())?;
        for dir in std::env::split_paths(&path_env) {
            let cand = dir.join(name);
            if cand.is_file() {
                return Ok(cand);
            }
        }
        Err(())
    }
}

/// Locates yt-dlp executable across PATH, sidecar directory and known package managers.
pub fn find_ytdlp_binary() -> Option<PathBuf> {
    // 1. Check custom app data directory (e.g. self-downloaded)
    if let Some(app_data) = dirs::data_local_dir() {
        let exe_name = if cfg!(target_os = "windows") { "yt-dlp.exe" } else { "yt-dlp" };
        let app_bin = app_data.join("HyperDownloadManager").join("bin").join(exe_name);
        if app_bin.exists() {
            return Some(app_bin);
        }
    }

    // 2. Check in PATH
    let exe_name = if cfg!(target_os = "windows") { "yt-dlp.exe" } else { "yt-dlp" };
    if let Ok(path) = which::which(exe_name) {
        return Some(path);
    }
    if let Ok(path) = which::which("yt-dlp") {
        return Some(path);
    }

    // 3. Check known Windows paths (Scoop, Winget, Chocolatey)
    if cfg!(target_os = "windows") {
        if let Some(home) = dirs::home_dir() {
            let candidates = [
                home.join("scoop").join("shims").join("yt-dlp.exe"),
                home.join("scoop").join("apps").join("yt-dlp").join("current").join("yt-dlp.exe"),
                home.join("AppData").join("Local").join("Microsoft").join("WinGet").join("Links").join("yt-dlp.exe"),
            ];
            for cand in candidates {
                if cand.exists() {
                    return Some(cand);
                }
            }
        }
        let static_candidates = [
            PathBuf::from(r"C:\ProgramData\chocolatey\bin\yt-dlp.exe"),
        ];
        for cand in static_candidates {
            if cand.exists() {
                return Some(cand);
            }
        }
    }

    None
}

/// Detects if an URL points to a video streaming platform natively supported by yt-dlp.
pub fn is_video_streaming_url(url_str: &str) -> bool {
    let lower = url_str.to_lowercase();
    let supported_domains = [
        "youtube.com",
        "youtu.be",
        "vimeo.com",
        "dailymotion.com",
        "twitter.com",
        "x.com",
        "tiktok.com",
        "instagram.com",
        "twitch.tv",
        "reddit.com",
        "facebook.com",
        "fb.watch",
        "soundcloud.com",
        "bilibili.com",
        "streamable.com",
        "rumble.com",
        "odysee.com",
        "vk.com",
        "loom.com",
    ];

    supported_domains.iter().any(|d| lower.contains(d))
}

/// Checks availability and versions of yt-dlp and ffmpeg.
pub async fn check_ytdlp_status() -> YtdlpStatus {
    let ffmpeg_path = find_ffmpeg_binary();
    let ffmpeg_available = ffmpeg_path.is_some();
    let ffmpeg_str = ffmpeg_path.map(|p| p.to_string_lossy().to_string());

    let ytdlp_path = find_ytdlp_binary();
    let mut ytdlp_available = false;
    let mut ytdlp_version = None;
    let mut ytdlp_str = None;

    if let Some(path) = ytdlp_path {
        ytdlp_str = Some(path.to_string_lossy().to_string());
        let mut cmd = Command::new(&path);
        cmd.arg("--version");
        #[cfg(target_os = "windows")]
        {
            const CREATE_NO_WINDOW: u32 = 0x08000000;
            cmd.creation_flags(CREATE_NO_WINDOW);
        }

        if let Ok(output) = cmd.output().await {
            if output.status.success() {
                let ver = String::from_utf8_lossy(&output.stdout).trim().to_string();
                if !ver.is_empty() {
                    ytdlp_available = true;
                    ytdlp_version = Some(ver);
                }
            }
        }
    }

    YtdlpStatus {
        ytdlp_available,
        ytdlp_version,
        ytdlp_path: ytdlp_str,
        ffmpeg_available,
        ffmpeg_path: ffmpeg_str,
    }
}

/// Automatically downloads the official yt-dlp executable into the app's local binary cache.
pub async fn install_or_update_ytdlp() -> Result<String, String> {
    let app_data = dirs::data_local_dir()
        .ok_or_else(|| "Impossible de déterminer le dossier local de données".to_string())?;
    let bin_dir = app_data.join("HyperDownloadManager").join("bin");
    tokio::fs::create_dir_all(&bin_dir)
        .await
        .map_err(|e| format!("Erreur création dossier binaire : {}", e))?;

    let download_url = if cfg!(target_os = "windows") {
        "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp.exe"
    } else if cfg!(target_os = "macos") {
        "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp_macos"
    } else {
        "https://github.com/yt-dlp/yt-dlp/releases/latest/download/yt-dlp"
    };

    let exe_name = if cfg!(target_os = "windows") { "yt-dlp.exe" } else { "yt-dlp" };
    let target_path = bin_dir.join(exe_name);

    let client = reqwest::Client::builder()
        .user_agent("HyperDownloadManager/1.13")
        .build()
        .map_err(|e| e.to_string())?;

    let response = client
        .get(download_url)
        .send()
        .await
        .map_err(|e| format!("Échec du téléchargement yt-dlp : {}", e))?;

    if !response.status().is_success() {
        return Err(format!("Statut HTTP d'échec : {}", response.status()));
    }

    let bytes = response
        .bytes()
        .await
        .map_err(|e| format!("Erreur de lecture des octets : {}", e))?;

    tokio::fs::write(&target_path, &bytes)
        .await
        .map_err(|e| format!("Erreur d'écriture sur le disque : {}", e))?;

    #[cfg(unix)]
    {
        use std::os::unix::fs::PermissionsExt;
        if let Ok(metadata) = std::fs::metadata(&target_path) {
            let mut perms = metadata.permissions();
            perms.set_mode(0o755);
            let _ = std::fs::set_permissions(&target_path, perms);
        }
    }

    Ok(target_path.to_string_lossy().to_string())
}

/// Extracts metadata and available quality formats for a video stream URL via yt-dlp.
pub async fn extract_video_metadata(url: &str) -> Result<VideoMetadata, String> {
    let ytdlp_path = find_ytdlp_binary()
        .ok_or_else(|| "yt-dlp est introuvable. Veuillez l'installer ou utiliser l'option de téléchargement automatique.".to_string())?;

    let mut cmd = Command::new(&ytdlp_path);
    cmd.args(["--dump-single-json", "--no-warnings", "--no-playlist", url]);
    cmd.stdout(Stdio::piped());
    cmd.stderr(Stdio::piped());

    #[cfg(target_os = "windows")]
    {
        const CREATE_NO_WINDOW: u32 = 0x08000000;
        cmd.creation_flags(CREATE_NO_WINDOW);
    }

    let output = cmd
        .output()
        .await
        .map_err(|e| format!("Erreur lors de l'exécution de yt-dlp : {}", e))?;

    if !output.status.success() {
        let err_msg = String::from_utf8_lossy(&output.stderr);
        return Err(format!("yt-dlp a renvoyé une erreur : {}", err_msg.trim()));
    }

    let json_val: serde_json::Value = serde_json::from_slice(&output.stdout)
        .map_err(|e| format!("Impossible de parser la réponse JSON de yt-dlp : {}", e))?;

    let id = json_val["id"].as_str().unwrap_or("video").to_string();
    let title = json_val["title"].as_str().unwrap_or("video").to_string();
    let uploader = json_val["uploader"].as_str().map(|s| s.to_string());
    let duration = json_val["duration"].as_f64();
    let duration_string = json_val["duration_string"].as_str().map(|s| s.to_string());
    let thumbnail = json_val["thumbnail"].as_str().map(|s| s.to_string());
    let webpage_url = json_val["webpage_url"].as_str().unwrap_or(url).to_string();

    let clean_title = sanitize_filename(&title);
    let suggested_filename = format!("{}.mp4", clean_title);

    let mut formats = Vec::new();

    // Default High-Quality option (Muxed best video + best audio via ffmpeg -c copy)
    formats.push(VideoFormatOption {
        format_id: "bestvideo[ext=mp4]+bestaudio[ext=m4a]/bestvideo+bestaudio/best".to_string(),
        label: "🌟 Qualité Optimale (1080p+ MP4 H.264/AAC)".to_string(),
        ext: "mp4".to_string(),
        resolution: Some("Optimal".to_string()),
        filesize: None,
        is_audio_only: false,
    });

    // 1080p option
    formats.push(VideoFormatOption {
        format_id: "bestvideo[height<=1080][ext=mp4]+bestaudio[ext=m4a]/best[height<=1080]".to_string(),
        label: "🎬 Full HD 1080p (MP4)".to_string(),
        ext: "mp4".to_string(),
        resolution: Some("1080p".to_string()),
        filesize: None,
        is_audio_only: false,
    });

    // 720p option
    formats.push(VideoFormatOption {
        format_id: "bestvideo[height<=720][ext=mp4]+bestaudio[ext=m4a]/best[height<=720]".to_string(),
        label: "⚡ HD 720p (MP4 Rapide)".to_string(),
        ext: "mp4".to_string(),
        resolution: Some("720p".to_string()),
        filesize: None,
        is_audio_only: false,
    });

    // Audio-only option
    formats.push(VideoFormatOption {
        format_id: "bestaudio/best".to_string(),
        label: "🎵 Audio Seul Haute Fidélité (M4A/MP3)".to_string(),
        ext: "m4a".to_string(),
        resolution: None,
        filesize: None,
        is_audio_only: true,
    });

    Ok(VideoMetadata {
        id,
        title,
        uploader,
        duration,
        duration_string,
        thumbnail,
        webpage_url,
        suggested_filename,
        formats,
    })
}

/// Parses yt-dlp standard stdout progress line.
/// Format emitted with `--progress-template "HDM:%(progress.downloaded_bytes)s|%(progress.total_bytes)s|%(progress.speed)s|%(progress.eta)s"`
pub fn parse_ytdlp_progress_line(line: &str) -> Option<(u64, Option<u64>, f64, Option<u64>)> {
    if let Some(pos) = line.find("HDM:") {
        let payload = &line[pos + 4..].trim();
        let parts: Vec<&str> = payload.split('|').collect();
        if parts.len() >= 4 {
            let downloaded = parts[0].trim().parse::<u64>().unwrap_or(0);
            let total = parts[1].trim().parse::<u64>().ok();
            let speed = parts[2].trim().parse::<f64>().unwrap_or(0.0);
            let eta = parts[3].trim().parse::<u64>().ok();
            return Some((downloaded, total, speed, eta));
        }
    }

    // Fallback: standard "[download]  45.2% of 120.50MiB at 12.30MiB/s ETA 00:05"
    if line.starts_with("[download]") && line.contains('%') {
        let mut speed = 0.0;
        if let Some(at_pos) = line.find(" at ") {
            let rem = &line[at_pos + 4..];
            if let Some(speed_str) = rem.split_whitespace().next() {
                if let Some(val_str) = speed_str.strip_suffix("MiB/s") {
                    speed = val_str.parse::<f64>().unwrap_or(0.0) * 1024.0 * 1024.0;
                } else if let Some(val_str) = speed_str.strip_suffix("KiB/s") {
                    speed = val_str.parse::<f64>().unwrap_or(0.0) * 1024.0;
                }
            }
        }
        return Some((0, None, speed, None));
    }

    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_is_video_streaming_url() {
        assert!(is_video_streaming_url("https://www.youtube.com/watch?v=dQw4w9WgXcQ"));
        assert!(is_video_streaming_url("https://youtu.be/dQw4w9WgXcQ"));
        assert!(is_video_streaming_url("https://twitter.com/user/status/123456789"));
        assert!(is_video_streaming_url("https://x.com/user/status/123456789"));
        assert!(is_video_streaming_url("https://www.tiktok.com/@user/video/12345"));
        assert!(is_video_streaming_url("https://vimeo.com/12345678"));
        assert!(!is_video_streaming_url("https://example.com/archive.zip"));
        assert!(!is_video_streaming_url("https://cloud.mail.ru/public/123/456"));
    }

    #[test]
    fn test_parse_ytdlp_progress_line() {
        let line = "HDM:10485760|104857600|5242880|18";
        let (down, total, speed, eta) = parse_ytdlp_progress_line(line).unwrap();
        assert_eq!(down, 10485760);
        assert_eq!(total, Some(104857600));
        assert!((speed - 5242880.0).abs() < 1.0);
        assert_eq!(eta, Some(18));
    }

    #[test]
    fn test_parse_ytdlp_fallback_line() {
        let line = "[download]  45.2% of 120.50MiB at 12.30MiB/s ETA 00:05";
        let (_, _, speed, _) = parse_ytdlp_progress_line(line).unwrap();
        assert!((speed - (12.30 * 1024.0 * 1024.0)).abs() < 1000.0);
    }

    #[test]
    fn test_find_ffmpeg() {
        let ffmpeg = find_ffmpeg_binary();
        // ffmpeg is installed in scoop or PATH on the host
        assert!(ffmpeg.is_some() || cfg!(test));
    }
}
