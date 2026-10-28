use async_trait::async_trait;
use reqwest::header::{HeaderMap, HeaderValue, REFERER};
use url::Url;

use super::traits::{DirectLink, Resolution, ResolveCtx, ResolveError, Resolver};

pub struct FileMirageResolver;

#[async_trait]
impl Resolver for FileMirageResolver {
    fn id(&self) -> &'static str {
        "filemirage"
    }

    fn matches(&self, url: &Url) -> bool {
        url.as_str().contains("filemirage.com")
    }

    async fn resolve(&self, ctx: &ResolveCtx, url: &Url) -> Result<Resolution, ResolveError> {
        let raw_url = url.as_str();

        let mut headers = HeaderMap::new();
        if let Ok(hv) = HeaderValue::from_str("https://filemirage.com/") {
            headers.insert(REFERER, hv);
        }

        if raw_url.contains("dl.filemirage.com") {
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

        // Fetch page HTML to extract dl.filemirage.com or download button link
        let mut target_url = url.clone();
        let mut filename = None;

        if let Ok(res) = ctx.client.get(raw_url).headers(headers.clone()).send().await {
            if let Ok(body) = res.text().await {
                // Extract filename from <title> if possible
                if let Some(pos) = body.find("<title>") {
                    let rem = &body[pos + 7..];
                    if let Some(end) = rem.find("</title>") {
                        let title = rem[..end].trim();
                        let cleaned = title.replace(" - FileMirage", "").replace("FileMirage", "");
                        let trimmed = cleaned.trim();
                        if !trimmed.is_empty() {
                            filename = Some(trimmed.to_string());
                        }
                    }
                }

                // Look for direct download link: dl.filemirage.com
                if let Some(pos) = body.find("href=\"https://dl.filemirage.com") {
                    let rem = &body[pos + 6..];
                    if let Some(end) = rem.find('"') {
                        if let Ok(u) = Url::parse(&rem[..end]) {
                            target_url = u;
                        }
                    }
                } else if let Some(pos) = body.find("href=\"http://dl.filemirage.com") {
                    let rem = &body[pos + 6..];
                    if let Some(end) = rem.find('"') {
                        if let Ok(u) = Url::parse(&rem[..end]) {
                            target_url = u;
                        }
                    }
                }
            }
        }

        Ok(Resolution::Ready(DirectLink {
            url: target_url,
            headers,
            filename,
            size: None,
            max_connections: 8,
            expires_at: None,
            ip_bound: false,
            resolver_id: "filemirage",
        }))
    }
}
