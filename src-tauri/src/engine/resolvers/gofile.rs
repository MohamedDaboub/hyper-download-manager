use async_trait::async_trait;
use reqwest::header::{HeaderMap, HeaderValue, AUTHORIZATION, COOKIE};
use serde::Deserialize;
use url::Url;

use super::traits::{DirectLink, Resolution, ResolveCtx, ResolveError, Resolver};
use crate::engine::analyzer::sanitize_filename;

pub struct GofileResolver;

#[derive(Deserialize)]
#[allow(dead_code)]
struct GofileAccountResponse {
    status: Option<String>,
    data: Option<GofileAccountData>,
}

#[derive(Deserialize)]
struct GofileAccountData {
    token: Option<String>,
}

#[derive(Deserialize)]
struct GofileContentResponse {
    status: Option<String>,
    data: Option<GofileContentData>,
}

#[derive(Deserialize)]
#[allow(dead_code)]
struct GofileContentData {
    name: Option<String>,
    size: Option<u64>,
    link: Option<String>,
    #[serde(rename = "type")]
    content_type: Option<String>,
    children: Option<serde_json::Value>,
}

pub fn extract_gofile_content_id(url: &Url) -> Option<String> {
    let path = url.path();
    // Handles /d/{id} or /{id}
    let segments: Vec<&str> = path.split('/').filter(|s| !s.is_empty()).collect();
    if segments.is_empty() {
        return None;
    }
    if segments[0] == "d" && segments.len() >= 2 {
        Some(segments[1].to_string())
    } else if segments.len() == 1 && segments[0].len() >= 4 {
        Some(segments[0].to_string())
    } else {
        None
    }
}

#[async_trait]
impl Resolver for GofileResolver {
    fn id(&self) -> &'static str {
        "gofile"
    }

    fn matches(&self, url: &Url) -> bool {
        url.host_str()
            .map(|h| h.ends_with("gofile.io"))
            .unwrap_or(false)
    }

    async fn resolve(&self, ctx: &ResolveCtx, url: &Url) -> Result<Resolution, ResolveError> {
        let content_id = match extract_gofile_content_id(url) {
            Some(id) => id,
            None => {
                // If it's already a direct CDN download link
                if url.path().contains("/download/") || url.host_str().map(|h| h.starts_with("srv-")).unwrap_or(false) {
                    return Ok(Resolution::Ready(DirectLink {
                        url: url.clone(),
                        headers: HeaderMap::new(),
                        filename: None,
                        size: None,
                        max_connections: 8,
                        expires_at: None,
                        ip_bound: false,
                        resolver_id: "gofile",
                    }));
                }
                return Err(ResolveError::Other("Format d'URL GoFile non reconnu (attendu: gofile.io/d/{id})".to_string()));
            }
        };

        // 1. Obtain a guest token if no credentials/token provided
        let token = if let Some(ref hoster_token) = ctx.hoster_credentials.as_ref().and_then(|h| h.gofile_token.clone()) {
            hoster_token.clone()
        } else {
            // Request guest account token from official GoFile API
            let acc_res = ctx
                .client
                .post("https://api.gofile.io/accounts")
                .send()
                .await?;

            if !acc_res.status().is_success() {
                return Err(ResolveError::Other(format!(
                    "Échec de création du jeton invité GoFile (HTTP {})",
                    acc_res.status()
                )));
            }

            let acc_json: GofileAccountResponse = acc_res.json().await.map_err(|e| {
                ResolveError::Other(format!("Réponse JSON compte GoFile invalide: {}", e))
            })?;

            acc_json
                .data
                .and_then(|d| d.token)
                .ok_or_else(|| ResolveError::Other("Jeton invité GoFile absent de la réponse API".to_string()))?
        };

        // 2. Fetch content metadata
        let content_api = format!("https://api.gofile.io/contents/{}", content_id);
        let content_res = ctx
            .client
            .get(&content_api)
            .header(AUTHORIZATION, format!("Bearer {}", token))
            .send()
            .await?;

        if !content_res.status().is_success() {
            if content_res.status().as_u16() == 404 {
                return Err(ResolveError::FileRemoved);
            }
            return Err(ResolveError::Other(format!(
                "Erreur lors de la récupération du contenu GoFile (HTTP {})",
                content_res.status()
            )));
        }

        let content_json: GofileContentResponse = content_res.json().await.map_err(|e| {
            ResolveError::Other(format!("Réponse JSON contenu GoFile invalide: {}", e))
        })?;

        if let Some(status_str) = content_json.status.as_deref() {
            if status_str.contains("notFound") || status_str.contains("error-notFound") {
                return Err(ResolveError::FileRemoved);
            }
            if status_str.contains("passwordRequired") {
                return Err(ResolveError::Other("Fichier GoFile protégé par mot de passe non supporté".to_string()));
            }
        }

        let data = content_json
            .data
            .ok_or_else(|| ResolveError::Other("Données GoFile introuvables".to_string()))?;

        // 3. Extract direct download link and file metadata
        let mut download_link = data.link;
        let mut filename = data.name.map(|n| sanitize_filename(&n));
        let mut file_size = data.size;

        // If data is a folder with children, extract the first downloadable child
        if download_link.is_none() {
            if let Some(children_val) = data.children {
                if let Some(obj) = children_val.as_object() {
                    for (_child_id, child_info) in obj {
                        if let Some(c_link) = child_info.get("link").and_then(|v| v.as_str()) {
                            download_link = Some(c_link.to_string());
                            if let Some(c_name) = child_info.get("name").and_then(|v| v.as_str()) {
                                filename = Some(sanitize_filename(c_name));
                            }
                            if let Some(c_size) = child_info.get("size").and_then(|v| v.as_u64()) {
                                file_size = Some(c_size);
                            }
                            break;
                        }
                    }
                }
            }
        }

        let direct_str = download_link
            .ok_or_else(|| ResolveError::Other("Aucun lien de téléchargement direct trouvé pour ce contenu GoFile".to_string()))?;

        let parsed_direct = Url::parse(&direct_str)
            .map_err(|e| ResolveError::Other(format!("URL de téléchargement direct GoFile invalide: {}", e)))?;

        let mut headers = HeaderMap::new();
        if let Ok(cookie_val) = HeaderValue::from_str(&format!("accountToken={}", token)) {
            headers.insert(COOKIE, cookie_val);
        }
        if let Ok(auth_val) = HeaderValue::from_str(&format!("Bearer {}", token)) {
            headers.insert(AUTHORIZATION, auth_val);
        }

        Ok(Resolution::Ready(DirectLink {
            url: parsed_direct,
            headers,
            filename,
            size: file_size,
            max_connections: 8,
            expires_at: None,
            ip_bound: false,
            resolver_id: "gofile",
        }))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_extract_gofile_content_id() {
        let u1 = Url::parse("https://gofile.io/d/AbC123").unwrap();
        assert_eq!(extract_gofile_content_id(&u1), Some("AbC123".to_string()));

        let u2 = Url::parse("https://gofile.io/d/xyz987/").unwrap();
        assert_eq!(extract_gofile_content_id(&u2), Some("xyz987".to_string()));

        let u3 = Url::parse("https://gofile.io/test1234").unwrap();
        assert_eq!(extract_gofile_content_id(&u3), Some("test1234".to_string()));

        let u4 = Url::parse("https://example.com/d/AbC123").unwrap();
        assert_eq!(extract_gofile_content_id(&u4), Some("AbC123".to_string()));
    }

    #[test]
    fn test_gofile_matches() {
        let resolver = GofileResolver;
        assert!(resolver.matches(&Url::parse("https://gofile.io/d/12345").unwrap()));
        assert!(resolver.matches(&Url::parse("https://srv-store1.gofile.io/download/web/abc").unwrap()));
        assert!(!resolver.matches(&Url::parse("https://mega.nz/file/123").unwrap()));
    }
}
