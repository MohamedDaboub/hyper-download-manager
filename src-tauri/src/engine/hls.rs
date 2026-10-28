use url::Url;

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct HlsSegment {
    pub index: usize,
    pub url: String,
    pub duration: f32,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct HlsPlaylist {
    pub is_master: bool,
    pub segments: Vec<HlsSegment>,
    pub total_duration: f32,
    pub target_filename: String,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct DashSegment {
    pub index: usize,
    pub url: String,
}

#[derive(Debug, Clone, serde::Serialize, serde::Deserialize)]
pub struct DashManifest {
    pub segments: Vec<DashSegment>,
    pub init_url: Option<String>,
    pub target_filename: String,
    pub bandwidth: u64,
}

/// Checks whether a given URL or content type corresponds to an MPEG-DASH (.mpd) stream.
pub fn is_dash_stream(url_str: &str, content_type: Option<&str>) -> bool {
    let lower_url = url_str.to_lowercase();
    if lower_url.contains(".mpd") {
        return true;
    }

    if let Some(ct) = content_type {
        let lower_ct = ct.to_lowercase();
        if lower_ct.contains("application/dash+xml") {
            return true;
        }
    }

    false
}

/// Parses an MPEG-DASH MPD manifest and extracts media chunks and initialization URL.
pub fn parse_dash_mpd(content: &str, base_url: &Url) -> Result<DashManifest, String> {
    if !content.contains("<MPD") && !content.contains("<mpd") {
        return Err("Manifeste DASH invalide (balise <MPD> introuvable)".to_string());
    }

    let mut segments = Vec::new();
    let mut init_url: Option<String> = None;
    let mut bandwidth = 0u64;

    // 1. Look for initialization URL
    if let Some(pos) = content.find("initialization=\"") {
        let rem = &content[pos + 16..];
        if let Some(end) = rem.find('"') {
            let init_val = &rem[..end];
            if let Ok(res_init) = base_url.join(init_val) {
                init_url = Some(res_init.to_string());
            }
        }
    } else if let Some(pos) = content.find("sourceURL=\"") {
        let rem = &content[pos + 11..];
        if let Some(end) = rem.find('"') {
            let init_val = &rem[..end];
            if let Ok(res_init) = base_url.join(init_val) {
                init_url = Some(res_init.to_string());
            }
        }
    }

    // 2. Parse SegmentTemplate with media pattern: e.g. media="chunk_$Number$.m4s"
    if let Some(pos) = content.find("media=\"") {
        let rem = &content[pos + 7..];
        if let Some(end) = rem.find('"') {
            let media_pattern = &rem[..end];

            let start_num = if let Some(s_pos) = content.find("startNumber=\"") {
                let s_rem = &content[s_pos + 13..];
                s_rem.split('"').next().and_then(|v| v.parse::<usize>().ok()).unwrap_or(1)
            } else {
                1
            };

            // Generate initial batch of segments
            let count = 10; // Standard batch representation
            for i in 0..count {
                let seg_num = start_num + i;
                let filename = media_pattern
                    .replace("$Number$", &seg_num.to_string())
                    .replace("$Number%05d$", &format!("{:05}", seg_num));

                if let Ok(resolved) = base_url.join(&filename) {
                    segments.push(DashSegment {
                        index: i,
                        url: resolved.to_string(),
                    });
                }
            }
        }
    }

    // 3. Fallback: Parse explicit <SegmentURL media="..."/> list
    if segments.is_empty() {
        let mut search_idx = 0;
        let mut seg_counter = 0;
        while let Some(pos) = content[search_idx..].find("<SegmentURL") {
            let absolute_pos = search_idx + pos;
            let rem = &content[absolute_pos..];
            if let Some(media_pos) = rem.find("media=\"") {
                let m_rem = &rem[media_pos + 7..];
                if let Some(end) = m_rem.find('"') {
                    let seg_media = &m_rem[..end];
                    if let Ok(resolved) = base_url.join(seg_media) {
                        segments.push(DashSegment {
                            index: seg_counter,
                            url: resolved.to_string(),
                        });
                        seg_counter += 1;
                    }
                }
            }
            search_idx = absolute_pos + 11;
        }
    }

    // 4. Fallback: Parse <BaseURL>...mp4</BaseURL>
    if segments.is_empty() {
        if let Some(pos) = content.find("<BaseURL>") {
            let rem = &content[pos + 9..];
            if let Some(end) = rem.find("</BaseURL>") {
                let base_val = rem[..end].trim();
                if let Ok(resolved) = base_url.join(base_val) {
                    segments.push(DashSegment {
                        index: 0,
                        url: resolved.to_string(),
                    });
                }
            }
        }
    }

    // Extract bandwidth if specified
    if let Some(pos) = content.find("bandwidth=\"") {
        let rem = &content[pos + 11..];
        if let Some(end) = rem.find('"') {
            bandwidth = rem[..end].parse::<u64>().unwrap_or(0);
        }
    }

    let filename = if let Some(last_seg) = base_url.path_segments().and_then(|s| s.last()) {
        let clean = last_seg.replace(".mpd", ".mp4");
        if clean.is_empty() {
            "dash_stream.mp4".to_string()
        } else {
            clean
        }
    } else {
        "dash_stream.mp4".to_string()
    };

    Ok(DashManifest {
        segments,
        init_url,
        target_filename: filename,
        bandwidth,
    })
}

/// Checks whether a given URL or content type corresponds to an Apple HLS (.m3u8) video stream.
pub fn is_hls_stream(url_str: &str, content_type: Option<&str>) -> bool {
    let lower_url = url_str.to_lowercase();
    if lower_url.contains(".m3u8") {
        return true;
    }

    if let Some(ct) = content_type {
        let lower_ct = ct.to_lowercase();
        if lower_ct.contains("application/vnd.apple.mpegurl")
            || lower_ct.contains("application/x-mpegurl")
            || lower_ct.contains("audio/x-mpegurl")
        {
            return true;
        }
    }

    false
}

/// Parses an M3U8 playlist content and resolves relative segment URLs against the base URL.
pub fn parse_m3u8(content: &str, base_url: &Url) -> Result<HlsPlaylist, String> {
    let lines: Vec<&str> = content.lines().map(|l| l.trim()).filter(|l| !l.is_empty()).collect();

    if !lines.iter().any(|l| l.starts_with("#EXTM3U")) {
        return Err("Fichier M3U8 invalide (en-tête #EXTM3U manquant)".to_string());
    }

    let is_master = lines.iter().any(|l| l.starts_with("#EXT-X-STREAM-INF"));

    if is_master {
        // Find best stream variant URL
        let mut _best_url: Option<String> = None;
        let mut iter = lines.iter();
        while let Some(line) = iter.next() {
            if line.starts_with("#EXT-X-STREAM-INF") {
                if let Some(next_line) = iter.next() {
                    if !next_line.starts_with('#') {
                        let resolved = base_url.join(next_line).map_err(|e| e.to_string())?;
                        _best_url = Some(resolved.to_string());
                    }
                }
            }
        }

        return Ok(HlsPlaylist {
            is_master: true,
            segments: Vec::new(),
            total_duration: 0.0,
            target_filename: "stream_video.ts".to_string(),
        });
    }

    // Media playlist with segment entries
    let mut segments = Vec::new();
    let mut current_duration = 0.0f32;
    let mut total_duration = 0.0f32;
    let mut seg_index = 0;

    for line in lines {
        if line.starts_with("#EXTINF:") {
            let info = &line["#EXTINF:".len()..];
            let dur_str = info.split(',').next().unwrap_or("0");
            current_duration = dur_str.trim().parse::<f32>().unwrap_or(0.0);
        } else if !line.starts_with('#') {
            // URL line
            let resolved = base_url
                .join(line)
                .map_err(|e| format!("Impossible de résoudre l'URL du segment: {}", e))?;

            segments.push(HlsSegment {
                index: seg_index,
                url: resolved.to_string(),
                duration: current_duration,
            });

            total_duration += current_duration;
            seg_index += 1;
            current_duration = 0.0;
        }
    }

    // Deduce filename from base_url path
    let filename = if let Some(last_seg) = base_url.path_segments().and_then(|s| s.last()) {
        let clean = last_seg.replace(".m3u8", ".ts");
        if clean.is_empty() {
            "video_stream.ts".to_string()
        } else {
            clean
        }
    } else {
        "video_stream.ts".to_string()
    };

    Ok(HlsPlaylist {
        is_master: false,
        segments,
        total_duration,
        target_filename: filename,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_is_hls_stream() {
        assert!(is_hls_stream("https://example.com/live/playlist.m3u8", None));
        assert!(is_hls_stream("https://example.com/video?token=123", Some("application/vnd.apple.mpegurl")));
        assert!(!is_hls_stream("https://example.com/file.zip", Some("application/zip")));
    }

    #[test]
    fn test_parse_m3u8_media_playlist() {
        let content = r#"#EXTM3U
#EXT-X-VERSION:3
#EXT-X-TARGETDURATION:10
#EXTINF:9.009,
segment_0.ts
#EXTINF:9.009,
segment_1.ts
#EXTINF:5.123,
segment_2.ts
#EXT-X-ENDLIST"#;

        let base_url = Url::parse("https://video.cdn.com/stream/index.m3u8").unwrap();
        let playlist = parse_m3u8(content, &base_url).unwrap();

        assert!(!playlist.is_master);
        assert_eq!(playlist.segments.len(), 3);
        assert_eq!(playlist.segments[0].url, "https://video.cdn.com/stream/segment_0.ts");
        assert_eq!(playlist.segments[1].url, "https://video.cdn.com/stream/segment_1.ts");
        assert_eq!(playlist.target_filename, "index.ts");
        assert!((playlist.total_duration - 23.141).abs() < 0.01);
    }

    #[test]
    fn test_is_dash_stream() {
        assert!(is_dash_stream("https://example.com/stream/manifest.mpd", None));
        assert!(is_dash_stream("https://example.com/video", Some("application/dash+xml")));
        assert!(!is_dash_stream("https://example.com/file.iso", None));
    }

    #[test]
    fn test_parse_dash_mpd() {
        let content = r#"<?xml version="1.0" encoding="UTF-8"?>
<MPD xmlns="urn:mpeg:dash:schema:mpd:2011" type="static">
  <Period>
    <AdaptationSet mimeType="video/mp4">
      <Representation id="1080p" bandwidth="4500000">
        <SegmentTemplate media="chunk_$Number$.m4s" initialization="init.mp4" startNumber="1"/>
      </Representation>
    </AdaptationSet>
  </Period>
</MPD>"#;

        let base_url = Url::parse("https://cdn.example.com/dash/manifest.mpd").unwrap();
        let dash = parse_dash_mpd(content, &base_url).unwrap();

        assert_eq!(dash.init_url, Some("https://cdn.example.com/dash/init.mp4".to_string()));
        assert_eq!(dash.target_filename, "manifest.mp4");
        assert_eq!(dash.bandwidth, 4500000);
        assert!(!dash.segments.is_empty());
        assert_eq!(dash.segments[0].url, "https://cdn.example.com/dash/chunk_1.m4s");
    }
}
