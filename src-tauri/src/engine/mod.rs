pub mod advanced_network;
pub mod aimd;
pub mod analyzer;
pub mod antivirus;
pub mod api_tokens;
pub mod api_v2;
pub mod aria2_rpc;
pub mod benchmark;
pub mod capture_server;
pub mod cli;
pub mod cloud_sync;
pub mod endgame;
pub mod extended_protocols;
pub mod extension_bundle;
pub mod extractor;
pub mod ftp;
pub mod hasher;
pub mod hdm_protocol;
pub mod hls;
pub mod integrity;
pub mod link_collector;
pub mod mirrors;
pub mod native_messaging;
pub mod network;
pub mod observability;
pub mod preview;
pub mod resolvers;
pub mod rss;
pub mod rules;
pub mod s3;
pub mod scheduler;
pub mod segment;
pub mod sftp;
pub mod storage;
pub mod supply_chain;
pub mod system_resilience;
pub mod torrent;
pub mod torrent_p2p;
pub mod totp_auth;
pub mod types;
pub mod updater;
pub mod watched_folder;
pub mod webdav;
pub mod webhook;
pub mod work_stealing;
pub mod writer;
pub mod ytdlp;

pub use analyzer::{analyze_resource, create_default_client, validate_url};
pub use capture_server::{start_capture_server, CaptureServerHandle};
pub use hasher::{compute_file_sha256, is_valid_sha256_format, verify_file_sha256};
pub use mirrors::{parse_metalink, resolve_debrid_url, select_mirror_for_segment, MetalinkMetadata, MirrorSource};
pub use resolvers::{DirectLink, Resolution, ResolveCtx, ResolveError, Resolver, ResolverRegistry, UserAction};
pub use scheduler::{DownloadController, DownloadEngine};
pub use segment::calculate_segments;
pub use storage::Storage;
pub use torrent::{
    parse_bencode, parse_magnet_link, parse_torrent_bytes, BencodeValue, MagnetMetadata,
    TorrentFileItem, TorrentMetadata,
};
pub use torrent_p2p::{
    PieceSelectorMode, TorrentBitfield, TorrentPeerStatus, TorrentSeedingPolicy,
    TorrentSessionStatus, TorrentSwarmState,
};
pub use types::{
    AppSettings, DownloadItem, DownloadProgressEvent, DownloadStatus, ResourceMetadata, Segment,
    Sha256Status,
};
pub use writer::PositionalFileWriter;
