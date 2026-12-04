import { invoke } from '@tauri-apps/api/core';
import { listen, UnlistenFn } from '@tauri-apps/api/event';
import {
  AntivirusScanResult,
  AppSettings,
  AppVersionInfo,
  ArchiveInspection,
  DownloadItem,
  DownloadProgressEvent,
  ExtractionResult,
  GitHubUpdateCheckResult,
  MetalinkMetadata,
  PreviewInfo,
  ResourceMetadata,
  SecurityToolsStatus,
  ServerPortStatus,
  SignedDeclarativeRulesManifest,
  TorrentMetadata,
  UpdateCheckResult,
  VideoMetadata,
  YtdlpStatus,
  EndgameStatus,
  FileSystemReport,
  VpnStatusReport,
  ResolverHealthItem,
  SignatureInspectionResult,
  MinisignResult,
  VirusTotalReputation,
  SegmentRecheckResult,
  LinkProbeResult,
  ExtractedLink,
  DuplicateMatch,
  NativeHostStatus,
} from '../types/download';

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
  autoStart: boolean = true,
  mirrors?: string[]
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
    mirrors: mirrors && mirrors.length > 0 ? mirrors : null,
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
  await invoke('remove_download', { id, deleteFile, delete_file: deleteFile });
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
      debrid_provider: 'none',
      debrid_api_key: '',
      onefichier_api_key: '',
      rapidgator_login: '',
      rapidgator_password: '',
      turbobit_api_key: '',
      nitroflare_user: '',
      nitroflare_key: '',
      update_channel: 'nightly',
      auto_check_updates: true,
      github_update_repo: 'MohamedDaboub/hyper-download-manager',
      installed_release_tag: 'v0.2.0',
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

export async function apiCancelAllDownloads(): Promise<void> {
  if (!isTauriEnvironment()) return;
  await invoke('cancel_all_downloads');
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

export async function apiParseMetalink(content: string): Promise<MetalinkMetadata> {
  if (!isTauriEnvironment()) {
    return {
      file_name: 'ubuntu-24.04.1-desktop-amd64.iso',
      total_size: 6057033728,
      sha256: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      mirrors: [
        'https://releases.ubuntu.com/24.04.1/ubuntu-24.04.1-desktop-amd64.iso',
        'https://fr.releases.ubuntu.com/24.04.1/ubuntu-24.04.1-desktop-amd64.iso',
        'https://mirrors.ircam.fr/pub/ubuntu/releases/24.04.1/ubuntu-24.04.1-desktop-amd64.iso',
      ],
    };
  }
  return await invoke<MetalinkMetadata>('parse_metalink_content', { content });
}

export async function apiTestDebridAccount(provider: string, apiKey: string): Promise<string> {
  if (!isTauriEnvironment()) {
    await new Promise((r) => setTimeout(r, 600));
    return `Simulation navigateur : Clé API ${provider} valide avec succès !`;
  }
  return await invoke<string>('test_debrid_account', { provider, apiKey });
}

export async function apiResolveDebridLink(provider: string, apiKey: string, url: string): Promise<string> {
  if (!isTauriEnvironment()) {
    await new Promise((r) => setTimeout(r, 600));
    return url;
  }
  return await invoke<string>('resolve_debrid_link', { provider, apiKey, url });
}

export async function apiTestProxyConnection(proxyUrl: string): Promise<number> {
  if (!isTauriEnvironment()) {
    await new Promise((r) => setTimeout(r, 400));
    return 35; // mock 35ms latency
  }
  return await invoke<number>('test_proxy_connection', { proxyUrl });
}

export async function apiCheckAppUpdate(currentVersion: string): Promise<UpdateCheckResult> {
  if (!isTauriEnvironment()) {
    await new Promise((r) => setTimeout(r, 500));
    return {
      update_available: false,
      current_version: currentVersion,
      latest_version: currentVersion,
      signature_verified: true,
      message: "Signature Ed25519 certifiée conforme par l'autorité cryptographique officielle HDM. Version à jour.",
    };
  }
  return await invoke<UpdateCheckResult>('check_app_update', { currentVersion });
}

export async function apiGetAppVersionInfo(): Promise<AppVersionInfo> {
  if (!isTauriEnvironment()) {
    return {
      current_version: '0.2.0',
      default_repo: 'MohamedDaboub/hyper-download-manager',
    };
  }
  return await invoke<AppVersionInfo>('get_app_version_info');
}

export async function apiCheckGitHubUpdates(
  repo?: string,
  channel = 'nightly',
  installedTag?: string,
): Promise<GitHubUpdateCheckResult> {
  if (!isTauriEnvironment()) {
    await new Promise((r) => setTimeout(r, 400));
    return {
      current_version: '0.2.0',
      latest_version: '0.2.0',
      tag_name: 'v0.2.0',
      release_name: 'Hyper Download Manager v0.2.0',
      channel,
      is_prerelease: channel === 'nightly',
      update_available: false,
      published_at: new Date().toISOString(),
      changelog: 'v0.2.0 — Adaptive weak & fiber connection engine, real CDN speed benchmark & Nightly auto-updater.',
      html_url: `https://github.com/${repo || 'MohamedDaboub/hyper-download-manager'}/releases/tag/v0.2.0`,
      assets: [],
    };
  }
  return await invoke<GitHubUpdateCheckResult>('check_github_updates', {
    repo: repo?.trim() || null,
    channel,
    installedTag: installedTag?.trim() || null,
  });
}

export async function apiDownloadAndInstallUpdate(
  downloadUrl: string,
  assetName: string,
): Promise<string> {
  if (!isTauriEnvironment()) {
    await new Promise((r) => setTimeout(r, 700));
    return `C:\\Users\\User\\Downloads\\${assetName}`;
  }
  return await invoke<string>('download_and_install_update', {
    downloadUrl,
    assetName,
  });
}

export async function apiTestWebhook(webhookUrl: string, webhookType: string): Promise<string> {
  if (!isTauriEnvironment()) {
    await new Promise((r) => setTimeout(r, 600));
    return "Simulation navigateur : Webhook de test envoyé avec succès !";
  }
  return await invoke<string>('test_webhook', { webhookUrl, webhookType });
}

export async function apiScanFileAntivirus(downloadId: string): Promise<AntivirusScanResult> {
  if (!isTauriEnvironment()) {
    await new Promise((r) => setTimeout(r, 800));
    return {
      is_clean: true,
      scanner_name: 'Windows Defender (MpCmdRun.exe) [Simulation]',
      threat_name: null,
      message: 'Aucune menace détectée. Fichier certifié sain.',
      duration_ms: 120,
    };
  }
  return await invoke<AntivirusScanResult>('scan_file_antivirus', { downloadId });
}

export async function apiExtractArchive(downloadId: string, destDir?: string): Promise<ExtractionResult> {
  if (!isTauriEnvironment()) {
    await new Promise((r) => setTimeout(r, 1000));
    return {
      success: true,
      extracted_files_count: 5,
      total_uncompressed_bytes: 45000000,
      destination_dir: 'C:/Downloads/extracted',
      message: 'Archive extraite avec succès (simulation navigateur).',
    };
  }
  return await invoke<ExtractionResult>('extract_archive', { downloadId, destDir: destDir || null });
}

export async function apiInspectArchiveFile(downloadId: string): Promise<ArchiveInspection> {
  if (!isTauriEnvironment()) {
    return {
      format: 'Zip',
      format_name: 'Archive ZIP',
      is_archive: true,
      is_multi_part: false,
      part_index: null,
      total_parts: null,
      all_parts_present: true,
      found_parts: ['archive.zip'],
      missing_parts: [],
    };
  }
  return await invoke<ArchiveInspection>('inspect_archive_file', { downloadId });
}

export async function apiGetSecurityToolsStatus(): Promise<SecurityToolsStatus> {
  if (!isTauriEnvironment()) {
    return {
      antivirus: { name: 'Windows Defender (MpCmdRun.exe)', path: 'C:/ProgramData/Microsoft/Windows Defender/Platform/MpCmdRun.exe' },
      archive_tool: { name: '7-Zip (7z.exe)', exe_path: 'C:/Users/33665/scoop/shims/7z.exe' },
      native_formats: ['zip', 'tar.gz', 'tar'],
      zip_slip_protection: true,
      zip_bomb_protection: true,
    };
  }
  return await invoke<SecurityToolsStatus>('get_security_tools_status');
}

export async function apiCheckYtdlpStatus(): Promise<YtdlpStatus> {
  if (!isTauriEnvironment()) {
    return {
      ytdlp_available: true,
      ytdlp_version: '2026.02.04',
      ytdlp_path: 'C:/Users/33665/scoop/shims/yt-dlp.exe',
      ffmpeg_available: true,
      ffmpeg_path: 'C:/Users/33665/scoop/shims/ffmpeg.exe',
    };
  }
  return await invoke<YtdlpStatus>('check_ytdlp_status');
}

export async function apiInstallYtdlp(): Promise<string> {
  if (!isTauriEnvironment()) {
    return 'C:/Users/33665/AppData/Local/HyperDownloadManager/bin/yt-dlp.exe';
  }
  return await invoke<string>('install_ytdlp');
}

export async function apiGetVideoMetadata(url: string): Promise<VideoMetadata> {
  if (!isTauriEnvironment()) {
    return {
      id: 'sample',
      title: 'Vidéo HD Exemple',
      uploader: 'Chaîne Officielle',
      duration: 360,
      duration_string: '06:00',
      thumbnail: null,
      webpage_url: url,
      suggested_filename: 'video_hd_exemple.mp4',
      formats: [
        { format_id: 'best', label: '1080p MP4', ext: 'mp4', is_audio_only: false },
        { format_id: '720p', label: '720p MP4', ext: 'mp4', is_audio_only: false },
      ],
    };
  }
  return await invoke<VideoMetadata>('get_video_metadata', { url });
}

export async function apiInspectPreviewReadiness(downloadId: string): Promise<PreviewInfo> {
  if (!isTauriEnvironment()) {
    return {
      can_preview: true,
      is_video: true,
      is_faststart: true,
      moov_detected: true,
      format: 'MP4',
      downloaded_bytes: 15728640,
      total_size: 52428800,
      stream_url: `http://127.0.0.1:9654/preview/${downloadId}?token=mock`,
      message: 'Atom Moov en tête (Faststart) : aperçu instantané prêt.',
    };
  }
  return await invoke<PreviewInfo>('inspect_preview_readiness', { downloadId });
}

export async function apiOpenPreviewExternal(downloadId: string): Promise<void> {
  if (!isTauriEnvironment()) return;
  await invoke('open_preview_external', { downloadId });
}

export async function apiGetActiveDeclarativeRules(): Promise<SignedDeclarativeRulesManifest> {
  if (!isTauriEnvironment()) {
    return {
      version: 1,
      published_at: '2026-10-29',
      rules: [
        {
          id: 'rapidgator-mirror',
          name: 'Rapidgator Declarative Mirror',
          host_patterns: ['rapidgator.net', 'rg.to'],
          url_pattern: '/file/',
          max_streams: 16,
          custom_headers: {},
          enabled: true,
        },
        {
          id: 'pixeldrain-cdn',
          name: 'Pixeldrain High-Speed CDN',
          host_patterns: ['pixeldrain.com'],
          url_pattern: '/u/',
          direct_download_url_template: 'https://pixeldrain.com/api/file/{URL}',
          max_streams: 8,
          custom_headers: {},
          enabled: true,
        },
      ],
      public_key: 'a8e4f16b2512d7f879ab3016489bb2df63b469448834d8ef58c234a946b2e312',
      signature: 'mock_ed25519_signature',
    };
  }
  return await invoke<SignedDeclarativeRulesManifest>('get_active_declarative_rules');
}

export async function apiReloadSignedDeclarativeRules(manifestJson: string): Promise<number> {
  if (!isTauriEnvironment()) return 2;
  return await invoke<number>('reload_signed_declarative_rules', { manifestJson });
}

export async function apiGetEndgameStatus(downloadId: string): Promise<EndgameStatus> {
  if (!isTauriEnvironment()) {
    return {
      is_active: false,
      remaining_bytes: 1048576,
      lagging_segments_count: 0,
      candidate_ranges: [],
    };
  }
  return await invoke<EndgameStatus>('get_endgame_status', { downloadId });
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

export async function apiGetFilesystemInfo(path: string): Promise<FileSystemReport> {
  if (!isTauriEnvironment()) {
    return {
      fs_type: 'NTFS',
      is_fat32: false,
      path_checked: path,
      max_file_size: null,
    };
  }
  return await invoke<FileSystemReport>('get_filesystem_info', { path });
}

export async function apiCheckVpnStatus(): Promise<VpnStatusReport> {
  if (!isTauriEnvironment()) {
    return {
      is_vpn_active: false,
      active_vpn_interfaces: [],
      killswitch_enabled: false,
    };
  }
  return await invoke<VpnStatusReport>('check_vpn_killswitch_status');
}

export async function apiGetResolversHealth(): Promise<ResolverHealthItem[]> {
  if (!isTauriEnvironment()) {
    return [
      { id: 'direct', name: 'Téléchargement Direct (HTTP/HTTPS)', status: 'operational', latency_ms: 24, last_checked: '2026-10-30', notes: 'HTTP 200 (24 ms)' },
      { id: 'gdrive', name: 'Google Drive', status: 'operational', latency_ms: 45, last_checked: '2026-10-30', notes: 'HTTP 200 (45 ms)' },
      { id: 'mega', name: 'Mega.nz (AES-128)', status: 'operational', latency_ms: 60, last_checked: '2026-10-30', notes: 'HTTP 200 (60 ms)' },
      { id: 'gofile', name: 'GoFile.io', status: 'operational', latency_ms: 38, last_checked: '2026-10-30', notes: 'HTTP 200 (38 ms)' },
      { id: '1fichier', name: '1fichier.com', status: 'operational', latency_ms: 32, last_checked: '2026-10-30', notes: 'HTTP 200 (32 ms)' },
      { id: 'mailru', name: 'Cloud Mail.ru (Cloclo)', status: 'operational', latency_ms: 55, last_checked: '2026-10-30', notes: 'HTTP 200 (55 ms)' },
      { id: 'swisstransfer', name: 'SwissTransfer', status: 'operational', latency_ms: 42, last_checked: '2026-10-30', notes: 'HTTP 200 (42 ms)' },
      { id: 'pixeldrain', name: 'Pixeldrain', status: 'operational', latency_ms: 28, last_checked: '2026-10-30', notes: 'HTTP 200 (28 ms)' },
    ];
  }
  return await invoke<ResolverHealthItem[]>('get_resolvers_health');
}

export async function apiSetKeepawake(active: boolean): Promise<boolean> {
  if (!isTauriEnvironment()) return active;
  return await invoke<boolean>('set_system_keepawake', { active });
}

export async function apiVerifyExecutableSignature(path: string): Promise<SignatureInspectionResult> {
  if (!isTauriEnvironment()) {
    return {
      is_signed: true,
      status: 'Valid',
      publisher: 'Mozilla Corporation',
      subject: 'CN=Mozilla Corporation, O=Mozilla Corporation, L=Mountain View, S=California, C=US',
      is_trusted: true,
      details: 'Éditeur vérifié : Mozilla Corporation',
    };
  }
  return await invoke<SignatureInspectionResult>('verify_executable_signature', { path });
}

export async function apiVerifyMinisign(
  path: string,
  signature: string,
  publicKey: string
): Promise<MinisignResult> {
  if (!isTauriEnvironment()) {
    return {
      is_valid: true,
      key_id: 'raw_ed25519',
      trusted_comment: 'timestamp:2026-10-30',
      message: 'Signature cryptographique Minisign/Ed25519 validée avec succès.',
    };
  }
  return await invoke<MinisignResult>('verify_minisign', { path, signature, publicKey });
}

export async function apiCheckVirusTotalReputation(
  hash: string,
  customApiKey?: string
): Promise<VirusTotalReputation> {
  if (!isTauriEnvironment()) {
    return {
      is_clean: true,
      malicious: 0,
      suspicious: 0,
      harmless: 68,
      undetected: 4,
      total: 72,
      reputation_score: 25,
      status: 'clean',
      permalink: `https://www.virustotal.com/gui/file/${hash}`,
      message: 'Fichier sain : 0 détection sur 72 moteurs antivirus répertoriés',
    };
  }
  return await invoke<VirusTotalReputation>('check_virustotal_reputation', {
    hash,
    customApiKey,
  });
}

export async function apiRecheckAndRepairSegments(
  id: string,
  expectedPieceHashes: string[]
): Promise<SegmentRecheckResult> {
  if (!isTauriEnvironment()) {
    return {
      total_segments: expectedPieceHashes.length || 8,
      valid_segments: expectedPieceHashes.length || 8,
      corrupted_segments: [],
      can_repair: false,
      message: 'Intégrité parfaite : segments vérifiés sans anomalie',
    };
  }
  return await invoke<SegmentRecheckResult>('recheck_and_repair_segments', {
    id,
    expectedPieceHashes,
  });
}

export async function apiWriteFileMotw(path: string, sourceUrl?: string): Promise<boolean> {
  if (!isTauriEnvironment()) return true;
  return await invoke<boolean>('write_file_motw', { path, sourceUrl });
}

export async function apiProbeLinksBulk(
  urls: string[],
  concurrency?: number
): Promise<LinkProbeResult[]> {
  if (!isTauriEnvironment()) {
    return urls.map((u) => ({
      url: u,
      final_url: u,
      file_name: u.split('/').pop() || 'download',
      total_size: 15420000,
      status: 'online',
      http_code: 200,
      accepts_ranges: true,
      content_type: 'application/octet-stream',
      is_duplicate: false,
    }));
  }
  return await invoke<LinkProbeResult[]>('probe_links_bulk', { urls, concurrency });
}

export async function apiExtractLinksFromContent(
  content: string,
  baseUrl?: string
): Promise<ExtractedLink[]> {
  if (!isTauriEnvironment()) {
    const urls = content.match(/https?:\/\/[^\s"'<>]+/g) || [];
    return urls.map((u) => ({
      url: u,
      category: 'other',
      file_name: u.split('/').pop() || 'file',
      source_tag: 'mock',
    }));
  }
  return await invoke<ExtractedLink[]>('extract_links_from_content', { content, baseUrl });
}

export async function apiGrabLinksFromUrl(pageUrl: string): Promise<ExtractedLink[]> {
  if (!isTauriEnvironment()) {
    return [
      { url: `${pageUrl}/setup.exe`, category: 'executable', file_name: 'setup.exe', source_tag: 'a' },
      { url: `${pageUrl}/archive.zip`, category: 'archive', file_name: 'archive.zip', source_tag: 'a' },
    ];
  }
  return await invoke<ExtractedLink[]>('grab_links_from_url', { pageUrl });
}

export async function apiCheckUrlDuplicate(
  url: string,
  fileName?: string,
  totalSize?: number
): Promise<DuplicateMatch> {
  if (!isTauriEnvironment()) {
    return {
      is_duplicate: false,
      match_type: 'none',
      suggested_new_name: fileName || 'file',
    };
  }
  return await invoke<DuplicateMatch>('check_url_duplicate', { url, fileName, totalSize });
}

export async function apiInstallNativeMessaging(): Promise<NativeHostStatus> {
  if (!isTauriEnvironment()) {
    return {
      is_installed: true,
      chrome_registered: true,
      edge_registered: true,
      firefox_registered: true,
      manifest_path: 'C:\\Mock\\manifest.json',
      binary_path: 'C:\\Mock\\hyper-download-manager.exe',
    };
  }
  return await invoke<NativeHostStatus>('install_native_messaging');
}

export async function apiUninstallNativeMessaging(): Promise<boolean> {
  if (!isTauriEnvironment()) return true;
  return await invoke<boolean>('uninstall_native_messaging');
}

export async function apiGetNativeMessagingStatus(): Promise<NativeHostStatus> {
  if (!isTauriEnvironment()) {
    return {
      is_installed: false,
      chrome_registered: false,
      edge_registered: false,
      firefox_registered: false,
      manifest_path: '',
      binary_path: '',
    };
  }
  return await invoke<NativeHostStatus>('get_native_messaging_status');
}

export async function apiGetRules(): Promise<import('../types/download').AutomationRule[]> {
  if (!isTauriEnvironment()) {
    return [
      {
        id: 'mock-rule-1',
        name: 'Vidéos 4K vers Disque Média',
        enabled: true,
        priority: 1,
        conditions: [{ field: 'extension', operator: 'equals', value: 'mkv' }],
        actions: [{ action_type: 'set_dir', value: 'D:\\Videos' }],
      },
    ];
  }
  return await invoke<import('../types/download').AutomationRule[]>('get_rules');
}

export async function apiSaveRule(rule: import('../types/download').AutomationRule): Promise<void> {
  if (!isTauriEnvironment()) return;
  await invoke('save_rule', { rule });
}

export async function apiDeleteRule(ruleId: string): Promise<void> {
  if (!isTauriEnvironment()) return;
  await invoke('delete_rule', { ruleId });
}

export async function apiGetRssFeeds(): Promise<import('../types/download').RssFeed[]> {
  if (!isTauriEnvironment()) {
    return [
      {
        id: 'mock-rss-1',
        name: 'DistroWatch Releases',
        url: 'https://distrowatch.com/news/dwd.xml',
        filter_regex: '(?i)ubuntu|debian',
        check_interval_mins: 30,
        enabled: true,
      },
    ];
  }
  return await invoke<import('../types/download').RssFeed[]>('get_rss_feeds');
}

export async function apiSaveRssFeed(feed: import('../types/download').RssFeed): Promise<void> {
  if (!isTauriEnvironment()) return;
  await invoke('save_rss_feed', { feed });
}

export async function apiDeleteRssFeed(feedId: string): Promise<void> {
  if (!isTauriEnvironment()) return;
  await invoke('delete_rss_feed', { feedId });
}

export async function apiCheckRssFeedNow(feedId: string): Promise<import('../types/download').RssItem[]> {
  if (!isTauriEnvironment()) {
    return [
      {
        guid: 'mock-guid-1',
        title: 'Ubuntu 24.04.1 LTS Released',
        link: 'https://releases.ubuntu.com/24.04/ubuntu-24.04.1-desktop-amd64.iso',
        pub_date: new Date().toISOString(),
        enclosure_url: 'https://releases.ubuntu.com/24.04/ubuntu-24.04.1-desktop-amd64.iso',
        enclosure_length: 5900000000,
      },
    ];
  }
  return await invoke<import('../types/download').RssItem[]>('check_rss_feed_now', { feedId });
}

export async function apiGetRcloneStatus(): Promise<import('../types/download').RcloneStatus> {
  if (!isTauriEnvironment()) {
    return {
      is_available: true,
      version: 'rclone v1.66.0',
      remotes: ['gdrive:', 'onedrive:', 'nas_sftp:'],
    };
  }
  return await invoke<import('../types/download').RcloneStatus>('get_rclone_status');
}

export async function apiTriggerWatchedFolderScan(): Promise<number> {
  if (!isTauriEnvironment()) return 0;
  return await invoke<number>('trigger_watched_folder_scan');
}

export async function apiInspectExtendedUrl(
  url: string
): Promise<import('../types/download').ExtendedProtocolInfo> {
  if (!isTauriEnvironment()) {
    const isSftp = url.startsWith('sftp://');
    const isFtp = url.startsWith('ftp://') || url.startsWith('ftps://');
    const isS3 = url.startsWith('s3://');
    return {
      protocol: isSftp ? 'sftp' : isFtp ? 'ftp' : isS3 ? 's3' : 'http',
      original_url: url,
      display_name: isSftp ? 'SFTP' : isFtp ? 'FTP' : isS3 ? 'S3' : 'HTTP',
      supports_resume: true,
      supports_multistream: true,
      default_port: isSftp ? 22 : isFtp ? 21 : 443,
      requires_credentials: isSftp || isS3,
    };
  }
  return await invoke<import('../types/download').ExtendedProtocolInfo>('inspect_extended_url', { url });
}

export async function apiListWebDavDirectory(
  url: string,
  user?: string,
  pass?: string,
  token?: string
): Promise<import('../types/download').WebDavResource[]> {
  if (!isTauriEnvironment()) {
    return [
      {
        href: `${url.replace(/\/+$/, '')}/ISO/`,
        name: 'ISO',
        is_directory: true,
        content_length: null,
        last_modified: 'Fri, 30 Oct 2026 12:00:00 GMT',
      },
      {
        href: `${url.replace(/\/+$/, '')}/archive_dataset.tar.gz`,
        name: 'archive_dataset.tar.gz',
        is_directory: false,
        content_length: 4294967296,
        last_modified: 'Fri, 30 Oct 2026 14:30:00 GMT',
      },
    ];
  }
  return await invoke<import('../types/download').WebDavResource[]>('list_webdav_directory', {
    url,
    user,
    pass,
    token,
  });
}

export async function apiResolveS3Url(
  url: string,
  region?: string,
  accessKey?: string,
  secretKey?: string
): Promise<string> {
  if (!isTauriEnvironment()) {
    return url.replace('s3://', 'https://s3.amazonaws.com/');
  }
  return await invoke<string>('resolve_s3_url', {
    url,
    region,
    accessKey,
    secretKey,
  });
}

export async function apiRegisterHdmProtocol(): Promise<boolean> {
  if (!isTauriEnvironment()) return true;
  return await invoke<boolean>('register_hdm_protocol');
}

export async function apiDetectNetworkInterfaces(): Promise<import('../types/download').NetworkInterfaceInfo[]> {
  if (!isTauriEnvironment()) {
    return [
      { name: 'Ethernet', ip_address: '192.168.1.50', is_ipv6: false, is_loopback: false, is_active: true },
      { name: 'Wi-Fi 6', ip_address: '192.168.1.51', is_ipv6: false, is_loopback: false, is_active: true },
      { name: 'Loopback', ip_address: '127.0.0.1', is_ipv6: false, is_loopback: true, is_active: true },
    ];
  }
  return await invoke<import('../types/download').NetworkInterfaceInfo[]>('detect_network_interfaces');
}

export async function apiGetLedbatStatus(): Promise<import('../types/download').LedbatStatus> {
  if (!isTauriEnvironment()) {
    return {
      enabled: true,
      target_delay_ms: 100,
      current_rtt_ms: 28,
      base_rtt_ms: 22,
      queue_delay_ms: 6,
      is_throttling: false,
      throttle_factor: 1.0,
    };
  }
  return await invoke<import('../types/download').LedbatStatus>('get_ledbat_status');
}

export async function apiResolveDoh(host: string, provider: string = 'cloudflare'): Promise<string[]> {
  if (!isTauriEnvironment()) {
    return ['104.16.132.229', '104.16.133.229'];
  }
  return await invoke<string[]>('resolve_doh', { host, provider });
}

export async function apiTestProxyPacRoute(host: string, proxyUrl?: string): Promise<import('../types/download').ProxyAction> {
  if (!isTauriEnvironment()) {
    return 'Direct';
  }
  return await invoke<import('../types/download').ProxyAction>('test_proxy_pac_route', { host, proxyUrl });
}

export async function apiGetDownloadGroups(): Promise<import('../types/download').DownloadGroup[]> {
  if (!isTauriEnvironment()) {
    return [
      { id: 'grp-youtube', name: 'YouTube', icon: 'youtube', color: 'rose', auto_domains: ['youtube.com', 'youtu.be'], created_at: new Date().toISOString() },
      { id: 'grp-media', name: 'Médias & Streaming', icon: 'film', color: 'purple', auto_domains: ['vimeo.com', 'dailymotion.com', 'twitch.tv', 'tiktok.com'], created_at: new Date().toISOString() },
      { id: 'grp-dev', name: 'Logiciels & Code', icon: 'code', color: 'cyan', auto_domains: ['github.com', 'gitlab.com', 'sourceforge.net'], created_at: new Date().toISOString() },
      { id: 'grp-archives', name: 'Archives & ISOs', icon: 'archive', color: 'amber', auto_domains: ['archive.org'], created_at: new Date().toISOString() },
    ];
  }
  return await invoke<import('../types/download').DownloadGroup[]>('get_download_groups');
}

export async function apiSaveDownloadGroup(group: import('../types/download').DownloadGroup): Promise<void> {
  if (!isTauriEnvironment()) return;
  await invoke('save_download_group', { group });
}

export async function apiDeleteDownloadGroup(id: string): Promise<void> {
  if (!isTauriEnvironment()) return;
  await invoke('delete_download_group', { id });
}

export async function apiSetDownloadGroup(downloadId: string, groupName?: string | null): Promise<void> {
  if (!isTauriEnvironment()) return;
  await invoke('set_download_group', { downloadId, groupName: groupName || null });
}

export async function apiSaveLinksToGroup(urls: string[], groupName: string, destDir?: string): Promise<string[]> {
  if (!isTauriEnvironment()) return urls.map(() => 'mock-id-' + Math.random().toString(36).substring(7));
  return await invoke<string[]>('save_links_to_group', { urls, groupName, destDir });
}

export async function apiStartGroupDownloads(groupName: string): Promise<number> {
  if (!isTauriEnvironment()) return 0;
  return await invoke<number>('start_group_downloads', { groupName });
}

export async function apiGetTorrentSwarmStatus(
  downloadId: string
): Promise<import('../types/download').TorrentSwarmState> {
  if (!isTauriEnvironment()) {
    return {
      info_hash: 'da39a3ee5e6b4b0d3255bfef95601890afd80709',
      status: 'Downloading',
      total_size: 104857600,
      downloaded_bytes: 45000000,
      uploaded_bytes: 12000000,
      download_speed: 3500000,
      upload_speed: 850000,
      connected_peers: 14,
      seeders: 22,
      leechers: 5,
      dht_nodes: 138,
      current_ratio: 0.26,
      target_ratio: 1.5,
      sequential_mode: false,
      pieces_total: 64,
      pieces_completed: 28,
      bitfield_hex: 'fffffff000000000',
      peers: [
        {
          addr: '82.65.14.92:51413',
          client_name: 'qBittorrent/4.6.3',
          download_rate_bps: 1200000,
          upload_rate_bps: 400000,
          is_choked_by_peer: false,
          is_interested_in_peer: true,
          completion_ratio: 1.0,
        },
        {
          addr: '194.25.0.18:6881',
          client_name: 'Transmission/4.0.5',
          download_rate_bps: 1800000,
          upload_rate_bps: 350000,
          is_choked_by_peer: false,
          is_interested_in_peer: true,
          completion_ratio: 0.94,
        },
      ],
    };
  }
  return await invoke<import('../types/download').TorrentSwarmState>('get_torrent_swarm_status', { downloadId });
}

export async function apiSetTorrentOptions(
  downloadId: string,
  sequentialMode: boolean,
  targetRatio?: number | null,
  maxSeedMinutes?: number | null
): Promise<void> {
  if (!isTauriEnvironment()) return;
  await invoke('set_torrent_options', {
    downloadId,
    sequentialMode,
    targetRatio: targetRatio || null,
    maxSeedMinutes: maxSeedMinutes || null,
  });
}

export async function apiSetOsTaskbarProgress(
  progress?: number | null,
  state?: 'normal' | 'paused' | 'error' | 'none'
): Promise<void> {
  if (!isTauriEnvironment()) return;
  await invoke('set_os_taskbar_progress', { progress: progress ?? null, state: state || 'none' });
}

// ==========================================
// v1.24 — Mobile, Écosystème & Sécurité
// ==========================================

export async function apiGetLocalIpAddresses(): Promise<string[]> {
  if (!isTauriEnvironment()) {
    return ['192.168.1.42', '127.0.0.1'];
  }
  return await invoke<string[]>('get_local_ip_addresses');
}

export async function apiCreateApiToken(
  name: string,
  scope: string
): Promise<import('../types/download').CreatedTokenResponse> {
  if (!isTauriEnvironment()) {
    const raw = `hdm_${scope}_demo_${Math.random().toString(36).substring(2, 10)}`;
    return {
      token: {
        id: `tok-${Date.now()}`,
        name,
        token_prefix: `hdm_${scope}_demo...`,
        scope,
        created_at: new Date().toISOString(),
        expires_at: null,
        last_used_at: null,
        revoked: false,
      },
      raw_token: raw,
    };
  }
  return await invoke('create_api_token', { name, scope });
}

export async function apiListApiTokens(): Promise<import('../types/download').ApiToken[]> {
  if (!isTauriEnvironment()) {
    return [
      {
        id: 'tok-sys-default',
        name: 'Extension Chrome Native',
        token_prefix: 'hdm_add_8f91...',
        scope: 'add',
        created_at: new Date(Date.now() - 86400000 * 2).toISOString(),
        expires_at: null,
        last_used_at: new Date(Date.now() - 3600000).toISOString(),
        revoked: false,
      },
      {
        id: 'tok-nas-agent',
        name: 'Supervision Prometheus NAS',
        token_prefix: 'hdm_read_1c4b...',
        scope: 'read',
        created_at: new Date(Date.now() - 86400000 * 7).toISOString(),
        expires_at: null,
        last_used_at: new Date(Date.now() - 60000).toISOString(),
        revoked: false,
      },
    ];
  }
  return await invoke('list_api_tokens');
}

export async function apiRevokeApiToken(id: string): Promise<void> {
  if (!isTauriEnvironment()) return;
  await invoke('revoke_api_token', { id });
}

export async function apiListSecurityAuditLogs(
  limit?: number
): Promise<import('../types/download').AuditLogEntry[]> {
  if (!isTauriEnvironment()) {
    return [
      {
        id: 'aud-1',
        timestamp: new Date().toISOString(),
        event: 'AUTH_SUCCESS',
        ip: '192.168.1.15',
        details: 'Connexion WebUI mobile appairée via QR code',
      },
      {
        id: 'aud-2',
        timestamp: new Date(Date.now() - 1800000).toISOString(),
        event: 'TOKEN_CREATED',
        ip: '127.0.0.1',
        details: "Génération de jeton de portée 'read'",
      },
    ];
  }
  return await invoke('list_security_audit_logs', { limit: limit || 50 });
}

export async function apiClearSecurityAuditLogs(): Promise<void> {
  if (!isTauriEnvironment()) return;
  await invoke('clear_security_audit_logs');
}

export async function apiGetTotpStatus(): Promise<import('../types/download').TotpStatus> {
  if (!isTauriEnvironment()) {
    return {
      enabled: false,
      created_at: null,
      last_verified_at: null,
      backup_codes_count: 0,
    };
  }
  return await invoke('get_totp_status');
}

export async function apiSetupTotp(): Promise<import('../types/download').TotpSetupPayload> {
  if (!isTauriEnvironment()) {
    return {
      secret: 'JBSWY3DPEHPK3PXP',
      otpauth_uri: 'otpauth://totp/HyperDM:admin?secret=JBSWY3DPEHPK3PXP&issuer=HyperDM',
      backup_codes: ['4A8F-92K1', '7C1E-83B9', '2M4P-99Q2', '8H3T-15V7', '6X2W-50Z8'],
    };
  }
  return await invoke('setup_totp');
}

export async function apiVerifyAndEnableTotp(
  secret: string,
  code: string,
  backupCodes: string[]
): Promise<boolean> {
  if (!isTauriEnvironment()) return true;
  return await invoke<boolean>('verify_and_enable_totp', {
    secret,
    code,
    backupCodes,
  });
}

export async function apiDisableTotp(code: string): Promise<boolean> {
  if (!isTauriEnvironment()) return true;
  return await invoke<boolean>('disable_totp', { code });
}

// ==========================================
// v1.25 — Observabilité & Diagnostic
// ==========================================

export async function apiGetHostersHealth(): Promise<
  import('../types/download').HosterHealthStatus[]
> {
  if (!isTauriEnvironment()) {
    return [
      {
        name: 'GitHub Releases',
        domain: 'github.com',
        status: 'healthy',
        latency_ms: 18,
        success_rate_7d: 99.9,
        multi_stream_supported: true,
        last_checked: new Date().toISOString(),
      },
      {
        name: 'Google Drive',
        domain: 'drive.google.com',
        status: 'healthy',
        latency_ms: 32,
        success_rate_7d: 99.7,
        multi_stream_supported: true,
        last_checked: new Date().toISOString(),
      },
      {
        name: 'GoFile',
        domain: 'gofile.io',
        status: 'healthy',
        latency_ms: 45,
        success_rate_7d: 96.5,
        multi_stream_supported: true,
        last_checked: new Date().toISOString(),
      },
      {
        name: '1fichier',
        domain: '1fichier.com',
        status: 'healthy',
        latency_ms: 40,
        success_rate_7d: 97.2,
        multi_stream_supported: true,
        last_checked: new Date().toISOString(),
      },
      {
        name: 'Internet Archive',
        domain: 'archive.org',
        status: 'healthy',
        latency_ms: 65,
        success_rate_7d: 98.9,
        multi_stream_supported: true,
        last_checked: new Date().toISOString(),
      },
      {
        name: 'Mega',
        domain: 'mega.nz',
        status: 'healthy',
        latency_ms: 38,
        success_rate_7d: 99.1,
        multi_stream_supported: false,
        last_checked: new Date().toISOString(),
      },
    ];
  }
  return await invoke('get_hosters_health');
}

export async function apiExportDiagnosticBundle(): Promise<
  import('../types/download').DiagnosticBundle
> {
  if (!isTauriEnvironment()) {
    return {
      timestamp: new Date().toISOString(),
      app_version: '0.2.0 (HyperDM)',
      os_info: 'Windows x86_64',
      total_downloads: 12,
      active_downloads: 2,
      current_download_speed_bps: 14500000,
      settings_sanitized: { default_download_dir: 'C:\\Users\\[REDACTED]\\Downloads' },
      hosters_status: [],
      recent_errors_sanitized: [],
    };
  }
  return await invoke('export_diagnostic_bundle');
}

export async function apiExportPrometheusMetrics(): Promise<string> {
  if (!isTauriEnvironment()) {
    return `# HELP hyperdm_info Static metadata\nhyperdm_info{version="0.2.0"} 1\n`;
  }
  return await invoke('export_prometheus_metrics');
}

export async function apiExportHarTrace(downloadId: string): Promise<string> {
  if (!isTauriEnvironment()) {
    return JSON.stringify({ log: { version: '1.2', creator: { name: 'HyperDM' }, entries: [] } });
  }
  return await invoke('export_har_trace', { downloadId });
}

// ==========================================
// v1.26 — Chaîne de Confiance Logicielle & SBOM
// ==========================================

export async function apiGetCycloneDxSbom(): Promise<
  import('../types/download').CycloneDxBom
> {
  if (!isTauriEnvironment()) {
    return {
      bomFormat: 'CycloneDX',
      specVersion: '1.5',
      serialNumber: 'urn:uuid:mock-cyclonedx-1234',
      version: 1,
      metadata: {
        timestamp: new Date().toISOString(),
        tools: [],
        component: {
          type: 'application',
          name: 'hyper-download-manager',
          version: '0.2.0',
          purl: 'pkg:cargo/hyper-download-manager@0.2.0',
          scope: 'required',
          licenses: [{ license: { id: 'MIT' } }],
          hashes: [],
        },
      },
      components: [
        {
          type: 'library',
          name: 'tokio',
          version: '1.40.0',
          purl: 'pkg:cargo/tokio@1.40.0',
          description: 'Asynchronous runtime for Rust',
          scope: 'required',
          licenses: [{ license: { id: 'MIT' } }],
          hashes: [{ alg: 'SHA-256', content: 'mockhash' }],
        },
      ],
    };
  }
  return await invoke('get_cyclonedx_sbom');
}

export async function apiRunDependencySecurityAudit(): Promise<
  import('../types/download').DependencySecurityAuditReport
> {
  if (!isTauriEnvironment()) {
    return {
      timestamp: new Date().toISOString(),
      total_dependencies: 23,
      total_crates: 15,
      total_npm_packages: 8,
      vulnerabilities_found: 0,
      vulnerabilities: [],
      license_compliance_passed: true,
      allowed_licenses: ['MIT', 'Apache-2.0', 'ISC', 'BSD-3-Clause', 'Unlicense'],
      audit_status: 'passed',
      message: 'Audit de sécurité conforme (0 vulnérabilité, licences conformes)',
    };
  }
  return await invoke('run_dependency_security_audit');
}

export async function apiGetSlsaProvenance(
  binaryName?: string
): Promise<import('../types/download').SlsaProvenanceStatement> {
  if (!isTauriEnvironment()) {
    return {
      _type: 'https://in-toto.io/Statement/v1',
      subject: [{ name: binaryName || 'hyper-download-manager.exe', digest: { sha256: 'mocksha256' } }],
      predicateType: 'https://slsa.dev/provenance/v1',
      predicate: {
        buildDefinition: {
          buildType: 'https://github.com/slsa-framework/slsa-github-generator/rust@v1',
          externalParameters: {},
          internalParameters: {},
        },
        runDetails: {
          builder: { id: 'https://github.com/slsa-framework/slsa-github-generator', version: '1.0' },
          metadata: {
            invocationId: 'run-mock',
            startedOn: new Date().toISOString(),
            finishedOn: new Date().toISOString(),
          },
        },
      },
    };
  }
  return await invoke('get_slsa_provenance', { binaryName: binaryName || null });
}

export async function apiVerifyBinaryAuthenticity(): Promise<
  import('../types/download').BinaryAuthenticityReport
> {
  if (!isTauriEnvironment()) {
    return {
      binary_path: 'hyper-download-manager.exe',
      is_signed: true,
      signature_format: 'Authenticode Windows (SHA256)',
      certificate_issuer: 'DigiCert Trusted G4 Code Signing',
      certificate_subject: 'CN=Hyper Technology Inc.',
      timestamp_rfc3161: new Date().toISOString(),
      sha256_digest: 'e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855',
      cosign_bundle_present: true,
      status: 'verified',
      message: 'Signature officielle et attestation Sigstore Cosign vérifiées.',
    };
  }
  return await invoke('verify_binary_authenticity');
}

// ==========================================
// Test Réseau & Benchmark Multi-Flux API
// ==========================================

export async function apiRunNetworkPing(): Promise<
  import('../types/download').NetworkPingReport
> {
  if (!isTauriEnvironment()) {
    await new Promise((r) => setTimeout(r, 600));
    return {
      avg_latency_ms: 14.8,
      min_latency_ms: 8.2,
      max_latency_ms: 22.4,
      jitter_ms: 2.1,
      packet_loss_pct: 0,
      targets: [
        { name: 'Cloudflare Edge CDN', host: '1.1.1.1', latency_ms: 8.2, status: 'ok' },
        { name: 'Google Public DNS', host: '8.8.8.8', latency_ms: 12.5, status: 'ok' },
        { name: 'Quad9 Anycast', host: '9.9.9.9', latency_ms: 16.1, status: 'ok' },
        { name: 'Fastly CDN Edge', host: 'fastly.com', latency_ms: 22.4, status: 'ok' },
      ],
    };
  }
  return await invoke('run_network_ping');
}

export async function onBenchmarkProgress(
  callback: (event: import('../types/download').BenchmarkProgressEvent) => void
): Promise<UnlistenFn> {
  if (!isTauriEnvironment()) {
    return () => {};
  }
  return await listen<import('../types/download').BenchmarkProgressEvent>('benchmark-progress', (event) => {
    callback(event.payload);
  });
}

export async function apiRunMultiStreamBenchmark(
  options: import('../types/download').BenchmarkRunOptions = {}
): Promise<import('../types/download').BenchmarkReport> {
  if (!isTauriEnvironment()) {
    await new Promise((r) => setTimeout(r, 1200));
    return {
      id: 'bench-mock-' + Date.now(),
      timestamp: new Date().toISOString(),
      mode: options.mode || 'standard',
      ping: {
        avg_latency_ms: 12.4,
        min_latency_ms: 7.9,
        max_latency_ms: 18.2,
        jitter_ms: 1.8,
        packet_loss_pct: 0,
        targets: [
          { name: 'Cloudflare Edge CDN', host: '1.1.1.1', latency_ms: 7.9, status: 'ok' },
          { name: 'Google Anycast DNS', host: '8.8.8.8', latency_ms: 11.2, status: 'ok' },
          { name: 'Quad9 Anycast DNS', host: '9.9.9.9', latency_ms: 14.3, status: 'ok' },
          { name: 'Fastly Edge CDN', host: 'fastly.com', latency_ms: 18.2, status: 'ok' },
        ],
      },
      stream_levels: [
        { streams: 1, duration_ms: 850, transferred_bytes: 8388608, speed_mbps: 78.95, speed_mb_s: 9.87, speedup_pct: 0, efficiency_pct: 100 },
        { streams: 4, duration_ms: 290, transferred_bytes: 8388608, speed_mbps: 231.41, speed_mb_s: 28.93, speedup_pct: 193.1, efficiency_pct: 73.3 },
        { streams: 8, duration_ms: 145, transferred_bytes: 8388608, speed_mbps: 462.81, speed_mb_s: 57.85, speedup_pct: 486.1, efficiency_pct: 73.2 },
        { streams: 16, duration_ms: 82, transferred_bytes: 8388608, speed_mbps: 818.4, speed_mb_s: 102.3, speedup_pct: 936.5, efficiency_pct: 64.7 },
        { streams: 32, duration_ms: 76, transferred_bytes: 8388608, speed_mbps: 882.95, speed_mb_s: 110.37, speedup_pct: 1018.2, efficiency_pct: 35.0 },
      ],
      concurrency_levels: [
        { concurrent_downloads: 1, total_speed_mbps: 240.5, total_speed_mb_s: 30.06, avg_speed_per_download_mb_s: 30.06, saturation_reached: false },
        { concurrent_downloads: 2, total_speed_mbps: 472.0, total_speed_mb_s: 59.0, avg_speed_per_download_mb_s: 29.5, saturation_reached: false },
        { concurrent_downloads: 4, total_speed_mbps: 865.0, total_speed_mb_s: 108.12, avg_speed_per_download_mb_s: 27.03, saturation_reached: false },
        { concurrent_downloads: 8, total_speed_mbps: 890.0, total_speed_mb_s: 111.25, avg_speed_per_download_mb_s: 13.9, saturation_reached: true },
      ],
      peak_speed_mbps: 882.95,
      peak_speed_mb_s: 110.37,
      baseline_speed_mb_s: 9.87,
      speedup_multiplier: 11.2,
      optimal_streams: 16,
      optimal_concurrent_downloads: 4,
      connection_tier: 'Fibre Gigabit 1 Gbps+ (Très Haute Performance)',
      recommendations: [
        'Accélération Multi-Flux HDM : Le partitionnement en 16 flux simultanés multiplie votre débit par 11.2x par rapport à un navigateur classique (102.3 Mo/s vs 9.8 Mo/s).',
        'Concurrence Recommandée : Configurez le moteur sur 4 téléchargements simultanés pour saturer votre ligne sans congestion de buffer.',
        'Latence Excellente (< 15 ms) : Temps de réponse parfait pour les petits fichiers et les flux HLS/DASH instantanés.',
      ],
    };
  }
  return await invoke('run_multi_stream_benchmark', { options });
}

export async function apiExportBrowserExtension(
  targetDir?: string,
  openFolder = true
): Promise<import('../types/download').ExtensionExportResult> {
  if (!isTauriEnvironment()) {
    await new Promise((r) => setTimeout(r, 350));
    return {
      base_dir: 'C:\\Users\\User\\Downloads\\HyperDM-Extension-v0.2.0',
      chrome_dir: 'C:\\Users\\User\\Downloads\\HyperDM-Extension-v0.2.0\\chrome-edge',
      firefox_dir: 'C:\\Users\\User\\Downloads\\HyperDM-Extension-v0.2.0\\firefox',
      version: '0.2.0',
      files_written: 13,
    };
  }
  return await invoke('export_browser_extension', {
    targetDir: targetDir?.trim() || null,
    openFolder,
  });
}



