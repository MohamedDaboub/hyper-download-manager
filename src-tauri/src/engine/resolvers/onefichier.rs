use async_trait::async_trait;
use reqwest::header::{HeaderMap, HeaderValue, AUTHORIZATION, REFERER};
use serde::{Deserialize, Serialize};
use url::Url;

use super::traits::{DirectLink, Resolution, ResolveCtx, ResolveError, Resolver, UserAction};
use crate::engine::analyzer::sanitize_filename;

pub struct OneFichierResolver;

#[derive(Serialize)]
struct GetTokenRequest<'a> {
    url: &'a str,
    inline: u8,
}

#[derive(Deserialize)]
struct GetTokenResponse {
    status: Option<String>,
    message: Option<String>,
    url: Option<String>,
}

pub fn is_onefichier_host(host: &str) -> bool {
    let lower = host.to_lowercase();
    matches!(
        lower.as_str(),
        "1fichier.com"
            | "alterupload.com"
            | "desfichiers.com"
            | "dfichiers.com"
            | "megadl.fr"
            | "mesfichiers.org"
            | "piecejointe.net"
            | "pjointe.net"
            | "tenvoi.com"
            | "dl4free.com"
    ) || lower.ends_with(".1fichier.com")
}

#[async_trait]
impl Resolver for OneFichierResolver {
    fn id(&self) -> &'static str {
        "1fichier"
    }

    fn matches(&self, url: &Url) -> bool {
        url.host_str().map(is_onefichier_host).unwrap_or(false)
    }

    async fn resolve(&self, ctx: &ResolveCtx, url: &Url) -> Result<Resolution, ResolveError> {
        let raw_url = url.as_str();

        // 1. Check for official API Key (Premium mode)
        let api_key = ctx
            .hoster_credentials
            .as_ref()
            .and_then(|c| c.onefichier_api_key.as_deref())
            .filter(|k| !k.trim().is_empty());

        if let Some(key) = api_key {
            let api_endpoint = "https://api.1fichier.com/v1/download/get_token.cgi";
            let req_body = GetTokenRequest {
                url: raw_url,
                inline: 0,
            };

            let mut headers = HeaderMap::new();
            if let Ok(auth_val) = HeaderValue::from_str(&format!("Bearer {}", key.trim())) {
                headers.insert(AUTHORIZATION, auth_val);
            }

            if let Ok(res) = ctx
                .client
                .post(api_endpoint)
                .headers(headers)
                .json(&req_body)
                .send()
                .await
            {
                if res.status().is_success() {
                    if let Ok(token_res) = res.json::<GetTokenResponse>().await {
                        if token_res.status.as_deref() == Some("OK") {
                            if let Some(direct_str) = token_res.url {
                                if let Ok(direct_url) = Url::parse(&direct_str) {
                                    let mut dl_headers = HeaderMap::new();
                                    if let Ok(hv) = HeaderValue::from_str("https://1fichier.com/") {
                                        dl_headers.insert(REFERER, hv);
                                    }

                                    // Extract filename from direct link path
                                    let filename = direct_url
                                        .path_segments()
                                        .and_then(|mut s| s.next_back())
                                        .filter(|s| !s.is_empty())
                                        .map(sanitize_filename);

                                    return Ok(Resolution::Ready(DirectLink {
                                        url: direct_url,
                                        headers: dl_headers,
                                        filename,
                                        size: None,
                                        max_connections: 16,
                                        expires_at: None,
                                        ip_bound: false,
                                        resolver_id: "1fichier",
                                    }));
                                }
                            }
                        } else if let Some(msg) = token_res.message {
                            return Err(ResolveError::Other(format!("Erreur 1fichier API : {}", msg)));
                        }
                    }
                }
            }
        }

        // 2. Free Mode: 1fichier requires assisted mode (cooldown countdown 60s, 1 connection limit)
        Ok(Resolution::NeedsUser(UserAction::Wait {
            seconds: 60,
            page: Some(url.clone()),
        }))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_is_onefichier_host() {
        assert!(is_onefichier_host("1fichier.com"));
        assert!(is_onefichier_host("a-01.1fichier.com"));
        assert!(is_onefichier_host("alterupload.com"));
        assert!(is_onefichier_host("desfichiers.com"));
        assert!(!is_onefichier_host("google.com"));
    }
}
