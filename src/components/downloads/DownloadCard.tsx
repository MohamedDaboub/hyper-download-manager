import React, { useState } from 'react';
import {
  Pause,
  Play,
  X,
  FolderOpen,
  ShieldCheck,
  ShieldAlert,
  ChevronDown,
  ChevronUp,
  FileCode,
  FileArchive,
  FileAudio,
  FileVideo,
  FileText,
  File,
  RotateCw,
  Trash2,
  Layers,
  Database,
  Info,
  RotateCcw,
  Zap,
  Link2,
  PackageOpen,
  CheckCircle2,
  AlertTriangle,
  Loader2,
  Shield,
} from 'lucide-react';
import { AntivirusScanResult, DownloadItem, ExtractionResult } from '../../types/download';
import { apiExtractArchive, apiScanFileAntivirus } from '../../lib/tauri';
import { VideoPreviewModal } from './VideoPreviewModal';
import { TorrentSwarmModal } from './TorrentSwarmModal';
import {
  formatBytes,
  formatDuration,
  formatPercentage,
  formatSpeed,
  formatSpeedPerMin,
  getDomainFromUrl,
  getStatusText,
} from '../../lib/formatters';
import { SegmentGrid } from './SegmentGrid';
import { useI18n } from '../../lib/i18n';

export interface DownloadCardProps {
  item: DownloadItem;
  onPause: (id: string) => void;
  onResume: (id: string) => void;
  onCancel: (id: string) => void;
  onRemove: (id: string, deleteFile: boolean) => void;
  onOpenFolder: (path: string) => void;
  onOpenSha256Modal: (item: DownloadItem) => void;
  onInspect?: (item: DownloadItem) => void;
  onRetrySingleStream?: (id: string) => void;
  onOpenUpdateUrlModal?: (item: DownloadItem) => void;
}

const DownloadCardComponent: React.FC<DownloadCardProps> = ({
  item,
  onPause,
  onResume,
  onCancel,
  onRemove,
  onOpenFolder,
  onOpenSha256Modal,
  onInspect,
  onRetrySingleStream,
  onOpenUpdateUrlModal,
}) => {
  const { t, language } = useI18n();
  const [showSegments, setShowSegments] = useState(false);
  const [showDeleteConfirm, setShowDeleteConfirm] = useState(false);
  const [deleteFromDisk, setDeleteFromDisk] = useState(true);
  const [showVideoPreview, setShowVideoPreview] = useState(false);
  const [showTorrentSwarm, setShowTorrentSwarm] = useState(false);
  const isVideoFile = /\.(mp4|m4v|mov|webm|mkv|ts|avi)$/i.test(item.file_name);
  const [extracting, setExtracting] = useState(false);
  const [extractResult, setExtractResult] = useState<ExtractionResult | null>(null);
  const [extractError, setExtractError] = useState<string | null>(null);
  const [scanningAv, setScanningAv] = useState(false);
  const [avResult, setAvResult] = useState<AntivirusScanResult | null>(null);
  const [avError, setAvError] = useState<string | null>(null);

  const handleExtractArchive = async () => {
    setExtracting(true);
    setExtractError(null);
    try {
      const res = await apiExtractArchive(item.id);
      setExtractResult(res);
    } catch (err: any) {
      setExtractError(typeof err === 'string' ? err : err.message || "Erreur d'extraction de l'archive");
    } finally {
      setExtracting(false);
    }
  };

  const handleScanAntivirus = async () => {
    setScanningAv(true);
    setAvError(null);
    try {
      const res = await apiScanFileAntivirus(item.id);
      setAvResult(res);
    } catch (err: any) {
      setAvError(typeof err === 'string' ? err : err.message || "Erreur d'analyse antivirus");
    } finally {
      setScanningAv(false);
    }
  };

  const isDownloading = item.status === 'downloading';
  const isPaused = item.status === 'paused' || item.status === 'idle';
  const isCompleted = item.status === 'completed';
  const isFailed = typeof item.status === 'object' && 'failed' in item.status;
  const isCancelled = item.status === 'cancelled';

  const total = item.total_size;
  const downloaded = item.downloaded_bytes;
  const percent = total && total > 0 ? Math.min(100, (downloaded / total) * 100) : 0;

  // File icon selection based on extension
  const getFileIcon = (fileName: string) => {
    const ext = fileName.split('.').pop()?.toLowerCase();
    switch (ext) {
      case 'zip':
      case 'rar':
      case '7z':
      case 'tar':
      case 'gz':
      case 'iso':
        return <FileArchive className="w-5 h-5 text-amber-400" />;
      case 'mp4':
      case 'mkv':
      case 'avi':
      case 'webm':
        return <FileVideo className="w-5 h-5 text-rose-400" />;
      case 'mp3':
      case 'flac':
      case 'wav':
        return <FileAudio className="w-5 h-5 text-purple-400" />;
      case 'js':
      case 'ts':
      case 'rs':
      case 'py':
      case 'html':
      case 'json':
        return <FileCode className="w-5 h-5 text-cyan-400" />;
      case 'pdf':
      case 'doc':
      case 'docx':
      case 'txt':
        return <FileText className="w-5 h-5 text-blue-400" />;
      default:
        return <File className="w-5 h-5 text-slate-400" />;
    }
  };

  return (
    <div className="glass-card rounded-xl p-4 transition-all duration-200 border border-slate-800/80 hover:border-slate-700/80 mb-3 select-none">
      {/* Header Row: File name, domain badge, status & quick actions */}
      <div className="flex items-start justify-between gap-3 mb-2.5">
        <div className="flex items-center gap-3 min-w-0">
          <div className="p-2 rounded-lg bg-slate-900/90 border border-slate-800 flex-shrink-0">
            {getFileIcon(item.file_name)}
          </div>
          <div className="min-w-0">
            <h3 className="text-sm font-semibold text-slate-100 truncate font-mono" title={item.file_name}>
              {item.file_name}
            </h3>
            <div className="flex items-center gap-2 text-xs text-slate-400 mt-0.5">
              <span className="truncate max-w-[240px] text-slate-500 font-mono text-[11px]" title={item.url}>
                {item.is_p2p ? 'Essaim BitTorrent (P2P)' : getDomainFromUrl(item.url)}
              </span>
              <span>•</span>
              {item.is_p2p || item.url.startsWith('magnet:') || item.url.endsWith('.torrent') ? (
                <button
                  type="button"
                  onClick={() => setShowTorrentSwarm(true)}
                  className="text-[11px] font-mono text-cyan-400 flex items-center gap-1.5 px-2 py-0.5 rounded-lg bg-cyan-950/60 hover:bg-cyan-900/60 border border-cyan-500/30 transition-colors cursor-pointer"
                  title={t('downloadCard.viewSwarmTitle')}
                >
                  <span className="text-cyan-300 font-semibold">🧲 P2P</span>
                  <span className="text-slate-500">·</span>
                  <span>{item.peers_count || 12} {t('torrentSwarmModal.peers').toLowerCase()}</span>
                  <span className="text-slate-500">·</span>
                  <span className="text-emerald-400">{item.seeds_count || 5} {t('torrentSwarmModal.seeds').toLowerCase()}</span>
                  {Boolean(item.upload_speed && item.upload_speed > 0) && (
                    <>
                      <span className="text-slate-500">·</span>
                      <span className="text-purple-300 font-medium">▲ {formatSpeed(item.upload_speed || 0)}</span>
                    </>
                  )}
                  {item.sequential_mode && (
                    <>
                      <span className="text-slate-500">·</span>
                      <span className="text-teal-300 font-semibold">{t('downloadCard.sequentialModeBadge')}</span>
                    </>
                  )}
                </button>
              ) : (
                <span className="text-[11px] font-mono text-cyan-400">
                  ● {item.streams} flux actif{item.streams > 1 ? 's' : ''}
                </span>
              )}
              {item.resolved_by && (
                <>
                  <span>•</span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-purple-500/15 text-purple-300 border border-purple-500/30 flex items-center gap-1">
                    <span>⚡ Résolu par :</span>
                    <span className="font-semibold uppercase">{item.resolved_by}</span>
                  </span>
                </>
              )}
              {item.group_name && (
                <>
                  <span>•</span>
                  <span className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-rose-500/15 text-rose-300 border border-rose-500/30 font-semibold flex items-center gap-1">
                    <span>📁</span>
                    <span>{item.group_name}</span>
                  </span>
                </>
              )}
            </div>
          </div>
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1.5 flex-shrink-0">
          {/* Pause / Resume */}
          {isDownloading && (
            <button
              onClick={() => onPause(item.id)}
              title="Mettre en pause"
              className="p-1.5 rounded-lg bg-slate-800/60 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
            >
              <Pause className="w-4 h-4" />
            </button>
          )}

          {(isPaused || isFailed || isCancelled) && (
            <button
              onClick={() => onResume(item.id)}
              title="Reprendre le téléchargement"
              className="p-1.5 rounded-lg bg-cyan-950/40 hover:bg-cyan-900/60 border border-cyan-500/30 text-cyan-300 hover:text-cyan-100 transition-colors"
            >
              <Play className="w-4 h-4" />
            </button>
          )}

          {/* Details / Inspection */}
          {onInspect && (
            <button
              onClick={() => onInspect(item)}
              title="Inspecter en détail (flux, métadonnées, hachage)"
              className="p-1.5 rounded-lg bg-slate-800/60 hover:bg-cyan-950/60 text-slate-400 hover:text-cyan-300 transition-colors"
            >
              <Info className="w-4 h-4" />
            </button>
          )}

          {/* Video Preview (v1.13) */}
          {isVideoFile && (downloaded > 512 * 1024 || isCompleted) && (
            <button
              onClick={() => setShowVideoPreview(true)}
              title="Aperçu vidéo en cours de téléchargement (Moov/Faststart)"
              className="p-1.5 rounded-lg bg-cyan-950/70 hover:bg-cyan-900 border border-cyan-500/40 text-cyan-300 hover:text-cyan-200 shadow-sm transition-all flex items-center gap-1"
            >
              <FileVideo className="w-4 h-4 text-cyan-400" />
              <span className="text-[11px] font-mono font-bold pr-0.5 hidden sm:inline">Aperçu</span>
            </button>
          )}

          {/* Open containing folder */}
          <button
            onClick={() => onOpenFolder(item.dest_path)}
            title="Ouvrir le dossier de destination"
            className="p-1.5 rounded-lg bg-slate-800/60 hover:bg-slate-700 text-slate-300 hover:text-white transition-colors"
          >
            <FolderOpen className="w-4 h-4" />
          </button>

          {/* SHA-256 verify modal */}
          <button
            onClick={() => onOpenSha256Modal(item)}
            title="Vérifier l'empreinte SHA-256"
            className="p-1.5 rounded-lg bg-slate-800/60 hover:bg-slate-700 text-purple-400 hover:text-purple-300 transition-colors"
          >
            <ShieldCheck className="w-4 h-4" />
          </button>

          {/* Cancel */}
          {isDownloading && (
            <button
              onClick={() => onCancel(item.id)}
              title="Annuler le téléchargement"
              className="p-1.5 rounded-lg bg-slate-800/60 hover:bg-rose-950/60 text-slate-400 hover:text-rose-400 transition-colors"
            >
              <X className="w-4 h-4" />
            </button>
          )}

          {/* Delete button */}
          <button
            onClick={() => setShowDeleteConfirm(true)}
            title="Supprimer de la liste"
            className="p-1.5 rounded-lg bg-slate-800/60 hover:bg-rose-950/60 text-slate-400 hover:text-rose-400 transition-colors"
          >
            <Trash2 className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Progress Bar with Glow */}
      <div className="relative w-full bg-slate-900/90 rounded-full h-2 my-2.5 overflow-hidden border border-slate-800/60">
        <div
          className={`h-full transition-all duration-300 ${
            isCompleted
              ? 'bg-emerald-400'
              : isFailed
              ? 'bg-rose-500'
              : isPaused
              ? 'bg-amber-400/80'
              : 'bg-gradient-to-r from-purple-600 via-blue-500 to-cyan-400 shadow-glow-cyan'
          }`}
          style={{ width: `${isCompleted ? 100 : percent}%` }}
        />
      </div>

      {/* Data Row: Downloaded / Total · Percentage | Speed · ETA */}
      <div className="flex items-center justify-between text-xs font-mono text-slate-300 mb-2">
        <div className="flex items-center gap-1.5">
          <span className="font-semibold">
            {formatBytes(downloaded)} / {formatBytes(total)}
          </span>
          <span className="text-slate-500">·</span>
          <span className="text-cyan-400 font-bold">{formatPercentage(downloaded, total)}</span>
        </div>

        <div className="flex items-center gap-2 text-right">
          {isDownloading ? (
            <div className="flex items-center gap-2">
              <div
                className="flex items-center gap-1.5"
                title={`Débit instantané : ${formatSpeed(item.speed)} • Débit par minute : ${formatSpeedPerMin(item.speed)}`}
              >
                <span className="text-cyan-300 font-semibold">{formatSpeed(item.speed)}</span>
                <span className="text-purple-300/80 text-[11px] font-mono">
                  ({formatSpeedPerMin(item.speed)})
                </span>
              </div>
              <span className="text-slate-500">·</span>
              <span className="text-slate-400">{formatDuration(item.eta_seconds)}</span>
            </div>
          ) : (
            <span
              className={`px-2 py-0.5 rounded text-[11px] font-semibold ${
                isCompleted
                  ? 'bg-emerald-950/60 text-emerald-400 border border-emerald-500/30'
                  : isPaused
                  ? 'bg-amber-950/60 text-amber-400 border border-amber-500/30'
                  : isFailed
                  ? 'bg-rose-950/60 text-rose-400 border border-rose-500/30'
                  : 'bg-slate-800 text-slate-400'
              }`}
            >
              {getStatusText(item.status, language)}
            </span>
          )}
        </div>
      </div>

      {/* Error reason and recovery actions if failed */}
      {isFailed && item.error_message && (
        <div className="mt-2.5 p-3 rounded-xl bg-rose-950/40 border border-rose-500/40 text-xs space-y-2">
          <div className="flex items-start gap-2.5 text-rose-300">
            <ShieldAlert className="w-4 h-4 flex-shrink-0 mt-0.5 text-rose-400" />
            <div className="flex-1 min-w-0">
              <div className="font-semibold text-rose-200">
                {item.error_message.includes('403')
                  ? 'Accès refusé par le serveur (HTTP 403 Forbidden)'
                  : 'Échec du téléchargement'}
              </div>
              <p className="text-[11px] text-rose-300/90 mt-0.5 leading-relaxed">
                {item.error_message}
              </p>
            </div>
          </div>

          {/* Quick Recovery Actions for 403 or Failed */}
          <div className="flex items-center gap-2 pt-1 border-t border-rose-900/40 flex-wrap">
            {onRetrySingleStream && (
              <button
                onClick={() => onRetrySingleStream(item.id)}
                title="Tente de télécharger en 1 flux unique (contourne les blocages de connexions simultanées)"
                className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-rose-900/40 hover:bg-rose-800/60 text-white font-medium text-[11px] border border-rose-500/40 transition-colors"
              >
                <Zap className="w-3 h-3 text-amber-300" />
                <span>Réessayer en 1 flux</span>
              </button>
            )}

            {onOpenUpdateUrlModal && (
              <button
                onClick={() => onOpenUpdateUrlModal(item)}
                title="Si le lien direct a expiré, collez une nouvelle URL sans perdre vos octets déjà téléchargés"
                className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-cyan-300 font-medium text-[11px] border border-cyan-500/40 transition-colors"
              >
                <Link2 className="w-3 h-3" />
                <span>Actualiser l'URL du lien</span>
              </button>
            )}

            <button
              onClick={() => onResume(item.id)}
              className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-slate-900/80 hover:bg-slate-800 text-slate-300 font-medium text-[11px] border border-slate-700 transition-colors"
            >
              <RotateCcw className="w-3 h-3" />
              <span>Réessayer</span>
            </button>
          </div>
        </div>
      )}

      {/* v1.12 Post-Download Security & Archive Extraction Banner */}
      {isCompleted && (
        <div className="mt-2.5 p-2.5 rounded-xl bg-slate-900/60 border border-slate-800/80 space-y-2 text-xs">
          <div className="flex flex-wrap items-center justify-between gap-2">
            {/* Antivirus Status / Action */}
            <div className="flex items-center gap-2">
              {avResult ? (
                avResult.is_clean ? (
                  <span className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-950/60 text-emerald-300 border border-emerald-500/30 text-[11px] font-semibold">
                    <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                    <span>Sain (Windows Defender • {avResult.duration_ms} ms)</span>
                  </span>
                ) : (
                  <span className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-rose-950/60 text-rose-300 border border-rose-500/40 text-[11px] font-bold">
                    <AlertTriangle className="w-3.5 h-3.5 text-rose-400" />
                    <span>{avResult.threat_name || 'Menace détectée'}</span>
                  </span>
                )
              ) : item.antivirus_status === 'Scanning' || scanningAv ? (
                <span className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-cyan-950/60 text-cyan-300 border border-cyan-500/30 text-[11px]">
                  <Loader2 className="w-3.5 h-3.5 animate-spin text-cyan-400" />
                  <span>Analyse Windows Defender en cours...</span>
                </span>
              ) : typeof item.antivirus_status === 'object' && item.antivirus_status && 'Clean' in item.antivirus_status ? (
                <span className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-emerald-950/60 text-emerald-300 border border-emerald-500/30 text-[11px] font-semibold">
                  <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Sain (Windows Defender)</span>
                </span>
              ) : (
                <button
                  type="button"
                  onClick={handleScanAntivirus}
                  disabled={scanningAv}
                  title="Scanner immédiatement le fichier téléchargé avec Windows Defender local"
                  className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-[11px] font-medium transition-colors cursor-pointer"
                >
                  <Shield className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Scanner Windows Defender</span>
                </button>
              )}
            </div>

            {/* Archive Extraction Action */}
            {(item.is_archive || extractResult || item.archive_format || item.file_name.match(/\.(zip|rar|7z|tar\.gz|tgz|tar|iso)$/i)) && (
              <div className="flex items-center gap-2">
                {extractResult?.success || item.archive_extracted ? (
                  <div className="flex items-center gap-2">
                    <span className="flex items-center gap-1.5 px-2 py-0.5 rounded bg-cyan-950/60 text-cyan-300 border border-cyan-500/30 text-[11px] font-semibold">
                      <CheckCircle2 className="w-3.5 h-3.5 text-cyan-400" />
                      <span>Archive extraite ({extractResult?.extracted_files_count || 'OK'} fichiers)</span>
                    </span>
                    {extractResult?.destination_dir && (
                      <button
                        type="button"
                        onClick={() => onOpenFolder(extractResult.destination_dir)}
                        className="flex items-center gap-1 px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-cyan-300 border border-slate-700 transition-colors cursor-pointer"
                      >
                        <FolderOpen className="w-3 h-3" />
                        <span>Voir dossier</span>
                      </button>
                    )}
                  </div>
                ) : (
                  <button
                    type="button"
                    onClick={handleExtractArchive}
                    disabled={extracting}
                    className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-950/60 hover:bg-purple-900/60 text-purple-200 border border-purple-500/40 text-[11px] font-semibold transition-colors disabled:opacity-50 cursor-pointer"
                  >
                    {extracting ? (
                      <>
                        <Loader2 className="w-3.5 h-3.5 animate-spin text-purple-400" />
                        <span>Décompression sécurisée...</span>
                      </>
                    ) : (
                      <>
                        <PackageOpen className="w-3.5 h-3.5 text-purple-400" />
                        <span>Extraire l'archive ({item.archive_format || 'Auto'})</span>
                      </>
                    )}
                  </button>
                )}
              </div>
            )}
          </div>

          {extractError && (
            <div className="p-2 rounded-lg bg-rose-950/60 border border-rose-500/30 text-rose-300 text-[11px] flex items-center gap-2">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-400" />
              <span>{extractError}</span>
            </div>
          )}

          {avError && (
            <div className="p-2 rounded-lg bg-rose-950/60 border border-rose-500/30 text-rose-300 text-[11px] flex items-center gap-2">
              <AlertTriangle className="w-3.5 h-3.5 shrink-0 text-rose-400" />
              <span>{avError}</span>
            </div>
          )}
        </div>
      )}

      {/* Reassurance Info Footer */}
      <div className="mt-2.5 pt-2 border-t border-slate-800/60 flex items-center justify-between text-[11px] text-slate-400">
        <div className="flex items-center gap-3">
          {/* Resumption state */}
          <span className="flex items-center gap-1">
            <span
              className={`w-1.5 h-1.5 rounded-full ${
                item.resumable ? 'bg-emerald-400' : 'bg-amber-400'
              }`}
            />
            <span>
              {item.resumable ? 'Reprise supportée (Range HTTP 206)' : 'Flux unique'}
            </span>
          </span>

          {/* SQLite Checkpoint state */}
          <span className="flex items-center gap-1 text-slate-500">
            <Database className="w-3 h-3 text-cyan-400/80" />
            <span>Checkpoints SQLite actifs</span>
          </span>

          {/* SHA-256 status */}
          {item.sha256_status === 'matched' && (
            <span className="flex items-center gap-1 text-emerald-400 font-semibold">
              <ShieldCheck className="w-3.5 h-3.5" />
              <span>SHA-256 confirmé</span>
            </span>
          )}

          {typeof item.sha256_status === 'object' && 'mismatched' in item.sha256_status && (
            <span className="flex items-center gap-1 text-rose-400 font-semibold">
              <ShieldAlert className="w-3.5 h-3.5" />
              <span>Échec vérification SHA-256</span>
            </span>
          )}

          {item.sha256_status === 'verifying' && (
            <span className="flex items-center gap-1 text-cyan-400 animate-pulse">
              <RotateCw className="w-3.5 h-3.5 animate-spin" />
              <span>Calcul SHA-256 en continu...</span>
            </span>
          )}
        </div>

        {/* Toggle Segments Grid View */}
        {item.segments && item.segments.length > 0 && (
          <button
            onClick={() => setShowSegments(!showSegments)}
            className="flex items-center gap-1 px-2 py-0.5 rounded text-slate-400 hover:text-slate-200 hover:bg-slate-800/60 transition-colors"
          >
            <Layers className="w-3.5 h-3.5 text-cyan-400" />
            <span>{showSegments ? 'Masquer flux' : 'Détail flux'}</span>
            {showSegments ? (
              <ChevronUp className="w-3.5 h-3.5" />
            ) : (
              <ChevronDown className="w-3.5 h-3.5" />
            )}
          </button>
        )}
      </div>

      {/* Segments Visualizer Grid */}
      {showSegments && (
        <SegmentGrid segments={item.segments} isDownloading={isDownloading} />
      )}

      {/* Delete Confirmation Modal inline */}
      {showDeleteConfirm && (
        <div className="mt-3 p-3.5 rounded-xl bg-slate-900/95 border border-rose-500/50 shadow-lg text-xs space-y-3 animate-in fade-in duration-200">
          <div className="flex items-center gap-2 text-rose-400 font-semibold">
            <Trash2 className="w-4 h-4 text-rose-400" />
            <span>Supprimer le téléchargement</span>
          </div>

          <div className="text-slate-300 text-xs">
            Êtes-vous sûr de vouloir supprimer <span className="font-mono font-semibold text-slate-100">{item.file_name}</span> ?
          </div>

          <label className="flex items-start gap-2.5 p-2 rounded-lg bg-slate-950/70 border border-slate-800 hover:border-slate-700 cursor-pointer transition-colors">
            <input
              type="checkbox"
              checked={deleteFromDisk}
              onChange={(e) => setDeleteFromDisk(e.target.checked)}
              className="mt-0.5 rounded border-slate-700 text-rose-600 focus:ring-rose-500 bg-slate-900 cursor-pointer"
            />
            <div className="flex-1 text-[11px] leading-tight">
              <span className="font-medium text-slate-200">
                Supprimer définitivement le fichier physique sur le disque
              </span>
              <span className="text-rose-400 font-mono ml-1.5 font-semibold">
                ({formatBytes(item.downloaded_bytes || item.total_size || 0)})
              </span>
              <div className="text-[10px] text-slate-400 font-mono truncate mt-0.5" title={item.dest_path}>
                {item.dest_path}
              </div>
            </div>
          </label>

          <div className="flex items-center justify-end gap-2 pt-1 border-t border-slate-800/80">
            <button
              type="button"
              onClick={() => setShowDeleteConfirm(false)}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium transition-colors"
            >
              Annuler
            </button>
            <button
              type="button"
              onClick={() => {
                onRemove(item.id, deleteFromDisk);
                setShowDeleteConfirm(false);
              }}
              className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-rose-600 hover:bg-rose-500 text-white font-medium shadow-sm transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{deleteFromDisk ? 'Supprimer définitivement' : 'Retirer de la liste'}</span>
            </button>
          </div>
        </div>
      )}

      {/* Video Preview Modal (v1.13) */}
      {showVideoPreview && (
        <VideoPreviewModal item={item} onClose={() => setShowVideoPreview(false)} />
      )}

      {/* BitTorrent Swarm Modal (v1.22) */}
      {showTorrentSwarm && (
        <TorrentSwarmModal item={item} isOpen={showTorrentSwarm} onClose={() => setShowTorrentSwarm(false)} />
      )}
    </div>
  );
};

export const DownloadCard = React.memo(DownloadCardComponent);
