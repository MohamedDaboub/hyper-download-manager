use async_trait::async_trait;
use reqwest::header::HeaderMap;
use url::Url;

use super::traits::{DirectLink, Resolution, ResolveCtx, ResolveError, Resolver};

pub struct GDriveResolver;

pub fn extract_drive_id(url_str: &str) -> Option<String> {
    if !url_str.contains("drive.google.com")
        && !url_str.contains("docs.google.com")
        && !url_str.contains("drive.usercontent.google.com")
    {
        return None;
    }

    if let Ok(parsed) = Url::parse(url_str) {
        let path = parsed.path();
        if let Some(pos) = path.find("/d/") {
            let after = &path[pos + 3..];
            let id: String = after.chars().take_while(|c| *c != '/' && *c != '?').collect();
            if !id.is_empty() {
                return Some(id);
            }
        }
        if let Some((_, val)) = parsed.query_pairs().find(|(k, _)| k == "id") {
            if !val.is_empty() {
                return Some(val.into_owned());
            }
        }
    }
    None
}

#[async_trait]
impl Resolver for GDriveResolver {
    fn id(&self) -> &'static str {
        "gdrive"
    }

    fn matches(&self, url: &Url) -> bool {
        let s = url.as_str();
        s.contains("drive.google.com")
            || s.contains("docs.google.com")
            || s.contains("drive.usercontent.google.com")
    }

    async fn resolve(&self, _ctx: &ResolveCtx, url: &Url) -> Result<Resolution, ResolveError> {
        let url_str = url.as_str();
        if let Some(id) = extract_drive_id(url_str) {
            let direct = format!(
                "https://drive.usercontent.google.com/download?id={}&export=download&confirm=t",
                id
            );
            let parsed_url = Url::parse(&direct)
                .map_err(|e| ResolveError::Other(format!("URL GDrive invalide: {}", e)))?;

            Ok(Resolution::Ready(DirectLink {
                url: parsed_url,
                headers: HeaderMap::new(),
                filename: None,
                size: None,
                max_connections: 16,
                expires_at: None,
                ip_bound: false,
                resolver_id: "gdrive",
            }))
        } else {
            // Already direct or non-matching path
            Ok(Resolution::Ready(DirectLink {
                url: url.clone(),
                headers: HeaderMap::new(),
                filename: None,
                size: None,
                max_connections: 16,
                expires_at: None,
                ip_bound: false,
                resolver_id: "gdrive",
            }))
        }
    }
}
