import React from 'react';
import {
  X,
  FileDown,
  Layers,
  Folder,
  ShieldCheck,
  Link,
  HardDrive,
  Play,
  Pause,
  Share2,
  Globe,
} from 'lucide-react';
import { DownloadItem } from '../../types/download';
import { formatBytes, formatSpeed, formatSpeedPerMin, formatDuration } from '../../lib/formatters';
import { useI18n } from '../../lib/i18n';

interface DownloadDetailModalProps {
  item: DownloadItem | null;
  isOpen: boolean;
  onClose: () => void;
  onPause: (id: string) => void;
  onResume: (id: string) => void;
  onOpenFolder: (path: string) => void;
  onVerifySha256: (item: DownloadItem) => void;
}

export const DownloadDetailModal: React.FC<DownloadDetailModalProps> = ({
  item,
  isOpen,
  onClose,
  onPause,
  onResume,
  onOpenFolder,
  onVerifySha256,
}) => {
  const { t } = useI18n();
  if (!isOpen || !item) return null;

  const isDownloading = item.status === 'downloading';
  const isCompleted = item.status === 'completed';
  const isPaused = item.status === 'paused';

  const percent =
    item.total_size && item.total_size > 0
      ? Math.min(100, Math.floor((item.downloaded_bytes / item.total_size) * 100))
      : 0;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm select-none">
      <div className="glass-card w-full max-w-3xl rounded-2xl border border-slate-700/80 shadow-2xl p-6 relative animate-in fade-in zoom-in-95 duration-200 flex flex-col max-h-[90vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800/60 transition-colors"
          title={t('common.close')}
        >
          <X className="w-5 h-5" />
        </button>

        {/* Header */}
        <div className="flex items-start gap-4 mb-5 flex-shrink-0">
          <div className="p-3 rounded-xl gradient-accent shadow-glow-accent flex-shrink-0">
            <FileDown className="w-6 h-6 text-white" />
          </div>
          <div className="flex-1 min-w-0 pr-8">
            <h2 className="text-base font-bold text-white truncate" title={item.file_name}>
              {item.file_name}
            </h2>
            <div className="flex items-center gap-2 mt-1 text-xs text-slate-400">
              <span className="font-mono">{formatBytes(item.downloaded_bytes)}</span>
              <span>/</span>
              <span className="font-mono">
                {item.total_size ? formatBytes(item.total_size) : t('common.unknown')}
              </span>
              <span>•</span>
              <span className="text-cyan-400 font-semibold">{percent}%</span>
              <span>•</span>
              <span className="px-2 py-0.5 rounded-full bg-slate-800 text-[10px] font-mono uppercase text-slate-300">
                {typeof item.status === 'string' ? item.status : 'error'}
              </span>
            </div>
          </div>
        </div>

        {/* Overall Progress Bar */}
        <div className="mb-6 space-y-1.5 flex-shrink-0">
          <div className="w-full h-3 rounded-full bg-slate-900 border border-slate-800/80 overflow-hidden relative">
            <div
              className={`h-full transition-all duration-300 ${
                isCompleted
                  ? 'bg-emerald-500 shadow-glow-emerald/50'
                  : 'bg-gradient-to-r from-purple-500 via-cyan-400 to-emerald-400 shadow-glow-cyan/50'
              }`}
              style={{ width: `${percent}%` }}
            />
          </div>
          <div className="flex items-center justify-between text-[11px] text-slate-400 font-mono">
            <span>
              {t('common.speed')} : <span className="text-cyan-300 font-bold">{formatSpeed(item.speed)}</span>{' '}
              <span className="text-purple-300 font-semibold">({formatSpeedPerMin(item.speed)})</span>
            </span>
            <span>
              {t('downloadDetail.speedAvg')} <span className="text-slate-200">{formatSpeed(item.avg_speed)}</span>{' '}
              <span className="text-slate-500">({formatSpeedPerMin(item.avg_speed)})</span>
            </span>
            <span>{t('common.eta')} : {formatDuration(item.eta_seconds)}</span>
          </div>
        </div>

        {/* Segments Breakdown */}
        <div className="mb-6 flex-shrink-0">
          <h3 className="text-xs font-bold text-cyan-400 uppercase tracking-wider mb-3 flex items-center justify-between">
            <span className="flex items-center gap-1.5">
              <Layers className="w-4 h-4" />
              <span>
                {t('downloadDetail.segmentsBreakdown')} ({item.segments.length})
              </span>
            </span>
            <span className="text-slate-400 font-normal font-mono lowercase">
              {item.resumable ? 'HTTP 206' : t('downloadCard.singleStream')}
            </span>
          </h3>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-2.5 max-h-48 overflow-y-auto pr-1">
            {item.segments.map((seg) => {
              const segTotal = seg.end - seg.start + 1;
              const segPercent =
                segTotal > 0 ? Math.min(100, Math.floor((seg.downloaded_bytes / segTotal) * 100)) : 0;

              return (
                <div
                  key={seg.index}
                  className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800 text-xs space-y-1.5"
                >
                  <div className="flex items-center justify-between text-[11px]">
                    <span className="font-semibold text-slate-200">
                      {t('downloadCard.streamIndex', { index: seg.index + 1 })}
                    </span>
                    <span className="font-mono text-cyan-400">{segPercent}%</span>
                  </div>

                  <div className="w-full h-1.5 rounded-full bg-slate-950 overflow-hidden">
                    <div
                      className={`h-full ${
                        seg.completed ? 'bg-emerald-400' : 'bg-cyan-400'
                      }`}
                      style={{ width: `${segPercent}%` }}
                    />
                  </div>

                  <div className="flex items-center justify-between text-[10px] text-slate-500 font-mono">
                    <span>
                      {formatBytes(seg.downloaded_bytes)} / {formatBytes(segTotal)}
                    </span>
                    <span>
                      {seg.completed ? `✓ ${t('downloadCard.statusCompleted')}` : formatSpeed(seg.speed)}
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>

        {/* HTTP Metadata & Network Info */}
        <div className="grid grid-cols-1 md:grid-cols-2 gap-3 mb-6 text-xs flex-shrink-0">
          <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2">
            <div className="font-semibold text-slate-300 flex items-center gap-1.5">
              <Link className="w-3.5 h-3.5 text-cyan-400" />
              <span>{t('downloadDetail.url')}</span>
            </div>
            <div className="p-2 rounded bg-slate-950 font-mono text-[10px] text-cyan-200 break-all select-all">
              {item.url}
            </div>
          </div>

          <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 space-y-2">
            <div className="font-semibold text-slate-300 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <HardDrive className="w-3.5 h-3.5 text-purple-400" />
                <span>{t('downloadDetail.destination')}</span>
              </span>
              <button
                onClick={() => onOpenFolder(item.dest_path)}
                className="text-cyan-400 hover:text-cyan-300 text-[10px] flex items-center gap-1 transition-colors"
              >
                <Folder className="w-3 h-3" />
                <span>{t('downloadCard.openFolder')}</span>
              </button>
            </div>
            <div className="p-2 rounded bg-slate-950 font-mono text-[10px] text-slate-300 break-all select-all">
              {item.dest_path}
            </div>
          </div>
        </div>

        {/* Multi-Mirrors (Metalink RFC 5854) Card */}
        {item.mirrors && item.mirrors.length > 0 && (
          <div className="p-3.5 rounded-xl bg-purple-950/20 border border-purple-500/40 mb-4 flex-shrink-0 text-xs space-y-2">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-purple-200 flex items-center gap-2">
                <Globe className="w-4 h-4 text-purple-400" />
                <span>{t('addModal.mirrorsMetalink')}</span>
              </span>
              <span className="px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 font-mono text-[10px] border border-purple-500/30">
                {item.mirrors.length + 1}
              </span>
            </div>
            <div className="space-y-1.5 max-h-28 overflow-y-auto custom-scrollbar pr-1">
              {item.mirrors.map((mirror, idx) => (
                <div
                  key={idx}
                  className="flex items-center justify-between p-1.5 rounded bg-slate-900/60 border border-slate-800 text-[11px] font-mono text-slate-300"
                >
                  <span className="truncate max-w-[500px]">{mirror}</span>
                  <span className="text-[10px] text-emerald-400 font-semibold shrink-0 ml-2">{t('common.active')}</span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* P2P BitTorrent Swarm Card */}
        {item.is_p2p && (
          <div className="p-3.5 rounded-xl bg-cyan-950/30 border border-cyan-500/40 mb-4 flex-shrink-0 text-xs space-y-2.5">
            <div className="flex items-center justify-between">
              <span className="font-semibold text-cyan-200 flex items-center gap-2">
                <Share2 className="w-4 h-4 text-cyan-400" />
                <span>BitTorrent Swarm & P2P</span>
              </span>
            </div>

            <div className="grid grid-cols-2 md:grid-cols-4 gap-2 text-[11px] font-mono">
              <div className="p-2 rounded bg-slate-900/80 border border-slate-800">
                <span className="text-slate-500 block text-[10px]">Peers :</span>
                <span className="text-cyan-300 font-bold">{item.peers_count || 0}</span>
              </div>
              <div className="p-2 rounded bg-slate-900/80 border border-slate-800">
                <span className="text-slate-500 block text-[10px]">Seeds :</span>
                <span className="text-emerald-400 font-bold">{item.seeds_count || 0}</span>
              </div>
              <div className="p-2 rounded bg-slate-900/80 border border-slate-800">
                <span className="text-slate-500 block text-[10px]">Upload :</span>
                <span className="text-purple-300 font-bold">{formatSpeed(item.upload_speed || 0)}</span>
              </div>
              <div className="p-2 rounded bg-slate-900/80 border border-slate-800">
                <span className="text-slate-500 block text-[10px]">Ratio :</span>
                <span className="text-slate-200 font-bold">{(item.ratio || 0).toFixed(2)}</span>
              </div>
            </div>
          </div>
        )}

        {/* Cryptographic SHA-256 Card */}
        <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 mb-6 flex-shrink-0 text-xs space-y-2">
          <div className="flex items-center justify-between">
            <span className="font-semibold text-slate-200 flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-emerald-400" />
              <span>{t('sha256Modal.title')}</span>
            </span>
            <button
              onClick={() => onVerifySha256(item)}
              className="text-xs text-cyan-400 hover:text-cyan-300 font-semibold transition-colors"
            >
              {t('sha256Modal.verifyBtn')}
            </button>
          </div>
          <div className="grid grid-cols-1 md:grid-cols-2 gap-2 text-[11px] font-mono">
            <div>
              <span className="text-slate-500 block text-[10px]">{t('sha256Modal.expectedHashLabel')}</span>
              <span className="text-slate-300 break-all select-all">
                {item.expected_sha256 || t('common.unknown')}
              </span>
            </div>
            <div>
              <span className="text-slate-500 block text-[10px]">{t('sha256Modal.calculatedHashLabel')}</span>
              <span className="text-emerald-300 break-all select-all">
                {item.computed_sha256 || t('sha256Modal.statusNone')}
              </span>
            </div>
          </div>
        </div>

        {/* Modal Actions Footer */}
        <div className="mt-auto pt-3 border-t border-slate-800 flex items-center justify-between flex-shrink-0">
          <div className="flex items-center gap-2">
            {isDownloading ? (
              <button
                onClick={() => onPause(item.id)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-amber-500/10 hover:bg-amber-500/20 text-amber-300 border border-amber-500/30 text-xs font-semibold transition-colors"
              >
                <Pause className="w-3.5 h-3.5" />
                <span>{t('downloadCard.pause')}</span>
              </button>
            ) : isPaused ? (
              <button
                onClick={() => onResume(item.id)}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-500/10 hover:bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 text-xs font-semibold transition-colors"
              >
                <Play className="w-3.5 h-3.5" />
                <span>{t('downloadCard.resume')}</span>
              </button>
            ) : null}

            <button
              onClick={() => onOpenFolder(item.dest_path)}
              className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold transition-colors"
            >
              <Folder className="w-3.5 h-3.5" />
              <span>{t('downloadCard.openFolder')}</span>
            </button>
          </div>

          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium transition-colors"
          >
            {t('common.close')}
          </button>
        </div>
      </div>
    </div>
  );
};
