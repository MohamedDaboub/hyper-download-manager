use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
#[serde(rename_all = "snake_case")]
pub enum ExtendedProtocolType {
    Http,
    Ftp,
    Ftps,
    Sftp,
    WebDav,
    S3,
    Hdm,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct ExtendedProtocolInfo {
    pub protocol: ExtendedProtocolType,
    pub original_url: String,
    pub display_name: String,
    pub supports_resume: bool,
    pub supports_multistream: bool,
    pub default_port: u16,
    pub requires_credentials: bool,
}

/// Identifies the protocol category and capabilities for a given URL
pub fn inspect_extended_url(raw_url: &str) -> ExtendedProtocolInfo {
    let lower = raw_url.trim().to_lowercase();

    if lower.starts_with("hdm://") {
        return ExtendedProtocolInfo {
            protocol: ExtendedProtocolType::Hdm,
            original_url: raw_url.to_string(),
            display_name: "Lien profond HDM".to_string(),
            supports_resume: true,
            supports_multistream: true,
            default_port: 0,
            requires_credentials: false,
        };
    }

    if lower.starts_with("s3://") || (lower.contains(".s3.") && lower.contains(".amazonaws.com")) {
        return ExtendedProtocolInfo {
            protocol: ExtendedProtocolType::S3,
            original_url: raw_url.to_string(),
            display_name: "Stockage Objet S3 / MinIO".to_string(),
            supports_resume: true,
            supports_multistream: true,
            default_port: 443,
            requires_credentials: true,
        };
    }

    if lower.starts_with("sftp://") {
        return ExtendedProtocolInfo {
            protocol: ExtendedProtocolType::Sftp,
            original_url: raw_url.to_string(),
            display_name: "Protocole SFTP (SSH File Transfer)".to_string(),
            supports_resume: true,
            supports_multistream: true,
            default_port: 22,
            requires_credentials: true,
        };
    }

    if lower.starts_with("ftps://") {
        return ExtendedProtocolInfo {
            protocol: ExtendedProtocolType::Ftps,
            original_url: raw_url.to_string(),
            display_name: "Protocole FTPS (FTP Chiffré TLS)".to_string(),
            supports_resume: true,
            supports_multistream: true,
            default_port: 990,
            requires_credentials: false,
        };
    }

    if lower.starts_with("ftp://") {
        return ExtendedProtocolInfo {
            protocol: ExtendedProtocolType::Ftp,
            original_url: raw_url.to_string(),
            display_name: "Protocole FTP Standard".to_string(),
            supports_resume: true,
            supports_multistream: true,
            default_port: 21,
            requires_credentials: false,
        };
    }

    if lower.contains("/dav/") || lower.contains("/webdav/") || lower.starts_with("webdav://") {
        return ExtendedProtocolInfo {
            protocol: ExtendedProtocolType::WebDav,
            original_url: raw_url.to_string(),
            display_name: "Stockage Réseau WebDAV".to_string(),
            supports_resume: true,
            supports_multistream: true,
            default_port: 443,
            requires_credentials: true,
        };
    }

    ExtendedProtocolInfo {
        protocol: ExtendedProtocolType::Http,
        original_url: raw_url.to_string(),
        display_name: "Protocole Web HTTP / HTTPS".to_string(),
        supports_resume: true,
        supports_multistream: true,
        default_port: 443,
        requires_credentials: false,
    }
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_inspect_extended_urls() {
        let sftp_info = inspect_extended_url("sftp://nas.local/movies/film.mkv");
        assert_eq!(sftp_info.protocol, ExtendedProtocolType::Sftp);
        assert_eq!(sftp_info.default_port, 22);

        let ftp_info = inspect_extended_url("ftp://ftp.debian.org/debian/dists/stable/Release");
        assert_eq!(ftp_info.protocol, ExtendedProtocolType::Ftp);
        assert_eq!(ftp_info.default_port, 21);

        let s3_info = inspect_extended_url("s3://backup-bucket/daily.tar.gz");
        assert_eq!(s3_info.protocol, ExtendedProtocolType::S3);

        let webdav_info = inspect_extended_url("https://cloud.mysite.com/remote.php/dav/files/user/file.pdf");
        assert_eq!(webdav_info.protocol, ExtendedProtocolType::WebDav);

        let hdm_info = inspect_extended_url("hdm://add?url=https%3A%2F%2Ftest.com%2Ffile.zip");
        assert_eq!(hdm_info.protocol, ExtendedProtocolType::Hdm);
    }
}
