use std::collections::HashSet;
use std::sync::Arc;
use futures_util::stream::{self, StreamExt};
use reqwest::header::{ACCEPT_RANGES, CONTENT_DISPOSITION, CONTENT_LENGTH, CONTENT_TYPE, RANGE};
use serde::{Deserialize, Serialize};
use url::Url;

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum LinkStatus {
    Online,
    Offline,
    Protected,
    Unknown,
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum LinkCategory {
    Video,
    Audio,
    Archive,
    Document,
    Image,
    Torrent,
    Executable,
    Other,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct LinkProbeResult {
    pub url: String,
    pub final_url: String,
    pub file_name: String,
    pub total_size: Option<u64>,
    pub status: LinkStatus,
    pub http_code: u16,
    pub accepts_ranges: bool,
    pub content_type: Option<String>,
    pub error: Option<String>,
    pub is_duplicate: bool,
    pub duplicate_reason: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExtractedLink {
    pub url: String,
    pub text: Option<String>,
    pub category: LinkCategory,
    pub file_name: String,
    pub source_tag: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct DuplicateMatch {
    pub is_duplicate: bool,
    pub match_type: String, // "exact_url" | "same_name_and_size" | "same_sha256" | "none"
    pub existing_id: Option<String>,
    pub existing_name: Option<String>,
    pub suggested_new_name: String,
}

/// Normalizes an URL by lowercasing scheme/host, removing tracking query params, and stripping fragments
pub fn normalize_url(raw: &str) -> String {
    let raw = raw.trim();
    if raw.starts_with("magnet:") {
        return raw.to_string();
    }

    if let Ok(mut parsed) = Url::parse(raw) {
        // Strip fragment (#foo)
        parsed.set_fragment(None);

        // Filter tracking query params
        let tracking_params: HashSet<&str> = [
            "utm_source", "utm_medium", "utm_campaign", "utm_term", "utm_content",
            "fbclid", "gclid", "msclkid", "ref", "referrer", "origin"
        ].into_iter().collect();

        let filtered_pairs: Vec<(String, String)> = parsed
            .query_pairs()
            .filter(|(k, _)| !tracking_params.contains(k.as_ref()))
            .map(|(k, v)| (k.into_owned(), v.into_owned()))
            .collect();

        if filtered_pairs.is_empty() {
            parsed.set_query(None);
        } else {
            let mut serializer = url::form_urlencoded::Serializer::new(String::new());
            for (k, v) in filtered_pairs {
                serializer.append_pair(&k, &v);
            }
            parsed.set_query(Some(&serializer.finish()));
        }

        let mut res = parsed.to_string();
        // Remove trailing slash if path is "/" and no query
        if res.ends_with('/') && parsed.path() == "/" && parsed.query().is_none() {
            res.pop();
        }
        res
    } else {
        raw.to_string()
    }
}

/// Categorizes an URL or filename into appropriate file type category
pub fn categorize_url(url_or_filename: &str) -> (LinkCategory, String) {
    let lower = url_or_filename.to_lowercase();
    let file_name = if let Ok(parsed) = Url::parse(url_or_filename) {
        parsed
            .path_segments()
            .and_then(|mut segs| segs.next_back())
            .unwrap_or("")
            .to_string()
    } else {
        std::path::Path::new(url_or_filename)
            .file_name()
            .and_then(|f| f.to_str())
            .unwrap_or(url_or_filename)
            .to_string()
    };

    let ext = std::path::Path::new(&file_name)
        .extension()
        .and_then(|e| e.to_str())
        .map(|e| e.to_lowercase())
        .unwrap_or_default();

    if lower.starts_with("magnet:") || ext == "torrent" {
        return (LinkCategory::Torrent, if file_name.is_empty() { "torrent.file".to_string() } else { file_name });
    }

    let category = match ext.as_str() {
        "mp4" | "mkv" | "webm" | "avi" | "mov" | "flv" | "ts" | "m4v" | "wmv" | "3gp" | "m3u8" | "mpd" => {
            LinkCategory::Video
        }
        "mp3" | "flac" | "wav" | "aac" | "m4a" | "ogg" | "wma" | "opus" | "alac" => LinkCategory::Audio,
        "zip" | "rar" | "7z" | "tar" | "gz" | "bz2" | "xz" | "iso" | "dmg" | "zst" | "tgz" => {
            LinkCategory::Archive
        }
        "pdf" | "epub" | "mobi" | "doc" | "docx" | "xls" | "xlsx" | "ppt" | "pptx" | "txt" | "csv" | "md" => {
            LinkCategory::Document
        }
        "jpg" | "jpeg" | "png" | "gif" | "webp" | "svg" | "bmp" | "ico" | "tiff" | "avif" => {
            LinkCategory::Image
        }
        "exe" | "msi" | "appimage" | "deb" | "rpm" | "apk" | "pkg" => LinkCategory::Executable,
        _ => LinkCategory::Other,
    };

    let final_name = if file_name.is_empty() {
        "download.file".to_string()
    } else {
        file_name
    };

    (category, final_name)
}

/// Generates a non-conflicting filename if duplicates exist: "file.ext" -> "file (1).ext"
pub fn suggest_unique_name(base_name: &str, existing_names: &[String]) -> String {
    let lower_existing: HashSet<String> = existing_names.iter().map(|n| n.to_lowercase()).collect();
    if !lower_existing.contains(&base_name.to_lowercase()) {
        return base_name.to_string();
    }

    let path = std::path::Path::new(base_name);
    let stem = path.file_stem().and_then(|s| s.to_str()).unwrap_or(base_name);
    let ext = path.extension().and_then(|e| e.to_str()).map(|e| format!(".{}", e)).unwrap_or_default();

    for count in 1..=9999 {
        let candidate = format!("{} ({}){}", stem, count, ext);
        if !lower_existing.contains(&candidate.to_lowercase()) {
            return candidate;
        }
    }
    format!("{}_{}{}", stem, uuid::Uuid::new_v4(), ext)
}

/// Compares a candidate download against existing database items to detect duplicates
pub fn detect_duplicate(
    candidate_url: &str,
    candidate_name: &str,
    candidate_size: Option<u64>,
    existing_items: &[(String, String, String, Option<u64>, Option<String>)], // (id, url, file_name, total_size, sha256)
) -> DuplicateMatch {
    let norm_candidate_url = normalize_url(candidate_url);
    let existing_names: Vec<String> = existing_items.iter().map(|(_, _, name, _, _)| name.clone()).collect();
    let suggested = suggest_unique_name(candidate_name, &existing_names);

    // 1. Exact or normalized URL match
    for (id, url, name, _, _) in existing_items {
        if normalize_url(url) == norm_candidate_url {
            return DuplicateMatch {
                is_duplicate: true,
                match_type: "exact_url".to_string(),
                existing_id: Some(id.clone()),
                existing_name: Some(name.clone()),
                suggested_new_name: suggested,
            };
        }
    }

    // 2. Exact (Name, Size) match
    if let Some(size) = candidate_size {
        if size > 0 {
            for (id, _, name, ex_size, _) in existing_items {
                if name.eq_ignore_ascii_case(candidate_name) && *ex_size == Some(size) {
                    return DuplicateMatch {
                        is_duplicate: true,
                        match_type: "same_name_and_size".to_string(),
                        existing_id: Some(id.clone()),
                        existing_name: Some(name.clone()),
                        suggested_new_name: suggested,
                    };
                }
            }
        }
    }

    DuplicateMatch {
        is_duplicate: false,
        match_type: "none".to_string(),
        existing_id: None,
        existing_name: None,
        suggested_new_name: candidate_name.to_string(),
    }
}

/// Extracts all links from raw HTML or text content, resolving relative URLs when base_url is present
pub fn extract_links_from_text(raw_text: &str, base_url: Option<&str>) -> Vec<ExtractedLink> {
    let mut results = Vec::new();
    let mut seen_urls = HashSet::new();

    let parsed_base = base_url.and_then(|b| Url::parse(b).ok());

    let resolve_url = |val: &str| -> Option<String> {
        let trimmed = val.trim();
        if trimmed.is_empty() || trimmed.starts_with('#') || trimmed.starts_with("javascript:") {
            return None;
        }
        if trimmed.starts_with("magnet:") {
            return Some(trimmed.to_string());
        }
        if let Ok(u) = Url::parse(trimmed) {
            return Some(u.to_string());
        }
        if let Some(ref base) = parsed_base {
            if let Ok(joined) = base.join(trimmed) {
                return Some(joined.to_string());
            }
        }
        None
    };

    let add_link = |results: &mut Vec<ExtractedLink>, seen: &mut HashSet<String>, url_str: String, text: Option<String>, tag: &str| {
        let norm = normalize_url(&url_str);
        if seen.insert(norm) {
            let (category, file_name) = categorize_url(&url_str);
            results.push(ExtractedLink {
                url: url_str,
                text,
                category,
                file_name,
                source_tag: tag.to_string(),
            });
        }
    };

    // 1. Tag parser for <a href="...">, <img src="...">, <video src="...">, <source src="...">, <audio src="...">
    let tag_patterns = [
        ("<a ", "href", "a"),
        ("<img ", "src", "img"),
        ("<video ", "src", "video"),
        ("<source ", "src", "source"),
        ("<audio ", "src", "audio"),
        ("<iframe ", "src", "iframe"),
    ];

    let lower_text = raw_text.to_lowercase();
    for (tag_prefix, attr, tag_name) in tag_patterns {
        let mut cursor = 0;
        while let Some(start_idx) = lower_text[cursor..].find(tag_prefix) {
            let tag_start = cursor + start_idx;
            if let Some(tag_end_rel) = lower_text[tag_start..].find('>') {
                let tag_end = tag_start + tag_end_rel;
                let tag_slice = &raw_text[tag_start..tag_end];

                // Search for attr="value" or attr='value'
                let attr_search = format!("{}=", attr);
                if let Some(attr_pos) = tag_slice.to_lowercase().find(&attr_search) {
                    let after_attr = &tag_slice[attr_pos + attr_search.len()..];
                    let quote_char = after_attr.chars().next().unwrap_or(' ');
                    let val = if quote_char == '"' || quote_char == '\'' {
                        after_attr[1..].split(quote_char).next().unwrap_or("")
                    } else {
                        after_attr.split_whitespace().next().unwrap_or("")
                    };

                    if let Some(resolved) = resolve_url(val) {
                        // Extract text for <a> tags if present
                        let mut anchor_text = None;
                        if tag_name == "a" {
                            let close_a = "</a>";
                            if let Some(close_pos) = lower_text[tag_end..].find(close_a) {
                                let inner = &raw_text[tag_end + 1..tag_end + close_pos];
                                let clean_inner = inner.trim().replace('\n', " ");
                                if !clean_inner.is_empty() && clean_inner.len() < 200 {
                                    anchor_text = Some(clean_inner);
                                }
                            }
                        }
                        add_link(&mut results, &mut seen_urls, resolved, anchor_text, tag_name);
                    }
                }
                cursor = tag_end + 1;
            } else {
                break;
            }
        }
    }

    // 2. Magnet links regex / scan
    let mut cursor = 0;
    while let Some(mag_idx) = raw_text[cursor..].find("magnet:?xt=") {
        let start = cursor + mag_idx;
        let end = raw_text[start..]
            .find(|c: char| c.is_whitespace() || c == '"' || c == '\'' || c == '<' || c == '>')
            .map(|offset| start + offset)
            .unwrap_or(raw_text.len());

        let mag_slice = &raw_text[start..end];
        if !mag_slice.is_empty() {
            add_link(&mut results, &mut seen_urls, mag_slice.to_string(), None, "magnet");
        }
        cursor = end;
    }

    // 3. Plain text URL scan (https?://...)
    for word in raw_text.split_whitespace() {
        let clean = word.trim_matches(|c: char| c == '"' || c == '\'' || c == '<' || c == '>' || c == '(' || c == ')' || c == '[' || c == ']');
        if clean.starts_with("http://") || clean.starts_with("https://") {
            if let Some(resolved) = resolve_url(clean) {
                add_link(&mut results, &mut seen_urls, resolved, None, "plain_text");
            }
        }
    }

    results
}

/// Fetches a remote web page and extracts all links using Link Grabber
pub async fn fetch_and_grab_links(client: &reqwest::Client, page_url: &str) -> Result<Vec<ExtractedLink>, String> {
    let res = client
        .get(page_url)
        .header(reqwest::header::USER_AGENT, "Mozilla/5.0 (Windows NT 10.0; Win64; x64) HyperDM/1.18")
        .timeout(std::time::Duration::from_secs(12))
        .send()
        .await
        .map_err(|e| format!("Impossible de joindre la page ({})", e))?;

    let final_url = res.url().to_string();
    let body = res.text().await.map_err(|e| format!("Erreur lecture HTML ({})", e))?;

    Ok(extract_links_from_text(&body, Some(&final_url)))
}

/// Probes a single link with lightweight HEAD and resilient fallback GET Range: bytes=0-0
pub async fn probe_single_link(client: &reqwest::Client, url_str: &str) -> LinkProbeResult {
    let mut final_url = url_str.to_string();
    let (_, default_name) = categorize_url(url_str);
    let mut file_name = default_name;
    let mut total_size = None;
    let mut accepts_ranges = false;
    let mut content_type = None;

    // 1. Try HEAD request
    let head_attempt = client
        .head(url_str)
        .header(reqwest::header::USER_AGENT, "Mozilla/5.0 (Windows NT 10.0; Win64; x64) HyperDM/1.18")
        .timeout(std::time::Duration::from_secs(5))
        .send()
        .await;

    match head_attempt {
        Ok(resp) => {
            let status_code = resp.status().as_u16();
            final_url = resp.url().to_string();

            if let Some(ct) = resp.headers().get(CONTENT_TYPE).and_then(|h| h.to_str().ok()) {
                content_type = Some(ct.to_string());
            }

            if let Some(cd) = resp.headers().get(CONTENT_DISPOSITION).and_then(|h| h.to_str().ok()) {
                if let Some(parsed_name) = super::analyzer::extract_filename_from_content_disposition(cd) {
                    file_name = parsed_name;
                }
            }

            if let Some(cl) = resp.headers().get(CONTENT_LENGTH).and_then(|h| h.to_str().ok()) {
                if let Ok(bytes) = cl.parse::<u64>() {
                    total_size = Some(bytes);
                }
            }

            if let Some(ar) = resp.headers().get(ACCEPT_RANGES).and_then(|h| h.to_str().ok()) {
                accepts_ranges = ar.to_lowercase().contains("bytes");
            }

            if resp.status().is_success() && total_size.is_some() {
                return LinkProbeResult {
                    url: url_str.to_string(),
                    final_url,
                    file_name,
                    total_size,
                    status: LinkStatus::Online,
                    http_code: status_code,
                    accepts_ranges,
                    content_type,
                    error: None,
                    is_duplicate: false,
                    duplicate_reason: None,
                };
            }

            // If 401/403: protected
            if status_code == 401 || status_code == 403 {
                return LinkProbeResult {
                    url: url_str.to_string(),
                    final_url,
                    file_name,
                    total_size,
                    status: LinkStatus::Protected,
                    http_code: status_code,
                    accepts_ranges,
                    content_type,
                    error: Some(format!("Accès protégé (HTTP {})", status_code)),
                    is_duplicate: false,
                    duplicate_reason: None,
                };
            }

            // If 404 or >= 500: offline
            if status_code == 404 || status_code >= 500 {
                return LinkProbeResult {
                    url: url_str.to_string(),
                    final_url,
                    file_name,
                    total_size,
                    status: LinkStatus::Offline,
                    http_code: status_code,
                    accepts_ranges,
                    content_type,
                    error: Some(format!("Lien inaccessible (HTTP {})", status_code)),
                    is_duplicate: false,
                    duplicate_reason: None,
                };
            }
        }
        Err(e) => {
            // Failed HEAD (e.g. timeout or rejected) - proceed to GET range fallback
            let _ = e;
        }
    }

    // 2. Fallback probe: GET Range: bytes=0-0
    let get_range_attempt = client
        .get(url_str)
        .header(RANGE, "bytes=0-0")
        .header(reqwest::header::USER_AGENT, "Mozilla/5.0 (Windows NT 10.0; Win64; x64) HyperDM/1.18")
        .timeout(std::time::Duration::from_secs(6))
        .send()
        .await;

    match get_range_attempt {
        Ok(resp) => {
            let status_code = resp.status().as_u16();
            final_url = resp.url().to_string();

            if let Some(ct) = resp.headers().get(CONTENT_TYPE).and_then(|h| h.to_str().ok()) {
                content_type = Some(ct.to_string());
            }

            if let Some(cd) = resp.headers().get(CONTENT_DISPOSITION).and_then(|h| h.to_str().ok()) {
                if let Some(parsed_name) = super::analyzer::extract_filename_from_content_disposition(cd) {
                    file_name = parsed_name;
                }
            }

            // Check Content-Range: bytes 0-0/12345678
            if let Some(cr) = resp.headers().get("content-range").and_then(|h| h.to_str().ok()) {
                accepts_ranges = true;
                if let Some(slash_idx) = cr.rfind('/') {
                    let total_part = &cr[slash_idx + 1..].trim();
                    if let Ok(bytes) = total_part.parse::<u64>() {
                        total_size = Some(bytes);
                    }
                }
            } else if let Some(cl) = resp.headers().get(CONTENT_LENGTH).and_then(|h| h.to_str().ok()) {
                if let Ok(bytes) = cl.parse::<u64>() {
                    total_size = Some(bytes);
                }
            }

            if resp.status().is_success() || status_code == 206 {
                LinkProbeResult {
                    url: url_str.to_string(),
                    final_url,
                    file_name,
                    total_size,
                    status: LinkStatus::Online,
                    http_code: status_code,
                    accepts_ranges,
                    content_type,
                    error: None,
                    is_duplicate: false,
                    duplicate_reason: None,
                }
            } else if status_code == 401 || status_code == 403 {
                LinkProbeResult {
                    url: url_str.to_string(),
                    final_url,
                    file_name,
                    total_size,
                    status: LinkStatus::Protected,
                    http_code: status_code,
                    accepts_ranges,
                    content_type,
                    error: Some(format!("Authentification requise (HTTP {})", status_code)),
                    is_duplicate: false,
                    duplicate_reason: None,
                }
            } else {
                LinkProbeResult {
                    url: url_str.to_string(),
                    final_url,
                    file_name,
                    total_size,
                    status: LinkStatus::Offline,
                    http_code: status_code,
                    accepts_ranges,
                    content_type,
                    error: Some(format!("Erreur serveur (HTTP {})", status_code)),
                    is_duplicate: false,
                    duplicate_reason: None,
                }
            }
        }
        Err(err) => LinkProbeResult {
            url: url_str.to_string(),
            final_url,
            file_name,
            total_size: None,
            status: LinkStatus::Offline,
            http_code: 0,
            accepts_ranges: false,
            content_type: None,
            error: Some(err.to_string()),
            is_duplicate: false,
            duplicate_reason: None,
        },
    }
}

/// Probes multiple URLs concurrently with controlled parallelism (e.g. 15 simultaneous probes)
pub async fn probe_links_bulk(
    client: &Arc<reqwest::Client>,
    urls: &[String],
    concurrency: usize,
) -> Vec<LinkProbeResult> {
    let limit = if concurrency == 0 || concurrency > 50 { 16 } else { concurrency };

    stream::iter(urls.iter().cloned())
        .map(|url| {
            let cl = client.clone();
            tokio::spawn(async move {
                probe_single_link(&cl, &url).await
            })
        })
        .buffer_unordered(limit)
        .filter_map(|res| async { res.ok() })
        .collect::<Vec<LinkProbeResult>>()
        .await
}

#[cfg(test)]
pub mod tests {
    use super::*;

    #[test]
    fn test_normalize_url_strips_tracking_and_fragments() {
        let dirty = "https://example.com/archive.zip?utm_source=twitter&utm_medium=social&fbclid=IwAR123#download";
        let clean = normalize_url(dirty);
        assert_eq!(clean, "https://example.com/archive.zip");

        let with_valid_param = "https://example.com/file.iso?token=abc1234&utm_campaign=winter";
        let clean_valid = normalize_url(with_valid_param);
        assert_eq!(clean_valid, "https://example.com/file.iso?token=abc1234");
    }

    #[test]
    fn test_categorize_url_detects_correct_categories() {
        let (cat_vid, name_vid) = categorize_url("https://cdn.site.com/videos/movie_4k.mkv?token=123");
        assert_eq!(cat_vid, LinkCategory::Video);
        assert_eq!(name_vid, "movie_4k.mkv");

        let (cat_arch, name_arch) = categorize_url("https://releases.ubuntu.com/ubuntu-24.04.iso");
        assert_eq!(cat_arch, LinkCategory::Archive);
        assert_eq!(name_arch, "ubuntu-24.04.iso");

        let (cat_mag, _) = categorize_url("magnet:?xt=urn:btih:3b245504d602058097d745e52c87bf5da75e3c15");
        assert_eq!(cat_mag, LinkCategory::Torrent);
    }

    #[test]
    fn test_suggest_unique_name_increments() {
        let existing = vec![
            "archive.zip".to_string(),
            "archive (1).zip".to_string(),
            "document.pdf".to_string(),
        ];

        let name1 = suggest_unique_name("archive.zip", &existing);
        assert_eq!(name1, "archive (2).zip");

        let name2 = suggest_unique_name("other.zip", &existing);
        assert_eq!(name2, "other.zip");
    }

    #[test]
    fn test_detect_duplicate_matches() {
        let existing = vec![
            (
                "id-1".to_string(),
                "https://site.com/file.zip?ref=xyz".to_string(),
                "file.zip".to_string(),
                Some(104857600),
                None,
            ),
        ];

        // 1. Match by URL (despite tracking params)
        let dup1 = detect_duplicate(
            "https://site.com/file.zip?utm_source=mail",
            "file.zip",
            Some(104857600),
            &existing,
        );
        assert!(dup1.is_duplicate);
        assert_eq!(dup1.match_type, "exact_url");
        assert_eq!(dup1.suggested_new_name, "file (1).zip");

        // 2. Match by (Name, Size) from different URL
        let dup2 = detect_duplicate(
            "https://mirror.com/file.zip",
            "file.zip",
            Some(104857600),
            &existing,
        );
        assert!(dup2.is_duplicate);
        assert_eq!(dup2.match_type, "same_name_and_size");

        // 3. Different file
        let nodup = detect_duplicate(
            "https://mirror.com/another.tar.gz",
            "another.tar.gz",
            Some(5000),
            &existing,
        );
        assert!(!nodup.is_duplicate);
    }

    #[test]
    fn test_extract_links_from_html_scraping() {
        let html = r#"
            <!DOCTYPE html>
            <html>
            <body>
                <h1>Téléchargements</h1>
                <a href="/downloads/setup.exe">Télécharger l'installateur</a>
                <a href="https://externalsite.org/bundle.zip">Archive Complète</a>
                <img src="images/logo.png" alt="Logo">
                <video src="media/trailer.mp4"></video>
                <a href="magnet:?xt=urn:btih:3b245504d602058097d745e52c87bf5da75e3c15&dn=HyperDM">Magnet Torrent</a>
                <p>Retrouvez aussi la doc sur https://docs.hyperdm.io/guide.pdf directement.</p>
            </body>
            </html>
        "#;

        let links = extract_links_from_text(html, Some("https://mysite.com/page.html"));
        assert!(links.len() >= 6);

        let exe_link = links.iter().find(|l| l.file_name == "setup.exe").unwrap();
        assert_eq!(exe_link.url, "https://mysite.com/downloads/setup.exe");
        assert_eq!(exe_link.category, LinkCategory::Executable);
        assert_eq!(exe_link.text.as_deref(), Some("Télécharger l'installateur"));

        let magnet_link = links.iter().find(|l| l.category == LinkCategory::Torrent).unwrap();
        assert!(magnet_link.url.starts_with("magnet:?xt=urn:btih:"));

        let pdf_link = links.iter().find(|l| l.file_name == "guide.pdf").unwrap();
        assert_eq!(pdf_link.category, LinkCategory::Document);
    }
}
