use serde::{Deserialize, Serialize};
use url::Url;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct SftpUrlInfo {
    pub host: String,
    pub port: u16,
    pub user: Option<String>,
    pub pass: Option<String>,
    pub key_path: Option<String>,
    pub path: String,
    pub file_name: String,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SftpFileAttributes {
    pub size: u64,
    pub permissions: u32,
    pub mtime: u64,
    pub is_directory: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct SftpChunkRequest {
    pub handle_id: u32,
    pub offset: u64,
    pub length: u32,
}

/// Parses an SFTP URL (e.g. sftp://user:pass@nas.local:2222/storage/iso/linux.iso)
pub fn parse_sftp_url(raw_url: &str) -> Result<SftpUrlInfo, String> {
    let parsed = Url::parse(raw_url).map_err(|e| format!("URL SFTP invalide: {}", e))?;
    let scheme = parsed.scheme().to_lowercase();
    if scheme != "sftp" {
        return Err(format!("Protocole non supporté pour SFTP : {}", scheme));
    }

    let host = parsed
        .host_str()
        .ok_or_else(|| "Hôte SFTP manquant".to_string())?
        .to_string();

    let port = parsed.port().unwrap_or(22);

    let user = if parsed.username().is_empty() {
        None
    } else {
        Some(parsed.username().to_string())
    };

    let pass = parsed.password().map(|p| p.to_string());

    // Extract query parameters like key_path
    let mut key_path = None;
    for (k, v) in parsed.query_pairs() {
        if k == "key" || k == "key_path" {
            key_path = Some(v.to_string());
        }
    }

    let mut path = parsed.path().to_string();
    if path.starts_with('/') {
        path = path[1..].to_string();
    }

    let file_name = path
        .rsplit('/')
        .next()
        .filter(|s| !s.is_empty())
        .unwrap_or("download.bin")
        .to_string();

    Ok(SftpUrlInfo {
        host,
        port,
        user,
        pass,
        key_path,
        path,
        file_name,
    })
}

/// Calculates chunk ranges for an SFTP segmented download
pub fn calculate_sftp_chunks(
    start_offset: u64,
    end_offset: u64,
    chunk_size: u32,
) -> Vec<SftpChunkRequest> {
    let mut chunks = Vec::new();
    let mut current = start_offset;

    while current <= end_offset {
        let remaining = end_offset - current + 1;
        let len = (remaining as u32).min(chunk_size);
        chunks.push(SftpChunkRequest {
            handle_id: 0,
            offset: current,
            length: len,
        });
        current += len as u64;
    }

    chunks
}

/// Validates SSH public key or private key file existence if specified
pub fn validate_sftp_key_path(path_str: &str) -> bool {
    let p = std::path::Path::new(path_str);
    p.is_file()
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_sftp_url_standard() {
        let url = "sftp://admin:secret@192.168.1.100:2222/var/data/backup.tar.gz";
        let parsed = parse_sftp_url(url).unwrap();

        assert_eq!(parsed.host, "192.168.1.100");
        assert_eq!(parsed.port, 2222);
        assert_eq!(parsed.user.as_deref(), Some("admin"));
        assert_eq!(parsed.pass.as_deref(), Some("secret"));
        assert_eq!(parsed.path, "var/data/backup.tar.gz");
        assert_eq!(parsed.file_name, "backup.tar.gz");
        assert_eq!(parsed.key_path, None);
    }

    #[test]
    fn test_parse_sftp_url_with_key_query() {
        let url = "sftp://deploy@myserver.com/var/www/site.zip?key_path=C:/Users/me/.ssh/id_rsa";
        let parsed = parse_sftp_url(url).unwrap();

        assert_eq!(parsed.host, "myserver.com");
        assert_eq!(parsed.port, 22);
        assert_eq!(parsed.user.as_deref(), Some("deploy"));
        assert_eq!(parsed.pass, None);
        assert_eq!(parsed.key_path.as_deref(), Some("C:/Users/me/.ssh/id_rsa"));
        assert_eq!(parsed.file_name, "site.zip");
    }

    #[test]
    fn test_calculate_sftp_chunks_division() {
        // 0 to 99 with chunk size 32
        let chunks = calculate_sftp_chunks(0, 99, 32);
        assert_eq!(chunks.len(), 4);
        assert_eq!(chunks[0].offset, 0);
        assert_eq!(chunks[0].length, 32);
        assert_eq!(chunks[1].offset, 32);
        assert_eq!(chunks[1].length, 32);
        assert_eq!(chunks[2].offset, 64);
        assert_eq!(chunks[2].length, 32);
        assert_eq!(chunks[3].offset, 96);
        assert_eq!(chunks[3].length, 4); // 96, 97, 98, 99 (4 bytes)
    }
}
