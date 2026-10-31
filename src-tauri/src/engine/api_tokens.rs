use rand::RngCore;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "lowercase")]
pub enum ApiScope {
    Read,
    Add,
    Admin,
}

impl ApiScope {
    pub fn as_str(&self) -> &'static str {
        match self {
            ApiScope::Read => "read",
            ApiScope::Add => "add",
            ApiScope::Admin => "admin",
        }
    }

    pub fn from_str(s: &str) -> Option<Self> {
        match s.to_ascii_lowercase().as_str() {
            "read" | "readonly" => Some(ApiScope::Read),
            "add" | "addonly" => Some(ApiScope::Add),
            "admin" | "full" => Some(ApiScope::Admin),
            _ => None,
        }
    }

    pub fn permits(&self, required: ApiScope) -> bool {
        match self {
            ApiScope::Admin => true,
            ApiScope::Add => matches!(required, ApiScope::Add | ApiScope::Read),
            ApiScope::Read => matches!(required, ApiScope::Read),
        }
    }
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ApiTokenDto {
    pub id: String,
    pub name: String,
    pub token_prefix: String,
    pub scope: String,
    pub created_at: String,
    pub expires_at: Option<String>,
    pub last_used_at: Option<String>,
    pub revoked: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct CreatedTokenResponse {
    pub token: ApiTokenDto,
    pub raw_token: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct AuditLogEntry {
    pub id: String,
    pub timestamp: String,
    pub event: String,
    pub ip: String,
    pub details: String,
}

/// Generates a new API token pair: (raw_secret_token, prefix, sha256_hash)
pub fn generate_scoped_token(scope: ApiScope) -> (String, String, String) {
    let mut random_bytes = [0u8; 16];
    rand::rngs::OsRng.fill_bytes(&mut random_bytes);
    let hex_part = hex::encode(random_bytes);

    let raw_token = format!("hdm_{}_{}", scope.as_str(), hex_part);
    let prefix = format!("hdm_{}_{}...", scope.as_str(), &hex_part[..6]);

    let mut hasher = Sha256::new();
    hasher.update(raw_token.as_bytes());
    let hash = hex::encode(hasher.finalize());

    (raw_token, prefix, hash)
}

/// Computes SHA256 hash of a raw token to compare against database hash
pub fn hash_api_token(raw_token: &str) -> String {
    let mut hasher = Sha256::new();
    hasher.update(raw_token.trim().as_bytes());
    hex::encode(hasher.finalize())
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_scope_permissions() {
        assert!(ApiScope::Admin.permits(ApiScope::Admin));
        assert!(ApiScope::Admin.permits(ApiScope::Add));
        assert!(ApiScope::Admin.permits(ApiScope::Read));

        assert!(!ApiScope::Add.permits(ApiScope::Admin));
        assert!(ApiScope::Add.permits(ApiScope::Add));
        assert!(ApiScope::Add.permits(ApiScope::Read));

        assert!(!ApiScope::Read.permits(ApiScope::Admin));
        assert!(!ApiScope::Read.permits(ApiScope::Add));
        assert!(ApiScope::Read.permits(ApiScope::Read));
    }

    #[test]
    fn test_generate_token_structure() {
        let (raw, prefix, hash) = generate_scoped_token(ApiScope::Add);
        assert!(raw.starts_with("hdm_add_"));
        assert!(prefix.starts_with("hdm_add_"));
        assert_eq!(hash.len(), 64);
        assert_eq!(hash_api_token(&raw), hash);
    }
}
