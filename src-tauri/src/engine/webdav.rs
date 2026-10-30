use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct WebDavResource {
    pub href: String,
    pub name: String,
    pub is_directory: bool,
    pub content_length: Option<u64>,
    pub last_modified: Option<String>,
}

/// Generates standard WebDAV PROPFIND XML payload requesting file size, resource type and modification date
pub fn generate_propfind_xml() -> &'static str {
    r#"<?xml version="1.0" encoding="utf-8" ?>
<D:propfind xmlns:D="DAV:">
  <D:prop>
    <D:displayname/>
    <D:getcontentlength/>
    <D:resourcetype/>
    <D:getlastmodified/>
    <D:getcontenttype/>
  </D:prop>
</D:propfind>"#
}

/// Parses WebDAV XML 207 Multi-Status response
pub fn parse_webdav_multistatus(xml: &str) -> Result<Vec<WebDavResource>, String> {
    let mut resources = Vec::new();

    let extract_inner = |block: &str, tag_name: &str| -> Option<String> {
        let open1 = format!("<{}>", tag_name);
        let close1 = format!("</{}>", tag_name);
        let open2 = format!("<D:{}>", tag_name);
        let close2 = format!("</D:{}>", tag_name);
        let open3 = format!("<d:{}>", tag_name);
        let close3 = format!("</d:{}>", tag_name);

        for (o, c) in [(&open1, &close1), (&open2, &close2), (&open3, &close3)] {
            if let Some(start) = block.find(o) {
                let inner_start = start + o.len();
                if let Some(end) = block[inner_start..].find(c) {
                    return Some(block[inner_start..inner_start + end].trim().to_string());
                }
            }
        }
        None
    };

    // Split by <D:response> or <response>
    let raw_responses: Vec<&str> = if xml.contains("<D:response>") {
        xml.split("<D:response>").collect()
    } else {
        xml.split("<response>").collect()
    };

    if raw_responses.len() <= 1 {
        return Ok(resources);
    }

    for chunk in &raw_responses[1..] {
        let block = chunk.split("</D:response>").next().unwrap_or(chunk);
        let block = block.split("</response>").next().unwrap_or(block);

        let href = match extract_inner(block, "href") {
            Some(h) => h,
            None => continue,
        };

        let is_dir = block.contains("<D:collection/>")
            || block.contains("<collection/>")
            || block.contains("<D:collection />")
            || block.contains("<d:collection/>")
            || href.ends_with('/');

        let size = extract_inner(block, "getcontentlength")
            .and_then(|s| s.parse::<u64>().ok());

        let last_modified = extract_inner(block, "getlastmodified");

        let display_name = extract_inner(block, "displayname").unwrap_or_else(|| {
            let clean_href = href.trim_end_matches('/');
            clean_href
                .rsplit('/')
                .next()
                .filter(|s| !s.is_empty())
                .unwrap_or("resource")
                .to_string()
        });

        resources.push(WebDavResource {
            href,
            name: display_name,
            is_directory: is_dir,
            content_length: size,
            last_modified,
        });
    }

    Ok(resources)
}

/// Generates Authorization header for WebDAV (Basic or Bearer)
pub fn generate_webdav_auth_header(
    user: Option<&str>,
    pass: Option<&str>,
    bearer_token: Option<&str>,
) -> Option<String> {
    if let Some(token) = bearer_token {
        if !token.trim().is_empty() {
            return Some(format!("Bearer {}", token.trim()));
        }
    }

    if let Some(u) = user {
        let p = pass.unwrap_or("");
        let combined = format!("{}:{}", u, p);
        return Some(format!("Basic {}", base64::Engine::encode(&base64::engine::general_purpose::STANDARD, combined)));
    }

    None
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_generate_propfind_xml() {
        let xml = generate_propfind_xml();
        assert!(xml.contains("<D:propfind"));
        assert!(xml.contains("<D:getcontentlength/>"));
    }

    #[test]
    fn test_parse_webdav_multistatus_response() {
        let sample_xml = r#"<?xml version="1.0" encoding="utf-8"?>
<D:multistatus xmlns:D="DAV:">
  <D:response>
    <D:href>/remote.php/dav/files/user/Documents/</D:href>
    <D:propstat>
      <D:prop>
        <D:displayname>Documents</D:displayname>
        <D:resourcetype><D:collection/></D:resourcetype>
      </D:prop>
      <D:status>HTTP/1.1 200 OK</D:status>
    </D:propstat>
  </D:response>
  <D:response>
    <D:href>/remote.php/dav/files/user/Documents/report.pdf</D:href>
    <D:propstat>
      <D:prop>
        <D:displayname>report.pdf</D:displayname>
        <D:getcontentlength>2456789</D:getcontentlength>
        <D:resourcetype/>
        <D:getlastmodified>Fri, 30 Oct 2026 12:00:00 GMT</D:getlastmodified>
      </D:prop>
      <D:status>HTTP/1.1 200 OK</D:status>
    </D:propstat>
  </D:response>
</D:multistatus>"#;

        let resources = parse_webdav_multistatus(sample_xml).unwrap();
        assert_eq!(resources.len(), 2);

        // First is directory
        assert_eq!(resources[0].name, "Documents");
        assert!(resources[0].is_directory);
        assert_eq!(resources[0].content_length, None);

        // Second is file
        assert_eq!(resources[1].name, "report.pdf");
        assert!(!resources[1].is_directory);
        assert_eq!(resources[1].content_length, Some(2456789));
        assert_eq!(resources[1].last_modified.as_deref(), Some("Fri, 30 Oct 2026 12:00:00 GMT"));
    }

    #[test]
    fn test_generate_webdav_auth_header() {
        let auth_basic = generate_webdav_auth_header(Some("admin"), Some("password123"), None).unwrap();
        assert!(auth_basic.starts_with("Basic "));

        let auth_bearer = generate_webdav_auth_header(None, None, Some("secret_token_abc")).unwrap();
        assert_eq!(auth_bearer, "Bearer secret_token_abc");
    }
}
