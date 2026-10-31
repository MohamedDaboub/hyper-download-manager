import React, { useState } from 'react';
import {
  ArrowDownCircle,
  ArrowUpCircle,
  Pause,
  Play,
  Plus,
  Minimize2,
  Maximize2,
  X,
  Radio,
} from 'lucide-react';
import { formatSpeed } from '../../lib/formatters';
import { useI18n } from '../../lib/i18n';

interface FloatingSpeedWidgetProps {
  visible: boolean;
  onClose: () => void;
  totalDownloadSpeed: number;
  totalUploadSpeed: number;
  activeCount: number;
  totalCount: number;
  onPauseAll: () => void;
  onResumeAll: () => void;
  onOpenAddModal: () => void;
}

export const FloatingSpeedWidget: React.FC<FloatingSpeedWidgetProps> = ({
  visible,
  onClose,
  totalDownloadSpeed,
  totalUploadSpeed,
  activeCount,
  totalCount,
  onPauseAll,
  onResumeAll,
  onOpenAddModal,
}) => {
  const { language } = useI18n();
  const [isMinimized, setIsMinimized] = useState(false);

  if (!visible) return null;

  // Render minimized micro-pill HUD
  if (isMinimized) {
    return (
      <div className="fixed bottom-6 right-6 z-40 animate-in fade-in slide-in-from-bottom-2 select-none">
        <div
          onClick={() => setIsMinimized(false)}
          className="flex items-center gap-2.5 px-3 py-1.5 rounded-full bg-slate-950/90 border border-cyan-500/40 shadow-xl shadow-cyan-950/30 backdrop-blur-md hover:border-cyan-400 cursor-pointer transition-all hover:scale-105"
        >
          <span className="w-2 h-2 rounded-full bg-cyan-400 animate-ping" />
          <span className="text-xs font-mono font-bold text-cyan-300">
            {formatSpeed(totalDownloadSpeed)}
          </span>
          <span className="text-[10px] font-mono text-slate-400">
            ({activeCount} {language === 'fr' ? 'actifs' : 'active'})
          </span>
          <button
            onClick={(e) => {
              e.stopPropagation();
              setIsMinimized(false);
            }}
            className="p-1 rounded text-slate-400 hover:text-white"
            title="Agrandir le widget"
          >
            <Maximize2 className="w-3 h-3" />
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="fixed bottom-6 right-6 z-40 animate-in fade-in slide-in-from-bottom-3 select-none">
      <div className="w-64 bg-slate-950/90 border border-slate-800/90 hover:border-slate-700/80 rounded-2xl shadow-2xl backdrop-blur-md p-3.5 space-y-3 transition-all duration-200">
        {/* Header */}
        <div className="flex items-center justify-between pb-2 border-b border-slate-800/80">
          <div className="flex items-center gap-2">
            <div className="p-1.5 rounded-lg bg-cyan-950/80 border border-cyan-500/40 text-cyan-400">
              <Radio className="w-3.5 h-3.5 animate-pulse" />
            </div>
            <div>
              <span className="text-xs font-bold text-white tracking-tight">HUD Débit</span>
              <div className="text-[10px] font-mono text-emerald-400 flex items-center gap-1">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400" />
                <span>
                  {activeCount} {language === 'fr' ? 'actif(s)' : 'active'} / {totalCount}
                </span>
              </div>
            </div>
          </div>

          <div className="flex items-center gap-1">
            <button
              onClick={() => setIsMinimized(true)}
              title={language === 'fr' ? 'Réduire en pilule' : 'Minimize'}
              className="p-1 rounded-md text-slate-400 hover:text-white hover:bg-slate-800/80 transition"
            >
              <Minimize2 className="w-3.5 h-3.5" />
            </button>
            <button
              onClick={onClose}
              title={language === 'fr' ? 'Fermer le widget' : 'Close widget'}
              className="p-1 rounded-md text-slate-400 hover:text-rose-400 hover:bg-slate-800/80 transition"
            >
              <X className="w-3.5 h-3.5" />
            </button>
          </div>
        </div>

        {/* Speed Meters */}
        <div className="grid grid-cols-2 gap-2">
          {/* Download Speed */}
          <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800/60">
            <div className="flex items-center gap-1 text-[10px] text-cyan-400/90 font-medium font-mono">
              <ArrowDownCircle className="w-3 h-3 text-cyan-400" />
              <span>{language === 'fr' ? 'Réception' : 'Download'}</span>
            </div>
            <div className="text-sm font-bold text-cyan-300 font-mono mt-0.5 tracking-tight">
              {formatSpeed(totalDownloadSpeed)}
            </div>
          </div>

          {/* Upload Speed */}
          <div className="p-2.5 rounded-xl bg-slate-900/80 border border-slate-800/60">
            <div className="flex items-center gap-1 text-[10px] text-purple-400/90 font-medium font-mono">
              <ArrowUpCircle className="w-3 h-3 text-purple-400" />
              <span>{language === 'fr' ? 'Émission' : 'Upload'}</span>
            </div>
            <div className="text-sm font-bold text-purple-300 font-mono mt-0.5 tracking-tight">
              {formatSpeed(totalUploadSpeed)}
            </div>
          </div>
        </div>

        {/* Animated mini-wave visualizer */}
        <div className="h-4 flex items-end justify-between gap-1 px-1 opacity-80">
          {[40, 75, 55, 90, 60, 100, 80, 45, 95, 70, 85, 60, 90, 100, 75, 50].map((h, i) => (
            <span
              key={i}
              className={`flex-1 rounded-full ${
                activeCount > 0 ? 'bg-cyan-500/50 animate-pulse' : 'bg-slate-800'
              }`}
              style={{
                height: activeCount > 0 ? `${h}%` : '20%',
                animationDelay: `${i * 80}ms`,
              }}
            />
          ))}
        </div>

        {/* Action Controls */}
        <div className="flex items-center gap-1.5 pt-1 border-t border-slate-800/60">
          {activeCount > 0 ? (
            <button
              onClick={onPauseAll}
              className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-amber-500/15 hover:bg-amber-500/25 text-amber-300 border border-amber-500/30 text-xs font-semibold transition"
            >
              <Pause className="w-3 h-3" />
              <span>Pause</span>
            </button>
          ) : (
            <button
              onClick={onResumeAll}
              className="flex-1 flex items-center justify-center gap-1.5 py-1.5 rounded-lg bg-emerald-500/15 hover:bg-emerald-500/25 text-emerald-300 border border-emerald-500/30 text-xs font-semibold transition"
            >
              <Play className="w-3 h-3 fill-current" />
              <span>{language === 'fr' ? 'Reprendre' : 'Resume'}</span>
            </button>
          )}

          <button
            onClick={onOpenAddModal}
            className="p-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white transition shadow-sm"
            title={language === 'fr' ? 'Nouveau téléchargement' : 'New download'}
          >
            <Plus className="w-4 h-4" />
          </button>
        </div>
      </div>
    </div>
  );
};
