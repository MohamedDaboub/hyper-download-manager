use async_trait::async_trait;
use reqwest::header::HeaderMap;
use url::Url;

use super::traits::{DirectLink, Resolution, ResolveCtx, ResolveError, Resolver};

pub struct NextcloudResolver;

#[async_trait]
impl Resolver for NextcloudResolver {
    fn id(&self) -> &'static str {
        "nextcloud"
    }

    fn matches(&self, url: &Url) -> bool {
        let path = url.path();
        path.starts_with("/s/") || path.contains("/nextcloud/s/") || path.contains("/owncloud/s/")
    }

    async fn resolve(&self, _ctx: &ResolveCtx, url: &Url) -> Result<Resolution, ResolveError> {
        let mut clean_url = url.clone();
        let path = clean_url.path();

        if !path.ends_with("/download") {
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
            resolver_id: "nextcloud",
        }))
    }
}
