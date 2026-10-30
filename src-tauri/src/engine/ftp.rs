use std::net::SocketAddr;
use serde::{Deserialize, Serialize};
use url::Url;

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct FtpUrlInfo {
    pub is_ftps: bool,
    pub host: String,
    pub port: u16,
    pub user: Option<String>,
    pub pass: Option<String>,
    pub path: String,
    pub file_name: String,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct FtpReply {
    pub code: u16,
    pub message: String,
}

/// Parses an FTP or FTPS url (e.g. ftp://user:pass@ftp.gnu.org:21/gnu/hello.tar.gz)
pub fn parse_ftp_url(raw_url: &str) -> Result<FtpUrlInfo, String> {
    let parsed = Url::parse(raw_url).map_err(|e| format!("URL FTP invalide: {}", e))?;
    let scheme = parsed.scheme().to_lowercase();
    let is_ftps = match scheme.as_str() {
        "ftp" => false,
        "ftps" => true,
        _ => return Err(format!("Protocole non supporté pour FTP : {}", scheme)),
    };

    let host = parsed
        .host_str()
        .ok_or_else(|| "Hôte FTP manquant".to_string())?
        .to_string();

    let port = parsed.port().unwrap_or(if is_ftps { 990 } else { 21 });

    let user = if parsed.username().is_empty() {
        None
    } else {
        Some(parsed.username().to_string())
    };

    let pass = parsed.password().map(|p| p.to_string());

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

    Ok(FtpUrlInfo {
        is_ftps,
        host,
        port,
        user,
        pass,
        path,
        file_name,
    })
}

/// Formats standard FTP control commands (ends with \r\n)
pub fn format_ftp_command(cmd: &str, arg: Option<&str>) -> String {
    match arg {
        Some(a) if !a.is_empty() => format!("{} {}\r\n", cmd, a),
        _ => format!("{}\r\n", cmd),
    }
}

/// Parses an FTP server single or multi-line response
pub fn parse_ftp_reply(raw_response: &str) -> Result<FtpReply, String> {
    let trimmed = raw_response.trim();
    if trimmed.len() < 3 {
        return Err("Réponse FTP trop courte".to_string());
    }

    let code_str = &trimmed[..3];
    let code = code_str
        .parse::<u16>()
        .map_err(|_| format!("Code FTP invalide: {}", code_str))?;

    let message = if trimmed.len() > 3 {
        trimmed[3..].trim().to_string()
    } else {
        String::new()
    };

    Ok(FtpReply { code, message })
}

/// Extracts passive mode IP and Port from a standard 227 Entering Passive Mode (h1,h2,h3,h4,p1,p2)
pub fn parse_pasv_response(reply_message: &str) -> Result<SocketAddr, String> {
    let start = reply_message.find('(').ok_or("Parenthèse ouvrante manquante dans réponse PASV")?;
    let end = reply_message.find(')').ok_or("Parenthèse fermante manquante dans réponse PASV")?;
    let inner = &reply_message[start + 1..end];

    let parts: Vec<&str> = inner.split(',').map(|s| s.trim()).collect();
    if parts.len() != 6 {
        return Err(format!("Format PASV invalide (attendu 6 entiers, reçu {})", parts.len()));
    }

    let ip_parts: Result<Vec<u8>, _> = parts[0..4].iter().map(|p| p.parse::<u8>()).collect();
    let ip_parts = ip_parts.map_err(|e| format!("Octets IP PASV invalides: {}", e))?;

    let p1 = parts[4].parse::<u16>().map_err(|e| format!("Port p1 PASV invalide: {}", e))?;
    let p2 = parts[5].parse::<u16>().map_err(|e| format!("Port p2 PASV invalide: {}", e))?;
    let port = (p1 << 8) | p2;

    let ip_str = format!("{}.{}.{}.{}:{}", ip_parts[0], ip_parts[1], ip_parts[2], ip_parts[3], port);
    ip_str.parse::<SocketAddr>().map_err(|e| format!("SocketAddr PASV invalide: {}", e))
}

/// Formats the REST (restart marker) command for resumable segmented transfers
pub fn format_rest_command(byte_offset: u64) -> String {
    format_ftp_command("REST", Some(&byte_offset.to_string()))
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_standard_ftp_url() {
        let url = "ftp://anonymous:guest@ftp.gnu.org:21/gnu/hello/hello-2.10.tar.gz";
        let parsed = parse_ftp_url(url).unwrap();

        assert!(!parsed.is_ftps);
        assert_eq!(parsed.host, "ftp.gnu.org");
        assert_eq!(parsed.port, 21);
        assert_eq!(parsed.user.as_deref(), Some("anonymous"));
        assert_eq!(parsed.pass.as_deref(), Some("guest"));
        assert_eq!(parsed.path, "gnu/hello/hello-2.10.tar.gz");
        assert_eq!(parsed.file_name, "hello-2.10.tar.gz");
    }

    #[test]
    fn test_parse_ftps_url_default_port() {
        let url = "ftps://backup.example.com/vault/archive.7z";
        let parsed = parse_ftp_url(url).unwrap();

        assert!(parsed.is_ftps);
        assert_eq!(parsed.host, "backup.example.com");
        assert_eq!(parsed.port, 990);
        assert_eq!(parsed.user, None);
        assert_eq!(parsed.file_name, "archive.7z");
    }

    #[test]
    fn test_format_ftp_commands() {
        assert_eq!(format_ftp_command("USER", Some("admin")), "USER admin\r\n");
        assert_eq!(format_ftp_command("PASV", None), "PASV\r\n");
        assert_eq!(format_ftp_command("TYPE", Some("I")), "TYPE I\r\n");
        assert_eq!(format_rest_command(1048576), "REST 1048576\r\n");
    }

    #[test]
    fn test_parse_ftp_replies() {
        let r1 = parse_ftp_reply("220 Welcome to pure-ftpd\r\n").unwrap();
        assert_eq!(r1.code, 220);
        assert_eq!(r1.message, "Welcome to pure-ftpd");

        let r2 = parse_ftp_reply("331 User anonymous OK. Password required").unwrap();
        assert_eq!(r2.code, 331);

        let r3 = parse_ftp_reply("213 10485760").unwrap();
        assert_eq!(r3.code, 213);
        assert_eq!(r3.message, "10485760");
    }

    #[test]
    fn test_parse_pasv_response() {
        let msg = "Entering Passive Mode (192,168,1,50,195,80)";
        let addr = parse_pasv_response(msg).unwrap();
        // port = (195 << 8) | 80 = 49920 + 80 = 50000
        assert_eq!(addr.to_string(), "192.168.1.50:50000");
    }
}
