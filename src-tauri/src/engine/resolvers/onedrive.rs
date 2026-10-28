use async_trait::async_trait;
use base64::Engine;
use reqwest::header::HeaderMap;
use url::Url;

use super::traits::{DirectLink, Resolution, ResolveCtx, ResolveError, Resolver};

pub struct OneDriveResolver;

#[async_trait]
impl Resolver for OneDriveResolver {
    fn id(&self) -> &'static str {
        "onedrive"
    }

    fn matches(&self, url: &Url) -> bool {
        let host = url.host_str().unwrap_or("").to_lowercase();
        host.contains("1drv.ms") || host.contains("onedrive.live.com") || host.contains("sharepoint.com")
    }

    async fn resolve(&self, _ctx: &ResolveCtx, url: &Url) -> Result<Resolution, ResolveError> {
        let host = url.host_str().unwrap_or("").to_lowercase();

        // 1. Short links: 1drv.ms/u/... or 1drv.ms/...
        if host.contains("1drv.ms") {
            let clean_str = url.as_str().trim_end_matches('/');
            let encoded = base64::engine::general_purpose::URL_SAFE_NO_PAD.encode(clean_str);
            let direct = format!("https://api.onedrive.com/v1.0/shares/u!{}/root/content", encoded);

            if let Ok(direct_url) = Url::parse(&direct) {
                return Ok(Resolution::Ready(DirectLink {
                    url: direct_url,
                    headers: HeaderMap::new(),
                    filename: None,
                    size: None,
                    max_connections: 16,
                    expires_at: None,
                    ip_bound: false,
                    resolver_id: "onedrive",
                }));
            }
        }

        // 2. Direct onedrive.live.com or sharepoint: ensure download=1 is present
        let mut clean_url = url.clone();
        let mut pairs: Vec<(String, String)> = clean_url
            .query_pairs()
            .filter(|(k, _)| k != "download")
            .map(|(k, v)| (k.into_owned(), v.into_owned()))
            .collect();

        pairs.push(("download".to_string(), "1".to_string()));
        clean_url.query_pairs_mut().clear().extend_pairs(pairs);

        Ok(Resolution::Ready(DirectLink {
            url: clean_url,
            headers: HeaderMap::new(),
            filename: None,
            size: None,
            max_connections: 16,
            expires_at: None,
            ip_bound: false,
            resolver_id: "onedrive",
        }))
    }
}
