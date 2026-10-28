use async_trait::async_trait;
use reqwest::header::HeaderMap;
use url::Url;

use super::traits::{DirectLink, Resolution, ResolveCtx, ResolveError, Resolver};

pub struct SourceForgeResolver;

#[async_trait]
impl Resolver for SourceForgeResolver {
    fn id(&self) -> &'static str {
        "sourceforge"
    }

    fn matches(&self, url: &Url) -> bool {
        let host = url.host_str().unwrap_or("").to_lowercase();
        host.contains("sourceforge.net")
    }

    async fn resolve(&self, _ctx: &ResolveCtx, url: &Url) -> Result<Resolution, ResolveError> {
        let mut clean_url = url.clone();
        let path = clean_url.path();

        if path.contains("/files/") && !path.ends_with("/download") {
            let new_path = format!("{}/download", path.trim_end_matches('/'));
            clean_url.set_path(&new_path);
        }

        Ok(Resolution::Ready(DirectLink {
            url: clean_url,
            headers: HeaderMap::new(),
            filename: None,
            size: None,
            max_connections: 16,
            expires_at: None,
            ip_bound: false,
            resolver_id: "sourceforge",
        }))
    }
}
