use async_trait::async_trait;
use reqwest::header::HeaderMap;
use serde::{Deserialize, Serialize};
use std::time::SystemTime;
use url::Url;

#[derive(Debug, Clone, Default, Serialize, Deserialize)]
pub struct HosterCredentials {
    pub onefichier_api_key: Option<String>,
    pub rapidgator_login: Option<String>,
    pub rapidgator_password: Option<String>,
    pub turbobit_api_key: Option<String>,
    pub nitroflare_user: Option<String>,
    pub nitroflare_key: Option<String>,
    pub gofile_token: Option<String>,
}

#[derive(Debug, Clone)]
pub struct ResolveCtx {
    pub client: reqwest::Client,
    pub debrid_provider: Option<String>,
    pub debrid_api_key: Option<String>,
    pub hoster_credentials: Option<HosterCredentials>,
}

#[derive(Debug, Clone)]
pub struct DirectLink {
    pub url: Url,
    pub headers: HeaderMap,
    pub filename: Option<String>,
    pub size: Option<u64>,
    pub max_connections: u32,
    pub expires_at: Option<SystemTime>,
    pub ip_bound: bool,
    pub resolver_id: &'static str,
}

#[derive(Debug, Clone)]
pub enum Resolution {
    Ready(DirectLink),
    Many(Vec<DirectLink>),
    NeedsUser(UserAction),
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub enum UserAction {
    Captcha { page: Url },
    Login { host: String },
    Wait { seconds: u32, page: Option<Url> },
    ApiKeyMissing { provider: String },
}

#[derive(Debug, thiserror::Error)]
pub enum ResolveError {
    #[error("Ressource introuvable ou supprimée")]
    FileRemoved,
    #[error("Mot de passe requis pour débloquer ce lien")]
    PasswordRequired,
    #[error("Quota de bande passante dépassé sur cet hébergeur")]
    QuotaExceeded,
    #[error("Compte premium requis")]
    NeedsPremium,
    #[error("La structure de la page a changé ou est incompatible")]
    SiteChanged,
    #[error("Erreur réseau : {0}")]
    Network(#[from] reqwest::Error),
    #[error("Erreur de résolveur : {0}")]
    Other(String),
}

#[async_trait]
pub trait Resolver: Send + Sync {
    /// Identifiant unique stable du résolveur, ex: "gdrive", "swisstransfer"
    fn id(&self) -> &'static str;

    /// Ce résolveur gère-t-il cette URL (domaines et alias pris en compte) ?
    fn matches(&self, url: &Url) -> bool;

    /// Transforme l'URL de page ou d'entrée en lien direct haute vitesse.
    async fn resolve(&self, ctx: &ResolveCtx, url: &Url) -> Result<Resolution, ResolveError>;
}
