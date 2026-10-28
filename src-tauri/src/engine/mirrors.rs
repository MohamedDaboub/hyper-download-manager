use serde::{Deserialize, Serialize};
use std::time::Duration;
use reqwest::header::{HeaderMap, HeaderValue, AUTHORIZATION, CONTENT_TYPE};

#[derive(Debug, Clone, Serialize, Deserialize, PartialEq, Eq)]
pub struct MirrorSource {
    pub url: String,
    pub priority: u32,
    pub active: bool,
    pub failed_attempts: u32,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct MetalinkMetadata {
    pub file_name: Option<String>,
    pub total_size: Option<u64>,
    pub sha256: Option<String>,
    pub mirrors: Vec<String>,
}

/// Parses an XML Metalink string (v3 or v4 RFC 5854) to extract file mirrors and checksums.
pub fn parse_metalink(xml: &str) -> Result<MetalinkMetadata, String> {
    let mut mirrors = Vec::new();
    let mut file_name = None;
    let mut total_size = None;
    let mut sha256 = None;

    // Lightweight robust XML tags extractor
    let mut cursor = 0;
    let xml_bytes = xml.as_bytes();

    // 1. Extract file name (<file name="..."> or <name>...</name>)
    if let Some(pos) = xml.find("<file") {
        let rem = &xml[pos..];
        if let Some(tag_end) = rem.find('>') {
            let tag_content = &rem[..tag_end];
            if let Some(name_pos) = tag_content.find("name=\"") {
                let name_rem = &tag_content[name_pos + 6..];
                if let Some(name_end) = name_rem.find('"') {
                    file_name = Some(name_rem[..name_end].to_string());
                }
            }
        }
    }
    if file_name.is_none() {
        if let Some(name) = extract_tag_content(xml, "name") {
            if !name.is_empty() {
                file_name = Some(name);
            }
        }
    }

    // 2. Extract size (<size>123456</size>)
    if let Some(size_str) = extract_tag_content(xml, "size") {
        if let Ok(size) = size_str.trim().parse::<u64>() {
            total_size = Some(size);
        }
    }

    // 3. Extract SHA-256 hash (<hash type="sha-256">...</hash> or <hash type="sha256">...</hash>)
    let mut search_from = 0;
    while let Some(hash_pos) = xml[search_from..].find("<hash") {
        let abs_pos = search_from + hash_pos;
        let rem = &xml[abs_pos..];
        if let Some(tag_end) = rem.find('>') {
            let tag_str = &rem[..tag_end];
            if tag_str.contains("sha-256") || tag_str.contains("sha256") {
                let inner_start = tag_end + 1;
                if let Some(close_pos) = rem[inner_start..].find("</hash>") {
                    let hash_val = rem[inner_start..inner_start + close_pos].trim();
                    if hash_val.len() == 64 {
                        sha256 = Some(hash_val.to_lowercase());
                        break;
                    }
                }
            }
            search_from = abs_pos + tag_end + 1;
        } else {
            break;
        }
    }

    // 4. Extract all URL mirrors (<url>...</url>)
    while cursor < xml_bytes.len() {
        if let Some(start_pos) = xml[cursor..].find("<url") {
            let abs_start = cursor + start_pos;
            let rem = &xml[abs_start..];
            if let Some(tag_end) = rem.find('>') {
                let inner_start = tag_end + 1;
                if let Some(end_pos) = rem[inner_start..].find("</url>") {
                    let url_content = rem[inner_start..inner_start + end_pos].trim();
                    if (url_content.starts_with("http://") || url_content.starts_with("https://") || url_content.starts_with("ftp://"))
                        && !mirrors.contains(&url_content.to_string())
                    {
                        mirrors.push(url_content.to_string());
                    }
                    cursor = abs_start + inner_start + end_pos + 6;
                    continue;
                }
            }
            cursor = abs_start + 4;
        } else {
            break;
        }
    }

    if mirrors.is_empty() {
        return Err("Aucun miroir URL trouvé dans le fichier Metalink".to_string());
    }

    Ok(MetalinkMetadata {
        file_name,
        total_size,
        sha256,
        mirrors,
    })
}

fn extract_tag_content(xml: &str, tag: &str) -> Option<String> {
    let open_tag = format!("<{}>", tag);
    let close_tag = format!("</{}>", tag);

    if let Some(start) = xml.find(&open_tag) {
        let content_start = start + open_tag.len();
        if let Some(end) = xml[content_start..].find(&close_tag) {
            return Some(xml[content_start..content_start + end].trim().to_string());
        }
    }
    None
}

/// Chooses which mirror URL to use for a given segment index.
/// Distributes segments across available mirrors in a round-robin / weighted manner.
pub fn select_mirror_for_segment(primary_url: &str, mirrors: &[String], seg_idx: usize) -> String {
    if mirrors.is_empty() {
        return primary_url.to_string();
    }

    let mut all_mirrors = Vec::with_capacity(mirrors.len() + 1);
    all_mirrors.push(primary_url);
    for m in mirrors {
        if m.as_str() != primary_url && !all_mirrors.contains(&m.as_str()) {
            all_mirrors.push(m.as_str());
        }
    }

    let chosen = all_mirrors[seg_idx % all_mirrors.len()];
    chosen.to_string()
}

/// Resolves a restricted hoster link using a Debrid service API (Real-Debrid or AllDebrid).
pub async fn resolve_debrid_url(
    provider: &str,
    api_key: &str,
    target_url: &str,
) -> Result<String, String> {
    let key = api_key.trim();
    if key.is_empty() {
        return Err("Clé API du débrideur vide".to_string());
    }

    let client = reqwest::Client::builder()
        .timeout(Duration::from_secs(15))
        .build()
        .map_err(|e| e.to_string())?;

    match provider.to_lowercase().as_str() {
        "real_debrid" | "real-debrid" | "realdebrid" => {
            // Real-Debrid API: POST /rest/1.0/unrestrict/link
            let mut headers = HeaderMap::new();
            headers.insert(
                AUTHORIZATION,
                HeaderValue::from_str(&format!("Bearer {}", key))
                    .map_err(|_| "Clé API invalide".to_string())?,
            );
            headers.insert(CONTENT_TYPE, HeaderValue::from_static("application/x-www-form-urlencoded"));

            let params = [("link", target_url)];
            let res = client
                .post("https://api.real-debrid.com/rest/1.0/unrestrict/link")
                .headers(headers)
                .form(&params)
                .send()
                .await
                .map_err(|e| format!("Erreur réseau Real-Debrid : {}", e))?;

            if !res.status().is_success() {
                let status = res.status();
                let err_text = res.text().await.unwrap_or_default();
                return Err(format!("Échec de débridage Real-Debrid ({}) : {}", status, err_text));
            }

            #[derive(Deserialize)]
            struct RdResponse {
                download: Option<String>,
            }

            let data: RdResponse = res.json().await.map_err(|e| format!("Réponse Real-Debrid invalide : {}", e))?;
            data.download.ok_or_else(|| "Aucun lien de téléchargement direct renvoyé par Real-Debrid".to_string())
        }
        "alldebrid" | "all-debrid" => {
            // AllDebrid API: GET https://api.alldebrid.com/v4/link/unlock?agent=hyper-dm&apikey=KEY&link=URL
            let request_url = format!(
                "https://api.alldebrid.com/v4/link/unlock?agent=hyper-dm&apikey={}&link={}",
                key,
                urlencoding_encode(target_url)
            );

            let res = client
                .get(&request_url)
                .send()
                .await
                .map_err(|e| format!("Erreur réseau AllDebrid : {}", e))?;

            if !res.status().is_success() {
                let status = res.status();
                let err_text = res.text().await.unwrap_or_default();
                return Err(format!("Échec de débridage AllDebrid ({}) : {}", status, err_text));
            }

            #[derive(Deserialize)]
            struct AdData {
                link: Option<String>,
            }
            #[derive(Deserialize)]
            struct AdResponse {
                status: String,
                data: Option<AdData>,
            }

            let data: AdResponse = res.json().await.map_err(|e| format!("Réponse AllDebrid invalide : {}", e))?;
            if data.status == "success" {
                if let Some(d) = data.data {
                    if let Some(direct) = d.link {
                        return Ok(direct);
                    }
                }
            }

            Err("Impossible de débrider le lien avec AllDebrid".to_string())
        }
        _ => Err(format!("Fournisseur de débridage non supporté : '{}'", provider)),
    }
}

fn urlencoding_encode(s: &str) -> String {
    let mut out = String::new();
    for b in s.bytes() {
        match b {
            b'a'..=b'z' | b'A'..=b'Z' | b'0'..=b'9' | b'-' | b'_' | b'.' | b'~' => {
                out.push(b as char);
            }
            _ => {
                out.push_str(&format!("%{:02X}", b));
            }
        }
    }
    out
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_parse_metalink_v4() {
        let sample_metalink = r#"<?xml version="1.0" encoding="UTF-8"?>
<metalink xmlns="urn:ietf:params:xml:ns:metalink">
  <file name="ubuntu-24.04-desktop-amd64.iso">
    <size>6012954624</size>
    <hash type="sha-256">2be3a521eb836102604772d2be41496ea208ff96cc7a7f6f578e0d4c1b2f4f2c</hash>
    <url priority="1">https://releases.ubuntu.com/24.04/ubuntu-24.04-desktop-amd64.iso</url>
    <url priority="2">https://fr.releases.ubuntu.com/24.04/ubuntu-24.04-desktop-amd64.iso</url>
    <url priority="3">https://mirrors.kernel.org/ubuntu-releases/24.04/ubuntu-24.04-desktop-amd64.iso</url>
  </file>
</metalink>"#;

        let meta = parse_metalink(sample_metalink).unwrap();
        assert_eq!(meta.file_name, Some("ubuntu-24.04-desktop-amd64.iso".to_string()));
        assert_eq!(meta.total_size, Some(6012954624));
        assert_eq!(meta.sha256, Some("2be3a521eb836102604772d2be41496ea208ff96cc7a7f6f578e0d4c1b2f4f2c".to_string()));
        assert_eq!(meta.mirrors.len(), 3);
        assert_eq!(meta.mirrors[0], "https://releases.ubuntu.com/24.04/ubuntu-24.04-desktop-amd64.iso");
        assert_eq!(meta.mirrors[1], "https://fr.releases.ubuntu.com/24.04/ubuntu-24.04-desktop-amd64.iso");
    }

    #[test]
    fn test_select_mirror_for_segment_distribution() {
        let primary = "https://primary.example.com/file.iso";
        let mirrors = vec![
            "https://mirror1.example.com/file.iso".to_string(),
            "https://mirror2.example.com/file.iso".to_string(),
        ];

        let m0 = select_mirror_for_segment(primary, &mirrors, 0);
        let m1 = select_mirror_for_segment(primary, &mirrors, 1);
        let m2 = select_mirror_for_segment(primary, &mirrors, 2);
        let m3 = select_mirror_for_segment(primary, &mirrors, 3);

        assert_eq!(m0, "https://primary.example.com/file.iso");
        assert_eq!(m1, "https://mirror1.example.com/file.iso");
        assert_eq!(m2, "https://mirror2.example.com/file.iso");
        assert_eq!(m3, "https://primary.example.com/file.iso"); // loops back
    }
}
