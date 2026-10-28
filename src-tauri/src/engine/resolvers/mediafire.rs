use async_trait::async_trait;
use reqwest::header::{HeaderMap, HeaderValue, REFERER, USER_AGENT};
use url::Url;

use super::traits::{DirectLink, Resolution, ResolveCtx, ResolveError, Resolver};

pub struct MediaFireResolver;

#[async_trait]
impl Resolver for MediaFireResolver {
    fn id(&self) -> &'static str {
        "mediafire"
    }

    fn matches(&self, url: &Url) -> bool {
        let host = url.host_str().unwrap_or("").to_lowercase();
        host.contains("mediafire.com")
    }

    async fn resolve(&self, ctx: &ResolveCtx, url: &Url) -> Result<Resolution, ResolveError> {
        let raw_url = url.as_str();

        // If it's already a direct download CDN link, return as-is
        if raw_url.contains("download") && raw_url.contains(".mediafire.com/") {
            return Ok(Resolution::Ready(DirectLink {
                url: url.clone(),
                headers: HeaderMap::new(),
                filename: None,
                size: None,
                max_connections: 16,
                expires_at: None,
                ip_bound: false,
                resolver_id: "mediafire",
            }));
        }

        let mut headers = HeaderMap::new();
        if let Ok(ua) = HeaderValue::from_str("Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36") {
            headers.insert(USER_AGENT, ua);
        }
        if let Ok(hv) = HeaderValue::from_str("https://www.mediafire.com/") {
            headers.insert(REFERER, hv);
        }

        let mut direct_url = url.clone();
        let mut filename = None;

        if let Ok(res) = ctx.client.get(raw_url).headers(headers.clone()).send().await {
            if let Ok(body) = res.text().await {
                // Check if file removed
                if body.contains("File Removed") || body.contains("The key you provided for file download was invalid") {
                    return Err(ResolveError::FileRemoved);
                }

                // 1. Extract direct download link: href="https://download...mediafire.com/..."
                if let Some(pos) = body.find("href=\"https://download") {
                    let rem = &body[pos + 6..];
                    if let Some(end) = rem.find('"') {
                        if let Ok(u) = Url::parse(&rem[..end]) {
                            direct_url = u;
                        }
                    }
                } else if let Some(pos) = body.find("aria-label=\"Download file\"") {
                    // Try to search backwards for href
                    let prefix = &body[..pos];
                    if let Some(href_pos) = prefix.rfind("href=\"") {
                        let rem = &prefix[href_pos + 6..];
                        if let Some(end) = rem.find('"') {
                            if let Ok(u) = Url::parse(&rem[..end]) {
                                direct_url = u;
                            }
                        }
                    }
                }

                // Extract filename
                if let Some(pos) = body.find("<div class=\"filename\">") {
                    let rem = &body[pos + 22..];
                    if let Some(end) = rem.find("</div>") {
                        let name = rem[..end].trim();
                        if !name.is_empty() {
                            filename = Some(name.to_string());
                        }
                    }
                }
            }
        }

        Ok(Resolution::Ready(DirectLink {
            url: direct_url,
            headers,
            filename,
            size: None,
            max_connections: 16,
            expires_at: None,
            ip_bound: false,
            resolver_id: "mediafire",
        }))
    }
}
