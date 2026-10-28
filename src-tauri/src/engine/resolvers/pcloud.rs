use async_trait::async_trait;
use reqwest::header::HeaderMap;
use url::Url;

use super::traits::{DirectLink, Resolution, ResolveCtx, ResolveError, Resolver};

pub struct PCloudResolver;

#[async_trait]
impl Resolver for PCloudResolver {
    fn id(&self) -> &'static str {
        "pcloud"
    }

    fn matches(&self, url: &Url) -> bool {
        let host = url.host_str().unwrap_or("").to_lowercase();
        host.contains("pcloud.link") || host.contains("pcloud.com")
    }

    async fn resolve(&self, ctx: &ResolveCtx, url: &Url) -> Result<Resolution, ResolveError> {
        let code = url
            .query_pairs()
            .find(|(k, _)| k == "code")
            .map(|(_, v)| v.into_owned());

        if let Some(c) = code {
            let api_url = format!("https://api.pcloud.com/getpublinkdownload?code={}", c);

            if let Ok(res) = ctx.client.get(&api_url).send().await {
                if res.status().is_success() {
                    if let Ok(json) = res.json::<serde_json::Value>().await {
                        if let (Some(hosts), Some(path)) = (
                            json.get("hosts").and_then(|h| h.as_array()),
                            json.get("path").and_then(|p| p.as_str()),
                        ) {
                            if let Some(first_host) = hosts.first().and_then(|h| h.as_str()) {
                                let direct = format!("https://{}{}", first_host, path);
                                if let Ok(direct_url) = Url::parse(&direct) {
                                    return Ok(Resolution::Ready(DirectLink {
                                        url: direct_url,
                                        headers: HeaderMap::new(),
                                        filename: None,
                                        size: None,
                                        max_connections: 16,
                                        expires_at: None,
                                        ip_bound: false,
                                        resolver_id: "pcloud",
                                    }));
                                }
                            }
                        }
                    }
                }
            }
        }

        // Fallback
        Ok(Resolution::Ready(DirectLink {
            url: url.clone(),
            headers: HeaderMap::new(),
            filename: None,
            size: None,
            max_connections: 16,
            expires_at: None,
            ip_bound: false,
            resolver_id: "pcloud",
        }))
    }
}
