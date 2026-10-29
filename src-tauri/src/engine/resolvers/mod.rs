pub mod debrid;
pub mod declarative;
pub mod direct;
pub mod dropbox;
pub mod filemirage;
pub mod gdrive;
pub mod gofile;
pub mod huggingface;
pub mod mailru;
pub mod mediafire;
pub mod mega;
pub mod nextcloud;
pub mod nitroflare;
pub mod onedrive;
pub mod onefichier;
pub mod pcloud;
pub mod pixeldrain;
pub mod rapidgator;
pub mod sourceforge;
pub mod swisstransfer;
pub mod traits;
pub mod turbobit;
pub mod wetransfer;
pub mod xfilesharing;
pub mod yandex;

pub use traits::{DirectLink, HosterCredentials, Resolution, ResolveCtx, ResolveError, Resolver, UserAction};
pub use declarative::{
    sign_declarative_rules_manifest, verify_declarative_rules_manifest, DeclarativeResolver,
    DeclarativeRule, SignedDeclarativeRulesManifest, HDM_DECLARATIVE_RULES_PUBLIC_KEY,
};

use url::Url;

use debrid::DebridResolver;
use direct::DirectResolver;
use dropbox::DropboxResolver;
use filemirage::FileMirageResolver;
use gdrive::GDriveResolver;
use gofile::GofileResolver;
use huggingface::HuggingFaceResolver;
use mailru::MailRuResolver;
use mediafire::MediaFireResolver;
use mega::MegaResolver;
use nextcloud::NextcloudResolver;
use nitroflare::NitroflareResolver;
use onedrive::OneDriveResolver;
use onefichier::OneFichierResolver;
use pcloud::PCloudResolver;
use pixeldrain::PixeldrainResolver;
use rapidgator::RapidgatorResolver;
use sourceforge::SourceForgeResolver;
use swisstransfer::SwissTransferResolver;
use turbobit::TurbobitResolver;
use wetransfer::WeTransferResolver;
use xfilesharing::XFileSharingResolver;
use yandex::YandexDiskResolver;

/// Normalizes domain aliases (e.g., rg.to -> rapidgator.net, turb.to -> turbobit.net, yadi.sk -> disk.yandex.com)
pub fn normalize_url(url: &Url) -> Url {
    let mut normalized = url.clone();
    if let Some(host) = url.host_str() {
        let lower = host.to_lowercase();
        let mapped_host = match lower.as_str() {
            "rg.to" => Some("rapidgator.net"),
            "turb.to" | "turbobit.cc" => Some("turbobit.net"),
            "nitro.download" => Some("nitroflare.com"),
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
    declarative: DeclarativeResolver,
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
            declarative: DeclarativeResolver::new(),
            resolvers: vec![
                Box::new(GDriveResolver),
                Box::new(SwissTransferResolver),
                Box::new(FileMirageResolver),
                Box::new(MailRuResolver),
                Box::new(MegaResolver),
                Box::new(GofileResolver),
                Box::new(WeTransferResolver),
                Box::new(DropboxResolver),
                Box::new(PixeldrainResolver),
                Box::new(NextcloudResolver),
                Box::new(OneDriveResolver),
                Box::new(YandexDiskResolver),
                Box::new(PCloudResolver),
                Box::new(HuggingFaceResolver),
                Box::new(SourceForgeResolver),
                Box::new(MediaFireResolver),
                Box::new(OneFichierResolver),
                Box::new(RapidgatorResolver),
                Box::new(TurbobitResolver),
                Box::new(NitroflareResolver),
                Box::new(XFileSharingResolver),
                Box::new(DebridResolver),
            ],
            fallback: DirectResolver,
        }
    }

    pub fn add_declarative_rule(&mut self, rule: DeclarativeRule) {
        self.declarative.add_rule(rule);
    }

    pub fn get_declarative_rules(&self) -> Vec<DeclarativeRule> {
        self.declarative.get_rules().to_vec()
    }

    pub fn reload_declarative_manifest(&mut self, manifest: &SignedDeclarativeRulesManifest) -> Result<usize, String> {
        verify_declarative_rules_manifest(manifest, None)?;
        let count = manifest.rules.len();
        self.declarative.set_rules(manifest.rules.clone());
        Ok(count)
    }

    pub async fn resolve(&self, ctx: &ResolveCtx, url: &Url) -> Result<Resolution, ResolveError> {
        let clean_url = normalize_url(url);

        // 1. Try active declarative rules first (v1.14 dynamic rules)
        if self.declarative.matches(&clean_url) {
            if let Ok(res) = self.declarative.resolve(ctx, &clean_url).await {
                return Ok(res);
            }
        }

        // 2. Try specialized registered resolvers
        for resolver in &self.resolvers {
            if resolver.matches(&clean_url) {
                // If it's a debrid resolver candidate but no debrid key is set, check if we should fall back
                if resolver.id() == "debrid" && ctx.debrid_api_key.is_none() {
                    continue;
                }
                return resolver.resolve(ctx, &clean_url).await;
            }
        }

        // 3. Default Direct resolver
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

        let u4 = Url::parse("https://yadi.sk/d/samplekey123").unwrap();
        assert_eq!(normalize_url(&u4).host_str(), Some("disk.yandex.com"));
    }

    #[tokio::test]
    async fn test_registry_direct_resolver() {
        let registry = ResolverRegistry::new();
        let client = reqwest::Client::new();
        let ctx = ResolveCtx {
            client,
            debrid_provider: None,
            debrid_api_key: None,
            hoster_credentials: None,
        };

        let direct_url = Url::parse("https://releases.ubuntu.com/24.04/ubuntu.iso").unwrap();
        let res = registry.resolve(&ctx, &direct_url).await.unwrap();

        match res {
            Resolution::Ready(link) => {
                assert_eq!(link.url, direct_url);
                assert_eq!(link.max_connections, 64);
                assert_eq!(link.resolver_id, "direct");
            }
            _ => panic!("Expected Ready resolution for direct url"),
        }
    }

    #[tokio::test]
    async fn test_registry_dropbox_resolver() {
        let registry = ResolverRegistry::new();
        let client = reqwest::Client::new();
        let ctx = ResolveCtx {
            client,
            debrid_provider: None,
            debrid_api_key: None,
            hoster_credentials: None,
        };

        let dbx_url = Url::parse("https://www.dropbox.com/s/sampleid/archive.zip?dl=0").unwrap();
        let res = registry.resolve(&ctx, &dbx_url).await.unwrap();

        match res {
            Resolution::Ready(link) => {
                assert_eq!(link.resolver_id, "dropbox");
                assert!(link.url.as_str().contains("dl=1"));
                assert!(!link.url.as_str().contains("dl=0"));
            }
            _ => panic!("Expected Ready resolution for dropbox url"),
        }
    }

    #[tokio::test]
    async fn test_registry_pixeldrain_resolver() {
        let registry = ResolverRegistry::new();
        let client = reqwest::Client::new();
        let ctx = ResolveCtx {
            client,
            debrid_provider: None,
            debrid_api_key: None,
            hoster_credentials: None,
        };

        let px_url = Url::parse("https://pixeldrain.com/u/abc123xy").unwrap();
        let res = registry.resolve(&ctx, &px_url).await.unwrap();

        match res {
            Resolution::Ready(link) => {
                assert_eq!(link.resolver_id, "pixeldrain");
                assert_eq!(link.url.as_str(), "https://pixeldrain.com/api/file/abc123xy?download");
            }
            _ => panic!("Expected Ready resolution for pixeldrain url"),
        }
    }

    #[tokio::test]
    async fn test_registry_nextcloud_resolver() {
        let registry = ResolverRegistry::new();
        let client = reqwest::Client::new();
        let ctx = ResolveCtx {
            client,
            debrid_provider: None,
            debrid_api_key: None,
            hoster_credentials: None,
        };

        let nc_url = Url::parse("https://cloud.example.org/s/aB34efGhIjKlMn").unwrap();
        let res = registry.resolve(&ctx, &nc_url).await.unwrap();

        match res {
            Resolution::Ready(link) => {
                assert_eq!(link.resolver_id, "nextcloud");
                assert_eq!(link.url.as_str(), "https://cloud.example.org/s/aB34efGhIjKlMn/download");
            }
            _ => panic!("Expected Ready resolution for nextcloud url"),
        }
    }

    #[tokio::test]
    async fn test_registry_huggingface_resolver() {
        let registry = ResolverRegistry::new();
        let client = reqwest::Client::new();
        let ctx = ResolveCtx {
            client,
            debrid_provider: None,
            debrid_api_key: None,
            hoster_credentials: None,
        };

        let hf_url = Url::parse("https://huggingface.co/bert-base-uncased/blob/main/pytorch_model.bin").unwrap();
        let res = registry.resolve(&ctx, &hf_url).await.unwrap();

        match res {
            Resolution::Ready(link) => {
                assert_eq!(link.resolver_id, "huggingface");
                assert_eq!(link.url.as_str(), "https://huggingface.co/bert-base-uncased/resolve/main/pytorch_model.bin");
            }
            _ => panic!("Expected Ready resolution for huggingface url"),
        }
    }

    #[tokio::test]
    async fn test_registry_onedrive_resolver() {
        let registry = ResolverRegistry::new();
        let client = reqwest::Client::new();
        let ctx = ResolveCtx {
            client,
            debrid_provider: None,
            debrid_api_key: None,
            hoster_credentials: None,
        };

        let onedrive_url = Url::parse("https://onedrive.live.com/?cid=123&id=456").unwrap();
        let res = registry.resolve(&ctx, &onedrive_url).await.unwrap();

        match res {
            Resolution::Ready(link) => {
                assert_eq!(link.resolver_id, "onedrive");
                assert!(link.url.as_str().contains("download=1"));
            }
            _ => panic!("Expected Ready resolution for onedrive url"),
        }
    }

    #[tokio::test]
    async fn test_registry_onefichier_free_assisted() {
        let registry = ResolverRegistry::new();
        let client = reqwest::Client::new();
        let ctx = ResolveCtx {
            client,
            debrid_provider: None,
            debrid_api_key: None,
            hoster_credentials: None,
        };

        let onef_url = Url::parse("https://1fichier.com/?abcdef123456").unwrap();
        let res = registry.resolve(&ctx, &onef_url).await.unwrap();

        match res {
            Resolution::NeedsUser(UserAction::Wait { seconds, page }) => {
                assert_eq!(seconds, 60);
                assert_eq!(page.unwrap().as_str(), "https://1fichier.com/?abcdef123456");
            }
            _ => panic!("Expected NeedsUser(Wait) resolution for 1fichier in free mode"),
        }
    }

    #[tokio::test]
    async fn test_registry_rapidgator_free_captcha() {
        let registry = ResolverRegistry::new();
        let client = reqwest::Client::new();
        let ctx = ResolveCtx {
            client,
            debrid_provider: None,
            debrid_api_key: None,
            hoster_credentials: None,
        };

        let rg_url = Url::parse("https://rg.to/file/abc123xyz").unwrap();
        let res = registry.resolve(&ctx, &rg_url).await.unwrap();

        match res {
            Resolution::NeedsUser(UserAction::Captcha { page }) => {
                assert!(page.as_str().contains("rapidgator.net"));
            }
            _ => panic!("Expected NeedsUser(Captcha) resolution for rapidgator in free mode"),
        }
    }

    #[tokio::test]
    async fn test_registry_xfilesharing_free_assisted() {
        let registry = ResolverRegistry::new();
        let client = reqwest::Client::new();
        let ctx = ResolveCtx {
            client,
            debrid_provider: None,
            debrid_api_key: None,
            hoster_credentials: None,
        };

        let ddl_url = Url::parse("https://ddownload.com/xyz987654").unwrap();
        let res = registry.resolve(&ctx, &ddl_url).await.unwrap();

        match res {
            Resolution::NeedsUser(UserAction::Wait { seconds, .. }) => {
                assert_eq!(seconds, 30);
            }
            _ => panic!("Expected NeedsUser(Wait) for DDownload"),
        }
    }

    #[test]
    fn test_registry_matches_v1_8_hosters() {
        let registry = ResolverRegistry::new();
        assert!(registry.resolvers.iter().any(|r| r.id() == "mailru"));
        assert!(registry.resolvers.iter().any(|r| r.id() == "mega"));
        assert!(registry.resolvers.iter().any(|r| r.id() == "gofile"));
        assert!(registry.resolvers.iter().any(|r| r.id() == "wetransfer"));

        let mailru_url = Url::parse("https://cloud.mail.ru/public/abc/xyz").unwrap();
        assert!(registry.resolvers.iter().any(|r| r.matches(&mailru_url)));

        let mega_url = Url::parse("https://mega.nz/file/123#456").unwrap();
        assert!(registry.resolvers.iter().any(|r| r.matches(&mega_url)));

        let gofile_url = Url::parse("https://gofile.io/d/abc123xyz").unwrap();
        assert!(registry.resolvers.iter().any(|r| r.matches(&gofile_url)));

        let wt_url = Url::parse("https://wetransfer.com/downloads/123/456").unwrap();
        assert!(registry.resolvers.iter().any(|r| r.matches(&wt_url)));
    }
}
