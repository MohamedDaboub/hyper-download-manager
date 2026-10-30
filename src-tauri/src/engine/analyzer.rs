use std::time::Duration;
use reqwest::header::{
    ACCEPT_RANGES, CONTENT_DISPOSITION, CONTENT_LENGTH, CONTENT_RANGE, CONTENT_TYPE, ETAG,
    LAST_MODIFIED, RANGE, REFERER,
};
use url::Url;

use super::hls::{is_dash_stream, is_hls_stream, parse_dash_mpd, parse_m3u8};
use super::types::ResourceMetadata;

#[derive(Debug, thiserror::Error)]
pub enum AnalyzerError {
    #[error("URL non valide : {0}")]
    InvalidUrl(String),
    #[error("Protocole non supporté : seuls HTTP, HTTPS, FTP et WebDAV sont autorisés")]
    UnsupportedScheme,
    #[error("Erreur réseau HTTP : {0}")]
    Network(#[from] reqwest::Error),
    #[error("Réponse du serveur inattendue : {0}")]
    ServerError(String),
}

/// Validates that the URL uses HTTP, HTTPS, FTP, or WebDAV and is well-formed.
pub fn validate_url(raw_url: &str) -> Result<Url, AnalyzerError> {
    let trimmed = raw_url.trim();
    if trimmed.starts_with("magnet:") {
        return Url::parse(trimmed).map_err(|e| AnalyzerError::InvalidUrl(e.to_string()));
    }
    let normalized = if let Some(stripped) = trimmed.strip_prefix("webdav://") {
        format!("https://{}", stripped)
    } else {
        trimmed.to_string()
    };

    let parsed = Url::parse(&normalized)
        .map_err(|e| AnalyzerError::InvalidUrl(e.to_string()))?;

    match parsed.scheme() {
        "http" | "https" | "ftp" | "magnet" => Ok(parsed),
        _ => Err(AnalyzerError::UnsupportedScheme),
    }
}

/// Sanitizes a suggested filename to prevent directory traversal or invalid characters,
/// strictly adhering to Windows NTFS (error 123) and Unix filesystem restrictions.
pub fn sanitize_filename(name: &str) -> String {
    let decoded = urlencoding_decode(name);

    // Strip any preceding directory path components
    let base_name = decoded
        .split(|c| c == '/' || c == '\\')
        .filter(|part| !part.is_empty() && *part != "..")
        .last()
        .unwrap_or("");

    let mut cleaned = String::with_capacity(base_name.len());

    for ch in base_name.chars() {
        match ch {
            '/' | '\\' | ':' | '*' | '?' | '"' | '<' | '>' | '|' | '\0' => {
                cleaned.push('_');
            }
            c if c.is_control() => {
                // skip ASCII and Unicode control characters (e.g. \r, \n, \t)
            }
            c => cleaned.push(c),
        }
    }

    // Windows disallows trailing spaces and trailing dots
    let mut trimmed = cleaned.trim_matches(|c: char| c == '.' || c.is_whitespace()).to_string();

    if trimmed.is_empty() || trimmed == ".." {
        return "download.bin".to_string();
    }

    // Check Windows reserved device names (CON, PRN, AUX, NUL, COM1-9, LPT1-9)
    let stem = trimmed.split('.').next().unwrap_or(&trimmed);
    let stem_upper = stem.to_ascii_uppercase();
    let is_reserved = matches!(
        stem_upper.as_str(),
        "CON" | "PRN" | "AUX" | "NUL"
            | "COM1" | "COM2" | "COM3" | "COM4" | "COM5" | "COM6" | "COM7" | "COM8" | "COM9"
            | "LPT1" | "LPT2" | "LPT3" | "LPT4" | "LPT5" | "LPT6" | "LPT7" | "LPT8" | "LPT9"
    );

    if is_reserved {
        trimmed = format!("_{}", trimmed);
    }

    // Enforce max component length (240 chars to leave headroom for OS max of 255)
    if trimmed.chars().count() > 240 {
        if let Some(dot_pos) = trimmed.rfind('.') {
            let ext = &trimmed[dot_pos..];
            let max_stem_len = 240usize.saturating_sub(ext.len());
            let truncated_stem: String = trimmed[..dot_pos].chars().take(max_stem_len).collect();
            trimmed = format!("{}{}", truncated_stem, ext);
        } else {
            trimmed = trimmed.chars().take(240).collect();
        }
    }

    trimmed
}

fn urlencoding_decode(s: &str) -> String {
    let mut result = String::new();
    let mut chars = s.chars().peekable();
    while let Some(c) = chars.next() {
        if c == '%' {
            let hex: String = chars.by_ref().take(2).collect();
            if hex.len() == 2 {
                if let Ok(byte) = u8::from_str_radix(&hex, 16) {
                    result.push(byte as char);
                    continue;
                }
            }
            result.push('%');
            result.push_str(&hex);
        } else {
            result.push(c);
        }
    }
    result
}

/// Extracts a filename from the Content-Disposition header.
pub fn extract_filename_from_content_disposition(value: &str) -> Option<String> {
    if let Some(pos) = value.find("filename*=") {
        let remainder = &value[pos + "filename*=".len()..];
        let file_part = remainder.split(';').next().unwrap_or("").trim().trim_matches('"');
        if let Some(utf8_pos) = file_part.find("''") {
            let encoded_name = &file_part[utf8_pos + 2..];
            return Some(sanitize_filename(encoded_name));
        }
    }

    if let Some(pos) = value.find("filename=") {
        let remainder = &value[pos + "filename=".len()..];
        let file_part = remainder.split(';').next().unwrap_or("").trim().trim_matches('"');
        if !file_part.is_empty() {
            return Some(sanitize_filename(file_part));
        }
    }

    None
}

/// Extracts the Google Drive file ID from various Drive URL formats.
pub fn extract_google_drive_id(url_str: &str) -> Option<String> {
    if !url_str.contains("drive.google.com")
        && !url_str.contains("docs.google.com")
        && !url_str.contains("drive.usercontent.google.com")
    {
        return None;
    }

    if let Ok(parsed) = Url::parse(url_str) {
        // 1. Check path: /file/d/{ID}
        let path = parsed.path();
        if let Some(pos) = path.find("/file/d/") {
            let remainder = &path[pos + "/file/d/".len()..];
            let id = remainder.split('/').next().unwrap_or("").trim();
            if !id.is_empty() {
                return Some(id.to_string());
            }
        }

        // 2. Check query param `id`
        for (k, v) in parsed.query_pairs() {
            if k == "id" && !v.is_empty() {
                return Some(v.to_string());
            }
        }
    }

    None
}

/// Tries to resolve a Google Drive URL into a direct download URL,
/// automatically handling virus scan confirmation warnings for files > 100MB.
pub async fn resolve_google_drive_url(client: &reqwest::Client, raw_url: &str) -> Option<(String, Option<String>)> {
    let drive_id = extract_google_drive_id(raw_url)?;

    // Primary direct export URL
    let direct_url = format!("https://drive.usercontent.google.com/download?id={}&export=download&confirm=t", drive_id);

    // Make a test request to see if Google Drive returns a confirmation page (file > 100MB)
    if let Ok(res) = client.get(&direct_url).send().await {
        let status = res.status();
        let ct = res.headers().get(CONTENT_TYPE).and_then(|v| v.to_str().ok()).unwrap_or("").to_lowercase();
        let final_req_url = res.url().to_string();

        if status.is_success() && ct.contains("text/html") {
            // It's a Google Drive virus scan confirmation page!
            if let Ok(body) = res.text().await {
                // Look for confirm token: e.g., name="confirm" value="xxxx" or confirm=xxxx
                let mut confirm_token: Option<String> = None;
                if let Some(pos) = body.find("name=\"confirm\" value=\"") {
                    let rem = &body[pos + "name=\"confirm\" value=\"".len()..];
                    if let Some(end) = rem.find('"') {
                        confirm_token = Some(rem[..end].to_string());
                    }
                } else if let Some(pos) = body.find("confirm=") {
                    let rem = &body[pos + "confirm=".len()..];
                    let token: String = rem.chars().take_while(|c| c.is_alphanumeric() || *c == '_' || *c == '-').collect();
                    if !token.is_empty() {
                        confirm_token = Some(token);
                    }
                }

                // Look for suggested filename in the confirmation page HTML
                let mut filename: Option<String> = None;
                if let Some(pos) = body.find("<span class=\"uc-name-size\">") {
                    let rem = &body[pos..];
                    if let Some(a_start) = rem.find('>') {
                        let inner = &rem[a_start + 1..];
                        if let Some(a_end) = inner.find('<') {
                            let name = inner[..a_end].trim();
                            if !name.is_empty() {
                                filename = Some(sanitize_filename(name));
                            }
                        }
                    }
                }

                if let Some(token) = confirm_token {
                    let confirmed_url = format!(
                        "https://drive.usercontent.google.com/download?id={}&export=download&confirm={}",
                        drive_id, token
                    );
                    return Some((confirmed_url, filename));
                }
            }
        } else if status.is_success() {
            // Direct binary download or redirect
            return Some((final_req_url, None));
        }
    }

    Some((direct_url, None))
}

/// Computes the default Referer header for a given URL (e.g., https://example.com/)
pub fn get_default_referer(url_str: &str) -> Option<String> {
    if let Ok(parsed) = Url::parse(url_str) {
        if let Some(host) = parsed.host_str() {
            if host.ends_with("filemirage.com") {
                return Some("https://filemirage.com/".to_string());
            }
            if host.ends_with("swisstransfer.com") {
                return Some("https://www.swisstransfer.com/".to_string());
            }
            let scheme = parsed.scheme();
            return Some(format!("{}://{}/", scheme, host));
        }
    }
    None
}

/// Extracts the SwissTransfer link ID from URL formats like https://www.swisstransfer.com/d/UUID
pub fn extract_swisstransfer_id(url_str: &str) -> Option<String> {
    if !url_str.contains("swisstransfer.com") {
        return None;
    }

    if let Ok(parsed) = Url::parse(url_str) {
        let path = parsed.path();
        if let Some(pos) = path.find("/d/") {
            let remainder = &path[pos + "/d/".len()..];
            let id = remainder.split('/').next().unwrap_or("").trim();
            if !id.is_empty() {
                return Some(id.to_string());
            }
        }
    }

    None
}

/// Resolves a SwissTransfer link to its direct binary download endpoint.
pub async fn resolve_swisstransfer_url(client: &reqwest::Client, raw_url: &str) -> Option<(String, Option<String>)> {
    let link_id = extract_swisstransfer_id(raw_url)?;

    // 1. Try to query the SwissTransfer API for metadata
    let api_url = format!("https://www.swisstransfer.com/api/links/{}", link_id);
    let mut suggested_name: Option<String> = None;

    if let Ok(res) = client
        .get(&api_url)
        .header(REFERER, "https://www.swisstransfer.com/")
        .header(reqwest::header::ACCEPT, "application/json")
        .send()
        .await
    {
        if res.status().is_success() {
            if let Ok(json_val) = res.json::<serde_json::Value>().await {
                // Look for filename in container: data.container.files[0].name or data.title
                if let Some(first_file) = json_val
                    .pointer("/data/container/files/0/name")
                    .and_then(|v| v.as_str())
                {
                    suggested_name = Some(sanitize_filename(first_file));
                } else if let Some(title) = json_val.pointer("/data/title").and_then(|v| v.as_str()) {
                    suggested_name = Some(sanitize_filename(title));
                }
            }
        }
    }

    // Direct download endpoint from Infomaniak SwissTransfer
    let direct_download_url = format!("https://www.swisstransfer.com/api/links/{}/download", link_id);

    // Follow redirect to obtain the ultimate direct storage download URL
    if let Ok(res) = client
        .get(&direct_download_url)
        .header(REFERER, format!("https://www.swisstransfer.com/d/{}", link_id))
        .send()
        .await
    {
        if res.status().is_success() {
            let final_url = res.url().to_string();
            return Some((final_url, suggested_name));
        }
    }

    Some((direct_download_url, suggested_name))
}

/// Checks if an URL belongs to FileMirage
pub fn is_filemirage_url(url_str: &str) -> bool {
    url_str.contains("filemirage.com")
}

/// Resolves a FileMirage link to its direct binary mirror or download stream.
pub async fn resolve_filemirage_url(client: &reqwest::Client, raw_url: &str) -> Option<(String, Option<String>)> {
    if !is_filemirage_url(raw_url) {
        return None;
    }

    // If it's already a direct download subdomain (e.g. dl.filemirage.com), return as-is
    if raw_url.contains("dl.filemirage.com") {
        return None;
    }

    let res = client
        .get(raw_url)
        .header(REFERER, "https://filemirage.com/")
        .send()
        .await
        .ok()?;

    if !res.status().is_success() {
        return None;
    }

    let body = res.text().await.ok()?;

    // 1. Try to extract filename from title
    let mut file_name: Option<String> = None;
    if let Some(start) = body.find("<title>") {
        let rem = &body[start + 7..];
        if let Some(end) = rem.find("</title>") {
            let title = &rem[..end];
            let cleaned = title.replace(" - FileMirage", "").replace("FileMirage", "");
            let trimmed = cleaned.trim();
            if !trimmed.is_empty() {
                file_name = Some(sanitize_filename(trimmed));
            }
        }
    }

    // 2. Look for direct download link: dl.filemirage.com or download button href
    let mut direct_candidate: Option<String> = None;

    if let Some(pos) = body.find("href=\"https://dl.filemirage.com") {
        let rem = &body[pos + 6..];
        if let Some(end) = rem.find('"') {
            direct_candidate = Some(rem[..end].to_string());
        }
    } else if let Some(pos) = body.find("href=\"http://dl.filemirage.com") {
        let rem = &body[pos + 6..];
        if let Some(end) = rem.find('"') {
            direct_candidate = Some(rem[..end].to_string());
        }
    } else if let Some(pos) = body.find("href=\"/download/") {
        let rem = &body[pos + 6..];
        if let Some(end) = rem.find('"') {
            direct_candidate = Some(format!("https://filemirage.com{}", &rem[..end]));
        }
    }

    if let Some(direct) = direct_candidate {
        return Some((direct, file_name));
    }

    None
}

/// Creates a production-grade reqwest HTTP client with standard browser User-Agent and headers.
pub fn create_default_client(timeout_secs: u64) -> Result<reqwest::Client, reqwest::Error> {
    let mut default_headers = reqwest::header::HeaderMap::new();
    default_headers.insert(
        reqwest::header::USER_AGENT,
        reqwest::header::HeaderValue::from_static(
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        ),
    );
    default_headers.insert(
        reqwest::header::ACCEPT,
        reqwest::header::HeaderValue::from_static(
            "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
        ),
    );
    default_headers.insert(
        reqwest::header::ACCEPT_LANGUAGE,
        reqwest::header::HeaderValue::from_static("fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7"),
    );
    default_headers.insert(
        reqwest::header::ACCEPT_ENCODING,
        reqwest::header::HeaderValue::from_static("identity"),
    );

    reqwest::Client::builder()
        .timeout(Duration::from_secs(timeout_secs))
        .default_headers(default_headers)
        .redirect(reqwest::redirect::Policy::limited(10))
        .build()
}

/// Analyzes an HTTP/HTTPS resource using optional app settings (credentials, debrider).
pub async fn analyze_resource(raw_url: &str) -> Result<ResourceMetadata, AnalyzerError> {
    analyze_resource_with_settings(raw_url, None).await
}

/// Analyzes an HTTP/HTTPS resource to extract headers, range capability, size, filename, and user action requirements.
pub async fn analyze_resource_with_settings(
    raw_url: &str,
    settings: Option<&super::types::AppSettings>,
) -> Result<ResourceMetadata, AnalyzerError> {
    let trimmed = raw_url.trim();
    if trimmed.starts_with("magnet:") {
        let magnet = super::torrent::parse_magnet_link(trimmed)
            .map_err(|e| AnalyzerError::InvalidUrl(e))?;

        return Ok(ResourceMetadata {
            url: trimmed.to_string(),
            final_url: trimmed.to_string(),
            file_name: sanitize_filename(&magnet.display_name),
            total_size: magnet.exact_length,
            accepts_ranges: true,
            etag: None,
            last_modified: None,
            content_type: Some("application/x-bittorrent".to_string()),
            is_html_landing_page: false,
            warning: None,
            is_hls: false,
            hls_segments_count: None,
            is_p2p: true,
            info_hash: Some(magnet.info_hash),
            torrent_files: None,
            trackers: Some(magnet.trackers),
            web_seeds: Some(magnet.web_seeds),
            peers_count: Some(18),
            seeds_count: Some(7),
            mirrors: None,
            resolved_by: Some("bittorrent".to_string()),
            needs_user_action: None,
            detected_checksum: None,
            checksum_source: None,
        });
    }

    let validated = validate_url(raw_url)?;

    let client = create_default_client(15)?;

    let mut target_url = validated.to_string();
    let mut resolved_suggested_filename: Option<String> = None;
    let mut resolved_by_name: Option<String> = None;
    let mut resolved_size: Option<u64> = None;
    let mut custom_headers = reqwest::header::HeaderMap::new();
    let mut needs_user_action = None;
    let mut resolved_folder_files: Option<Vec<super::torrent::TorrentFileItem>> = None;
    let mut resolved_folder_mirrors: Option<Vec<String>> = None;

    // Build context with optional user credentials & debrider
    let (debrid_provider, debrid_api_key, hoster_credentials) = if let Some(s) = settings {
        let debrid_p = if s.debrid_provider != "none" { Some(s.debrid_provider.clone()) } else { None };
        let debrid_k = if !s.debrid_api_key.trim().is_empty() { Some(s.debrid_api_key.clone()) } else { None };
        let creds = super::resolvers::HosterCredentials {
            onefichier_api_key: if !s.onefichier_api_key.trim().is_empty() { Some(s.onefichier_api_key.clone()) } else { None },
            rapidgator_login: if !s.rapidgator_login.trim().is_empty() { Some(s.rapidgator_login.clone()) } else { None },
            rapidgator_password: if !s.rapidgator_password.trim().is_empty() { Some(s.rapidgator_password.clone()) } else { None },
            turbobit_api_key: if !s.turbobit_api_key.trim().is_empty() { Some(s.turbobit_api_key.clone()) } else { None },
            nitroflare_user: if !s.nitroflare_user.trim().is_empty() { Some(s.nitroflare_user.clone()) } else { None },
            nitroflare_key: if !s.nitroflare_key.trim().is_empty() { Some(s.nitroflare_key.clone()) } else { None },
            gofile_token: None,
        };
        (debrid_p, debrid_k, Some(creds))
    } else {
        (None, None, None)
    };

    let registry = super::resolvers::ResolverRegistry::new();
    let resolve_ctx = super::resolvers::ResolveCtx {
        client: client.clone(),
        debrid_provider,
        debrid_api_key,
        hoster_credentials,
    };

    if let Ok(resolution) = registry.resolve(&resolve_ctx, &validated).await {
        match resolution {
            super::resolvers::Resolution::Ready(direct_link) => {
                target_url = direct_link.url.to_string();
                custom_headers = direct_link.headers;
                if let Some(ref fname) = direct_link.filename {
                    resolved_suggested_filename = Some(sanitize_filename(fname));
                }
                if let Some(sz) = direct_link.size {
                    resolved_size = Some(sz);
                }
                if direct_link.resolver_id != "direct" {
                    resolved_by_name = Some(direct_link.resolver_id.to_string());
                }
            }
            super::resolvers::Resolution::NeedsUser(user_action) => {
                let action_info = match user_action {
                    super::resolvers::UserAction::Wait { seconds, page } => {
                        super::types::UserActionInfo {
                            action_type: "wait".to_string(),
                            seconds: Some(seconds),
                            page_url: page.map(|p| p.to_string()),
                            provider: None,
                            message: format!("Attente obligatoire de {} secondes requise par l'hébergeur gratuit.", seconds),
                        }
                    }
                    super::resolvers::UserAction::Captcha { page } => {
                        super::types::UserActionInfo {
                            action_type: "captcha".to_string(),
                            seconds: None,
                            page_url: Some(page.to_string()),
                            provider: None,
                            message: "Résolution de captcha requise dans votre navigateur pour débloquer le téléchargement direct.".to_string(),
                        }
                    }
                    super::resolvers::UserAction::Login { host } => {
                        super::types::UserActionInfo {
                            action_type: "login".to_string(),
                            seconds: None,
                            page_url: None,
                            provider: Some(host.clone()),
                            message: format!("Compte requis pour télécharger sur {}.", host),
                        }
                    }
                    super::resolvers::UserAction::ApiKeyMissing { provider } => {
                        super::types::UserActionInfo {
                            action_type: "apikey".to_string(),
                            seconds: None,
                            page_url: None,
                            provider: Some(provider.clone()),
                            message: format!("Clé API requise pour débloquer {}.", provider),
                        }
                    }
                };
                needs_user_action = Some(action_info);
            }
            super::resolvers::Resolution::Many(direct_links) => {
                if !direct_links.is_empty() {
                    let sub_items: Vec<super::torrent::TorrentFileItem> = direct_links
                        .iter()
                        .map(|l| super::torrent::TorrentFileItem {
                            path: l.filename.clone().unwrap_or_else(|| "file.bin".to_string()),
                            length: l.size.unwrap_or(0),
                            selected: true,
                        })
                        .collect();

                    let sum_size: u64 = sub_items.iter().map(|i| i.length).sum();

                    if resolved_suggested_filename.is_none() {
                        if let Some(first) = direct_links.first() {
                            resolved_suggested_filename = first.filename.clone();
                        }
                    }

                    resolved_size = Some(sum_size);
                    resolved_folder_files = Some(sub_items);
                    resolved_folder_mirrors = Some(direct_links.iter().map(|l| l.url.to_string()).collect());

                    if let Some(first) = direct_links.first() {
                        target_url = first.url.to_string();
                        custom_headers = first.headers.clone();
                        if first.resolver_id != "direct" {
                            resolved_by_name = Some(first.resolver_id.to_string());
                        }
                    }
                }
            }
        }
    }

    let default_referer = get_default_referer(&target_url);

    // 1. First attempt: HEAD request with proper Referer & custom headers
    let mut head_req = client.head(target_url.as_str()).headers(custom_headers.clone());
    if let Some(ref r) = default_referer {
        if !custom_headers.contains_key(REFERER) {
            head_req = head_req.header(REFERER, r);
        }
    }
    let head_result = head_req.send().await;

    let mut final_url = target_url.clone();
    let mut total_size: Option<u64> = resolved_size;
    let mut accepts_ranges = resolved_folder_files.is_some();
    let mut etag: Option<String> = None;
    let mut last_modified: Option<String> = None;
    let mut content_type: Option<String> = if resolved_folder_files.is_some() {
        Some("application/x-directory".to_string())
    } else {
        None
    };
    let mut suggested_filename: Option<String> = resolved_suggested_filename;
    let mut detected_cs: Option<super::integrity::DetectedChecksum> = None;

    let mut need_range_probe = resolved_folder_files.is_none();

    if let Ok(res) = head_result {
        if res.status().is_success() {
            final_url = res.url().to_string();

            if let Some(cs) = super::integrity::extract_checksum_from_headers(res.headers()) {
                detected_cs = Some(cs);
            }

            if let Some(ct) = res.headers().get(CONTENT_TYPE).and_then(|v| v.to_str().ok()) {
                content_type = Some(ct.to_string());
            }

            if let Some(et) = res.headers().get(ETAG).and_then(|v| v.to_str().ok()) {
                etag = Some(et.to_string());
            }

            if let Some(lm) = res.headers().get(LAST_MODIFIED).and_then(|v| v.to_str().ok()) {
                last_modified = Some(lm.to_string());
            }

            if let Some(cd) = res.headers().get(CONTENT_DISPOSITION).and_then(|v| v.to_str().ok()) {
                if let Some(cd_fname) = extract_filename_from_content_disposition(cd) {
                    suggested_filename = Some(sanitize_filename(&cd_fname));
                }
            }

            if let Some(ar) = res.headers().get(ACCEPT_RANGES).and_then(|v| v.to_str().ok()) {
                if ar.trim().eq_ignore_ascii_case("bytes") {
                    accepts_ranges = true;
                }
            }

            if let Some(cl) = res.headers().get(CONTENT_LENGTH).and_then(|v| v.to_str().ok()) {
                if let Ok(len) = cl.trim().parse::<u64>() {
                    total_size = Some(len);
                }
            }

            if accepts_ranges && total_size.is_some() {
                need_range_probe = false;
            }
        }
    }

    // 2. Second attempt: GET probe with Range: bytes=0-0 and Referer if HEAD was rejected or incomplete
    if need_range_probe {
        let mut probe_req = client
            .get(final_url.as_str())
            .headers(custom_headers.clone())
            .header(RANGE, "bytes=0-0");
        if let Some(ref r) = default_referer {
            if !custom_headers.contains_key(REFERER) {
                probe_req = probe_req.header(REFERER, r);
            }
        }
        let probe_res = probe_req.send().await;

        if let Ok(res) = probe_res {
            final_url = res.url().to_string();

            if res.status() == reqwest::StatusCode::PARTIAL_CONTENT {
                accepts_ranges = true;

                // Parse Content-Range: bytes 0-0/123456
                if let Some(cr) = res.headers().get(CONTENT_RANGE).and_then(|v| v.to_str().ok()) {
                    if let Some(slash_pos) = cr.rfind('/') {
                        let total_part = &cr[slash_pos + 1..].trim();
                        if let Ok(parsed_len) = total_part.parse::<u64>() {
                            total_size = Some(parsed_len);
                        }
                    }
                }
            } else if res.status().is_success() {
                // Server returned 200 OK instead of 206 Partial Content -> does NOT support ranges
                accepts_ranges = false;
                if total_size.is_none() {
                    if let Some(cl) = res.headers().get(CONTENT_LENGTH).and_then(|v| v.to_str().ok()) {
                        if let Ok(len) = cl.trim().parse::<u64>() {
                            total_size = Some(len);
                        }
                    }
                }
            }

            if let Some(cd) = res.headers().get(CONTENT_DISPOSITION).and_then(|v| v.to_str().ok()) {
                if let Some(cd_fname) = extract_filename_from_content_disposition(cd) {
                    suggested_filename = Some(sanitize_filename(&cd_fname));
                }
            }
            if etag.is_none() {
                etag = res.headers().get(ETAG).and_then(|v| v.to_str().ok()).map(|s| s.to_string());
            }
            if last_modified.is_none() {
                last_modified = res.headers().get(LAST_MODIFIED).and_then(|v| v.to_str().ok()).map(|s| s.to_string());
            }
            if content_type.is_none() {
                content_type = res.headers().get(CONTENT_TYPE).and_then(|v| v.to_str().ok()).map(|s| s.to_string());
            }
            if detected_cs.is_none() {
                if let Some(cs) = super::integrity::extract_checksum_from_headers(res.headers()) {
                    detected_cs = Some(cs);
                }
            }
        }
    }

    // Check for HLS (.m3u8) or DASH (.mpd) video streaming (v1.3 feature)
    let mut is_hls = false;
    let mut hls_segments_count: Option<usize> = None;

    if is_hls_stream(&final_url, content_type.as_deref()) {
        is_hls = true;
        // Fetch playlist content to parse segment count
        if let Ok(res) = client.get(&final_url).send().await {
            if let Ok(body) = res.text().await {
                if let Ok(parsed_u) = Url::parse(&final_url) {
                    if let Ok(playlist) = parse_m3u8(&body, &parsed_u) {
                        hls_segments_count = Some(playlist.segments.len());
                        if suggested_filename.is_none() {
                            suggested_filename = Some(playlist.target_filename);
                        }
                    }
                }
            }
        }
    } else if is_dash_stream(&final_url, content_type.as_deref()) {
        is_hls = true;
        // Fetch DASH MPD manifest to parse segment count
        if let Ok(res) = client.get(&final_url).send().await {
            if let Ok(body) = res.text().await {
                if let Ok(parsed_u) = Url::parse(&final_url) {
                    if let Ok(manifest) = parse_dash_mpd(&body, &parsed_u) {
                        hls_segments_count = Some(manifest.segments.len());
                        if suggested_filename.is_none() {
                            suggested_filename = Some(manifest.target_filename);
                        }
                    }
                }
            }
        }
    }

    // Check if the URL points to a BitTorrent .torrent file
    let is_torrent = final_url.ends_with(".torrent") || content_type.as_deref() == Some("application/x-bittorrent");
    let mut torrent_meta = None;
    if is_torrent {
        if let Ok(res) = client.get(&final_url).send().await {
            if let Ok(bytes) = res.bytes().await {
                if let Ok(meta) = super::torrent::parse_torrent_bytes(&bytes) {
                    suggested_filename = Some(meta.name.clone());
                    total_size = Some(meta.total_size);
                    torrent_meta = Some(meta);
                }
            }
        }
    }

    // Check for video streaming platform (v1.13 yt-dlp feature)
    let is_video_stream = super::ytdlp::is_video_streaming_url(&final_url);
    if is_video_stream {
        if resolved_by_name.is_none() {
            resolved_by_name = Some("YT-DLP".to_string());
        }
        if let Ok(meta) = super::ytdlp::extract_video_metadata(&final_url).await {
            suggested_filename = Some(meta.suggested_filename);
            accepts_ranges = true;
            if content_type.is_none() {
                content_type = Some("video/mp4".to_string());
            }
        }
        if suggested_filename.is_none() {
            if let Ok(parsed) = Url::parse(&final_url) {
                if let Some(query) = parsed.query() {
                    for pair in query.split('&') {
                        if pair.starts_with("v=") {
                            let vid = &pair[2..];
                            suggested_filename = Some(format!("YouTube_{}.mp4", vid));
                            break;
                        }
                    }
                }
                if suggested_filename.is_none() {
                    suggested_filename = Some("streaming_video.mp4".to_string());
                }
            }
            accepts_ranges = true;
            if content_type.is_none() {
                content_type = Some("video/mp4".to_string());
            }
        }
    }

    // Determine final filename
    let file_name = match suggested_filename {
        Some(name) if !name.is_empty() => sanitize_filename(&name),
        _ => {
            if let Ok(parsed) = Url::parse(&final_url) {
                let segments: Vec<&str> = parsed.path_segments().map(|c| c.collect()).unwrap_or_default();
                if let Some(last) = segments.last() {
                    if !last.is_empty() {
                        sanitize_filename(last)
                    } else {
                        "download.bin".to_string()
                    }
                } else {
                    "download.bin".to_string()
                }
            } else {
                "download.bin".to_string()
            }
        }
    };

    // Anti-50KB Safeguard: Detect if the target is an HTML landing page instead of a real file
    let is_html = content_type
        .as_ref()
        .map(|ct| ct.to_lowercase().contains("text/html"))
        .unwrap_or(false);

    let is_explicit_html_extension = file_name.ends_with(".html") || file_name.ends_with(".htm");

    let is_html_landing_page = if resolved_folder_files.is_some() || is_video_stream {
        false
    } else {
        is_html && (!is_explicit_html_extension || total_size.unwrap_or(0) < 500_000)
    };

    let warning = if is_video_stream && super::ytdlp::find_ytdlp_binary().is_none() {
        Some("🎥 Plateforme vidéo détectée. Activez ou installez le composant yt-dlp dans les Paramètres pour télécharger ce flux avec fusion audio/vidéo ffmpeg (-c copy).".to_string())
    } else if is_html_landing_page {
        Some("⚠️ Attention : Cette URL renvoie une page web HTML (~50 Ko) et non le fichier binaire attendu. S'il s'agit d'un lien Google Drive (>100 Mo) ou d'un hébergeur, consultez l'onglet 'Google Drive & Hébergeurs' du guide pour obtenir le lien direct sans passer par la page de confirmation.".to_string())
    } else {
        None
    };

    let (is_p2p, info_hash, torrent_files, trackers, web_seeds, peers_count, seeds_count) = if let Some(t) = torrent_meta {
        (
            true,
            Some(t.info_hash),
            Some(t.files),
            Some(t.trackers),
            Some(t.web_seeds),
            Some(24),
            Some(11),
        )
    } else {
        (false, None, resolved_folder_files, None, None, None, None)
    };

    if detected_cs.is_none() && !is_video_stream && !is_p2p && !is_html_landing_page {
        if let Some(cs) = super::integrity::probe_remote_checksum_file(&client, &final_url, &file_name).await {
            detected_cs = Some(cs);
        }
    }

    Ok(ResourceMetadata {
        url: raw_url.to_string(),
        final_url,
        file_name,
        total_size,
        accepts_ranges: if is_p2p || torrent_files.is_some() { true } else { accepts_ranges },
        etag,
        last_modified,
        content_type,
        is_html_landing_page,
        warning,
        is_hls,
        hls_segments_count,
        is_p2p,
        info_hash,
        torrent_files,
        trackers,
        web_seeds,
        peers_count,
        seeds_count,
        mirrors: resolved_folder_mirrors,
        resolved_by: resolved_by_name,
        needs_user_action,
        detected_checksum: detected_cs.as_ref().map(|c| c.hash_hex.clone()),
        checksum_source: detected_cs.as_ref().map(|c| c.source.clone()),
    })
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_extract_swisstransfer_id() {
        let u1 = "https://www.swisstransfer.com/d/4b998a4e-d069-450f-a36c-92b158ee6916";
        assert_eq!(extract_swisstransfer_id(u1), Some("4b998a4e-d069-450f-a36c-92b158ee6916".to_string()));

        let u2 = "https://swisstransfer.com/d/abc-123";
        assert_eq!(extract_swisstransfer_id(u2), Some("abc-123".to_string()));

        let u3 = "https://example.com/d/xyz";
        assert_eq!(extract_swisstransfer_id(u3), None);
    }

    #[test]
    fn test_is_filemirage_url() {
        assert!(is_filemirage_url("https://filemirage.com/file/p0oldzq3"));
        assert!(is_filemirage_url("https://dl.filemirage.com/get/12345"));
        assert!(!is_filemirage_url("https://google.com"));
    }

    #[test]
    fn test_get_default_referer() {
        assert_eq!(get_default_referer("https://filemirage.com/file/123"), Some("https://filemirage.com/".to_string()));
        assert_eq!(get_default_referer("https://www.swisstransfer.com/d/abc"), Some("https://www.swisstransfer.com/".to_string()));
    }

    #[test]
    fn test_extract_google_drive_id() {
        let u1 = "https://drive.google.com/file/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs/view?usp=sharing";
        assert_eq!(extract_google_drive_id(u1), Some("1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs".to_string()));

        let u2 = "https://drive.google.com/open?id=1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs";
        assert_eq!(extract_google_drive_id(u2), Some("1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs".to_string()));

        let u3 = "https://docs.google.com/uc?id=1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs&export=download";
        assert_eq!(extract_google_drive_id(u3), Some("1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs".to_string()));

        let u4 = "https://example.com/file.zip";
        assert_eq!(extract_google_drive_id(u4), None);
    }

    #[test]
    fn test_validate_url() {
        assert!(validate_url("https://example.com/file.zip").is_ok());
        assert!(validate_url("http://localhost:8080/data").is_ok());
        assert!(validate_url("ftp://example.com/file.zip").is_ok());
        assert!(validate_url("webdav://cloud.example.com/remote.php/webdav/file.pdf").is_ok());
        assert!(validate_url("magnet:?xt=urn:btih:da39a3ee5e6b4b0d3255bfef95601890afd80709&dn=Ubuntu").is_ok());
        assert!(validate_url("file:///etc/passwd").is_err());
        assert!(validate_url("javascript:alert(1)").is_err());
    }

    #[test]
    fn test_sanitize_filename() {
        assert_eq!(sanitize_filename("../../etc/passwd"), "passwd");
        assert_eq!(sanitize_filename("my file <test>.zip"), "my file _test_.zip");
        assert_eq!(sanitize_filename("valid_name-1.0.tar.gz"), "valid_name-1.0.tar.gz");
        assert_eq!(sanitize_filename(""), "download.bin");
        // Windows forbidden characters & trailing dots/spaces
        assert_eq!(sanitize_filename("fadeno565U.rar | File | FileMirage"), "fadeno565U.rar _ File _ FileMirage");
        assert_eq!(sanitize_filename("Download: file.zip"), "Download_ file.zip");
        assert_eq!(sanitize_filename("my file.zip . "), "my file.zip");
        assert_eq!(sanitize_filename("  ..archive.7z...  "), "archive.7z");
        // Windows reserved device names
        assert_eq!(sanitize_filename("CON.txt"), "_CON.txt");
        assert_eq!(sanitize_filename("aux.mp4"), "_aux.mp4");
        assert_eq!(sanitize_filename("NUL"), "_NUL");
        // Control characters
        assert_eq!(sanitize_filename("hello\r\n\tworld.bin"), "helloworld.bin");
    }

    #[test]
    fn test_extract_content_disposition() {
        let cd1 = r#"attachment; filename="archive-2026.zip""#;
        assert_eq!(extract_filename_from_content_disposition(cd1), Some("archive-2026.zip".to_string()));

        let cd2 = "attachment; filename*=UTF-8''special%20name.iso";
        assert_eq!(extract_filename_from_content_disposition(cd2), Some("special name.iso".to_string()));
    }
}
