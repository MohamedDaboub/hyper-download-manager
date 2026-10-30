use std::fs::File;
use std::io::{self, Read, Seek, SeekFrom};
use std::path::Path;
use base64::engine::general_purpose::STANDARD as BASE64_STANDARD;
use base64::Engine;
use ed25519_dalek::{Signature, Verifier, VerifyingKey};
use reqwest::header::HeaderMap;
use serde::{Deserialize, Serialize};
use sha2::{Digest, Sha256};

use super::types::Segment;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct DetectedChecksum {
    pub hash_hex: String,
    pub algorithm: String, // "sha256", "sha512", "md5", "crc32c"
    pub source: String,    // "RFC 9530 Repr-Digest", "RFC 3230 Digest", "x-amz-checksum-sha256", "x-goog-hash", "ETag", "SHA256SUMS"
    pub confidence: String, // "high", "medium", "low"
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SignatureInspectionResult {
    pub is_signed: bool,
    pub status: String, // "Valid", "NotSigned", "HashMismatch", "NotTrusted", "Unsupported"
    pub publisher: Option<String>,
    pub subject: Option<String>,
    pub is_trusted: bool,
    pub details: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MinisignResult {
    pub is_valid: bool,
    pub key_id: String,
    pub trusted_comment: Option<String>,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct VirusTotalReputation {
    pub is_clean: bool,
    pub malicious: u32,
    pub suspicious: u32,
    pub harmless: u32,
    pub undetected: u32,
    pub total: u32,
    pub reputation_score: i32,
    pub status: String, // "clean", "malicious", "suspicious", "unknown", "missing_api_key"
    pub permalink: Option<String>,
    pub message: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SegmentRecheckResult {
    pub total_segments: usize,
    pub valid_segments: usize,
    pub corrupted_segments: Vec<usize>,
    pub can_repair: bool,
    pub message: String,
}

// ============================================================================
// 1. DÉTECTION AUTOMATIQUE D'EMPREINTES (RFC 3230 / RFC 9530 / S3 / GCS / ETag)
// ============================================================================

/// Extracts checksum from HTTP response headers following standard RFCs:
/// - RFC 9530: `Repr-Digest: sha-256=:<base64>:`
/// - RFC 3230: `Digest: sha-256=<base64>` or `Digest: SHA-256=<base64>`
/// - AWS S3: `x-amz-checksum-sha256: <base64>`
/// - Google Cloud: `x-goog-hash: md5=<base64>, crc32c=<base64>`
/// - ETag: `"0123456789abcdef0123456789abcdef"` (pure 32-hex MD5 single-part)
pub fn extract_checksum_from_headers(headers: &HeaderMap) -> Option<DetectedChecksum> {
    // 1. RFC 9530 Repr-Digest (Highest priority standard)
    if let Some(val) = headers.get("repr-digest").and_then(|v| v.to_str().ok()) {
        if let Some(cs) = parse_rfc9530_repr_digest(val) {
            return Some(cs);
        }
    }

    // 2. RFC 3230 Digest
    if let Some(val) = headers.get("digest").and_then(|v| v.to_str().ok()) {
        if let Some(cs) = parse_rfc3230_digest(val) {
            return Some(cs);
        }
    }

    // 3. AWS S3 Checksum
    if let Some(val) = headers.get("x-amz-checksum-sha256").and_then(|v| v.to_str().ok()) {
        if let Ok(bytes) = BASE64_STANDARD.decode(val.trim()) {
            if bytes.len() == 32 {
                return Some(DetectedChecksum {
                    hash_hex: hex::encode(bytes),
                    algorithm: "sha256".to_string(),
                    source: "x-amz-checksum-sha256".to_string(),
                    confidence: "high".to_string(),
                });
            }
        }
    }

    // 4. Google Cloud Storage x-goog-hash (MD5)
    if let Some(val) = headers.get("x-goog-hash").and_then(|v| v.to_str().ok()) {
        for part in val.split(',') {
            let p = part.trim();
            if let Some(md5_b64) = p.strip_prefix("md5=") {
                if let Ok(bytes) = BASE64_STANDARD.decode(md5_b64.trim()) {
                    if bytes.len() == 16 {
                        return Some(DetectedChecksum {
                            hash_hex: hex::encode(bytes),
                            algorithm: "md5".to_string(),
                            source: "x-goog-hash (md5)".to_string(),
                            confidence: "medium".to_string(),
                        });
                    }
                }
            }
        }
    }

    // 5. ETag when exactly 32 hex chars without quotes or hyphens (S3 non-multipart MD5)
    if let Some(val) = headers.get("etag").and_then(|v| v.to_str().ok()) {
        let clean = val.trim().trim_matches('"').trim_matches('W').trim_matches('/');
        if clean.len() == 32 && !clean.contains('-') && clean.chars().all(|c| c.is_ascii_hexdigit()) {
            return Some(DetectedChecksum {
                hash_hex: clean.to_lowercase(),
                algorithm: "md5".to_string(),
                source: "ETag (MD5 simple)".to_string(),
                confidence: "low".to_string(),
            });
        }
    }

    None
}

/// Parses RFC 9530 structured field: e.g. `sha-256=:47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=:`
fn parse_rfc9530_repr_digest(header_val: &str) -> Option<DetectedChecksum> {
    for item in header_val.split(',') {
        let item = item.trim();
        let lower = item.to_ascii_lowercase();
        if lower.starts_with("sha-256=:") {
            if let Some(end) = item.strip_prefix("sha-256=:").or_else(|| item.strip_prefix("SHA-256=:")) {
                let b64 = end.trim().trim_end_matches(':').trim();
                if let Ok(bytes) = BASE64_STANDARD.decode(b64) {
                    if bytes.len() == 32 {
                        return Some(DetectedChecksum {
                            hash_hex: hex::encode(bytes),
                            algorithm: "sha256".to_string(),
                            source: "RFC 9530 Repr-Digest".to_string(),
                            confidence: "high".to_string(),
                        });
                    }
                }
            }
        } else if lower.starts_with("sha-512=:") {
            if let Some(end) = item.strip_prefix("sha-512=:").or_else(|| item.strip_prefix("SHA-512=:")) {
                let b64 = end.trim().trim_end_matches(':').trim();
                if let Ok(bytes) = BASE64_STANDARD.decode(b64) {
                    if bytes.len() == 64 {
                        return Some(DetectedChecksum {
                            hash_hex: hex::encode(bytes),
                            algorithm: "sha512".to_string(),
                            source: "RFC 9530 Repr-Digest".to_string(),
                            confidence: "high".to_string(),
                        });
                    }
                }
            }
        }
    }
    None
}

/// Parses RFC 3230 Digest header: e.g. `SHA-256=47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=`
fn parse_rfc3230_digest(header_val: &str) -> Option<DetectedChecksum> {
    for item in header_val.split(',') {
        let item = item.trim();
        let lower = item.to_ascii_lowercase();
        if lower.starts_with("sha-256=") || lower.starts_with("sha256=") {
            let eq_pos = item.find('=')?;
            let val = item[eq_pos + 1..].trim();
            // Could be base64 or raw 64 hex
            if val.len() == 64 && val.chars().all(|c| c.is_ascii_hexdigit()) {
                return Some(DetectedChecksum {
                    hash_hex: val.to_lowercase(),
                    algorithm: "sha256".to_string(),
                    source: "RFC 3230 Digest".to_string(),
                    confidence: "high".to_string(),
                });
            }
            if let Ok(bytes) = BASE64_STANDARD.decode(val) {
                if bytes.len() == 32 {
                    return Some(DetectedChecksum {
                        hash_hex: hex::encode(bytes),
                        algorithm: "sha256".to_string(),
                        source: "RFC 3230 Digest".to_string(),
                        confidence: "high".to_string(),
                    });
                }
            }
        }
    }
    None
}

/// Parses GNU coreutils or BSD format checksum files (`SHA256SUMS`, `<name>.sha256`)
pub fn parse_checksum_file_content(content: &str, target_filename: &str) -> Option<String> {
    let target_clean = target_filename.trim();
    for line in content.lines() {
        let line = line.trim();
        if line.is_empty() || line.starts_with('#') {
            continue;
        }

        // Format 1: <hex>  <filename> or <hex> *<filename>
        let parts: Vec<&str> = line.split_whitespace().collect();
        if parts.len() >= 2 {
            let hash_candidate = parts[0].trim();
            let file_candidate = parts[1..].join(" ");
            let file_candidate_clean = file_candidate.trim_start_matches('*').trim();

            if (hash_candidate.len() == 64 || hash_candidate.len() == 128) &&
                hash_candidate.chars().all(|c| c.is_ascii_hexdigit())
            {
                if file_candidate_clean.eq_ignore_ascii_case(target_clean) || target_clean.is_empty() {
                    return Some(hash_candidate.to_lowercase());
                }
            }
        }

        // Format 2: SHA256 (filename) = <hex> (BSD format)
        if line.starts_with("SHA256") || line.starts_with("MD5") || line.starts_with("SHA512") {
            if let Some(eq) = line.find('=') {
                let fname_part = &line[..eq];
                let hash_part = line[eq + 1..].trim();
                if hash_part.len() == 64 && hash_part.chars().all(|c| c.is_ascii_hexdigit()) {
                    if fname_part.contains(target_clean) || target_clean.is_empty() {
                        return Some(hash_part.to_lowercase());
                    }
                }
            }
        }

        // Format 3: Raw single 64-character hash alone in file
        if line.len() == 64 && line.chars().all(|c| c.is_ascii_hexdigit()) {
            return Some(line.to_lowercase());
        }
    }
    None
}

/// Asynchronously probes neighbor checksum files on the remote server (`<url>.sha256`, `SHA256SUMS`)
pub async fn probe_remote_checksum_file(
    client: &reqwest::Client,
    target_url: &str,
    target_filename: &str,
) -> Option<DetectedChecksum> {
    let parsed_url = url::Url::parse(target_url).ok()?;

    // 1. Direct candidate: <target_url>.sha256
    let direct_sha256_url = format!("{}.sha256", target_url);
    if let Ok(res) = client.get(&direct_sha256_url).send().await {
        if res.status().is_success() {
            if let Ok(text) = res.text().await {
                if let Some(hash) = parse_checksum_file_content(&text, target_filename) {
                    return Some(DetectedChecksum {
                        hash_hex: hash,
                        algorithm: "sha256".to_string(),
                        source: format!("Fichier voisin : {}.sha256", target_filename),
                        confidence: "high".to_string(),
                    });
                }
            }
        }
    }

    // 2. Directory level candidate: SHA256SUMS in same directory
    if let Ok(dir_url) = parsed_url.join("SHA256SUMS") {
        if let Ok(res) = client.get(dir_url.as_str()).send().await {
            if res.status().is_success() {
                if let Ok(text) = res.text().await {
                    if let Some(hash) = parse_checksum_file_content(&text, target_filename) {
                        return Some(DetectedChecksum {
                            hash_hex: hash,
                            algorithm: "sha256".to_string(),
                            source: "Fichier répertoire : SHA256SUMS".to_string(),
                            confidence: "high".to_string(),
                        });
                    }
                }
            }
        }
    }

    None
}

// ============================================================================
// 2. MARQUE DU WEB (ZONE.IDENTIFIER ALTERNATE DATA STREAM SOUS WINDOWS NTFS)
// ============================================================================

/// Writes Windows Mark of the Web (Zone.Identifier Alternate Data Stream) with ZoneId=3 (Internet)
///
/// On Windows, NTFS alternate data streams allow tagging files downloaded from external origins
/// so that Windows Defender and SmartScreen automatically protect the user.
/// On non-Windows OSes or non-NTFS volumes, gracefully returns Ok(false).
pub fn write_mark_of_the_web(file_path: &Path, source_url: Option<&str>, referrer_url: Option<&str>) -> io::Result<bool> {
    if !file_path.exists() {
        return Ok(false);
    }

    #[cfg(windows)]
    {
        let ads_path_str = format!("{}:Zone.Identifier", file_path.to_string_lossy());
        let mut content = String::from("[ZoneTransfer]\r\nZoneId=3\r\n");
        if let Some(src) = source_url {
            content.push_str(&format!("HostUrl={}\r\n", src.trim()));
        }
        if let Some(ref_url) = referrer_url {
            content.push_str(&format!("ReferrerUrl={}\r\n", ref_url.trim()));
        }

        match std::fs::write(&ads_path_str, content.as_bytes()) {
            Ok(_) => Ok(true),
            Err(e) => {
                // If filesystem does not support Alternate Data Streams (e.g. FAT32), don't fail
                eprintln!("[MOTW] Avis : ADS Zone.Identifier non supporté sur ce volume ({})", e);
                Ok(false)
            }
        }
    }

    #[cfg(not(windows))]
    {
        let _ = (file_path, source_url, referrer_url);
        Ok(false)
    }
}

/// Reads the Mark of the Web Zone.Identifier stream if present
pub fn read_mark_of_the_web(file_path: &Path) -> Option<String> {
    #[cfg(windows)]
    {
        let ads_path_str = format!("{}:Zone.Identifier", file_path.to_string_lossy());
        std::fs::read_to_string(ads_path_str).ok()
    }

    #[cfg(not(windows))]
    {
        let _ = file_path;
        None
    }
}

/// Removes the Mark of the Web Zone.Identifier stream
pub fn remove_mark_of_the_web(file_path: &Path) -> io::Result<bool> {
    #[cfg(windows)]
    {
        let ads_path_str = format!("{}:Zone.Identifier", file_path.to_string_lossy());
        if std::path::Path::new(&ads_path_str).exists() {
            std::fs::remove_file(ads_path_str).map(|_| true)
        } else {
            Ok(false)
        }
    }

    #[cfg(not(windows))]
    {
        let _ = file_path;
        Ok(false)
    }
}

// ============================================================================
// 3. INSPECTION DE SIGNATURE DES EXÉCUTABLES (AUTHENTICODE & CODESIGN)
// ============================================================================

/// Inspects the digital cryptographic signature of an executable or installer (.exe, .msi, .dll, .app)
pub fn inspect_executable_signature(file_path: &Path) -> SignatureInspectionResult {
    let ext = file_path
        .extension()
        .and_then(|e| e.to_str())
        .unwrap_or("")
        .to_ascii_lowercase();

    let is_executable_ext = matches!(ext.as_str(), "exe" | "msi" | "dll" | "sys" | "app" | "pkg");
    if !is_executable_ext {
        return SignatureInspectionResult {
            is_signed: false,
            status: "NotApplicable".to_string(),
            publisher: None,
            subject: None,
            is_trusted: false,
            details: "Type de fichier non binaire exécutable".to_string(),
        };
    }

    #[cfg(windows)]
    {
        let path_str = file_path.to_string_lossy().to_string();
        // Invoke PowerShell Get-AuthenticodeSignature safely without shell injection
        let output = std::process::Command::new("powershell.exe")
            .args([
                "-NoProfile",
                "-NonInteractive",
                "-Command",
                "$s = Get-AuthenticodeSignature -LiteralPath $args[0]; \
                 $st = $s.Status.ToString(); \
                 $sub = if ($s.SignerCertificate) { $s.SignerCertificate.Subject } else { '' }; \
                 Write-Output \"STATUS:$st|SUBJECT:$sub\"",
                "--",
                &path_str,
            ])
            .output();

        match output {
            Ok(out) if out.status.success() => {
                let stdout = String::from_utf8_lossy(&out.stdout).trim().to_string();
                if let Some(status_idx) = stdout.find("STATUS:") {
                    let rest = &stdout[status_idx + 7..];
                    let mut parts = rest.split('|');
                    let raw_status = parts.next().unwrap_or("Unknown").trim();
                    let raw_subject = parts.next().unwrap_or("").trim_start_matches("SUBJECT:").trim();

                    let is_valid = raw_status.eq_ignore_ascii_case("Valid") || raw_status == "0";
                    let is_signed = is_valid || raw_status.eq_ignore_ascii_case("HashMismatch") || raw_status.eq_ignore_ascii_case("NotTrusted");

                    let publisher = if !raw_subject.is_empty() {
                        // Extract CN=... from subject if present
                        if let Some(cn_start) = raw_subject.find("CN=") {
                            let after = &raw_subject[cn_start + 3..];
                            let cn = after.split(',').next().unwrap_or(after).trim().trim_matches('"');
                            Some(cn.to_string())
                        } else {
                            Some(raw_subject.to_string())
                        }
                    } else {
                        None
                    };

                    let details = if is_valid {
                        format!("Éditeur vérifié : {}", publisher.as_deref().unwrap_or("Certificat valide"))
                    } else if is_signed {
                        format!("Signature présente mais non approuvée ou altérée ({})", raw_status)
                    } else {
                        "Fichier non signé numériquement".to_string()
                    };

                    SignatureInspectionResult {
                        is_signed,
                        status: if is_valid { "Valid".to_string() } else if is_signed { "Invalid".to_string() } else { "NotSigned".to_string() },
                        publisher,
                        subject: if raw_subject.is_empty() { None } else { Some(raw_subject.to_string()) },
                        is_trusted: is_valid,
                        details,
                    }
                } else {
                    SignatureInspectionResult {
                        is_signed: false,
                        status: "NotSigned".to_string(),
                        publisher: None,
                        subject: None,
                        is_trusted: false,
                        details: "Aucune signature détectée".to_string(),
                    }
                }
            }
            Ok(_) | Err(_) => SignatureInspectionResult {
                is_signed: false,
                status: "Unknown".to_string(),
                publisher: None,
                subject: None,
                is_trusted: false,
                details: "Impossible d'interroger le service de signature Authenticode".to_string(),
            },
        }
    }

    #[cfg(target_os = "macos")]
    {
        let path_str = file_path.to_string_lossy().to_string();
        let output = std::process::Command::new("codesign")
            .args(["-dv", "--verbose=4", &path_str])
            .output();

        match output {
            Ok(out) if out.status.success() => {
                let stderr = String::from_utf8_lossy(&out.stderr);
                let publisher = stderr.lines().find(|l| l.starts_with("Authority=")).map(|l| l[10..].to_string());
                SignatureInspectionResult {
                    is_signed: true,
                    status: "Valid".to_string(),
                    publisher,
                    subject: None,
                    is_trusted: true,
                    details: "Signature Apple codesign valide".to_string(),
                }
            }
            _ => SignatureInspectionResult {
                is_signed: false,
                status: "NotSigned".to_string(),
                publisher: None,
                subject: None,
                is_trusted: false,
                details: "Fichier binaire non signé codesign".to_string(),
            },
        }
    }

    #[cfg(not(any(windows, target_os = "macos")))]
    {
        let _ = file_path;
        SignatureInspectionResult {
            is_signed: false,
            status: "Unsupported".to_string(),
            publisher: None,
            subject: None,
            is_trusted: false,
            details: "Inspection de signature non applicable sur cette plateforme".to_string(),
        }
    }
}

// ============================================================================
// 4. VÉRIFICATION DE SIGNATURES CRYPTOGRAPHIQUES (MINISIGN & ED25519)
// ============================================================================

/// Verifies a Minisign or raw Ed25519 signature of a file on disk
///
/// Minisign signatures contain 2 lines of base64 data and optional comments.
/// Raw Ed25519 accepts a 32-byte public key and 64-byte signature.
pub fn verify_minisign_signature(
    file_path: &Path,
    signature_data: &str,
    public_key_base64: &str,
) -> Result<MinisignResult, String> {
    if !file_path.exists() {
        return Err("Le fichier à vérifier n'existe pas sur le disque".to_string());
    }

    // 1. Decode public key
    let pub_bytes = BASE64_STANDARD
        .decode(public_key_base64.trim())
        .map_err(|e| format!("Clé publique base64 invalide : {}", e))?;

    let (key_id_str, raw_pubkey) = if pub_bytes.len() == 42 && pub_bytes[0] == b'E' && pub_bytes[1] == b'd' {
        // Full Minisign pubkey: 2 bytes 'Ed', 8 bytes key ID, 32 bytes pubkey
        let kid = hex::encode(&pub_bytes[2..10]);
        let mut key32 = [0u8; 32];
        key32.copy_from_slice(&pub_bytes[10..42]);
        (kid, key32)
    } else if pub_bytes.len() == 32 {
        let mut key32 = [0u8; 32];
        key32.copy_from_slice(&pub_bytes);
        ("raw_ed25519".to_string(), key32)
    } else {
        return Err("Longueur de clé publique Ed25519 incorrecte (attendu 32 octets ou 42 octets Minisign)".to_string());
    };

    let verifying_key = VerifyingKey::from_bytes(&raw_pubkey)
        .map_err(|e| format!("Clé publique Ed25519 corrompue : {}", e))?;

    // 2. Parse signature
    let sig_lines: Vec<&str> = signature_data.lines().map(|l| l.trim()).filter(|l| !l.is_empty()).collect();
    let mut trusted_comment = None;

    let raw_sig = if sig_lines.len() >= 2 && sig_lines[0].starts_with("untrusted comment:") {
        // Minisign 4-line format
        let sig_b64 = sig_lines[1];
        let decoded = BASE64_STANDARD.decode(sig_b64).map_err(|e| format!("Signature Minisign base64 invalide : {}", e))?;
        if decoded.len() < 74 {
            return Err("Signature Minisign trop courte (attendu ≥ 74 octets)".to_string());
        }
        if sig_lines.len() >= 3 && sig_lines[2].starts_with("trusted comment:") {
            trusted_comment = Some(sig_lines[2].strip_prefix("trusted comment:").unwrap_or("").trim().to_string());
        }
        let mut sig64 = [0u8; 64];
        sig64.copy_from_slice(&decoded[10..74]);
        sig64
    } else {
        // Raw base64 or hex signature
        let sig_clean = signature_data.trim();
        if let Ok(bytes) = hex::decode(sig_clean) {
            if bytes.len() == 64 {
                let mut sig64 = [0u8; 64];
                sig64.copy_from_slice(&bytes);
                sig64
            } else {
                return Err("Signature hexadécimale invalide (doit comporter 128 caractères)".to_string());
            }
        } else if let Ok(bytes) = BASE64_STANDARD.decode(sig_clean) {
            if bytes.len() == 64 {
                let mut sig64 = [0u8; 64];
                sig64.copy_from_slice(&bytes);
                sig64
            } else {
                return Err("Signature base64 invalide (doit comporter 64 octets décodés)".to_string());
            }
        } else {
            return Err("Format de signature inconnu (ni Minisign, ni hex, ni base64)".to_string());
        }
    };

    let signature = Signature::from_bytes(&raw_sig);

    // 3. Compute file SHA-256 (standard Minisign signs pre-hashed content) or verify directly
    let file = File::open(file_path).map_err(|e| e.to_string())?;
    let mut reader = io::BufReader::with_capacity(256 * 1024, file);
    let mut hasher = Sha256::new();
    let mut buffer = [0u8; 256 * 1024];
    loop {
        let n = reader.read(&mut buffer).map_err(|e| e.to_string())?;
        if n == 0 { break; }
        hasher.update(&buffer[..n]);
    }
    let file_hash = hasher.finalize();

    // Verify against SHA-256 digest
    let verify_res = verifying_key.verify(&file_hash, &signature);
    if verify_res.is_ok() {
        return Ok(MinisignResult {
            is_valid: true,
            key_id: key_id_str,
            trusted_comment,
            message: "Signature cryptographique Minisign/Ed25519 vérifiée avec succès".to_string(),
        });
    }

    // Fallback: verify against raw file content if small (< 64 MB)
    let meta = std::fs::metadata(file_path).map_err(|e| e.to_string())?;
    if meta.len() < 64 * 1024 * 1024 {
        if let Ok(raw_bytes) = std::fs::read(file_path) {
            if verifying_key.verify(&raw_bytes, &signature).is_ok() {
                return Ok(MinisignResult {
                    is_valid: true,
                    key_id: key_id_str,
                    trusted_comment,
                    message: "Signature cryptographique Ed25519 brute vérifiée avec succès".to_string(),
                });
            }
        }
    }

    Ok(MinisignResult {
        is_valid: false,
        key_id: key_id_str,
        trusted_comment,
        message: "Échec de validation : la signature ne correspond pas au contenu du fichier".to_string(),
    })
}

// ============================================================================
// 5. CONTRÔLE DE RÉPUTATION PAR HACHAGE (VIRUSTOTAL V3 PRIVACY-FIRST)
// ============================================================================

/// Queries VirusTotal API v3 strictly by pre-computed SHA-256 hash.
///
/// **Privacy Guarantee:** The file itself is NEVER uploaded to VirusTotal.
/// Only the public 64-character SHA-256 hash string is queried.
pub async fn check_virustotal_reputation(
    sha256_hex: &str,
    api_key: Option<&str>,
) -> Result<VirusTotalReputation, String> {
    let clean_hash = sha256_hex.trim().to_lowercase();
    if clean_hash.len() != 64 || !clean_hash.chars().all(|c| c.is_ascii_hexdigit()) {
        return Err("Empreinte SHA-256 invalide pour la vérification de réputation".to_string());
    }

    let key = match api_key {
        Some(k) if !k.trim().is_empty() => k.trim(),
        _ => {
            return Ok(VirusTotalReputation {
                is_clean: true,
                malicious: 0,
                suspicious: 0,
                harmless: 0,
                undetected: 0,
                total: 0,
                reputation_score: 0,
                status: "missing_api_key".to_string(),
                permalink: Some(format!("https://www.virustotal.com/gui/file/{}", clean_hash)),
                message: "Clé API VirusTotal non configurée. Consultez gratuitement la fiche sur virustotal.com.".to_string(),
            });
        }
    };

    let client = reqwest::Client::builder()
        .timeout(std::time::Duration::from_secs(10))
        .build()
        .map_err(|e| e.to_string())?;

    let url = format!("https://www.virustotal.com/api/v3/files/{}", clean_hash);
    let res = client
        .get(&url)
        .header("x-apikey", key)
        .header("User-Agent", "HyperDownloadManager/1.0")
        .send()
        .await
        .map_err(|e| format!("Erreur réseau VirusTotal : {}", e))?;

    if res.status() == reqwest::StatusCode::NOT_FOUND {
        return Ok(VirusTotalReputation {
            is_clean: true,
            malicious: 0,
            suspicious: 0,
            harmless: 0,
            undetected: 0,
            total: 0,
            reputation_score: 0,
            status: "unknown".to_string(),
            permalink: Some(format!("https://www.virustotal.com/gui/file/{}", clean_hash)),
            message: "Fichier non répertorié dans la base VirusTotal (nouveau fichier ou privé)".to_string(),
        });
    }

    if res.status() == reqwest::StatusCode::UNAUTHORIZED {
        return Err("Clé API VirusTotal invalide ou expirée".to_string());
    }

    if !res.status().is_success() {
        return Err(format!("VirusTotal a renvoyé une erreur HTTP {}", res.status()));
    }

    let json: serde_json::Value = res
        .json()
        .await
        .map_err(|e| format!("Réponse JSON VirusTotal illisible : {}", e))?;

    let stats = json
        .pointer("/data/attributes/last_analysis_stats")
        .ok_or_else(|| "Structure JSON VirusTotal inattendue".to_string())?;

    let malicious = stats.get("malicious").and_then(|v| v.as_u64()).unwrap_or(0) as u32;
    let suspicious = stats.get("suspicious").and_then(|v| v.as_u64()).unwrap_or(0) as u32;
    let harmless = stats.get("harmless").and_then(|v| v.as_u64()).unwrap_or(0) as u32;
    let undetected = stats.get("undetected").and_then(|v| v.as_u64()).unwrap_or(0) as u32;
    let reputation_score = json.pointer("/data/attributes/reputation").and_then(|v| v.as_i64()).unwrap_or(0) as i32;

    let total = malicious + suspicious + harmless + undetected;
    let is_clean = malicious == 0 && suspicious == 0;
    let permalink = Some(format!("https://www.virustotal.com/gui/file/{}", clean_hash));

    let status = if malicious > 0 {
        "malicious".to_string()
    } else if suspicious > 0 {
        "suspicious".to_string()
    } else {
        "clean".to_string()
    };

    let message = if is_clean {
        format!("Fichier sain : 0 détection sur {} moteurs antivirus répertoriés", total)
    } else {
        format!("⚠️ Alerte de sécurité : {} détection(s) malveillante(s) sur {}", malicious, total)
    };

    Ok(VirusTotalReputation {
        is_clean,
        malicious,
        suspicious,
        harmless,
        undetected,
        total,
        reputation_score,
        status,
        permalink,
        message,
    })
}

// ============================================================================
// 6. VÉRIFICATION ET RÉPARATION GRANULAIRE PAR SEGMENT
// ============================================================================

/// Reads each segment slice directly from disk and compares against expected piece hashes.
/// Returns indices of any corrupted segments requiring targeted re-downloading.
pub fn recheck_file_segments(
    file_path: &Path,
    segments: &[Segment],
    expected_piece_hashes: &[String],
) -> Result<SegmentRecheckResult, String> {
    if !file_path.exists() {
        return Err("Le fichier cible n'existe pas sur le disque".to_string());
    }

    let mut file = File::open(file_path).map_err(|e| e.to_string())?;
    let mut corrupted = Vec::new();
    let mut valid_count = 0;

    for (idx, seg) in segments.iter().enumerate() {
        if idx >= expected_piece_hashes.len() {
            break;
        }

        let expected_hash = &expected_piece_hashes[idx];
        if expected_hash.is_empty() {
            valid_count += 1;
            continue;
        }

        file.seek(SeekFrom::Start(seg.start)).map_err(|e| e.to_string())?;
        let seg_len = (seg.end - seg.start + 1) as usize;
        let mut hasher = Sha256::new();
        let mut remaining = seg_len;
        let mut buf = [0u8; 64 * 1024];

        while remaining > 0 {
            let to_read = remaining.min(buf.len());
            let n = file.read(&mut buf[..to_read]).map_err(|e| e.to_string())?;
            if n == 0 {
                break;
            }
            hasher.update(&buf[..n]);
            remaining -= n;
        }

        let computed = hex::encode(hasher.finalize());
        if computed.eq_ignore_ascii_case(expected_hash.trim()) {
            valid_count += 1;
        } else {
            corrupted.push(idx);
        }
    }

    let can_repair = !corrupted.is_empty();
    let message = if corrupted.is_empty() {
        format!("Intégrité parfaite : {} segments vérifiés sans anomalie", valid_count)
    } else {
        format!(
            "Anomalie détectée : {} segment(s) corrompu(s) sur {} (Indices : {:?})",
            corrupted.len(),
            segments.len(),
            corrupted
        )
    };

    Ok(SegmentRecheckResult {
        total_segments: segments.len(),
        valid_segments: valid_count,
        corrupted_segments: corrupted,
        can_repair,
        message,
    })
}

// ============================================================================
// TESTS UNITAIRES
// ============================================================================

#[cfg(test)]
mod tests {
    use super::*;
    use std::io::Write;
    use ed25519_dalek::Signer;

    #[test]
    fn test_extract_checksum_rfc9530() {
        let mut headers = HeaderMap::new();
        headers.insert(
            "repr-digest",
            "sha-256=:47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=:".parse().unwrap(),
        );

        let cs = extract_checksum_from_headers(&headers).expect("Should extract RFC 9530 digest");
        assert_eq!(cs.algorithm, "sha256");
        assert_eq!(cs.source, "RFC 9530 Repr-Digest");
        assert_eq!(cs.confidence, "high");
        assert_eq!(cs.hash_hex, "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    }

    #[test]
    fn test_extract_checksum_rfc3230() {
        let mut headers = HeaderMap::new();
        headers.insert(
            "digest",
            "SHA-256=47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=".parse().unwrap(),
        );

        let cs = extract_checksum_from_headers(&headers).expect("Should extract RFC 3230 digest");
        assert_eq!(cs.algorithm, "sha256");
        assert_eq!(cs.source, "RFC 3230 Digest");
        assert_eq!(cs.hash_hex, "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    }

    #[test]
    fn test_extract_checksum_aws_s3() {
        let mut headers = HeaderMap::new();
        headers.insert(
            "x-amz-checksum-sha256",
            "47DEQpj8HBSa+/TImW+5JCeuQeRkm5NMpJWZG3hSuFU=".parse().unwrap(),
        );

        let cs = extract_checksum_from_headers(&headers).expect("Should extract AWS S3 checksum");
        assert_eq!(cs.source, "x-amz-checksum-sha256");
        assert_eq!(cs.hash_hex, "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");
    }

    #[test]
    fn test_extract_checksum_etag_md5() {
        let mut headers = HeaderMap::new();
        headers.insert("etag", "\"e3b0c44298fc1c149afbf4c8996fb924\"".parse().unwrap());

        let cs = extract_checksum_from_headers(&headers).expect("Should extract ETag");
        assert_eq!(cs.algorithm, "md5");
        assert_eq!(cs.hash_hex, "e3b0c44298fc1c149afbf4c8996fb924");
    }

    #[test]
    fn test_parse_gnu_sha256sums_content() {
        let content = "\
# Checksum file
e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855  empty.bin
ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad *data.bin
";
        let h1 = parse_checksum_file_content(content, "empty.bin").unwrap();
        assert_eq!(h1, "e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855");

        let h2 = parse_checksum_file_content(content, "data.bin").unwrap();
        assert_eq!(h2, "ba7816bf8f01cfea414140de5dae2223b00361a396177a9cb410ff61f20015ad");
    }

    #[test]
    fn test_minisign_signature_verification() {
        // Generate a real ephemeral Ed25519 keypair for test
        let mut seed = [0u8; 32];
        seed.copy_from_slice(b"HyperDownloadManagerSecretSeed99");
        let signing_key = ed25519_dalek::SigningKey::from_bytes(&seed);
        let verifying_key = signing_key.verifying_key();
        let pub_b64 = BASE64_STANDARD.encode(verifying_key.as_bytes());

        let temp_dir = std::env::temp_dir();
        let temp_file = temp_dir.join("test_minisign_doc.bin");
        std::fs::write(&temp_file, b"Hyper Download Manager Minisign Test Document").unwrap();

        // Sign the SHA-256 hash
        let hash = sha2::Sha256::digest(b"Hyper Download Manager Minisign Test Document");
        let sig = signing_key.sign(&hash);
        let sig_b64 = BASE64_STANDARD.encode(sig.to_bytes());

        let res = verify_minisign_signature(&temp_file, &sig_b64, &pub_b64).unwrap();
        assert!(res.is_valid);

        let _ = std::fs::remove_file(&temp_file);
    }

    #[test]
    fn test_segment_recheck_detects_corrupted_chunks() {
        let temp_dir = std::env::temp_dir();
        let temp_file = temp_dir.join("test_recheck_file.bin");
        let mut f = File::create(&temp_file).unwrap();
        f.write_all(b"AAAABBBBCCCCDDDD").unwrap(); // 16 bytes: 4 segments of 4 bytes

        let segments = vec![
            Segment { index: 0, start: 0, end: 3, downloaded_bytes: 4, completed: true, speed: 0 },
            Segment { index: 1, start: 4, end: 7, downloaded_bytes: 4, completed: true, speed: 0 },
            Segment { index: 2, start: 8, end: 11, downloaded_bytes: 4, completed: true, speed: 0 },
            Segment { index: 3, start: 12, end: 15, downloaded_bytes: 4, completed: true, speed: 0 },
        ];

        let h0 = hex::encode(Sha256::digest(b"AAAA"));
        let h1_wrong = "0000000000000000000000000000000000000000000000000000000000000000".to_string();
        let h2 = hex::encode(Sha256::digest(b"CCCC"));
        let h3 = hex::encode(Sha256::digest(b"DDDD"));

        let res = recheck_file_segments(&temp_file, &segments, &[h0, h1_wrong, h2, h3]).unwrap();
        assert_eq!(res.corrupted_segments, vec![1]);
        assert_eq!(res.valid_segments, 3);
        assert!(res.can_repair);

        let _ = std::fs::remove_file(&temp_file);
    }

    #[test]
    fn test_mark_of_the_web_lifecycle() {
        let temp_dir = std::env::temp_dir();
        let temp_file = temp_dir.join("test_motw.exe");
        File::create(&temp_file).unwrap();

        let written = write_mark_of_the_web(&temp_file, Some("https://example.com/file.exe"), Some("https://example.com/")).unwrap();
        #[cfg(windows)]
        {
            if written {
                let content = read_mark_of_the_web(&temp_file);
                assert!(content.is_some());
                assert!(content.unwrap().contains("ZoneId=3"));
                let removed = remove_mark_of_the_web(&temp_file).unwrap();
                assert!(removed);
            }
        }
        #[cfg(not(windows))]
        {
            assert!(!written);
        }

        let _ = std::fs::remove_file(&temp_file);
    }
}
