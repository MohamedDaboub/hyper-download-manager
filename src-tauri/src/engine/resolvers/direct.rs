use async_trait::async_trait;
use reqwest::header::HeaderMap;
use url::Url;

use super::traits::{DirectLink, Resolution, ResolveCtx, ResolveError, Resolver};

pub struct DirectResolver;

#[async_trait]
impl Resolver for DirectResolver {
    fn id(&self) -> &'static str {
        "direct"
    }

    fn matches(&self, _url: &Url) -> bool {
        // Fallback resolver for all standard HTTP/HTTPS/FTP direct links
        true
    }

    async fn resolve(&self, _ctx: &ResolveCtx, url: &Url) -> Result<Resolution, ResolveError> {
        Ok(Resolution::Ready(DirectLink {
            url: url.clone(),
            headers: HeaderMap::new(),
            filename: None,
            size: None,
            max_connections: 64,
            expires_at: None,
            ip_bound: false,
            resolver_id: "direct",
        }))
    }
}
