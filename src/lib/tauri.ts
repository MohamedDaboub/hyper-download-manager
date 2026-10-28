import { invoke } from '@tauri-apps/api/core';
import { listen, UnlistenFn } from '@tauri-apps/api/event';
import { AppSettings, DownloadItem, DownloadProgressEvent, ResourceMetadata, ServerPortStatus, TorrentMetadata } from '../types/download';

export const isTauriEnvironment = (): boolean => {
  return typeof window !== 'undefined' && '__TAURI_INTERNALS__' in window;
};

export async function apiAnalyzeUrl(url: string): Promise<ResourceMetadata> {
  if (!isTauriEnvironment()) {
    // Development mock
    await new Promise((r) => setTimeout(r, 600));
    return {
      url,
      final_url: url,
      file_name: url.split('/').pop() || 'sample-file.zip',
      total_size: 12884901888, // 12 GB
      accepts_ranges: true,
      etag: '"33a64df551425fcc55e4d42a148795d9f25f89d4"',
      last_modified: 'Tue, 27 Oct 2026 12:00:00 GMT',
      content_type: 'application/zip',
    };
  }
  return await invoke<ResourceMetadata>('analyze_url', { url });
}

export async function apiAddDownload(
  url: string,
  destDir?: string,
  streams?: number,
  expectedSha256?: string,
  autoStart: boolean = true
): Promise<string> {
  if (!isTauriEnvironment()) {
    return 'mock-id-' + Math.random().toString(36).substring(7);
  }
  return await invoke<string>('add_download', {
    url,
    destDir,
    streams,
    expectedSha256: expectedSha256 || null,
    autoStart,
  });
}

export async function apiPauseDownload(id: string): Promise<void> {
  if (!isTauriEnvironment()) return;
  await invoke('pause_download', { id });
}

export async function apiResumeDownload(id: string): Promise<void> {
  if (!isTauriEnvironment()) return;
  await invoke('resume_download', { id });
}

export async function apiUpdateDownloadUrl(id: string, newUrl: string): Promise<void> {
  if (!isTauriEnvironment()) return;
  await invoke('update_download_url', { id, newUrl });
}

export async function apiRetrySingleStream(id: string): Promise<void> {
  if (!isTauriEnvironment()) return;
  await invoke('retry_single_stream', { id });
}

export async function apiCancelDownload(id: string): Promise<void> {
  if (!isTauriEnvironment()) return;
  await invoke('cancel_download', { id });
}

export async function apiRemoveDownload(id: string, deleteFile: boolean = false): Promise<void> {
  if (!isTauriEnvironment()) return;
  await invoke('remove_download', { id, deleteFile });
}

export async function apiGetDownloads(): Promise<DownloadItem[]> {
  if (!isTauriEnvironment()) return [];
  return await invoke<DownloadItem[]>('get_downloads');
}

export async function apiVerifySha256(id: string, expectedHash?: string): Promise<string> {
  if (!isTauriEnvironment()) return 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855';
  return await invoke<string>('verify_sha256', { id, expectedHash: expectedHash || null });
}

export async function apiGetSettings(): Promise<AppSettings> {
  if (!isTauriEnvironment()) {
    return {
      download_dir: 'C:\\Users\\User\\Downloads',
      max_active_downloads: 3,
      default_streams: 8,
      global_speed_limit_bytes: 0,
      local_server_enabled: true,
      local_server_port: 9654,
      local_server_token: 'mock-token-7f8e9a1b2c3d4e5f',
      clipboard_watch_enabled: false,
      auto_verify_sha256: true,
      auto_categorize: true,
      schedule_enabled: false,
      schedule_start_time: '02:00',
      schedule_end_time: '06:00',
      post_download_action: 'notify',
      play_sound_on_complete: true,
    };
  }
  return await invoke<AppSettings>('get_settings');
}

export async function apiTriggerSystemAction(action: string): Promise<void> {
  if (!isTauriEnvironment()) return;
  await invoke('trigger_system_action', { action });
}

export async function apiUpdateSettings(settings: AppSettings): Promise<void> {
  if (!isTauriEnvironment()) return;
  await invoke('update_settings', { settings });
}

export async function apiOpenFolder(path: string): Promise<void> {
  if (!isTauriEnvironment()) return;
  await invoke('open_download_folder', { fileOrDirPath: path });
}

export async function apiPauseAllDownloads(): Promise<void> {
  if (!isTauriEnvironment()) return;
  await invoke('pause_all_downloads');
}

export async function apiResumeAllDownloads(): Promise<void> {
  if (!isTauriEnvironment()) return;
  await invoke('resume_all_downloads');
}

export async function apiClearCompletedDownloads(): Promise<number> {
  if (!isTauriEnvironment()) return 0;
  return await invoke<number>('clear_completed_downloads');
}

export async function apiCheckServerStatus(): Promise<ServerPortStatus> {
  if (!isTauriEnvironment()) {
    return {
      running: true,
      port: 9654,
      token: 'mock-token-7f8e9a1b2c3d4e5f',
      responding: true,
      message: 'Mode navigateur : serveur simulé sur le port 9654',
    };
  }
  return await invoke<ServerPortStatus>('check_server_status');
}

export async function apiParseTorrentBytes(data: number[]): Promise<TorrentMetadata> {
  if (!isTauriEnvironment()) {
    return {
      info_hash: 'da39a3ee5e6b4b0d3255bfef95601890afd80709',
      name: 'Sample.Torrent.Archive.iso',
      total_size: 4294967296,
      piece_length: 262144,
      pieces_count: 16384,
      files: [
        { path: 'Sample.Torrent.Archive.iso', length: 4294967296, selected: true }
      ],
      trackers: ['udp://tracker.opentrackr.org:1337/announce'],
      web_seeds: [],
      is_private: false,
    };
  }
  return await invoke<TorrentMetadata>('parse_torrent_bytes_data', { data });
}

export async function apiParseTorrentFile(filePath: string): Promise<TorrentMetadata> {
  if (!isTauriEnvironment()) {
    return apiParseTorrentBytes([]);
  }
  return await invoke<TorrentMetadata>('parse_torrent_file', { filePath });
}

export async function onDownloadProgress(
  callback: (event: DownloadProgressEvent) => void
): Promise<UnlistenFn> {
  if (!isTauriEnvironment()) {
    return () => {};
  }
  return await listen<DownloadProgressEvent>('download-progress', (e) => {
    callback(e.payload);
  });
}
