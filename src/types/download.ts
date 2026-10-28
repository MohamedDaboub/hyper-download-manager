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
}

export interface ServerPortStatus {
  running: boolean;
  port: number;
  token: string;
  responding: boolean;
  message: string;
}
