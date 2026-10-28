use serde::{Deserialize, Serialize};
use sha1::{Digest, Sha1};

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct TorrentFileItem {
    pub path: String,
    pub length: u64,
    pub selected: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct TorrentMetadata {
    pub info_hash: String,
    pub name: String,
    pub total_size: u64,
    pub piece_length: u64,
    pub pieces_count: usize,
    pub files: Vec<TorrentFileItem>,
    pub trackers: Vec<String>,
    pub web_seeds: Vec<String>,
    pub comment: Option<String>,
    pub created_by: Option<String>,
    pub is_private: bool,
}

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct MagnetMetadata {
    pub info_hash: String,
    pub display_name: String,
    pub trackers: Vec<String>,
    pub exact_length: Option<u64>,
    pub web_seeds: Vec<String>,
}

#[derive(Debug, Clone, PartialEq)]
pub enum BencodeValue {
    Integer(i64),
    ByteString(Vec<u8>),
    List(Vec<BencodeValue>),
    Dict(Vec<(Vec<u8>, BencodeValue)>),
}

impl BencodeValue {
    pub fn as_int(&self) -> Option<i64> {
        match self {
            BencodeValue::Integer(v) => Some(*v),
            _ => None,
        }
    }

    pub fn as_bytes(&self) -> Option<&[u8]> {
        match self {
            BencodeValue::ByteString(bytes) => Some(bytes),
            _ => None,
        }
    }

    pub fn as_str(&self) -> Option<&str> {
        match self {
            BencodeValue::ByteString(bytes) => std::str::from_utf8(bytes).ok(),
            _ => None,
        }
    }

    pub fn as_list(&self) -> Option<&[BencodeValue]> {
        match self {
            BencodeValue::List(list) => Some(list),
            _ => None,
        }
    }

    pub fn get(&self, key: &str) -> Option<&BencodeValue> {
        match self {
            BencodeValue::Dict(entries) => {
                let key_bytes = key.as_bytes();
                entries.iter().find(|(k, _)| k.as_slice() == key_bytes).map(|(_, v)| v)
            }
            _ => None,
        }
    }

    pub fn get_str(&self, key: &str) -> Option<String> {
        self.get(key).and_then(|v| v.as_str().map(|s| s.to_string()))
    }

    pub fn get_int(&self, key: &str) -> Option<i64> {
        self.get(key).and_then(|v| v.as_int())
    }
}

/// Parses a bencoded byte slice into a `BencodeValue`.
pub fn parse_bencode(data: &[u8]) -> Result<BencodeValue, String> {
    let mut cursor = 0;
    parse_bencode_recursive(data, &mut cursor, 0)
}

fn parse_bencode_recursive(data: &[u8], cursor: &mut usize, depth: usize) -> Result<BencodeValue, String> {
    if depth > 100 {
        return Err("Profondeur de récursion Bencode maximale dépassée".to_string());
    }
    if *cursor >= data.len() {
        return Err("Fin de flux inattendue lors de l'analyse Bencode".to_string());
    }

    match data[*cursor] {
        b'i' => {
            *cursor += 1;
            let start = *cursor;
            while *cursor < data.len() && data[*cursor] != b'e' {
                *cursor += 1;
            }
            if *cursor >= data.len() {
                return Err("Entier Bencode non terminé par 'e'".to_string());
            }
            let num_str = std::str::from_utf8(&data[start..*cursor])
                .map_err(|_| "Entier Bencode invalide (non-UTF8)")?;
            let val = num_str.parse::<i64>().map_err(|e| format!("Entier Bencode invalide : {}", e))?;
            *cursor += 1; // consume 'e'
            Ok(BencodeValue::Integer(val))
        }
        b'l' => {
            *cursor += 1;
            let mut list = Vec::new();
            while *cursor < data.len() && data[*cursor] != b'e' {
                list.push(parse_bencode_recursive(data, cursor, depth + 1)?);
            }
            if *cursor >= data.len() {
                return Err("Liste Bencode non terminée par 'e'".to_string());
            }
            *cursor += 1; // consume 'e'
            Ok(BencodeValue::List(list))
        }
        b'd' => {
            *cursor += 1;
            let mut dict = Vec::new();
            while *cursor < data.len() && data[*cursor] != b'e' {
                // Keys in Bencode dicts are always byte strings
                let key = match parse_bencode_recursive(data, cursor, depth + 1)? {
                    BencodeValue::ByteString(bytes) => bytes,
                    _ => return Err("La clé du dictionnaire Bencode doit être une chaîne".to_string()),
                };
                let value = parse_bencode_recursive(data, cursor, depth + 1)?;
                dict.push((key, value));
            }
            if *cursor >= data.len() {
                return Err("Dictionnaire Bencode non terminé par 'e'".to_string());
            }
            *cursor += 1; // consume 'e'
            Ok(BencodeValue::Dict(dict))
        }
        b'0'..=b'9' => {
            let start = *cursor;
            while *cursor < data.len() && data[*cursor].is_ascii_digit() {
                *cursor += 1;
            }
            if *cursor >= data.len() || data[*cursor] != b':' {
                return Err("Longueur de chaîne Bencode sans séparateur ':'".to_string());
            }
            let len_str = std::str::from_utf8(&data[start..*cursor])
                .map_err(|_| "Longueur de chaîne non-UTF8")?;
            let length = len_str.parse::<usize>().map_err(|e| format!("Longueur invalide : {}", e))?;
            *cursor += 1; // consume ':'

            if *cursor + length > data.len() {
                return Err("La chaîne Bencode dépasse la taille des données fournies".to_string());
            }

            let slice = data[*cursor..*cursor + length].to_vec();
            *cursor += length;
            Ok(BencodeValue::ByteString(slice))
        }
        ch => Err(format!("Caractère Bencode inattendu : '{}' (0x{:02x}) à l'offset {}", ch as char, ch, *cursor)),
    }
}

/// Locates the raw byte range of the "info" dictionary inside a bencoded torrent
/// to accurately compute the official SHA-1 `info_hash`.
fn extract_raw_info_dict_slice(data: &[u8]) -> Result<&[u8], String> {
    if data.is_empty() || data[0] != b'd' {
        return Err("Le fichier torrent doit être un dictionnaire Bencode racine".to_string());
    }

    let mut cursor = 1; // Skip root 'd'
    while cursor < data.len() && data[cursor] != b'e' {
        // Parse key
        let key_start = cursor;
        while cursor < data.len() && data[cursor].is_ascii_digit() {
            cursor += 1;
        }
        if cursor >= data.len() || data[cursor] != b':' {
            return Err("Erreur lors de la recherche de clé Bencode".to_string());
        }
        let len_str = std::str::from_utf8(&data[key_start..cursor])
            .map_err(|_| "Longueur de clé invalide")?;
        let key_len = len_str.parse::<usize>().map_err(|_| "Longueur de clé non numérique")?;
        cursor += 1; // Skip ':'

        if cursor + key_len > data.len() {
            return Err("Clé Bencode hors limites".to_string());
        }
        let key_bytes = &data[cursor..cursor + key_len];
        cursor += key_len;

        let val_start = cursor;
        // Parse value by skipping or recursing
        let mut val_cursor = cursor;
        let _ = parse_bencode_recursive(data, &mut val_cursor, 0)?;
        let val_end = val_cursor;
        cursor = val_end;

        if key_bytes == b"info" {
            return Ok(&data[val_start..val_end]);
        }
    }

    Err("Dictionnaire 'info' introuvable dans le fichier .torrent".to_string())
}

/// Decodes standard RFC 4648 Base32 (used by 32-character BitTorrent magnet hashes).
pub fn decode_base32(input: &str) -> Result<Vec<u8>, String> {
    let clean = input.trim().to_ascii_uppercase();
    let mut bits = 0u32;
    let mut bit_count = 0u32;
    let mut out = Vec::new();

    for ch in clean.chars() {
        if ch == '=' {
            break;
        }
        let val = match ch {
            'A'..='Z' => (ch as u8 - b'A') as u32,
            '2'..='7' => (ch as u8 - b'2' + 26) as u32,
            _ => return Err(format!("Caractère Base32 invalide : '{}'", ch)),
        };

        bits = (bits << 5) | val;
        bit_count += 5;

        if bit_count >= 8 {
            bit_count -= 8;
            out.push((bits >> bit_count) as u8);
            bits &= (1 << bit_count) - 1;
        }
    }

    Ok(out)
}

/// Parses a BitTorrent `magnet:` URI according to BEP 0009 and BEP 0053.
pub fn parse_magnet_link(url: &str) -> Result<MagnetMetadata, String> {
    let trimmed = url.trim();
    if !trimmed.starts_with("magnet:") {
        return Err("L'URL ne commence pas par le protocole 'magnet:'".to_string());
    }

    let query_str = trimmed
        .strip_prefix("magnet:?")
        .or_else(|| trimmed.strip_prefix("magnet:"))
        .unwrap_or("");

    let mut info_hash = None;
    let mut display_name = None;
    let mut trackers = Vec::new();
    let mut web_seeds = Vec::new();
    let mut exact_length = None;

    for part in query_str.split('&') {
        if part.is_empty() {
            continue;
        }
        let mut key_val = part.splitn(2, '=');
        let key = key_val.next().unwrap_or("");
        let raw_val = key_val.next().unwrap_or("");
        let val = urlencoding_decode(raw_val);

        match key {
            "xt" => {
                // Exact Topic: urn:btih:<hash> or urn:btmh:<multihash>
                if let Some(hash_part) = val.strip_prefix("urn:btih:") {
                    let cleaned_hash = hash_part.trim().trim_end_matches('=');
                    if cleaned_hash.len() == 40 && cleaned_hash.chars().all(|c| c.is_ascii_hexdigit()) {
                        info_hash = Some(cleaned_hash.to_lowercase());
                    } else if cleaned_hash.len() == 32 || (!cleaned_hash.is_empty() && cleaned_hash.chars().all(|c| c.is_ascii_alphanumeric())) {
                        // Base32 hash (BEP 0009 standard 32-char representation)
                        if let Ok(bytes) = decode_base32(cleaned_hash) {
                            if bytes.len() == 20 {
                                info_hash = Some(hex::encode(bytes));
                            } else if !bytes.is_empty() {
                                let mut padded = bytes;
                                padded.resize(20, 0);
                                info_hash = Some(hex::encode(padded));
                            }
                        }
                    }
                } else if let Some(hash_part) = val.strip_prefix("urn:btmh:") {
                    // BitTorrent v2 multihash (e.g., 1220...)
                    info_hash = Some(hash_part.trim().to_lowercase());
                }
            }
            "dn" => {
                display_name = Some(val.trim().to_string());
            }
            "tr" => {
                let tracker = val.trim().to_string();
                if !tracker.is_empty() && !trackers.contains(&tracker) {
                    trackers.push(tracker);
                }
            }
            "ws" | "as" => {
                // Web seed / Exact source (BEP 19)
                let ws = val.trim().to_string();
                if !ws.is_empty() && !web_seeds.contains(&ws) {
                    web_seeds.push(ws);
                }
            }
            "xl" => {
                // Exact length in bytes
                if let Ok(len) = val.trim().parse::<u64>() {
                    exact_length = Some(len);
                }
            }
            _ => {}
        }
    }

    let final_hash = info_hash.ok_or_else(|| {
        "Empreinte BTIH (urn:btih:...) manquante ou invalide dans le lien magnet".to_string()
    })?;

    let final_name = display_name.unwrap_or_else(|| format!("torrent_{}", &final_hash[..8]));

    Ok(MagnetMetadata {
        info_hash: final_hash,
        display_name: final_name,
        trackers,
        exact_length,
        web_seeds,
    })
}

/// Parses a `.torrent` file buffer into structured `TorrentMetadata`.
pub fn parse_torrent_bytes(data: &[u8]) -> Result<TorrentMetadata, String> {
    let raw_info = extract_raw_info_dict_slice(data)?;
    let mut hasher = Sha1::new();
    hasher.update(raw_info);
    let info_hash = hex::encode(hasher.finalize());

    let root = parse_bencode(data)?;
    let info = root.get("info").ok_or_else(|| "Clé 'info' absente du torrent".to_string())?;

    let name = info
        .get_str("name.utf-8")
        .or_else(|| info.get_str("name"))
        .unwrap_or_else(|| format!("torrent_{}", &info_hash[..8]));

    let piece_length = info.get_int("piece length").unwrap_or(262144) as u64;
    let pieces_count = info
        .get("pieces")
        .and_then(|v| v.as_bytes())
        .map(|b| b.len() / 20)
        .unwrap_or(0);

    let is_private = info.get_int("private").map(|v| v == 1).unwrap_or(false);

    let mut files = Vec::new();
    let mut total_size = 0u64;

    if let Some(files_list) = info.get("files").and_then(|v| v.as_list()) {
        // Multi-file torrent
        for file_val in files_list {
            let length = file_val.get_int("length").unwrap_or(0) as u64;
            let path_parts = if let Some(utf8_paths) = file_val.get("path.utf-8").and_then(|v| v.as_list()) {
                utf8_paths
                    .iter()
                    .filter_map(|p| p.as_str().map(|s| s.to_string()))
                    .collect::<Vec<String>>()
            } else if let Some(std_paths) = file_val.get("path").and_then(|v| v.as_list()) {
                std_paths
                    .iter()
                    .filter_map(|p| p.as_str().map(|s| s.to_string()))
                    .collect::<Vec<String>>()
            } else {
                vec!["inconnu.bin".to_string()]
            };

            let joined_path = path_parts.join("/");
            total_size += length;
            files.push(TorrentFileItem {
                path: joined_path,
                length,
                selected: true,
            });
        }
    } else if let Some(length) = info.get_int("length") {
        // Single-file torrent
        let len_u64 = length as u64;
        total_size = len_u64;
        files.push(TorrentFileItem {
            path: name.clone(),
            length: len_u64,
            selected: true,
        });
    }

    // Extract Trackers
    let mut trackers = Vec::new();
    if let Some(announce) = root.get_str("announce") {
        let clean = announce.trim().to_string();
        if !clean.is_empty() {
            trackers.push(clean);
        }
    }
    if let Some(announce_list) = root.get("announce-list").and_then(|v| v.as_list()) {
        for tier in announce_list {
            if let Some(tier_list) = tier.as_list() {
                for tr in tier_list {
                    if let Some(s) = tr.as_str() {
                        let clean = s.trim().to_string();
                        if !clean.is_empty() && !trackers.contains(&clean) {
                            trackers.push(clean);
                        }
                    }
                }
            }
        }
    }

    // Extract Web Seeds (BEP 19 / url-list)
    let mut web_seeds = Vec::new();
    if let Some(url_list) = root.get("url-list") {
        if let Some(s) = url_list.as_str() {
            let clean = s.trim().to_string();
            if !clean.is_empty() {
                web_seeds.push(clean);
            }
        } else if let Some(list) = url_list.as_list() {
            for item in list {
                if let Some(s) = item.as_str() {
                    let clean = s.trim().to_string();
                    if !clean.is_empty() && !web_seeds.contains(&clean) {
                        web_seeds.push(clean);
                    }
                }
            }
        }
    }

    let comment = root.get_str("comment");
    let created_by = root.get_str("created by");

    Ok(TorrentMetadata {
        info_hash,
        name,
        total_size,
        piece_length,
        pieces_count,
        files,
        trackers,
        web_seeds,
        comment,
        created_by,
        is_private,
    })
}

fn urlencoding_decode(s: &str) -> String {
    let mut result = String::new();
    let bytes = s.as_bytes();
    let mut i = 0;
    while i < bytes.len() {
        if bytes[i] == b'%' && i + 2 < bytes.len() {
            if let Ok(hex_str) = std::str::from_utf8(&bytes[i + 1..i + 3]) {
                if let Ok(byte) = u8::from_str_radix(hex_str, 16) {
                    result.push(byte as char);
                    i += 3;
                    continue;
                }
            }
        } else if bytes[i] == b'+' {
            result.push(' ');
            i += 1;
            continue;
        }
        result.push(bytes[i] as char);
        i += 1;
    }
    result
}

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_bencode_integer() {
        let parsed = parse_bencode(b"i42e").unwrap();
        assert_eq!(parsed.as_int(), Some(42));

        let negative = parse_bencode(b"i-105e").unwrap();
        assert_eq!(negative.as_int(), Some(-105));
    }

    #[test]
    fn test_bencode_byte_string() {
        let parsed = parse_bencode(b"4:spam").unwrap();
        assert_eq!(parsed.as_str(), Some("spam"));
    }

    #[test]
    fn test_bencode_list() {
        let parsed = parse_bencode(b"l4:spami42ee").unwrap();
        let list = parsed.as_list().unwrap();
        assert_eq!(list.len(), 2);
        assert_eq!(list[0].as_str(), Some("spam"));
        assert_eq!(list[1].as_int(), Some(42));
    }

    #[test]
    fn test_bencode_dict() {
        let parsed = parse_bencode(b"d3:bar4:spam3:fooi42ee").unwrap();
        assert_eq!(parsed.get_str("bar"), Some("spam".to_string()));
        assert_eq!(parsed.get_int("foo"), Some(42));
    }

    #[test]
    fn test_parse_magnet_hex() {
        let magnet_url = "magnet:?xt=urn:btih:da39a3ee5e6b4b0d3255bfef95601890afd80709&dn=Ubuntu+24.04+LTS&tr=https%3A%2F%2Ftracker.ubuntu.com%2Fannounce&xl=2684354560";
        let meta = parse_magnet_link(magnet_url).unwrap();

        assert_eq!(meta.info_hash, "da39a3ee5e6b4b0d3255bfef95601890afd80709");
        assert_eq!(meta.display_name, "Ubuntu 24.04 LTS");
        assert_eq!(meta.trackers, vec!["https://tracker.ubuntu.com/announce"]);
        assert_eq!(meta.exact_length, Some(2684354560));
    }

    #[test]
    fn test_parse_magnet_base32() {
        // Standard 32-character base32 hash representation
        let magnet_url = "magnet:?xt=urn:btih:MFRGGZDFMY2W22LMNRQXA33TNBSWY3DP&dn=TestBase32";
        let meta = parse_magnet_link(magnet_url).unwrap();
        assert_eq!(meta.display_name, "TestBase32");
        assert_eq!(meta.info_hash.len(), 40);
    }

    #[test]
    fn test_parse_torrent_single_file() {
        // Construct a synthetic valid bencoded torrent
        // "http://tracker.archlinux.org:6969" has 33 chars -> "33:"
        let torrent_data = b"d8:announce33:http://tracker.archlinux.org:69694:infod6:lengthi1048576e4:name13:archlinux.iso12:piece lengthi262144e6:pieces20:12345678901234567890ee";
        let meta = parse_torrent_bytes(torrent_data).unwrap();

        assert_eq!(meta.name, "archlinux.iso");
        assert_eq!(meta.total_size, 1048576);
        assert_eq!(meta.piece_length, 262144);
        assert_eq!(meta.pieces_count, 1);
        assert_eq!(meta.files.len(), 1);
        assert_eq!(meta.files[0].path, "archlinux.iso");
        assert_eq!(meta.files[0].length, 1048576);
        assert_eq!(meta.trackers, vec!["http://tracker.archlinux.org:6969"]);
        assert_eq!(meta.info_hash.len(), 40);
    }

    #[test]
    fn test_parse_torrent_multi_file() {
        // Construct multi-file torrent
        // "docs1" is 5 chars -> "5:docs1"
        // "readme.txt" is 10 chars -> "10:readme.txt"
        // "data.bin" is 8 chars -> "8:data.bin"
        let torrent_data = b"d4:infod5:filesld6:lengthi500e4:pathl5:docs110:readme.txteed6:lengthi1500e4:pathl8:data.bineee4:name7:my_pack12:piece lengthi16384e6:pieces20:12345678901234567890ee";
        let meta = parse_torrent_bytes(torrent_data).unwrap();

        assert_eq!(meta.name, "my_pack");
        assert_eq!(meta.total_size, 2000);
        assert_eq!(meta.files.len(), 2);
        assert_eq!(meta.files[0].path, "docs1/readme.txt");
        assert_eq!(meta.files[0].length, 500);
        assert_eq!(meta.files[1].path, "data.bin");
        assert_eq!(meta.files[1].length, 1500);
    }
}
