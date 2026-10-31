import React, { useState, useEffect, useRef, useMemo } from 'react';
import {
  Search,
  Plus,
  Play,
  Pause,
  Trash2,
  CheckCircle2,
  FolderKanban,
  Settings,
  HelpCircle,
  Map,
  Activity,
  Layers,
  ArrowRight,
  Clipboard,
  Languages,
  Zap,
  FolderOpen,
  Sparkles,
  Sliders,
  Radio,
  ShieldCheck,
} from 'lucide-react';
import { DownloadItem } from '../../types/download';
import { useI18n } from '../../lib/i18n';
import { formatBytes } from '../../lib/formatters';

export interface CommandPaletteAction {
  id: string;
  title: string;
  subtitle?: string;
  category: 'downloads' | 'navigation' | 'tools' | 'files';
  icon: React.ReactNode;
  shortcut?: string;
  badge?: string;
  onSelect: () => void;
}

interface CommandPaletteModalProps {
  isOpen: boolean;
  onClose: () => void;
  downloads: DownloadItem[];
  onOpenAddModal: () => void;
  onOpenBatchModal: () => void;
  onOpenSettingsModal: () => void;
  onOpenServerDiag: () => void;
  onOpenOnboarding: () => void;
  onOpenSecurityModal?: () => void;
  onOpenObservabilityModal?: () => void;
  onOpenSupplyChainModal?: () => void;
  onNavigateView: (view: 'downloads' | 'groups' | 'automation' | 'guide' | 'roadmap') => void;
  onNavigateFilter: (filter: 'all' | 'downloading' | 'completed') => void;
  onResumeAll: () => void;
  onPauseAll: () => void;
  onClearCompleted: () => void;
  onCancelAll: () => void;
  onToggleClipboard: () => void;
  onToggleFloatingWidget: () => void;
  onOpenFolder: (path: string) => void;
  clipboardMonitoring: boolean;
  floatingWidgetVisible: boolean;
}

export const CommandPaletteModal: React.FC<CommandPaletteModalProps> = ({
  isOpen,
  onClose,
  downloads,
  onOpenAddModal,
  onOpenBatchModal,
  onOpenSettingsModal,
  onOpenServerDiag,
  onOpenOnboarding,
  onOpenSecurityModal,
  onOpenObservabilityModal,
  onOpenSupplyChainModal,
  onNavigateView,
  onNavigateFilter,
  onResumeAll,
  onPauseAll,
  onClearCompleted,
  onCancelAll,
  onToggleClipboard,
  onToggleFloatingWidget,
  onOpenFolder,
  clipboardMonitoring,
  floatingWidgetVisible,
}) => {
  const { language, setLanguage } = useI18n();
  const [query, setQuery] = useState('');
  const [selectedIndex, setSelectedIndex] = useState(0);
  const inputRef = useRef<HTMLInputElement>(null);
  const listRef = useRef<HTMLDivElement>(null);

  // Focus input on open
  useEffect(() => {
    if (isOpen) {
      setQuery('');
      setSelectedIndex(0);
      setTimeout(() => inputRef.current?.focus(), 50);
    }
  }, [isOpen]);

  // Global actions catalogue
  const actions: CommandPaletteAction[] = useMemo(() => {
    const list: CommandPaletteAction[] = [
      // Downloads Category
      {
        id: 'new-download',
        title: language === 'fr' ? 'Nouveau Téléchargement' : 'New Download',
        subtitle: language === 'fr' ? 'Coller une URL ou un lien Magnet / Torrent' : 'Paste a URL or Magnet / Torrent link',
        category: 'downloads',
        icon: <Plus className="w-4 h-4 text-cyan-400" />,
        shortcut: 'Ctrl+N',
        onSelect: () => {
          onClose();
          onOpenAddModal();
        },
      },
      {
        id: 'batch-add',
        title: language === 'fr' ? 'Importer des URLs en Masse' : 'Batch Import URLs',
        subtitle: language === 'fr' ? 'Ajouter une liste d’URLs ou exporter l’historique' : 'Add URL list or export download history',
        category: 'downloads',
        icon: <Layers className="w-4 h-4 text-purple-400" />,
        onSelect: () => {
          onClose();
          onOpenBatchModal();
        },
      },
      {
        id: 'resume-all',
        title: language === 'fr' ? 'Reprendre Tous les Téléchargements' : 'Resume All Downloads',
        subtitle: language === 'fr' ? 'Relancer tous les téléchargements en attente ou en pause' : 'Start all paused or queued downloads',
        category: 'downloads',
        icon: <Play className="w-4 h-4 text-emerald-400 fill-current" />,
        onSelect: () => {
          onClose();
          onResumeAll();
        },
      },
      {
        id: 'pause-all',
        title: language === 'fr' ? 'Mettre Tous en Pause' : 'Pause All Downloads',
        subtitle: language === 'fr' ? 'Mettre en pause tous les transferts actifs' : 'Pause all active download streams',
        category: 'downloads',
        icon: <Pause className="w-4 h-4 text-amber-400" />,
        onSelect: () => {
          onClose();
          onPauseAll();
        },
      },
      {
        id: 'clear-completed',
        title: language === 'fr' ? 'Nettoyer les Téléchargements Terminés' : 'Clear Completed Downloads',
        subtitle: language === 'fr' ? 'Retirer les fichiers terminés de la liste active' : 'Remove completed items from the list',
        category: 'downloads',
        icon: <CheckCircle2 className="w-4 h-4 text-emerald-400" />,
        onSelect: () => {
          onClose();
          onClearCompleted();
        },
      },
      {
        id: 'cancel-all',
        title: language === 'fr' ? 'Annuler Tous les Téléchargements' : 'Cancel All Downloads',
        subtitle: language === 'fr' ? 'Arrêter et annuler toutes les tâches de la file' : 'Stop and cancel all queue tasks',
        category: 'downloads',
        icon: <Trash2 className="w-4 h-4 text-rose-400" />,
        onSelect: () => {
          onClose();
          onCancelAll();
        },
      },
      {
        id: 'toggle-clipboard',
        title: language === 'fr'
          ? (clipboardMonitoring ? 'Désactiver la Surveillance du Presse-papiers' : 'Activer la Surveillance du Presse-papiers')
          : (clipboardMonitoring ? 'Disable Clipboard Monitor' : 'Enable Clipboard Monitor'),
        subtitle: language === 'fr' ? 'Détection automatique des liens copiés' : 'Auto-detect copied download links',
        category: 'tools',
        badge: clipboardMonitoring ? 'Actif' : 'Inactif',
        icon: <Clipboard className="w-4 h-4 text-cyan-400" />,
        onSelect: () => {
          onClose();
          onToggleClipboard();
        },
      },
      {
        id: 'toggle-widget',
        title: language === 'fr'
          ? (floatingWidgetVisible ? 'Masquer le Mini-Widget Flottant' : 'Afficher le Mini-Widget Flottant')
          : (floatingWidgetVisible ? 'Hide Floating Mini-Widget' : 'Show Floating Mini-Widget'),
        subtitle: language === 'fr' ? 'Jauge de bande passante compacte à l’écran' : 'Compact screen bandwidth HUD overlay',
        category: 'tools',
        badge: floatingWidgetVisible ? 'Visible' : 'Masqué',
        icon: <Radio className="w-4 h-4 text-purple-400" />,
        onSelect: () => {
          onClose();
          onToggleFloatingWidget();
        },
      },
      {
        id: 'first-run-wizard',
        title: language === 'fr' ? 'Assistant de Premier Lancement (Onboarding)' : 'First-Run Setup Wizard',
        subtitle: language === 'fr' ? 'Configurer pas-à-pas les dossiers, flux et extensions' : 'Step-by-step setup for paths, streams and extensions',
        category: 'tools',
        icon: <Sparkles className="w-4 h-4 text-amber-400" />,
        onSelect: () => {
          onClose();
          onOpenOnboarding();
        },
      },
      {
        id: 'security-2fa-mobile',
        title: language === 'fr' ? 'Sécurité & Accès Mobile (2FA, QR Code, API)' : 'Security & Mobile Access (2FA, QR, API)',
        subtitle: language === 'fr' ? 'Double authentification TOTP RFC 6238, appairage PWA smartphone et jetons d’API' : 'RFC 6238 TOTP 2FA, smartphone PWA pairing & scoped API tokens',
        category: 'tools',
        badge: 'v1.24',
        icon: <Activity className="w-4 h-4 text-cyan-400" />,
        onSelect: () => {
          onClose();
          onOpenSecurityModal?.();
        },
      },
      {
        id: 'observability-metrics',
        title: language === 'fr' ? 'Observabilité, Métriques Prometheus & Traces HAR' : 'Observability, Prometheus Metrics & HAR Traces',
        subtitle: language === 'fr' ? 'Sondes de santé hébergeurs, exposition /metrics et paquets expurgés' : 'Live hoster probes, /metrics exporter and sanitized diagnostic',
        category: 'tools',
        badge: 'v1.25',
        icon: <Zap className="w-4 h-4 text-blue-400" />,
        onSelect: () => {
          onClose();
          onOpenObservabilityModal?.();
        },
      },
      {
        id: 'supply-chain-sbom',
        title: language === 'fr' ? 'Chaîne de Confiance Logicielle & SBOM' : 'Software Supply Chain & SBOM',
        subtitle: language === 'fr' ? 'CycloneDX 1.5, Audit CVE cargo-deny, SLSA v1.0 et Authenticode' : 'CycloneDX 1.5, cargo-deny CVE audit, SLSA v1.0 and Authenticode',
        category: 'tools',
        badge: 'v1.26',
        icon: <ShieldCheck className="w-4 h-4 text-emerald-400" />,
        onSelect: () => {
          onClose();
          onOpenSupplyChainModal?.();
        },
      },

      // Navigation Category
      {
        id: 'nav-downloads-all',
        title: language === 'fr' ? 'Vue : Tous les Téléchargements' : 'View: All Downloads',
        category: 'navigation',
        icon: <Layers className="w-4 h-4 text-cyan-400" />,
        onSelect: () => {
          onClose();
          onNavigateView('downloads');
          onNavigateFilter('all');
        },
      },
      {
        id: 'nav-downloads-active',
        title: language === 'fr' ? 'Vue : Téléchargements Actifs' : 'View: Active Downloads',
        category: 'navigation',
        icon: <Zap className="w-4 h-4 text-emerald-400" />,
        onSelect: () => {
          onClose();
          onNavigateView('downloads');
          onNavigateFilter('downloading');
        },
      },
      {
        id: 'nav-downloads-completed',
        title: language === 'fr' ? 'Vue : Téléchargements Terminés' : 'View: Completed Downloads',
        category: 'navigation',
        icon: <CheckCircle2 className="w-4 h-4 text-blue-400" />,
        onSelect: () => {
          onClose();
          onNavigateView('downloads');
          onNavigateFilter('completed');
        },
      },
      {
        id: 'nav-groups',
        title: language === 'fr' ? 'Vue : Groupes & Files d’Attente' : 'View: Groups & Queues',
        subtitle: language === 'fr' ? 'YouTube, Médias, Logiciels & Code, Archives' : 'YouTube, Media, Software, Archives',
        category: 'navigation',
        icon: <FolderKanban className="w-4 h-4 text-rose-400" />,
        onSelect: () => {
          onClose();
          onNavigateView('groups');
        },
      },
      {
        id: 'nav-automation',
        title: language === 'fr' ? 'Vue : Règles & Automatisation' : 'View: Rules & Automation',
        subtitle: language === 'fr' ? 'Dossier surveillé, flux RSS, rclone Cloud Sync' : 'Watched folder, RSS feeds, rclone Cloud Sync',
        category: 'navigation',
        icon: <Sliders className="w-4 h-4 text-purple-400" />,
        onSelect: () => {
          onClose();
          onNavigateView('automation');
        },
      },
      {
        id: 'nav-guide',
        title: language === 'fr' ? 'Guide : Comment ça marche ?' : 'Guide: How It Works',
        subtitle: language === 'fr' ? 'Architecture Rust multi-flux et sécurité' : 'Rust multi-stream architecture and security',
        category: 'navigation',
        icon: <HelpCircle className="w-4 h-4 text-teal-400" />,
        onSelect: () => {
          onClose();
          onNavigateView('guide');
        },
      },
      {
        id: 'nav-roadmap',
        title: language === 'fr' ? 'Roadmap : Feuille de Route Technique' : 'Roadmap: Technical Milestones',
        subtitle: language === 'fr' ? 'Jalons v1.0 à v2.0 (P2P, DoH, LEDBAT)' : 'Milestones v1.0 to v2.0',
        category: 'navigation',
        icon: <Map className="w-4 h-4 text-amber-400" />,
        onSelect: () => {
          onClose();
          onNavigateView('roadmap');
        },
      },

      // Tools Category
      {
        id: 'tool-server-diag',
        title: language === 'fr' ? 'Tableau de Santé des Hébergeurs' : 'Hoster Health Dashboard',
        subtitle: language === 'fr' ? 'Test de latence en direct 🟢🟡🔴 (GDrive, Mega, GoFile, 1fichier...)' : 'Live latency checks 🟢🟡🔴',
        category: 'tools',
        icon: <Activity className="w-4 h-4 text-emerald-400" />,
        onSelect: () => {
          onClose();
          onOpenServerDiag();
        },
      },
      {
        id: 'tool-settings',
        title: language === 'fr' ? 'Paramètres de l’Application' : 'App Settings',
        subtitle: language === 'fr' ? 'Dossier par défaut, limites de vitesse, programmateur' : 'Default folder, speed limits, scheduler',
        category: 'tools',
        shortcut: 'Ctrl+,',
        icon: <Settings className="w-4 h-4 text-slate-400" />,
        onSelect: () => {
          onClose();
          onOpenSettingsModal();
        },
      },
      {
        id: 'toggle-lang',
        title: language === 'fr' ? 'Switch Language to English' : 'Changer la langue en Français',
        subtitle: language === 'fr' ? 'Current: Français' : 'Actuel: English',
        category: 'tools',
        icon: <Languages className="w-4 h-4 text-cyan-400" />,
        onSelect: () => {
          setLanguage(language === 'fr' ? 'en' : 'fr');
          onClose();
        },
      },
    ];

    // Dynamic file searches from downloads
    const fileActions: CommandPaletteAction[] = downloads.map((d) => ({
      id: `file-${d.id}`,
      title: d.file_name,
      subtitle: `${formatBytes(d.downloaded_bytes)} / ${d.total_size ? formatBytes(d.total_size) : '?'} • ${d.url}`,
      category: 'files',
      badge: typeof d.status === 'string' ? d.status : 'failed',
      icon: <FolderOpen className="w-4 h-4 text-cyan-400" />,
      onSelect: () => {
        onClose();
        onOpenFolder(d.dest_path);
      },
    }));

    return [...list, ...fileActions];
  }, [
    language,
    downloads,
    clipboardMonitoring,
    floatingWidgetVisible,
    onClose,
    onOpenAddModal,
    onOpenBatchModal,
    onOpenSettingsModal,
    onOpenServerDiag,
    onOpenOnboarding,
    onNavigateView,
    onNavigateFilter,
    onResumeAll,
    onPauseAll,
    onClearCompleted,
    onCancelAll,
    onToggleClipboard,
    onToggleFloatingWidget,
    onOpenFolder,
    setLanguage,
  ]);

  // Filtered actions based on search query
  const filteredActions = useMemo(() => {
    if (!query.trim()) {
      // Return all non-file actions first, followed by top 4 files
      return actions.filter((a) => a.category !== 'files').concat(actions.filter((a) => a.category === 'files').slice(0, 4));
    }
    const q = query.toLowerCase().trim();
    return actions.filter(
      (a) =>
        a.title.toLowerCase().includes(q) ||
        (a.subtitle && a.subtitle.toLowerCase().includes(q))
    );
  }, [actions, query]);

  // Handle keyboard events (ArrowDown, ArrowUp, Enter, Escape)
  useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (!isOpen) return;

      if (e.key === 'ArrowDown') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev + 1 < filteredActions.length ? prev + 1 : 0));
      } else if (e.key === 'ArrowUp') {
        e.preventDefault();
        setSelectedIndex((prev) => (prev > 0 ? prev - 1 : filteredActions.length - 1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        if (filteredActions[selectedIndex]) {
          filteredActions[selectedIndex].onSelect();
        }
      } else if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };

    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [isOpen, selectedIndex, filteredActions, onClose]);

  // Scroll active item into view
  useEffect(() => {
    const container = listRef.current;
    if (!container) return;
    const activeEl = container.children[selectedIndex] as HTMLElement;
    if (activeEl) {
      activeEl.scrollIntoView({ block: 'nearest' });
    }
  }, [selectedIndex]);

  if (!isOpen) return null;

  return (
    <div
      onClick={onClose}
      className="fixed inset-0 z-50 flex items-start justify-center pt-20 p-4 bg-black/80 backdrop-blur-md animate-in fade-in select-none"
    >
      <div
        onClick={(e) => e.stopPropagation()}
        className="w-full max-w-xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[75vh] animate-in zoom-in-95 duration-150"
      >
        {/* Search Header */}
        <div className="relative flex items-center px-4 border-b border-slate-800 bg-slate-950/70">
          <Search className="w-4 h-4 text-slate-400 absolute left-4" />
          <input
            ref={inputRef}
            type="text"
            value={query}
            onChange={(e) => {
              setQuery(e.target.value);
              setSelectedIndex(0);
            }}
            placeholder={
              language === 'fr'
                ? 'Rechercher une action, un fichier ou une commande...'
                : 'Search actions, files or commands...'
            }
            className="w-full pl-8 pr-16 py-3.5 bg-transparent text-sm text-slate-100 placeholder-slate-500 focus:outline-none font-sans"
          />
          <div className="absolute right-4 flex items-center gap-1 text-[10px] text-slate-500 font-mono">
            <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">Échap</kbd>
          </div>
        </div>

        {/* Results List */}
        <div ref={listRef} className="p-2 overflow-y-auto space-y-1 flex-1">
          {filteredActions.length === 0 ? (
            <div className="p-8 text-center text-slate-500 text-xs">
              <p>{language === 'fr' ? 'Aucune action trouvée.' : 'No actions found.'}</p>
              <p className="text-[11px] text-slate-600 mt-1">
                {language === 'fr' ? 'Essayez des mots-clés comme "télécharger", "pause", "groupe" ou le nom d’un fichier.' : 'Try keywords like "download", "pause", "group" or a filename.'}
              </p>
            </div>
          ) : (
            filteredActions.map((action, idx) => {
              const isSelected = idx === selectedIndex;
              return (
                <div
                  key={action.id}
                  onClick={() => action.onSelect()}
                  onMouseEnter={() => setSelectedIndex(idx)}
                  className={`flex items-center justify-between p-2.5 px-3 rounded-xl cursor-pointer transition-all ${
                    isSelected
                      ? 'bg-cyan-950/60 text-white border border-cyan-500/40 shadow-sm'
                      : 'hover:bg-slate-800/60 text-slate-300 border border-transparent'
                  }`}
                >
                  <div className="flex items-center gap-3 min-w-0">
                    <div
                      className={`p-2 rounded-lg shrink-0 ${
                        isSelected ? 'bg-cyan-500/20 text-cyan-300' : 'bg-slate-800/80 text-slate-400'
                      }`}
                    >
                      {action.icon}
                    </div>
                    <div className="min-w-0">
                      <div className="flex items-center gap-2">
                        <span className="text-xs font-semibold truncate tracking-tight">{action.title}</span>
                        {action.badge && (
                          <span className="text-[9px] px-1.5 py-0.2 rounded-full bg-slate-800 text-cyan-400 border border-slate-700 font-mono">
                            {action.badge}
                          </span>
                        )}
                      </div>
                      {action.subtitle && (
                        <p className="text-[11px] text-slate-400 truncate mt-0.5">{action.subtitle}</p>
                      )}
                    </div>
                  </div>

                  <div className="flex items-center gap-2 shrink-0 ml-3">
                    {action.shortcut && (
                      <kbd className="text-[10px] font-mono px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">
                        {action.shortcut}
                      </kbd>
                    )}
                    {isSelected && <ArrowRight className="w-3.5 h-3.5 text-cyan-400 animate-pulse" />}
                  </div>
                </div>
              );
            })
          )}
        </div>

        {/* Footer shortcuts helper */}
        <div className="p-2.5 px-4 border-t border-slate-800 bg-slate-950/80 flex items-center justify-between text-[11px] text-slate-500 font-mono">
          <div className="flex items-center gap-3">
            <span>↑↓ pour naviguer</span>
            <span>↵ pour exécuter</span>
          </div>
          <span>Hyper Command Palette • v1.23</span>
        </div>
      </div>
    </div>
  );
};
