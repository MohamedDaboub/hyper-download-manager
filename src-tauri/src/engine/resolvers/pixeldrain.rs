use async_trait::async_trait;
use reqwest::header::HeaderMap;
use url::Url;

use super::traits::{DirectLink, Resolution, ResolveCtx, ResolveError, Resolver};

pub struct PixeldrainResolver;

#[async_trait]
impl Resolver for PixeldrainResolver {
    fn id(&self) -> &'static str {
        "pixeldrain"
    }

    fn matches(&self, url: &Url) -> bool {
        let host = url.host_str().unwrap_or("").to_lowercase();
        host.contains("pixeldrain.com")
    }

    async fn resolve(&self, _ctx: &ResolveCtx, url: &Url) -> Result<Resolution, ResolveError> {
        let path = url.path();

        // Extract ID from /u/<id>
        let file_id = if let Some(pos) = path.find("/u/") {
            let rem = &path[pos + 3..];
            let id: String = rem.chars().take_while(|c| *c != '/' && *c != '?').collect();
            if id.is_empty() {
                None
            } else {
                Some(id)
            }
        } else if let Some(pos) = path.find("/api/file/") {
            let rem = &path[pos + 10..];
            let id: String = rem.chars().take_while(|c| *c != '/' && *c != '?').collect();
            if id.is_empty() {
                None
            } else {
                Some(id)
            }
        } else {
            None
        };

        if let Some(id) = file_id {
            let direct = format!("https://pixeldrain.com/api/file/{}?download", id);
            let parsed_direct = Url::parse(&direct)
                .map_err(|e| ResolveError::Other(format!("URL Pixeldrain invalide : {}", e)))?;

            Ok(Resolution::Ready(DirectLink {
                url: parsed_direct,
                headers: HeaderMap::new(),
                filename: None,
                size: None,
                max_connections: 16,
                expires_at: None,
                ip_bound: false,
                resolver_id: "pixeldrain",
            }))
        } else {
            Ok(Resolution::Ready(DirectLink {
                url: url.clone(),
                headers: HeaderMap::new(),
                filename: None,
                size: None,
                max_connections: 16,
                expires_at: None,
                ip_bound: false,
                resolver_id: "pixeldrain",
            }))
        }
    }
}
