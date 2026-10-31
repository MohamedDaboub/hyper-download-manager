import React, { useMemo, useState, useEffect } from 'react';
import { DownloadItem } from '../../types/download';
import { DownloadCard } from './DownloadCard';
import { CategoryFilter } from '../layout/Sidebar';
import { Download, Inbox, SearchX, Plus, Play, Trash2, ListPlus, Square, OctagonX } from 'lucide-react';
import { formatBytes } from '../../lib/formatters';
import { useI18n } from '../../lib/i18n';

interface DownloadListProps {
  downloads: DownloadItem[];
  currentFilter: CategoryFilter;
  searchQuery: string;
  onPause: (id: string) => void;
  onResume: (id: string) => void;
  onCancel: (id: string) => void;
  onRemove: (id: string, deleteFile: boolean) => void;
  onOpenFolder: (path: string) => void;
  onOpenSha256Modal: (item: DownloadItem) => void;
  onOpenAddModal: () => void;
  onInspect?: (item: DownloadItem) => void;
  onRetrySingleStream?: (id: string) => void;
  onOpenUpdateUrlModal?: (item: DownloadItem) => void;
  onPauseAll?: () => void;
  onCancelAll?: () => void;
  onResumeAll?: () => void;
  onClearCompleted?: () => void;
  onOpenBatchModal?: () => void;
}

const DownloadListComponent: React.FC<DownloadListProps> = ({
  downloads,
  currentFilter,
  searchQuery,
  onPause,
  onResume,
  onCancel,
  onRemove,
  onOpenFolder,
  onOpenSha256Modal,
  onOpenAddModal,
  onInspect,
  onRetrySingleStream,
  onOpenUpdateUrlModal,
  onPauseAll,
  onCancelAll,
  onResumeAll,
  onClearCompleted,
  onOpenBatchModal,
}) => {
  const { t } = useI18n();

  // Filter by category with useMemo
  const categoryFiltered = useMemo(() => {
    return downloads.filter((d) => {
      switch (currentFilter) {
        case 'downloading':
          return d.status === 'downloading' || d.status === 'queued' || d.status === 'verifying_sha256';
        case 'paused':
          return d.status === 'paused' || d.status === 'idle';
        case 'completed':
          return d.status === 'completed';
        case 'failed':
          return typeof d.status === 'object' && 'failed' in d.status;
        case 'all':
        default:
          return true;
      }
    });
  }, [downloads, currentFilter]);

  // Filter by search query with useMemo
  const query = searchQuery.trim().toLowerCase();
  const searchFiltered = useMemo(() => {
    if (!query) return categoryFiltered;
    return categoryFiltered.filter(
      (d) =>
        d.file_name.toLowerCase().includes(query) ||
        d.url.toLowerCase().includes(query)
    );
  }, [categoryFiltered, query]);

  const { downloadingCount, pausedCount, completedCount, totalDownloadedBytes } = useMemo(() => {
    let dl = 0;
    let pz = 0;
    let cp = 0;
    let bytes = 0;
    for (const d of downloads) {
      if (d.status === 'downloading') dl++;
      else if (d.status === 'paused' || d.status === 'idle') pz++;
      else if (d.status === 'completed') cp++;
      bytes += d.downloaded_bytes;
    }
    return {
      downloadingCount: dl,
      pausedCount: pz,
      completedCount: cp,
      totalDownloadedBytes: bytes,
    };
  }, [downloads]);

  // Virtualized window buffer for high-performance with 10,000+ items (v1.23)
  const [visibleCount, setVisibleCount] = useState(50);

  useEffect(() => {
    setVisibleCount(50);
  }, [currentFilter, searchQuery]);

  // Empty state: No downloads in app at all
  if (downloads.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center select-none">
        <div className="w-16 h-16 rounded-2xl gradient-accent flex items-center justify-center shadow-glow-accent mb-4">
          <Download className="w-8 h-8 text-white" />
        </div>
        <h3 className="text-base font-bold text-white mb-1">
          {t('downloadList.emptyTitle')}
        </h3>
        <p className="text-xs text-slate-400 max-w-sm mb-6">
          {t('downloadList.emptyDesc')}
        </p>
        <button
          onClick={onOpenAddModal}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-purple-600 to-cyan-500 hover:from-purple-500 hover:to-cyan-400 shadow-glow-accent transition-all active:scale-95"
        >
          <Plus className="w-4 h-4" />
          <span>{t('downloadList.addFirst')}</span>
        </button>
      </div>
    );
  }

  // Empty state: Filter returned 0
  if (searchFiltered.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center select-none">
        <div className="w-12 h-12 rounded-xl bg-slate-800/80 border border-slate-700/80 flex items-center justify-center text-slate-400 mb-3">
          {searchQuery ? <SearchX className="w-6 h-6" /> : <Inbox className="w-6 h-6" />}
        </div>
        <h3 className="text-sm font-semibold text-slate-200 mb-1">
          {searchQuery
            ? t('downloadList.noResults')
            : t('downloadList.noCategoryResults')}
        </h3>
        <p className="text-xs text-slate-500">
          {searchQuery
            ? t('downloadList.noResultsDesc', { query: searchQuery })
            : t('downloadList.changeFilterDesc')}
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
      {/* Batch Actions Toolbar */}
      <div className="flex items-center justify-between pb-2 border-b border-slate-800/60 text-xs">
        <div className="flex items-center gap-2 text-slate-400 font-mono text-[11px]">
          <span>
            {t('downloadList.downloadsCount', {
              count: searchFiltered.length,
              plural: searchFiltered.length > 1 ? 's' : '',
            })}
          </span>
          <span>•</span>
          <span>{t('downloadList.transferred', { bytes: formatBytes(totalDownloadedBytes) })}</span>
        </div>

        <div className="flex items-center gap-2">
          {/* Import / Export Batch */}
          {onOpenBatchModal && (
            <button
              onClick={onOpenBatchModal}
              title={t('downloadList.batchTitle')}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-950/40 hover:bg-purple-900/60 border border-purple-500/30 text-purple-300 text-xs font-semibold transition-colors"
            >
              <ListPlus className="w-3.5 h-3.5" />
              <span>{t('downloadList.batchImportExport')}</span>
            </button>
          )}

          {/* Resume All */}
          {pausedCount > 0 && onResumeAll && (
            <button
              onClick={onResumeAll}
              title={t('downloadList.resumeAllTitle')}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-950/40 hover:bg-cyan-900/60 border border-cyan-500/30 text-cyan-300 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>{t('downloadList.resumeAll')}</span>
            </button>
          )}

          {/* Arrêter tout (Stop All active & queued) */}
          {downloadingCount > 0 && onPauseAll && (
            <button
              onClick={onPauseAll}
              title={t('topbar.stopAllTitle')}
              className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-rose-950/60 hover:bg-rose-900 border border-rose-500/40 text-rose-300 text-xs font-bold transition-all shadow-sm active:scale-95 cursor-pointer"
            >
              <Square className="w-3 h-3 fill-rose-400" />
              <span>{t('downloadList.stopAll', { count: downloadingCount })}</span>
            </button>
          )}

          {/* Annuler tout */}
          {(downloadingCount > 0 || pausedCount > 0) && onCancelAll && (
            <button
              onClick={() => {
                if (window.confirm('Voulez-vous vraiment annuler tous les téléchargements en cours et en file d\'attente ?')) {
                  onCancelAll();
                }
              }}
              title={t('downloadList.cancelAllTitle')}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800/80 hover:bg-rose-950/40 border border-slate-700/80 hover:border-rose-500/30 text-slate-400 hover:text-rose-300 text-xs font-medium transition-colors cursor-pointer"
            >
              <OctagonX className="w-3.5 h-3.5" />
              <span>{t('downloadList.cancelAll')}</span>
            </button>
          )}

          {/* Clear Completed */}
          {completedCount > 0 && onClearCompleted && (
            <button
              onClick={onClearCompleted}
              title={t('downloadList.clearCompletedTitle')}
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-slate-200 text-xs font-medium transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>{t('downloadList.clearCompleted')} ({completedCount})</span>
            </button>
          )}
        </div>
      </div>

      {/* Downloads List (Virtualized Windowing - v1.23) */}
      {searchFiltered.slice(0, visibleCount).map((item) => (
        <DownloadCard
          key={item.id}
          item={item}
          onPause={onPause}
          onResume={onResume}
          onCancel={onCancel}
          onRemove={onRemove}
          onOpenFolder={onOpenFolder}
          onOpenSha256Modal={onOpenSha256Modal}
          onInspect={onInspect}
          onRetrySingleStream={onRetrySingleStream}
          onOpenUpdateUrlModal={onOpenUpdateUrlModal}
        />
      ))}

      {searchFiltered.length > visibleCount && (
        <div className="pt-2 pb-6 text-center">
          <button
            onClick={() => setVisibleCount((prev) => prev + 50)}
            className="px-4 py-2 rounded-xl bg-slate-900 border border-slate-800 hover:border-cyan-500/40 text-xs font-mono text-cyan-400 hover:text-white transition shadow-sm cursor-pointer"
          >
            Afficher 50 de plus ({visibleCount} affichés sur {searchFiltered.length})
          </button>
        </div>
      )}
    </div>
  );
};

export const DownloadList = React.memo(DownloadListComponent);
