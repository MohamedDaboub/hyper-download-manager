use std::fs::File;
use std::io::{self, Read};
use std::path::Path;
use sha2::{Digest, Sha256};

#[derive(Debug, thiserror::Error)]
pub enum HasherError {
    #[error("Erreur d'accès au fichier : {0}")]
    Io(#[from] io::Error),
    #[error("Empreinte SHA-256 invalide : doit comporter exactement 64 caractères hexadécimaux")]
    InvalidHashFormat,
}

/// Validates whether a string is a 64-character hexadecimal SHA-256 checksum.
pub fn is_valid_sha256_format(hex_str: &str) -> bool {
    let trimmed = hex_str.trim();
    trimmed.len() == 64 && trimmed.chars().all(|c| c.is_ascii_hexdigit())
}

/// Computes the SHA-256 hash of a file on disk in streaming mode with bounded memory.
///
/// Uses 256KB buffer iterations so large files (e.g., 12GB+) consume virtually zero heap memory.
pub fn compute_file_sha256(path: &Path) -> Result<String, HasherError> {
    let file = File::open(path)?;
    let mut reader = std::io::BufReader::with_capacity(256 * 1024, file);
    let mut hasher = Sha256::new();
    let mut buffer = [0u8; 256 * 1024];

    loop {
        let bytes_read = reader.read(&mut buffer)?;
        if bytes_read == 0 {
            break;
        }
        hasher.update(&buffer[..bytes_read]);
    }

    let result = hasher.finalize();
    Ok(hex::encode(result))
}

/// Verifies whether the computed hash matches the expected hash (case-insensitive).
pub fn verify_file_sha256(path: &Path, expected_hex: &str) -> Result<(bool, String), HasherError> {
    if !is_valid_sha256_format(expected_hex) {
        return Err(HasherError::InvalidHashFormat);
    }

    let computed = compute_file_sha256(path)?;
    let matches = computed.eq_ignore_ascii_case(expected_hex.trim());
    Ok((matches, computed))
}

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;

    #[test]
    fn test_valid_sha256_format() {
        assert!(is_valid_sha256_format("e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"));
        assert!(!is_valid_sha256_format("too_short"));
        assert!(!is_valid_sha256_format("g3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855")); // non-hex 'g'
    }

    #[test]
    fn test_compute_empty_file_sha256() {
        let temp = std::env::temp_dir().join("test_sha256_empty.bin");
        File::create(&temp).unwrap();

        let hash = compute_file_sha256(&temp).unwrap();
        // SHA-256 of empty string
        assert_eq!(hash, "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");

        let _ = std::fs::remove_file(&temp);
    }

    #[test]
    fn test_compute_and_verify_sha256() {
        let temp = std::env::temp_dir().join("test_sha256_data.bin");
        let mut file = File::create(&temp).unwrap();
        file.write_all(b"Hyper Download Manager Test Data").unwrap();

        let hash = compute_file_sha256(&temp).unwrap();
        let (matched, computed) = verify_file_sha256(&temp, &hash).unwrap();
        assert!(matched);
        assert_eq!(computed, hash);

        let (matched_fail, _) = verify_file_sha256(&temp, "0000000000000000000000000000000000000000000000000000000000000000").unwrap();
        assert!(!matched_fail);

        let _ = std::fs::remove_file(&temp);
    }
}
