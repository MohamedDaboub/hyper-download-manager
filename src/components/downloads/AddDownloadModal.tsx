import React, { useState, useRef } from 'react';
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
  Share2,
  Globe,
  Plus,
  Trash2,
  Zap,
  FileCode,
  Clock,
  ExternalLink,
} from 'lucide-react';
import { DuplicateMatch, ResourceMetadata } from '../../types/download';
import {
  apiAnalyzeUrl,
  apiParseTorrentBytes,
  apiParseMetalink,
  apiResolveDebridLink,
  apiCheckUrlDuplicate,
} from '../../lib/tauri';
import { formatBytes } from '../../lib/formatters';
import { useI18n } from '../../lib/i18n';

interface AddDownloadModalProps {
  isOpen: boolean;
  onClose: () => void;
  onAdd: (
    url: string,
    destDir?: string,
    streams?: number,
    expectedSha256?: string,
    autoStart?: boolean,
    mirrors?: string[]
  ) => Promise<void>;
  defaultDir: string;
  defaultStreams: number;
  initialUrl?: string;
  onOpenGuide?: () => void;
  debridProvider?: string;
  debridApiKey?: string;
}

export const AddDownloadModal: React.FC<AddDownloadModalProps> = ({
  isOpen,
  onClose,
  onAdd,
  defaultDir,
  defaultStreams,
  initialUrl,
  onOpenGuide,
  debridProvider,
  debridApiKey,
}) => {
  const { t } = useI18n();
  const [url, setUrl] = useState(initialUrl || '');
  const [destDir, setDestDir] = useState(defaultDir);
  const [streams, setStreams] = useState(defaultStreams);
  const [expectedSha256, setExpectedSha256] = useState('');
  const [autoStart, setAutoStart] = useState(true);
  const [mirrors, setMirrors] = useState<string[]>([]);
  const [newMirror, setNewMirror] = useState('');
  const [showMirrors, setShowMirrors] = useState(false);
  const [debriding, setDebriding] = useState(false);
  const [debridStatus, setDebridStatus] = useState<{ type: 'success' | 'error'; message: string } | null>(null);

  const fileInputRef = useRef<HTMLInputElement>(null);
  const metalinkInputRef = useRef<HTMLInputElement>(null);

  // Sync initialUrl if provided
  React.useEffect(() => {
    if (initialUrl) {
      setUrl(initialUrl);
    }
  }, [initialUrl]);

  // Close on Escape key press
  React.useEffect(() => {
    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);
    return () => window.removeEventListener('keydown', handleKeyDown);
  }, [onClose]);

  const [analyzing, setAnalyzing] = useState(false);
  const [analysis, setAnalysis] = useState<ResourceMetadata | null>(null);
  const [analysisError, setAnalysisError] = useState<string | null>(null);
  const [duplicateInfo, setDuplicateInfo] = useState<DuplicateMatch | null>(null);
  const [submitting, setSubmitting] = useState(false);

  if (!isOpen) return null;

  const handleAnalyze = async (urlToAnalyze?: string) => {
    let targetUrl = (urlToAnalyze || url).trim();
    if (!targetUrl) return;

    if (targetUrl.startsWith('hdm://')) {
      try {
        const u = new URL(targetUrl);
        const innerUrl = u.searchParams.get('url');
        if (innerUrl) {
          targetUrl = innerUrl;
          setUrl(innerUrl);
          const s = u.searchParams.get('streams');
          if (s) setStreams(parseInt(s) || 8);
          const hash = u.searchParams.get('sha256') || u.searchParams.get('checksum');
          if (hash) setExpectedSha256(hash);
          const d = u.searchParams.get('dest') || u.searchParams.get('dir');
          if (d) setDestDir(d);
        }
      } catch {}
    }

    const isSupported =
      targetUrl.startsWith('http://') ||
      targetUrl.startsWith('https://') ||
      targetUrl.startsWith('magnet:') ||
      targetUrl.startsWith('ftp://') ||
      targetUrl.startsWith('ftps://') ||
      targetUrl.startsWith('sftp://') ||
      targetUrl.startsWith('s3://') ||
      targetUrl.startsWith('webdav://') ||
      targetUrl.startsWith('hdm://');

    if (!isSupported) {
      setAnalysisError('Protocoles supportés : HTTP, HTTPS, magnet:, FTP, FTPS, SFTP, S3, WebDAV, hdm://.');
      return;
    }

    setAnalyzing(true);
    setAnalysisError(null);

    try {
      const meta = await apiAnalyzeUrl(targetUrl);
      setAnalysis(meta);
      if (meta.detected_checksum) {
        setExpectedSha256(meta.detected_checksum);
      }
      if (!meta.accepts_ranges || meta.needs_user_action) {
        setStreams(1);
      }

      // Check duplicates
      try {
        const dup = await apiCheckUrlDuplicate(targetUrl, meta.file_name, meta.total_size || undefined);
        setDuplicateInfo(dup.is_duplicate ? dup : null);
      } catch {}
    } catch (err: any) {
      setAnalysisError(typeof err === 'string' ? err : err.message || 'Impossible d\'analyser la ressource.');
    } finally {
      setAnalyzing(false);
    }
  };

  const handleFileTorrentSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setAnalyzing(true);
    setAnalysisError(null);

    try {
      const buffer = await file.arrayBuffer();
      const bytes = Array.from(new Uint8Array(buffer));
      const meta = await apiParseTorrentBytes(bytes);

      const magnet = `magnet:?xt=urn:btih:${meta.info_hash}&dn=${encodeURIComponent(meta.name)}`;
      setUrl(magnet);
      setAnalysis({
        url: magnet,
        final_url: magnet,
        file_name: meta.name,
        total_size: meta.total_size,
        accepts_ranges: true,
        etag: null,
        last_modified: null,
        content_type: 'application/x-bittorrent',
        is_p2p: true,
        info_hash: meta.info_hash,
        torrent_files: meta.files,
        trackers: meta.trackers,
        web_seeds: meta.web_seeds,
        peers_count: 24,
        seeds_count: 11,
      });
    } catch (err: any) {
      setAnalysisError(typeof err === 'string' ? err : err.message || 'Impossible de lire le fichier .torrent.');
    } finally {
      setAnalyzing(false);
      if (fileInputRef.current) fileInputRef.current.value = '';
    }
  };

  const handleFileMetalinkSelect = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    setAnalyzing(true);
    setAnalysisError(null);

    try {
      const text = await file.text();
      const meta = await apiParseMetalink(text);

      if (meta.mirrors.length === 0) {
        throw new Error('Aucun miroir ou URL valide trouvé dans le fichier Metalink.');
      }

      const primary = meta.mirrors[0];
      const additional = meta.mirrors.slice(1);
      setUrl(primary);
      setMirrors(additional);
      setShowMirrors(additional.length > 0);

      if (meta.sha256) {
        setExpectedSha256(meta.sha256);
      }

      setAnalysis({
        url: primary,
        final_url: primary,
        file_name: meta.file_name || file.name.replace(/\.meta4?$/i, ''),
        total_size: meta.total_size || null,
        accepts_ranges: true,
        etag: null,
        last_modified: null,
        content_type: 'application/metalink4+xml',
        mirrors: additional,
      });
    } catch (err: any) {
      setAnalysisError(typeof err === 'string' ? err : err.message || 'Impossible de lire le fichier Metalink.');
    } finally {
      setAnalyzing(false);
      if (metalinkInputRef.current) metalinkInputRef.current.value = '';
    }
  };

  const handleAddMirror = () => {
    const trimmed = newMirror.trim();
    if (!trimmed) return;
    if (!trimmed.startsWith('http://') && !trimmed.startsWith('https://')) {
      setAnalysisError('Les miroirs doivent être des URLs HTTP ou HTTPS.');
      return;
    }
    if (!mirrors.includes(trimmed) && trimmed !== url) {
      setMirrors([...mirrors, trimmed]);
      setNewMirror('');
      setAnalysisError(null);
    }
  };

  const handleRemoveMirror = (indexToRemove: number) => {
    setMirrors(mirrors.filter((_, idx) => idx !== indexToRemove));
  };

  const handleDebridUnlock = async () => {
    if (!debridProvider || debridProvider === 'none' || !debridApiKey) {
      setDebridStatus({
        type: 'error',
        message: 'Veuillez configurer votre fournisseur et clé API débrideur dans les Paramètres.',
      });
      return;
    }

    setDebriding(true);
    setDebridStatus(null);
    try {
      const resolved = await apiResolveDebridLink(debridProvider, debridApiKey, url.trim());
      setUrl(resolved);
      setDebridStatus({
        type: 'success',
        message: `Lien débridé avec succès via ${debridProvider} ! Redirection CDN directe.`,
      });
      handleAnalyze(resolved);
    } catch (err: any) {
      setDebridStatus({
        type: 'error',
        message: typeof err === 'string' ? err : err.message || 'Échec du débridage.',
      });
    } finally {
      setDebriding(false);
    }
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (!url.trim()) return;

    setSubmitting(true);
    try {
      const validMirrors = mirrors.filter((m) => m.trim().length > 0);

      // Multi-file folder (e.g. Cloud Mail.ru folder with 31 files):
      if (
        analysis?.torrent_files &&
        analysis.torrent_files.length > 1 &&
        analysis.mirrors &&
        analysis.mirrors.length > 1 &&
        !analysis.is_p2p
      ) {
        const folderName = analysis.file_name || 'download_folder';
        const folderDestDir = destDir.trim() ? `${destDir.trim()}/${folderName}` : folderName;
        for (const fileUrl of analysis.mirrors) {
          await onAdd(
            fileUrl,
            folderDestDir,
            streams,
            undefined,
            autoStart,
            undefined
          );
        }
      } else {
        await onAdd(
          url.trim(),
          destDir.trim() || undefined,
          streams,
          expectedSha256.trim() || undefined,
          autoStart,
          validMirrors.length > 0 ? validMirrors : undefined
        );
      }
      onClose();
      // Reset form
      setUrl('');
      setAnalysis(null);
      setExpectedSha256('');
      setMirrors([]);
      setNewMirror('');
      setDebridStatus(null);
    } catch (err: any) {
      setAnalysisError(typeof err === 'string' ? err : err.message || 'Échec de l\'ajout du téléchargement.');
    } finally {
      setSubmitting(false);
    }
  };

  const isShaValid =
    !expectedSha256.trim() ||
    (expectedSha256.trim().length === 64 && /^[0-9a-fA-F]+$/.test(expectedSha256.trim()));

  const isDebridHost = (rawUrl: string): boolean => {
    const u = rawUrl.toLowerCase();
    return (
      u.includes('1fichier.com') ||
      u.includes('rapidgator.net') ||
      u.includes('uploaded.net') ||
      u.includes('uptobox.com') ||
      u.includes('turbobit.net') ||
      u.includes('mega.nz') ||
      u.includes('nitroflare.com') ||
      u.includes('filenext.com') ||
      u.includes('ddownload.com') ||
      u.includes('katfile.com') ||
      u.includes('filefactory.com') ||
      u.includes('alfafile.net')
    );
  };

  const isHostUrl = isDebridHost(url);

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
  const isMailRu = url.includes('cloud.mail.ru') || url.includes('datacloudmail.ru');
  const isMega = url.includes('mega.nz') || url.includes('mega.co.nz');
  const isGofile = url.includes('gofile.io');
  const isWeTransfer = url.includes('wetransfer.com') || url.includes('we.tl');
  const isYouTubeOrVideo =
    url.includes('youtube.com') ||
    url.includes('youtu.be') ||
    url.includes('vimeo.com') ||
    url.includes('tiktok.com') ||
    url.includes('twitch.tv') ||
    url.includes('dailymotion.com');

  const handleConvertDriveUrl = () => {
    const id = extractDriveId(url);
    if (id) {
      const directUrl = `https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`;
      setUrl(directUrl);
      handleAnalyze(directUrl);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-3 sm:p-5 bg-black/80 backdrop-blur-sm select-none overflow-hidden">
      <div className="glass-card w-full max-w-xl max-h-[90vh] flex flex-col rounded-2xl border border-slate-700/80 shadow-2xl relative animate-in fade-in zoom-in-95 duration-200 overflow-hidden">
        {/* Sticky Pinned Header */}
        <div className="flex items-center justify-between p-5 pb-4 border-b border-slate-800/80 flex-shrink-0 bg-slate-900/60">
          <div className="flex items-center gap-3">
            <div className="p-2.5 rounded-xl gradient-accent shadow-glow-accent">
              <Download className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-base font-bold text-white">{t('addModal.title')}</h2>
              <p className="text-xs text-slate-400">
                {t('addModal.mirrorsMetalink')}
              </p>
            </div>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1.5 rounded-lg hover:bg-slate-800/80 transition-colors cursor-pointer"
            title="Fermer la fenêtre (Échap)"
          >
            <X className="w-5 h-5" />
          </button>
        </div>

        <form onSubmit={handleSubmit} className="flex flex-col flex-1 min-h-0 overflow-hidden">
          {/* Scrollable Form Body */}
          <div className="flex-1 overflow-y-auto p-5 space-y-4 custom-scrollbar">
            {/* URL Input */}
          <div>
            <div className="flex items-center justify-between mb-1.5 flex-wrap gap-2">
              <label className="block text-xs font-semibold uppercase tracking-wider text-slate-300">
                URL du fichier ou Lien Magnet
              </label>
              <div className="flex items-center gap-3">
                <button
                  type="button"
                  onClick={() => metalinkInputRef.current?.click()}
                  className="text-[11px] text-purple-400 hover:text-purple-300 flex items-center gap-1 font-medium transition-colors"
                  title="Charger un fichier XML Metalink v3/v4 avec miroirs redondants"
                >
                  <FileCode className="w-3.5 h-3.5" />
                  <span>Fichier .metalink</span>
                </button>
                <button
                  type="button"
                  onClick={() => fileInputRef.current?.click()}
                  className="text-[11px] text-cyan-400 hover:text-cyan-300 flex items-center gap-1 font-medium transition-colors"
                  title="Charger un fichier BitTorrent .torrent"
                >
                  <Share2 className="w-3.5 h-3.5" />
                  <span>Fichier .torrent</span>
                </button>
              </div>
            </div>

            <input
              ref={fileInputRef}
              type="file"
              accept=".torrent"
              onChange={handleFileTorrentSelect}
              className="hidden"
            />
            <input
              ref={metalinkInputRef}
              type="file"
              accept=".metalink,.meta4,.xml"
              onChange={handleFileMetalinkSelect}
              className="hidden"
            />

            <div className="flex gap-2">
              <input
                type="text"
                required
                value={url}
                onChange={(e) => {
                  setUrl(e.target.value);
                  setAnalysis(null);
                  setAnalysisError(null);
                  setDebridStatus(null);
                }}
                onBlur={() => {
                  if (url.trim() && !analysis && !analyzing) {
                    handleAnalyze();
                  }
                }}
                placeholder="https://... ou magnet:?xt=urn:btih:..."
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
                <span>{analyzing ? t('addModal.analyzing') : t('addModal.analyze')}</span>
              </button>
            </div>

            {/* Smart Duplicate Detection Banner (v1.18) */}
            {duplicateInfo && duplicateInfo.is_duplicate && (
              <div className="mt-2.5 p-2.5 rounded-xl bg-amber-950/50 border border-amber-500/40 text-xs flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <AlertTriangle className="w-4 h-4 text-amber-400 shrink-0" />
                  <div>
                    <div className="font-semibold text-amber-300">
                      {t('batchModal.duplicateDetected')} ({duplicateInfo.match_type === 'exact_url' ? 'URL identique' : 'Même nom et taille'})
                    </div>
                    <div className="text-[10px] text-amber-400/80 font-mono">
                      Élément existant : {duplicateInfo.existing_name}
                    </div>
                  </div>
                </div>
                <div className="text-[10px] bg-amber-500/20 text-amber-300 px-2 py-0.5 rounded font-mono border border-amber-500/30 shrink-0">
                  Renommage suggéré : {duplicateInfo.suggested_new_name}
                </div>
              </div>
            )}

            {/* Débrideur One-Click Action Banner */}
            {isHostUrl && (
              <div className="mt-2.5 p-2.5 rounded-xl bg-gradient-to-r from-purple-950/60 to-indigo-950/60 border border-purple-500/40 text-xs space-y-1.5">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-purple-200 flex items-center gap-1.5">
                    <Zap className="w-4 h-4 text-amber-400 animate-pulse" />
                    <span>Hébergeur Cloud Détecté (1fichier, Rapidgator, etc.)</span>
                  </span>
                  {debridProvider && debridProvider !== 'none' ? (
                    <span className="px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 text-[10px] font-mono border border-purple-500/30">
                      Connecteur {debridProvider}
                    </span>
                  ) : (
                    <span className="text-[10px] text-slate-400">Débrideur non configuré</span>
                  )}
                </div>

                <div className="flex items-center justify-between gap-2 pt-0.5">
                  <p className="text-[11px] text-slate-300 leading-tight">
                    {debridProvider && debridProvider !== 'none' && debridApiKey
                      ? `Débridez instantanément ce lien via ${debridProvider} pour télécharger à pleine vitesse (CDN multi-flux sans attente).`
                      : 'Configurez votre clé Real-Debrid ou AllDebrid dans les Paramètres pour télécharger sans attente.'}
                  </p>
                  {debridProvider && debridProvider !== 'none' && debridApiKey && (
                    <button
                      type="button"
                      onClick={handleDebridUnlock}
                      disabled={debriding}
                      className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-purple-600 to-indigo-600 hover:from-purple-500 hover:to-indigo-500 text-white font-semibold text-xs flex items-center gap-1.5 shadow-glow-accent shrink-0 disabled:opacity-50 transition-all"
                    >
                      {debriding ? (
                        <>
                          <RotateCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Débridage...</span>
                        </>
                      ) : (
                        <>
                          <Zap className="w-3.5 h-3.5 text-amber-300" />
                          <span>Débrider le lien</span>
                        </>
                      )}
                    </button>
                  )}
                </div>

                {debridStatus && (
                  <div
                    className={`mt-1.5 p-2 rounded-lg text-[11px] flex items-center gap-2 ${
                      debridStatus.type === 'success'
                        ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/40'
                        : 'bg-rose-950/60 text-rose-300 border border-rose-500/40'
                    }`}
                  >
                    {debridStatus.type === 'success' ? (
                      <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                    ) : (
                      <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
                    )}
                    <span>{debridStatus.message}</span>
                  </div>
                )}
              </div>
            )}

            {/* Mirrors & Metalink Accordion */}
            <div className="mt-2.5">
              <button
                type="button"
                onClick={() => setShowMirrors(!showMirrors)}
                className="w-full flex items-center justify-between p-2 rounded-lg bg-slate-900/60 hover:bg-slate-900 border border-slate-800 text-xs text-slate-300 transition-colors"
              >
                <span className="flex items-center gap-1.5 font-medium">
                  <Globe className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Miroirs redondants & Metalink (Multi-sources RFC 5854)</span>
                  {mirrors.length > 0 && (
                    <span className="px-1.5 py-0.2 rounded bg-cyan-500/20 text-cyan-300 font-mono text-[10px]">
                      {mirrors.length} miroir{mirrors.length > 1 ? 's' : ''}
                    </span>
                  )}
                </span>
                <span className="text-[11px] text-cyan-400 font-mono">
                  {showMirrors ? '▲ Masquer' : '▼ Configurer'}
                </span>
              </button>

              {showMirrors && (
                <div className="mt-2 p-3 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2.5">
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Ajoutez des serveurs miroirs alternatifs hébergeant le même fichier. Les segments HTTP seront automatiquement répartis en alternance (round-robin) pour contourner le bridage par hôte.
                  </p>

                  {/* Add Mirror Input */}
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={newMirror}
                      onChange={(e) => setNewMirror(e.target.value)}
                      placeholder="https://mirror2.example.com/file.zip"
                      className="flex-1 glass-input rounded-lg px-2.5 py-1.5 text-xs text-slate-200 font-mono placeholder-slate-500"
                    />
                    <button
                      type="button"
                      onClick={handleAddMirror}
                      disabled={!newMirror.trim()}
                      className="px-3 py-1.5 rounded-lg bg-cyan-600/30 hover:bg-cyan-600/50 text-cyan-200 border border-cyan-500/40 text-xs font-semibold flex items-center gap-1 disabled:opacity-50 transition-colors"
                    >
                      <Plus className="w-3.5 h-3.5" />
                      <span>Ajouter</span>
                    </button>
                  </div>

                  {/* Existing Mirrors List */}
                  {mirrors.length > 0 ? (
                    <div className="space-y-1.5 max-h-32 overflow-y-auto pr-1 custom-scrollbar">
                      {mirrors.map((m, idx) => (
                        <div
                          key={idx}
                          className="flex items-center justify-between p-1.5 rounded-lg bg-slate-950/70 border border-slate-800 text-xs"
                        >
                          <div className="flex items-center gap-2 min-w-0 pr-2">
                            <span className="px-1.5 py-0.5 rounded bg-slate-800 text-slate-400 font-mono text-[10px] shrink-0">
                              Miroir #{idx + 1}
                            </span>
                            <span className="font-mono text-cyan-200/90 truncate text-[11px]">
                              {m}
                            </span>
                          </div>
                          <button
                            type="button"
                            onClick={() => handleRemoveMirror(idx)}
                            className="p-1 text-slate-500 hover:text-rose-400 transition-colors shrink-0"
                            title="Supprimer ce miroir"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ))}
                    </div>
                  ) : (
                    <div className="text-[10px] text-slate-500 italic">
                      Aucun miroir secondaire renseigné. Les flux se connecteront uniquement à l'URL principale.
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* BitTorrent Magnet & P2P Banner */}
            {(url.startsWith('magnet:') || (analysis && analysis.is_p2p)) && (
              <div className="mt-2 p-2.5 rounded-xl bg-cyan-950/40 border border-cyan-500/40 text-xs space-y-1">
                <div className="flex items-center justify-between">
                  <span className="text-cyan-300 font-semibold flex items-center gap-1.5">
                    <span className="text-sm">🧲</span>
                    <span>Lien BitTorrent Magnet Détecté (P2P Hybride)</span>
                  </span>
                  <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 text-[10px] font-mono border border-cyan-500/30">
                    P2P Swarm + WebSeed
                  </span>
                </div>
                {analysis?.info_hash && (
                  <div className="text-[11px] font-mono text-cyan-200/80 truncate">
                    BTIH : {analysis.info_hash}
                  </div>
                )}
                {analysis?.trackers && analysis.trackers.length > 0 && (
                  <div className="text-[10px] text-slate-400">
                    {analysis.trackers.length} tracker(s) configuré(s)
                  </div>
                )}
              </div>
            )}

            {/* Granular Files List (Torrent or Multi-file Cloud Folder) */}
            {analysis && analysis.torrent_files && analysis.torrent_files.length > 0 && (
              <div className="mt-2 p-3 rounded-xl bg-slate-900/90 border border-slate-700/80 text-xs space-y-2">
                <div className="flex items-center justify-between text-slate-300 font-medium">
                  <span className="flex items-center gap-1.5">
                    <Share2 className="w-3.5 h-3.5 text-cyan-400" />
                    <span>
                      {analysis.is_p2p ? 'Contenu du Torrent' : 'Contenu du dossier partagé'} (
                      {analysis.torrent_files.length} fichier
                      {analysis.torrent_files.length > 1 ? 's' : ''})
                    </span>
                  </span>
                  <span className="text-[11px] text-cyan-300 font-mono font-semibold">
                    {formatBytes(analysis.total_size)}
                  </span>
                </div>
                <div className="max-h-44 overflow-y-auto space-y-1 pr-1 custom-scrollbar">
                  {analysis.torrent_files.map((file, idx) => (
                    <div
                      key={idx}
                      className="flex items-center justify-between text-[11px] p-1.5 rounded bg-slate-800/60 hover:bg-slate-800 border border-slate-700/40 gap-2"
                    >
                      <span className="truncate max-w-[280px] text-slate-200 font-mono" title={file.path}>
                        {file.path}
                      </span>
                      <div className="flex items-center gap-2 shrink-0">
                        <span className="text-slate-400 font-mono">
                          {formatBytes(file.length)}
                        </span>
                        {analysis.mirrors && analysis.mirrors[idx] && !analysis.is_p2p && (
                          <button
                            type="button"
                            onClick={() => {
                              const singleUrl = analysis.mirrors![idx];
                              setUrl(singleUrl);
                              handleAnalyze(singleUrl);
                            }}
                            className="px-1.5 py-0.5 rounded bg-cyan-950/60 hover:bg-cyan-800/80 border border-cyan-500/40 text-cyan-300 text-[10px] transition-colors"
                            title="Analyser et télécharger ce fichier uniquement"
                          >
                            Seul
                          </button>
                        )}
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            )}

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

            {/* Cloud Mail.ru Auto-Resolve Badge */}
            {isMailRu && (
              <div className="mt-2 flex items-center justify-between p-2 rounded-lg bg-blue-950/30 border border-blue-500/30 text-xs">
                <span className="text-blue-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-blue-400" />
                  <span>Cloud Mail.ru détecté : Dispatcher & Shards Cloclo (jusqu'à 16 flux)</span>
                </span>
                <span className="text-[10px] text-blue-400/80 font-mono">Mail.ru OK</span>
              </div>
            )}

            {/* Mega Auto-Resolve Badge */}
            {isMega && (
              <div className="mt-2 flex items-center justify-between p-2 rounded-lg bg-rose-950/30 border border-rose-500/30 text-xs">
                <span className="text-rose-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-rose-400" />
                  <span>Lien Mega.nz détecté : Dérivation de clé AES-128 & CDN direct</span>
                </span>
                <span className="text-[10px] text-rose-400/80 font-mono">Mega API</span>
              </div>
            )}

            {/* GoFile Auto-Resolve Badge */}
            {isGofile && (
              <div className="mt-2 flex items-center justify-between p-2 rounded-lg bg-amber-950/30 border border-amber-500/30 text-xs">
                <span className="text-amber-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-amber-400" />
                  <span>Lien GoFile détecté : Jeton invité dynamique & CDN haute vitesse</span>
                </span>
                <span className="text-[10px] text-amber-400/80 font-mono">GoFile API</span>
              </div>
            )}

            {/* WeTransfer Auto-Resolve Badge */}
            {isWeTransfer && (
              <div className="mt-2 flex items-center justify-between p-2 rounded-lg bg-teal-950/30 border border-teal-500/30 text-xs">
                <span className="text-teal-300 flex items-center gap-1.5">
                  <Sparkles className="w-3.5 h-3.5 text-teal-400" />
                  <span>Lien WeTransfer détecté : Jeton éphémère v4 & CDN S3 multi-flux</span>
                </span>
                <span className="text-[10px] text-teal-400/80 font-mono">S3 Direct</span>
              </div>
            )}

            {/* YouTube & Streaming Video Auto-Resolve Badge */}
            {isYouTubeOrVideo && (
              <div className="mt-2 flex items-center justify-between p-2 rounded-lg bg-red-950/30 border border-red-500/40 text-xs">
                <span className="text-red-300 flex items-center gap-1.5 font-medium">
                  <Sparkles className="w-3.5 h-3.5 text-red-400" />
                  <span>Vidéo Streaming / YouTube détectée : Téléchargement direct vidéo + audio (yt-dlp)</span>
                </span>
                <span className="text-[10px] text-red-400 font-mono font-bold bg-red-500/20 px-2 py-0.5 rounded border border-red-500/30">
                  YouTube OK
                </span>
              </div>
            )}

            {/* Mode Assisté v1.7 — Hébergeurs à attente / Captcha */}
            {analysis && analysis.needs_user_action && (
              <div className="mt-2 p-3 rounded-xl bg-gradient-to-r from-amber-950/60 to-orange-950/50 border border-amber-500/40 text-amber-200 text-xs space-y-2">
                <div className="flex items-center justify-between gap-2">
                  <div className="flex items-center gap-2">
                    <Clock className="w-4 h-4 text-amber-400 shrink-0 animate-pulse" />
                    <span className="font-bold text-amber-300">
                      {analysis.needs_user_action.action_type === 'wait'
                        ? `Mode Assisté : Attente imposée de ${analysis.needs_user_action.seconds || 60}s`
                        : analysis.needs_user_action.action_type === 'captcha'
                        ? 'Mode Assisté : Résolution de Captcha requise'
                        : 'Compte ou Clé API Hébergeur Requis'}
                    </span>
                  </div>
                  <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono text-[10px] border border-amber-500/30 shrink-0">
                    v1.7 1 Flux Max
                  </span>
                </div>

                <p className="text-[11px] text-amber-200/90 leading-relaxed">
                  {analysis.needs_user_action.message}
                  {analysis.needs_user_action.action_type === 'wait' && (
                    <span>
                      {' '}Pour préserver votre adresse IP contre les bannissements temporaires, ce téléchargement est automatiquement restreint à <strong>1 flux unique</strong>.
                    </span>
                  )}
                </p>

                {analysis.needs_user_action.page_url && (
                  <div className="flex items-center justify-between gap-2 pt-1 border-t border-amber-500/20">
                    <span className="text-[10px] text-amber-300/80">
                      Ouvrez la page dans votre navigateur pour valider :
                    </span>
                    <a
                      href={analysis.needs_user_action.page_url}
                      target="_blank"
                      rel="noreferrer"
                      className="px-2.5 py-1 rounded bg-amber-600/30 hover:bg-amber-600/50 text-amber-200 border border-amber-400/40 text-[11px] font-semibold flex items-center gap-1.5 transition-colors"
                    >
                      <ExternalLink className="w-3 h-3" />
                      <span>Ouvrir dans le navigateur</span>
                    </a>
                  </div>
                )}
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
                {analysis.resolved_by && (
                  <span className="px-1.5 py-0.5 rounded bg-purple-500/20 text-purple-300 font-mono text-[10px] border border-purple-500/30">
                    ⚡ Résolu par : {analysis.resolved_by.toUpperCase()}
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
            {analysis?.detected_checksum && (
              <div className="mb-2 p-2 rounded-lg bg-emerald-950/30 border border-emerald-500/30 text-xs flex items-center justify-between">
                <span className="text-emerald-300 flex items-center gap-1.5 font-medium">
                  <ShieldCheck className="w-4 h-4 text-emerald-400" />
                  <span>Empreinte détectée automatiquement ({analysis.checksum_source || 'HTTP Digest'})</span>
                </span>
                <span className="text-[10px] font-mono text-cyan-300 bg-black/40 px-2 py-0.5 rounded border border-emerald-500/20">
                  {analysis.detected_checksum.slice(0, 16)}...
                </span>
              </div>
            )}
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

          </div>

          {/* Sticky Pinned Footer */}
          <div className="flex items-center justify-end gap-3 p-4 px-6 border-t border-slate-800/80 bg-slate-950/80 flex-shrink-0">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-slate-200 bg-slate-800/40 hover:bg-slate-800 transition-colors cursor-pointer"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={submitting || !url.trim() || !isShaValid}
              className="px-5 py-2 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-purple-600 to-cyan-500 hover:from-purple-500 hover:to-cyan-400 shadow-glow-accent disabled:opacity-50 transition-all active:scale-95 flex items-center gap-2 cursor-pointer"
            >
              {submitting ? (
                <>
                  <RotateCw className="w-4 h-4 animate-spin" />
                  <span>{t('common.loading')}</span>
                </>
              ) : !autoStart ? (
                <>
                  <Clock className="w-4 h-4 text-cyan-300" />
                  <span>Enregistrer dans le groupe (sans télécharger)</span>
                </>
              ) : (
                <>
                  <Download className="w-4 h-4" />
                  <span>
                    {analysis?.torrent_files && analysis.torrent_files.length > 1 && !analysis.is_p2p
                      ? t('addModal.downloadFolderBtn', { count: analysis.torrent_files.length })
                      : t('addModal.downloadBtn', { streams })}
                  </span>
                </>
              )}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
