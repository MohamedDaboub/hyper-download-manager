import React, { useState, useEffect } from 'react';
import {
  Activity,
  Server,
  BarChart2,
  FileCode,
  Download,
  Copy,
  Check,
  RefreshCw,
  X,
  ShieldCheck,
  Zap,
} from 'lucide-react';
import {
  apiGetHostersHealth,
  apiExportDiagnosticBundle,
  apiExportPrometheusMetrics,
  apiExportHarTrace,
} from '../../lib/tauri';
import { HosterHealthStatus, DiagnosticBundle, DownloadItem } from '../../types/download';

interface ObservabilityModalProps {
  isOpen: boolean;
  onClose: () => void;
  downloads: DownloadItem[];
}

type TabType = 'hosters' | 'prometheus' | 'diagnostic' | 'har';

export const ObservabilityModal: React.FC<ObservabilityModalProps> = ({
  isOpen,
  onClose,
  downloads,
}) => {
  const [activeTab, setActiveTab] = useState<TabType>('hosters');

  // Hosters health state
  const [hosters, setHosters] = useState<HosterHealthStatus[]>([]);
  const [isRefreshingHosters, setIsRefreshingHosters] = useState<boolean>(false);

  // Prometheus state
  const [prometheusMetrics, setPrometheusMetrics] = useState<string>('');
  const [isPrometheusCopied, setIsPrometheusCopied] = useState<boolean>(false);
  const [isScrapeCopied, setIsScrapeCopied] = useState<boolean>(false);

  // Diagnostic bundle state
  const [diagnosticBundle, setDiagnosticBundle] = useState<DiagnosticBundle | null>(null);
  const [isGeneratingDiagnostic, setIsGeneratingDiagnostic] = useState<boolean>(false);

  // HAR state
  const [selectedDownloadId, setSelectedDownloadId] = useState<string>('');
  const [harOutput, setHarOutput] = useState<string>('');
  const [isGeneratingHar, setIsGeneratingHar] = useState<boolean>(false);

  const fetchHosters = async () => {
    setIsRefreshingHosters(true);
    try {
      const data = await apiGetHostersHealth();
      setHosters(data);
    } catch (err) {
      console.error('Erreur chargement hébergeurs:', err);
    } finally {
      setIsRefreshingHosters(false);
    }
  };

  const fetchPrometheus = async () => {
    try {
      const metrics = await apiExportPrometheusMetrics();
      setPrometheusMetrics(metrics);
    } catch (err) {
      console.error('Erreur métriques Prometheus:', err);
    }
  };

  const generateDiagnostic = async () => {
    setIsGeneratingDiagnostic(true);
    try {
      const bundle = await apiExportDiagnosticBundle();
      setDiagnosticBundle(bundle);
    } catch (err) {
      console.error('Erreur bundle diagnostic:', err);
    } finally {
      setIsGeneratingDiagnostic(false);
    }
  };

  const handleGenerateHar = async () => {
    if (!selectedDownloadId) return;
    setIsGeneratingHar(true);
    try {
      const har = await apiExportHarTrace(selectedDownloadId);
      setHarOutput(har);
    } catch (err) {
      alert(`Erreur génération HAR : ${err}`);
    } finally {
      setIsGeneratingHar(false);
    }
  };

  const downloadJsonFile = (content: string, filename: string) => {
    const blob = new Blob([content], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = filename;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  useEffect(() => {
    if (!isOpen) return;
    fetchHosters();
    fetchPrometheus();
    generateDiagnostic();
    if (downloads.length > 0 && !selectedDownloadId) {
      setSelectedDownloadId(downloads[0].id);
    }
  }, [isOpen]);

  if (!isOpen) return null;

  const prometheusScrapeConfig = `scrape_configs:
  - job_name: 'hyper_download_manager'
    scrape_interval: 5s
    static_configs:
      - targets: ['localhost:18492']
    metrics_path: '/metrics'`;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      <div className="bg-[#0B0F17] border border-cyan-500/30 rounded-2xl w-full max-w-4xl max-h-[90vh] flex flex-col shadow-[0_0_50px_rgba(6,182,212,0.15)] overflow-hidden">
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-slate-800 bg-[#0F172A]/40">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-gradient-to-tr from-cyan-500/20 to-blue-500/20 border border-cyan-500/30 text-cyan-400">
              <Activity className="w-6 h-6" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-slate-100 flex items-center gap-2">
                Observabilité, Diagnostic & Métriques
                <span className="px-2 py-0.5 text-xs font-semibold rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/30">
                  v1.25
                </span>
              </h2>
              <p className="text-xs text-slate-400">
                Santé hébergeurs en direct, Métriques Prometheus (/metrics), Paquets expurgés et Traces HAR
              </p>
            </div>
          </div>
          <button
            onClick={onClose}
            className="p-1.5 text-slate-400 hover:text-white rounded-lg hover:bg-slate-800/60 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        {/* Tab Navigation */}
        <div className="flex border-b border-slate-800 bg-[#080C14] px-6 gap-2">
          <button
            onClick={() => setActiveTab('hosters')}
            className={`flex items-center gap-2 py-3 px-4 border-b-2 font-medium text-sm transition-all ${
              activeTab === 'hosters'
                ? 'border-cyan-500 text-cyan-400 bg-cyan-500/5'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <Server className="w-4 h-4" />
            Santé des Hébergeurs
          </button>
          <button
            onClick={() => setActiveTab('prometheus')}
            className={`flex items-center gap-2 py-3 px-4 border-b-2 font-medium text-sm transition-all ${
              activeTab === 'prometheus'
                ? 'border-blue-500 text-blue-400 bg-blue-500/5'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <BarChart2 className="w-4 h-4" />
            Prometheus (/metrics)
          </button>
          <button
            onClick={() => setActiveTab('diagnostic')}
            className={`flex items-center gap-2 py-3 px-4 border-b-2 font-medium text-sm transition-all ${
              activeTab === 'diagnostic'
                ? 'border-purple-500 text-purple-400 bg-purple-500/5'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <ShieldCheck className="w-4 h-4" />
            Diagnostic Expurgé
          </button>
          <button
            onClick={() => setActiveTab('har')}
            className={`flex items-center gap-2 py-3 px-4 border-b-2 font-medium text-sm transition-all ${
              activeTab === 'har'
                ? 'border-amber-500 text-amber-400 bg-amber-500/5'
                : 'border-transparent text-slate-400 hover:text-slate-200'
            }`}
          >
            <FileCode className="w-4 h-4" />
            Traces Réseau HAR
          </button>
        </div>

        {/* Modal Body */}
        <div className="flex-1 overflow-y-auto p-6 space-y-6">
          {/* TAB 1: Hosters Health */}
          {activeTab === 'hosters' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-100">
                    Disponibilité & Latence des Hébergeurs Cloud
                  </h3>
                  <p className="text-xs text-slate-400">
                    Sondes légères synchronisées mesurant la latence réelle et la compatibilité multi-flux HTTP 206
                  </p>
                </div>
                <button
                  onClick={fetchHosters}
                  disabled={isRefreshingHosters}
                  className="flex items-center gap-2 px-3 py-1.5 bg-slate-800 hover:bg-slate-700 text-cyan-400 rounded-lg text-xs font-semibold transition-all disabled:opacity-50"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${isRefreshingHosters ? 'animate-spin' : ''}`} />
                  Tester maintenant
                </button>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                {hosters.map((h) => (
                  <div
                    key={h.domain}
                    className="p-4 bg-[#070D1A] border border-slate-800 hover:border-cyan-500/40 rounded-xl space-y-2 transition-all shadow-inner"
                  >
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-bold text-slate-200">{h.name}</span>
                      <span
                        className={`w-2.5 h-2.5 rounded-full ${
                          h.status === 'healthy'
                            ? 'bg-emerald-400 shadow-[0_0_8px_#34d399]'
                            : h.status === 'degraded'
                            ? 'bg-amber-400 shadow-[0_0_8px_#fbbf24]'
                            : 'bg-rose-400 shadow-[0_0_8px_#f43f5e]'
                        }`}
                      />
                    </div>
                    <div className="text-[11px] font-mono text-slate-500">{h.domain}</div>

                    <div className="pt-2 border-t border-slate-800/80 grid grid-cols-2 gap-2 text-xs">
                      <div>
                        <div className="text-[10px] text-slate-500 uppercase">Latence</div>
                        <div className="font-mono font-bold text-cyan-300">{h.latency_ms} ms</div>
                      </div>
                      <div>
                        <div className="text-[10px] text-slate-500 uppercase">Succès 7j</div>
                        <div className="font-mono font-bold text-emerald-400">{h.success_rate_7d}%</div>
                      </div>
                    </div>

                    <div className="flex items-center justify-between pt-1 text-[10px]">
                      <span className="text-slate-500">Multi-flux 206 :</span>
                      <span
                        className={`font-semibold ${
                          h.multi_stream_supported ? 'text-emerald-400' : 'text-slate-400'
                        }`}
                      >
                        {h.multi_stream_supported ? 'Oui (Partageable)' : 'Flux unique'}
                      </span>
                    </div>
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* TAB 2: Prometheus Metrics */}
          {activeTab === 'prometheus' && (
            <div className="space-y-4">
              <div className="p-4 bg-blue-950/20 border border-blue-500/30 rounded-xl flex items-center justify-between">
                <div>
                  <h4 className="text-xs font-bold text-blue-300">
                    Endpoint Prometheus natif : <code className="text-white font-mono">http://localhost:18492/metrics</code>
                  </h4>
                  <p className="text-[11px] text-slate-400 mt-0.5">
                    Scrapable en continu par Prometheus, VictoriaMetrics ou Grafana Agent sans configuration supplémentaire.
                  </p>
                </div>
                <button
                  onClick={fetchPrometheus}
                  className="px-3 py-1.5 bg-blue-600/30 hover:bg-blue-600/50 text-blue-300 border border-blue-500/40 rounded-lg text-xs font-semibold"
                >
                  Actualiser
                </button>
              </div>

              {/* Scrape Config Snippet */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-300">
                    Exemple de configuration <code className="text-cyan-400">prometheus.yml</code> :
                  </label>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(prometheusScrapeConfig);
                      setIsScrapeCopied(true);
                      setTimeout(() => setIsScrapeCopied(false), 2000);
                    }}
                    className="flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300"
                  >
                    {isScrapeCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    Copier snippet YAML
                  </button>
                </div>
                <pre className="p-3 bg-[#070D1A] border border-slate-800 rounded-xl font-mono text-xs text-blue-300 overflow-x-auto">
                  {prometheusScrapeConfig}
                </pre>
              </div>

              {/* Live OpenMetrics Preview */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label className="text-xs font-semibold text-slate-300">
                    Aperçu du flux OpenMetrics en direct :
                  </label>
                  <button
                    onClick={() => {
                      navigator.clipboard.writeText(prometheusMetrics);
                      setIsPrometheusCopied(true);
                      setTimeout(() => setIsPrometheusCopied(false), 2000);
                    }}
                    className="flex items-center gap-1 text-xs text-cyan-400 hover:text-cyan-300"
                  >
                    {isPrometheusCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                    Copier les métriques
                  </button>
                </div>
                <textarea
                  readOnly
                  rows={8}
                  value={prometheusMetrics}
                  className="w-full p-3 bg-[#070D1A] border border-slate-800 rounded-xl font-mono text-xs text-slate-300 focus:outline-none select-all resize-none"
                />
              </div>
            </div>
          )}

          {/* TAB 3: Sanitized Diagnostic Bundle */}
          {activeTab === 'diagnostic' && (
            <div className="space-y-4">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="text-sm font-bold text-slate-100">
                    Rapport de diagnostic certifié sans fuite de secrets
                  </h3>
                  <p className="text-xs text-slate-400">
                    Tous les jetons Bearer, clés API, mots de passe et répertoires utilisateurs sont automatiquement
                    remplacés par <code className="text-purple-400">[REDACTED]</code>.
                  </p>
                </div>
                <button
                  onClick={() => {
                    if (diagnosticBundle) {
                      downloadJsonFile(
                        JSON.stringify(diagnosticBundle, null, 2),
                        `hyperdm_diagnostic_${Date.now()}.json`
                      );
                    }
                  }}
                  disabled={!diagnosticBundle || isGeneratingDiagnostic}
                  className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white rounded-lg text-xs font-bold transition-all shadow-[0_0_15px_rgba(168,85,247,0.3)] disabled:opacity-50"
                >
                  <Download className="w-4 h-4" />
                  Télécharger le bundle JSON
                </button>
              </div>

              {diagnosticBundle ? (
                <pre className="p-4 bg-[#070D1A] border border-slate-800 rounded-xl font-mono text-xs text-purple-200 max-h-80 overflow-y-auto">
                  {JSON.stringify(diagnosticBundle, null, 2)}
                </pre>
              ) : (
                <div className="text-center py-12 text-slate-500 text-xs">
                  Génération du rapport en cours...
                </div>
              )}
            </div>
          )}

          {/* TAB 4: HAR Network Traces */}
          {activeTab === 'har' && (
            <div className="space-y-4">
              <div>
                <h3 className="text-sm font-bold text-slate-100">
                  Export de traces réseau au format HTTP Archive (HAR 1.2)
                </h3>
                <p className="text-xs text-slate-400">
                  Générez une archive complète des requêtes GET Range, en-têtes HTTP et temporisations (DNS, connect, SSL, wait, receive)
                  compatible Chrome DevTools et Wireshark.
                </p>
              </div>

              <div className="flex items-center gap-3">
                <select
                  value={selectedDownloadId}
                  onChange={(e) => setSelectedDownloadId(e.target.value)}
                  className="flex-1 px-3 py-2 bg-[#0F172A] border border-slate-700 rounded-lg text-xs text-slate-200 focus:outline-none focus:border-amber-500"
                >
                  {downloads.length === 0 ? (
                    <option value="">Aucun téléchargement disponible</option>
                  ) : (
                    downloads.map((d) => (
                      <option key={d.id} value={d.id}>
                        #{d.id} - {d.file_name} ({typeof d.status === 'string' ? d.status : 'failed'})
                      </option>
                    ))
                  )}
                </select>

                <button
                  onClick={handleGenerateHar}
                  disabled={!selectedDownloadId || isGeneratingHar}
                  className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-amber-600 to-orange-600 hover:from-amber-500 hover:to-orange-500 text-white rounded-lg text-xs font-bold transition-all disabled:opacity-50"
                >
                  <Zap className="w-4 h-4" />
                  Générer Trace HAR
                </button>

                {harOutput && (
                  <button
                    onClick={() => downloadJsonFile(harOutput, `hyperdm_trace_${selectedDownloadId}.har`)}
                    className="flex items-center gap-2 px-3 py-2 bg-slate-800 hover:bg-slate-700 text-amber-300 rounded-lg text-xs font-bold transition-all"
                  >
                    <Download className="w-4 h-4" />
                    Enregistrer .har
                  </button>
                )}
              </div>

              {harOutput && (
                <div className="space-y-2">
                  <span className="text-xs font-semibold text-slate-300">
                    Aperçu de l'archive HAR générée :
                  </span>
                  <pre className="p-3 bg-[#070D1A] border border-slate-800 rounded-xl font-mono text-xs text-amber-200 max-h-72 overflow-y-auto">
                    {harOutput}
                  </pre>
                </div>
              )}
            </div>
          )}
        </div>
      </div>
    </div>
  );
};
