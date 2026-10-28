use async_trait::async_trait;
use reqwest::header::HeaderMap;
use url::Url;

use super::traits::{DirectLink, Resolution, ResolveCtx, ResolveError, Resolver, UserAction};
use crate::engine::mirrors::resolve_debrid_url;

pub struct DebridResolver;

pub fn is_debrid_candidate_host(url: &Url) -> bool {
    let host = match url.host_str() {
        Some(h) => h.to_lowercase(),
        None => return false,
    };

    host.contains("1fichier.com")
        || host.contains("rapidgator.net")
        || host.contains("rg.to")
        || host.contains("turbobit.net")
        || host.contains("turb.to")
        || host.contains("uploaded.net")
        || host.contains("uptobox.com")
        || host.contains("mega.nz")
        || host.contains("nitroflare.com")
        || host.contains("filenext.com")
        || host.contains("ddownload.com")
        || host.contains("katfile.com")
        || host.contains("filefactory.com")
        || host.contains("alfafile.net")
}

#[async_trait]
impl Resolver for DebridResolver {
    fn id(&self) -> &'static str {
        "debrid"
    }

    fn matches(&self, url: &Url) -> bool {
        is_debrid_candidate_host(url)
    }

    async fn resolve(&self, ctx: &ResolveCtx, url: &Url) -> Result<Resolution, ResolveError> {
        let provider = match &ctx.debrid_provider {
            Some(p) if p != "none" => p,
            _ => {
                return Ok(Resolution::NeedsUser(UserAction::ApiKeyMissing {
                    provider: "Real-Debrid ou AllDebrid".to_string(),
                }));
            }
        };

        let api_key = match &ctx.debrid_api_key {
            Some(k) if !k.trim().is_empty() => k.trim(),
            _ => {
                return Ok(Resolution::NeedsUser(UserAction::ApiKeyMissing {
                    provider: provider.clone(),
                }));
            }
        };

        match resolve_debrid_url(provider, api_key, url.as_str()).await {
            Ok(direct_url_str) => {
                let parsed = Url::parse(&direct_url_str)
                    .map_err(|e| ResolveError::Other(format!("URL débridée invalide : {}", e)))?;

                Ok(Resolution::Ready(DirectLink {
                    url: parsed,
                    headers: HeaderMap::new(),
                    filename: None,
                    size: None,
                    max_connections: 32,
                    expires_at: None,
                    ip_bound: true,
                    resolver_id: "debrid",
                }))
            }
            Err(err) => {
                if err.contains("quota") || err.contains("limit") {
                    Err(ResolveError::QuotaExceeded)
                } else if err.contains("401") || err.contains("403") || err.contains("bad_token") {
                    Err(ResolveError::NeedsPremium)
                } else {
                    Err(ResolveError::Other(err))
                }
            }
        }
    }
}
