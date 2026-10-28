import React, { useState } from 'react';
import {
  X,
  Search,
  Sliders,
  ShieldCheck,
  Download,
  AlertCircle,
  AlertTriangle,
  CheckCircle2,
  RotateCw,
  BookOpen,
  Sparkles,
} from 'lucide-react';
import { ResourceMetadata } from '../../types/download';
import { apiAnalyzeUrl } from '../../lib/tauri';
import { formatBytes } from '../../lib/formatters';

interface AddDownloadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (
    url: string,
    destDir?: string,
    streams?: number,
    expectedSha256?: string,
    autoStart?: boolean
  ) => Promise<void>;
  defaultDir: string;
  defaultStreams: number;
  initialUrl?: string;
  onOpenGuide?: () => void;
}

export const AddDownloadModal: React.FC<AddDownloadModalProps> = ({
  isOpen,
  onClose,
  onAdd,
  defaultDir,
  defaultStreams,
  initialUrl,
  onOpenGuide,
}) => {
  const [url, setUrl] = useState(initialUrl || '');
  const [destDir, setDestDir] = useState(defaultDir);
  const [streams, setStreams] = useState(defaultStreams);
  const [expectedSha256, setExpectedSha256] = useState('');
  const [autoStart, setAutoStart] = useState(true);

  // Sync initialUrl if provided
  React.useEffect(() => {
    if (initialUrl) {
      setUrl(initialUrl);
    }
  }, [initialUrl]);

  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<ResourceMetadata | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleAnalyze = async (urlToAnalyze?: string) => {
    const targetUrl = (urlToAnalyze || url).trim();
    if (!targetUrl) return;

    if (!targetUrl.startsWith('http://') && !targetUrl.startsWith('https://')) {
      setAnalysisError('Seules les URLs HTTP et HTTPS sont autorisées.');
      return;
    }

    setAnalyzing(true);
    setAnalysisError(null);

    try {
      const meta = await apiAnalyzeUrl(targetUrl);
      setAnalysis(meta);
      if (!meta.accepts_ranges) {
        setStreams(1);
      }
    } catch (err: any) {
      setAnalysisError(typeof err === 'string' ? err : err.message || 'Impossible d\'analyser la ressource.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;

    setSubmitting(true);
    try {
      await onAdd(
        url.trim(),
        destDir.trim() || undefined,
        streams,
        expectedSha256.trim() || undefined,
        autoStart
      );
      onClose();
      // Reset form
      setUrl('');
      setAnalysis(null);
      setExpectedSha256('');
    } catch (err: any) {
      setAnalysisError(typeof err === 'string' ? err : err.message || 'Échec de l\'ajout du téléchargement.');
    } finally {
      setSubmitting(false);
    }
  };

  const isShaValid =
    !expectedSha256.trim() ||
    (expectedSha256.trim().length === 64 && /^[0-9a-fA-F]+$/.test(expectedSha256.trim()));

  const extractDriveId = (rawUrl: string): string | null => {
    try {
      const u = new URL(rawUrl.trim());
      if (u.hostname.includes('drive.google.com') || u.hostname.includes('docs.google.com')) {
        const match = u.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
        if (match && match[1]) return match[1];
        const idParam = u.searchParams.get('id');
        if (idParam) return idParam;
      }
    } catch {
      // ignore parsing error
    }
    return null;
  };

  const isDriveUrl = Boolean(extractDriveId(url));
  const isSwissTransfer = url.includes('swisstransfer.com');
  const isFileMirage = url.includes('filemirage.com');

  const handleConvertDriveUrl = () => {
    const id = extractDriveId(url);
    if (id) {
      const directUrl = `https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`;
      setUrl(directUrl);
      handleAnalyze(directUrl);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/75 backdrop-blur-sm select-none">
      <div className="glass-card w-full max-w-xl rounded-2xl border border-slate-700/80 shadow-2xl p-6 relative animate-in fade-in zoom-in-95 duration-200">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800/60 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-5">
          <div className="p-2.5 rounded-xl gradient-accent shadow-glow-accent">
            <Download className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-lg font-bold text-white">Nouveau téléchargement</h2>
            <p className="text-xs text-slate-400">
              Analyse HTTP, segmentation parallèle et vérification d'intégrité
            </p>
          </div>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {/* URL Input */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
              URL du fichier
            </label>
            <div className="flex gap-2">
              <input
                type="url"
                required
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value);
                  setAnalysis(null);
                  setAnalysisError(null);
                }}
                onBlur={() => {
                  if (url.trim() && !analysis && !analyzing) {
                    handleAnalyze();
                  }
                }}
                placeholder="https://example.com/large-archive.zip"
                className="flex-1 glass-input rounded-lg px-3 py-2 text-xs text-slate-100 placeholder-slate-500 font-mono"
              />
              <button
                type="button"
                onClick={() => handleAnalyze()}
                disabled={analyzing || !url.trim()}
                className="px-3.5 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center gap-1.5 border border-slate-700 disabled:opacity-50 transition-colors"
              >
                {analyzing ? (
                  <RotateCw className="w-3.5 h-3.5 animate-spin text-cyan-400" />
                ) : (
                  <Search className="w-3.5 h-3.5 text-cyan-400" />
                )}
                <span>Analyser</span>
              </button>
            </div>

            {/* Google Drive Direct Link Converter Shortcut */}
            {isDriveUrl && !url.includes('confirm=') && (
              <div className="mt-2 flex items-center justify-between p-2 rounded-lg bg-purple-950/30 border border-purple-500/30 text-xs">
                <span className="text-purple-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-purple-400" />
                  <span>Lien Google Drive détecté</span>
                </span>
                <button
                  type="button"
                  onClick={handleConvertDriveUrl}
                  className="px-2.5 py-1 rounded bg-purple-600/40 hover:bg-purple-600/60 border border-purple-400/50 text-white font-semibold text-[11px] transition-colors"
                >
                  Convertir en lien direct
                </button>
              </div>
            )}

            {/* SwissTransfer Auto-Resolve Badge */}
            {isSwissTransfer && (
              <div className="mt-2 flex items-center justify-between p-2 rounded-lg bg-emerald-950/30 border border-emerald-500/30 text-xs">
                <span className="text-emerald-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                  <span>Lien SwissTransfer détecté : Résolution automatique via l'API Infomaniak</span>
                </span>
                <span className="text-[10px] text-emerald-400/80 font-mono">Infomaniak OK</span>
              </div>
            )}

            {/* FileMirage Auto-Resolve Badge */}
            {isFileMirage && (
              <div className="mt-2 flex items-center justify-between p-2 rounded-lg bg-cyan-950/30 border border-cyan-500/30 text-xs">
                <span className="text-cyan-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Lien FileMirage détecté : Résolution directe & Referer automatique</span>
                </span>
                <span className="text-[10px] text-cyan-400/80 font-mono">Miroir direct</span>
              </div>
            )}
          </div>

          {/* HLS Video Stream Notice */}
          {analysis && analysis.is_hls && (
            <div className="p-3 rounded-xl bg-purple-950/40 border border-purple-500/40 text-purple-200 text-xs space-y-1">
              <div className="font-bold text-purple-300 flex items-center gap-1.5">
                <span>🎬 Flux Vidéo HLS (.m3u8) Détecté</span>
              </div>
              <p className="text-[11px] text-purple-200/90 leading-relaxed">
                Le moteur téléchargera les {analysis.hls_segments_count ? `${analysis.hls_segments_count} segments vidéo` : 'segments vidéo'} en parallèle et les assemblera automatiquement dans un fichier vidéo <strong>{analysis.file_name}</strong> sans perte de qualité.
              </p>
            </div>
          )}

          {/* Warning for HTML Landing Page (50 KB trap) */}
          {analysis && analysis.is_html_landing_page && (
            <div className="p-3.5 rounded-xl bg-amber-950/40 border border-amber-500/40 text-amber-200 text-xs space-y-2">
              <div className="flex items-start gap-2.5">
                <AlertTriangle className="w-5 h-5 text-amber-400 flex-shrink-0 mt-0.5" />
                <div className="space-y-1">
                  <div className="font-bold text-amber-300">
                    Avertissement : Page web HTML détectée (~50 Ko)
                  </div>
                  <p className="text-[11px] text-amber-200/90 leading-relaxed">
                    Le serveur ne renvoie pas le fichier binaire mais une page web. Si vous téléchargez depuis <strong>Google Drive</strong> (&gt;100 Mo) ou un hébergeur, ceci est la page de confirmation ou de compte à rebours, et non votre fichier réel.
                  </p>
                </div>
              </div>
              {onOpenGuide && (
                <div className="pt-1 flex justify-end">
                  <button
                    type="button"
                    onClick={() => {
                      onClose();
                      onOpenGuide();
                    }}
                    className="px-3 py-1 rounded-lg bg-amber-500/20 hover:bg-amber-500/30 text-amber-200 border border-amber-400/40 text-xs font-semibold flex items-center gap-1.5 transition-colors"
                  >
                    <BookOpen className="w-3.5 h-3.5" />
                    <span>Consulter le Guide Google Drive & Hébergeurs</span>
                  </button>
                </div>
              )}
            </div>
          )}

          {/* Analysis Result Banner */}
          {analysis && (
            <div className="p-3 rounded-xl bg-slate-900/90 border border-cyan-500/30 text-xs space-y-1.5">
              <div className="flex items-center justify-between">
                <span className="font-semibold text-slate-200 font-mono truncate max-w-[320px]">
                  {analysis.file_name}
                </span>
                <span className="font-mono text-cyan-300 font-bold">
                  {formatBytes(analysis.total_size)}
                </span>
              </div>
              <div className="flex items-center gap-3 text-[11px] text-slate-400">
                <span className="flex items-center gap-1">
                  {analysis.accepts_ranges ? (
                    <>
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400" />
                      <span className="text-emerald-400">Multi-flux HTTP 206 pris en charge</span>
                    </>
                  ) : (
                    <>
                      <AlertCircle className="w-3.5 h-3.5 text-amber-400" />
                      <span className="text-amber-400">Flux unique (Range non disponible)</span>
                    </>
                  )}
                </span>
                {analysis.content_type && (
                  <span className="truncate text-slate-500 font-mono">
                    {analysis.content_type}
                  </span>
                )}
              </div>
            </div>
          )}

          {/* Analysis Error */}
          {analysisError && (
            <div className="p-2.5 rounded-lg bg-rose-950/40 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
              <AlertCircle className="w-4 h-4 flex-shrink-0" />
              <span>{analysisError}</span>
            </div>
          )}

          {/* Destination Directory */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5">
              Dossier de destination
            </label>
            <div className="flex gap-2">
              <input
                type="text"
                value={destDir}
                onChange={(e) => setDestDir(e.target.value)}
                placeholder="Chemin absolu de destination..."
                className="flex-1 glass-input rounded-lg px-3 py-2 text-xs text-slate-200 font-mono"
              />
            </div>
          </div>

          {/* Stream Count Selector */}
          <div>
            <div className="flex items-center justify-between mb-1.5">
              <label className="text-xs font-semibold uppercase tracking-wider text-slate-300 flex items-center gap-1.5">
                <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                <span>Nombre de flux parallèles :</span>
                <span className="font-mono text-cyan-300 font-bold ml-1">{streams}</span>
              </label>
              {analysis && !analysis.accepts_ranges && (
                <span className="text-[10px] text-amber-400 font-semibold">
                  (Bloqué à 1 : serveur incompatible)
                </span>
              )}
            </div>

            <div className="flex items-center gap-3">
              <input
                type="range"
                min="1"
                max="64"
                disabled={analysis ? !analysis.accepts_ranges : false}
                value={streams}
                onChange={(e) => setStreams(parseInt(e.target.value, 10))}
                className="flex-1 accent-cyan-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
              />
              <div className="flex gap-1">
                {[1, 4, 8, 16, 32, 64].map((n) => (
                  <button
                    key={n}
                    type="button"
                    disabled={analysis ? !analysis.accepts_ranges && n > 1 : false}
                    onClick={() => setStreams(n)}
                    className={`px-2 py-0.5 rounded text-[10px] font-mono transition-colors ${
                      streams === n
                        ? 'bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-bold'
                        : 'bg-slate-800/80 text-slate-400 hover:text-white'
                    }`}
                  >
                    {n}
                  </button>
                ))}
              </div>
            </div>
          </div>

          {/* Expected SHA-256 Checksum */}
          <div>
            <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300 mb-1.5 flex items-center justify-between">
              <span className="flex items-center gap-1.5">
                <ShieldCheck className="w-3.5 h-3.5 text-purple-400" />
                <span>Empreinte SHA-256 attendue (optionnel)</span>
              </span>
              {expectedSha256.trim() && (
                <span
                  className={`text-[10px] font-mono ${
                    isShaValid ? 'text-emerald-400' : 'text-rose-400 font-bold'
                  }`}
                >
                  {isShaValid ? 'Format valide (64 hex)' : 'Format invalide'}
                </span>
              )}
            </label>
            <input
              type="text"
              value={expectedSha256}
              onChange={(e) => setExpectedSha256(e.target.value)}
              placeholder="e.g. e3b0c44298fc1c149afbf4c8996fb92427ae41e4649b934ca495991b7852b855"
              className={`w-full glass-input rounded-lg px-3 py-2 text-xs font-mono ${
                !isShaValid ? 'border-rose-500 focus:ring-rose-500' : ''
              }`}
            />
          </div>

          {/* Immediate Start Checkbox */}
          <div className="flex items-center gap-2 pt-1">
            <input
              type="checkbox"
              id="autoStartCheck"
              checked={autoStart}
              onChange={(e) => setAutoStart(e.target.checked)}
              className="w-4 h-4 rounded bg-slate-900 border-slate-700 text-cyan-500 focus:ring-cyan-500/40"
            />
            <label htmlFor="autoStartCheck" className="text-xs text-slate-300 cursor-pointer">
              Démarrer le téléchargement immédiatement après l'ajout
            </label>
          </div>

          {/* Action Buttons */}
          <div className="flex items-center justify-end gap-3 pt-3 border-t border-slate-800">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-slate-200 bg-slate-800/40 hover:bg-slate-800 transition-colors"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting || !url.trim() || !isShaValid}
              className="px-5 py-2 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-purple-600 to-cyan-500 hover:from-purple-500 hover:to-cyan-400 shadow-glow-accent disabled:opacity-50 transition-all active:scale-95 flex items-center gap-2"
            >
              {submitting ? (
                <>
                  <RotateCw className="w-4 h-4 animate-spin" />
                  <span>Ajout en cours...</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  <span>Lancer le téléchargement</span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
