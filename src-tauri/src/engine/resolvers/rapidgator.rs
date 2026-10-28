use async_trait::async_trait;
use reqwest::header::{HeaderMap, HeaderValue, REFERER};
use serde::Deserialize;
use url::Url;

use super::traits::{DirectLink, Resolution, ResolveCtx, ResolveError, Resolver, UserAction};
use crate::engine::analyzer::sanitize_filename;

pub struct RapidgatorResolver;

#[allow(dead_code)]
#[derive(Deserialize)]
struct RgResponse<T> {
    status: Option<u32>,
    response: Option<T>,
}

#[derive(Deserialize)]
struct RgLoginData {
    session_id: Option<String>,
}

#[derive(Deserialize)]
struct RgDownloadData {
    download_url: Option<String>,
    filename: Option<String>,
    size: Option<u64>,
}

#[async_trait]
impl Resolver for RapidgatorResolver {
    fn id(&self) -> &'static str {
        "rapidgator"
    }

    fn matches(&self, url: &Url) -> bool {
        url.host_str()
            .map(|h| h.contains("rapidgator.net") || h == "rg.to")
            .unwrap_or(false)
    }

    async fn resolve(&self, ctx: &ResolveCtx, url: &Url) -> Result<Resolution, ResolveError> {
        let raw_url = url.as_str();

        // 1. Premium Mode: Rapidgator API v2
        let creds = ctx.hoster_credentials.as_ref();
        let login = creds.and_then(|c| c.rapidgator_login.as_deref()).filter(|s| !s.trim().is_empty());
        let password = creds.and_then(|c| c.rapidgator_password.as_deref()).filter(|s| !s.trim().is_empty());

        if let (Some(u), Some(p)) = (login, password) {
            let login_url = format!(
                "https://rapidgator.net/api/v2/user/login?login={}&password={}",
                url::form_urlencoded::byte_serialize(u.trim().as_bytes()).collect::<String>(),
                url::form_urlencoded::byte_serialize(p.trim().as_bytes()).collect::<String>()
            );

            if let Ok(res) = ctx.client.get(&login_url).send().await {
                if let Ok(login_json) = res.json::<RgResponse<RgLoginData>>().await {
                    if let Some(session_id) = login_json.response.and_then(|d| d.session_id) {
                        let dl_api = format!(
                            "https://rapidgator.net/api/v2/file/download?url={}&sid={}",
                            url::form_urlencoded::byte_serialize(raw_url.as_bytes()).collect::<String>(),
                            session_id
                        );

                        if let Ok(dl_res) = ctx.client.get(&dl_api).send().await {
                            if let Ok(dl_json) = dl_res.json::<RgResponse<RgDownloadData>>().await {
                                if let Some(dl_data) = dl_json.response {
                                    if let Some(direct_str) = dl_data.download_url {
                                        if let Ok(direct_url) = Url::parse(&direct_str) {
                                            let mut headers = HeaderMap::new();
                                            if let Ok(hv) = HeaderValue::from_str("https://rapidgator.net/") {
                                                headers.insert(REFERER, hv);
                                            }

                                            return Ok(Resolution::Ready(DirectLink {
                                                url: direct_url,
                                                headers,
                                                filename: dl_data.filename.map(|f| sanitize_filename(&f)),
                                                size: dl_data.size,
                                                max_connections: 8,
                                                expires_at: None,
                                                ip_bound: true,
                                                resolver_id: "rapidgator",
                                            }));
                                        }
                                    }
                                }
                            }
                        }
                    }
                }
            }
        }

        // 2. Free Mode: Rapidgator requires assisted mode (Captcha + countdown)
        Ok(Resolution::NeedsUser(UserAction::Captcha {
            page: url.clone(),
        }))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_rapidgator_matches() {
        let resolver = RapidgatorResolver;
        assert!(resolver.matches(&Url::parse("https://rapidgator.net/file/12345/archive.zip.html").unwrap()));
        assert!(resolver.matches(&Url::parse("https://rg.to/file/67890/setup.exe").unwrap()));
        assert!(!resolver.matches(&Url::parse("https://google.com").unwrap()));
    }
}
