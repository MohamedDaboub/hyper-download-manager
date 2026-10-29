use std::collections::HashMap;
use async_trait::async_trait;
use ed25519_dalek::{Signature, SigningKey, VerifyingKey};
use reqwest::header::{HeaderMap, HeaderName, HeaderValue};
use serde::{Deserialize, Serialize};
use url::Url;

use super::traits::{DirectLink, Resolution, ResolveCtx, ResolveError, Resolver};

pub const HDM_DECLARATIVE_RULES_PUBLIC_KEY: &str =
    "a8e4f16b2512d7f879ab3016489bb2df63b469448834d8ef58c234a946b2e312";

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct DeclarativeRule {
    pub id: String,
    pub name: String,
    pub host_patterns: Vec<String>,
    pub url_pattern: String,
    pub direct_download_url_template: Option<String>,
    pub max_streams: usize,
    pub custom_headers: HashMap<String, String>,
    pub enabled: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SignedDeclarativeRulesManifest {
    pub version: u64,
    pub published_at: String,
    pub rules: Vec<DeclarativeRule>,
    pub public_key: String,
    pub signature: String,
}

/// Verifies that a declarative rules manifest was cryptographically signed by the official author's Ed25519 key.
pub fn verify_declarative_rules_manifest(
    manifest: &SignedDeclarativeRulesManifest,
    expected_public_key_hex: Option<&str>,
) -> Result<bool, String> {
    let expected_key = expected_public_key_hex.unwrap_or(HDM_DECLARATIVE_RULES_PUBLIC_KEY);

    if !manifest.public_key.eq_ignore_ascii_case(expected_key) {
        return Err(format!(
            "Clé publique non reconnue (attendu: {}, reçu: {})",
            expected_key, manifest.public_key
        ));
    }

    let pub_key_bytes = hex::decode(&manifest.public_key)
        .map_err(|e| format!("Format hex de clé publique invalide : {}", e))?;
    let pub_key_arr: [u8; 32] = pub_key_bytes
        .try_into()
        .map_err(|_| "La clé publique Ed25519 doit comporter 32 octets".to_string())?;
    let verifying_key = VerifyingKey::from_bytes(&pub_key_arr)
        .map_err(|e| format!("Format de clé publique Ed25519 invalide : {}", e))?;

    let sig_bytes = hex::decode(&manifest.signature)
        .map_err(|e| format!("Format hex de signature invalide : {}", e))?;
    let sig_arr: [u8; 64] = sig_bytes
        .try_into()
        .map_err(|_| "La signature Ed25519 doit comporter 64 octets".to_string())?;
    let signature = Signature::from_bytes(&sig_arr);

    // Canonical payload format: "HDM_RULES_V1|{version}|{published_at}|{rules_count}"
    let canonical_payload = format!(
        "HDM_RULES_V1|{}|{}|{}",
        manifest.version,
        manifest.published_at,
        manifest.rules.len()
    );

    match verifying_key.verify_strict(canonical_payload.as_bytes(), &signature) {
        Ok(_) => Ok(true),
        Err(e) => Err(format!("Échec de vérification cryptographique Ed25519 : {}", e)),
    }
}

/// Helper that signs a declarative rules manifest with an Ed25519 signing key.
pub fn sign_declarative_rules_manifest(
    signing_key_bytes: &[u8; 32],
    version: u64,
    published_at: &str,
    rules: Vec<DeclarativeRule>,
) -> SignedDeclarativeRulesManifest {
    use ed25519_dalek::Signer;

    let signing_key = SigningKey::from_bytes(signing_key_bytes);
    let verifying_key = signing_key.verifying_key();

    let canonical_payload = format!("HDM_RULES_V1|{}|{}|{}", version, published_at, rules.len());
    let signature = signing_key.sign(canonical_payload.as_bytes());

    SignedDeclarativeRulesManifest {
        version,
        published_at: published_at.to_string(),
        rules,
        public_key: hex::encode(verifying_key.to_bytes()),
        signature: hex::encode(signature.to_bytes()),
    }
}

/// Resolver implementing dynamic declarative rules hot-loaded at runtime.
pub struct DeclarativeResolver {
    rules: Vec<DeclarativeRule>,
}

impl DeclarativeResolver {
    pub fn new() -> Self {
        Self { rules: Vec::new() }
    }

    pub fn with_rules(rules: Vec<DeclarativeRule>) -> Self {
        Self { rules }
    }

    pub fn add_rule(&mut self, rule: DeclarativeRule) {
        self.rules.retain(|r| r.id != rule.id);
        self.rules.push(rule);
    }

    pub fn set_rules(&mut self, rules: Vec<DeclarativeRule>) {
        self.rules = rules;
    }

    pub fn get_rules(&self) -> &[DeclarativeRule] {
        &self.rules
    }

    fn find_matching_rule(&self, url: &Url) -> Option<&DeclarativeRule> {
        let host = url.host_str()?.to_lowercase();
        let url_str = url.as_str();

        self.rules.iter().find(|rule| {
            if !rule.enabled {
                return false;
            }

            let matches_host = rule.host_patterns.iter().any(|pattern| {
                let p_lower = pattern.to_lowercase();
                host == p_lower || host.ends_with(&format!(".{}", p_lower))
            });

            if !matches_host {
                return false;
            }

            if rule.url_pattern.is_empty() || rule.url_pattern == "*" {
                return true;
            }

            url_str.contains(&rule.url_pattern)
        })
    }
}

#[async_trait]
impl Resolver for DeclarativeResolver {
    fn id(&self) -> &'static str {
        "DECLARATIVE_RULES"
    }

    fn matches(&self, url: &Url) -> bool {
        self.find_matching_rule(url).is_some()
    }

    async fn resolve(&self, _ctx: &ResolveCtx, url: &Url) -> Result<Resolution, ResolveError> {
        let rule = self.find_matching_rule(url).ok_or_else(|| {
            ResolveError::Other("Aucune règle déclarative active ne correspond à cette URL".to_string())
        })?;

        let direct_url_str = if let Some(ref tmpl) = rule.direct_download_url_template {
            tmpl.replace("{URL}", url.as_str())
        } else {
            url.to_string()
        };

        let parsed_direct_url = Url::parse(&direct_url_str)
            .map_err(|e| ResolveError::Other(format!("URL de téléchargement direct invalide : {}", e)))?;

        let mut headers = HeaderMap::new();
        for (k, v) in &rule.custom_headers {
            if let (Ok(hname), Ok(hval)) = (HeaderName::from_bytes(k.as_bytes()), HeaderValue::from_str(v)) {
                headers.insert(hname, hval);
            }
        }

        Ok(Resolution::Ready(DirectLink {
            url: parsed_direct_url,
            headers,
            filename: None,
            size: None,
            max_connections: rule.max_streams as u32,
            expires_at: None,
            ip_bound: false,
            resolver_id: "DECLARATIVE_RULES",
        }))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_sign_and_verify_declarative_rules() {
        let seed = [99u8; 32];
        let signing_key = SigningKey::from_bytes(&seed);
        let pub_key_hex = hex::encode(signing_key.verifying_key().to_bytes());

        let rules = vec![
            DeclarativeRule {
                id: "test-cdn".to_string(),
                name: "Test CDN Mirror".to_string(),
                host_patterns: vec!["cdn.example.org".to_string()],
                url_pattern: "/get/".to_string(),
                direct_download_url_template: Some("https://cdn.example.org/download/{URL}".to_string()),
                max_streams: 8,
                custom_headers: HashMap::new(),
                enabled: true,
            },
        ];

        let manifest = sign_declarative_rules_manifest(&seed, 1, "2026-10-29", rules);
        let is_valid = verify_declarative_rules_manifest(&manifest, Some(&pub_key_hex))
            .expect("Verification should succeed");
        assert!(is_valid);
    }

    #[test]
    fn test_declarative_resolver_matching_and_resolution() {
        let rule = DeclarativeRule {
            id: "mirror-test".to_string(),
            name: "Mirror Test".to_string(),
            host_patterns: vec!["fastcdn.io".to_string()],
            url_pattern: "/file/".to_string(),
            direct_download_url_template: None,
            max_streams: 16,
            custom_headers: HashMap::from([("X-App-Client".to_string(), "HDM-1.14".to_string())]),
            enabled: true,
        };

        let resolver = DeclarativeResolver::with_rules(vec![rule]);

        let target_url = Url::parse("https://fastcdn.io/file/sample123").unwrap();
        assert!(resolver.matches(&target_url));

        let non_matching_url = Url::parse("https://othercdn.io/file/sample123").unwrap();
        assert!(!resolver.matches(&non_matching_url));
    }
}
