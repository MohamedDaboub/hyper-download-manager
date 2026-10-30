use hmac::{Hmac, Mac};
use sha2::{Digest, Sha256};
use url::Url;

type HmacSha256 = Hmac<Sha256>;

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct S3ObjectLocation {
    pub endpoint: String,
    pub region: String,
    pub bucket: String,
    pub key: String,
}

#[derive(Debug, Clone)]
pub struct S3Credentials {
    pub access_key_id: String,
    pub secret_access_key: String,
    pub session_token: Option<String>,
}

/// Parses an S3 URL: s3://my-bucket/path/to/object.zip or https://my-bucket.s3.eu-west-1.amazonaws.com/path/to/object.zip
pub fn parse_s3_url(raw_url: &str, default_region: Option<&str>) -> Result<S3ObjectLocation, String> {
    let region = default_region.unwrap_or("us-east-1").to_string();

    if raw_url.starts_with("s3://") {
        let without_prefix = &raw_url[5..];
        let mut parts = without_prefix.splitn(2, '/');
        let bucket = parts.next().ok_or("Nom de bucket S3 manquant")?.to_string();
        let key = parts.next().unwrap_or("").to_string();
        if bucket.is_empty() {
            return Err("Bucket S3 vide".to_string());
        }

        let endpoint = format!("https://{}.s3.{}.amazonaws.com", bucket, region);
        return Ok(S3ObjectLocation {
            endpoint,
            region,
            bucket,
            key,
        });
    }

    let parsed = Url::parse(raw_url).map_err(|e| format!("URL S3 invalide: {}", e))?;
    let host = parsed.host_str().ok_or("Hôte S3 manquant")?;

    // Check virtual-hosted style: <bucket>.s3.<region>.amazonaws.com
    if host.contains(".s3.") && host.ends_with(".amazonaws.com") {
        let prefix = host.split(".s3.").next().unwrap_or("");
        let after_s3 = host.split(".s3.").nth(1).unwrap_or("");
        let extracted_region = after_s3.split('.').next().unwrap_or(&region);

        let mut key = parsed.path().to_string();
        if key.starts_with('/') {
            key = key[1..].to_string();
        }

        return Ok(S3ObjectLocation {
            endpoint: format!("https://{}", host),
            region: extracted_region.to_string(),
            bucket: prefix.to_string(),
            key,
        });
    }

    // Path-style: https://s3.<region>.amazonaws.com/<bucket>/<key> or http://minio:9000/<bucket>/<key>
    let mut path_parts = parsed.path().split('/').filter(|s| !s.is_empty());
    let bucket = path_parts.next().ok_or("Bucket S3 manquant dans le chemin")?.to_string();
    let remaining_key: Vec<&str> = path_parts.collect();
    let key = remaining_key.join("/");

    let scheme = parsed.scheme();
    let port_str = parsed.port().map(|p| format!(":{}", p)).unwrap_or_default();
    let endpoint = format!("{}://{}{}", scheme, host, port_str);

    Ok(S3ObjectLocation {
        endpoint,
        region,
        bucket,
        key,
    })
}

fn hmac_sha256(key: &[u8], data: &[u8]) -> Result<Vec<u8>, String> {
    let mut mac = HmacSha256::new_from_slice(key)
        .map_err(|e| format!("Erreur initialisation HMAC-SHA256: {}", e))?;
    mac.update(data);
    Ok(mac.finalize().into_bytes().to_vec())
}

/// Derives AWS SigV4 signing key
pub fn derive_signing_key(
    secret_key: &str,
    date_stamp: &str,
    region: &str,
    service: &str,
) -> Result<Vec<u8>, String> {
    let k_secret = format!("AWS4{}", secret_key);
    let k_date = hmac_sha256(k_secret.as_bytes(), date_stamp.as_bytes())?;
    let k_region = hmac_sha256(&k_date, region.as_bytes())?;
    let k_service = hmac_sha256(&k_region, service.as_bytes())?;
    let k_signing = hmac_sha256(&k_service, b"aws4_request")?;
    Ok(k_signing)
}

/// Computes SHA256 hex digest
pub fn sha256_hex(data: &[u8]) -> String {
    let mut hasher = Sha256::new();
    hasher.update(data);
    hex::encode(hasher.finalize())
}

/// Builds AWS SigV4 authorization header for a GET request with optional Range
pub fn generate_s3_auth_header(
    method: &str,
    canonical_uri: &str,
    canonical_query: &str,
    host: &str,
    iso_date: &str, // YYYYMMDDTHHMMSSZ
    date_stamp: &str, // YYYYMMDD
    creds: &S3Credentials,
    region: &str,
    range: Option<&str>,
) -> Result<String, String> {
    let payload_hash = "UNSIGNED-PAYLOAD";

    let mut canonical_headers = format!("host:{}\nx-amz-content-sha256:{}\nx-amz-date:{}\n", host, payload_hash, iso_date);
    let mut signed_headers = "host;x-amz-content-sha256;x-amz-date".to_string();

    if let Some(r) = range {
        canonical_headers = format!("{}range:{}\n", canonical_headers, r);
        signed_headers = format!("{};range", signed_headers);
    }

    let canonical_request = format!(
        "{}\n{}\n{}\n{}\n{}\n{}",
        method,
        if canonical_uri.is_empty() { "/" } else { canonical_uri },
        canonical_query,
        canonical_headers,
        signed_headers,
        payload_hash
    );

    let credential_scope = format!("{}/{}/s3/aws4_request", date_stamp, region);
    let string_to_sign = format!(
        "AWS4-HMAC-SHA256\n{}\n{}\n{}",
        iso_date,
        credential_scope,
        sha256_hex(canonical_request.as_bytes())
    );

    let signing_key = derive_signing_key(&creds.secret_access_key, date_stamp, region, "s3")?;
    let signature = hex::encode(hmac_sha256(&signing_key, string_to_sign.as_bytes())?);

    let auth_header = format!(
        "AWS4-HMAC-SHA256 Credential={}/{}, SignedHeaders={}, Signature={}",
        creds.access_key_id, credential_scope, signed_headers, signature
    );

    Ok(auth_header)
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_s3_scheme_url() {
        let loc = parse_s3_url("s3://dataset-bucket/archives/data-2026.zip", Some("eu-west-1")).unwrap();
        assert_eq!(loc.bucket, "dataset-bucket");
        assert_eq!(loc.key, "archives/data-2026.zip");
        assert_eq!(loc.region, "eu-west-1");
        assert_eq!(loc.endpoint, "https://dataset-bucket.s3.eu-west-1.amazonaws.com");
    }

    #[test]
    fn test_parse_s3_virtual_hosted_url() {
        let loc = parse_s3_url("https://mybucket.s3.ap-southeast-1.amazonaws.com/files/iso.img", None).unwrap();
        assert_eq!(loc.bucket, "mybucket");
        assert_eq!(loc.key, "files/iso.img");
        assert_eq!(loc.region, "ap-southeast-1");
    }

    #[test]
    fn test_parse_minio_path_style_url() {
        let loc = parse_s3_url("http://192.168.1.200:9000/backups/daily.tar", None).unwrap();
        assert_eq!(loc.bucket, "backups");
        assert_eq!(loc.key, "daily.tar");
        assert_eq!(loc.endpoint, "http://192.168.1.200:9000");
    }

    #[test]
    fn test_generate_s3_sigv4_header() {
        let creds = S3Credentials {
            access_key_id: "AKIAIOSFODNN7EXAMPLE".to_string(),
            secret_access_key: "wJalrXUtnFEMI/K7MDENG/bPxRfiCYEXAMPLEKEY".to_string(),
            session_token: None,
        };

        let auth = generate_s3_auth_header(
            "GET",
            "/photos/cat.jpg",
            "",
            "mybucket.s3.us-east-1.amazonaws.com",
            "20261030T120000Z",
            "20261030",
            &creds,
            "us-east-1",
            Some("bytes=0-1048575"),
        ).unwrap();

        assert!(auth.starts_with("AWS4-HMAC-SHA256 Credential=AKIAIOSFODNN7EXAMPLE/20261030/us-east-1/s3/aws4_request"));
        assert!(auth.contains("SignedHeaders=host;x-amz-content-sha256;x-amz-date;range"));
        assert!(auth.contains("Signature="));
    }
}
