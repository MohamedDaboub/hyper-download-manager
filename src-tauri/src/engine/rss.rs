use regex::Regex;
use serde::{Deserialize, Serialize};

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RssFeed {
    pub id: String,
    pub name: String,
    pub url: String,
    pub filter_regex: Option<String>,
    pub target_dir: Option<String>,
    pub category: Option<String>,
    pub check_interval_mins: u32,
    pub last_checked: Option<String>,
    pub enabled: bool,
}

#[derive(Debug, Clone, Serialize, Deserialize)]
pub struct RssItem {
    pub guid: String,
    pub title: String,
    pub link: String,
    pub pub_date: Option<String>,
    pub enclosure_url: Option<String>,
    pub enclosure_length: Option<u64>,
}

/// Parses an XML string containing RSS 2.0 or Atom feed into structured RssItem elements
pub fn parse_feed_xml(xml: &str) -> Result<Vec<RssItem>, String> {
    let mut items = Vec::new();

    let clean_tag = |raw: &str, tag: &str| -> Option<String> {
        let open_tag = format!("<{}>", tag);
        let close_tag = format!("</{}>", tag);
        if let Some(start) = raw.find(&open_tag) {
            let inner_start = start + open_tag.len();
            if let Some(end) = raw[inner_start..].find(&close_tag) {
                let content = &raw[inner_start..inner_start + end];
                let trimmed = content.trim();
                // Strip CDATA if present: <![CDATA[ ... ]]>
                if trimmed.starts_with("<![CDATA[") && trimmed.ends_with("]]>") {
                    let cdata = &trimmed[9..trimmed.len() - 3];
                    return Some(cdata.trim().to_string());
                }
                return Some(trimmed.to_string());
            }
        }
        None
    };

    let extract_attr = |raw: &str, attr: &str| -> Option<String> {
        let needle = format!("{}=", attr);
        if let Some(pos) = raw.find(&needle) {
            let after = &raw[pos + needle.len()..];
            let quote = after.chars().next()?;
            if quote == '"' || quote == '\'' {
                let val = after[1..].split(quote).next()?;
                return Some(val.to_string());
            }
        }
        None
    };

    // 1. Try parsing RSS 2.0 (<item>...</item>)
    let mut cursor = 0;
    while let Some(item_start) = xml[cursor..].find("<item>") {
        let abs_start = cursor + item_start + 6;
        if let Some(item_end) = xml[abs_start..].find("</item>") {
            let item_block = &xml[abs_start..abs_start + item_end];

            let title = clean_tag(item_block, "title").unwrap_or_else(|| "Sans titre".to_string());
            let link = clean_tag(item_block, "link").unwrap_or_default();
            let guid = clean_tag(item_block, "guid").unwrap_or_else(|| link.clone());
            let pub_date = clean_tag(item_block, "pubDate");

            // Look for <enclosure url="..." length="..." />
            let mut enclosure_url = None;
            let mut enclosure_length = None;
            if let Some(enc_pos) = item_block.find("<enclosure ") {
                let enc_slice = &item_block[enc_pos..];
                if let Some(tag_end) = enc_slice.find('>') {
                    let enc_tag = &enc_slice[..tag_end];
                    enclosure_url = extract_attr(enc_tag, "url");
                    if let Some(l_str) = extract_attr(enc_tag, "length") {
                        enclosure_length = l_str.parse::<u64>().ok();
                    }
                }
            }

            let effective_link = enclosure_url.clone().unwrap_or(link);
            if !effective_link.is_empty() {
                items.push(RssItem {
                    guid: if guid.is_empty() { effective_link.clone() } else { guid },
                    title,
                    link: effective_link,
                    pub_date,
                    enclosure_url,
                    enclosure_length,
                });
            }

            cursor = abs_start + item_end + 7;
        } else {
            break;
        }
    }

    // 2. If no items found, try parsing Atom (<entry>...</entry>)
    if items.is_empty() {
        let mut cursor = 0;
        while let Some(entry_start) = xml[cursor..].find("<entry>") {
            let abs_start = cursor + entry_start + 7;
            if let Some(entry_end) = xml[abs_start..].find("</entry>") {
                let entry_block = &xml[abs_start..abs_start + entry_end];

                let title = clean_tag(entry_block, "title").unwrap_or_else(|| "Sans titre".to_string());
                let guid = clean_tag(entry_block, "id").unwrap_or_default();
                let pub_date = clean_tag(entry_block, "updated").or_else(|| clean_tag(entry_block, "published"));

                // Link tag in Atom: <link href="..." />
                let mut link = String::new();
                let mut enclosure_url = None;
                let mut enc_cursor = 0;
                while let Some(l_pos) = entry_block[enc_cursor..].find("<link ") {
                    let l_slice = &entry_block[enc_cursor + l_pos..];
                    if let Some(l_end) = l_slice.find('>') {
                        let l_tag = &l_slice[..l_end];
                        let href = extract_attr(l_tag, "href");
                        let rel = extract_attr(l_tag, "rel");

                        if rel.as_deref() == Some("enclosure") {
                            enclosure_url = href.clone();
                        } else if link.is_empty() {
                            link = href.unwrap_or_default();
                        }
                        enc_cursor += l_pos + l_end + 1;
                    } else {
                        break;
                    }
                }

                let effective_link = enclosure_url.clone().unwrap_or(link);
                if !effective_link.is_empty() {
                    items.push(RssItem {
                        guid: if guid.is_empty() { effective_link.clone() } else { guid },
                        title,
                        link: effective_link,
                        pub_date,
                        enclosure_url,
                        enclosure_length: None,
                    });
                }

                cursor = abs_start + entry_end + 8;
            } else {
                break;
            }
        }
    }

    Ok(items)
}

/// Filters items based on optional regex pattern matching title or link
pub fn filter_feed_items(items: Vec<RssItem>, pattern: Option<&str>) -> Vec<RssItem> {
    if let Some(pat) = pattern {
        let trimmed = pat.trim();
        if trimmed.is_empty() {
            return items;
        }
        if let Ok(re) = Regex::new(trimmed) {
            items.into_iter().filter(|i| re.is_match(&i.title) || re.is_match(&i.link)).collect()
        } else {
            let lower = trimmed.to_lowercase();
            items
                .into_iter()
                .filter(|i| i.title.to_lowercase().contains(&lower) || i.link.to_lowercase().contains(&lower))
                .collect()
        }
    } else {
        items
    }
}

/// Fetches a remote RSS/Atom feed URL and parses all items
pub async fn fetch_feed(client: &reqwest::Client, feed_url: &str) -> Result<Vec<RssItem>, String> {
    let res = client
        .get(feed_url)
        .header(reqwest::header::USER_AGENT, "Mozilla/5.0 HyperDM-RSS/1.19")
        .timeout(std::time::Duration::from_secs(12))
        .send()
        .await
        .map_err(|e| format!("Impossible de joindre le flux ({})", e))?;

    let text = res.text().await.map_err(|e| format!("Erreur lecture flux XML ({})", e))?;
    parse_feed_xml(&text)
}

#[cfg(test)]
pub mod tests {
    use super::*;

    #[test]
    fn test_parse_rss_2_xml() {
        let xml = r#"
            <rss version="2.0">
                <channel>
                    <title>Releases Linux</title>
                    <item>
                        <title>Ubuntu 24.04 LTS (Noble Numbat)</title>
                        <link>https://releases.ubuntu.com/noble/ubuntu-24.04-desktop-amd64.iso</link>
                        <guid>ubuntu-24.04-desktop</guid>
                        <enclosure url="https://releases.ubuntu.com/noble/ubuntu-24.04-desktop-amd64.iso" length="5368709120" type="application/x-iso9660-image" />
                    </item>
                    <item>
                        <title><![CDATA[Debian 12.5 Netinst]]></title>
                        <link>https://cdimage.debian.org/debian-cd/current/amd64/iso-cd/debian-12.5.0-amd64-netinst.iso</link>
                        <guid>debian-12.5.0</guid>
                    </item>
                </channel>
            </rss>
        "#;

        let items = parse_feed_xml(xml).unwrap();
        assert_eq!(items.len(), 2);
        assert_eq!(items[0].title, "Ubuntu 24.04 LTS (Noble Numbat)");
        assert_eq!(items[0].enclosure_length, Some(5368709120));
        assert_eq!(items[1].title, "Debian 12.5 Netinst");
    }

    #[test]
    fn test_filter_feed_items_regex() {
        let items = vec![
            RssItem {
                guid: "1".into(),
                title: "Fedora-Workstation-Live-x86_64-40.iso".into(),
                link: "https://site.com/fedora.iso".into(),
                pub_date: None,
                enclosure_url: None,
                enclosure_length: None,
            },
            RssItem {
                guid: "2".into(),
                title: "Archlinux-2026.04.01-x86_64.iso".into(),
                link: "https://site.com/arch.iso".into(),
                pub_date: None,
                enclosure_url: None,
                enclosure_length: None,
            },
        ];

        let filtered = filter_feed_items(items, Some("(?i)archlinux"));
        assert_eq!(filtered.len(), 1);
        assert_eq!(filtered[0].title, "Archlinux-2026.04.01-x86_64.iso");
    }
}
