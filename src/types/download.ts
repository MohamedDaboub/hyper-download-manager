import { Language } from '../i18n/types';

export type DownloadStatus =
  | 'idle'
  | 'analyzing'
  | 'queued'
  | 'downloading'
  | 'paused'
  | 'completed'
  | { failed: { reason: string } }
  | 'verifying_sha256'
  | 'cancelled';

export type Sha256Status =
  | 'none'
  | 'verifying'
  | 'matched'
  | { mismatched: { computed: string; expected: string } };

export interface Segment {
  index: number;
  start: number;
  end: number;
  downloaded_bytes: number;
  completed: boolean;
  speed: number;
}

export interface TorrentFileItem {
  path: string;
  length: number;
  selected: boolean;
}

export interface TorrentMetadata {
  info_hash: string;
  name: string;
  total_size: number;
  piece_length: number;
  pieces_count: number;
  files: TorrentFileItem[];
  trackers: string[];
  web_seeds: string[];
  comment?: string | null;
  created_by?: string | null;
  is_private: boolean;
}

export interface MagnetMetadata {
  info_hash: string;
  display_name: string;
  trackers: string[];
  exact_length?: number | null;
  web_seeds: string[];
}

export interface MetalinkMetadata {
  file_name?: string | null;
  total_size?: number | null;
  sha256?: string | null;
  mirrors: string[];
}

export interface UserActionInfo {
  action_type: 'wait' | 'captcha' | 'login' | 'apikey';
  seconds?: number | null;
  page_url?: string | null;
  provider?: string | null;
  message: string;
}

export interface SignatureInspectionResult {
  is_signed: boolean;
  status: string; // "Valid" | "NotSigned" | "HashMismatch" | "NotTrusted" | "Unsupported"
  publisher?: string | null;
  subject?: string | null;
  is_trusted: boolean;
  details: string;
}

export interface MinisignResult {
  is_valid: boolean;
  key_id: string;
  trusted_comment?: string | null;
  message: string;
}

export interface VirusTotalReputation {
  is_clean: boolean;
  malicious: number;
  suspicious: number;
  harmless: number;
  undetected: number;
  total: number;
  reputation_score: number;
  status: string; // "clean" | "malicious" | "suspicious" | "unknown" | "missing_api_key"
  permalink?: string | null;
  message: string;
}

export interface SegmentRecheckResult {
  total_segments: number;
  valid_segments: number;
  corrupted_segments: number[];
  can_repair: boolean;
  message: string;
}

export type LinkStatus = 'online' | 'offline' | 'protected' | 'unknown';
export type LinkCategory = 'video' | 'audio' | 'archive' | 'document' | 'image' | 'torrent' | 'executable' | 'other';

export interface LinkProbeResult {
  url: string;
  final_url: string;
  file_name: string;
  total_size: number | null;
  status: LinkStatus;
  http_code: number;
  accepts_ranges: boolean;
  content_type?: string | null;
  error?: string | null;
  is_duplicate: boolean;
  duplicate_reason?: string | null;
}

export interface ExtractedLink {
  url: string;
  text?: string | null;
  category: LinkCategory;
  file_name: string;
  source_tag: string;
}

export interface DuplicateMatch {
  is_duplicate: boolean;
  match_type: string; // "exact_url" | "same_name_and_size" | "same_sha256" | "none"
  existing_id?: string | null;
  existing_name?: string | null;
  suggested_new_name: string;
}

export interface NativeHostStatus {
  is_installed: boolean;
  chrome_registered: boolean;
  edge_registered: boolean;
  firefox_registered: boolean;
  manifest_path: string;
  binary_path: string;
}

export interface ResourceMetadata {
  url: string;
  final_url: string;
  file_name: string;
  total_size: number | null;
  accepts_ranges: boolean;
  etag: string | null;
  last_modified: string | null;
  content_type: string | null;
  is_html_landing_page?: boolean;
  warning?: string | null;
  is_hls?: boolean;
  hls_segments_count?: number | null;
  is_p2p?: boolean;
  info_hash?: string | null;
  torrent_files?: TorrentFileItem[] | null;
  trackers?: string[] | null;
  web_seeds?: string[] | null;
  peers_count?: number | null;
  seeds_count?: number | null;
  mirrors?: string[] | null;
  resolved_by?: string | null;
  needs_user_action?: UserActionInfo | null;
  detected_checksum?: string | null;
  checksum_source?: string | null;
}

export interface DownloadItem {
  id: string;
  url: string;
  file_name: string;
  dest_path: string;
  total_size: number | null;
  downloaded_bytes: number;
  status: DownloadStatus;
  streams: number;
  speed: number;
  avg_speed: number;
  eta_seconds: number | null;
  segments: Segment[];
  expected_sha256: string | null;
  computed_sha256: string | null;
  sha256_status: Sha256Status;
  resumable: boolean;
  created_at: string;
  updated_at: string;
  etag: string | null;
  last_modified: string | null;
  error_message: string | null;
  is_p2p?: boolean;
  info_hash?: string | null;
  torrent_files?: TorrentFileItem[] | null;
  peers_count?: number;
  seeds_count?: number;
  upload_speed?: number;
  uploaded_bytes?: number;
  ratio?: number;
  mirrors?: string[] | null;
  resolved_by?: string | null;
  antivirus_status?: AntivirusStatusType | null;
  is_archive?: boolean;
  archive_format?: string | null;
  is_multi_part?: boolean;
  archive_extracted?: boolean;
  signature_info?: SignatureInspectionResult | null;
  motw_applied?: boolean;
  detected_checksum?: string | null;
  checksum_source?: string | null;
  group_name?: string | null;
  sequential_mode?: boolean;
  target_ratio?: number | null;
  max_seed_time_minutes?: number | null;
}

export type TorrentSessionStatus =
  | 'Checking'
  | 'ConnectingTrackers'
  | 'Downloading'
  | 'Seeding'
  | 'Paused'
  | 'Completed'
  | 'Error';

export interface TorrentPeerStatus {
  addr: string;
  client_name?: string | null;
  download_rate_bps: number;
  upload_rate_bps: number;
  is_choked_by_peer: boolean;
  is_interested_in_peer: boolean;
  completion_ratio: number;
}

export interface TorrentSwarmState {
  info_hash: string;
  status: TorrentSessionStatus;
  total_size: number;
  downloaded_bytes: number;
  uploaded_bytes: number;
  download_speed: number;
  upload_speed: number;
  connected_peers: number;
  seeders: number;
  leechers: number;
  dht_nodes: number;
  current_ratio: number;
  target_ratio?: number | null;
  sequential_mode: boolean;
  pieces_total: number;
  pieces_completed: number;
  bitfield_hex: string;
  peers: TorrentPeerStatus[];
}

export interface DownloadGroup {
  id: string;
  name: string;
  icon: string;
  color: string;
  auto_domains: string[];
  custom_download_dir?: string | null;
  created_at: string;
}

export interface DownloadProgressEvent {
  id: string;
  downloaded_bytes: number;
  total_size: number | null;
  speed: number;
  avg_speed: number;
  eta_seconds: number | null;
  status: DownloadStatus;
  segments: Segment[];
  sha256_status: Sha256Status;
  computed_sha256: string | null;
  error_message: string | null;
  is_p2p?: boolean;
  peers_count?: number | null;
  seeds_count?: number | null;
  upload_speed?: number | null;
  ratio?: number | null;
  resolved_by?: string | null;
  antivirus_status?: AntivirusStatusType | null;
  is_archive?: boolean;
  archive_format?: string | null;
  archive_extracted?: boolean;
  signature_info?: SignatureInspectionResult | null;
  motw_applied?: boolean;
  detected_checksum?: string | null;
  checksum_source?: string | null;
}

export interface AppSettings {
  download_dir: string;
  max_active_downloads: number;
  default_streams: number;
  global_speed_limit_bytes: number;
  local_server_enabled: boolean;
  local_server_port: number;
  local_server_token: string;
  clipboard_watch_enabled: boolean;
  auto_verify_sha256: boolean;
  auto_categorize: boolean;
  schedule_enabled: boolean;
  schedule_start_time: string;
  schedule_end_time: string;
  post_download_action: 'none' | 'notify' | 'sleep' | 'shutdown';
  play_sound_on_complete: boolean;
  debrid_provider?: string;
  debrid_api_key?: string;
  onefichier_api_key?: string;
  rapidgator_login?: string;
  rapidgator_password?: string;
  turbobit_api_key?: string;
  nitroflare_user?: string;
  nitroflare_key?: string;
  proxy_enabled?: boolean;
  proxy_url?: string;
  custom_cookies?: string;
  webhook_enabled?: boolean;
  webhook_url?: string;
  webhook_type?: 'discord' | 'telegram' | 'ntfy' | 'custom';
  webhook_on_complete?: boolean;
  webhook_on_error?: boolean;
  antivirus_scan_enabled?: boolean;
  auto_extract_archives?: boolean;
  language?: Language;
  keep_awake_during_download?: boolean;
  vpn_killswitch_enabled?: boolean;
  vpn_interface_name?: string;
  pause_on_metered_connection?: boolean;
  write_motw_on_complete?: boolean;
  auto_detect_checksums?: boolean;
  virustotal_api_key?: string;
  watched_folder_enabled?: boolean;
  watched_folder_path?: string;
  watched_folder_action?: 'rename' | 'move' | 'delete';
  rclone_auto_upload_enabled?: boolean;
  rclone_remote_target?: string;
  rclone_delete_after_upload?: boolean;
  rss_auto_check_enabled?: boolean;
  rss_check_interval_mins?: number;
  update_channel?: 'stable' | 'nightly' | string;
  auto_check_updates?: boolean;
  github_update_repo?: string;
  installed_release_tag?: string;
}

export interface GitHubReleaseAsset {
  name: string;
  download_url: string;
  size: number;
}

export interface GitHubUpdateCheckResult {
  current_version: string;
  latest_version: string;
  tag_name: string;
  release_name: string;
  channel: string;
  is_prerelease: boolean;
  update_available: boolean;
  published_at: string;
  changelog: string;
  html_url: string;
  assets: GitHubReleaseAsset[];
}

export interface AppVersionInfo {
  current_version: string;
  default_repo: string;
}

export type ConditionField = 'domain' | 'extension' | 'size_min' | 'size_max' | 'url_regex' | 'filename_regex' | 'time_range';
export type ConditionOperator = 'equals' | 'contains' | 'matches' | 'greater_than' | 'less_than' | 'between';
export type ActionType = 'set_dir' | 'set_streams' | 'set_speed_limit' | 'set_tag' | 'set_priority' | 'auto_extract' | 'rclone_upload' | 'run_command';

export interface RuleCondition {
  field: ConditionField;
  operator: ConditionOperator;
  value: string;
}

export interface RuleAction {
  action_type: ActionType;
  value: string;
}

export interface AutomationRule {
  id: string;
  name: string;
  enabled: boolean;
  priority: number;
  conditions: RuleCondition[];
  actions: RuleAction[];
}

export interface RssFeed {
  id: string;
  name: string;
  url: string;
  filter_regex?: string | null;
  target_dir?: string | null;
  category?: string | null;
  check_interval_mins: number;
  last_checked?: string | null;
  enabled: boolean;
}

export interface RssItem {
  guid: string;
  title: string;
  link: string;
  pub_date?: string | null;
  enclosure_url?: string | null;
  enclosure_length?: number | null;
}

export interface RcloneStatus {
  is_available: boolean;
  version: string;
  remotes: string[];
}

export type ExtendedProtocolType = 'http' | 'ftp' | 'ftps' | 'sftp' | 'webdav' | 's3' | 'hdm';

export interface ExtendedProtocolInfo {
  protocol: ExtendedProtocolType;
  original_url: string;
  display_name: string;
  supports_resume: boolean;
  supports_multistream: boolean;
  default_port: number;
  requires_credentials: boolean;
}

export interface WebDavResource {
  href: string;
  name: string;
  is_directory: boolean;
  content_length?: number | null;
  last_modified?: string | null;
}

export interface FileSystemReport {
  fs_type: string;
  is_fat32: boolean;
  path_checked: string;
  max_file_size: number | null;
}

export interface VpnStatusReport {
  is_vpn_active: boolean;
  active_vpn_interfaces: string[];
  killswitch_enabled: boolean;
}

export interface ResolverHealthItem {
  id: string;
  name: string;
  status: 'operational' | 'degraded' | 'down';
  latency_ms: number;
  last_checked: string;
  notes: string;
}

export interface ServerPortStatus {
  running: boolean;
  port: number;
  token: string;
  responding: boolean;
  message: string;
}

export interface SignedReleaseManifest {
  version: string;
  release_name: string;
  release_notes: string;
  download_url: string;
  sha256_checksum: string;
  published_at: string;
  public_key: string;
  signature: string;
}

export interface UpdateCheckResult {
  update_available: boolean;
  current_version: string;
  latest_version: string;
  signature_verified: boolean;
  release?: SignedReleaseManifest | null;
  message: string;
}

export type AntivirusStatusType =
  | 'Pending'
  | 'Scanning'
  | { Clean: { scanner: string; scanned_at: string } }
  | { Infected: { scanner: string; threat_name: string; scanned_at: string } }
  | { Error: { message: string } }
  | 'NotConfigured';

export interface AntivirusScanResult {
  is_clean: boolean;
  scanner_name: string;
  threat_name?: string | null;
  message: string;
  duration_ms: number;
}

export interface ExtractionResult {
  success: boolean;
  extracted_files_count: number;
  total_uncompressed_bytes: number;
  destination_dir: string;
  message: string;
}

export interface ArchiveInspection {
  format: string;
  format_name: string;
  is_archive: boolean;
  is_multi_part: boolean;
  part_index?: number | null;
  total_parts?: number | null;
  all_parts_present: boolean;
  found_parts: string[];
  missing_parts: string[];
}

export interface SecurityToolsStatus {
  antivirus?: { name: string; path: string; version?: string } | null;
  archive_tool?: { name: string; exe_path: string } | null;
  native_formats: string[];
  zip_slip_protection: boolean;
  zip_bomb_protection: boolean;
}

export interface YtdlpStatus {
  ytdlp_available: boolean;
  ytdlp_version: string | null;
  ytdlp_path: string | null;
  ffmpeg_available: boolean;
  ffmpeg_path: string | null;
}

export interface VideoFormatOption {
  format_id: string;
  label: string;
  ext: string;
  resolution?: string | null;
  filesize?: number | null;
  is_audio_only: boolean;
}

export interface VideoMetadata {
  id: string;
  title: string;
  uploader?: string | null;
  duration?: number | null;
  duration_string?: string | null;
  thumbnail?: string | null;
  webpage_url: string;
  suggested_filename: string;
  formats: VideoFormatOption[];
}

export interface PreviewInfo {
  can_preview: boolean;
  is_video: boolean;
  is_faststart: boolean;
  moov_detected: boolean;
  format: string;
  downloaded_bytes: number;
  total_size: number | null;
  stream_url: string;
  message: string;
}

export interface DeclarativeRule {
  id: string;
  name: string;
  host_patterns: string[];
  url_pattern: string;
  direct_download_url_template?: string | null;
  max_streams: number;
  custom_headers: Record<string, string>;
  enabled: boolean;
}

export interface SignedDeclarativeRulesManifest {
  version: number;
  published_at: string;
  rules: DeclarativeRule[];
  public_key: string;
  signature: string;
}

export interface EndgameStatus {
  is_active: boolean;
  remaining_bytes: number;
  lagging_segments_count: number;
  candidate_ranges: [number, number, number][];
}

export interface NetworkInterfaceInfo {
  name: string;
  ip_address: string;
  is_ipv6: boolean;
  is_loopback: boolean;
  is_active: boolean;
}

export interface LedbatStatus {
  enabled: boolean;
  target_delay_ms: number;
  current_rtt_ms: number;
  base_rtt_ms: number;
  queue_delay_ms: number;
  is_throttling: boolean;
  throttle_factor: number;
}

export type ProxyAction = 'Direct' | { Proxy: string };

// ==========================================
// v1.24 — Mobile, Écosystème & Sécurité
// ==========================================

export type ApiScope = 'read' | 'add' | 'admin';

export interface ApiToken {
  id: string;
  name: string;
  token_prefix: string;
  scope: ApiScope | string;
  created_at: string;
  expires_at?: string | null;
  last_used_at?: string | null;
  revoked: boolean;
}

export interface CreatedTokenResponse {
  token: ApiToken;
  raw_token: string;
}

export interface AuditLogEntry {
  id: string;
  timestamp: string;
  event: string;
  ip: string;
  details: string;
}

export interface TotpStatus {
  enabled: boolean;
  created_at?: string | null;
  last_verified_at?: string | null;
  backup_codes_count: number;
}

export interface TotpSetupPayload {
  secret: string;
  otpauth_uri: string;
  backup_codes: string[];
}

// ==========================================
// v1.25 — Observabilité & Diagnostic
// ==========================================

export interface HosterHealthStatus {
  name: string;
  domain: string;
  status: 'healthy' | 'degraded' | 'offline' | string;
  latency_ms: number;
  success_rate_7d: number;
  multi_stream_supported: boolean;
  last_checked: string;
}

export interface DiagnosticBundle {
  timestamp: string;
  app_version: string;
  os_info: string;
  total_downloads: number;
  active_downloads: number;
  current_download_speed_bps: number;
  settings_sanitized: Record<string, unknown>;
  hosters_status: HosterHealthStatus[];
  recent_errors_sanitized: string[];
}

// ==========================================
// v1.26 — Chaîne de Confiance Logicielle & SBOM
// ==========================================

export interface CycloneDxComponent {
  type: string;
  name: string;
  version: string;
  purl: string;
  description?: string | null;
  scope: string;
  licenses: { license: { id?: string | null; name?: string | null } }[];
  hashes: { alg: string; content: string }[];
  cpe?: string | null;
}

export interface CycloneDxBom {
  bomFormat: string;
  specVersion: string;
  serialNumber: string;
  version: number;
  metadata: {
    timestamp: string;
    tools: unknown[];
    component: CycloneDxComponent;
  };
  components: CycloneDxComponent[];
}

export interface DependencyVulnerability {
  id: string;
  package: string;
  affected_version: string;
  patched_version: string;
  title: string;
  severity: 'low' | 'medium' | 'high' | 'critical' | string;
  url: string;
}

export interface DependencySecurityAuditReport {
  timestamp: string;
  total_dependencies: number;
  total_crates: number;
  total_npm_packages: number;
  vulnerabilities_found: number;
  vulnerabilities: DependencyVulnerability[];
  license_compliance_passed: boolean;
  allowed_licenses: string[];
  audit_status: 'passed' | 'warning' | 'failed' | string;
  message: string;
}

export interface SlsaProvenanceStatement {
  _type: string;
  subject: { name: string; digest: Record<string, string> }[];
  predicateType: string;
  predicate: {
    buildDefinition: {
      buildType: string;
      externalParameters: Record<string, unknown>;
      internalParameters: Record<string, unknown>;
    };
    runDetails: {
      builder: { id: string; version: string };
      metadata: { invocationId: string; startedOn: string; finishedOn: string };
    };
  };
}

export interface BinaryAuthenticityReport {
  binary_path: string;
  is_signed: bool_or_boolean;
  signature_format: string;
  certificate_issuer?: string | null;
  certificate_subject?: string | null;
  timestamp_rfc3161?: string | null;
  sha256_digest: string;
  cosign_bundle_present: boolean;
  status: 'verified' | 'untrusted' | 'self_signed' | string;
  message: string;
}

type bool_or_boolean = boolean;

// ==========================================
// Test Réseau & Benchmark Multi-Flux
// ==========================================

export interface NetworkPingTarget {
  name: string;
  host: string;
  latency_ms: number;
  status: string;
}

export interface NetworkPingReport {
  avg_latency_ms: number;
  min_latency_ms: number;
  max_latency_ms: number;
  jitter_ms: number;
  packet_loss_pct: number;
  targets: NetworkPingTarget[];
}

export interface StreamBenchmarkLevel {
  streams: number;
  duration_ms: number;
  transferred_bytes: number;
  speed_mbps: number;
  speed_mb_s: number;
  speedup_pct: number;
  efficiency_pct: number;
}

export interface ConcurrencyBenchmarkLevel {
  concurrent_downloads: number;
  total_speed_mbps: number;
  total_speed_mb_s: number;
  avg_speed_per_download_mb_s: number;
  saturation_reached: boolean;
}

export interface BenchmarkProgressEvent {
  phase: 'ping' | 'selecting_server' | 'multi_stream' | 'concurrency' | 'completed' | string;
  streams?: number | null;
  concurrent_downloads?: number | null;
  live_speed_mb_s: number;
  live_speed_mbps: number;
  step_progress_pct: number;
  server_name?: string | null;
  message: string;
}

export interface BenchmarkReport {
  id: string;
  timestamp: string;
  mode: string;
  ping: NetworkPingReport;
  stream_levels: StreamBenchmarkLevel[];
  concurrency_levels: ConcurrencyBenchmarkLevel[];
  peak_speed_mbps: number;
  peak_speed_mb_s: number;
  baseline_speed_mb_s: number;
  speedup_multiplier: number;
  optimal_streams: number;
  optimal_concurrent_downloads: number;
  connection_tier: string;
  recommendations: string[];
  server_used?: string;
  is_live_internet?: boolean;
  isp_info?: string | null;
}

export interface BenchmarkRunOptions {
  mode?: 'quick' | 'standard' | 'extreme' | 'local' | string;
  custom_url?: string | null;
  max_streams?: number | null;
  test_bytes?: number | null;
}

export interface ExtensionExportResult {
  base_dir: string;
  chrome_dir: string;
  firefox_dir: string;
  version: string;
  files_written: number;
}



