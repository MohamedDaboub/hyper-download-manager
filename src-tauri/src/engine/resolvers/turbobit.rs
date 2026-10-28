use async_trait::async_trait;
use reqwest::header::{HeaderMap, HeaderValue, REFERER};
use serde::Deserialize;
use url::Url;

use super::traits::{DirectLink, Resolution, ResolveCtx, ResolveError, Resolver, UserAction};
use crate::engine::analyzer::sanitize_filename;

pub struct TurbobitResolver;

#[derive(Deserialize)]
struct TurbobitResponse {
    status: Option<u32>,
    link: Option<String>,
    name: Option<String>,
    size: Option<u64>,
}

#[async_trait]
impl Resolver for TurbobitResolver {
    fn id(&self) -> &'static str {
        "turbobit"
    }

    fn matches(&self, url: &Url) -> bool {
        url.host_str()
            .map(|h| h.contains("turbobit.net") || h == "turb.to" || h.contains("turbobit.cc"))
            .unwrap_or(false)
    }

    async fn resolve(&self, ctx: &ResolveCtx, url: &Url) -> Result<Resolution, ResolveError> {
        let raw_url = url.as_str();

        // 1. Premium Mode: Turbobit API v2
        let api_key = ctx
            .hoster_credentials
            .as_ref()
            .and_then(|c| c.turbobit_api_key.as_deref())
            .filter(|k| !k.trim().is_empty());

        if let Some(key) = api_key {
            let api_endpoint = format!(
                "https://turbobit.net/api/v2/download/link?key={}&url={}",
                url::form_urlencoded::byte_serialize(key.trim().as_bytes()).collect::<String>(),
                url::form_urlencoded::byte_serialize(raw_url.as_bytes()).collect::<String>()
            );

            if let Ok(res) = ctx.client.get(&api_endpoint).send().await {
                if let Ok(json_data) = res.json::<TurbobitResponse>().await {
                    if json_data.status == Some(200) || json_data.link.is_some() {
                        if let Some(direct_str) = json_data.link {
                            if let Ok(direct_url) = Url::parse(&direct_str) {
                                let mut headers = HeaderMap::new();
                                if let Ok(hv) = HeaderValue::from_str("https://turbobit.net/") {
                                    headers.insert(REFERER, hv);
                                }

                                return Ok(Resolution::Ready(DirectLink {
                                    url: direct_url,
                                    headers,
                                    filename: json_data.name.map(|f| sanitize_filename(&f)),
                                    size: json_data.size,
                                    max_connections: 8,
                                    expires_at: None,
                                    ip_bound: true,
                                    resolver_id: "turbobit",
                                }));
                            }
                        }
                    }
                }
            }
        }

        // 2. Free Mode: Turbobit requires Captcha in assisted mode
        Ok(Resolution::NeedsUser(UserAction::Captcha {
            page: url.clone(),
        }))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_turbobit_matches() {
        let resolver = TurbobitResolver;
        assert!(resolver.matches(&Url::parse("https://turbobit.net/xyz123.html").unwrap()));
        assert!(resolver.matches(&Url::parse("https://turb.to/abc456").unwrap()));
        assert!(!resolver.matches(&Url::parse("https://example.com").unwrap()));
    }
}
