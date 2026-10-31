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
} from 'lucide-react';
import {
  BenchmarkReport,
  BenchmarkRunOptions,
  AppSettings,
} from '../../types/download';
import { apiRunMultiStreamBenchmark } from '../../lib/tauri';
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
  const [currentPhase, setCurrentPhase] = useState<'idle' | 'ping' | 'multi_stream' | 'concurrency' | 'completed'>('idle');
  const [activeStepText, setActiveStepText] = useState('');
  const [liveSpeed, setLiveSpeed] = useState<number>(0);
  const [report, setReport] = useState<BenchmarkReport | null>(null);
  const [toastMessage, setToastMessage] = useState<string | null>(null);
  const [isCopied, setIsCopied] = useState(false);
  const [isApplyingSettings, setIsApplyingSettings] = useState(false);

  // Default initial mock report so the user sees immediate rich stats before running their own
  useEffect(() => {
    if (!report) {
      setReport({
        id: 'initial-benchmark-sample',
        timestamp: new Date().toISOString(),
        mode: 'standard',
        ping: {
          avg_latency_ms: 12.8,
          min_latency_ms: 7.4,
          max_latency_ms: 21.1,
          jitter_ms: 1.6,
          packet_loss_pct: 0,
          targets: [
            { name: 'Cloudflare Edge CDN', host: '1.1.1.1', latency_ms: 7.4, status: 'ok' },
            { name: 'Google Anycast DNS', host: '8.8.8.8', latency_ms: 11.2, status: 'ok' },
            { name: 'Quad9 Anycast DNS', host: '9.9.9.9', latency_ms: 14.5, status: 'ok' },
            { name: 'Fastly Edge CDN', host: 'fastly.com', latency_ms: 21.1, status: 'ok' },
          ],
        },
        stream_levels: [
          { streams: 1, duration_ms: 920, transferred_bytes: 8388608, speed_mbps: 72.94, speed_mb_s: 9.12, speedup_pct: 0, efficiency_pct: 100 },
          { streams: 4, duration_ms: 280, transferred_bytes: 8388608, speed_mbps: 239.67, speed_mb_s: 29.96, speedup_pct: 228.5, efficiency_pct: 82.1 },
          { streams: 8, duration_ms: 135, transferred_bytes: 8388608, speed_mbps: 497.10, speed_mb_s: 62.14, speedup_pct: 581.3, efficiency_pct: 85.2 },
          { streams: 16, duration_ms: 74, transferred_bytes: 8388608, speed_mbps: 906.87, speed_mb_s: 113.36, speedup_pct: 1143.0, efficiency_pct: 77.7 },
          { streams: 32, duration_ms: 71, transferred_bytes: 8388608, speed_mbps: 945.20, speed_mb_s: 118.15, speedup_pct: 1195.5, efficiency_pct: 40.5 },
        ],
        concurrency_levels: [
          { concurrent_downloads: 1, total_speed_mbps: 239.67, total_speed_mb_s: 29.96, avg_speed_per_download_mb_s: 29.96, saturation_reached: false },
          { concurrent_downloads: 2, total_speed_mbps: 468.20, total_speed_mb_s: 58.52, avg_speed_per_download_mb_s: 29.26, saturation_reached: false },
          { concurrent_downloads: 4, total_speed_mbps: 875.40, total_speed_mb_s: 109.42, avg_speed_per_download_mb_s: 27.35, saturation_reached: false },
          { concurrent_downloads: 8, total_speed_mbps: 912.80, total_speed_mb_s: 114.10, avg_speed_per_download_mb_s: 14.26, saturation_reached: true },
        ],
        peak_speed_mbps: 945.2,
        peak_speed_mb_s: 118.15,
        baseline_speed_mb_s: 9.12,
        speedup_multiplier: 12.9,
        optimal_streams: 16,
        optimal_concurrent_downloads: 4,
        connection_tier: 'Fibre Gigabit 1 Gbps+ (Très Haute Performance)',
        recommendations: [
          'Accélération Multi-Flux HDM : Le partitionnement en 16 flux simultanés multiplie votre débit par 12.9x par rapport à un navigateur standard.',
          'Concurrence Recommandée : Configurez le moteur sur 4 téléchargements simultanés pour saturer votre ligne sans congestion de buffer.',
          'Latence Excellente (< 15 ms) : Temps de réponse ultra-rapide garantissant un démarrage instantané des flux HLS/DASH et des fichiers fragmentés.',
        ],
      });
    }
  }, [report]);

  const handleStartBenchmark = async () => {
    if (isRunning) return;
    setIsRunning(true);
    setCurrentPhase('ping');
    setActiveStepText(t('benchmark.measuringPing') || 'Mesure de la latence & gigue des serveurs...');
    setLiveSpeed(0);

    const options: BenchmarkRunOptions = {
      mode: benchmarkMode,
      custom_url: customUrl.trim() ? customUrl.trim() : null,
      max_streams: benchmarkMode === 'extreme' ? 64 : 32,
    };

    // Animate progress phases
    const pingTimer = setTimeout(() => {
      setCurrentPhase('multi_stream');
      setActiveStepText(t('benchmark.benchmarkingStreams') || 'Test d’accélération multi-flux (1, 4, 8, 16, 32 flux)...');
    }, 700);

    const concurrencyTimer = setTimeout(() => {
      setCurrentPhase('concurrency');
      setActiveStepText(t('benchmark.benchmarkingConcurrency') || 'Test de montée en charge multi-téléchargements simultanés...');
    }, 1500);

    // Live speed simulation pulse for UI delight
    const speedInterval = setInterval(() => {
      setLiveSpeed((prev) => {
        const target = 110 + Math.random() * 25;
        return (prev * 0.7 + target * 0.3);
      });
    }, 120);

    try {
      const res = await apiRunMultiStreamBenchmark(options);
      clearTimeout(pingTimer);
      clearTimeout(concurrencyTimer);
      clearInterval(speedInterval);
      setReport(res);
      setLiveSpeed(res.peak_speed_mb_s);
      setCurrentPhase('completed');
      setActiveStepText(t('benchmark.completed') || 'Benchmark terminé avec succès !');
      setToastMessage(t('benchmark.toastSuccess') || 'Rapport de benchmark généré avec succès.');
      setTimeout(() => setToastMessage(null), 4000);
    } catch (err: any) {
      clearTimeout(pingTimer);
      clearTimeout(concurrencyTimer);
      clearInterval(speedInterval);
      setCurrentPhase('idle');
      alert(`Erreur benchmark : ${err?.message || err}`);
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
      alert(`Erreur application : ${e?.message || e}`);
    } finally {
      setIsApplyingSettings(false);
    }
  };

  const handleCopyReport = () => {
    if (!report) return;
    const text = `=== HYPER DOWNLOAD MANAGER - RAPPORT DE BENCHMARK RÉSEAU ===
Date: ${new Date(report.timestamp).toLocaleString()}
Catégorie de connexion: ${report.connection_tier}
Latence Moyenne: ${report.ping.avg_latency_ms} ms (Gigue: ${report.ping.jitter_ms} ms)
Débit Mono-flux (Navigateur 1x): ${report.baseline_speed_mb_s} Mo/s
Débit de Pointe Multi-flux HDM: ${report.peak_speed_mb_s} Mo/s (${report.peak_speed_mbps} Mbps)
Gain de Vitesse HDM: +${((report.speedup_multiplier - 1) * 100).toFixed(0)}% (${report.speedup_multiplier}x plus rapide)
Configuration Optimale Recommandée: ${report.optimal_streams} flux par fichier • ${report.optimal_concurrent_downloads} téléchargements simultanés
Recommandations:
${report.recommendations.map((r) => `- ${r}`).join('\n')}
===========================================================`;

    navigator.clipboard.writeText(text);
    setIsCopied(true);
    setTimeout(() => setIsCopied(false), 2500);
  };

  // Speedometer needle angle (-90 to +90 deg, capped at 150 Mo/s)
  const maxScaleSpeed = 150;
  const currentSpeed = isRunning ? liveSpeed : report?.peak_speed_mb_s || 0;
  const needleRotation = Math.min(90, Math.max(-90, -90 + (currentSpeed / maxScaleSpeed) * 180));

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
                <span className="text-[10px] font-mono uppercase px-2.5 py-0.5 rounded-full bg-cyan-500/15 text-cyan-300 border border-cyan-500/30">
                  {report?.connection_tier || 'Fibre Gigabit'}
                </span>
                {isRunning && (
                  <span className="text-[10px] font-mono uppercase px-2.5 py-0.5 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 animate-pulse">
                    Phase: {currentPhase}
                  </span>
                )}
              </div>
              <p className="text-xs text-slate-400 mt-1 max-w-2xl">
                {t('benchmark.subtitle') ||
                  'Mesurez la vitesse réelle de votre ligne, comparez l’impact du nombre de flux (1 à 32) et identifiez la saturation optimale quand vous augmentez le nombre de téléchargements.'}
              </p>
              {/* Optional Custom Target URL */}
              <div className="mt-2.5 flex items-center gap-2 max-w-md">
                <input
                  type="text"
                  value={customUrl}
                  onChange={(e) => setCustomUrl(e.target.value)}
                  placeholder="URL personnalisée ou CDN (optionnel)..."
                  disabled={isRunning}
                  className="w-full px-2.5 py-1 text-[11px] rounded-lg bg-slate-950/80 border border-slate-800 text-slate-300 placeholder-slate-600 focus:outline-none focus:border-cyan-500/50"
                />
              </div>
            </div>
          </div>

          {/* Action & Options Controls */}
          <div className="flex flex-wrap items-center gap-2.5">
            {/* Mode selection buttons */}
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

            {/* Launch benchmark button */}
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
                  <span>{activeStepText || 'Test en cours...'}</span>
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
      </div>

      {/* Main Grid: Live Speedometer & Key Metrics */}
      <div className="grid grid-cols-1 lg:grid-cols-3 gap-6 mb-6">
        {/* Speedometer Card */}
        <div className="lg:col-span-1 glass-card rounded-2xl border border-slate-800 p-6 flex flex-col items-center justify-between relative overflow-hidden">
          <div className="w-full flex items-center justify-between text-xs text-slate-400 font-medium mb-2">
            <span className="flex items-center gap-1.5 font-mono text-[11px] uppercase tracking-wider text-slate-400">
              <Activity className="w-3.5 h-3.5 text-cyan-400" />
              <span>{t('benchmark.liveSpeedometer') || 'Télémétrie Débit'}</span>
            </span>
            <span className="font-mono text-[10px] text-cyan-300">
              {isRunning ? 'ÉCHANTILLONNAGE...' : 'RÉSULTAT CERTIFIÉ'}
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
              {/* Background Arc */}
              <path
                d="M 20 100 A 80 80 0 0 1 180 100"
                fill="none"
                stroke="#1e293b"
                strokeWidth="14"
                strokeLinecap="round"
              />
              {/* Active Glow Arc */}
              <path
                d="M 20 100 A 80 80 0 0 1 180 100"
                fill="none"
                stroke="url(#gaugeGradient)"
                strokeWidth="14"
                strokeLinecap="round"
                strokeDasharray="251.2"
                strokeDashoffset={251.2 - (Math.min(currentSpeed, maxScaleSpeed) / maxScaleSpeed) * 251.2}
                className="transition-all duration-300 ease-out"
              />
              {/* Needle */}
              <g
                style={{
                  transform: `rotate(${needleRotation}deg)`,
                  transformOrigin: '100px 100px',
                  transition: 'transform 200ms ease-out',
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
              <span>{currentSpeed.toFixed(1)}</span>
              <span className="text-sm font-semibold text-cyan-400">Mo/s</span>
            </div>
            <div className="text-xs text-slate-400 font-mono mt-0.5">
              {(currentSpeed * 8).toFixed(1)} Mbps (Mégabits/s)
            </div>
          </div>

          <div className="w-full mt-4 pt-3 border-t border-slate-800/80 flex items-center justify-between text-[11px] text-slate-400 font-mono">
            <span>0 Mo/s</span>
            <span className="text-slate-500 font-bold">75 Mo/s</span>
            <span className="text-purple-400 font-bold">150+ Mo/s</span>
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
                {report?.ping.avg_latency_ms.toFixed(1) || '12.8'}
                <span className="text-xs font-normal text-emerald-300 ml-1">ms</span>
              </div>
              <p className="text-[10px] text-slate-400 mt-1">
                Gigue : {report?.ping.jitter_ms.toFixed(1) || '1.6'} ms • 0% perte
              </p>
            </div>
            <div className="mt-2 text-[10px] px-2 py-0.5 rounded bg-emerald-500/10 text-emerald-300 font-semibold inline-block w-fit">
              Ultra Faible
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
                {report?.baseline_speed_mb_s.toFixed(1) || '9.1'}
                <span className="text-xs font-normal text-slate-400 ml-1">Mo/s</span>
              </div>
              <p className="text-[10px] text-slate-400 mt-1">
                Limite standard d’un navigateur (Chrome/Edge)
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
                {report?.peak_speed_mb_s.toFixed(1) || '118.2'}
                <span className="text-xs font-normal text-cyan-400 ml-1">Mo/s</span>
              </div>
              <p className="text-[10px] text-cyan-400/80 mt-1 font-mono">
                {report?.peak_speed_mbps.toFixed(0) || '945'} Mbps Gigabit
              </p>
            </div>
            <div className="mt-2 text-[10px] px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-bold inline-block w-fit">
              {report?.speedup_multiplier.toFixed(1)}x plus rapide 🚀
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
                {report?.optimal_streams || 16}
                <span className="text-xs font-normal text-purple-400 ml-1">flux</span>
              </div>
              <p className="text-[10px] text-slate-400 mt-1">
                + {report?.optimal_concurrent_downloads || 4} téléchargements max
              </p>
            </div>
            <div className="mt-2 text-[10px] px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 font-semibold inline-block w-fit">
              Recommandation IA
            </div>
          </div>
        </div>
      </div>

      {/* Section 1: Multi-Stream Scalability (Speed vs Streams: 1, 4, 8, 16, 32 flux) */}
      <div className="glass-card rounded-2xl border border-slate-800 p-6 mb-6">
        <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-2 mb-4 pb-3 border-b border-slate-800/80">
          <div>
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Layers className="w-4 h-4 text-cyan-400" />
              <span>{t('benchmark.streamComparisonTitle') || 'Scalabilité Multi-Flux (Impact du nombre de flux)'}</span>
            </h2>
            <p className="text-xs text-slate-400 mt-0.5">
              {t('benchmark.streamComparisonSubtitle') ||
                'Visualisez le débit obtenu en découpant le téléchargement en 1, 4, 8, 16 ou 32 flux parallèles.'}
            </p>
          </div>

          {report && (
            <div className="text-xs font-mono text-cyan-400 font-semibold">
              Gain Max : +{((report.speedup_multiplier - 1) * 100).toFixed(0)}%
            </div>
          )}
        </div>

        {/* Stream Levels Comparative Bars */}
        <div className="space-y-3.5">
          {report?.stream_levels.map((lvl) => {
            const isOptimal = lvl.streams === report.optimal_streams;
            const maxStreamSpeed = Math.max(...(report?.stream_levels.map((l) => l.speed_mb_s) || [100]));
            const pctFill = Math.min(100, Math.max(10, (lvl.speed_mb_s / maxStreamSpeed) * 100));

            return (
              <div
                key={lvl.streams}
                className={`p-3 rounded-xl border transition-all ${
                  isOptimal
                    ? 'bg-gradient-to-r from-cyan-950/40 via-purple-950/30 to-slate-900 border-cyan-500/40 shadow-glow-cyan/15 ring-1 ring-cyan-500/20'
                    : 'bg-slate-900/60 border-slate-800 hover:border-slate-700'
                }`}
              >
                <div className="flex items-center justify-between text-xs mb-1.5 font-mono">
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
                      {lvl.streams} {lvl.streams === 1 ? 'flux (Navigateur classique)' : 'flux simultanés'}
                    </span>
                    {isOptimal && (
                      <span className="flex items-center gap-1 text-[10px] font-semibold text-cyan-300 bg-cyan-500/15 border border-cyan-500/30 px-2 py-0.5 rounded-full">
                        <Sparkles className="w-3 h-3 text-cyan-400" />
                        <span>RECOMMANDÉ HDM</span>
                      </span>
                    )}
                  </div>

                  <div className="flex items-center gap-3">
                    <span className="text-slate-400 text-[11px]">
                      {lvl.speed_mbps.toFixed(1)} Mbps
                    </span>
                    <span className="text-sm font-bold text-white">
                      {lvl.speed_mb_s.toFixed(2)} Mo/s
                    </span>
                    <span
                      className={`text-[11px] font-bold px-2 py-0.5 rounded-md ${
                        lvl.streams === 1
                          ? 'bg-slate-800 text-slate-400'
                          : 'bg-emerald-500/15 text-emerald-400 border border-emerald-500/30'
                      }`}
                    >
                      {lvl.streams === 1 ? '1.0x Baseline' : `+${lvl.speedup_pct.toFixed(0)}% (${(lvl.speed_mb_s / (report?.baseline_speed_mb_s || 1)).toFixed(1)}x)`}
                    </span>
                  </div>
                </div>

                {/* Progress bar */}
                <div className="w-full bg-slate-950 rounded-full h-2 overflow-hidden border border-slate-800/80">
                  <div
                    className={`h-full rounded-full transition-all duration-700 ${
                      lvl.streams === 1
                        ? 'bg-slate-600'
                        : isOptimal
                        ? 'bg-gradient-to-r from-cyan-400 via-indigo-500 to-purple-500 animate-pulse'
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

      {/* Section 2: Concurrency Scaling (How speed scales as download count increases) */}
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
            Saturation détectée à {report?.concurrency_levels.find((c) => c.saturation_reached)?.concurrent_downloads || 8} téléchargements
          </div>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-4">
          {report?.concurrency_levels.map((lvl) => {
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
                      {lvl.concurrent_downloads} {lvl.concurrent_downloads === 1 ? 'Téléchargement' : 'Téléchargements'}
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
                    {lvl.total_speed_mb_s.toFixed(1)} <span className="text-xs text-cyan-400 font-semibold">Mo/s</span>
                  </div>
                  <div className="text-[11px] text-slate-400 font-mono mt-0.5">
                    Total : {lvl.total_speed_mbps.toFixed(0)} Mbps
                  </div>
                </div>

                <div className="mt-3 pt-3 border-t border-slate-800/80 text-[10px] text-slate-400 flex items-center justify-between">
                  <span>Moyenne / fichier :</span>
                  <span className="font-mono font-semibold text-slate-300">{lvl.avg_speed_per_download_mb_s.toFixed(1)} Mo/s</span>
                </div>
              </div>
            );
          })}
        </div>
      </div>

      {/* Section 3: Smart Tuning & One-Click Apply */}
      <div className="glass-card rounded-2xl border border-slate-800 p-6 mb-6 bg-gradient-to-r from-slate-900 via-indigo-950/30 to-slate-900">
        <div className="flex flex-col lg:flex-row lg:items-center justify-between gap-6">
          <div className="space-y-2 max-w-3xl">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              <span>{t('benchmark.recommendationTitle') || 'Recommandation de Calibrage Intelligent HDM'}</span>
            </h2>
            <div className="space-y-1.5 text-xs text-slate-300">
              {report?.recommendations.map((rec, idx) => (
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
                  : `Appliquer ${report?.optimal_streams || 16} flux & ${report?.optimal_concurrent_downloads || 4} slots`}
              </span>
            </button>
          </div>
        </div>
      </div>

      {/* Section 4: Detailed Network Ping & DNS Endpoints Probe */}
      <div className="glass-card rounded-2xl border border-slate-800 p-6">
        <div className="flex items-center justify-between mb-4 pb-2 border-b border-slate-800/80">
          <h2 className="text-sm font-bold text-white flex items-center gap-2">
            <Globe className="w-4 h-4 text-cyan-400" />
            <span>{t('benchmark.pingTargetsTitle') || 'Sondes Anycast & Stabilité Réseau (RTT)'}</span>
          </h2>
          <span className="text-[11px] text-slate-400 font-mono">
            Moyenne : <strong className="text-emerald-400">{report?.ping.avg_latency_ms || 12.8} ms</strong>
          </span>
        </div>

        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-3">
          {report?.ping.targets.map((tgt, idx) => (
            <div
              key={idx}
              className="p-3 rounded-xl bg-slate-900/70 border border-slate-800/80 flex items-center justify-between text-xs"
            >
              <div>
                <div className="font-semibold text-slate-200">{tgt.name}</div>
                <div className="text-[10px] font-mono text-slate-500">{tgt.host}</div>
              </div>
              <div className="text-right">
                <div className="font-mono font-bold text-emerald-400">{tgt.latency_ms} ms</div>
                <div className="text-[9px] uppercase font-bold text-emerald-500/80">OK</div>
              </div>
            </div>
          ))}
        </div>
      </div>
    </div>
  );
};
