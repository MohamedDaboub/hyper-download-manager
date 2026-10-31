use std::net::{Ipv4Addr, SocketAddrV4};
use chrono::{DateTime, Utc};
use serde::{Deserialize, Serialize};
use sha1::{Digest, Sha1};

use super::torrent::{parse_bencode, BencodeValue};

/// Magic protocol ID for BitTorrent UDP Tracker (BEP 15)
pub const UDP_TRACKER_PROTOCOL_ID: u64 = 0x041727101980;

/// Standard peer wire handshake prefix (BEP 3)
pub const P2P_PROTOCOL_STR: &[u8; 19] = b"BitTorrent protocol";

/// Standard piece block size (16 KiB)
pub const STANDARD_BLOCK_SIZE: u32 = 16384;

// ============================================================================
// 1. UDP Tracker Protocol (BEP 15)
// ============================================================================

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct UdpAnnounceResponse {
    pub transaction_id: u32,
    pub interval: u32,
    pub leechers: u32,
    pub seeders: u32,
    pub peers: Vec<SocketAddrV4>,
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct UdpScrapeItem {
    pub seeders: u32,
    pub completed: u32,
    pub leechers: u32,
}

/// Builds a 16-byte UDP Tracker Connect Request packet (Action 0).
pub fn build_udp_connect_request(transaction_id: u32) -> Vec<u8> {
    let mut buf = Vec::with_capacity(16);
    buf.extend_from_slice(&UDP_TRACKER_PROTOCOL_ID.to_be_bytes()); // 8 bytes: protocol_id
    buf.extend_from_slice(&0u32.to_be_bytes()); // 4 bytes: action = 0 (connect)
    buf.extend_from_slice(&transaction_id.to_be_bytes()); // 4 bytes: transaction_id
    buf
}

/// Parses a 16-byte UDP Tracker Connect Response packet.
pub fn parse_udp_connect_response(data: &[u8]) -> Result<(u32, u64), String> {
    if data.len() < 16 {
        return Err(format!("Paquet réponse UDP connect trop court : {} octets (attendu >= 16)", data.len()));
    }
    let action = u32::from_be_bytes([data[0], data[1], data[2], data[3]]);
    if action != 0 {
        return Err(format!("Action UDP inattendue : {} (attendu 0 pour connect)", action));
    }
    let transaction_id = u32::from_be_bytes([data[4], data[5], data[6], data[7]]);
    let connection_id = u64::from_be_bytes([
        data[8], data[9], data[10], data[11],
        data[12], data[13], data[14], data[15],
    ]);
    Ok((transaction_id, connection_id))
}

/// Builds a 98-byte UDP Tracker Announce Request packet (Action 1).
pub fn build_udp_announce_request(
    connection_id: u64,
    transaction_id: u32,
    info_hash: &[u8; 20],
    peer_id: &[u8; 20],
    downloaded: u64,
    left: u64,
    uploaded: u64,
    event: u32, // 0: none, 1: completed, 2: started, 3: stopped
    port: u16,
) -> Vec<u8> {
    let mut buf = Vec::with_capacity(98);
    buf.extend_from_slice(&connection_id.to_be_bytes()); // 8 bytes
    buf.extend_from_slice(&1u32.to_be_bytes()); // 4 bytes: action = 1 (announce)
    buf.extend_from_slice(&transaction_id.to_be_bytes()); // 4 bytes
    buf.extend_from_slice(info_hash); // 20 bytes
    buf.extend_from_slice(peer_id); // 20 bytes
    buf.extend_from_slice(&downloaded.to_be_bytes()); // 8 bytes
    buf.extend_from_slice(&left.to_be_bytes()); // 8 bytes
    buf.extend_from_slice(&uploaded.to_be_bytes()); // 8 bytes
    buf.extend_from_slice(&event.to_be_bytes()); // 4 bytes
    buf.extend_from_slice(&0u32.to_be_bytes()); // 4 bytes: IP address (default 0)
    buf.extend_from_slice(&rand_key().to_be_bytes()); // 4 bytes: key
    buf.extend_from_slice(&(-1i32).to_be_bytes()); // 4 bytes: num_want (-1 default)
    buf.extend_from_slice(&port.to_be_bytes()); // 2 bytes: port
    buf
}

fn rand_key() -> u32 {
    let mut key_bytes = [0u8; 4];
    rand::Rng::fill(&mut rand::thread_rng(), &mut key_bytes);
    u32::from_be_bytes(key_bytes)
}

/// Parses a UDP Tracker Announce Response packet.
pub fn parse_udp_announce_response(data: &[u8]) -> Result<UdpAnnounceResponse, String> {
    if data.len() < 20 {
        return Err(format!("Paquet réponse UDP announce trop court : {} octets (attendu >= 20)", data.len()));
    }
    let action = u32::from_be_bytes([data[0], data[1], data[2], data[3]]);
    if action != 1 {
        return Err(format!("Action UDP inattendue : {} (attendu 1 pour announce)", action));
    }
    let transaction_id = u32::from_be_bytes([data[4], data[5], data[6], data[7]]);
    let interval = u32::from_be_bytes([data[8], data[9], data[10], data[11]]);
    let leechers = u32::from_be_bytes([data[12], data[13], data[14], data[15]]);
    let seeders = u32::from_be_bytes([data[16], data[17], data[18], data[19]]);

    let mut peers = Vec::new();
    let mut cursor = 20;
    while cursor + 6 <= data.len() {
        let ip = Ipv4Addr::new(data[cursor], data[cursor + 1], data[cursor + 2], data[cursor + 3]);
        let port = u16::from_be_bytes([data[cursor + 4], data[cursor + 5]]);
        peers.push(SocketAddrV4::new(ip, port));
        cursor += 6;
    }

    Ok(UdpAnnounceResponse {
        transaction_id,
        interval,
        leechers,
        seeders,
        peers,
    })
}

/// Builds a UDP Tracker Scrape Request packet (Action 2).
pub fn build_udp_scrape_request(connection_id: u64, transaction_id: u32, info_hashes: &[[u8; 20]]) -> Vec<u8> {
    let mut buf = Vec::with_capacity(16 + info_hashes.len() * 20);
    buf.extend_from_slice(&connection_id.to_be_bytes());
    buf.extend_from_slice(&2u32.to_be_bytes()); // action = 2 (scrape)
    buf.extend_from_slice(&transaction_id.to_be_bytes());
    for hash in info_hashes {
        buf.extend_from_slice(hash);
    }
    buf
}

/// Parses a UDP Tracker Scrape Response packet.
pub fn parse_udp_scrape_response(data: &[u8]) -> Result<Vec<UdpScrapeItem>, String> {
    if data.len() < 8 {
        return Err("Paquet scrape UDP trop court".to_string());
    }
    let action = u32::from_be_bytes([data[0], data[1], data[2], data[3]]);
    if action != 2 {
        return Err(format!("Action UDP scrape inattendue : {}", action));
    }
    let mut cursor = 8;
    let mut items = Vec::new();
    while cursor + 12 <= data.len() {
        let seeders = u32::from_be_bytes([data[cursor], data[cursor + 1], data[cursor + 2], data[cursor + 3]]);
        let completed = u32::from_be_bytes([data[cursor + 4], data[cursor + 5], data[cursor + 6], data[cursor + 7]]);
        let leechers = u32::from_be_bytes([data[cursor + 8], data[cursor + 9], data[cursor + 10], data[cursor + 11]]);
        items.push(UdpScrapeItem { seeders, completed, leechers });
        cursor += 12;
    }
    Ok(items)
}

// ============================================================================
// 2. HTTP Tracker Protocol (BEP 3)
// ============================================================================

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct HttpTrackerResponse {
    pub interval: u64,
    pub complete: Option<u64>,
    pub incomplete: Option<u64>,
    pub peers: Vec<SocketAddrV4>,
}

/// Encodes binary bytes (e.g. 20-byte info_hash) into standard RFC 3986 percent-encoding.
pub fn urlencode_binary(bytes: &[u8]) -> String {
    let mut out = String::with_capacity(bytes.len() * 3);
    for &b in bytes {
        if b.is_ascii_alphanumeric() || b == b'-' || b == b'_' || b == b'.' || b == b'~' {
            out.push(b as char);
        } else {
            out.push_str(&format!("%{:02X}", b));
        }
    }
    out
}

/// Builds an HTTP Announce URL with standard BEP 3 parameters.
pub fn build_http_announce_url(
    base_url: &str,
    info_hash: &[u8; 20],
    peer_id: &[u8; 20],
    port: u16,
    uploaded: u64,
    downloaded: u64,
    left: u64,
    event: Option<&str>,
) -> String {
    let sep = if base_url.contains('?') { "&" } else { "?" };
    let mut url = format!(
        "{}{}info_hash={}&peer_id={}&port={}&uploaded={}&downloaded={}&left={}&compact=1",
        base_url,
        sep,
        urlencode_binary(info_hash),
        urlencode_binary(peer_id),
        port,
        uploaded,
        downloaded,
        left
    );
    if let Some(ev) = event {
        if !ev.is_empty() {
            url.push_str(&format!("&event={}", ev));
        }
    }
    url
}

/// Parses a bencoded HTTP tracker response.
pub fn parse_http_tracker_response(body: &[u8]) -> Result<HttpTrackerResponse, String> {
    let root = parse_bencode(body)?;
    let interval = root.get_int("interval").unwrap_or(1800) as u64;
    let complete = root.get_int("complete").map(|v| v as u64);
    let incomplete = root.get_int("incomplete").map(|v| v as u64);

    let mut peers = Vec::new();
    if let Some(peer_val) = root.get("peers") {
        match peer_val {
            // Compact binary representation (6 bytes per peer: 4 bytes IP, 2 bytes port)
            BencodeValue::ByteString(bytes) => {
                let mut cursor = 0;
                while cursor + 6 <= bytes.len() {
                    let ip = Ipv4Addr::new(bytes[cursor], bytes[cursor + 1], bytes[cursor + 2], bytes[cursor + 3]);
                    let port = u16::from_be_bytes([bytes[cursor + 4], bytes[cursor + 5]]);
                    peers.push(SocketAddrV4::new(ip, port));
                    cursor += 6;
                }
            }
            // Dictionary list representation
            BencodeValue::List(list) => {
                for item in list {
                    if let (Some(ip_str), Some(port)) = (item.get_str("ip"), item.get_int("port")) {
                        if let Ok(ip) = ip_str.parse::<Ipv4Addr>() {
                            peers.push(SocketAddrV4::new(ip, port as u16));
                        }
                    }
                }
            }
            _ => {}
        }
    }

    Ok(HttpTrackerResponse {
        interval,
        complete,
        incomplete,
        peers,
    })
}

// ============================================================================
// 3. Peer Wire Protocol (BEP 3 & BEP 10 Extensions)
// ============================================================================

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PeerHandshake {
    pub reserved: [u8; 8],
    pub info_hash: [u8; 20],
    pub peer_id: [u8; 20],
    pub extension_protocol_supported: bool,
}

/// Builds a 68-byte standard BitTorrent peer handshake.
pub fn build_peer_handshake(info_hash: &[u8; 20], peer_id: &[u8; 20], enable_extensions: bool) -> [u8; 68] {
    let mut buf = [0u8; 68];
    buf[0] = 19; // length of protocol string
    buf[1..20].copy_from_slice(P2P_PROTOCOL_STR);
    if enable_extensions {
        // BEP 10 extension protocol bit (20th bit from right, i.e., byte index 5, bit 0x10)
        buf[25] |= 0x10;
    }
    buf[28..48].copy_from_slice(info_hash);
    buf[48..68].copy_from_slice(peer_id);
    buf
}

/// Parses a 68-byte BitTorrent peer handshake.
pub fn parse_peer_handshake(data: &[u8]) -> Result<PeerHandshake, String> {
    if data.len() < 68 {
        return Err(format!("Handshake pair trop court : {} octets (attendu 68)", data.len()));
    }
    if data[0] != 19 || &data[1..20] != P2P_PROTOCOL_STR {
        return Err("Protocole BitTorrent invalide dans le handshake".to_string());
    }
    let mut reserved = [0u8; 8];
    reserved.copy_from_slice(&data[20..28]);

    let mut info_hash = [0u8; 20];
    info_hash.copy_from_slice(&data[28..48]);

    let mut peer_id = [0u8; 20];
    peer_id.copy_from_slice(&data[48..68]);

    let extension_protocol_supported = (reserved[5] & 0x10) != 0;

    Ok(PeerHandshake {
        reserved,
        info_hash,
        peer_id,
        extension_protocol_supported,
    })
}

/// Standard Peer Wire message types (BEP 3)
#[derive(Debug, Clone, PartialEq, Eq)]
pub enum PeerWireMessage {
    KeepAlive,
    Choke,
    Unchoke,
    Interested,
    NotInterested,
    Have { piece_index: u32 },
    Bitfield { bits: Vec<u8> },
    Request { index: u32, begin: u32, length: u32 },
    Piece { index: u32, begin: u32, data: Vec<u8> },
    Cancel { index: u32, begin: u32, length: u32 },
    Port { listen_port: u16 },
    Extended { ext_id: u8, payload: Vec<u8> },
}

/// Serializes a PeerWireMessage into a framing buffer `[4-byte len][id][payload]`.
pub fn serialize_peer_message(msg: &PeerWireMessage) -> Vec<u8> {
    match msg {
        PeerWireMessage::KeepAlive => 0u32.to_be_bytes().to_vec(),
        PeerWireMessage::Choke => {
            let mut buf = 1u32.to_be_bytes().to_vec();
            buf.push(0);
            buf
        }
        PeerWireMessage::Unchoke => {
            let mut buf = 1u32.to_be_bytes().to_vec();
            buf.push(1);
            buf
        }
        PeerWireMessage::Interested => {
            let mut buf = 1u32.to_be_bytes().to_vec();
            buf.push(2);
            buf
        }
        PeerWireMessage::NotInterested => {
            let mut buf = 1u32.to_be_bytes().to_vec();
            buf.push(3);
            buf
        }
        PeerWireMessage::Have { piece_index } => {
            let mut buf = 5u32.to_be_bytes().to_vec();
            buf.push(4);
            buf.extend_from_slice(&piece_index.to_be_bytes());
            buf
        }
        PeerWireMessage::Bitfield { bits } => {
            let len = 1 + bits.len() as u32;
            let mut buf = len.to_be_bytes().to_vec();
            buf.push(5);
            buf.extend_from_slice(bits);
            buf
        }
        PeerWireMessage::Request { index, begin, length } => {
            let mut buf = 13u32.to_be_bytes().to_vec();
            buf.push(6);
            buf.extend_from_slice(&index.to_be_bytes());
            buf.extend_from_slice(&begin.to_be_bytes());
            buf.extend_from_slice(&length.to_be_bytes());
            buf
        }
        PeerWireMessage::Piece { index, begin, data } => {
            let len = 9 + data.len() as u32;
            let mut buf = len.to_be_bytes().to_vec();
            buf.push(7);
            buf.extend_from_slice(&index.to_be_bytes());
            buf.extend_from_slice(&begin.to_be_bytes());
            buf.extend_from_slice(data);
            buf
        }
        PeerWireMessage::Cancel { index, begin, length } => {
            let mut buf = 13u32.to_be_bytes().to_vec();
            buf.push(8);
            buf.extend_from_slice(&index.to_be_bytes());
            buf.extend_from_slice(&begin.to_be_bytes());
            buf.extend_from_slice(&length.to_be_bytes());
            buf
        }
        PeerWireMessage::Port { listen_port } => {
            let mut buf = 3u32.to_be_bytes().to_vec();
            buf.push(9);
            buf.extend_from_slice(&listen_port.to_be_bytes());
            buf
        }
        PeerWireMessage::Extended { ext_id, payload } => {
            let len = 2 + payload.len() as u32;
            let mut buf = len.to_be_bytes().to_vec();
            buf.push(20);
            buf.push(*ext_id);
            buf.extend_from_slice(payload);
            buf
        }
    }
}

/// Parses a peer wire message from a streaming byte slice.
/// Returns `Ok(Some((message, consumed_bytes)))` if a complete frame was parsed,
/// or `Ok(None)` if more bytes are required.
pub fn parse_peer_message(data: &[u8]) -> Result<Option<(PeerWireMessage, usize)>, String> {
    if data.len() < 4 {
        return Ok(None);
    }
    let length = u32::from_be_bytes([data[0], data[1], data[2], data[3]]) as usize;
    if length == 0 {
        return Ok(Some((PeerWireMessage::KeepAlive, 4)));
    }
    if data.len() < 4 + length {
        return Ok(None); // Need more bytes
    }

    let id = data[4];
    let payload = &data[5..4 + length];
    let consumed = 4 + length;

    let msg = match id {
        0 => PeerWireMessage::Choke,
        1 => PeerWireMessage::Unchoke,
        2 => PeerWireMessage::Interested,
        3 => PeerWireMessage::NotInterested,
        4 => {
            if payload.len() < 4 {
                return Err("Message Have invalide".to_string());
            }
            let piece_index = u32::from_be_bytes([payload[0], payload[1], payload[2], payload[3]]);
            PeerWireMessage::Have { piece_index }
        }
        5 => PeerWireMessage::Bitfield { bits: payload.to_vec() },
        6 => {
            if payload.len() < 12 {
                return Err("Message Request invalide".to_string());
            }
            let index = u32::from_be_bytes([payload[0], payload[1], payload[2], payload[3]]);
            let begin = u32::from_be_bytes([payload[4], payload[5], payload[6], payload[7]]);
            let length = u32::from_be_bytes([payload[8], payload[9], payload[10], payload[11]]);
            PeerWireMessage::Request { index, begin, length }
        }
        7 => {
            if payload.len() < 8 {
                return Err("Message Piece invalide".to_string());
            }
            let index = u32::from_be_bytes([payload[0], payload[1], payload[2], payload[3]]);
            let begin = u32::from_be_bytes([payload[4], payload[5], payload[6], payload[7]]);
            let data_block = payload[8..].to_vec();
            PeerWireMessage::Piece { index, begin, data: data_block }
        }
        8 => {
            if payload.len() < 12 {
                return Err("Message Cancel invalide".to_string());
            }
            let index = u32::from_be_bytes([payload[0], payload[1], payload[2], payload[3]]);
            let begin = u32::from_be_bytes([payload[4], payload[5], payload[6], payload[7]]);
            let length = u32::from_be_bytes([payload[8], payload[9], payload[10], payload[11]]);
            PeerWireMessage::Cancel { index, begin, length }
        }
        9 => {
            if payload.len() < 2 {
                return Err("Message Port invalide".to_string());
            }
            let listen_port = u16::from_be_bytes([payload[0], payload[1]]);
            PeerWireMessage::Port { listen_port }
        }
        20 => {
            if payload.is_empty() {
                return Err("Message Extended vide".to_string());
            }
            let ext_id = payload[0];
            let ext_payload = payload[1..].to_vec();
            PeerWireMessage::Extended { ext_id, payload: ext_payload }
        }
        other => return Err(format!("ID de message BitTorrent inconnu : {}", other)),
    };

    Ok(Some((msg, consumed)))
}

// ============================================================================
// 4. DHT Kademlia (BEP 5) & Peer Exchange (BEP 11)
// ============================================================================

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct DhtResponse {
    pub transaction_id: String,
    pub nodes: Vec<(String, SocketAddrV4)>, // node_id_hex, socket_addr
    pub peers: Vec<SocketAddrV4>,
}

/// Builds a bencoded DHT `ping` query (BEP 5).
pub fn build_dht_ping(node_id: &[u8; 20], transaction_id: &str) -> Vec<u8> {
    format!(
        "d1:ad2:id20:{}e1:q4:ping1:t{}:{}1:y1:qe",
        std::str::from_utf8(node_id).unwrap_or(""),
        transaction_id.len(),
        transaction_id
    )
    .into_bytes()
}

/// Builds a bencoded DHT `get_peers` query (BEP 5).
pub fn build_dht_get_peers(node_id: &[u8; 20], info_hash: &[u8; 20], transaction_id: &str) -> Vec<u8> {
    let mut buf = Vec::new();
    buf.extend_from_slice(b"d1:ad2:id20:");
    buf.extend_from_slice(node_id);
    buf.extend_from_slice(b"9:info_hash20:");
    buf.extend_from_slice(info_hash);
    buf.extend_from_slice(b"e1:q9:get_peers1:t");
    buf.extend_from_slice(format!("{}:{}", transaction_id.len(), transaction_id).as_bytes());
    buf.extend_from_slice(b"1:y1:qe");
    buf
}

/// Parses a bencoded DHT response (BEP 5).
pub fn parse_dht_response(data: &[u8]) -> Result<DhtResponse, String> {
    let root = parse_bencode(data)?;
    let transaction_id = root.get_str("t").unwrap_or_default();

    let mut peers = Vec::new();
    let mut nodes = Vec::new();

    if let Some(r_dict) = root.get("r") {
        // Check for compact peer list in values
        if let Some(BencodeValue::List(vals)) = r_dict.get("values") {
            for v in vals {
                if let Some(bytes) = v.as_bytes() {
                    if bytes.len() == 6 {
                        let ip = Ipv4Addr::new(bytes[0], bytes[1], bytes[2], bytes[3]);
                        let port = u16::from_be_bytes([bytes[4], bytes[5]]);
                        peers.push(SocketAddrV4::new(ip, port));
                    }
                }
            }
        }

        // Check for compact node list (26 bytes: 20 bytes node_id, 4 bytes IP, 2 bytes port)
        if let Some(BencodeValue::ByteString(node_bytes)) = r_dict.get("nodes") {
            let mut cursor = 0;
            while cursor + 26 <= node_bytes.len() {
                let node_id_hex = hex::encode(&node_bytes[cursor..cursor + 20]);
                let ip = Ipv4Addr::new(
                    node_bytes[cursor + 20],
                    node_bytes[cursor + 21],
                    node_bytes[cursor + 22],
                    node_bytes[cursor + 23],
                );
                let port = u16::from_be_bytes([node_bytes[cursor + 24], node_bytes[cursor + 25]]);
                nodes.push((node_id_hex, SocketAddrV4::new(ip, port)));
                cursor += 26;
            }
        }
    }

    Ok(DhtResponse {
        transaction_id,
        nodes,
        peers,
    })
}

#[derive(Debug, Clone, PartialEq, Eq)]
pub struct PexData {
    pub added: Vec<SocketAddrV4>,
    pub dropped: Vec<SocketAddrV4>,
}

/// Builds a bencoded Peer Exchange (PEX BEP 11) extension payload.
pub fn build_pex_message(added_peers: &[SocketAddrV4], dropped_peers: &[SocketAddrV4]) -> Vec<u8> {
    let mut added_bytes = Vec::with_capacity(added_peers.len() * 6);
    for peer in added_peers {
        added_bytes.extend_from_slice(&peer.ip().octets());
        added_bytes.extend_from_slice(&peer.port().to_be_bytes());
    }

    let mut dropped_bytes = Vec::with_capacity(dropped_peers.len() * 6);
    for peer in dropped_peers {
        dropped_bytes.extend_from_slice(&peer.ip().octets());
        dropped_bytes.extend_from_slice(&peer.port().to_be_bytes());
    }

    let mut buf = Vec::new();
    buf.extend_from_slice(b"d5:added");
    buf.extend_from_slice(format!("{}:", added_bytes.len()).as_bytes());
    buf.extend_from_slice(&added_bytes);

    buf.extend_from_slice(b"7:dropped");
    buf.extend_from_slice(format!("{}:", dropped_bytes.len()).as_bytes());
    buf.extend_from_slice(&dropped_bytes);
    buf.push(b'e');
    buf
}

/// Parses a bencoded PEX message payload (BEP 11).
pub fn parse_pex_message(payload: &[u8]) -> Result<PexData, String> {
    let root = parse_bencode(payload)?;
    let mut added = Vec::new();
    let mut dropped = Vec::new();

    if let Some(bytes) = root.get("added").and_then(|v| v.as_bytes()) {
        let mut cursor = 0;
        while cursor + 6 <= bytes.len() {
            let ip = Ipv4Addr::new(bytes[cursor], bytes[cursor + 1], bytes[cursor + 2], bytes[cursor + 3]);
            let port = u16::from_be_bytes([bytes[cursor + 4], bytes[cursor + 5]]);
            added.push(SocketAddrV4::new(ip, port));
            cursor += 6;
        }
    }

    if let Some(bytes) = root.get("dropped").and_then(|v| v.as_bytes()) {
        let mut cursor = 0;
        while cursor + 6 <= bytes.len() {
            let ip = Ipv4Addr::new(bytes[cursor], bytes[cursor + 1], bytes[cursor + 2], bytes[cursor + 3]);
            let port = u16::from_be_bytes([bytes[cursor + 4], bytes[cursor + 5]]);
            dropped.push(SocketAddrV4::new(ip, port));
            cursor += 6;
        }
    }

    Ok(PexData { added, dropped })
}

// ============================================================================
// 5. Bitfield, Sequential Selection & Verification
// ============================================================================

/// Represents piece availability bitfield
#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub struct TorrentBitfield {
    pub num_pieces: usize,
    pub bytes: Vec<u8>,
}

impl TorrentBitfield {
    pub fn new(num_pieces: usize) -> Self {
        let num_bytes = (num_pieces + 7) / 8;
        Self {
            num_pieces,
            bytes: vec![0u8; num_bytes],
        }
    }

    pub fn from_bytes(bytes: &[u8], num_pieces: usize) -> Self {
        let mut bf = Self::new(num_pieces);
        let len = bytes.len().min(bf.bytes.len());
        bf.bytes[..len].copy_from_slice(&bytes[..len]);
        bf
    }

    pub fn set_piece(&mut self, index: usize, has_piece: bool) {
        if index >= self.num_pieces {
            return;
        }
        let byte_idx = index / 8;
        let bit_idx = 7 - (index % 8);
        if has_piece {
            self.bytes[byte_idx] |= 1 << bit_idx;
        } else {
            self.bytes[byte_idx] &= !(1 << bit_idx);
        }
    }

    pub fn has_piece(&self, index: usize) -> bool {
        if index >= self.num_pieces {
            return false;
        }
        let byte_idx = index / 8;
        let bit_idx = 7 - (index % 8);
        (self.bytes[byte_idx] & (1 << bit_idx)) != 0
    }

    pub fn count_completed(&self) -> usize {
        (0..self.num_pieces).filter(|&i| self.has_piece(i)).count()
    }

    pub fn is_complete(&self) -> bool {
        self.count_completed() == self.num_pieces
    }

    pub fn completion_ratio(&self) -> f64 {
        if self.num_pieces == 0 {
            return 1.0;
        }
        self.count_completed() as f64 / self.num_pieces as f64
    }

    pub fn missing_pieces(&self) -> Vec<usize> {
        (0..self.num_pieces).filter(|&i| !self.has_piece(i)).collect()
    }

    pub fn to_hex(&self) -> String {
        hex::encode(&self.bytes)
    }
}

#[derive(Debug, Clone, Copy, PartialEq, Eq, Serialize, Deserialize)]
pub enum PieceSelectorMode {
    /// Rarest piece across swarm first (standard torrent efficiency)
    RarestFirst,
    /// Linear sequential order (0, 1, 2...) for immediate streaming preview
    Sequential,
}

/// Chooses the next optimal piece index to request.
pub fn select_next_piece(
    mode: PieceSelectorMode,
    my_bitfield: &TorrentBitfield,
    peer_bitfields: &[TorrentBitfield],
) -> Option<usize> {
    let missing = my_bitfield.missing_pieces();
    if missing.is_empty() {
        return None;
    }

    match mode {
        PieceSelectorMode::Sequential => {
            // First missing piece in linear order
            missing.first().copied()
        }
        PieceSelectorMode::RarestFirst => {
            if peer_bitfields.is_empty() {
                return missing.first().copied();
            }

            // Compute rarity: how many peers have piece i
            let mut rarest_idx = missing[0];
            let mut min_availability = usize::MAX;

            for &piece_idx in &missing {
                let avail = peer_bitfields.iter().filter(|bf| bf.has_piece(piece_idx)).count();
                if avail > 0 && avail < min_availability {
                    min_availability = avail;
                    rarest_idx = piece_idx;
                }
            }

            Some(rarest_idx)
        }
    }
}

/// Verifies a complete piece against its expected 20-byte SHA-1 hash from torrent metadata.
pub fn verify_piece_sha1(piece_data: &[u8], expected_sha1: &[u8; 20]) -> bool {
    let mut hasher = Sha1::new();
    hasher.update(piece_data);
    let digest = hasher.finalize();
    digest.as_slice() == expected_sha1.as_slice()
}

// ============================================================================
// 6. Seeding Policy & Ratio Rules
// ============================================================================

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct TorrentSeedingPolicy {
    pub target_ratio: Option<f64>,
    pub max_seed_time_minutes: Option<u64>,
    pub upload_limit_bytes_per_sec: Option<u64>,
}

impl Default for TorrentSeedingPolicy {
    fn default() -> Self {
        Self {
            target_ratio: Some(1.0),
            max_seed_time_minutes: Some(1440), // 24 hours
            upload_limit_bytes_per_sec: None, // unlimited by default
        }
    }
}

impl TorrentSeedingPolicy {
    pub fn calculate_ratio(uploaded_bytes: u64, downloaded_bytes: u64) -> f64 {
        if downloaded_bytes == 0 {
            if uploaded_bytes > 0 { 999.0 } else { 0.0 }
        } else {
            uploaded_bytes as f64 / downloaded_bytes as f64
        }
    }

    pub fn should_stop_seeding(
        &self,
        uploaded_bytes: u64,
        downloaded_bytes: u64,
        seed_started_at: Option<DateTime<Utc>>,
    ) -> bool {
        // Check ratio threshold
        if let Some(target) = self.target_ratio {
            if target > 0.0 && Self::calculate_ratio(uploaded_bytes, downloaded_bytes) >= target {
                return true;
            }
        }

        // Check max seeding time
        if let (Some(max_minutes), Some(started)) = (self.max_seed_time_minutes, seed_started_at) {
            let elapsed_minutes = (Utc::now() - started).num_minutes();
            if elapsed_minutes >= max_minutes as i64 {
                return true;
            }
        }

        false
    }
}

// ============================================================================
// 7. Swarm State Models & Overview
// ============================================================================

#[derive(Debug, Clone, PartialEq, Eq, Serialize, Deserialize)]
pub enum TorrentSessionStatus {
    Checking,
    ConnectingTrackers,
    Downloading,
    Seeding,
    Paused,
    Completed,
    Error,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct TorrentPeerStatus {
    pub addr: String,
    pub client_name: Option<String>,
    pub download_rate_bps: u64,
    pub upload_rate_bps: u64,
    pub is_choked_by_peer: bool,
    pub is_interested_in_peer: bool,
    pub completion_ratio: f64,
}

#[derive(Debug, Clone, PartialEq, Serialize, Deserialize)]
pub struct TorrentSwarmState {
    pub info_hash: String,
    pub status: TorrentSessionStatus,
    pub total_size: u64,
    pub downloaded_bytes: u64,
    pub uploaded_bytes: u64,
    pub download_speed: u64,
    pub upload_speed: u64,
    pub connected_peers: usize,
    pub seeders: usize,
    pub leechers: usize,
    pub dht_nodes: usize,
    pub current_ratio: f64,
    pub target_ratio: Option<f64>,
    pub sequential_mode: bool,
    pub pieces_total: usize,
    pub pieces_completed: usize,
    pub bitfield_hex: String,
    pub peers: Vec<TorrentPeerStatus>,
}

// ============================================================================
// Tests
// ============================================================================

#[cfg(test)]
mod tests {
    use super::*;

    #[test]
    fn test_udp_connect_roundtrip() {
        let tx_id = 987654;
        let req = build_udp_connect_request(tx_id);
        assert_eq!(req.len(), 16);

        // Synthetic UDP tracker response
        let mut resp = Vec::new();
        resp.extend_from_slice(&0u32.to_be_bytes()); // action = 0
        resp.extend_from_slice(&tx_id.to_be_bytes()); // transaction_id
        resp.extend_from_slice(&0x1234567890ABCDEFu64.to_be_bytes()); // connection_id

        let (parsed_tx, conn_id) = parse_udp_connect_response(&resp).unwrap();
        assert_eq!(parsed_tx, tx_id);
        assert_eq!(conn_id, 0x1234567890ABCDEF);
    }

    #[test]
    fn test_udp_announce_roundtrip() {
        let conn_id = 0xCAFEBABE11223344;
        let tx_id = 42;
        let info_hash = [0x55u8; 20];
        let peer_id = [0x77u8; 20];

        let req = build_udp_announce_request(
            conn_id, tx_id, &info_hash, &peer_id, 1024, 2048, 512, 2, 6881,
        );
        assert_eq!(req.len(), 98);

        // Synthetic announce response with 2 peers
        let mut resp = Vec::new();
        resp.extend_from_slice(&1u32.to_be_bytes()); // action = 1
        resp.extend_from_slice(&tx_id.to_be_bytes());
        resp.extend_from_slice(&1800u32.to_be_bytes()); // interval = 1800
        resp.extend_from_slice(&10u32.to_be_bytes()); // leechers = 10
        resp.extend_from_slice(&25u32.to_be_bytes()); // seeders = 25
        // Peer 1: 192.168.1.100:6881
        resp.extend_from_slice(&[192, 168, 1, 100]);
        resp.extend_from_slice(&6881u16.to_be_bytes());
        // Peer 2: 10.0.0.1:51413
        resp.extend_from_slice(&[10, 0, 0, 1]);
        resp.extend_from_slice(&51413u16.to_be_bytes());

        let parsed = parse_udp_announce_response(&resp).unwrap();
        assert_eq!(parsed.transaction_id, tx_id);
        assert_eq!(parsed.interval, 1800);
        assert_eq!(parsed.leechers, 10);
        assert_eq!(parsed.seeders, 25);
        assert_eq!(parsed.peers.len(), 2);
        assert_eq!(parsed.peers[0], SocketAddrV4::new(Ipv4Addr::new(192, 168, 1, 100), 6881));
        assert_eq!(parsed.peers[1], SocketAddrV4::new(Ipv4Addr::new(10, 0, 0, 1), 51413));
    }

    #[test]
    fn test_udp_scrape_roundtrip() {
        let conn_id = 12345;
        let tx_id = 99;
        let hash1 = [1u8; 20];
        let hash2 = [2u8; 20];
        let req = build_udp_scrape_request(conn_id, tx_id, &[hash1, hash2]);
        assert_eq!(req.len(), 16 + 40);

        let mut resp = Vec::new();
        resp.extend_from_slice(&2u32.to_be_bytes()); // action = 2
        resp.extend_from_slice(&tx_id.to_be_bytes());
        // item 1
        resp.extend_from_slice(&15u32.to_be_bytes());
        resp.extend_from_slice(&100u32.to_be_bytes());
        resp.extend_from_slice(&3u32.to_be_bytes());

        let items = parse_udp_scrape_response(&resp).unwrap();
        assert_eq!(items.len(), 1);
        assert_eq!(items[0].seeders, 15);
        assert_eq!(items[0].completed, 100);
        assert_eq!(items[0].leechers, 3);
    }

    #[test]
    fn test_http_announce_url_and_parse_compact() {
        let info_hash = [0xABu8; 20];
        let peer_id = [0xCDu8; 20];
        let url = build_http_announce_url(
            "http://tracker.example.com/announce",
            &info_hash,
            &peer_id,
            6881,
            0,
            0,
            1048576,
            Some("started"),
        );
        assert!(url.contains("info_hash="));
        assert!(url.contains("peer_id="));
        assert!(url.contains("compact=1"));
        assert!(url.contains("event=started"));

        // Synthetic bencoded response with compact peers (127.0.0.1:8080)
        let body = b"d8:completei42e10:incompletei12e8:intervali900e5:peers6:\x7F\x00\x00\x01\x1F\x90e";
        let parsed = parse_http_tracker_response(body).unwrap();
        assert_eq!(parsed.interval, 900);
        assert_eq!(parsed.complete, Some(42));
        assert_eq!(parsed.incomplete, Some(12));
        assert_eq!(parsed.peers.len(), 1);
        assert_eq!(parsed.peers[0], SocketAddrV4::new(Ipv4Addr::new(127, 0, 0, 1), 8080));
    }

    #[test]
    fn test_peer_handshake_roundtrip() {
        let hash = [0x11u8; 20];
        let peer_id = [0x22u8; 20];
        let hs_bytes = build_peer_handshake(&hash, &peer_id, true);
        assert_eq!(hs_bytes.len(), 68);

        let parsed = parse_peer_handshake(&hs_bytes).unwrap();
        assert_eq!(parsed.info_hash, hash);
        assert_eq!(parsed.peer_id, peer_id);
        assert!(parsed.extension_protocol_supported);
    }

    #[test]
    fn test_peer_wire_messages_serialize_parse() {
        // Test Have
        let have = PeerWireMessage::Have { piece_index: 42 };
        let bytes = serialize_peer_message(&have);
        let (parsed, len) = parse_peer_message(&bytes).unwrap().unwrap();
        assert_eq!(parsed, have);
        assert_eq!(len, bytes.len());

        // Test Request
        let req = PeerWireMessage::Request {
            index: 3,
            begin: 16384,
            length: 16384,
        };
        let bytes = serialize_peer_message(&req);
        let (parsed, len) = parse_peer_message(&bytes).unwrap().unwrap();
        assert_eq!(parsed, req);
        assert_eq!(len, bytes.len());

        // Test Piece
        let piece = PeerWireMessage::Piece {
            index: 10,
            begin: 0,
            data: vec![1, 2, 3, 4, 5],
        };
        let bytes = serialize_peer_message(&piece);
        let (parsed, _) = parse_peer_message(&bytes).unwrap().unwrap();
        assert_eq!(parsed, piece);

        // Test Bitfield
        let bf_msg = PeerWireMessage::Bitfield { bits: vec![0b10100000] };
        let bytes = serialize_peer_message(&bf_msg);
        let (parsed, _) = parse_peer_message(&bytes).unwrap().unwrap();
        assert_eq!(parsed, bf_msg);
    }

    #[test]
    fn test_bitfield_operations_and_selection() {
        let mut bf = TorrentBitfield::new(10);
        assert_eq!(bf.count_completed(), 0);
        assert!(!bf.is_complete());

        bf.set_piece(0, true);
        bf.set_piece(2, true);
        bf.set_piece(4, true);

        assert_eq!(bf.count_completed(), 3);
        assert_eq!(bf.completion_ratio(), 0.3);
        assert!(bf.has_piece(0));
        assert!(!bf.has_piece(1));
        assert!(bf.has_piece(2));

        // Sequential piece selection: should select piece 1 (first missing)
        let next_seq = select_next_piece(PieceSelectorMode::Sequential, &bf, &[]);
        assert_eq!(next_seq, Some(1));

        // Rarest first piece selection
        let mut peer1 = TorrentBitfield::new(10);
        peer1.set_piece(1, true); // Piece 1 available on peer1
        peer1.set_piece(3, true); // Piece 3 available on peer1

        let mut peer2 = TorrentBitfield::new(10);
        peer2.set_piece(1, true); // Piece 1 available on peer2
        peer2.set_piece(5, true); // Piece 5 available only on peer2 (rarity = 1)

        let next_rare = select_next_piece(PieceSelectorMode::RarestFirst, &bf, &[peer1, peer2]);
        // Piece 5 or piece 3 has rarity 1, while piece 1 has rarity 2
        assert!(next_rare == Some(3) || next_rare == Some(5));
    }

    #[test]
    fn test_piece_sha1_verification() {
        let data = b"Hello BitTorrent piece block payload verification!";
        let mut hasher = Sha1::new();
        hasher.update(data);
        let mut expected = [0u8; 20];
        expected.copy_from_slice(&hasher.finalize());

        assert!(verify_piece_sha1(data, &expected));

        // Corrupted piece
        let mut corrupted = data.to_vec();
        corrupted[0] = b'X';
        assert!(!verify_piece_sha1(&corrupted, &expected));
    }

    #[test]
    fn test_seeding_policy_ratio_and_time() {
        let policy = TorrentSeedingPolicy {
            target_ratio: Some(1.5),
            max_seed_time_minutes: Some(60),
            upload_limit_bytes_per_sec: Some(512 * 1024),
        };

        // Under ratio 1.5 -> continue seeding
        assert!(!policy.should_stop_seeding(1000, 1000, Some(Utc::now())));
        // Reached ratio 1.5 (1500 / 1000) -> stop seeding
        assert!(policy.should_stop_seeding(1500, 1000, Some(Utc::now())));

        // Ratio helper
        assert_eq!(TorrentSeedingPolicy::calculate_ratio(1500, 1000), 1.5);
    }

    #[test]
    fn test_pex_message_encode_decode() {
        let peer1 = SocketAddrV4::new(Ipv4Addr::new(1, 2, 3, 4), 6881);
        let peer2 = SocketAddrV4::new(Ipv4Addr::new(5, 6, 7, 8), 51413);

        let pex_bytes = build_pex_message(&[peer1], &[peer2]);
        let parsed = parse_pex_message(&pex_bytes).unwrap();

        assert_eq!(parsed.added, vec![peer1]);
        assert_eq!(parsed.dropped, vec![peer2]);
    }

    #[test]
    fn test_dht_response_parse() {
        // Construct synthetic bencoded DHT get_peers response
        let resp_data = b"d1:t2:aa1:y1:r1:rd6:valuesl6:\x01\x02\x03\x04\x1A\xE1eee";
        let parsed = parse_dht_response(resp_data).unwrap();
        assert_eq!(parsed.transaction_id, "aa");
        assert_eq!(parsed.peers.len(), 1);
        assert_eq!(parsed.peers[0], SocketAddrV4::new(Ipv4Addr::new(1, 2, 3, 4), 6881));
    }
}
