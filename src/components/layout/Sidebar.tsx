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
} from 'lucide-react';
import { DownloadItem } from '../../types/download';
import { formatSpeed } from '../../lib/formatters';

export type CategoryFilter = 'all' | 'downloading' | 'paused' | 'completed' | 'failed';

interface SidebarProps {
  currentFilter: CategoryFilter;
  onSelectFilter: (filter: CategoryFilter) => void;
  downloads: DownloadItem[];
  onOpenSettings: () => void;
  serverOnline: boolean;
  clipboardEnabled: boolean;
}

export const Sidebar: React.FC<SidebarProps> = ({
  currentFilter,
  onSelectFilter,
  downloads,
  onOpenSettings,
  serverOnline,
  clipboardEnabled,
}) => {
  const counts = {
    all: downloads.length,
    downloading: downloads.filter((d) => d.status === 'downloading' || d.status === 'queued' || d.status === 'verifying_sha256').length,
    paused: downloads.filter((d) => d.status === 'paused' || d.status === 'idle').length,
    completed: downloads.filter((d) => d.status === 'completed').length,
    failed: downloads.filter((d) => typeof d.status === 'object' && 'failed' in d.status).length,
  };

  const totalSpeed = downloads.reduce((acc, d) => (d.status === 'downloading' ? acc + (d.speed || 0) : acc), 0);

  const navItems: { id: CategoryFilter; label: string; icon: React.ReactNode; count: number; colorClass: string }[] = [
    { id: 'all', label: 'Tous', icon: <Download className="w-4 h-4" />, count: counts.all, colorClass: 'text-slate-300' },
    { id: 'downloading', label: 'En cours', icon: <ArrowDownCircle className="w-4 h-4" />, count: counts.downloading, colorClass: 'text-cyan-400' },
    { id: 'paused', label: 'En pause', icon: <PauseCircle className="w-4 h-4" />, count: counts.paused, colorClass: 'text-amber-400' },
    { id: 'completed', label: 'Terminés', icon: <CheckCircle2 className="w-4 h-4" />, count: counts.completed, colorClass: 'text-emerald-400' },
    { id: 'failed', label: 'Échecs', icon: <AlertCircle className="w-4 h-4" />, count: counts.failed, colorClass: 'text-rose-400' },
  ];

  return (
    <aside className="w-64 flex flex-col justify-between border-r border-slate-800/80 bg-[#0B0F17]/95 p-4 select-none">
      <div>
        {/* Brand Logo */}
        <div className="flex items-center gap-3 px-2 py-3 mb-6">
          <div className="w-9 h-9 rounded-xl gradient-accent flex items-center justify-center shadow-glow-accent">
            <Zap className="w-5 h-5 text-white" />
          </div>
          <div>
            <h1 className="text-base font-bold tracking-wider gradient-text uppercase">
              Hyper DM
            </h1>
            <p className="text-[10px] text-slate-400 font-mono tracking-tight">
              High Performance Engine
            </p>
          </div>
        </div>

        {/* Navigation Categories */}
        <nav className="space-y-1.5">
          {navItems.map((item) => {
            const active = currentFilter === item.id;
            return (
              <button
                key={item.id}
                onClick={() => onSelectFilter(item.id)}
                className={`w-full flex items-center justify-between px-3 py-2.5 rounded-lg text-sm font-medium transition-all ${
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
                    className={`text-xs px-2 py-0.5 rounded-full font-mono ${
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
        </nav>
      </div>

      {/* Bottom Status & Settings */}
      <div className="space-y-3 pt-4 border-t border-slate-800/80">
        {/* Real-time aggregate bandwidth widget */}
        {counts.downloading > 0 && (
          <div className="glass-card rounded-lg p-3 border border-cyan-500/20 shadow-glow-cyan/10">
            <div className="flex items-center justify-between text-xs text-slate-400 mb-1">
              <span className="flex items-center gap-1.5">
                <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
                <span>Débit global</span>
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
              <span>Capture locale</span>
            </span>
            <span className={`font-mono text-[10px] ${serverOnline ? 'text-emerald-400' : 'text-slate-500'}`}>
              {serverOnline ? ':9654' : 'Désactivé'}
            </span>
          </div>

          {clipboardEnabled && (
            <div className="flex items-center justify-between py-1 px-2 rounded bg-slate-900/60 border border-slate-800/60 text-cyan-400">
              <span className="flex items-center gap-1.5">
                <ClipboardCheck className="w-3.5 h-3.5 text-cyan-400" />
                <span>Presse-papiers</span>
              </span>
              <span className="font-mono text-[10px]">Actif</span>
            </div>
          )}
        </div>

        {/* Settings button */}
        <button
          onClick={onOpenSettings}
          className="w-full flex items-center justify-center gap-2 px-3 py-2 rounded-lg text-xs font-medium text-slate-300 hover:text-white bg-slate-800/40 hover:bg-slate-800/80 transition-colors border border-slate-700/40"
        >
          <Settings className="w-4 h-4 text-purple-400" />
          <span>Paramètres & Intégrations</span>
        </button>
      </div>
    </aside>
  );
};
