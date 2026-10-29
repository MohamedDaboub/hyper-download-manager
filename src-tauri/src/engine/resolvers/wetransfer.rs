use async_trait::async_trait;
use reqwest::header::{HeaderMap, HeaderValue, CONTENT_TYPE, USER_AGENT};
use serde::{Deserialize, Serialize};
use url::Url;

use super::traits::{DirectLink, Resolution, ResolveCtx, ResolveError, Resolver};
use crate::engine::analyzer::sanitize_filename;

pub struct WeTransferResolver;

#[derive(Serialize)]
struct WeTransferDownloadRequest<'a> {
    security_hash: &'a str,
}

#[derive(Deserialize)]
struct WeTransferDownloadResponse {
    direct_link: Option<String>,
    state: Option<String>,
    name: Option<String>,
    size: Option<u64>,
}

pub fn extract_wetransfer_ids(url: &Url) -> Option<(String, String)> {
    let path = url.path();
    let segments: Vec<&str> = path.split('/').filter(|s| !s.is_empty()).collect();
    if segments.len() >= 3 && segments[0] == "downloads" {
        return Some((segments[1].to_string(), segments[2].to_string()));
    }
    None
}

#[async_trait]
impl Resolver for WeTransferResolver {
    fn id(&self) -> &'static str {
        "wetransfer"
    }

    fn matches(&self, url: &Url) -> bool {
        url.host_str()
            .map(|h| h.ends_with("wetransfer.com") || h == "we.tl")
            .unwrap_or(false)
    }

    async fn resolve(&self, ctx: &ResolveCtx, url: &Url) -> Result<Resolution, ResolveError> {
        let mut target_url = url.clone();

        // 1. Follow shortlink redirect for we.tl or short URLs
        if target_url.host_str().map(|h| h == "we.tl").unwrap_or(false)
            || !target_url.path().starts_with("/downloads/")
        {
            let head_res = ctx
                .client
                .get(target_url.as_str())
                .send()
                .await?;
            target_url = head_res.url().clone();
        }

        // 2. Extract transfer_id and security_hash
        let (transfer_id, security_hash) = extract_wetransfer_ids(&target_url)
            .ok_or_else(|| {
                ResolveError::Other(format!(
                    "Lien WeTransfer invalide (attendu: wetransfer.com/downloads/{{id}}/{{hash}}, reçu: {})",
                    target_url.path()
                ))
            })?;

        // 3. Call WeTransfer API v4 to acquire ephemeral S3 download URL
        let api_endpoint = format!("https://wetransfer.com/api/v4/transfers/{}/download", transfer_id);
        let req_body = WeTransferDownloadRequest {
            security_hash: &security_hash,
        };

        let mut headers = HeaderMap::new();
        headers.insert(CONTENT_TYPE, HeaderValue::from_static("application/json"));
        headers.insert(
            USER_AGENT,
            HeaderValue::from_static(
                "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/120.0.0.0 Safari/537.36",
            ),
        );

        let res = ctx
            .client
            .post(&api_endpoint)
            .headers(headers)
            .json(&req_body)
            .send()
            .await?;

        if !res.status().is_success() {
            if res.status().as_u16() == 404 || res.status().as_u16() == 410 {
                return Err(ResolveError::FileRemoved);
            }
            return Err(ResolveError::Other(format!(
                "Erreur API WeTransfer (HTTP {})",
                res.status()
            )));
        }

        let dl_resp: WeTransferDownloadResponse = res.json().await.map_err(|e| {
            ResolveError::Other(format!("Réponse JSON WeTransfer invalide: {}", e))
        })?;

        if let Some(state) = dl_resp.state.as_deref() {
            if state == "expired" || state == "deleted" {
                return Err(ResolveError::FileRemoved);
            }
        }

        let direct_str = dl_resp
            .direct_link
            .ok_or_else(|| ResolveError::Other("Lien direct absent de la réponse WeTransfer".to_string()))?;

        let parsed_direct = Url::parse(&direct_str)
            .map_err(|e| ResolveError::Other(format!("URL de téléchargement direct WeTransfer invalide: {}", e)))?;

        let filename = dl_resp.name.map(|n| sanitize_filename(&n));

        Ok(Resolution::Ready(DirectLink {
            url: parsed_direct,
            headers: HeaderMap::new(),
            filename,
            size: dl_resp.size,
            max_connections: 16,
            expires_at: None,
            ip_bound: false,
            resolver_id: "wetransfer",
        }))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_extract_wetransfer_ids() {
        let u1 = Url::parse("https://wetransfer.com/downloads/ab12cd34ef56/78gh90ij12").unwrap();
        assert_eq!(
            extract_wetransfer_ids(&u1),
            Some(("ab12cd34ef56".to_string(), "78gh90ij12".to_string()))
        );

        let u2 = Url::parse("https://wetransfer.com/downloads/123/456/789").unwrap();
        assert_eq!(
            extract_wetransfer_ids(&u2),
            Some(("123".to_string(), "456".to_string()))
        );

        let u3 = Url::parse("https://wetransfer.com/about").unwrap();
        assert_eq!(extract_wetransfer_ids(&u3), None);
    }

    #[test]
    fn test_wetransfer_matches() {
        let resolver = WeTransferResolver;
        assert!(resolver.matches(&Url::parse("https://wetransfer.com/downloads/123/456").unwrap()));
        assert!(resolver.matches(&Url::parse("https://we.tl/t-abc123xyz").unwrap()));
        assert!(!resolver.matches(&Url::parse("https://gofile.io/d/123").unwrap()));
    }
}
