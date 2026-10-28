use async_trait::async_trait;
use reqwest::header::HeaderMap;
use url::Url;

use super::traits::{DirectLink, Resolution, ResolveCtx, ResolveError, Resolver};

pub struct DropboxResolver;

#[async_trait]
impl Resolver for DropboxResolver {
    fn id(&self) -> &'static str {
        "dropbox"
    }

    fn matches(&self, url: &Url) -> bool {
        let host = url.host_str().unwrap_or("").to_lowercase();
        host.contains("dropbox.com")
    }

    async fn resolve(&self, _ctx: &ResolveCtx, url: &Url) -> Result<Resolution, ResolveError> {
        let mut clean_url = url.clone();

        // Filter out existing dl parameter and enforce dl=1 (direct binary download)
        let mut pairs: Vec<(String, String)> = clean_url
            .query_pairs()
            .filter(|(k, _)| k != "dl")
            .map(|(k, v)| (k.into_owned(), v.into_owned()))
            .collect();

        pairs.push(("dl".to_string(), "1".to_string()));

        clean_url.query_pairs_mut().clear().extend_pairs(pairs);

        let filename = clean_url
            .path_segments()
            .and_then(|mut segments| segments.next_back())
            .filter(|s| !s.is_empty())
            .map(|s| s.to_string());

        Ok(Resolution::Ready(DirectLink {
            url: clean_url,
            headers: HeaderMap::new(),
            filename,
            size: None,
            max_connections: 16,
            expires_at: None,
            ip_bound: false,
            resolver_id: "dropbox",
        }))
    }
}
