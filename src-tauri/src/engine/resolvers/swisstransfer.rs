use async_trait::async_trait;
use reqwest::header::{HeaderMap, HeaderValue, REFERER};
use url::Url;

use super::traits::{DirectLink, Resolution, ResolveCtx, ResolveError, Resolver};

pub struct SwissTransferResolver;

pub fn extract_swisstransfer_id(url_str: &str) -> Option<String> {
    if !url_str.contains("swisstransfer.com") {
        return None;
    }
    if let Ok(parsed) = Url::parse(url_str) {
        let path = parsed.path();
        if let Some(pos) = path.find("/d/") {
            let after = &path[pos + 3..];
            let id: String = after.chars().take_while(|c| *c != '/' && *c != '?').collect();
            if !id.is_empty() {
                return Some(id);
            }
        }
    }
    None
}

#[async_trait]
impl Resolver for SwissTransferResolver {
    fn id(&self) -> &'static str {
        "swisstransfer"
    }

    fn matches(&self, url: &Url) -> bool {
        url.as_str().contains("swisstransfer.com")
    }

    async fn resolve(&self, ctx: &ResolveCtx, url: &Url) -> Result<Resolution, ResolveError> {
        let raw_url = url.as_str();
        let link_id = match extract_swisstransfer_id(raw_url) {
            Some(id) => id,
            None => {
                return Ok(Resolution::Ready(DirectLink {
                    url: url.clone(),
                    headers: HeaderMap::new(),
                    filename: None,
                    size: None,
                    max_connections: 16,
                    expires_at: None,
                    ip_bound: false,
                    resolver_id: "swisstransfer",
                }))
            }
        };

        let direct_download_url = format!("https://www.swisstransfer.com/api/links/{}/download", link_id);
        let parsed_direct = Url::parse(&direct_download_url)
            .map_err(|e| ResolveError::Other(format!("URL SwissTransfer invalide: {}", e)))?;

        let mut headers = HeaderMap::new();
        let referer_val = format!("https://www.swisstransfer.com/d/{}", link_id);
        if let Ok(hv) = HeaderValue::from_str(&referer_val) {
            headers.insert(REFERER, hv);
        }

        // Try to fetch metadata from Infomaniak API
        let mut filename = None;
        let mut total_size = None;
        let api_url = format!("https://www.swisstransfer.com/api/links/{}", link_id);
        if let Ok(res) = ctx.client
            .get(&api_url)
            .header(REFERER, "https://www.swisstransfer.com/")
            .send()
            .await
        {
            if res.status().is_success() {
                if let Ok(json) = res.json::<serde_json::Value>().await {
                    if let Some(first_file) = json.pointer("/data/files/0") {
                        if let Some(name) = first_file.get("name").and_then(|v| v.as_str()) {
                            filename = Some(name.to_string());
                        }
                        if let Some(size) = first_file.get("size").and_then(|v| v.as_u64()) {
                            total_size = Some(size);
                        }
                    }
                }
            }
        }

        Ok(Resolution::Ready(DirectLink {
            url: parsed_direct,
            headers,
            filename,
            size: total_size,
            max_connections: 16,
            expires_at: None,
            ip_bound: false,
            resolver_id: "swisstransfer",
        }))
    }
}
