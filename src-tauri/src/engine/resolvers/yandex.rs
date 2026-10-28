use async_trait::async_trait;
use reqwest::header::HeaderMap;
use url::Url;

use super::traits::{DirectLink, Resolution, ResolveCtx, ResolveError, Resolver};

pub struct YandexDiskResolver;

#[async_trait]
impl Resolver for YandexDiskResolver {
    fn id(&self) -> &'static str {
        "yandex"
    }

    fn matches(&self, url: &Url) -> bool {
        let host = url.host_str().unwrap_or("").to_lowercase();
        host.contains("disk.yandex") || host.contains("yadi.sk")
    }

    async fn resolve(&self, ctx: &ResolveCtx, url: &Url) -> Result<Resolution, ResolveError> {
        let clean_url = url.as_str();
        let encoded_key: String = url::form_urlencoded::byte_serialize(clean_url.as_bytes()).collect();
        let api_endpoint = format!(
            "https://cloud-api.yandex.net/v1/disk/public/resources/download?public_key={}",
            encoded_key
        );

        if let Ok(res) = ctx.client.get(&api_endpoint).send().await {
            if res.status().is_success() {
                if let Ok(json) = res.json::<serde_json::Value>().await {
                    if let Some(href) = json.get("href").and_then(|h| h.as_str()) {
                        if let Ok(direct_url) = Url::parse(href) {
                            return Ok(Resolution::Ready(DirectLink {
                                url: direct_url,
                                headers: HeaderMap::new(),
                                filename: None,
                                size: None,
                                max_connections: 16,
                                expires_at: None,
                                ip_bound: false,
                                resolver_id: "yandex",
                            }));
                        }
                    }
                }
            } else if res.status().as_u16() == 404 {
                return Err(ResolveError::FileRemoved);
            }
        }

        // Fallback to original URL
        Ok(Resolution::Ready(DirectLink {
            url: url.clone(),
            headers: HeaderMap::new(),
            filename: None,
            size: None,
            max_connections: 16,
            expires_at: None,
            ip_bound: false,
            resolver_id: "yandex",
        }))
    }
}
