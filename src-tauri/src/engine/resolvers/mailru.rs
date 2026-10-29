use async_trait::async_trait;
use reqwest::header::{HeaderMap, HeaderValue, RANGE, REFERER};
use serde::Deserialize;
use url::Url;

use super::traits::{DirectLink, Resolution, ResolveCtx, ResolveError, Resolver};
use crate::engine::analyzer::{extract_filename_from_content_disposition, sanitize_filename};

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
    weblink: Option<String>,
}

#[derive(Deserialize)]
#[allow(dead_code)]
struct MailRuFolderResponse {
    status: Option<u32>,
    body: Option<MailRuFolderBody>,
}

#[derive(Deserialize)]
#[allow(dead_code)]
struct MailRuFolderBody {
    name: Option<String>,
    size: Option<u64>,
    kind: Option<String>,
    list: Option<Vec<MailRuFolderItem>>,
}

#[derive(Deserialize)]
#[allow(dead_code)]
struct MailRuFolderItem {
    name: Option<String>,
    size: Option<u64>,
    kind: Option<String>,
    weblink: Option<String>,
}

#[derive(Deserialize)]
#[allow(dead_code)]
struct MailRuDispatcherResponse {
    status: Option<u32>,
    body: Option<MailRuDispatcherBody>,
}

#[derive(Deserialize)]
#[allow(dead_code)]
struct MailRuDispatcherBody {
    weblink_view: Option<Vec<MailRuShardUrl>>,
    weblink_get: Option<Vec<MailRuShardUrl>>,
}

#[derive(Deserialize)]
#[allow(dead_code)]
struct MailRuShardUrl {
    url: Option<String>,
}

/// URL encodes a path segment safely so characters like '#', '?', '(', ')', spaces, etc.
/// are not misinterpreted as URL fragments or query separators by HTTP parsers.
pub fn encode_path_segment(s: &str) -> String {
    let mut out = String::new();
    for b in s.bytes() {
        match b {
            b'a'..=b'z' | b'A'..=b'Z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(b as char);
            }
            _ => {
                out.push_str(&format!("%{:02X}", b));
            }
        }
    }
    out
}

pub fn encode_weblink_path(weblink: &str) -> String {
    weblink
        .split('/')
        .map(encode_path_segment)
        .collect::<Vec<_>>()
        .join("/")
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
                if url.host_str().map(|h| h.contains("cloclo") || h.contains("datacloudmail.ru")).unwrap_or(false) {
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

        let mut target_weblink = weblink.clone();
        let mut filename: Option<String> = None;
        let mut total_size: Option<u64> = None;
        let mut is_folder = false;
        let mut folder_items: Vec<MailRuFolderItem> = Vec::new();

        // 1. Fetch metadata via official Mail.ru Cloud API
        let meta_api_url = format!("https://cloud.mail.ru/api/v2/file?weblink={}", weblink);
        if let Ok(res) = ctx.client.get(&meta_api_url).send().await {
            if let Ok(file_json) = res.json::<MailRuFileResponse>().await {
                if file_json.status == Some(404) {
                    return Err(ResolveError::FileRemoved);
                }
                if let Some(body) = file_json.body {
                    if body.kind.as_deref() == Some("folder") {
                        is_folder = true;
                        if let Some(name) = body.name {
                            filename = Some(sanitize_filename(&name));
                        }
                    } else {
                        if let Some(name) = body.name {
                            filename = Some(sanitize_filename(&name));
                        }
                        total_size = body.size;
                    }
                }
            }
        }

        // 2. If it's a folder, inspect the folder's items to find the real downloadable file(s)
        if is_folder || total_size.is_none() {
            let folder_api_url = format!("https://cloud.mail.ru/api/v2/folder?weblink={}", weblink);
            if let Ok(res) = ctx.client.get(&folder_api_url).send().await {
                if let Ok(folder_json) = res.json::<MailRuFolderResponse>().await {
                    if folder_json.status == Some(404) {
                        return Err(ResolveError::FileRemoved);
                    }
                    if let Some(body) = folder_json.body {
                        if filename.is_none() {
                            if let Some(name) = body.name {
                                filename = Some(sanitize_filename(&name));
                            }
                        }
                        if let Some(list) = body.list {
                            folder_items = list
                                .into_iter()
                                .filter(|item| item.kind.as_deref() == Some("file"))
                                .collect();
                        }
                    }
                }
            }
        }

        // 3. Fetch storage shard dispatcher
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

        let mut headers = HeaderMap::new();
        if let Ok(hv) = HeaderValue::from_str("https://cloud.mail.ru/") {
            headers.insert(REFERER, hv);
        }

        // 4. Case A: Multi-file folder (> 1 file) -> return Resolution::Many with each file's direct link
        if folder_items.len() > 1 {
            let mut links = Vec::with_capacity(folder_items.len());
            for item in &folder_items {
                if let Some(ref wl) = item.weblink {
                    let encoded_wl = encode_weblink_path(wl);
                    let direct_str = format!(
                        "{}{}",
                        shard_base.trim_end_matches('/'),
                        if encoded_wl.starts_with('/') { encoded_wl } else { format!("/{}", encoded_wl) }
                    );
                    if let Ok(u) = Url::parse(&direct_str) {
                        links.push(DirectLink {
                            url: u,
                            headers: headers.clone(),
                            filename: item.name.as_ref().map(|n| sanitize_filename(n)),
                            size: item.size,
                            max_connections: 16,
                            expires_at: None,
                            ip_bound: false,
                            resolver_id: "mailru",
                        });
                    }
                }
            }
            if !links.is_empty() {
                return Ok(Resolution::Many(links));
            }
        }

        // 5. Case B: Single file inside folder
        if folder_items.len() == 1 {
            let single = folder_items.into_iter().next().unwrap();
            if let Some(wl) = single.weblink {
                target_weblink = wl;
            }
            if let Some(name) = single.name {
                filename = Some(sanitize_filename(&name));
            }
            if let Some(sz) = single.size {
                total_size = Some(sz);
            }
        }

        // 6. Construct direct download URL for single file with safely encoded path
        let encoded_target = encode_weblink_path(&target_weblink);
        let direct_download_url = format!(
            "{}{}",
            shard_base.trim_end_matches('/'),
            if encoded_target.starts_with('/') { encoded_target } else { format!("/{}", encoded_target) }
        );

        let mut final_url = Url::parse(&direct_download_url)
            .map_err(|e| ResolveError::Other(format!("URL Cloud Mail.ru invalide : {}", e)))?;

        // 7. Probe with Range: bytes=0-0 to follow 301 redirect to active datacloud storage node
        let probe_req = ctx
            .client
            .get(direct_download_url.as_str())
            .headers(headers.clone())
            .header(RANGE, "bytes=0-0");

        if let Ok(res) = probe_req.send().await {
            if res.status().is_success() || res.status() == reqwest::StatusCode::PARTIAL_CONTENT {
                final_url = res.url().clone();
                if let Some(cd) = res.headers().get(reqwest::header::CONTENT_DISPOSITION).and_then(|v| v.to_str().ok()) {
                    if let Some(cd_name) = extract_filename_from_content_disposition(cd) {
                        filename = Some(sanitize_filename(&cd_name));
                    }
                }
                if let Some(cr) = res.headers().get(reqwest::header::CONTENT_RANGE).and_then(|v| v.to_str().ok()) {
                    if let Some(slash) = cr.rfind('/') {
                        let total_part = cr[slash + 1..].trim();
                        if let Ok(size_val) = total_part.parse::<u64>() {
                            total_size = Some(size_val);
                        }
                    }
                }
            } else if res.status().as_u16() == 404 {
                return Err(ResolveError::FileRemoved);
            }
        }

        // 8. Fallback: Parse HTML if metadata was still missing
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

        Ok(Resolution::Ready(DirectLink {
            url: final_url,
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
    fn test_encode_path_segment() {
        assert_eq!(encode_path_segment("#file.md5"), "%23file.md5");
        assert_eq!(encode_path_segment("my file (1).zip"), "my%20file%20%281%29.zip");
        assert_eq!(encode_weblink_path("a/b/#c.bin"), "a/b/%23c.bin");
    }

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
        assert!(resolver.matches(&Url::parse("https://cloclo51.datacloudmail.ru/public/view/abc").unwrap()));
        assert!(!resolver.matches(&Url::parse("https://example.com").unwrap()));
    }

    #[tokio::test]
    async fn test_resolve_real_mailru_folder_weblink() {
        let resolver = MailRuResolver;
        let client = reqwest::Client::new();
        let ctx = ResolveCtx {
            client,
            debrid_provider: None,
            debrid_api_key: None,
            hoster_credentials: None,
        };

        // URL without filename in path (shared folder with 1 file)
        let folder_url = Url::parse("https://cloud.mail.ru/public/Y5C8/KRwhz4JHW").unwrap();
        let res = resolver.resolve(&ctx, &folder_url).await;
        assert!(res.is_ok(), "Mail.ru folder resolution failed: {:?}", res.err());
        if let Ok(Resolution::Ready(link)) = res {
            assert!(link.url.as_str().contains("datacloudmail.ru") || link.url.as_str().contains("cloud.mail.ru"));
            assert_eq!(link.filename, Some("linux-5.12.7.tar.xz".to_string()));
            assert_eq!(link.size, Some(118153292));
            assert_eq!(link.max_connections, 16);
        } else {
            panic!("Expected Resolution::Ready");
        }
    }

    #[tokio::test]
    async fn test_resolve_multi_file_mailru_folder() {
        let resolver = MailRuResolver;
        let client = reqwest::Client::new();
        let ctx = ResolveCtx {
            client,
            debrid_provider: None,
            debrid_api_key: None,
            hoster_credentials: None,
        };

        // The user's exact URL with 31 files
        let folder_url = Url::parse("https://cloud.mail.ru/public/Lq9D/5Aw3NX8gn").unwrap();
        let res = resolver.resolve(&ctx, &folder_url).await;
        assert!(res.is_ok(), "Mail.ru multi-file folder resolution failed: {:?}", res.err());
        if let Ok(Resolution::Many(links)) = res {
            assert_eq!(links.len(), 31);
            let first = &links[0];
            assert_eq!(first.filename, Some("#control_resonant.md5".to_string()));
            assert!(first.url.as_str().contains("%23control_resonant.md5"));
        } else {
            panic!("Expected Resolution::Many with 31 files");
        }
    }
}
