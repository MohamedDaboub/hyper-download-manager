import React from 'react';
import { DownloadItem } from '../../types/download';
import { DownloadCard } from './DownloadCard';
import { CategoryFilter } from '../layout/Sidebar';
import { Download, Inbox, SearchX, Plus, Play, Trash2, ListPlus, Square, OctagonX } from 'lucide-react';
import { formatBytes } from '../../lib/formatters';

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

export const DownloadList: React.FC<DownloadListProps> = ({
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
  // Filter by category
  const categoryFiltered = downloads.filter((d) => {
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

  // Filter by search query
  const query = searchQuery.trim().toLowerCase();
  const searchFiltered = query
    ? categoryFiltered.filter(
        (d) =>
          d.file_name.toLowerCase().includes(query) ||
          d.url.toLowerCase().includes(query)
      )
    : categoryFiltered;

  const downloadingCount = downloads.filter((d) => d.status === 'downloading').length;
  const pausedCount = downloads.filter((d) => d.status === 'paused' || d.status === 'idle').length;
  const completedCount = downloads.filter((d) => d.status === 'completed').length;
  const totalDownloadedBytes = downloads.reduce((acc, d) => acc + d.downloaded_bytes, 0);

  // Empty state: No downloads in app at all
  if (downloads.length === 0) {
    return (
      <div className="flex-1 flex flex-col items-center justify-center p-8 text-center select-none">
        <div className="w-16 h-16 rounded-2xl gradient-accent flex items-center justify-center shadow-glow-accent mb-4">
          <Download className="w-8 h-8 text-white" />
        </div>
        <h3 className="text-base font-bold text-white mb-1">
          Aucun téléchargement en cours
        </h3>
        <p className="text-xs text-slate-400 max-w-sm mb-6">
          Collez une URL HTTP ou HTTPS pour démarrer un téléchargement haute performance avec multi-flux et écriture directe sur disque.
        </p>
        <button
          onClick={onOpenAddModal}
          className="flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-purple-600 to-cyan-500 hover:from-purple-500 hover:to-cyan-400 shadow-glow-accent transition-all active:scale-95"
        >
          <Plus className="w-4 h-4" />
          <span>Ajouter votre premier téléchargement</span>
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
            ? 'Aucun résultat trouvé'
            : 'Aucun téléchargement dans cette catégorie'}
        </h3>
        <p className="text-xs text-slate-500">
          {searchQuery
            ? `Aucun fichier ne correspond à "${searchQuery}".`
            : 'Changez de filtre ou ajoutez un nouveau téléchargement.'}
        </p>
      </div>
    );
  }

  return (
    <div className="flex-1 overflow-y-auto px-6 py-4 space-y-3">
      {/* Batch Actions Toolbar */}
      <div className="flex items-center justify-between pb-2 border-b border-slate-800/60 text-xs">
        <div className="flex items-center gap-2 text-slate-400 font-mono text-[11px]">
          <span>{searchFiltered.length} téléchargement{searchFiltered.length > 1 ? 's' : ''}</span>
          <span>•</span>
          <span>{formatBytes(totalDownloadedBytes)} transférés</span>
        </div>

        <div className="flex items-center gap-2">
          {/* Import / Export Batch */}
          {onOpenBatchModal && (
            <button
              onClick={onOpenBatchModal}
              title="Importer ou exporter des liens en masse (TXT / JSON)"
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-purple-950/40 hover:bg-purple-900/60 border border-purple-500/30 text-purple-300 text-xs font-semibold transition-colors"
            >
              <ListPlus className="w-3.5 h-3.5" />
              <span>Import / Export</span>
            </button>
          )}

          {/* Resume All */}
          {pausedCount > 0 && onResumeAll && (
            <button
              onClick={onResumeAll}
              title="Reprendre tous les téléchargements en pause"
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-cyan-950/40 hover:bg-cyan-900/60 border border-cyan-500/30 text-cyan-300 text-xs font-semibold transition-colors cursor-pointer"
            >
              <Play className="w-3.5 h-3.5" />
              <span>Démarrer tout</span>
            </button>
          )}

          {/* Arrêter tout (Stop All active & queued) */}
          {downloadingCount > 0 && onPauseAll && (
            <button
              onClick={onPauseAll}
              title="Arrêter / Mettre en pause tous les téléchargements actifs"
              className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-rose-950/60 hover:bg-rose-900 border border-rose-500/40 text-rose-300 text-xs font-bold transition-all shadow-sm active:scale-95 cursor-pointer"
            >
              <Square className="w-3 h-3 fill-rose-400" />
              <span>Arrêter tout ({downloadingCount})</span>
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
              title="Annuler tous les téléchargements en cours et libérer les tâches"
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800/80 hover:bg-rose-950/40 border border-slate-700/80 hover:border-rose-500/30 text-slate-400 hover:text-rose-300 text-xs font-medium transition-colors cursor-pointer"
            >
              <OctagonX className="w-3.5 h-3.5" />
              <span>Annuler tout</span>
            </button>
          )}

          {/* Clear Completed */}
          {completedCount > 0 && onClearCompleted && (
            <button
              onClick={onClearCompleted}
              title="Nettoyer l'historique des téléchargements terminés"
              className="flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-slate-800/80 hover:bg-slate-700 text-slate-400 hover:text-slate-200 text-xs font-medium transition-colors cursor-pointer"
            >
              <Trash2 className="w-3.5 h-3.5" />
              <span>Nettoyer terminés ({completedCount})</span>
            </button>
          )}
        </div>
      </div>

      {/* Downloads List */}
      {searchFiltered.map((item) => (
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
    </div>
  );
};
