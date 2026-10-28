use std::time::Duration;
use reqwest::header::{ACCEPT_RANGES, CONTENT_DISPOSITION, CONTENT_LENGTH, CONTENT_RANGE, CONTENT_TYPE, ETAG, LAST_MODIFIED, RANGE};
use url::Url;

use super::types::ResourceMetadata;

#[derive(Debug, thiserror::Error)]
pub enum AnalyzerError {
    #[error("URL non valide : {0}")]
    InvalidUrl(String),
    #[error("Protocole non supporté : seuls HTTP et HTTPS sont autorisés")]
    UnsupportedScheme,
    #[error("Erreur réseau HTTP : {0}")]
    Network(#[from] reqwest::Error),
    #[error("Réponse du serveur inattendue : {0}")]
    ServerError(String),
}

/// Validates that the URL uses HTTP or HTTPS and is well-formed.
pub fn validate_url(raw_url: &str) -> Result<Url, AnalyzerError> {
    let parsed = Url::parse(raw_url.trim())
        .map_err(|e| AnalyzerError::InvalidUrl(e.to_string()))?;

    match parsed.scheme() {
        "http" | "https" => Ok(parsed),
        _ => Err(AnalyzerError::UnsupportedScheme),
    }
}

/// Sanitizes a suggested filename to prevent directory traversal or invalid characters.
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
                // skip control characters
            }
            c => cleaned.push(c),
        }
    }

    let trimmed = cleaned.trim().trim_matches('.');
    if trimmed.is_empty() || trimmed == ".." {
        "download.bin".to_string()
    } else {
        trimmed.to_string()
    }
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

/// Analyzes an HTTP/HTTPS resource to extract headers, range capability, size, and filename.
pub async fn analyze_resource(raw_url: &str) -> Result<ResourceMetadata, AnalyzerError> {
    let validated = validate_url(raw_url)?;

    let client = create_default_client(15)?;

    let mut target_url = validated.to_string();
    let mut drive_suggested_filename: Option<String> = None;

    // Check if the URL is from Google Drive and try to resolve direct download
    if extract_google_drive_id(&target_url).is_some() {
        if let Some((resolved_url, maybe_name)) = resolve_google_drive_url(&client, &target_url).await {
            target_url = resolved_url;
            if maybe_name.is_some() {
                drive_suggested_filename = maybe_name;
            }
        }
    }

    // 1. First attempt: HEAD request
    let head_result = client.head(target_url.as_str()).send().await;

    let mut final_url = target_url;
    let mut total_size: Option<u64> = None;
    let mut accepts_ranges = false;
    let mut etag: Option<String> = None;
    let mut last_modified: Option<String> = None;
    let mut content_type: Option<String> = None;
    let mut suggested_filename: Option<String> = drive_suggested_filename;

    let mut need_range_probe = true;

    if let Ok(res) = head_result {
        if res.status().is_success() {
            final_url = res.url().to_string();

            if let Some(ct) = res.headers().get(CONTENT_TYPE).and_then(|v| v.to_str().ok()) {
                content_type = Some(ct.to_string());
            }

            if let Some(et) = res.headers().get(ETAG).and_then(|v| v.to_str().ok()) {
                etag = Some(et.to_string());
            }

            if let Some(lm) = res.headers().get(LAST_MODIFIED).and_then(|v| v.to_str().ok()) {
                last_modified = Some(lm.to_string());
            }

            if suggested_filename.is_none() {
                if let Some(cd) = res.headers().get(CONTENT_DISPOSITION).and_then(|v| v.to_str().ok()) {
                    suggested_filename = extract_filename_from_content_disposition(cd);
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

    // 2. Second attempt: GET probe with Range: bytes=0-0 if HEAD was rejected or incomplete
    if need_range_probe {
        let probe_res = client
            .get(final_url.as_str())
            .header(RANGE, "bytes=0-0")
            .send()
            .await;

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

            if suggested_filename.is_none() {
                if let Some(cd) = res.headers().get(CONTENT_DISPOSITION).and_then(|v| v.to_str().ok()) {
                    suggested_filename = extract_filename_from_content_disposition(cd);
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
        }
    }

    // Determine final filename
    let file_name = match suggested_filename {
        Some(name) if !name.is_empty() => name,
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

    let is_html_landing_page = is_html && (!is_explicit_html_extension || total_size.unwrap_or(0) < 500_000);

    let warning = if is_html_landing_page {
        Some("⚠️ Attention : Cette URL renvoie une page web HTML (~50 Ko) et non le fichier binaire attendu. S'il s'agit d'un lien Google Drive (>100 Mo) ou d'un hébergeur, consultez l'onglet 'Google Drive & Hébergeurs' du guide pour obtenir le lien direct sans passer par la page de confirmation.".to_string())
    } else {
        None
    };

    Ok(ResourceMetadata {
        url: raw_url.to_string(),
        final_url,
        file_name,
        total_size,
        accepts_ranges,
        etag,
        last_modified,
        content_type,
        is_html_landing_page,
        warning,
    })
}

#[cfg(test)]
mod tests {
    use super::*;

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
        assert!(validate_url("ftp://example.com/file.zip").is_err());
        assert!(validate_url("file:///etc/passwd").is_err());
        assert!(validate_url("javascript:alert(1)").is_err());
    }

    #[test]
    fn test_sanitize_filename() {
        assert_eq!(sanitize_filename("../../etc/passwd"), "passwd");
        assert_eq!(sanitize_filename("my file <test>.zip"), "my file _test_.zip");
        assert_eq!(sanitize_filename("valid_name-1.0.tar.gz"), "valid_name-1.0.tar.gz");
        assert_eq!(sanitize_filename(""), "download.bin");
    }

    #[test]
    fn test_extract_content_disposition() {
        let cd1 = r#"attachment; filename="archive-2026.zip""#;
        assert_eq!(extract_filename_from_content_disposition(cd1), Some("archive-2026.zip".to_string()));

        let cd2 = "attachment; filename*=UTF-8''special%20name.iso";
        assert_eq!(extract_filename_from_content_disposition(cd2), Some("special name.iso".to_string()));
    }
}
