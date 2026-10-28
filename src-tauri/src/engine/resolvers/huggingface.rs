use async_trait::async_trait;
use reqwest::header::HeaderMap;
use url::Url;

use super::traits::{DirectLink, Resolution, ResolveCtx, ResolveError, Resolver};

pub struct HuggingFaceResolver;

#[async_trait]
impl Resolver for HuggingFaceResolver {
    fn id(&self) -> &'static str {
        "huggingface"
    }

    fn matches(&self, url: &Url) -> bool {
        let host = url.host_str().unwrap_or("").to_lowercase();
        host.contains("huggingface.co")
    }

    async fn resolve(&self, _ctx: &ResolveCtx, url: &Url) -> Result<Resolution, ResolveError> {
        let mut clean_url = url.clone();
        let path = clean_url.path();

        if path.contains("/blob/") {
            let direct_path = path.replace("/blob/", "/resolve/");
            clean_url.set_path(&direct_path);
        }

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
            max_connections: 32,
            expires_at: None,
            ip_bound: false,
            resolver_id: "huggingface",
        }))
    }
}
