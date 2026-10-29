use async_trait::async_trait;
use reqwest::header::{HeaderMap, HeaderValue, REFERER};
use serde::Deserialize;
use url::Url;

use super::traits::{DirectLink, Resolution, ResolveCtx, ResolveError, Resolver};
use crate::engine::analyzer::sanitize_filename;

pub struct MailRuResolver;

#[derive(Deserialize)]
#[allow(dead_code)]
struct MailRuFileResponse {
    status: Option<u32>,
    body: Option<MailRuFileBody>,
}

#[derive(Deserialize)]
#[allow(dead_code)]
struct MailRuFileBody {
    name: Option<String>,
    size: Option<u64>,
    kind: Option<String>,
}

#[derive(Deserialize)]
#[allow(dead_code)]
struct MailRuDispatcherResponse {
    status: Option<u32>,
    body: Option<MailRuDispatcherBody>,
}

#[derive(Deserialize)]
struct MailRuDispatcherBody {
    weblink_view: Option<Vec<MailRuShardUrl>>,
    weblink_get: Option<Vec<MailRuShardUrl>>,
}

#[derive(Deserialize)]
struct MailRuShardUrl {
    url: Option<String>,
}

pub fn extract_mailru_weblink(url: &Url) -> Option<String> {
    let path = url.path();
    if let Some(pos) = path.find("/public/") {
        let remainder = &path[pos + "/public/".len()..];
        let trimmed = remainder.trim_matches('/');
        if !trimmed.is_empty() {
            return Some(trimmed.to_string());
        }
    }
    None
}

#[async_trait]
impl Resolver for MailRuResolver {
    fn id(&self) -> &'static str {
        "mailru"
    }

    fn matches(&self, url: &Url) -> bool {
        url.host_str()
            .map(|h| h.contains("cloud.mail.ru") || h.contains("datacloudmail.ru"))
            .unwrap_or(false)
    }

    async fn resolve(&self, ctx: &ResolveCtx, url: &Url) -> Result<Resolution, ResolveError> {
        let weblink = match extract_mailru_weblink(url) {
            Some(w) => w,
            None => {
                // If it's already a direct cloclo storage link, return as-is
                if url.host_str().map(|h| h.contains("cloclo")).unwrap_or(false) {
                    let mut headers = HeaderMap::new();
                    if let Ok(hv) = HeaderValue::from_str("https://cloud.mail.ru/") {
                        headers.insert(REFERER, hv);
                    }
                    return Ok(Resolution::Ready(DirectLink {
                        url: url.clone(),
                        headers,
                        filename: None,
                        size: None,
                        max_connections: 16,
                        expires_at: None,
                        ip_bound: false,
                        resolver_id: "mailru",
                    }));
                }
                return Err(ResolveError::Other("Lien public Cloud Mail.ru invalide (attendu: /public/...)".to_string()));
            }
        };

        let mut filename: Option<String> = None;
        let mut total_size: Option<u64> = None;

        // 1. Fetch metadata via official Mail.ru Cloud API
        let meta_api_url = format!("https://cloud.mail.ru/api/v2/file?weblink={}", weblink);
        if let Ok(res) = ctx.client.get(&meta_api_url).send().await {
            if let Ok(file_json) = res.json::<MailRuFileResponse>().await {
                if file_json.status == Some(404) {
                    return Err(ResolveError::FileRemoved);
                }
                if let Some(body) = file_json.body {
                    if let Some(name) = body.name {
                        filename = Some(sanitize_filename(&name));
                    }
                    total_size = body.size;
                }
            }
        }

        // 2. Fetch storage shard dispatcher
        let dispatcher_url = "https://cloud.mail.ru/api/v2/dispatcher";
        let mut shard_base = "https://cloclo56.cloud.mail.ru/weblink/view/".to_string();

        if let Ok(res) = ctx.client.get(dispatcher_url).send().await {
            if let Ok(disp_json) = res.json::<MailRuDispatcherResponse>().await {
                if let Some(body) = disp_json.body {
                    if let Some(wv) = body.weblink_view.and_then(|v| v.into_iter().next()) {
                        if let Some(u) = wv.url {
                            shard_base = u;
                        }
                    } else if let Some(wg) = body.weblink_get.and_then(|v| v.into_iter().next()) {
                        if let Some(u) = wg.url {
                            shard_base = u;
                        }
                    }
                }
            }
        }

        // 3. Fallback: Parse HTML if metadata was missing
        if filename.is_none() {
            if let Ok(page_res) = ctx.client.get(url.as_str()).send().await {
                if let Ok(html) = page_res.text().await {
                    if let Some(start) = html.find("<title>") {
                        let rem = &html[start + 7..];
                        if let Some(end) = rem.find("</title>") {
                            let title = &rem[..end];
                            let raw_name = title.split('/').next().unwrap_or(title).trim();
                            if !raw_name.is_empty() && raw_name != "404" {
                                filename = Some(sanitize_filename(raw_name));
                            }
                        }
                    }
                }
            }
        }

        let direct_download_url = format!(
            "{}{}",
            shard_base.trim_end_matches('/'),
            if weblink.starts_with('/') { weblink } else { format!("/{}", weblink) }
        );

        let parsed_direct = Url::parse(&direct_download_url)
            .map_err(|e| ResolveError::Other(format!("URL Cloud Mail.ru invalide : {}", e)))?;

        let mut headers = HeaderMap::new();
        if let Ok(hv) = HeaderValue::from_str("https://cloud.mail.ru/") {
            headers.insert(REFERER, hv);
        }

        Ok(Resolution::Ready(DirectLink {
            url: parsed_direct,
            headers,
            filename,
            size: total_size,
            max_connections: 16,
            expires_at: None,
            ip_bound: false,
            resolver_id: "mailru",
        }))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_extract_mailru_weblink() {
        let u1 = Url::parse("https://cloud.mail.ru/public/Y5C8/KRwhz4JHW/linux-5.12.7.tar.xz").unwrap();
        assert_eq!(
            extract_mailru_weblink(&u1),
            Some("Y5C8/KRwhz4JHW/linux-5.12.7.tar.xz".to_string())
        );

        let u2 = Url::parse("https://cloud.mail.ru/public/2xQj/4d2tN5c1v").unwrap();
        assert_eq!(extract_mailru_weblink(&u2), Some("2xQj/4d2tN5c1v".to_string()));

        let u3 = Url::parse("https://google.com/test").unwrap();
        assert_eq!(extract_mailru_weblink(&u3), None);
    }

    #[test]
    fn test_mailru_matches() {
        let resolver = MailRuResolver;
        assert!(resolver.matches(&Url::parse("https://cloud.mail.ru/public/123/456").unwrap()));
        assert!(resolver.matches(&Url::parse("https://cloclo56.cloud.mail.ru/weblink/view/123").unwrap()));
        assert!(!resolver.matches(&Url::parse("https://example.com").unwrap()));
    }
}
