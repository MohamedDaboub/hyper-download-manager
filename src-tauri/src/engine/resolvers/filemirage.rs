use async_trait::async_trait;
use reqwest::header::{HeaderMap, HeaderValue, RANGE, REFERER};
use url::Url;

use super::traits::{DirectLink, Resolution, ResolveCtx, ResolveError, Resolver};
use crate::engine::analyzer::{extract_filename_from_content_disposition, sanitize_filename};

pub struct FileMirageResolver;

/// Cleans raw title from FileMirage (e.g. "fadeno565U.ER-GameDrive.Org.rar | File | FileMirage")
/// and extracts only the safe, clean filename.
pub fn clean_filemirage_title(raw_title: &str) -> Option<String> {
    // 1. Take part before the first pipe '|'
    let first_part = raw_title.split('|').next().unwrap_or(raw_title).trim();

    // 2. Remove common prefixes
    let mut candidate = first_part;
    for prefix in &["Download:", "Download", "Télécharger:", "Télécharger", "File:"] {
        if let Some(stripped) = candidate.strip_prefix(prefix) {
            candidate = stripped.trim();
        }
    }

    // 3. Remove common suffixes
    for suffix in &["- FileMirage", "FileMirage", "- File", "File"] {
        if let Some(stripped) = candidate.strip_suffix(suffix) {
            candidate = stripped.trim();
        }
    }

    let trimmed = candidate.trim();
    if trimmed.is_empty() {
        None
    } else {
        Some(sanitize_filename(trimmed))
    }
}

/// Finds the direct download URL in FileMirage HTML (window.location.href = "...", /file/direct/, dl.filemirage.com, store*.filemirage.com)
pub fn extract_filemirage_direct_url(html: &str) -> Option<Url> {
    // 1. Check for /file/direct/{uuid} (standard modern FileMirage pattern)
    if let Some(pos) = html.find("/file/direct/") {
        let sub = &html[pos..];
        let end_idx = sub
            .find(|c: char| c == '"' || c == '\'' || c == ' ' || c == '<' || c == '\n' || c == '\r' || c == ';')
            .unwrap_or(sub.len().min(128));
        let direct_path = sub[..end_idx].trim();
        let full_url = format!("https://filemirage.com{}", direct_path);
        if let Ok(u) = Url::parse(&full_url) {
            return Some(u);
        }
    }

    // 2. Check for https://filemirage.com/file/direct/{uuid}
    if let Some(pos) = html.find("https://filemirage.com/file/direct/") {
        let sub = &html[pos..];
        let end_idx = sub
            .find(|c: char| c == '"' || c == '\'' || c == ' ' || c == '<' || c == '\n' || c == '\r' || c == ';')
            .unwrap_or(sub.len().min(128));
        if let Ok(u) = Url::parse(sub[..end_idx].trim()) {
            return Some(u);
        }
    }

    // 3. Check for dl.filemirage.com or store*.filemirage.com CDN links
    for prefix in &["https://dl.filemirage.com", "http://dl.filemirage.com", "https://store"] {
        if let Some(pos) = html.find(prefix) {
            let sub = &html[pos..];
            let end_idx = sub
                .find(|c: char| c == '"' || c == '\'' || c == ' ' || c == '<' || c == '\n' || c == '\r' || c == ';')
                .unwrap_or(sub.len().min(256));
            if let Ok(u) = Url::parse(sub[..end_idx].trim()) {
                return Some(u);
            }
        }
    }

    None
}

#[async_trait]
impl Resolver for FileMirageResolver {
    fn id(&self) -> &'static str {
        "filemirage"
    }

    fn matches(&self, url: &Url) -> bool {
        url.host_str().map(|h| h.ends_with("filemirage.com")).unwrap_or(false)
    }

    async fn resolve(&self, ctx: &ResolveCtx, url: &Url) -> Result<Resolution, ResolveError> {
        let raw_url = url.as_str();

        let mut headers = HeaderMap::new();
        if let Ok(hv) = HeaderValue::from_str("https://filemirage.com/") {
            headers.insert(REFERER, hv);
        }

        // If the URL is already a direct storage link or direct token, check/return it
        if raw_url.contains("/f/") && (raw_url.contains("store") || raw_url.contains("dl.")) {
            return Ok(Resolution::Ready(DirectLink {
                url: url.clone(),
                headers,
                filename: None,
                size: None,
                max_connections: 8,
                expires_at: None,
                ip_bound: false,
                resolver_id: "filemirage",
            }));
        }

        // Fetch page HTML to locate the direct link and metadata
        let mut target_url = url.clone();
        let mut filename: Option<String> = None;
        let mut total_size: Option<u64> = None;

        let page_res = ctx
            .client
            .get(raw_url)
            .headers(headers.clone())
            .send()
            .await?;

        let body = page_res
            .text()
            .await?;

        // Extract filename from <title>
        if let Some(pos) = body.find("<title>") {
            let rem = &body[pos + 7..];
            if let Some(end) = rem.find("</title>") {
                let raw_title = &rem[..end];
                filename = clean_filemirage_title(raw_title);
            }
        }

        // Extract direct download link
        if let Some(direct_u) = extract_filemirage_direct_url(&body) {
            target_url = direct_u;
        }

        // If target_url points to /file/direct/, make a range probe to follow 302 to the CDN store
        if target_url.path().starts_with("/file/direct/") {
            let probe_req = ctx
                .client
                .get(target_url.as_str())
                .headers(headers.clone())
                .header(RANGE, "bytes=0-0");

            if let Ok(res) = probe_req.send().await {
                // Following 302 gives the real storage URL (e.g. store1.filemirage.com/f/...)
                let final_u = res.url().clone();
                target_url = final_u;

                // Extract canonical filename from Content-Disposition if present
                if let Some(cd) = res.headers().get(reqwest::header::CONTENT_DISPOSITION).and_then(|v| v.to_str().ok()) {
                    if let Some(cd_name) = extract_filename_from_content_disposition(cd) {
                        filename = Some(sanitize_filename(&cd_name));
                    }
                }

                // Extract exact file size from Content-Range (bytes 0-0/123456789)
                if let Some(cr) = res.headers().get(reqwest::header::CONTENT_RANGE).and_then(|v| v.to_str().ok()) {
                    if let Some(slash) = cr.rfind('/') {
                        let total_part = cr[slash + 1..].trim();
                        if let Ok(size_val) = total_part.parse::<u64>() {
                            total_size = Some(size_val);
                        }
                    }
                }
            }
        }

        Ok(Resolution::Ready(DirectLink {
            url: target_url,
            headers,
            filename,
            size: total_size,
            max_connections: 8,
            expires_at: None,
            ip_bound: false,
            resolver_id: "filemirage",
        }))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_clean_filemirage_title() {
        assert_eq!(
            clean_filemirage_title("fadeno565U.ER-GameDrive.Org.rar | File | FileMirage"),
            Some("fadeno565U.ER-GameDrive.Org.rar".to_string())
        );
        assert_eq!(
            clean_filemirage_title("Portal 2.rar | File - FileMirage"),
            Some("Portal 2.rar".to_string())
        );
        assert_eq!(
            clean_filemirage_title("Download: game_setup.exe - FileMirage"),
            Some("game_setup.exe".to_string())
        );
        assert_eq!(clean_filemirage_title("FileMirage | Home"), None);
    }

    #[test]
    fn test_extract_filemirage_direct_url() {
        let html_script = r#"
            <script>
            document.addEventListener("DOMContentLoaded", () => {
                document.querySelector(".btn-dl").onclick = e => {
                    e.preventDefault(), window.location.href = "https://filemirage.com/file/direct/22cad832-31de-4f61-9c78-a49df7760b45"
                }
            })
            </script>
        "#;
        assert_eq!(
            extract_filemirage_direct_url(html_script).map(|u| u.to_string()),
            Some("https://filemirage.com/file/direct/22cad832-31de-4f61-9c78-a49df7760b45".to_string())
        );

        let html_href = r#"<a href="/file/direct/abc-123-xyz" class="btn-dl">Download</a>"#;
        assert_eq!(
            extract_filemirage_direct_url(html_href).map(|u| u.to_string()),
            Some("https://filemirage.com/file/direct/abc-123-xyz".to_string())
        );
    }
}
