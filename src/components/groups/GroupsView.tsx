import React, { useState, useEffect, useMemo } from 'react';
import {
  FolderKanban,
  Plus,
  Play,
  Trash2,
  Youtube,
  Film,
  Code,
  Archive,
  Folder,
  Music,
  CheckCircle2,
  Clock,
  ArrowDownCircle,
  Sparkles,
  Layers,
  FolderOpen,
  X,
  Check,
  Settings,
} from 'lucide-react';
import { DownloadGroup, DownloadItem } from '../../types/download';
import {
  apiGetDownloadGroups,
  apiSaveDownloadGroup,
  apiDeleteDownloadGroup,
  apiSaveLinksToGroup,
  apiStartGroupDownloads,
} from '../../lib/tauri';
import { formatBytes } from '../../lib/formatters';
import { useI18n } from '../../lib/i18n';

interface GroupsViewProps {
  downloads: DownloadItem[];
  onStartDownload: (id: string) => void;
  onRemoveDownload: (id: string, deleteFile: boolean) => void;
  onOpenFolder: (path: string) => void;
  onRefreshDownloads: () => Promise<void>;
}

export const GroupsView: React.FC<GroupsViewProps> = ({
  downloads,
  onStartDownload,
  onRemoveDownload,
  onOpenFolder,
  onRefreshDownloads,
}) => {
  const { language } = useI18n();
  const [groups, setGroups] = useState<DownloadGroup[]>([]);
  const [selectedGroup, setSelectedGroup] = useState<string>('YouTube');
  const [batchUrlsInput, setBatchUrlsInput] = useState('');
  const [isSavingBatch, setIsSavingBatch] = useState(false);
  const [saveNotification, setSaveNotification] = useState<string | null>(null);

  // Modal new/edit group
  const [isGroupModalOpen, setIsGroupModalOpen] = useState(false);
  const [editingGroup, setEditingGroup] = useState<DownloadGroup | null>(null);
  const [groupNameInput, setGroupNameInput] = useState('');
  const [groupIconInput, setGroupIconInput] = useState('folder');
  const [groupColorInput, setGroupColorInput] = useState('cyan');
  const [groupDomainsInput, setGroupDomainsInput] = useState('');

  // Fetch groups
  const loadGroups = async () => {
    try {
      const g = await apiGetDownloadGroups();
      setGroups(g);
      if (g.length > 0 && !g.some((item) => item.name === selectedGroup)) {
        setSelectedGroup(g[0].name);
      }
    } catch (e) {
      console.error('Erreur chargement des groupes :', e);
    }
  };

  useEffect(() => {
    loadGroups();
  }, []);

  const getGroupIcon = (iconName: string, className = 'w-5 h-5') => {
    switch (iconName.toLowerCase()) {
      case 'youtube':
        return <Youtube className={className} />;
      case 'film':
        return <Film className={className} />;
      case 'code':
        return <Code className={className} />;
      case 'archive':
        return <Archive className={className} />;
      case 'music':
        return <Music className={className} />;
      default:
        return <Folder className={className} />;
    }
  };

  const getGroupColorStyles = (color: string) => {
    switch (color.toLowerCase()) {
      case 'rose':
        return {
          bg: 'bg-rose-950/40',
          border: 'border-rose-500/40',
          text: 'text-rose-400',
          badge: 'bg-rose-500/20 text-rose-300 border-rose-500/30',
          selectedBg: 'bg-gradient-to-b from-rose-950/35 via-slate-900/90 to-slate-950/95',
          selectedBorder: 'border-rose-500/60',
          ring: 'ring-rose-500/30',
          glow: 'shadow-[0_4px_25px_-5px_rgba(244,63,94,0.25)]',
          iconBox: 'bg-gradient-to-br from-rose-500/25 to-red-600/10 text-rose-400 border-rose-500/30 shadow-inner',
          activePill: 'bg-rose-500/15 text-rose-300 border-rose-500/30',
          dot: 'bg-rose-400 shadow-[0_0_8px_rgba(244,63,94,0.8)]',
        };
      case 'purple':
        return {
          bg: 'bg-purple-950/40',
          border: 'border-purple-500/40',
          text: 'text-purple-400',
          badge: 'bg-purple-500/20 text-purple-300 border-purple-500/30',
          selectedBg: 'bg-gradient-to-b from-purple-950/35 via-slate-900/90 to-slate-950/95',
          selectedBorder: 'border-purple-500/60',
          ring: 'ring-purple-500/30',
          glow: 'shadow-[0_4px_25px_-5px_rgba(168,85,247,0.25)]',
          iconBox: 'bg-gradient-to-br from-purple-500/25 to-violet-600/10 text-purple-400 border-purple-500/30 shadow-inner',
          activePill: 'bg-purple-500/15 text-purple-300 border-purple-500/30',
          dot: 'bg-purple-400 shadow-[0_0_8px_rgba(168,85,247,0.8)]',
        };
      case 'amber':
        return {
          bg: 'bg-amber-950/40',
          border: 'border-amber-500/40',
          text: 'text-amber-400',
          badge: 'bg-amber-500/20 text-amber-300 border-amber-500/30',
          selectedBg: 'bg-gradient-to-b from-amber-950/35 via-slate-900/90 to-slate-950/95',
          selectedBorder: 'border-amber-500/60',
          ring: 'ring-amber-500/30',
          glow: 'shadow-[0_4px_25px_-5px_rgba(245,158,11,0.25)]',
          iconBox: 'bg-gradient-to-br from-amber-500/25 to-yellow-600/10 text-amber-400 border-amber-500/30 shadow-inner',
          activePill: 'bg-amber-500/15 text-amber-300 border-amber-500/30',
          dot: 'bg-amber-400 shadow-[0_0_8px_rgba(245,158,11,0.8)]',
        };
      case 'emerald':
        return {
          bg: 'bg-emerald-950/40',
          border: 'border-emerald-500/40',
          text: 'text-emerald-400',
          badge: 'bg-emerald-500/20 text-emerald-300 border-emerald-500/30',
          selectedBg: 'bg-gradient-to-b from-emerald-950/35 via-slate-900/90 to-slate-950/95',
          selectedBorder: 'border-emerald-500/60',
          ring: 'ring-emerald-500/30',
          glow: 'shadow-[0_4px_25px_-5px_rgba(16,185,129,0.25)]',
          iconBox: 'bg-gradient-to-br from-emerald-500/25 to-teal-600/10 text-emerald-400 border-emerald-500/30 shadow-inner',
          activePill: 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30',
          dot: 'bg-emerald-400 shadow-[0_0_8px_rgba(16,185,129,0.8)]',
        };
      case 'blue':
        return {
          bg: 'bg-blue-950/40',
          border: 'border-blue-500/40',
          text: 'text-blue-400',
          badge: 'bg-blue-500/20 text-blue-300 border-blue-500/30',
          selectedBg: 'bg-gradient-to-b from-blue-950/35 via-slate-900/90 to-slate-950/95',
          selectedBorder: 'border-blue-500/60',
          ring: 'ring-blue-500/30',
          glow: 'shadow-[0_4px_25px_-5px_rgba(59,130,246,0.25)]',
          iconBox: 'bg-gradient-to-br from-blue-500/25 to-indigo-600/10 text-blue-400 border-blue-500/30 shadow-inner',
          activePill: 'bg-blue-500/15 text-blue-300 border-blue-500/30',
          dot: 'bg-blue-400 shadow-[0_0_8px_rgba(59,130,246,0.8)]',
        };
      default:
        return {
          bg: 'bg-cyan-950/40',
          border: 'border-cyan-500/40',
          text: 'text-cyan-400',
          badge: 'bg-cyan-500/20 text-cyan-300 border-cyan-500/30',
          selectedBg: 'bg-gradient-to-b from-cyan-950/35 via-slate-900/90 to-slate-950/95',
          selectedBorder: 'border-cyan-500/60',
          ring: 'ring-cyan-500/30',
          glow: 'shadow-[0_4px_25px_-5px_rgba(6,182,212,0.25)]',
          iconBox: 'bg-gradient-to-br from-cyan-500/25 to-teal-600/10 text-cyan-400 border-cyan-500/30 shadow-inner',
          activePill: 'bg-cyan-500/15 text-cyan-300 border-cyan-500/30',
          dot: 'bg-cyan-400 shadow-[0_0_8px_rgba(6,182,212,0.8)]',
        };
    }
  };

  // Group downloads stats calculation
  const groupStats = useMemo(() => {
    const stats: Record<
      string,
      { total: number; pending: number; active: number; completed: number; items: DownloadItem[] }
    > = {};

    groups.forEach((g) => {
      stats[g.name] = { total: 0, pending: 0, active: 0, completed: 0, items: [] };
    });

    downloads.forEach((d) => {
      const gName = d.group_name || 'Autre';
      if (!stats[gName]) {
        stats[gName] = { total: 0, pending: 0, active: 0, completed: 0, items: [] };
      }
      stats[gName].total += 1;
      stats[gName].items.push(d);

      if (d.status === 'paused' || d.status === 'idle') {
        stats[gName].pending += 1;
      } else if (d.status === 'downloading' || d.status === 'queued') {
        stats[gName].active += 1;
      } else if (d.status === 'completed') {
        stats[gName].completed += 1;
      }
    });

    return stats;
  }, [groups, downloads]);

  // Handle batch saving links into group without downloading
  const handleSaveLinks = async (autoStartImmediately = false) => {
    const urls = batchUrlsInput
      .split('\n')
      .map((u) => u.trim())
      .filter((u) => u.length > 0 && (u.startsWith('http://') || u.startsWith('https://') || u.startsWith('magnet:')));

    if (urls.length === 0) {
      alert(language === 'fr' ? 'Veuillez saisir au moins une URL valide.' : 'Please enter at least one valid URL.');
      return;
    }

    setIsSavingBatch(true);
    try {
      const addedIds = await apiSaveLinksToGroup(urls, selectedGroup);
      setBatchUrlsInput('');
      setSaveNotification(
        language === 'fr'
          ? `${addedIds.length} lien(s) enregistré(s) dans le groupe "${selectedGroup}" sans téléchargement immédiat.`
          : `${addedIds.length} link(s) saved in group "${selectedGroup}" without immediate download.`
      );
      setTimeout(() => setSaveNotification(null), 5000);

      if (autoStartImmediately) {
        await apiStartGroupDownloads(selectedGroup);
      }

      await onRefreshDownloads();
    } catch (err: any) {
      alert(`Erreur : ${err?.message || err}`);
    } finally {
      setIsSavingBatch(false);
    }
  };

  // Handle Start All downloads in current group
  const handleStartAllInGroup = async (groupName: string) => {
    try {
      const count = await apiStartGroupDownloads(groupName);
      await onRefreshDownloads();
      setSaveNotification(
        language === 'fr'
          ? `${count} téléchargement(s) démarré(s) pour le groupe "${groupName}".`
          : `${count} download(s) started for group "${groupName}".`
      );
      setTimeout(() => setSaveNotification(null), 4000);
    } catch (err: any) {
      alert(`Erreur lors du démarrage : ${err}`);
    }
  };

  // Open modal for creating new group
  const handleOpenCreateModal = () => {
    setEditingGroup(null);
    setGroupNameInput('');
    setGroupIconInput('folder');
    setGroupColorInput('cyan');
    setGroupDomainsInput('');
    setIsGroupModalOpen(true);
  };

  // Open modal for editing group
  const handleOpenEditModal = (group: DownloadGroup) => {
    setEditingGroup(group);
    setGroupNameInput(group.name);
    setGroupIconInput(group.icon);
    setGroupColorInput(group.color);
    setGroupDomainsInput(group.auto_domains.join(', '));
    setIsGroupModalOpen(true);
  };

  // Save new or edited group
  const handleSaveGroupModal = async () => {
    if (!groupNameInput.trim()) {
      alert(language === 'fr' ? 'Le nom du groupe est requis.' : 'Group name is required.');
      return;
    }

    const autoDomains = groupDomainsInput
      .split(',')
      .map((d) => d.trim().toLowerCase())
      .filter((d) => d.length > 0);

    const newGroup: DownloadGroup = {
      id: editingGroup ? editingGroup.id : `grp-${Date.now()}`,
      name: groupNameInput.trim(),
      icon: groupIconInput,
      color: groupColorInput,
      auto_domains: autoDomains,
      custom_download_dir: editingGroup?.custom_download_dir || null,
      created_at: editingGroup ? editingGroup.created_at : new Date().toISOString(),
    };

    try {
      await apiSaveDownloadGroup(newGroup);
      await loadGroups();
      setSelectedGroup(newGroup.name);
      setIsGroupModalOpen(false);
    } catch (err: any) {
      alert(`Erreur d'enregistrement : ${err?.message || err}`);
    }
  };

  // Delete custom group
  const handleDeleteGroup = async (group: DownloadGroup) => {
    if (confirm(language === 'fr' ? `Supprimer le groupe "${group.name}" ?` : `Delete group "${group.name}"?`)) {
      try {
        await apiDeleteDownloadGroup(group.id);
        await loadGroups();
      } catch (err: any) {
        alert(`Erreur suppression : ${err}`);
      }
    }
  };

  const currentGroupObj = groups.find((g) => g.name === selectedGroup);
  const currentGroupItems = groupStats[selectedGroup]?.items || [];

  return (
    <div className="flex-1 flex flex-col h-full overflow-hidden bg-slate-950 p-6 select-none animate-in fade-in duration-200">
      {/* Header */}
      <div className="flex items-start justify-between gap-4 mb-6 pb-4 border-b border-slate-800/80">
        <div>
          <div className="flex items-center gap-2.5">
            <div className="p-2 rounded-xl bg-cyan-950/60 border border-cyan-500/40 text-cyan-400">
              <FolderKanban className="w-6 h-6" />
            </div>
            <div>
              <h1 className="text-xl font-bold tracking-tight text-white flex items-center gap-2">
                <span>{language === 'fr' ? 'Groupes & Files d’Attente' : 'Download Groups & Queues'}</span>
                <span className="text-xs px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 font-mono">
                  {groups.length} {language === 'fr' ? 'groupes' : 'groups'}
                </span>
              </h1>
              <p className="text-xs text-slate-400 mt-0.5">
                {language === 'fr'
                  ? 'Organisez vos téléchargements par catégorie (YouTube, Médias, Logiciels...) et mémorisez des listes de liens sans les télécharger immédiatement.'
                  : 'Organize downloads by category (YouTube, Media, Software...) and store link collections without downloading immediately.'}
              </p>
            </div>
          </div>
        </div>

        <button
          onClick={handleOpenCreateModal}
          className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold shadow-lg shadow-cyan-950/50 transition-all hover:scale-105"
        >
          <Plus className="w-4 h-4" />
          <span>{language === 'fr' ? 'Nouveau Groupe' : 'New Group'}</span>
        </button>
      </div>

      {/* Notification Banner */}
      {saveNotification && (
        <div className="mb-4 p-3 rounded-xl bg-emerald-950/60 border border-emerald-500/40 text-emerald-300 text-xs flex items-center justify-between animate-in fade-in">
          <div className="flex items-center gap-2">
            <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
            <span>{saveNotification}</span>
          </div>
          <button onClick={() => setSaveNotification(null)} className="text-slate-400 hover:text-white">
            <X className="w-3.5 h-3.5" />
          </button>
        </div>
      )}

      {/* Group Cards Grid */}
      <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3.5 mb-6">
        {groups.map((group) => {
          const stats = groupStats[group.name] || { total: 0, pending: 0, active: 0, completed: 0 };
          const isSelected = selectedGroup === group.name;
          const styles = getGroupColorStyles(group.color);

          return (
            <div
              key={group.id}
              onClick={() => setSelectedGroup(group.name)}
              className={`relative flex flex-col justify-between p-4 rounded-2xl border transition-all duration-200 cursor-pointer group ${
                isSelected
                  ? `${styles.selectedBg} ${styles.selectedBorder} ${styles.glow} ring-1 ${styles.ring} scale-[1.02] z-10`
                  : 'bg-slate-900/60 hover:bg-slate-900/90 border-slate-800/80 hover:border-slate-700/90 hover:shadow-lg hover:shadow-black/20 hover:-translate-y-0.5'
              }`}
            >
              {/* Top Row: Icon + Group Name + Selection/Action badge */}
              <div>
                <div className="flex items-start justify-between gap-2 mb-2.5">
                  <div className="flex items-center gap-2.5 min-w-0">
                    <div className={`p-2 rounded-xl border shrink-0 ${styles.iconBox}`}>
                      {getGroupIcon(group.icon, 'w-4 h-4')}
                    </div>
                    <div className="min-w-0">
                      <h3 className="text-sm font-bold text-white tracking-tight truncate" title={group.name}>
                        {group.name}
                      </h3>
                      <div className="text-[10px] text-slate-400 font-mono">
                        {stats.total} {language === 'fr' ? (stats.total > 1 ? 'fichiers' : 'fichier') : (stats.total > 1 ? 'files' : 'file')}
                      </div>
                    </div>
                  </div>

                  <div className="flex items-center gap-1 shrink-0">
                    {/* Hover actions: Edit & Delete */}
                    <div className="flex items-center gap-0.5 opacity-0 group-hover:opacity-100 transition-opacity">
                      <button
                        onClick={(e) => {
                          e.stopPropagation();
                          handleOpenEditModal(group);
                        }}
                        title={language === 'fr' ? 'Modifier le groupe' : 'Edit group'}
                        className="p-1.5 rounded-lg text-slate-400 hover:text-cyan-400 hover:bg-slate-800/80 transition-colors"
                      >
                        <Settings className="w-3.5 h-3.5" />
                      </button>
                      {!['grp-youtube', 'grp-media', 'grp-dev', 'grp-archives'].includes(group.id) && (
                        <button
                          onClick={(e) => {
                            e.stopPropagation();
                            handleDeleteGroup(group);
                          }}
                          title={language === 'fr' ? 'Supprimer le groupe' : 'Delete group'}
                          className="p-1.5 rounded-lg text-slate-400 hover:text-rose-400 hover:bg-slate-800/80 transition-colors"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      )}
                    </div>

                    {/* Active state indicator */}
                    {isSelected ? (
                      <div className={`px-2 py-0.5 rounded-full text-[10px] font-semibold border flex items-center gap-1.5 ${styles.activePill}`}>
                        <span className={`w-1.5 h-1.5 rounded-full ${styles.dot}`} />
                        <span>{language === 'fr' ? 'Actif' : 'Active'}</span>
                      </div>
                    ) : (
                      <span className="w-1.5 h-1.5 rounded-full bg-slate-700/60 group-hover:bg-slate-500 transition-colors mr-1" />
                    )}
                  </div>
                </div>

                {/* Auto domains micro-tags with uniform height */}
                <div className="h-6 flex items-center gap-1.5 overflow-hidden my-1">
                  {group.auto_domains.length > 0 ? (
                    <>
                      {group.auto_domains.slice(0, 2).map((dom) => (
                        <span
                          key={dom}
                          className="inline-flex items-center text-[10px] font-mono px-2 py-0.5 rounded-md bg-slate-950/80 border border-slate-800/80 text-slate-400 truncate max-w-[110px]"
                          title={dom}
                        >
                          {dom}
                        </span>
                      ))}
                      {group.auto_domains.length > 2 && (
                        <span
                          className="text-[10px] font-mono px-1.5 py-0.5 rounded-md bg-slate-800/80 text-slate-400 border border-slate-700/60 shrink-0"
                          title={group.auto_domains.slice(2).join(', ')}
                        >
                          +{group.auto_domains.length - 2}
                        </span>
                      )}
                    </>
                  ) : (
                    <span className="text-[10px] text-slate-500 italic">
                      {language === 'fr' ? 'Affectation manuelle' : 'Manual queue'}
                    </span>
                  )}
                </div>
              </div>

              {/* Bottom: Modern Glass Metrics Bar & Quick Action */}
              <div className="mt-3">
                <div className="grid grid-cols-3 rounded-xl bg-slate-950/70 border border-slate-800/70 divide-x divide-slate-800/60 backdrop-blur-sm overflow-hidden">
                  <div className="flex flex-col items-center justify-center py-2 px-1 hover:bg-amber-500/5 transition-colors">
                    <div className="flex items-center gap-1 text-[10px] font-medium text-amber-400/90">
                      <Clock className="w-2.5 h-2.5 text-amber-400 shrink-0" />
                      <span>{language === 'fr' ? 'Attente' : 'Wait'}</span>
                    </div>
                    <span className="text-xs font-bold text-amber-300 font-mono mt-0.5">
                      {stats.pending}
                    </span>
                  </div>

                  <div className="flex flex-col items-center justify-center py-2 px-1 hover:bg-cyan-500/5 transition-colors">
                    <div className="flex items-center gap-1 text-[10px] font-medium text-cyan-400/90">
                      <ArrowDownCircle className={`w-2.5 h-2.5 text-cyan-400 shrink-0 ${stats.active > 0 ? 'animate-bounce' : ''}`} />
                      <span>{language === 'fr' ? 'Actifs' : 'Active'}</span>
                    </div>
                    <span className="text-xs font-bold text-cyan-300 font-mono mt-0.5">
                      {stats.active}
                    </span>
                  </div>

                  <div className="flex flex-col items-center justify-center py-2 px-1 hover:bg-emerald-500/5 transition-colors">
                    <div className="flex items-center gap-1 text-[10px] font-medium text-emerald-400/90">
                      <CheckCircle2 className="w-2.5 h-2.5 text-emerald-400 shrink-0" />
                      <span>{language === 'fr' ? 'Finis' : 'Done'}</span>
                    </div>
                    <span className="text-xs font-bold text-emerald-300 font-mono mt-0.5">
                      {stats.completed}
                    </span>
                  </div>
                </div>

                {/* Quick Start All button when pending > 0 */}
                {stats.pending > 0 && (
                  <button
                    onClick={(e) => {
                      e.stopPropagation();
                      handleStartAllInGroup(group.name);
                    }}
                    className="w-full mt-2.5 flex items-center justify-center gap-1.5 py-1.5 px-3 rounded-lg bg-gradient-to-r from-emerald-600 to-teal-600 hover:from-emerald-500 hover:to-teal-500 text-white text-[11px] font-semibold shadow-md shadow-emerald-950/40 transition-all hover:scale-[1.02] active:scale-[0.98]"
                  >
                    <Play className="w-3 h-3 fill-current" />
                    <span>
                      {language === 'fr'
                        ? `Tout lancer (${stats.pending})`
                        : `Download all (${stats.pending})`}
                    </span>
                  </button>
                )}
              </div>
            </div>
          );
        })}
      </div>

      {/* Main Content Area for Selected Group */}
      <div className="flex-1 flex flex-col min-h-0 bg-slate-900/50 rounded-2xl border border-slate-800/80 p-5 overflow-hidden">
        {/* Selected Group Header */}
        <div className="flex flex-wrap items-center justify-between gap-3 pb-4 border-b border-slate-800">
          <div className="flex items-center gap-3">
            {currentGroupObj && (
              <div className={`p-2.5 rounded-xl border shrink-0 ${getGroupColorStyles(currentGroupObj.color).iconBox}`}>
                {getGroupIcon(currentGroupObj.icon, 'w-5 h-5')}
              </div>
            )}
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <span>Groupe : {selectedGroup}</span>
                <span className="text-xs text-slate-400 font-mono">
                  ({currentGroupItems.length} {language === 'fr' ? 'éléments' : 'items'})
                </span>
              </h2>
              {currentGroupObj?.auto_domains && currentGroupObj.auto_domains.length > 0 && (
                <p className="text-[11px] text-cyan-400/90 font-mono mt-0.5 flex items-center gap-1.5">
                  <Sparkles className="w-3 h-3 text-cyan-400" />
                  <span>
                    {language === 'fr'
                      ? `Détection automatique active pour : ${currentGroupObj.auto_domains.join(', ')}`
                      : `Auto-detection active for: ${currentGroupObj.auto_domains.join(', ')}`}
                  </span>
                </p>
              )}
            </div>
          </div>

          <div className="flex items-center gap-2">
            {(groupStats[selectedGroup]?.pending || 0) > 0 && (
              <button
                onClick={() => handleStartAllInGroup(selectedGroup)}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-emerald-600 hover:bg-emerald-500 text-white text-xs font-semibold shadow-md transition-all cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>
                  {language === 'fr'
                    ? `Tout lancer (${groupStats[selectedGroup].pending})`
                    : `Start All (${groupStats[selectedGroup].pending})`}
                </span>
              </button>
            )}
          </div>
        </div>

        {/* Quick Batch Add Links Drawer for this Group */}
        <div className="my-4 p-3.5 rounded-xl bg-slate-950/80 border border-slate-800">
          <label className="block text-xs font-semibold text-slate-200 mb-1.5">
            {language === 'fr'
              ? `Ajouter des liens dans le groupe "${selectedGroup}" sans téléchargement immédiat :`
              : `Add links into group "${selectedGroup}" without immediate download:`}
          </label>
          <textarea
            value={batchUrlsInput}
            onChange={(e) => setBatchUrlsInput(e.target.value)}
            placeholder={
              selectedGroup === 'YouTube'
                ? 'Collez vos liens YouTube ici (un par ligne)...'
                : 'https://example.com/file1.zip\nhttps://example.com/file2.mp4'
            }
            rows={2}
            className="w-full px-3 py-2 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 text-xs font-mono placeholder:text-slate-600 focus:outline-none focus:ring-1 focus:ring-cyan-500 resize-none mb-2.5"
          />
          <div className="flex items-center justify-between">
            <span className="text-[11px] text-slate-500 font-mono">
              💡 {language === 'fr'
                ? 'Les liens sont sauvegardés dans votre groupe et prêts à être lancés en 1 clic plus tard.'
                : 'Links are stored in your group and ready to be started in 1-click later.'}
            </span>
            <div className="flex items-center gap-2">
              <button
                onClick={() => handleSaveLinks(false)}
                disabled={isSavingBatch || !batchUrlsInput.trim()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-cyan-700 hover:bg-cyan-600 disabled:opacity-40 text-white text-xs font-medium transition cursor-pointer"
              >
                <Clock className="w-3.5 h-3.5" />
                <span>{language === 'fr' ? 'Enregistrer sans télécharger' : 'Save without downloading'}</span>
              </button>
              <button
                onClick={() => handleSaveLinks(true)}
                disabled={isSavingBatch || !batchUrlsInput.trim()}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-emerald-700 hover:bg-emerald-600 disabled:opacity-40 text-white text-xs font-medium transition cursor-pointer"
              >
                <Play className="w-3.5 h-3.5 fill-current" />
                <span>{language === 'fr' ? 'Enregistrer et démarrer' : 'Save & Start Now'}</span>
              </button>
            </div>
          </div>
        </div>

        {/* Group Items List */}
        <div className="flex-1 overflow-y-auto pr-1 space-y-2">
          {currentGroupItems.length === 0 ? (
            <div className="h-48 flex flex-col items-center justify-center text-center text-slate-500">
              <Layers className="w-8 h-8 mb-2 opacity-50" />
              <p className="text-xs">
                {language === 'fr'
                  ? `Aucun lien dans le groupe "${selectedGroup}".`
                  : `No links in group "${selectedGroup}".`}
              </p>
              <p className="text-[11px] text-slate-600 mt-0.5">
                {language === 'fr'
                  ? 'Collez des liens ci-dessus pour les stocker sans les télécharger immédiatement.'
                  : 'Paste links above to save them without starting download.'}
              </p>
            </div>
          ) : (
            currentGroupItems.map((item) => {
              const isPending = item.status === 'paused' || item.status === 'idle';
              const isCompleted = item.status === 'completed';
              const isDownloading = item.status === 'downloading';

              return (
                <div
                  key={item.id}
                  className="flex items-center justify-between gap-3 p-3 rounded-xl bg-slate-900/90 border border-slate-800/80 hover:border-slate-700 text-xs transition"
                >
                  <div className="min-w-0 flex-1">
                    <div className="flex items-center gap-2">
                      <span className="font-mono font-semibold text-slate-100 truncate" title={item.file_name}>
                        {item.file_name}
                      </span>
                      {isPending && (
                        <span className="px-2 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 text-[10px] font-mono">
                          ⏳ {language === 'fr' ? 'Enregistré (en attente)' : 'Queued'}
                        </span>
                      )}
                      {isDownloading && (
                        <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 text-[10px] font-mono animate-pulse">
                          ⬇️ {language === 'fr' ? 'Téléchargement' : 'Downloading'}
                        </span>
                      )}
                      {isCompleted && (
                        <span className="px-2 py-0.5 rounded-full bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 text-[10px] font-mono">
                          ✅ {language === 'fr' ? 'Terminé' : 'Completed'}
                        </span>
                      )}
                    </div>
                    <div className="flex items-center gap-3 text-[11px] text-slate-400 font-mono mt-1">
                      <span className="truncate max-w-sm text-slate-500" title={item.url}>
                        {item.url}
                      </span>
                      <span>•</span>
                      <span>
                        {formatBytes(item.downloaded_bytes)} /{' '}
                        {item.total_size ? formatBytes(item.total_size) : 'Inconnu'}
                      </span>
                    </div>
                  </div>

                  <div className="flex items-center gap-1.5 shrink-0">
                    {isPending && (
                      <button
                        onClick={() => onStartDownload(item.id)}
                        title={language === 'fr' ? 'Démarrer le téléchargement' : 'Start download'}
                        className="flex items-center gap-1 px-2.5 py-1 rounded-lg bg-emerald-600/80 hover:bg-emerald-500 text-white text-[11px] font-semibold transition"
                      >
                        <Play className="w-3 h-3 fill-current" />
                        <span>{language === 'fr' ? 'Démarrer' : 'Start'}</span>
                      </button>
                    )}

                    {isCompleted && (
                      <button
                        onClick={() => onOpenFolder(item.dest_path)}
                        title={language === 'fr' ? 'Ouvrir le dossier' : 'Open folder'}
                        className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-400 transition"
                      >
                        <FolderOpen className="w-3.5 h-3.5" />
                      </button>
                    )}

                    <button
                      onClick={() => onRemoveDownload(item.id, false)}
                      title={language === 'fr' ? 'Retirer du groupe' : 'Remove from group'}
                      className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-950/60 text-slate-400 hover:text-rose-400 transition"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                </div>
              );
            })
          )}
        </div>
      </div>

      {/* Modal Create/Edit Group */}
      {isGroupModalOpen && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm animate-in fade-in">
          <div className="w-full max-w-md bg-slate-900 border border-slate-800 rounded-2xl p-5 shadow-2xl space-y-4">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <FolderKanban className="w-4 h-4 text-cyan-400" />
                <span>{editingGroup ? 'Modifier le groupe' : 'Créer un nouveau groupe'}</span>
              </h3>
              <button onClick={() => setIsGroupModalOpen(false)} className="text-slate-400 hover:text-white">
                <X className="w-4 h-4" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Nom du groupe :</label>
              <input
                type="text"
                value={groupNameInput}
                onChange={(e) => setGroupNameInput(e.target.value)}
                placeholder="Ex: YouTube, Cours, Jeux..."
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100 focus:outline-none focus:ring-1 focus:ring-cyan-500"
              />
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Icône :</label>
              <div className="grid grid-cols-6 gap-2">
                {['youtube', 'film', 'code', 'archive', 'music', 'folder'].map((ic) => (
                  <button
                    key={ic}
                    type="button"
                    onClick={() => setGroupIconInput(ic)}
                    className={`p-2 rounded-lg border flex items-center justify-center transition ${
                      groupIconInput === ic
                        ? 'bg-cyan-500/20 border-cyan-500 text-cyan-300'
                        : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-white'
                    }`}
                  >
                    {getGroupIcon(ic, 'w-4 h-4')}
                  </button>
                ))}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">Couleur :</label>
              <div className="grid grid-cols-6 gap-2">
                {['rose', 'purple', 'cyan', 'amber', 'emerald', 'blue'].map((col) => {
                  const s = getGroupColorStyles(col);
                  return (
                    <button
                      key={col}
                      type="button"
                      onClick={() => setGroupColorInput(col)}
                      className={`h-7 rounded-lg border flex items-center justify-center transition ${s.bg} ${s.border} ${
                        groupColorInput === col ? 'ring-2 ring-white scale-105' : ''
                      }`}
                    >
                      {groupColorInput === col && <Check className="w-3 h-3 text-white" />}
                    </button>
                  );
                })}
              </div>
            </div>

            <div>
              <label className="block text-xs font-semibold text-slate-300 mb-1">
                Domaines auto-détectés (séparés par virgules) :
              </label>
              <input
                type="text"
                value={groupDomainsInput}
                onChange={(e) => setGroupDomainsInput(e.target.value)}
                placeholder="youtube.com, youtu.be"
                className="w-full px-3 py-2 rounded-lg bg-slate-950 border border-slate-800 text-xs text-slate-100 font-mono focus:outline-none focus:ring-1 focus:ring-cyan-500"
              />
              <p className="text-[10px] text-slate-500 mt-1">
                Tout lien collé contenant l'un de ces domaines sera automatiquement affecté à ce groupe.
              </p>
            </div>

            <div className="flex items-center justify-end gap-2 pt-2 border-t border-slate-800">
              <button
                type="button"
                onClick={() => setIsGroupModalOpen(false)}
                className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-medium"
              >
                Annuler
              </button>
              <button
                type="button"
                onClick={handleSaveGroupModal}
                className="px-4 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold shadow-md"
              >
                Enregistrer
              </button>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
