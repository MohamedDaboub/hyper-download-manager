use std::time::{Duration, Instant};
use reqwest::header::{HeaderMap, HeaderValue, ACCEPT, ACCEPT_ENCODING, ACCEPT_LANGUAGE, USER_AGENT};
use url::Url;

use super::types::AppSettings;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct NetscapeCookie {
    pub domain: String,
    pub include_subdomains: bool,
    pub path: String,
    pub secure: bool,
    pub expires: i64,
    pub name: String,
    pub value: String,
}

/// Parses a Netscape / Mozilla format `cookies.txt` content into structured cookies.
pub fn parse_netscape_cookies(content: &str) -> Vec<NetscapeCookie> {
    let mut cookies = Vec::new();

    for line in content.lines() {
        let trimmed = line.trim();
        if trimmed.is_empty() {
            continue;
        }

        // Handle #HttpOnly_ prefixes while skipping generic comments
        let effective_line = if let Some(stripped) = trimmed.strip_prefix("#HttpOnly_") {
            stripped
        } else if trimmed.starts_with('#') {
            continue;
        } else {
            trimmed
        };

        let parts: Vec<&str> = effective_line.split('\t').collect();
        if parts.len() < 7 {
            continue;
        }

        let domain = parts[0].trim().to_string();
        let include_subdomains = parts[1].trim().eq_ignore_ascii_case("true");
        let path = parts[2].trim().to_string();
        let secure = parts[3].trim().eq_ignore_ascii_case("true");
        let expires = parts[4].trim().parse::<i64>().unwrap_or(0);
        let name = parts[5].trim().to_string();
        let value = parts[6].trim().to_string();

        if !domain.is_empty() && !name.is_empty() {
            cookies.push(NetscapeCookie {
                domain,
                include_subdomains,
                path,
                secure,
                expires,
                name,
                value,
            });
        }
    }

    cookies
}

/// Resolves matching cookie header value for a given target URL.
pub fn get_cookie_header_for_url(cookies: &[NetscapeCookie], target_url: &Url) -> Option<String> {
    let host = target_url.host_str()?.to_lowercase();
    let url_path = target_url.path();

    let mut matched_pairs = Vec::new();

    for cookie in cookies {
        let cookie_domain = cookie.domain.trim_start_matches('.').to_lowercase();
        let domain_matches = if cookie.include_subdomains {
            host == cookie_domain || host.ends_with(&format!(".{}", cookie_domain))
        } else {
            host == cookie_domain
        };

        if !domain_matches {
            continue;
        }

        if !url_path.starts_with(&cookie.path) {
            continue;
        }

        matched_pairs.push(format!("{}={}", cookie.name, cookie.value));
    }

    if matched_pairs.is_empty() {
        None
    } else {
        Some(matched_pairs.join("; "))
    }
}

/// Creates a production-grade reqwest HTTP client configured with browser headers,
/// optional HTTP/SOCKS5 proxy, and optional custom Netscape cookies.
pub fn create_client_with_settings(
    timeout_secs: u64,
    settings: Option<&AppSettings>,
) -> Result<reqwest::Client, reqwest::Error> {
    let mut default_headers = HeaderMap::new();
    default_headers.insert(
        USER_AGENT,
        HeaderValue::from_static(
            "Mozilla/5.0 (Windows NT 10.0; Win64; x64) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/131.0.0.0 Safari/537.36",
        ),
    );
    default_headers.insert(
        ACCEPT,
        HeaderValue::from_static(
            "text/html,application/xhtml+xml,application/xml;q=0.9,image/avif,image/webp,*/*;q=0.8",
        ),
    );
    default_headers.insert(
        ACCEPT_LANGUAGE,
        HeaderValue::from_static("fr-FR,fr;q=0.9,en-US;q=0.8,en;q=0.7"),
    );
    default_headers.insert(
        ACCEPT_ENCODING,
        HeaderValue::from_static("identity"),
    );

    let mut builder = reqwest::Client::builder()
        .connect_timeout(Duration::from_secs(timeout_secs.max(25)))
        .tcp_keepalive(Some(Duration::from_secs(15)))
        .tcp_nodelay(true)
        .pool_idle_timeout(Duration::from_secs(90))
        .pool_max_idle_per_host(32)
        .default_headers(default_headers)
        .redirect(reqwest::redirect::Policy::limited(10));

    // Configure proxy if enabled in settings
    if let Some(s) = settings {
        if s.proxy_enabled && !s.proxy_url.trim().is_empty() {
            if let Ok(proxy) = reqwest::Proxy::all(s.proxy_url.trim()) {
                builder = builder.proxy(proxy);
            }
        }
    }

    builder.build()
}

/// Tests proxy connectivity by attempting a fast lightweight HEAD/GET request to a reliable endpoint.
/// Returns roundtrip latency in milliseconds on success.
pub async fn test_proxy_connection(proxy_url: &str) -> Result<u64, String> {
    let trimmed = proxy_url.trim();
    if trimmed.is_empty() {
        return Err("L'URL du proxy ne peut pas être vide".to_string());
    }

    let proxy = reqwest::Proxy::all(trimmed)
        .map_err(|e| format!("Format d'URL de proxy invalide : {}", e))?;

    let client = reqwest::Client::builder()
        .proxy(proxy)
        .timeout(Duration::from_secs(10))
        .build()
        .map_err(|e| format!("Erreur initialisation client proxy : {}", e))?;

    let start = Instant::now();
    let res = client
        .get("https://1.1.1.1")
        .send()
        .await
        .map_err(|e| format!("Échec de connexion via le proxy : {}", e))?;

    if res.status().is_success() || res.status().is_redirection() {
        let latency_ms = start.elapsed().as_millis() as u64;
        Ok(latency_ms)
    } else {
        Err(format!("Le proxy a répondu avec le statut HTTP {}", res.status()))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_netscape_cookies() {
        let sample = "\
# Netscape HTTP Cookie File
# https://curl.se/docs/http-cookies.html
.example.com\tTRUE\t/\tTRUE\t1793284788\tsession_id\tabc123xyz
sub.example.com\tFALSE\t/dl\tFALSE\t0\tdownload_token\t987654321
#HttpOnly_secure.org\tTRUE\t/admin\tTRUE\t1893284788\tauth_key\tsecret_val
";

        let cookies = parse_netscape_cookies(sample);
        assert_eq!(cookies.len(), 3);

        assert_eq!(cookies[0].domain, ".example.com");
        assert!(cookies[0].include_subdomains);
        assert_eq!(cookies[0].name, "session_id");
        assert_eq!(cookies[0].value, "abc123xyz");

        assert_eq!(cookies[1].domain, "sub.example.com");
        assert!(!cookies[1].include_subdomains);
        assert_eq!(cookies[1].path, "/dl");

        assert_eq!(cookies[2].domain, "secure.org");
        assert_eq!(cookies[2].name, "auth_key");
    }

    #[test]
    fn test_get_cookie_header_for_url() {
        let cookies = vec![
            NetscapeCookie {
                domain: "files.example.com".to_string(),
                include_subdomains: true,
                path: "/".to_string(),
                secure: true,
                expires: 0,
                name: "uid".to_string(),
                value: "1001".to_string(),
            },
            NetscapeCookie {
                domain: "files.example.com".to_string(),
                include_subdomains: true,
                path: "/downloads".to_string(),
                secure: true,
                expires: 0,
                name: "passkey".to_string(),
                value: "alpha_beta".to_string(),
            },
        ];

        let root_u = Url::parse("https://files.example.com/other").unwrap();
        assert_eq!(get_cookie_header_for_url(&cookies, &root_u), Some("uid=1001".to_string()));

        let dl_u = Url::parse("https://files.example.com/downloads/file.zip").unwrap();
        assert_eq!(get_cookie_header_for_url(&cookies, &dl_u), Some("uid=1001; passkey=alpha_beta".to_string()));

        let other_u = Url::parse("https://google.com/test").unwrap();
        assert_eq!(get_cookie_header_for_url(&cookies, &other_u), None);
    }
}
