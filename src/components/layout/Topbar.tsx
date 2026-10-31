import React, { useState } from 'react';
import {
  Search,
  Plus,
  Clipboard,
  ClipboardCheck,
  Activity,
  Moon,
  Gauge,
  Square,
  Languages,
  Radio,
  Shield,
  BarChart3,
  ShieldCheck,
} from 'lucide-react';
import { formatSpeed, formatSpeedPerMin } from '../../lib/formatters';
import { useI18n } from '../../lib/i18n';

interface TopbarProps {
  searchQuery: string;
  onSearchChange: (query: string) => void;
  onOpenAddModal: () => void;
  totalSpeed: number;
  activeDownloadsCount: number;
  clipboardMonitoring: boolean;
  onToggleClipboard: () => void;
  scheduleEnabled?: boolean;
  scheduleStartTime?: string;
  scheduleEndTime?: string;
  globalSpeedLimitBytes?: number;
  serverPort?: number;
  serverOnline?: boolean;
  onOpenServerDiag?: () => void;
  onPauseAll?: () => void;
  onOpenCommandPalette?: () => void;
  floatingWidgetVisible?: boolean;
  onToggleFloatingWidget?: () => void;
  onOpenSecurity?: () => void;
  onOpenObservability?: () => void;
  onOpenSupplyChain?: () => void;
}

export const Topbar: React.FC<TopbarProps> = ({
  searchQuery,
  onSearchChange,
  onOpenAddModal,
  totalSpeed,
  activeDownloadsCount,
  clipboardMonitoring,
  onToggleClipboard,
  scheduleEnabled,
  scheduleStartTime,
  scheduleEndTime,
  globalSpeedLimitBytes = 0,
  serverPort = 9654,
  serverOnline = true,
  onOpenServerDiag,
  onPauseAll,
  onOpenCommandPalette,
  floatingWidgetVisible = false,
  onToggleFloatingWidget,
  onOpenSecurity,
  onOpenObservability,
  onOpenSupplyChain,
}) => {
  const { t, language, setLanguage } = useI18n();
  const [speedDisplayMode, setSpeedDisplayMode] = useState<'both' | 'sec' | 'min'>('both');

  const toggleSpeedMode = () => {
    if (speedDisplayMode === 'both') setSpeedDisplayMode('sec');
    else if (speedDisplayMode === 'sec') setSpeedDisplayMode('min');
    else setSpeedDisplayMode('both');
  };

  return (
    <header className="h-16 border-b border-slate-800/80 bg-[#0B0F17]/90 backdrop-blur-md px-4 sm:px-6 flex items-center justify-between gap-3 select-none">
      {/* Left: Search Bar & Command Palette Trigger */}
      <div className="relative w-64 md:w-80 shrink-0">
        <Search className="w-4 h-4 text-slate-400 absolute left-3 top-1/2 -translate-y-1/2" />
        <input
          type="text"
          value={searchQuery}
          onChange={(e) => onSearchChange(e.target.value)}
          placeholder={t('topbar.searchPlaceholder')}
          className="w-full glass-input rounded-xl pl-9 pr-14 py-2 text-xs text-slate-200 placeholder-slate-500 focus:ring-1 focus:ring-cyan-500/50 transition-all shadow-inner"
        />
        {searchQuery ? (
          <button
            onClick={() => onSearchChange('')}
            className="absolute right-3 top-1/2 -translate-y-1/2 text-xs text-slate-400 hover:text-white"
          >
            ×
          </button>
        ) : onOpenCommandPalette ? (
          <button
            type="button"
            onClick={onOpenCommandPalette}
            className="absolute right-2 top-1/2 -translate-y-1/2 px-1.5 py-0.5 rounded-lg bg-slate-800/90 hover:bg-slate-700 text-[10px] text-slate-400 font-mono border border-slate-700/60 flex items-center gap-0.5 cursor-pointer transition hover:text-white"
            title="Ouvrir la palette de commandes (Ctrl+K)"
          >
            <kbd className="font-semibold">Ctrl</kbd>
            <span>+</span>
            <kbd className="font-semibold">K</kbd>
          </button>
        ) : null}
      </div>

      {/* Middle & Right action controls */}
      <div className="flex items-center gap-2.5 overflow-x-auto no-scrollbar py-1">
        {/* Real-time speed indicator (seconds & minutes) */}
        {activeDownloadsCount > 0 && (
          <button
            onClick={toggleSpeedMode}
            title={t('topbar.instantSpeedTitle', {
              speed: formatSpeed(totalSpeed),
              speedMin: formatSpeedPerMin(totalSpeed),
            })}
            className="flex items-center gap-2 px-2.5 py-1.5 rounded-xl bg-slate-900/90 hover:bg-slate-800/90 border border-slate-700/80 text-xs transition-colors cursor-pointer group shrink-0"
          >
            <Activity className="w-3.5 h-3.5 text-cyan-400 group-hover:scale-110 transition-transform animate-pulse" />
            <span className="text-slate-400 hidden sm:inline">{t('common.speed')} :</span>
            {(speedDisplayMode === 'both' || speedDisplayMode === 'sec') && (
              <span className="font-mono font-semibold text-cyan-300">
                {formatSpeed(totalSpeed)}
              </span>
            )}
            {speedDisplayMode === 'both' && (
              <span className="text-slate-600 font-mono">/</span>
            )}
            {(speedDisplayMode === 'both' || speedDisplayMode === 'min') && (
              <span className="font-mono font-semibold text-purple-300">
                {formatSpeedPerMin(totalSpeed)}
              </span>
            )}
            <span className="text-slate-500 text-[10px] pl-0.5">
              {t('topbar.activeCount', {
                count: activeDownloadsCount,
                plural: activeDownloadsCount > 1 ? 's' : '',
              })}
            </span>
          </button>
        )}

        {/* Emergency Stop All Button */}
        {activeDownloadsCount > 0 && onPauseAll && (
          <button
            onClick={onPauseAll}
            title={t('topbar.stopAllTitle')}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-rose-950/70 hover:bg-rose-900 border border-rose-500/40 text-rose-300 hover:text-white text-xs font-semibold transition-all shadow-sm cursor-pointer group active:scale-95 shrink-0"
          >
            <Square className="w-3 h-3 fill-rose-400 group-hover:scale-110 transition-transform" />
            <span className="hidden md:inline">{t('topbar.stopAll', { count: activeDownloadsCount })}</span>
          </button>
        )}

        {/* Speed limiter badge if active */}
        {globalSpeedLimitBytes > 0 && (
          <div
            title={t('topbar.speedLimitTitle', { speed: formatSpeed(globalSpeedLimitBytes) })}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-amber-500/10 border border-amber-500/30 text-amber-300 text-xs font-mono shrink-0"
          >
            <Gauge className="w-3.5 h-3.5 text-amber-400" />
            <span className="hidden lg:inline">{t('topbar.speedLimitMax', { speed: formatSpeed(globalSpeedLimitBytes) })}</span>
          </div>
        )}

        {/* Night / Schedule indicator if enabled */}
        {scheduleEnabled && (
          <div
            title={t('topbar.nightScheduleTitle', {
              start: scheduleStartTime || '02:00',
              end: scheduleEndTime || '06:00',
            })}
            className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl bg-purple-500/10 border border-purple-500/30 text-purple-300 text-xs font-mono shrink-0"
          >
            <Moon className="w-3.5 h-3.5 text-purple-400" />
            <span className="hidden lg:inline">
              {scheduleStartTime || '02:00'} - {scheduleEndTime || '06:00'}
            </span>
          </div>
        )}

        {/* Supervision & Advanced Tools Capsule (HUD, 2FA, Métriques, SBOM) */}
        <div className="flex items-center bg-slate-900/90 border border-slate-800/90 rounded-xl p-0.5 gap-0.5 shadow-sm shrink-0">
          {/* Floating Speed Widget Toggle */}
          {onToggleFloatingWidget && (
            <button
              type="button"
              onClick={onToggleFloatingWidget}
              title={
                language === 'fr'
                  ? (floatingWidgetVisible ? 'Masquer le mini-widget flottant (HUD)' : 'Afficher le mini-widget flottant (HUD)')
                  : (floatingWidgetVisible ? 'Hide floating HUD widget' : 'Show floating HUD widget')
              }
              className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono transition-all cursor-pointer active:scale-95 ${
                floatingWidgetVisible
                  ? 'bg-purple-500/25 text-purple-300 shadow-sm border border-purple-500/40'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/80'
              }`}
            >
              <Radio className={`w-3.5 h-3.5 ${floatingWidgetVisible ? 'text-purple-300' : 'text-purple-400'}`} />
              <span className="hidden xl:inline font-semibold">HUD</span>
            </button>
          )}

          <div className="w-[1px] h-4 bg-slate-800/80 my-auto" />

          {/* Security & Mobile Access Modal Trigger */}
          {onOpenSecurity && (
            <button
              type="button"
              onClick={onOpenSecurity}
              title={language === 'fr' ? 'Sécurité & Accès Mobile (2FA TOTP, QR Code, Tokens API)' : 'Security & Mobile Access (2FA TOTP, QR Code, API Tokens)'}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono text-slate-300 hover:text-cyan-300 hover:bg-slate-800/80 transition-all cursor-pointer active:scale-95 group"
            >
              <Shield className="w-3.5 h-3.5 text-cyan-400 group-hover:scale-110 transition-transform" />
              <span className="hidden xl:inline">2FA/Mobile</span>
            </button>
          )}

          <div className="w-[1px] h-4 bg-slate-800/80 my-auto" />

          {/* Observability & Diagnostic Modal Trigger */}
          {onOpenObservability && (
            <button
              type="button"
              onClick={onOpenObservability}
              title={language === 'fr' ? 'Observabilité & Diagnostics (Santé hébergeurs, Prometheus, HAR)' : 'Observability & Diagnostics (Hosters Health, Prometheus, HAR)'}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono text-slate-300 hover:text-blue-300 hover:bg-slate-800/80 transition-all cursor-pointer active:scale-95 group"
            >
              <BarChart3 className="w-3.5 h-3.5 text-blue-400 group-hover:scale-110 transition-transform" />
              <span className="hidden xl:inline">Métriques</span>
            </button>
          )}

          <div className="w-[1px] h-4 bg-slate-800/80 my-auto" />

          {/* Software Supply Chain & SBOM Modal Trigger */}
          {onOpenSupplyChain && (
            <button
              type="button"
              onClick={onOpenSupplyChain}
              title={language === 'fr' ? 'Chaîne de Confiance & SBOM (CycloneDX 1.5, SLSA v1.0, 0 CVE)' : 'Software Supply Chain & SBOM (CycloneDX 1.5, SLSA v1.0, 0 CVE)'}
              className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg text-xs font-mono text-slate-300 hover:text-emerald-300 hover:bg-slate-800/80 transition-all cursor-pointer active:scale-95 group"
            >
              <ShieldCheck className="w-3.5 h-3.5 text-emerald-400 group-hover:scale-110 transition-transform" />
              <span className="hidden xl:inline">Confiance</span>
            </button>
          )}
        </div>

        {/* Local Capture Server Live Port Indicator */}
        <button
          onClick={onOpenServerDiag}
          title={t('topbar.portTitle', {
            port: serverPort,
            status: serverOnline ? t('topbar.portOpen') : t('topbar.portClosed'),
          })}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-mono transition-all border shrink-0 ${
            serverOnline
              ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300 hover:bg-emerald-500/20 shadow-glow-emerald/10'
              : 'bg-rose-500/10 border-rose-500/30 text-rose-300 hover:bg-rose-500/20'
          }`}
        >
          <span
            className={`w-2 h-2 rounded-full ${
              serverOnline ? 'bg-emerald-400 animate-pulse shadow-[0_0_8px_rgba(52,211,153,0.8)]' : 'bg-rose-400'
            }`}
          />
          <span>Port {serverPort}</span>
          <span className="hidden sm:inline text-[10px] text-emerald-400/80 font-normal">
            {serverOnline ? t('topbar.portOpen') : t('topbar.portClosed')}
          </span>
        </button>

        {/* Clipboard Watcher pill */}
        <button
          onClick={onToggleClipboard}
          title={clipboardMonitoring ? t('topbar.clipboardActiveTitle') : t('topbar.clipboardInactiveTitle')}
          className={`flex items-center gap-1.5 px-2.5 py-1.5 rounded-xl text-xs font-medium transition-all border shrink-0 ${
            clipboardMonitoring
              ? 'bg-cyan-500/10 border-cyan-500/40 text-cyan-300 shadow-glow-cyan/20'
              : 'bg-slate-900/60 border-slate-800 text-slate-400 hover:text-slate-200'
          }`}
        >
          {clipboardMonitoring ? (
            <>
              <ClipboardCheck className="w-3.5 h-3.5 text-cyan-400" />
              <span className="hidden sm:inline">{t('topbar.clipboardOn')}</span>
            </>
          ) : (
            <>
              <Clipboard className="w-3.5 h-3.5" />
              <span className="hidden sm:inline">{t('topbar.clipboardOff')}</span>
            </>
          )}
        </button>

        {/* Language quick switcher */}
        <button
          onClick={() => setLanguage(language === 'fr' ? 'en' : 'fr')}
          title={t('topbar.switchLang')}
          className="flex items-center gap-1 px-2.5 py-1.5 rounded-xl bg-slate-900/80 hover:bg-slate-800 border border-slate-800 text-xs font-mono text-slate-300 hover:text-white transition-all cursor-pointer shadow-sm active:scale-95 shrink-0"
        >
          <Languages className="w-3.5 h-3.5 text-cyan-400" />
          <span className="font-bold text-[11px]">{language === 'fr' ? 'FR' : 'EN'}</span>
        </button>

        {/* Primary Add Download CTA */}
        <button
          onClick={onOpenAddModal}
          className="flex items-center gap-2 px-3.5 py-1.5 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-purple-600 via-indigo-600 to-cyan-500 hover:from-purple-500 hover:to-cyan-400 shadow-glow-accent transition-all active:scale-95 shrink-0"
        >
          <Plus className="w-4 h-4" />
          <span className="font-medium whitespace-nowrap">{t('topbar.newDownload')}</span>
        </button>
      </div>
    </header>
  );
};
