use async_trait::async_trait;
use url::Url;

use super::traits::{Resolution, ResolveCtx, ResolveError, Resolver, UserAction};

pub struct XFileSharingResolver;

pub fn is_xfilesharing_host(host: &str) -> bool {
    let lower = host.to_lowercase();
    matches!(
        lower.as_str(),
        "ddownload.com"
            | "katfile.com"
            | "rapidrar.com"
            | "filejoker.net"
            | "rosefile.net"
            | "fikper.com"
            | "wdupload.com"
            | "mexashare.com"
    ) || lower.ends_with(".ddownload.com")
        || lower.ends_with(".katfile.com")
}

#[async_trait]
impl Resolver for XFileSharingResolver {
    fn id(&self) -> &'static str {
        "xfilesharing"
    }

    fn matches(&self, url: &Url) -> bool {
        url.host_str().map(is_xfilesharing_host).unwrap_or(false)
    }

    async fn resolve(&self, _ctx: &ResolveCtx, url: &Url) -> Result<Resolution, ResolveError> {
        // Free tier on XFileSharing sites: requires interactive countdown (30s) + assisted captcha
        Ok(Resolution::NeedsUser(UserAction::Wait {
            seconds: 30,
            page: Some(url.clone()),
        }))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_is_xfilesharing_host() {
        assert!(is_xfilesharing_host("ddownload.com"));
        assert!(is_xfilesharing_host("katfile.com"));
        assert!(is_xfilesharing_host("rapidrar.com"));
        assert!(!is_xfilesharing_host("google.com"));
    }
}
