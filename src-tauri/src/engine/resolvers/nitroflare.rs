use async_trait::async_trait;
use reqwest::header::{HeaderMap, HeaderValue, REFERER};
use serde::Deserialize;
use url::Url;

use super::traits::{DirectLink, Resolution, ResolveCtx, ResolveError, Resolver, UserAction};
use crate::engine::analyzer::sanitize_filename;

pub struct NitroflareResolver;

#[allow(dead_code)]
#[derive(Deserialize)]
struct NitroflareResponse {
    type_: Option<String>,
    result: Option<NitroflareResult>,
    msg: Option<String>,
}

#[derive(Deserialize)]
struct NitroflareResult {
    url: Option<String>,
    name: Option<String>,
    size: Option<u64>,
}

#[async_trait]
impl Resolver for NitroflareResolver {
    fn id(&self) -> &'static str {
        "nitroflare"
    }

    fn matches(&self, url: &Url) -> bool {
        url.host_str()
            .map(|h| h.contains("nitroflare.com") || h.contains("nitro.download"))
            .unwrap_or(false)
    }

    async fn resolve(&self, ctx: &ResolveCtx, url: &Url) -> Result<Resolution, ResolveError> {
        let raw_url = url.as_str();

        // 1. Premium Mode: Nitroflare API v2
        let creds = ctx.hoster_credentials.as_ref();
        let user = creds.and_then(|c| c.nitroflare_user.as_deref()).filter(|s| !s.trim().is_empty());
        let key = creds.and_then(|c| c.nitroflare_key.as_deref()).filter(|s| !s.trim().is_empty());

        if let (Some(u), Some(k)) = (user, key) {
            let api_endpoint = format!(
                "https://nitroflare.com/api/v2/getDownloadLink?user={}&premiumKey={}&file={}",
                url::form_urlencoded::byte_serialize(u.trim().as_bytes()).collect::<String>(),
                url::form_urlencoded::byte_serialize(k.trim().as_bytes()).collect::<String>(),
                url::form_urlencoded::byte_serialize(raw_url.as_bytes()).collect::<String>()
            );

            if let Ok(res) = ctx.client.get(&api_endpoint).send().await {
                if let Ok(json_data) = res.json::<NitroflareResponse>().await {
                    if let Some(res_obj) = json_data.result {
                        if let Some(direct_str) = res_obj.url {
                            if let Ok(direct_url) = Url::parse(&direct_str) {
                                let mut headers = HeaderMap::new();
                                if let Ok(hv) = HeaderValue::from_str("https://nitroflare.com/") {
                                    headers.insert(REFERER, hv);
                                }

                                return Ok(Resolution::Ready(DirectLink {
                                    url: direct_url,
                                    headers,
                                    filename: res_obj.name.map(|f| sanitize_filename(&f)),
                                    size: res_obj.size,
                                    max_connections: 8,
                                    expires_at: None,
                                    ip_bound: false,
                                    resolver_id: "nitroflare",
                                }));
                            }
                        }
                    } else if let Some(msg) = json_data.msg {
                        return Err(ResolveError::Other(format!("Erreur Nitroflare : {}", msg)));
                    }
                }
            }
        }

        // 2. Free Mode: Nitroflare requires 120s cooldown countdown
        Ok(Resolution::NeedsUser(UserAction::Wait {
            seconds: 120,
            page: Some(url.clone()),
        }))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_nitroflare_matches() {
        let resolver = NitroflareResolver;
        assert!(resolver.matches(&Url::parse("https://nitroflare.com/view/12345/archive.part1.rar").unwrap()));
        assert!(resolver.matches(&Url::parse("https://nitro.download/view/abc987").unwrap()));
        assert!(!resolver.matches(&Url::parse("https://example.com").unwrap()));
    }
}
