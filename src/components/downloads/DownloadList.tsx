import React from 'react';
import { DownloadItem } from '../../types/download';
import { DownloadCard } from './DownloadCard';
import { CategoryFilter } from '../layout/Sidebar';
import { Download, Inbox, SearchX, Plus } from 'lucide-react';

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
    <div className="flex-1 overflow-y-auto px-6 py-4">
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
        />
      ))}
    </div>
  );
};
