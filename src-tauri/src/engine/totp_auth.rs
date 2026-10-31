use hmac::{Hmac, Mac};
use rand::{rngs::OsRng, Rng, RngCore};
use serde::{Deserialize, Serialize};
use sha1::Sha1;

type HmacSha1 = Hmac<Sha1>;

const BASE32_ALPHABET: &[u8; 32] = b"ABCDEFGHIJKLMNOPQRSTUVWXYZ234567";

/// Base32 encoding conforming to RFC 4648
pub fn base32_encode(data: &[u8]) -> String {
    let mut result = String::new();
    let mut buffer: u32 = 0;
    let mut bits_in_buffer = 0;

    for &byte in data {
        buffer = (buffer << 8) | (byte as u32);
        bits_in_buffer += 8;
        while bits_in_buffer >= 5 {
            bits_in_buffer -= 5;
            let index = ((buffer >> bits_in_buffer) & 0x1f) as usize;
            result.push(BASE32_ALPHABET[index] as char);
        }
    }

    if bits_in_buffer > 0 {
        let index = ((buffer << (5 - bits_in_buffer)) & 0x1f) as usize;
        result.push(BASE32_ALPHABET[index] as char);
    }

    result
}

/// Base32 decoding conforming to RFC 4648 (case-insensitive, ignores spaces/dashes)
pub fn base32_decode(s: &str) -> Result<Vec<u8>, String> {
    let mut clean = String::new();
    for c in s.chars() {
        if c == ' ' || c == '-' || c == '=' {
            continue;
        }
        clean.push(c.to_ascii_uppercase());
    }

    let mut result = Vec::new();
    let mut buffer: u32 = 0;
    let mut bits_in_buffer = 0;

    for c in clean.chars() {
        let val = match c {
            'A'..='Z' => (c as u8 - b'A') as u32,
            '2'..='7' => (c as u8 - b'2' + 26) as u32,
            _ => return Err(format!("Caractère Base32 invalide: '{}'", c)),
        };

        buffer = (buffer << 5) | val;
        bits_in_buffer += 5;

        if bits_in_buffer >= 8 {
            bits_in_buffer -= 8;
            result.push(((buffer >> bits_in_buffer) & 0xff) as u8);
        }
    }

    Ok(result)
}

/// Generates a cryptographically strong 160-bit (20 bytes) Base32 secret for TOTP
pub fn generate_totp_secret() -> String {
    let mut bytes = [0u8; 20];
    OsRng.fill_bytes(&mut bytes);
    base32_encode(&bytes)
}

/// Generates standard 8-character backup recovery codes formatted as `XXXX-XXXX`
pub fn generate_backup_codes(count: usize) -> Vec<String> {
    const CHARSET: &[u8] = b"23456789ABCDEFGHJKLMNPQRSTUVWXYZ";
    let mut rng = rand::thread_rng();
    let mut codes = Vec::with_capacity(count);

    for _ in 0..count {
        let part1: String = (0..4).map(|_| CHARSET[rng.gen_range(0..CHARSET.len())] as char).collect();
        let part2: String = (0..4).map(|_| CHARSET[rng.gen_range(0..CHARSET.len())] as char).collect();
        codes.push(format!("{}-{}", part1, part2));
    }
    codes
}

/// Computes RFC 6238 TOTP 6-digit code for a given timestamp and key
pub fn compute_totp(key_bytes: &[u8], unix_timestamp: u64, step_seconds: u64) -> Result<String, String> {
    let counter = unix_timestamp / step_seconds;
    let counter_bytes = counter.to_be_bytes();

    let mut mac = HmacSha1::new_from_slice(key_bytes)
        .map_err(|e| format!("Erreur initialisation HMAC-SHA1: {}", e))?;
    mac.update(&counter_bytes);
    let digest = mac.finalize().into_bytes();

    // RFC 6238 / RFC 4226 Dynamic Truncation
    let offset = (digest[19] & 0x0f) as usize;
    let binary_code = ((digest[offset] as u32 & 0x7f) << 24)
        | ((digest[offset + 1] as u32 & 0xff) << 16)
        | ((digest[offset + 2] as u32 & 0xff) << 8)
        | (digest[offset + 3] as u32 & 0xff);

    let code = binary_code % 1_000_000;
    Ok(format!("{:06}", code))
}

/// Verifies a 6-digit TOTP code against a Base32 secret with drift window (±1 window = 30s)
pub fn verify_totp_code(secret_base32: &str, code: &str, unix_timestamp: u64, drift_windows: i64) -> bool {
    let key_bytes = match base32_decode(secret_base32) {
        Ok(k) => k,
        Err(_) => return false,
    };

    let step: i64 = 30;
    let current_step = (unix_timestamp as i64) / step;

    for offset in -drift_windows..=drift_windows {
        let check_time = (current_step + offset) * step;
        if check_time >= 0 {
            if let Ok(expected_code) = compute_totp(&key_bytes, check_time as u64, 30) {
                if expected_code == code.trim() {
                    return true;
                }
            }
        }
    }

    false
}

/// Formats the standard `otpauth://totp/...` URI for authenticator apps
pub fn build_otpauth_uri(account_name: &str, issuer: &str, secret_base32: &str) -> String {
    format!(
        "otpauth://totp/{}:{}?secret={}&issuer={}&algorithm=SHA1&digits=6&period=30",
        issuer, account_name, secret_base32, issuer
    )
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TotpAuthConfig {
    pub enabled: bool,
    pub secret: String,
    pub backup_codes: Vec<String>,
    pub created_at: String,
    pub last_verified_at: Option<String>,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TotpStatusDto {
    pub enabled: bool,
    pub created_at: Option<String>,
    pub last_verified_at: Option<String>,
    pub backup_codes_count: usize,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct TotpSetupPayload {
    pub secret: String,
    pub otpauth_uri: String,
    pub backup_codes: Vec<String>,
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_base32_roundtrip() {
        let original = b"Hyper Download Manager 2026 Secured";
        let encoded = base32_encode(original);
        let decoded = base32_decode(&encoded).expect("Base32 decoding should succeed");
        assert_eq!(original.to_vec(), decoded);
    }

    #[test]
    fn test_rfc6238_standard_vectors() {
        // RFC 6238 Appendix B test vectors for SHA1
        // Secret is ASCII "12345678901234567890" (20 bytes)
        let secret = b"12345678901234567890";

        // T = 59 -> TOTP = 287082
        assert_eq!(compute_totp(secret, 59, 30).unwrap(), "287082");

        // T = 1111111109 -> TOTP = 081804
        assert_eq!(compute_totp(secret, 1111111109, 30).unwrap(), "081804");

        // T = 1111111111 -> TOTP = 050471
        assert_eq!(compute_totp(secret, 1111111111, 30).unwrap(), "050471");

        // T = 1234567890 -> TOTP = 005924
        assert_eq!(compute_totp(secret, 1234567890, 30).unwrap(), "005924");

        // T = 2000000000 -> TOTP = 279037
        assert_eq!(compute_totp(secret, 2000000000, 30).unwrap(), "279037");
    }

    #[test]
    fn test_totp_verify_with_drift() {
        let secret_bytes = b"12345678901234567890";
        let b32_secret = base32_encode(secret_bytes);

        // At t=1000s, code generated for t=980s (same step 32) should match
        let code = compute_totp(secret_bytes, 1000, 30).unwrap();
        assert!(verify_totp_code(&b32_secret, &code, 1000, 1));
        // Previous window (t = 970s) should also pass with drift=1
        assert!(verify_totp_code(&b32_secret, &code, 1030, 1));
        // Invalid code should fail
        assert!(!verify_totp_code(&b32_secret, "000000", 1000, 1));
    }

    #[test]
    fn test_backup_codes_generation() {
        let codes = generate_backup_codes(5);
        assert_eq!(codes.len(), 5);
        for code in codes {
            assert_eq!(code.len(), 9); // XXXX-XXXX
            assert!(code.contains('-'));
        }
    }
}
