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
  onNavigateView: (view: 'downloads' | 'groups' | 'automation' | 'guide' | 'roadmap' | 'benchmark') => void;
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
  const { t, language, setLanguage } = useI18n();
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
        title: t('commandPalette.titleNewDownload'),
        subtitle: t('commandPalette.subNewDownload'),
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
        title: t('commandPalette.titleBatchAdd'),
        subtitle: t('commandPalette.subBatchAdd'),
        category: 'downloads',
        icon: <Layers className="w-4 h-4 text-purple-400" />,
        onSelect: () => {
          onClose();
          onOpenBatchModal();
        },
      },
      {
        id: 'resume-all',
        title: t('commandPalette.titleResumeAll'),
        subtitle: t('commandPalette.subResumeAll'),
        category: 'downloads',
        icon: <Play className="w-4 h-4 text-emerald-400 fill-current" />,
        onSelect: () => {
          onClose();
          onResumeAll();
        },
      },
      {
        id: 'pause-all',
        title: t('commandPalette.titlePauseAll'),
        subtitle: t('commandPalette.subPauseAll'),
        category: 'downloads',
        icon: <Pause className="w-4 h-4 text-amber-400" />,
        onSelect: () => {
          onClose();
          onPauseAll();
        },
      },
      {
        id: 'clear-completed',
        title: t('commandPalette.titleClearCompleted'),
        subtitle: t('commandPalette.subClearCompleted'),
        category: 'downloads',
        icon: <CheckCircle2 className="w-4 h-4 text-emerald-400" />,
        onSelect: () => {
          onClose();
          onClearCompleted();
        },
      },
      {
        id: 'cancel-all',
        title: t('commandPalette.titleCancelAll'),
        subtitle: t('commandPalette.subCancelAll'),
        category: 'downloads',
        icon: <Trash2 className="w-4 h-4 text-rose-400" />,
        onSelect: () => {
          onClose();
          onCancelAll();
        },
      },
      {
        id: 'toggle-clipboard',
        title: clipboardMonitoring
          ? t('commandPalette.titleDisableClipboard')
          : t('commandPalette.titleEnableClipboard'),
        subtitle: t('commandPalette.subClipboard'),
        category: 'tools',
        badge: clipboardMonitoring
          ? t('commandPalette.badgeActive')
          : t('commandPalette.badgeInactive'),
        icon: <Clipboard className="w-4 h-4 text-cyan-400" />,
        onSelect: () => {
          onClose();
          onToggleClipboard();
        },
      },
      {
        id: 'toggle-widget',
        title: floatingWidgetVisible
          ? t('commandPalette.titleHideWidget')
          : t('commandPalette.titleShowWidget'),
        subtitle: t('commandPalette.subWidget'),
        category: 'tools',
        badge: floatingWidgetVisible
          ? t('commandPalette.badgeVisible')
          : t('commandPalette.badgeHidden'),
        icon: <Radio className="w-4 h-4 text-purple-400" />,
        onSelect: () => {
          onClose();
          onToggleFloatingWidget();
        },
      },
      {
        id: 'first-run-wizard',
        title: t('commandPalette.titleWizard'),
        subtitle: t('commandPalette.subWizard'),
        category: 'tools',
        icon: <Sparkles className="w-4 h-4 text-amber-400" />,
        onSelect: () => {
          onClose();
          onOpenOnboarding();
        },
      },
      {
        id: 'security-2fa-mobile',
        title: t('commandPalette.titleSecurity'),
        subtitle: t('commandPalette.subSecurity'),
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
        title: t('commandPalette.titleObservability'),
        subtitle: t('commandPalette.subObservability'),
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
        title: t('commandPalette.titleSupplyChain'),
        subtitle: t('commandPalette.subSupplyChain'),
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
        title: t('commandPalette.titleNavAll'),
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
        title: t('commandPalette.titleNavActive'),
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
        title: t('commandPalette.titleNavCompleted'),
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
        title: t('commandPalette.titleNavGroups'),
        subtitle: t('commandPalette.subNavGroups'),
        category: 'navigation',
        icon: <FolderKanban className="w-4 h-4 text-rose-400" />,
        onSelect: () => {
          onClose();
          onNavigateView('groups');
        },
      },
      {
        id: 'nav-automation',
        title: t('commandPalette.titleNavAutomation'),
        subtitle: t('commandPalette.subNavAutomation'),
        category: 'navigation',
        icon: <Sliders className="w-4 h-4 text-purple-400" />,
        onSelect: () => {
          onClose();
          onNavigateView('automation');
        },
      },
      {
        id: 'nav-benchmark',
        title: t('nav.benchmark') || 'Test Réseau & Benchmark',
        subtitle: t('benchmark.subtitleShort') || 'Mesurer la vitesse de ligne et l’accélération multi-flux',
        category: 'navigation',
        badge: 'v1.27',
        icon: <Activity className="w-4 h-4 text-cyan-400" />,
        onSelect: () => {
          onClose();
          onNavigateView('benchmark');
        },
      },
      {
        id: 'nav-guide',
        title: t('commandPalette.titleNavGuide'),
        subtitle: t('commandPalette.subNavGuide'),
        category: 'navigation',
        icon: <HelpCircle className="w-4 h-4 text-teal-400" />,
        onSelect: () => {
          onClose();
          onNavigateView('guide');
        },
      },
      {
        id: 'nav-roadmap',
        title: t('commandPalette.titleNavRoadmap'),
        subtitle: t('commandPalette.subNavRoadmap'),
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
        title: t('commandPalette.titleToolHealth'),
        subtitle: t('commandPalette.subToolHealth'),
        category: 'tools',
        icon: <Activity className="w-4 h-4 text-emerald-400" />,
        onSelect: () => {
          onClose();
          onOpenServerDiag();
        },
      },
      {
        id: 'tool-settings',
        title: t('commandPalette.titleToolSettings'),
        subtitle: t('commandPalette.subToolSettings'),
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
        title:
          language === 'fr'
            ? 'Passer en English / العربية'
            : language === 'en'
            ? 'Switch to العربية / Français'
            : language === 'ar'
            ? 'تغيير اللغة إلى Français / English'
            : 'Cambiar idioma',
        subtitle: t('commandPalette.currentLang', {
          lang:
            language === 'fr'
              ? 'Français 🇫🇷'
              : language === 'en'
              ? 'English 🇬🇧'
              : language === 'ar'
              ? 'العربية 🇸🇦'
              : 'Español 🇪🇸',
        }),
        category: 'tools',
        icon: <Languages className="w-4 h-4 text-cyan-400" />,
        onSelect: () => {
          setLanguage(language === 'fr' ? 'en' : language === 'en' ? 'ar' : language === 'ar' ? 'es' : 'fr');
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
            placeholder={t('commandPalette.placeholder')}
            className="w-full pl-8 pr-16 py-3.5 bg-transparent text-sm text-slate-100 placeholder-slate-500 focus:outline-none font-sans"
          />
          <div className="absolute right-4 flex items-center gap-1 text-[10px] text-slate-500 font-mono">
            <kbd className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 border border-slate-700">{t('commandPalette.esc')}</kbd>
          </div>
        </div>

        {/* Results List */}
        <div ref={listRef} className="p-2 overflow-y-auto space-y-1 flex-1">
          {filteredActions.length === 0 ? (
            <div className="p-8 text-center text-slate-500 text-xs">
              <p>{t('commandPalette.noActions')}</p>
              <p className="text-[11px] text-slate-600 mt-1">
                {t('commandPalette.tryKeywords')}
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
            <span>{t('commandPalette.navigateHelper')}</span>
            <span>{t('commandPalette.executeHelper')}</span>
          </div>
          <span>{t('commandPalette.footerVersion')}</span>
        </div>
      </div>
    </div>
  );
};
