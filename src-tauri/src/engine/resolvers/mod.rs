pub mod debrid;
pub mod direct;
pub mod filemirage;
pub mod gdrive;
pub mod swisstransfer;
pub mod traits;

pub use traits::{DirectLink, Resolution, ResolveCtx, ResolveError, Resolver, UserAction};

use url::Url;

use debrid::DebridResolver;
use direct::DirectResolver;
use filemirage::FileMirageResolver;
use gdrive::GDriveResolver;
use swisstransfer::SwissTransferResolver;

/// Normalizes domain aliases (e.g., rg.to -> rapidgator.net, turb.to -> turbobit.net)
pub fn normalize_url(url: &Url) -> Url {
    let mut normalized = url.clone();
    if let Some(host) = url.host_str() {
        let lower = host.to_lowercase();
        let mapped_host = match lower.as_str() {
            "rg.to" => Some("rapidgator.net"),
            "turb.to" | "turbobit.cc" => Some("turbobit.net"),
            "yadi.sk" => Some("disk.yandex.com"),
            "we.tl" => Some("wetransfer.com"),
            _ => None,
        };
        if let Some(new_host) = mapped_host {
            let _ = normalized.set_host(Some(new_host));
        }
    }
    normalized
}

pub struct ResolverRegistry {
    resolvers: Vec<Box<dyn Resolver>>,
    fallback: DirectResolver,
}

impl Default for ResolverRegistry {
    fn default() -> Self {
        Self::new()
    }
}

impl ResolverRegistry {
    pub fn new() -> Self {
        Self {
            resolvers: vec![
                Box::new(GDriveResolver),
                Box::new(SwissTransferResolver),
                Box::new(FileMirageResolver),
                Box::new(DebridResolver),
            ],
            fallback: DirectResolver,
        }
    }

    pub async fn resolve(&self, ctx: &ResolveCtx, url: &Url) -> Result<Resolution, ResolveError> {
        let clean_url = normalize_url(url);

        // 1. Try specialized registered resolvers
        for resolver in &self.resolvers {
            if resolver.matches(&clean_url) {
                // If it's a debrid resolver candidate but no debrid key is set, check if we should fall back
                if resolver.id() == "debrid" && ctx.debrid_api_key.is_none() {
                    continue;
                }
                return resolver.resolve(ctx, &clean_url).await;
            }
        }

        // 2. Default Direct resolver
        self.fallback.resolve(ctx, &clean_url).await
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_normalize_url_domain_aliases() {
        let u1 = Url::parse("https://rg.to/file/abc123xyz/test.rar.html").unwrap();
        assert_eq!(normalize_url(&u1).host_str(), Some("rapidgator.net"));

        let u2 = Url::parse("https://turb.to/abc123xyz.html").unwrap();
        assert_eq!(normalize_url(&u2).host_str(), Some("turbobit.net"));

        let u3 = Url::parse("https://github.com/hyper/release.zip").unwrap();
        assert_eq!(normalize_url(&u3).host_str(), Some("github.com"));
    }

    #[tokio::test]
    async fn test_registry_direct_resolver() {
        let registry = ResolverRegistry::new();
        let client = reqwest::Client::new();
        let ctx = ResolveCtx {
            client,
            debrid_provider: None,
            debrid_api_key: None,
        };

        let direct_url = Url::parse("https://releases.ubuntu.com/24.04/ubuntu.iso").unwrap();
        let res = registry.resolve(&ctx, &direct_url).await.unwrap();

        match res {
            Resolution::Ready(link) => {
                assert_eq!(link.url, direct_url);
                assert_eq!(link.max_connections, 64);
            }
            _ => panic!("Expected Ready resolution for direct url"),
        }
    }

    #[tokio::test]
    async fn test_registry_gdrive_resolver() {
        let registry = ResolverRegistry::new();
        let client = reqwest::Client::new();
        let ctx = ResolveCtx {
            client,
            debrid_provider: None,
            debrid_api_key: None,
        };

        let gdrive_url = Url::parse("https://drive.google.com/file/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs/view").unwrap();
        let res = registry.resolve(&ctx, &gdrive_url).await.unwrap();

        match res {
            Resolution::Ready(link) => {
                assert!(link.url.as_str().contains("export=download&confirm=t"));
                assert!(link.url.as_str().contains("1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs"));
            }
            _ => panic!("Expected Ready resolution for gdrive url"),
        }
    }
}
