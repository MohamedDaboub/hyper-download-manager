import React, { useState, useEffect } from 'react';
import {
  Activity,
  Zap,
  Play,
  CheckCircle2,
  Wifi,
  Gauge,
  Layers,
  TrendingUp,
  Sparkles,
  RotateCw,
  Copy,
  Check,
  ShieldCheck,
  Globe,
  Sliders,
  ChevronRight,
  Server,
  AlertTriangle,
} from 'lucide-react';
import {
  BenchmarkReport,
  BenchmarkRunOptions,
  BenchmarkProgressEvent,
  AppSettings,
} from '../../types/download';
import { apiRunMultiStreamBenchmark, apiRunNetworkPing, onBenchmarkProgress } from '../../lib/tauri';
import { useI18n } from '../../lib/i18n';

interface NetworkBenchmarkPageProps {
  settings: AppSettings;
  onUpdateSettings: (newSettings: AppSettings) => Promise<void>;
}

export const NetworkBenchmarkPage: React.FC<NetworkBenchmarkPageProps> = ({
  settings,
  onUpdateSettings,
}) => {
  const { t } = useI18n();

  const [isRunning, setIsRunning] = useState(false);
  const [benchmarkMode, setBenchmarkMode] = useState<'standard' | 'quick' | 'extreme' | 'local'>('standard');
  const [customUrl, setCustomUrl] = useState('');
  const [currentPhase, setCurrentPhase] = useState<string>('idle');
  const [activeStepText, setActiveStepText] = useState('');
  const [stepProgressPct, setStepProgressPct] = useState(0);
  const [liveServerName, setLiveServerName] = useState<string | null>(null);
  const [liveSpeed, setLiveSpeed] = useState<number>(0);
  const [report, setReport] = useState<BenchmarkReport | null>(null);
  const [errorMessage, setErrorMessage] = useState<string | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isCopied, setIsCopied] = useState(false);
  const [isApplyingSettings, setIsApplyingSettings] = useState(false);
  const [isPingingOnly, setIsPingingOnly] = useState(false);

  // Subscribe to genuine real-time backend benchmark telemetry events
  useEffect(() => {
    let unlisten: (() => void) | null = null;
    onBenchmarkProgress((evt: BenchmarkProgressEvent) => {
      setCurrentPhase(evt.phase);
      setActiveStepText(evt.message);
      setStepProgressPct(evt.step_progress_pct || 0);
      if (evt.server_name) {
        setLiveServerName(evt.server_name);
      }
      if (typeof evt.live_speed_mb_s === 'number' && evt.live_speed_mb_s >= 0) {
        setLiveSpeed(evt.live_speed_mb_s);
      }
    }).then((fn) => {
      unlisten = fn;
    });

    return () => {
      if (unlisten) unlisten();
    };
  }, []);

  const handleQuickPing = async () => {
    if (isRunning || isPingingOnly) return;
    setIsPingingOnly(true);
    setErrorMessage(null);
    try {
      const ping = await apiRunNetworkPing();
      setReport((prev) =>
        prev
          ? { ...prev, ping }
          : {
              id: 'ping-probe-' + Date.now(),
              timestamp: new Date().toISOString(),
              mode: benchmarkMode,
              ping,
              stream_levels: [],
              concurrency_levels: [],
              peak_speed_mbps: 0,
              peak_speed_mb_s: 0,
              baseline_speed_mb_s: 0,
              speedup_multiplier: 1,
              optimal_streams: settings.default_streams || 8,
              optimal_concurrent_downloads: settings.max_active_downloads || 3,
              connection_tier: t('benchmark.readyBadge') || 'Sonde Latence Uniquement',
              recommendations: [],
              server_used: 'DNS / Anycast RTT',
              is_live_internet: true,
            }
      );
    } catch (err: any) {
      setErrorMessage(typeof err === 'string' ? err : err?.message || 'Erreur test ping');
    } finally {
      setIsPingingOnly(false);
    }
  };

  const handleStartBenchmark = async () => {
    if (isRunning) return;
    setIsRunning(true);
    setErrorMessage(null);
    setCurrentPhase('ping');
    setActiveStepText(t('benchmark.measuringPing') || 'Mesure réelle de la latence & gigue...');
    setStepProgressPct(0);
    setLiveSpeed(0);
    setLiveServerName(null);

    const options: BenchmarkRunOptions = {
      mode: benchmarkMode,
      custom_url: customUrl.trim() ? customUrl.trim() : null,
      max_streams: benchmarkMode === 'extreme' ? 64 : 32,
    };

    try {
      const res = await apiRunMultiStreamBenchmark(options);
      setReport(res);
      setLiveSpeed(res.peak_speed_mb_s);
      setLiveServerName(res.server_used || null);
      setCurrentPhase('completed');
      setStepProgressPct(100);
      setActiveStepText(t('benchmark.completed') || 'Test réel terminé avec succès !');
      setToastMessage(t('benchmark.toastSuccess') || 'Rapport réel généré avec succès.');
      setTimeout(() => setToastMessage(null), 4000);
    } catch (err: any) {
      setCurrentPhase('idle');
      setLiveSpeed(0);
      setErrorMessage(typeof err === 'string' ? err : err?.message || 'Erreur lors du test réseau');
    } finally {
      setIsRunning(false);
    }
  };

  const handleApplyOptimalSettings = async () => {
    if (!report) return;
    setIsApplyingSettings(true);
    try {
      await onUpdateSettings({
        ...settings,
        default_streams: report.optimal_streams,
        max_active_downloads: report.optimal_concurrent_downloads,
      });
      setToastMessage(
        t('benchmark.toastSettingsApplied', {
          streams: report.optimal_streams,
          downloads: report.optimal_concurrent_downloads,
        }) || `Paramètres appliqués : ${report.optimal_streams} flux et ${report.optimal_concurrent_downloads} téléchargements simultanés !`
      );
      setTimeout(() => setToastMessage(null), 5000);
    } catch (e: any) {
      setErrorMessage(e?.message || String(e));
    } finally {
      setIsApplyingSettings(false);
    }
  };

  const handleCopyReport = () => {
    if (!report) return;
    const text = `=== HYPER DOWNLOAD MANAGER - RAPPORT DE BENCHMARK RÉSEAU RÉEL ===
Date: ${new Date(report.timestamp).toLocaleString()}
Serveur testé: ${report.server_used || 'CDN'} ${report.isp_info ? `(${report.isp_info})` : ''}
Catégorie de connexion: ${report.connection_tier}
Latence Moyenne: ${report.ping.avg_latency_ms} ms (Gigue: ${report.ping.jitter_ms} ms, Perte: ${report.ping.packet_loss_pct}%)
Débit Mono-flux (1x): ${report.baseline_speed_mb_s} Mo/s
Débit de Pointe Multi-flux HDM: ${report.peak_speed_mb_s} Mo/s (${report.peak_speed_mbps} Mbps)
Gain Multi-flux: ${report.speedup_multiplier}x
Configuration Optimale: ${report.optimal_streams} flux • ${report.optimal_concurrent_downloads} téléchargements simultanés
Recommandations:
${report.recommendations.map((r) => `- ${r}`).join('\n')}
==================================================================`;

    navigator.clipboard.writeText(text);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2500);
  };

  const currentSpeed = isRunning ? liveSpeed : report?.peak_speed_mb_s || 0;
  // Auto-adapt gauge max scale so both 15 Mo/s VDSL and 300+ Mo/s Multi-Gigabit read clearly
  const maxScaleSpeed =
    currentSpeed > 300 ? 600 : currentSpeed > 150 ? 300 : currentSpeed > 40 ? 150 : 50;
  const needleRotation = Math.min(90, Math.max(-90, -90 + (currentSpeed / maxScaleSpeed) * 180));

  const pingLabel = (ms: number, loss: number) => {
    if (ms <= 0 || loss >= 100) return t('benchmark.offlineStatus') || 'Hors ligne';
    if (ms < 25) return t('benchmark.latencyUltraLow') || 'Ultra Faible';
    if (ms < 60) return t('benchmark.latencyGood') || 'Bonne';
    return t('benchmark.latencyModerate') || 'Modérée';
  };

  return (
    <div className="flex-1 overflow-y-auto px-6 py-6 select-none bg-[#0B0F17]">
      {/* Toast Alert */}
      {toastMessage && (
        <div className="fixed bottom-6 right-6 z-50 flex items-center gap-2.5 px-4 py-2.5 rounded-xl bg-slate-900 border border-cyan-500/40 text-cyan-300 text-xs font-semibold shadow-2xl shadow-cyan-950/60 animate-in fade-in slide-in-from-bottom-2 duration-200">
          <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
          <span>{toastMessage}</span>
        </div>
      )}

      {/* Header Banner */}
      <div className="mb-6 p-6 rounded-2xl glass-card border border-slate-700/80 shadow-glow-accent/10 relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-96 bg-gradient-to-l from-cyan-500/10 via-purple-500/5 to-transparent pointer-events-none" />
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-5">
          <div className="flex items-center gap-4">
            <div className="w-12 h-12 rounded-xl gradient-accent flex items-center justify-center shadow-glow-accent shrink-0">
              <Gauge className="w-6 h-6 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-2.5 flex-wrap">
                <h1 className="text-xl font-bold text-white tracking-tight">
                  {t('benchmark.title') || 'Test de Puissance Réseau & Benchmark Multi-Flux'}
                </h1>
                {report?.connection_tier && (
                  <span className="text-[10px] font-mono uppercase px-2.5 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                    {report.connection_tier}
                  </span>
                )}
                {report?.is_live_internet !== undefined && (
                  <span
                    className={`text-[10px] font-mono uppercase px-2.5 py-0.5 rounded-full border ${
                      report.is_live_internet
                        ? 'bg-emerald-500/15 text-emerald-300 border-emerald-500/30'
                        : 'bg-purple-500/15 text-purple-300 border-purple-500/30'
                    }`}
                  >
                    {report.is_live_internet ? 'Internet Réel (WAN)' : 'Loopback Local'}
                  </span>
                )}
                {isRunning && (
                  <span className="text-[10px] font-mono uppercase px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 animate-pulse">
                    Phase: {currentPhase}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-1 max-w-2xl">
                {t('benchmark.subtitle') ||
                  'Mesurez la vitesse réelle de votre connexion Internet sur de vrais serveurs CDN, comparez l’accélération multi-flux et détectez la saturation.'}
              </p>

              {/* Server & Optional Custom Target URL */}
              <div className="mt-2.5 flex flex-wrap items-center gap-2.5">
                <input
                  type="text"
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  placeholder="URL personnalisée (optionnel, ex: https://proof.ovh.net/files/100Mb.dat)..."
                  disabled={isRunning}
                  className="w-full max-w-sm px-2.5 py-1.5 text-[11px] rounded-lg bg-slate-950/80 border border-slate-800 text-slate-300 placeholder-slate-600 focus:outline-none focus:border-cyan-500/50"
                />
                {(liveServerName || report?.server_used || report?.isp_info) && (
                  <span className="inline-flex items-center gap-1.5 text-[11px] font-mono text-slate-300 bg-slate-900/90 border border-slate-800 px-2.5 py-1 rounded-lg">
                    <Server className="w-3.5 h-3.5 text-cyan-400" />
                    <span>{liveServerName || report?.server_used}</span>
                    {report?.isp_info && (
                      <span className="text-slate-500">({report.isp_info})</span>
                    )}
                  </span>
                )}
              </div>
            </div>
          </div>

          {/* Action & Options Controls */}
          <div className="flex flex-wrap items-center gap-2.5">
            <div className="flex items-center p-0.5 rounded-xl bg-slate-950 border border-slate-800">
              {(
                [
                  { id: 'standard', label: 'Standard (1-32 flux)' },
                  { id: 'quick', label: 'Rapide' },
                  { id: 'extreme', label: 'Extrême (64 flux)' },
                  { id: 'local', label: 'Moteur Loopback' },
                ] as const
              ).map((m) => (
                <button
                  key={m.id}
                  onClick={() => setBenchmarkMode(m.id)}
                  disabled={isRunning}
                  className={`px-3 py-1.5 rounded-lg text-xs font-semibold transition-all cursor-pointer ${
                    benchmarkMode === m.id
                      ? 'bg-gradient-to-r from-purple-600 to-cyan-500 text-white shadow-sm'
                      : 'text-slate-400 hover:text-slate-200'
                  }`}
                >
                  {m.label}
                </button>
              ))}
            </div>

            <button
              onClick={handleQuickPing}
              disabled={isRunning || isPingingOnly}
              className="flex items-center gap-1.5 px-3.5 py-2.5 rounded-xl bg-slate-900 hover:bg-slate-800 border border-slate-700 text-xs font-semibold text-slate-300 hover:text-white transition cursor-pointer disabled:opacity-50"
              title="Mesurer uniquement la latence RTT"
            >
              <Wifi className={`w-3.5 h-3.5 text-emerald-400 ${isPingingOnly ? 'animate-pulse' : ''}`} />
              <span>{isPingingOnly ? 'Ping...' : 'Ping seul'}</span>
            </button>

            <button
              onClick={handleStartBenchmark}
              disabled={isRunning}
              className={`flex items-center gap-2 px-5 py-2.5 rounded-xl text-xs font-bold text-white transition-all cursor-pointer shadow-glow-accent active:scale-95 ${
                isRunning
                  ? 'bg-slate-800 text-slate-400 cursor-not-allowed border border-slate-700'
                  : 'bg-gradient-to-r from-cyan-500 via-indigo-600 to-purple-600 hover:from-cyan-400 hover:to-purple-500 hover:shadow-cyan-500/25'
              }`}
            >
              {isRunning ? (
                <>
                  <RotateCw className="w-4 h-4 animate-spin text-cyan-400" />
                  <span>{activeStepText || 'Test réel en cours...'}</span>
                </>
              ) : (
                <>
                  <Play className="w-4 h-4 fill-white" />
                  <span>{t('benchmark.btnStart') || 'Lancer le Test Réseau'}</span>
                </>
              )}
            </button>
          </div>
        </div>

        {/* Live phase progress bar */}
        {isRunning && (
          <div className="mt-4 pt-3 border-t border-slate-800/80">
            <div className="flex items-center justify-between text-[11px] font-mono text-cyan-300 mb-1.5">
              <span>{activeStepText}</span>
              <span>{stepProgressPct.toFixed(0)}%</span>
            </div>
            <div className="w-full h-1.5 bg-slate-950 rounded-full overflow-hidden border border-slate-800">
              <div
                className="h-full bg-gradient-to-r from-cyan-400 via-indigo-500 to-purple-500 transition-all duration-150"
                style={{ width: `${Math.min(100, Math.max(4, stepProgressPct))}%` }}
              />
            </div>
          </div>
        )}
      </div>

      {/* Explicit Error Alert */}
      {errorMessage && (
        <div className="mb-6 p-4 rounded-xl bg-rose-950/30 border border-rose-500/40 flex items-center gap-3 text-xs text-rose-300">
          <AlertTriangle className="w-5 h-5 text-rose-400 shrink-0" />
          <div className="flex-1">{errorMessage}</div>
        </div>
      )}

      {/* Ready prompt if no benchmark has been run yet */}
      {!report && !isRunning && (
        <div className="mb-6 p-10 rounded-2xl glass-card border border-slate-800/90 text-center">
          <div className="w-14 h-14 rounded-2xl bg-cyan-500/10 border border-cyan-500/30 flex items-center justify-center mx-auto mb-4">
            <Activity className="w-7 h-7 text-cyan-400" />
          </div>
          <h2 className="text-base font-bold text-white mb-1.5">
            {t('benchmark.readyTitle') || 'Aucune mesure factice — Prêt pour un test Internet réel'}
          </h2>
          <p className="text-xs text-slate-400 max-w-lg mx-auto mb-5">
            {t('benchmark.readyDesc') ||
              'Cliquez sur « Lancer le Test Réseau » pour mesurer votre véritable bande passante sur OVH / Cloudflare CDN en temps réel (1 à 32 flux TCP parallèles et concurrence).'}
          </p>
          <button
            onClick={handleStartBenchmark}
            className="inline-flex items-center gap-2 px-6 py-2.5 rounded-xl bg-gradient-to-r from-cyan-500 via-indigo-600 to-purple-600 hover:from-cyan-400 hover:to-purple-500 text-white text-xs font-bold shadow-glow-accent transition cursor-pointer"
          >
            <Play className="w-4 h-4 fill-white" />
            <span>{t('benchmark.btnStart') || 'Lancer le Test Réseau'}</span>
          </button>
        </div>
      )}

      {/* Main Grid: Live Speedometer & Key Metrics */}
      {(report || isRunning) && (
        <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
          {/* Speedometer Card */}
          <div className="lg:col-span-1 glass-card rounded-2xl border border-slate-800 p-6 flex flex-col items-center justify-between relative overflow-hidden">
            <div className="w-full flex items-center justify-between text-xs text-slate-400 font-medium mb-2">
              <span className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-slate-400">
                <Activity className="w-3.5 h-3.5 text-cyan-400" />
                <span>{t('benchmark.liveSpeedometer') || 'Télémétrie Débit'}</span>
              </span>
              <span className="font-mono text-[10px] text-cyan-300">
                {isRunning ? 'MESURE EN DIRECT...' : 'MESURE RÉELLE'}
              </span>
            </div>

            {/* SVG Animated Speedometer Gauge */}
            <div className="relative w-56 h-32 my-2 flex items-center justify-center">
              <svg viewBox="0 0 200 110" className="w-full h-full overflow-visible">
                <defs>
                  <linearGradient id="gaugeGradient" x1="0%" y1="0%" x2="100%" y2="0%">
                    <stop offset="0%" stopColor="#06b6d4" />
                    <stop offset="50%" stopColor="#6366f1" />
                    <stop offset="100%" stopColor="#a855f7" />
                  </linearGradient>
                </defs>
                <path
                  d="M 20 100 A 80 80 0 0 1 180 100"
                  fill="none"
                  stroke="#1e293b"
                  strokeWidth="14"
                  strokeLinecap="round"
                />
                <path
                  d="M 20 100 A 80 80 0 0 1 180 100"
                  fill="none"
                  stroke="url(#gaugeGradient)"
                  strokeWidth="14"
                  strokeLinecap="round"
                  strokeDasharray="251.2"
                  strokeDashoffset={251.2 - (Math.min(currentSpeed, maxScaleSpeed) / maxScaleSpeed) * 251.2}
                  className="transition-all duration-150 ease-out"
                />
                <g
                  style={{
                    transform: `rotate(${needleRotation}deg)`,
                    transformOrigin: '100px 100px',
                    transition: 'transform 150ms ease-out',
                  }}
                >
                  <line x1="100" y1="100" x2="100" y2="30" stroke="#f8fafc" strokeWidth="3" strokeLinecap="round" />
                  <circle cx="100" cy="100" r="6" fill="#38bdf8" />
                </g>
              </svg>
            </div>

            {/* Digital Output readout */}
            <div className="text-center mt-1">
              <div className="text-3xl font-black text-white font-mono tracking-tight flex items-baseline justify-center gap-1.5">
                <span>{currentSpeed.toFixed(2)}</span>
                <span className="text-sm font-semibold text-cyan-400">Mo/s</span>
              </div>
              <div className="text-xs text-slate-400 font-mono mt-0.5">
                {(currentSpeed * 8).toFixed(1)} Mbps (Mégabits/s)
              </div>
            </div>

            <div className="w-full mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400 font-mono">
              <span>0 Mo/s</span>
              <span className="text-slate-500 font-bold">{Math.round(maxScaleSpeed / 2)} Mo/s</span>
              <span className="text-purple-400 font-bold">{maxScaleSpeed}+ Mo/s</span>
            </div>
          </div>

          {/* 4 Summary Score Cards */}
          <div className="lg:col-span-2 grid grid-cols-2 sm:grid-cols-4 gap-4">
            {/* Latence (Ping) */}
            <div className="glass-card rounded-2xl border border-slate-800 p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-semibold">{t('benchmark.ping') || 'Latence (RTT)'}</span>
                <Wifi className="w-4 h-4 text-emerald-400" />
              </div>
              <div>
                <div className="text-2xl font-black text-emerald-400 font-mono">
                  {report ? report.ping.avg_latency_ms.toFixed(1) : '--'}
                  <span className="text-xs font-normal text-emerald-300 ml-1">ms</span>
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  Gigue : {report ? report.ping.jitter_ms.toFixed(1) : '--'} ms • {report ? report.ping.packet_loss_pct.toFixed(0) : 0}% perte
                </p>
              </div>
              <div className="mt-2 text-[10px] px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 font-semibold inline-block w-fit">
                {report ? pingLabel(report.ping.avg_latency_ms, report.ping.packet_loss_pct) : '...'}
              </div>
            </div>

            {/* Débit Mono-flux (Navigateur) */}
            <div className="glass-card rounded-2xl border border-slate-800 p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-semibold">{t('benchmark.baselineSpeed') || 'Mono-Flux (1x)'}</span>
                <Globe className="w-4 h-4 text-slate-400" />
              </div>
              <div>
                <div className="text-2xl font-black text-slate-300 font-mono">
                  {report ? report.baseline_speed_mb_s.toFixed(2) : '--'}
                  <span className="text-xs font-normal text-slate-400 ml-1">Mo/s</span>
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  1 connexion TCP (style navigateur)
                </p>
              </div>
              <div className="mt-2 text-[10px] px-2 py-0.5 rounded bg-slate-800 text-slate-400 font-semibold inline-block w-fit">
                Base 1x
              </div>
            </div>

            {/* Débit de Pointe Multi-flux HDM */}
            <div className="glass-card rounded-2xl border border-cyan-500/30 shadow-glow-cyan/10 p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-semibold text-cyan-300">{t('benchmark.peakSpeed') || 'Pic Multi-Flux'}</span>
                <Zap className="w-4 h-4 text-cyan-400" />
              </div>
              <div>
                <div className="text-2xl font-black text-cyan-300 font-mono">
                  {report ? report.peak_speed_mb_s.toFixed(2) : liveSpeed.toFixed(2)}
                  <span className="text-xs font-normal text-cyan-400 ml-1">Mo/s</span>
                </div>
                <p className="text-[10px] text-cyan-400/80 mt-1 font-mono">
                  {report ? report.peak_speed_mbps.toFixed(1) : (liveSpeed * 8).toFixed(1)} Mbps
                </p>
              </div>
              <div className="mt-2 text-[10px] px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-bold inline-block w-fit">
                {report ? `${report.speedup_multiplier.toFixed(1)}x plus rapide` : 'En direct'}
              </div>
            </div>

            {/* Flux Optimaux HDM */}
            <div className="glass-card rounded-2xl border border-purple-500/30 p-4 flex flex-col justify-between">
              <div className="flex items-center justify-between text-slate-400 mb-2">
                <span className="text-xs font-semibold text-purple-300">{t('benchmark.optimalStreams') || 'Réglage Optimal'}</span>
                <Sliders className="w-4 h-4 text-purple-400" />
              </div>
              <div>
                <div className="text-2xl font-black text-purple-300 font-mono">
                  {report?.optimal_streams || '--'}
                  <span className="text-xs font-normal text-purple-400 ml-1">flux</span>
                </div>
                <p className="text-[10px] text-slate-400 mt-1">
                  + {report?.optimal_concurrent_downloads || '--'} téléchargements max
                </p>
              </div>
              <div className="mt-2 text-[10px] px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 font-semibold inline-block w-fit">
                Calibrage mesuré
              </div>
            </div>
          </div>
        </div>
      )}

      {/* Section 1: Multi-Stream Scalability */}
      {report && report.stream_levels.length > 0 && (
        <div className="glass-card rounded-2xl border border-slate-800 p-6 mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-800/80">
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Layers className="w-4 h-4 text-cyan-400" />
                <span>{t('benchmark.streamComparisonTitle') || 'Scalabilité Multi-Flux (Impact du nombre de flux)'}</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {t('benchmark.streamComparisonSubtitle') ||
                  'Visualisez le débit réel obtenu en découpant le téléchargement en 1, 4, 8, 16 ou 32 flux parallèles.'}
              </p>
            </div>

            <div className="text-xs font-mono text-cyan-400 font-semibold">
              Gain Max : +{Math.max(0, (report.speedup_multiplier - 1) * 100).toFixed(0)}%
            </div>
          </div>

          <div className="space-y-3.5">
            {report.stream_levels.map((lvl) => {
              const isOptimal = lvl.streams === report.optimal_streams;
              const maxStreamSpeed = Math.max(...report.stream_levels.map((l) => l.speed_mb_s), 0.1);
              const pctFill = Math.min(100, Math.max(6, (lvl.speed_mb_s / maxStreamSpeed) * 100));

              return (
                <div
                  key={lvl.streams}
                  className={`p-3 rounded-xl border transition-all ${
                    isOptimal
                      ? 'bg-gradient-to-r from-cyan-950/40 via-purple-950/30 to-slate-900 border-cyan-500/40 shadow-glow-cyan/15 ring-1 ring-cyan-500/20'
                      : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                  }`}
                >
                  <div className="flex items-center justify-between text-xs mb-1.5 font-mono flex-wrap gap-2">
                    <div className="flex items-center gap-2">
                      <span
                        className={`px-2 py-0.5 rounded-md font-bold text-[11px] ${
                          lvl.streams === 1
                            ? 'bg-slate-800 text-slate-300'
                            : isOptimal
                            ? 'bg-cyan-500 text-slate-950'
                            : 'bg-slate-800 text-cyan-300'
                        }`}
                      >
                        {lvl.streams} {lvl.streams === 1 ? 'flux (Navigateur classique)' : 'flux TCP simultanés'}
                      </span>
                      {isOptimal && (
                        <span className="flex items-center gap-1 text-[10px] font-semibold text-cyan-300 bg-cyan-500/15 border border-cyan-500/30 px-2 py-0.5 rounded-full">
                          <Sparkles className="w-3 h-3 text-cyan-400" />
                          <span>OPTIMAL HDM</span>
                        </span>
                      )}
                      <span className="text-[10px] text-slate-500">
                        ({(lvl.transferred_bytes / (1024 * 1024)).toFixed(1)} Mo en {(lvl.duration_ms / 1000).toFixed(2)}s)
                      </span>
                    </div>

                    <div className="flex items-center gap-3">
                      <span className="text-slate-400 text-[11px]">{lvl.speed_mbps.toFixed(1)} Mbps</span>
                      <span className="text-sm font-bold text-white">{lvl.speed_mb_s.toFixed(2)} Mo/s</span>
                      <span
                        className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                          lvl.streams === 1
                            ? 'bg-slate-800 text-slate-400'
                            : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                        }`}
                      >
                        {lvl.streams === 1
                          ? '1.0x Base'
                          : `+${lvl.speedup_pct.toFixed(0)}% (${(
                              lvl.speed_mb_s / (report.baseline_speed_mb_s || 0.01)
                            ).toFixed(1)}x)`}
                      </span>
                    </div>
                  </div>

                  <div className="w-full bg-slate-950 rounded-full h-2 overflow-hidden border border-slate-800/80">
                    <div
                      className={`h-full rounded-full transition-all duration-700 ${
                        lvl.streams === 1
                          ? 'bg-slate-600'
                          : isOptimal
                          ? 'bg-gradient-to-r from-cyan-400 via-indigo-500 to-purple-500'
                          : 'bg-gradient-to-r from-cyan-500 to-indigo-500'
                      }`}
                      style={{ width: `${pctFill}%` }}
                    />
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Section 2: Concurrency Scaling */}
      {report && report.concurrency_levels.length > 0 && (
        <div className="glass-card rounded-2xl border border-slate-800 p-6 mb-6">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-800/80">
            <div>
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <TrendingUp className="w-4 h-4 text-purple-400" />
                <span>{t('benchmark.concurrencyTitle') || 'Montée en Charge Simultanée (Augmentation des Téléchargements)'}</span>
              </h2>
              <p className="text-xs text-slate-400 mt-0.5">
                {t('benchmark.concurrencySubtitle') ||
                  'Ce test évalue comment votre connexion réagit quand vous lancez 1, 2, 4 ou 8 téléchargements en même temps.'}
              </p>
            </div>

            <div className="text-[11px] font-mono text-purple-300 font-semibold px-2.5 py-1 rounded-lg bg-purple-500/10 border border-purple-500/20">
              Saturation détectée à{' '}
              {report.concurrency_levels.find((c) => c.saturation_reached)?.concurrent_downloads || 8} téléchargements
            </div>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
            {report.concurrency_levels.map((lvl) => {
              const isBestSlot = lvl.concurrent_downloads === report.optimal_concurrent_downloads;
              return (
                <div
                  key={lvl.concurrent_downloads}
                  className={`p-4 rounded-xl border flex flex-col justify-between transition-all ${
                    isBestSlot
                      ? 'bg-gradient-to-b from-purple-950/40 via-slate-900 to-slate-950 border-purple-500/50 shadow-glow-purple/20 ring-1 ring-purple-500/30'
                      : lvl.saturation_reached
                      ? 'bg-slate-900/40 border-slate-800/80'
                      : 'bg-slate-900/60 border-slate-800'
                  }`}
                >
                  <div>
                    <div className="flex items-center justify-between text-xs mb-2">
                      <span className="font-bold text-white font-mono">
                        {lvl.concurrent_downloads}{' '}
                        {lvl.concurrent_downloads === 1 ? 'Téléchargement' : 'Téléchargements'}
                      </span>
                      {isBestSlot && (
                        <span className="text-[10px] font-bold text-purple-300 bg-purple-500/20 px-2 py-0.5 rounded-full border border-purple-500/30">
                          Optimum
                        </span>
                      )}
                      {lvl.saturation_reached && !isBestSlot && (
                        <span className="text-[10px] text-amber-400 bg-amber-500/10 px-2 py-0.5 rounded border border-amber-500/30">
                          Saturation
                        </span>
                      )}
                    </div>

                    <div className="text-xl font-black text-white font-mono mt-1">
                      {lvl.total_speed_mb_s.toFixed(2)}{' '}
                      <span className="text-xs text-cyan-400 font-semibold">Mo/s</span>
                    </div>
                    <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                      Total : {lvl.total_speed_mbps.toFixed(1)} Mbps
                    </div>
                  </div>

                  <div className="mt-3 pt-3 border-t border-slate-800/80 text-[10px] text-slate-400 flex items-center justify-between">
                    <span>Moyenne / fichier :</span>
                    <span className="font-mono font-semibold text-slate-300">
                      {lvl.avg_speed_per_download_mb_s.toFixed(2)} Mo/s
                    </span>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}

      {/* Section 3: Smart Tuning & One-Click Apply */}
      {report && report.recommendations.length > 0 && (
        <div className="glass-card rounded-2xl border border-slate-800 p-6 mb-6 bg-gradient-to-r from-slate-900 via-indigo-950/30 to-slate-900">
          <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
            <div className="space-y-2 max-w-3xl">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <ShieldCheck className="w-5 h-5 text-emerald-400" />
                <span>{t('benchmark.recommendationTitle') || 'Recommandation de Calibrage Intelligent HDM'}</span>
              </h2>
              <div className="space-y-1.5 text-xs text-slate-300">
                {report.recommendations.map((rec, idx) => (
                  <div key={idx} className="flex items-start gap-2">
                    <ChevronRight className="w-4 h-4 text-cyan-400 shrink-0 mt-0.5" />
                    <span>{rec}</span>
                  </div>
                ))}
              </div>
            </div>

            <div className="flex flex-col sm:flex-row items-center gap-3 shrink-0">
              <button
                onClick={handleCopyReport}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-4 py-2.5 rounded-xl bg-slate-800/80 hover:bg-slate-800 text-xs font-semibold text-slate-300 hover:text-white border border-slate-700 transition-all cursor-pointer"
              >
                {isCopied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                <span>{isCopied ? 'Rapport Copié !' : 'Copier le Rapport'}</span>
              </button>

              <button
                onClick={handleApplyOptimalSettings}
                disabled={isApplyingSettings}
                className="w-full sm:w-auto flex items-center justify-center gap-2 px-5 py-2.5 rounded-xl bg-gradient-to-r from-emerald-600 to-teal-500 hover:from-emerald-500 hover:to-teal-400 text-white text-xs font-bold transition-all shadow-glow-accent cursor-pointer active:scale-95"
              >
                <Zap className="w-4 h-4 fill-white" />
                <span>
                  {isApplyingSettings
                    ? 'Application...'
                    : `Appliquer ${report.optimal_streams} flux & ${report.optimal_concurrent_downloads} slots`}
                </span>
              </button>
            </div>
          </div>
        </div>
      )}

      {/* Section 4: Detailed Network Ping & DNS Endpoints Probe */}
      {report && report.ping.targets.length > 0 && (
        <div className="glass-card rounded-2xl border border-slate-800 p-6">
          <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-800/80">
            <h2 className="text-sm font-bold text-white flex items-center gap-2">
              <Globe className="w-4 h-4 text-cyan-400" />
              <span>{t('benchmark.pingTargetsTitle') || 'Sondes Anycast & Stabilité Réseau (RTT)'}</span>
            </h2>
            <span className="text-[11px] text-slate-400 font-mono">
              Moyenne : <strong className="text-emerald-400">{report.ping.avg_latency_ms} ms</strong>
            </span>
          </div>

          <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
            {report.ping.targets.map((tgt, idx) => {
              const isOk = tgt.status === 'ok';
              return (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-slate-900/70 border border-slate-800/80 flex items-center justify-between text-xs"
                >
                  <div className="min-w-0 pr-2">
                    <div className="font-semibold text-slate-200 truncate">{tgt.name}</div>
                    <div className="text-[10px] font-mono text-slate-500 truncate">{tgt.host}</div>
                  </div>
                  <div className="text-right shrink-0">
                    <div className={`font-mono font-bold ${isOk ? 'text-emerald-400' : 'text-rose-400'}`}>
                      {isOk ? `${tgt.latency_ms} ms` : 'N/A'}
                    </div>
                    <div className={`text-[9px] uppercase font-bold ${isOk ? 'text-emerald-500/80' : 'text-rose-500/80'}`}>
                      {isOk ? 'OK' : 'OFFLINE'}
                    </div>
                  </div>
                </div>
              );
            })}
          </div>
        </div>
      )}
    </div>
  );
};
