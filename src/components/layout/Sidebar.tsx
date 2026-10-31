import React from 'react';
import {
  Download,
  ArrowDownCircle,
  PauseCircle,
  CheckCircle2,
  AlertCircle,
  Settings,
  Radio,
  ClipboardCheck,
  Zap,
  BookOpen,
  Compass,
  Workflow,
  FolderKanban,
  Languages,
} from 'lucide-react';
import { DownloadItem } from '../../types/download';
import { formatSpeed } from '../../lib/formatters';
import { useI18n } from '../../lib/i18n';

export type CategoryFilter = 'all' | 'downloading' | 'paused' | 'completed' | 'failed';
export type ActiveView = 'downloads' | 'guide' | 'roadmap' | 'automation' | 'groups';

interface SidebarProps {
  activeView: ActiveView;
  onSelectView: (view: ActiveView) => void;
  currentFilter: CategoryFilter;
  onSelectFilter: (filter: CategoryFilter) => void;
  downloads: DownloadItem[];
  onOpenSettings: () => void;
  serverOnline: boolean;
  clipboardEnabled: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  activeView,
  onSelectView,
  currentFilter,
  onSelectFilter,
  downloads,
  onOpenSettings,
  serverOnline,
  clipboardEnabled,
}) => {
  const { t, language, setLanguage } = useI18n();
  const counts = {
    all: downloads.length,
    downloading: downloads.filter((d) => d.status === 'downloading' || d.status === 'queued' || d.status === 'verifying_sha256').length,
    paused: downloads.filter((d) => d.status === 'paused' || d.status === 'idle').length,
    completed: downloads.filter((d) => d.status === 'completed').length,
    failed: downloads.filter((d) => typeof d.status === 'object' && 'failed' in d.status).length,
  };

  const totalSpeed = downloads.reduce((acc, d) => (d.status === 'downloading' ? acc + (d.speed || 0) : acc), 0);

  const navItems: { id: CategoryFilter; label: string; icon: React.ReactNode; count: number; colorClass: string }[] = [
    { id: 'all', label: t('nav.all'), icon: <Download className="w-4 h-4" />, count: counts.all, colorClass: 'text-slate-300' },
    { id: 'downloading', label: t('nav.downloading'), icon: <ArrowDownCircle className="w-4 h-4" />, count: counts.downloading, colorClass: 'text-cyan-400' },
    { id: 'paused', label: t('nav.paused'), icon: <PauseCircle className="w-4 h-4" />, count: counts.paused, colorClass: 'text-amber-400' },
    { id: 'completed', label: t('nav.completed'), icon: <CheckCircle2 className="w-4 h-4" />, count: counts.completed, colorClass: 'text-emerald-400' },
    { id: 'failed', label: t('nav.failed'), icon: <AlertCircle className="w-4 h-4" />, count: counts.failed, colorClass: 'text-rose-400' },
  ];

  return (
    <aside className="w-64 flex flex-col justify-between border-r border-slate-800/80 bg-[#0B0F17]/95 p-4 select-none">
      <div>
        {/* Brand Logo */}
        <div
          onClick={() => onSelectView('downloads')}
          className="flex items-center gap-3 px-2 py-3 mb-5 cursor-pointer group"
        >
          <div className="w-9 h-9 rounded-xl gradient-accent flex items-center justify-center shadow-glow-accent group-hover:scale-105 transition-transform">
            <Zap className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-wider gradient-text uppercase">
              {t('nav.brandTitle')}
            </h1>
            <p className="text-[10px] text-slate-400 font-mono tracking-tight">
              {t('nav.brandSubtitle')}
            </p>
          </div>
        </div>

        {/* Section: Téléchargements */}
        <div className="mb-4">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 px-3 mb-2 font-mono">
            {t('nav.sectionDownloads')}
          </div>
          <nav className="space-y-1">
            {navItems.map((item) => {
              const active = activeView === 'downloads' && currentFilter === item.id;
              return (
                <button
                  key={item.id}
                  onClick={() => {
                    onSelectView('downloads');
                    onSelectFilter(item.id);
                  }}
                  className={`w-full flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                    active
                      ? 'bg-slate-800/90 text-white border border-cyan-500/30 shadow-glow-cyan/20'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
                  }`}
                >
                  <div className="flex items-center gap-2.5">
                    <span className={active ? 'text-cyan-400' : item.colorClass}>
                      {item.icon}
                    </span>
                    <span>{item.label}</span>
                  </div>
                  {item.count > 0 && (
                    <span
                      className={`text-[11px] px-2 py-0.2 rounded-full font-mono ${
                        active
                          ? 'bg-cyan-500/20 text-cyan-300 font-semibold border border-cyan-500/30'
                          : 'bg-slate-800/80 text-slate-400'
                      }`}
                    >
                      {item.count}
                    </span>
                  )}
                </button>
              );
            })}

            <button
              onClick={() => onSelectView('groups')}
              className={`w-full mt-2 flex items-center justify-between px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                activeView === 'groups'
                  ? 'bg-slate-800/90 text-white border border-cyan-500/30 shadow-glow-cyan/20'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
            >
              <div className="flex items-center gap-2.5">
                <FolderKanban className={`w-4 h-4 ${activeView === 'groups' ? 'text-rose-400' : 'text-rose-400'}`} />
                <span>{t('nav.groups')}</span>
              </div>
              <span className="text-[10px] px-1.5 py-0.5 rounded bg-rose-500/20 text-rose-300 font-mono font-semibold">
                YouTube
              </span>
            </button>
          </nav>
        </div>

        {/* Section: Découvrir & Comprendre */}
        <div className="pt-2 border-t border-slate-800/60">
          <div className="text-[10px] font-bold uppercase tracking-wider text-slate-500 px-3 mb-2 font-mono">
            {t('nav.sectionDiscover')}
          </div>
          <nav className="space-y-1">
            <button
              onClick={() => onSelectView('guide')}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                activeView === 'guide'
                  ? 'bg-slate-800/90 text-white border border-cyan-500/30 shadow-glow-cyan/20'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
            >
              <BookOpen className={`w-4 h-4 ${activeView === 'guide' ? 'text-cyan-400' : 'text-purple-400'}`} />
              <span>{t('nav.howItWorks')}</span>
            </button>

            <button
              onClick={() => onSelectView('roadmap')}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                activeView === 'roadmap'
                  ? 'bg-slate-800/90 text-white border border-cyan-500/30 shadow-glow-cyan/20'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
            >
              <Compass className={`w-4 h-4 ${activeView === 'roadmap' ? 'text-cyan-400' : 'text-blue-400'}`} />
              <span>{t('nav.roadmap')}</span>
            </button>

            <button
              onClick={() => onSelectView('automation')}
              className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-lg text-xs font-medium transition-all ${
                activeView === 'automation'
                  ? 'bg-slate-800/90 text-white border border-cyan-500/30 shadow-glow-cyan/20'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
            >
              <Workflow className={`w-4 h-4 ${activeView === 'automation' ? 'text-cyan-400' : 'text-amber-400'}`} />
              <span>{t('nav.automation') || 'Automatisation'}</span>
            </button>
          </nav>
        </div>
      </div>

      {/* Bottom Status & Settings */}
      <div className="space-y-3 pt-3 border-t border-slate-800/80">
        {/* Real-time aggregate bandwidth widget */}
        {counts.downloading > 0 && (
          <div className="glass-card rounded-lg p-3 border border-cyan-500/20 shadow-glow-cyan/10">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
                <span>{t('nav.globalSpeed')}</span>
              </span>
              <span className="text-cyan-400 font-mono font-bold">
                {formatSpeed(totalSpeed)}
              </span>
            </div>
            <div className="w-full bg-slate-900 rounded-full h-1 overflow-hidden">
              <div className="bg-gradient-to-r from-purple-500 to-cyan-400 h-1 w-full animate-pulse" />
            </div>
          </div>
        )}

        {/* Feature status indicators */}
        <div className="px-1 space-y-1.5 text-[11px] text-slate-400">
          <div className="flex items-center justify-between py-1 px-2 rounded bg-slate-900/60 border border-slate-800/60">
            <span className="flex items-center gap-1.5">
              <Radio className={`w-3.5 h-3.5 ${serverOnline ? 'text-emerald-400' : 'text-slate-500'}`} />
              <span>{t('nav.localCapture')}</span>
            </span>
            <span className={`font-mono text-[10px] ${serverOnline ? 'text-emerald-400' : 'text-slate-500'}`}>
              {serverOnline ? ':9654' : t('common.inactive')}
            </span>
          </div>

          {clipboardEnabled && (
            <div className="flex items-center justify-between py-1 px-2 rounded bg-slate-900/60 border border-slate-800/60 text-cyan-400">
              <span className="flex items-center gap-1.5">
                <ClipboardCheck className="w-3.5 h-3.5 text-cyan-400" />
                <span>{t('nav.clipboard')}</span>
              </span>
              <span className="font-mono text-[10px]">{t('common.active')}</span>
            </div>
          )}
        </div>

        {/* Settings button */}
        <button
          onClick={onOpenSettings}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:text-white bg-slate-800/40 hover:bg-slate-800/80 transition-colors border border-slate-700/40 cursor-pointer"
        >
          <Settings className="w-4 h-4 text-purple-400" />
          <span>{t('nav.settingsAndIntegrations')}</span>
        </button>

        {/* Global Multi-Language Switcher (Expandable: FR, EN, ES...) */}
        <div className="pt-1">
          <div className="flex items-center justify-between p-1 rounded-xl bg-slate-900/90 border border-slate-800/90 shadow-sm">
            <div className="flex items-center gap-1.5 px-2 text-slate-400">
              <Languages className="w-3.5 h-3.5 text-cyan-400" />
              <span className="text-[11px] font-medium hidden sm:inline">{t('common.language')}</span>
            </div>
            <div className="flex items-center gap-1 bg-slate-950/80 p-0.5 rounded-lg border border-slate-800/60">
              {[
                { code: 'fr', label: 'FR', flag: '🇫🇷', title: 'Français' },
                { code: 'en', label: 'EN', flag: '🇬🇧', title: 'English' },
                { code: 'es', label: 'ES', flag: '🇪🇸', title: 'Español' },
              ].map((item) => (
                <button
                  key={item.code}
                  type="button"
                  onClick={() => setLanguage(item.code as any)}
                  title={item.title}
                  className={`px-2 py-1 rounded-md text-[10px] font-mono font-bold transition-all cursor-pointer ${
                    language === item.code
                      ? 'bg-gradient-to-r from-purple-600 to-cyan-500 text-white shadow-md shadow-cyan-950/50 scale-105'
                      : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
                  }`}
                >
                  <span className="mr-0.5">{item.flag}</span>
                  <span>{item.label}</span>
                </button>
              ))}
            </div>
          </div>
        </div>
      </div>
    </aside>
  );
};
