use async_trait::async_trait;
use base64::engine::general_purpose::URL_SAFE_NO_PAD;
use base64::Engine;
use reqwest::header::HeaderMap;
use serde::Deserialize;
use url::Url;

use super::traits::{DirectLink, Resolution, ResolveCtx, ResolveError, Resolver};
use crate::engine::analyzer::sanitize_filename;

pub struct MegaResolver;

#[derive(Deserialize)]
struct MegaApiResponseItem {
    s: Option<u64>,
    at: Option<String>,
    g: Option<String>,
}

#[derive(Deserialize)]
struct MegaFileAttributes {
    n: Option<String>,
}

/// Decodes base64url string with Mega format (padding omitted, - and _ chars)
pub fn mega_base64_decode(input: &str) -> Result<Vec<u8>, String> {
    let clean = input.trim().trim_end_matches('=');
    // If len % 4 != 0, URL_SAFE_NO_PAD handles it or we can pad if needed
    URL_SAFE_NO_PAD
        .decode(clean)
        .or_else(|_| {
            let padded = match clean.len() % 4 {
                2 => format!("{}==", clean),
                3 => format!("{}=", clean),
                _ => clean.to_string(),
            };
            base64::engine::general_purpose::URL_SAFE.decode(padded)
        })
        .map_err(|e| format!("Base64url decode error: {}", e))
}

/// Parses Mega file key into 128-bit AES key and IV
/// Mega file key is 32 bytes (8 x u32 words): [k0..k7]
/// aes_key = [k0^k4, k1^k5, k2^k6, k3^k7] (16 bytes)
/// iv = [k4, k5, 0, 0] (16 bytes)
pub fn parse_mega_key(key_bytes: &[u8]) -> Result<([u8; 16], [u8; 16]), String> {
    if key_bytes.len() != 32 {
        return Err(format!("Invalid Mega key length: expected 32 bytes, got {}", key_bytes.len()));
    }

    let mut words = [0u32; 8];
    for i in 0..8 {
        let chunk = &key_bytes[i * 4..(i + 1) * 4];
        words[i] = u32::from_be_bytes([chunk[0], chunk[1], chunk[2], chunk[3]]);
    }

    let mut key_128 = [0u8; 16];
    for i in 0..4 {
        let word = words[i] ^ words[i + 4];
        let bytes = word.to_be_bytes();
        key_128[i * 4..(i + 1) * 4].copy_from_slice(&bytes);
    }

    let mut iv = [0u8; 16];
    let k4_bytes = words[4].to_be_bytes();
    let k5_bytes = words[5].to_be_bytes();
    iv[0..4].copy_from_slice(&k4_bytes);
    iv[4..8].copy_from_slice(&k5_bytes);
    // iv[8..16] remains 0 for CTR initial counter

    Ok((key_128, iv))
}

/// Decrypts Mega attributes string `at` using AES-128-CBC with zero IV
pub fn decrypt_mega_attributes(at_base64: &str, aes_key: &[u8; 16]) -> Option<String> {
    use aes::cipher::{BlockCipherDecrypt, KeyInit};
    use aes::Aes128;

    let raw_bytes = mega_base64_decode(at_base64).ok()?;
    if raw_bytes.is_empty() || raw_bytes.len() % 16 != 0 {
        return None;
    }

    let cipher = Aes128::new(aes_key.into());
    let mut prev_block = [0u8; 16];
    let mut decrypted = Vec::with_capacity(raw_bytes.len());

    for chunk in raw_bytes.chunks_exact(16) {
        let mut block = match aes::Block::try_from(chunk) {
            Ok(b) => b,
            Err(_) => return None,
        };
        cipher.decrypt_block(&mut block);
        for j in 0..16 {
            block[j] ^= prev_block[j];
        }
        decrypted.extend_from_slice(&block);
        prev_block.copy_from_slice(chunk);
    }

    // Mega attributes start with prefix "MEGA{"
    let text = String::from_utf8_lossy(&decrypted);
    if let Some(pos) = text.find("MEGA{") {
        let json_part = &text[pos + 4..];
        if let Some(end_brace) = json_part.rfind('}') {
            let valid_json = &json_part[..=end_brace];
            if let Ok(attrs) = serde_json::from_str::<MegaFileAttributes>(valid_json) {
                return attrs.n.map(|n| sanitize_filename(&n));
            }
        }
    }

    None
}

/// Extracts file_id and file_key from Mega URLs
pub fn extract_mega_file_info(url: &Url) -> Option<(String, String)> {
    let raw = url.as_str();

    // 1. Modern pattern: https://mega.nz/file/{file_id}#{file_key}
    if let Some(pos) = raw.find("/file/") {
        let after_file = &raw[pos + 6..];
        if let Some(hash_pos) = after_file.find('#') {
            let file_id = &after_file[..hash_pos];
            let file_key = &after_file[hash_pos + 1..];
            if !file_id.is_empty() && !file_key.is_empty() {
                return Some((file_id.to_string(), file_key.to_string()));
            }
        }
    }

    // 2. Legacy pattern: https://mega.co.nz/#!{file_id}!{file_key}
    if let Some(pos) = raw.find("#!") {
        let after_hash = &raw[pos + 2..];
        let parts: Vec<&str> = after_hash.split('!').collect();
        if parts.len() >= 2 && !parts[0].is_empty() && !parts[1].is_empty() {
            return Some((parts[0].to_string(), parts[1].to_string()));
        }
    }

    None
}

#[async_trait]
impl Resolver for MegaResolver {
    fn id(&self) -> &'static str {
        "mega"
    }

    fn matches(&self, url: &Url) -> bool {
        url.host_str()
            .map(|h| h.ends_with("mega.nz") || h.ends_with("mega.co.nz") || h.ends_with("userstorage.mega.co.nz"))
            .unwrap_or(false)
    }

    async fn resolve(&self, ctx: &ResolveCtx, url: &Url) -> Result<Resolution, ResolveError> {
        let (file_id, file_key_str) = match extract_mega_file_info(url) {
            Some(info) => info,
            None => {
                // If it's already a direct CDN storage link (gfs*.userstorage.mega.co.nz/dl/...)
                if url.host_str().map(|h| h.contains("userstorage.mega.co.nz")).unwrap_or(false) {
                    return Ok(Resolution::Ready(DirectLink {
                        url: url.clone(),
                        headers: HeaderMap::new(),
                        filename: None,
                        size: None,
                        max_connections: 8,
                        expires_at: None,
                        ip_bound: false,
                        resolver_id: "mega",
                    }));
                }
                return Err(ResolveError::Other(
                    "Lien Mega non reconnu (attendu: mega.nz/file/{id}#{key} ou mega.co.nz/#!{id}!{key})".to_string(),
                ));
            }
        };

        // Parse key
        let key_bytes = mega_base64_decode(&file_key_str)
            .map_err(|e| ResolveError::Other(format!("Clé de déchiffrement Mega invalide : {}", e)))?;
        let (aes_key, _iv) = parse_mega_key(&key_bytes)
            .map_err(|e| ResolveError::Other(format!("Structure de clé Mega invalide : {}", e)))?;

        // Query Mega Client Server API
        let api_url = "https://g.api.mega.co.nz/cs";
        let req_body = serde_json::json!([
            {
                "a": "g",
                "g": 1,
                "p": file_id
            }
        ]);

        let res = ctx
            .client
            .post(api_url)
            .json(&req_body)
            .send()
            .await?;

        if !res.status().is_success() {
            return Err(ResolveError::Other(format!(
                "Erreur de communication API Mega (HTTP {})",
                res.status()
            )));
        }

        let resp_val: serde_json::Value = res.json().await.map_err(|e| {
            ResolveError::Other(format!("Réponse JSON API Mega invalide : {}", e))
        })?;

        // Check if Mega returned an error integer (e.g. [-9] for not found, [-16] or [-17] for over quota)
        if let Some(arr) = resp_val.as_array() {
            if let Some(first) = arr.first() {
                if let Some(err_code) = first.as_i64() {
                    match err_code {
                        -9 => return Err(ResolveError::FileRemoved),
                        -16 | -17 => return Err(ResolveError::QuotaExceeded),
                        _ => {
                            return Err(ResolveError::Other(format!(
                                "L'API Mega a retourné l'erreur code {}",
                                err_code
                            )))
                        }
                    }
                }
            }
        }

        let items: Vec<MegaApiResponseItem> = serde_json::from_value(resp_val).map_err(|e| {
            ResolveError::Other(format!("Impossible d'interpréter les métadonnées Mega : {}", e))
        })?;

        let first_item = items
            .into_iter()
            .next()
            .ok_or_else(|| ResolveError::Other("Réponse vide reçue de l'API Mega".to_string()))?;

        let direct_str = first_item
            .g
            .ok_or_else(|| ResolveError::Other("Lien CDN Mega direct manquant dans la réponse".to_string()))?;

        let parsed_direct = Url::parse(&direct_str)
            .map_err(|e| ResolveError::Other(format!("URL CDN Mega direct invalide : {}", e)))?;

        // Decrypt attributes to discover the original filename
        let filename = if let Some(ref at_str) = first_item.at {
            decrypt_mega_attributes(at_str, &aes_key)
        } else {
            None
        };

        Ok(Resolution::Ready(DirectLink {
            url: parsed_direct,
            headers: HeaderMap::new(),
            filename,
            size: first_item.s,
            max_connections: 8,
            expires_at: None,
            ip_bound: false,
            resolver_id: "mega",
        }))
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_extract_mega_file_info() {
        let u1 = Url::parse("https://mega.nz/file/sampleId#sampleKey123456789012345678901234567890123").unwrap();
        assert_eq!(
            extract_mega_file_info(&u1),
            Some(("sampleId".to_string(), "sampleKey123456789012345678901234567890123".to_string()))
        );

        let u2 = Url::parse("https://mega.co.nz/#!legacyId!legacyKeyABCDEF").unwrap();
        assert_eq!(
            extract_mega_file_info(&u2),
            Some(("legacyId".to_string(), "legacyKeyABCDEF".to_string()))
        );

        let u3 = Url::parse("https://mega.nz/about").unwrap();
        assert_eq!(extract_mega_file_info(&u3), None);
    }

    #[test]
    fn test_mega_matches() {
        let resolver = MegaResolver;
        assert!(resolver.matches(&Url::parse("https://mega.nz/file/123#456").unwrap()));
        assert!(resolver.matches(&Url::parse("https://mega.co.nz/#!123!456").unwrap()));
        assert!(resolver.matches(&Url::parse("https://gfs270n135.userstorage.mega.co.nz/dl/abc").unwrap()));
        assert!(!resolver.matches(&Url::parse("https://gofile.io/d/123").unwrap()));
    }

    #[test]
    fn test_parse_mega_key() {
        let raw = [1u8; 32];
        let res = parse_mega_key(&raw);
        assert!(res.is_ok());
        let (key, iv) = res.unwrap();
        // Since words 0..3 are identical to words 4..7, XOR yields 0
        assert_eq!(key, [0u8; 16]);
        assert_ne!(iv[0..8], [0u8; 8]);
    }
}
