import React, { useState } from 'react';
import {
  X,
  ListPlus,
  Download,
  Upload,
  Copy,
  Check,
  FileText,
  Sliders,
  Globe,
  Radio,
  Trash2,
  RotateCw,
  Search,
  ShieldAlert,
  Film,
  Music,
  Archive,
  Image,
  FileCode,
} from 'lucide-react';
import { DownloadItem, ExtractedLink, LinkProbeResult } from '../../types/download';
import { useI18n } from '../../lib/i18n';
import { formatBytes } from '../../lib/formatters';
import {
  apiProbeLinksBulk,
  apiExtractLinksFromContent,
  apiGrabLinksFromUrl,
} from '../../lib/tauri';

interface BatchImportExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  downloads: DownloadItem[];
  defaultDir: string;
  defaultStreams: number;
  onAddBatch: (urls: string[], streams: number, autoStart: boolean) => Promise<void>;
}

type TabType = 'checker' | 'grabber' | 'export';

export const BatchImportExportModal: React.FC<BatchImportExportModalProps> = ({
  isOpen,
  onClose,
  downloads,
  defaultStreams,
  onAddBatch,
}) => {
  const { t } = useI18n();
  if (!isOpen) return null;

  const [activeTab, setActiveTab] = useState<TabType>('checker');

  // --- TAB 1: Link Checker & Import States ---
  const [inputText, setInputText] = useState('');
  const [streams, setStreams] = useState(defaultStreams || 8);
  const [autoStart, setAutoStart] = useState(true);
  const [probing, setProbing] = useState(false);
  const [probeResults, setProbeResults] = useState<LinkProbeResult[] | null>(null);
  const [importing, setImporting] = useState(false);
  const [importSuccess, setImportSuccess] = useState(false);

  // --- TAB 2: Link Grabber States ---
  const [grabPageUrl, setGrabPageUrl] = useState('');
  const [grabRawHtml, setGrabRawHtml] = useState('');
  const [grabbing, setGrabbing] = useState(false);
  const [grabbedLinks, setGrabbedLinks] = useState<ExtractedLink[]>([]);
  const [selectedLinks, setSelectedLinks] = useState<Set<string>>(new Set());
  const [categoryFilter, setCategoryFilter] = useState<string>('all');
  const [searchFilter, setSearchFilter] = useState('');
  const [grabError, setGrabError] = useState<string | null>(null);

  // --- TAB 3: Export States ---
  const [copiedUrls, setCopiedUrls] = useState(false);

  // Extract raw URLs from text
  const extractUrls = (text: string): string[] => {
    const lines = text.split('\n');
    const result: string[] = [];
    for (const raw of lines) {
      const line = raw.trim();
      if (!line) continue;
      if (line.startsWith('http://') || line.startsWith('https://') || line.startsWith('magnet:?xt=')) {
        result.push(line);
      }
    }
    return Array.from(new Set(result));
  };

  const detectedUrls = extractUrls(inputText);

  // Probe all links in parallel (Range: bytes=0-0 & HEAD)
  const handleProbeLinks = async () => {
    if (detectedUrls.length === 0) return;
    setProbing(true);
    try {
      const results = await apiProbeLinksBulk(detectedUrls, 16);
      setProbeResults(results);
    } catch (err) {
      console.error('Erreur lors de la sonde des liens:', err);
    } finally {
      setProbing(false);
    }
  };

  // Remove offline / dead links
  const handleCleanDeadLinks = () => {
    if (!probeResults) return;
    const aliveResults = probeResults.filter((r) => r.status !== 'offline');
    setProbeResults(aliveResults);
    setInputText(aliveResults.map((r) => r.url).join('\n'));
  };

  // Remove single link from checker
  const handleRemoveSingle = (urlToRemove: string) => {
    if (probeResults) {
      setProbeResults(probeResults.filter((r) => r.url !== urlToRemove));
    }
    const filtered = extractUrls(inputText).filter((u) => u !== urlToRemove);
    setInputText(filtered.join('\n'));
  };

  // Add probed or input links to queue
  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const urlsToAdd = probeResults
      ? probeResults.filter((r) => r.status !== 'offline').map((r) => r.url)
      : detectedUrls;

    if (urlsToAdd.length === 0) return;

    setImporting(true);
    try {
      await onAddBatch(urlsToAdd, streams, autoStart);
      setImportSuccess(true);
      setTimeout(() => {
        setImportSuccess(false);
        onClose();
      }, 1000);
    } catch (err) {
      console.error('Erreur import batch:', err);
    } finally {
      setImporting(false);
    }
  };

  // Link Grabber: Grab from web URL
  const handleGrabFromUrl = async () => {
    if (!grabPageUrl.trim()) return;
    setGrabbing(true);
    setGrabError(null);
    try {
      const links = await apiGrabLinksFromUrl(grabPageUrl.trim());
      setGrabbedLinks(links);
      setSelectedLinks(new Set(links.map((l) => l.url)));
    } catch (err: any) {
      setGrabError(typeof err === 'string' ? err : err.message || 'Échec de l\'aspiration de la page.');
    } finally {
      setGrabbing(false);
    }
  };

  // Link Grabber: Extract from pasted HTML / text
  const handleExtractFromContent = async () => {
    if (!grabRawHtml.trim()) return;
    setGrabbing(true);
    setGrabError(null);
    try {
      const links = await apiExtractLinksFromContent(grabRawHtml.trim());
      setGrabbedLinks(links);
      setSelectedLinks(new Set(links.map((l) => l.url)));
    } catch (err: any) {
      setGrabError(typeof err === 'string' ? err : err.message || 'Échec de l\'extraction des liens.');
    } finally {
      setGrabbing(false);
    }
  };

  // Transfer grabbed selection to Tab 1 (Link Checker)
  const handleTransferToChecker = () => {
    const selectedUrls = grabbedLinks
      .filter((l) => selectedLinks.has(l.url))
      .map((l) => l.url);

    if (selectedUrls.length === 0) return;

    const existing = extractUrls(inputText);
    const combined = Array.from(new Set([...existing, ...selectedUrls]));
    setInputText(combined.join('\n'));
    setProbeResults(null);
    setActiveTab('checker');
  };

  // Filter grabbed links
  const filteredGrabbedLinks = grabbedLinks.filter((link) => {
    if (categoryFilter !== 'all' && link.category !== categoryFilter) {
      return false;
    }
    if (searchFilter.trim()) {
      try {
        const regex = new RegExp(searchFilter.trim(), 'i');
        return regex.test(link.file_name) || regex.test(link.url);
      } catch {
        return (
          link.file_name.toLowerCase().includes(searchFilter.toLowerCase()) ||
          link.url.toLowerCase().includes(searchFilter.toLowerCase())
        );
      }
    }
    return true;
  });

  const toggleSelectLink = (url: string) => {
    const next = new Set(selectedLinks);
    if (next.has(url)) {
      next.delete(url);
    } else {
      next.add(url);
    }
    setSelectedLinks(next);
  };

  const handleSelectAll = () => {
    setSelectedLinks(new Set(filteredGrabbedLinks.map((l) => l.url)));
  };

  const handleDeselectAll = () => {
    setSelectedLinks(new Set());
  };

  // File Upload for import
  const handleFileUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onload = (event) => {
      const content = event.target?.result as string;
      if (!content) return;

      try {
        const parsed = JSON.parse(content);
        if (Array.isArray(parsed)) {
          const urls = parsed
            .map((item) => (typeof item === 'string' ? item : item.url))
            .filter((u) => u && (u.startsWith('http://') || u.startsWith('https://') || u.startsWith('magnet:')));
          setInputText(urls.join('\n'));
          setProbeResults(null);
          return;
        }
      } catch {
        setInputText(content);
        setProbeResults(null);
      }
    };
    reader.readAsText(file);
  };

  // Stats for Link Checker
  const stats = probeResults
    ? {
        online: probeResults.filter((r) => r.status === 'online').length,
        offline: probeResults.filter((r) => r.status === 'offline').length,
        protected: probeResults.filter((r) => r.status === 'protected').length,
        totalBytes: probeResults
          .filter((r) => r.status === 'online' && r.total_size)
          .reduce((acc, r) => acc + (r.total_size || 0), 0),
      }
    : null;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md select-none animate-in fade-in duration-150">
      <div className="glass-card w-full max-w-3xl rounded-2xl border border-slate-700/80 shadow-2xl p-6 relative flex flex-col max-h-[90vh] overflow-hidden">
        {/* Close Button */}
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800/60 transition-colors cursor-pointer"
          title={t('common.close')}
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3 mb-4 shrink-0">
          <div className="p-2.5 rounded-xl bg-purple-950/60 border border-purple-500/40 text-purple-300">
            <ListPlus className="w-6 h-6" />
          </div>
          <div>
            <div className="flex items-center gap-2">
              <h2 className="text-base font-bold text-white">{t('batchModal.title')}</h2>
              <span className="px-2 py-0.5 rounded-full text-[10px] font-mono bg-purple-500/20 text-purple-300 border border-purple-500/30">
                v1.18
              </span>
            </div>
            <p className="text-xs text-slate-400">
              Vérificateur d'état en ligne (Range 0-0), Link Grabber HTML et détection de doublons
            </p>
          </div>
        </div>

        {/* Tab Navigation */}
        <div className="flex items-center gap-2 p-1 bg-slate-900/90 rounded-xl border border-slate-800 mb-4 shrink-0">
          <button
            type="button"
            onClick={() => setActiveTab('checker')}
            className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'checker'
                ? 'bg-purple-600 text-white shadow-glow-purple/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <Radio className="w-3.5 h-3.5" />
            <span>{t('batchModal.linkCheckerTab')}</span>
            {detectedUrls.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-purple-950 text-purple-200 border border-purple-400/40">
                {detectedUrls.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('grabber')}
            className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'grabber'
                ? 'bg-purple-600 text-white shadow-glow-purple/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <Globe className="w-3.5 h-3.5" />
            <span>{t('batchModal.linkGrabberTab')}</span>
            {grabbedLinks.length > 0 && (
              <span className="px-1.5 py-0.2 rounded-full text-[10px] bg-cyan-950 text-cyan-300 border border-cyan-400/40">
                {grabbedLinks.length}
              </span>
            )}
          </button>

          <button
            type="button"
            onClick={() => setActiveTab('export')}
            className={`flex-1 py-1.5 px-3 rounded-lg text-xs font-semibold transition-all flex items-center justify-center gap-1.5 cursor-pointer ${
              activeTab === 'export'
                ? 'bg-purple-600 text-white shadow-glow-purple/30'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/60'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{t('batchModal.batchExportTab')}</span>
          </button>
        </div>

        {/* Tab Content */}
        <div className="overflow-y-auto custom-scrollbar flex-1 pr-1 text-xs space-y-4">
          {/* TAB 1: LINK CHECKER & BULK IMPORT */}
          {activeTab === 'checker' && (
            <form onSubmit={handleImportSubmit} className="space-y-4">
              <div>
                <div className="flex items-center justify-between mb-1.5">
                  <label className="text-slate-300 font-semibold flex items-center gap-1.5">
                    <span>{t('batchModal.pasteUrlsLabel')}</span>
                    <span className="text-[10px] text-slate-500 font-normal">
                      ({t('batchModal.detectedUrlsCount').replace('{count}', String(detectedUrls.length))})
                    </span>
                  </label>

                  <label className="text-cyan-400 hover:text-cyan-300 text-[11px] flex items-center gap-1 cursor-pointer transition-colors">
                    <FileText className="w-3.5 h-3.5" />
                    <span>Importer .txt / .json</span>
                    <input
                      type="file"
                      accept=".txt,.json"
                      onChange={handleFileUpload}
                      className="hidden"
                    />
                  </label>
                </div>

                <textarea
                  rows={4}
                  value={inputText}
                  onChange={(e) => {
                    setInputText(e.target.value);
                    setProbeResults(null);
                  }}
                  placeholder={t('batchModal.pasteUrlsPlaceholder')}
                  className="w-full glass-input rounded-xl p-3 font-mono text-[11px] text-slate-100 placeholder-slate-500 custom-scrollbar resize-none leading-relaxed"
                />
              </div>

              {/* Probe Actions Bar */}
              <div className="flex items-center justify-between gap-2 p-2 rounded-xl bg-slate-900/80 border border-slate-800">
                <button
                  type="button"
                  onClick={handleProbeLinks}
                  disabled={probing || detectedUrls.length === 0}
                  className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-semibold flex items-center gap-1.5 transition-all cursor-pointer disabled:opacity-50 text-xs"
                >
                  <RotateCw className={`w-3.5 h-3.5 ${probing ? 'animate-spin' : ''}`} />
                  <span>{probing ? t('batchModal.probing') : t('batchModal.probeAllLinksBtn')}</span>
                </button>

                {stats && (
                  <div className="flex items-center gap-2">
                    <span className="text-[11px] font-mono text-slate-300">
                      🟢 {stats.online} • 🔴 {stats.offline} • 🟡 {stats.protected}
                      {stats.totalBytes > 0 && ` (${formatBytes(stats.totalBytes)})`}
                    </span>

                    {stats.offline > 0 && (
                      <button
                        type="button"
                        onClick={handleCleanDeadLinks}
                        className="px-2.5 py-1 rounded-lg bg-rose-950/60 text-rose-300 hover:bg-rose-900/60 border border-rose-500/40 text-[11px] font-semibold flex items-center gap-1 transition-colors cursor-pointer"
                      >
                        <Trash2 className="w-3 h-3" />
                        <span>{t('batchModal.cleanDeadLinksBtn')}</span>
                      </button>
                    )}
                  </div>
                )}
              </div>

              {/* Probed Results Table */}
              {probeResults && (
                <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-950/60 max-h-56 overflow-y-auto custom-scrollbar">
                  <table className="w-full text-left text-[11px] border-collapse">
                    <thead className="bg-slate-900/90 text-slate-400 sticky top-0 border-b border-slate-800">
                      <tr>
                        <th className="py-2 px-3">Statut</th>
                        <th className="py-2 px-3">Fichier / Nom</th>
                        <th className="py-2 px-3">Taille</th>
                        <th className="py-2 px-3">Range 206</th>
                        <th className="py-2 px-3 text-right">Action</th>
                      </tr>
                    </thead>
                    <tbody className="divide-y divide-slate-800/60 font-mono">
                      {probeResults.map((item, idx) => (
                        <tr key={idx} className="hover:bg-slate-900/50 transition-colors">
                          <td className="py-2 px-3 whitespace-nowrap">
                            <span
                              className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase ${
                                item.status === 'online'
                                  ? 'bg-emerald-950 text-emerald-300 border border-emerald-500/40'
                                  : item.status === 'protected'
                                  ? 'bg-amber-950 text-amber-300 border border-amber-500/40'
                                  : 'bg-rose-950 text-rose-300 border border-rose-500/40'
                              }`}
                            >
                              {item.status === 'online'
                                ? `🟢 ${item.http_code}`
                                : item.status === 'protected'
                                ? `🟡 ${item.http_code}`
                                : `🔴 ${item.http_code || 'Err'}`}
                            </span>
                          </td>
                          <td className="py-2 px-3 max-w-[240px] truncate" title={item.url}>
                            <div className="font-semibold text-slate-200 truncate">{item.file_name}</div>
                            <div className="text-[9px] text-slate-500 truncate">{item.url}</div>
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap text-slate-300">
                            {formatBytes(item.total_size)}
                          </td>
                          <td className="py-2 px-3 whitespace-nowrap">
                            <span
                              className={`text-[10px] px-1.5 py-0.2 rounded ${
                                item.accepts_ranges
                                  ? 'text-cyan-300 bg-cyan-950/60 border border-cyan-500/30'
                                  : 'text-slate-500 bg-slate-900'
                              }`}
                            >
                              {item.accepts_ranges ? '✓ Multi-flux' : 'Mono-flux'}
                            </span>
                          </td>
                          <td className="py-2 px-3 text-right">
                            <button
                              type="button"
                              onClick={() => handleRemoveSingle(item.url)}
                              className="text-slate-500 hover:text-rose-400 p-1 transition-colors"
                              title="Retirer"
                            >
                              <X className="w-3.5 h-3.5" />
                            </button>
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              )}

              {/* Streams & Options */}
              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2 border-t border-slate-800">
                <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center justify-between">
                  <div className="flex items-center gap-2 text-slate-300 font-semibold">
                    <Sliders className="w-4 h-4 text-cyan-400" />
                    <span>Flux par téléchargement :</span>
                  </div>
                  <div className="flex items-center gap-2">
                    <input
                      type="range"
                      min={1}
                      max={32}
                      value={streams}
                      onChange={(e) => setStreams(parseInt(e.target.value, 10))}
                      className="w-24 accent-purple-500 cursor-pointer"
                    />
                    <span className="font-mono text-purple-300 font-bold w-6 text-right">
                      {streams}
                    </span>
                  </div>
                </div>

                <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800 flex items-center justify-between">
                  <span className="text-slate-300 font-semibold">Démarrage automatique :</span>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={autoStart}
                      onChange={(e) => setAutoStart(e.target.checked)}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-purple-600"></div>
                  </label>
                </div>
              </div>

              {/* Submit Button */}
              <div className="pt-2 flex justify-end gap-3">
                <button
                  type="button"
                  onClick={onClose}
                  className="px-4 py-2 rounded-lg text-slate-400 hover:text-slate-200 bg-slate-800/40 hover:bg-slate-800 text-xs font-semibold transition-colors cursor-pointer"
                >
                  {t('common.cancel')}
                </button>
                <button
                  type="submit"
                  disabled={importing || detectedUrls.length === 0}
                  className="px-5 py-2 rounded-lg text-white font-semibold text-xs bg-gradient-to-r from-purple-600 to-cyan-500 hover:from-purple-500 hover:to-cyan-400 shadow-glow-accent transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                >
                  {importing ? (
                    <>
                      <RotateCw className="w-4 h-4 animate-spin" />
                      <span>{t('batchModal.probing')}</span>
                    </>
                  ) : importSuccess ? (
                    <>
                      <Check className="w-4 h-4 text-emerald-300" />
                      <span>Ajouté !</span>
                    </>
                  ) : (
                    <>
                      <Download className="w-4 h-4" />
                      <span>{t('batchModal.startBatchBtn')}</span>
                    </>
                  )}
                </button>
              </div>
            </form>
          )}

          {/* TAB 2: LINK GRABBER (ASPIRATEUR DE LIENS) */}
          {activeTab === 'grabber' && (
            <div className="space-y-4">
              <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 space-y-3">
                <div>
                  <label className="block text-slate-300 font-semibold mb-1">
                    {t('batchModal.grabberPageUrlLabel')}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={grabPageUrl}
                      onChange={(e) => setGrabPageUrl(e.target.value)}
                      placeholder={t('batchModal.grabberPageUrlPlaceholder')}
                      className="flex-1 glass-input rounded-lg px-3 py-1.5 font-mono text-[11px] text-slate-100 placeholder-slate-500"
                    />
                    <button
                      type="button"
                      onClick={handleGrabFromUrl}
                      disabled={grabbing || !grabPageUrl.trim()}
                      className="px-4 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-semibold transition-colors flex items-center gap-1.5 cursor-pointer disabled:opacity-50 text-xs whitespace-nowrap"
                    >
                      <RotateCw className={`w-3.5 h-3.5 ${grabbing ? 'animate-spin' : ''}`} />
                      <span>{grabbing ? t('batchModal.grabbing') : t('batchModal.grabPageBtn')}</span>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="block text-slate-400 text-[11px] mb-1">
                    {t('batchModal.grabberRawHtmlLabel')}
                  </label>
                  <div className="flex gap-2">
                    <input
                      type="text"
                      value={grabRawHtml}
                      onChange={(e) => setGrabRawHtml(e.target.value)}
                      placeholder={t('batchModal.grabberRawHtmlPlaceholder')}
                      className="flex-1 glass-input rounded-lg px-3 py-1.5 font-mono text-[10px] text-slate-100 placeholder-slate-500"
                    />
                    <button
                      type="button"
                      onClick={handleExtractFromContent}
                      disabled={grabbing || !grabRawHtml.trim()}
                      className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-semibold transition-colors flex items-center gap-1 cursor-pointer disabled:opacity-50 text-xs whitespace-nowrap"
                    >
                      <span>{t('batchModal.extractFromHtmlBtn')}</span>
                    </button>
                  </div>
                </div>
              </div>

              {grabError && (
                <div className="p-2.5 rounded bg-rose-950/40 border border-rose-500/40 text-rose-300 text-xs flex items-center gap-2">
                  <ShieldAlert className="w-4 h-4 shrink-0 text-rose-400" />
                  <span>{grabError}</span>
                </div>
              )}

              {/* Filters & Results List */}
              {grabbedLinks.length > 0 && (
                <div className="space-y-2.5">
                  <div className="flex flex-wrap items-center justify-between gap-2 p-2 rounded-xl bg-slate-900/60 border border-slate-800">
                    {/* Category Filter Pills */}
                    <div className="flex flex-wrap gap-1">
                      {[
                        { id: 'all', label: t('batchModal.filterAll') },
                        { id: 'video', label: t('batchModal.filterVideos'), icon: <Film className="w-3 h-3" /> },
                        { id: 'audio', label: t('batchModal.filterAudio'), icon: <Music className="w-3 h-3" /> },
                        { id: 'archive', label: t('batchModal.filterArchives'), icon: <Archive className="w-3 h-3" /> },
                        { id: 'document', label: t('batchModal.filterDocuments'), icon: <FileText className="w-3 h-3" /> },
                        { id: 'image', label: t('batchModal.filterImages'), icon: <Image className="w-3 h-3" /> },
                        { id: 'torrent', label: t('batchModal.filterTorrents'), icon: <FileCode className="w-3 h-3" /> },
                      ].map((cat) => (
                        <button
                          key={cat.id}
                          type="button"
                          onClick={() => setCategoryFilter(cat.id)}
                          className={`px-2 py-1 rounded text-[10px] font-semibold transition-all flex items-center gap-1 cursor-pointer ${
                            categoryFilter === cat.id
                              ? 'bg-purple-600 text-white'
                              : 'bg-slate-800 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {cat.icon}
                          <span>{cat.label}</span>
                        </button>
                      ))}
                    </div>

                    {/* Regex/Text Search */}
                    <div className="relative">
                      <Search className="w-3.5 h-3.5 text-slate-500 absolute left-2.5 top-2" />
                      <input
                        type="text"
                        value={searchFilter}
                        onChange={(e) => setSearchFilter(e.target.value)}
                        placeholder={t('batchModal.searchOrRegexPlaceholder')}
                        className="glass-input pl-8 pr-2.5 py-1 text-[10px] rounded-lg w-44 font-mono text-slate-200"
                      />
                    </div>
                  </div>

                  <div className="flex items-center justify-between text-[11px] text-slate-400 px-1">
                    <div className="flex items-center gap-3">
                      <span>{filteredGrabbedLinks.length} lien(s) filtré(s)</span>
                      <button
                        type="button"
                        onClick={handleSelectAll}
                        className="text-cyan-400 hover:text-cyan-300 underline cursor-pointer"
                      >
                        {t('batchModal.selectAll')}
                      </button>
                      <button
                        type="button"
                        onClick={handleDeselectAll}
                        className="text-slate-400 hover:text-slate-200 underline cursor-pointer"
                      >
                        {t('batchModal.deselectAll')}
                      </button>
                    </div>

                    <span className="font-semibold text-purple-300 font-mono">
                      {selectedLinks.size} sélectionné(s)
                    </span>
                  </div>

                  {/* Links List */}
                  <div className="border border-slate-800 rounded-xl overflow-hidden bg-slate-950/60 max-h-56 overflow-y-auto custom-scrollbar divide-y divide-slate-800/60 font-mono text-[11px]">
                    {filteredGrabbedLinks.map((link, idx) => (
                      <div
                        key={idx}
                        onClick={() => toggleSelectLink(link.url)}
                        className={`p-2.5 flex items-center gap-3 cursor-pointer transition-colors ${
                          selectedLinks.has(link.url)
                            ? 'bg-purple-950/30 text-slate-100'
                            : 'hover:bg-slate-900/40 text-slate-400'
                        }`}
                      >
                        <input
                          type="checkbox"
                          checked={selectedLinks.has(link.url)}
                          onChange={() => {}}
                          className="accent-purple-500 rounded"
                        />
                        <span className="px-1.5 py-0.2 rounded bg-slate-800 text-slate-300 text-[9px] uppercase shrink-0">
                          {link.category}
                        </span>
                        <div className="flex-1 truncate">
                          <div className="font-semibold text-slate-200 truncate">{link.file_name}</div>
                          <div className="text-[9px] text-slate-500 truncate">{link.url}</div>
                        </div>
                        <span className="text-[9px] text-slate-600 uppercase font-mono shrink-0">
                          &lt;{link.source_tag}&gt;
                        </span>
                      </div>
                    ))}
                  </div>

                  {/* Transfer Action Button */}
                  <div className="flex justify-end pt-2">
                    <button
                      type="button"
                      onClick={handleTransferToChecker}
                      disabled={selectedLinks.size === 0}
                      className="px-5 py-2 rounded-lg bg-gradient-to-r from-purple-600 to-cyan-500 hover:from-purple-500 hover:to-cyan-400 text-white font-semibold text-xs shadow-glow-accent transition-all flex items-center gap-2 cursor-pointer disabled:opacity-50"
                    >
                      <Radio className="w-4 h-4" />
                      <span>{t('batchModal.transferSelectedBtn').replace('{count}', String(selectedLinks.size))}</span>
                    </button>
                  </div>
                </div>
              )}
            </div>
          )}

          {/* TAB 3: BATCH EXPORT */}
          {activeTab === 'export' && (
            <div className="space-y-4">
              <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-3">
                <span className="font-semibold text-slate-200 block text-xs">
                  {t('batchModal.exportTitle')} ({downloads.length} téléchargements)
                </span>

                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  {/* Export TXT */}
                  <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-2 flex flex-col justify-between">
                    <div>
                      <div className="font-semibold text-slate-300 text-xs">
                        {t('batchModal.exportFormatTxt')}
                      </div>
                      <p className="text-[10px] text-slate-500 mt-1">
                        Liste simple des URLs, une par ligne, compatible avec wget, curl et aria2.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const txt = downloads.map((d) => d.url).join('\n');
                        navigator.clipboard.writeText(txt);
                        setCopiedUrls(true);
                        setTimeout(() => setCopiedUrls(false), 2000);
                      }}
                      className="w-full py-1.5 px-3 rounded bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer"
                    >
                      {copiedUrls ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      <span>{copiedUrls ? t('common.copied') : t('batchModal.copyClipboardBtn')}</span>
                    </button>
                  </div>

                  {/* Export JSON */}
                  <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-2 flex flex-col justify-between">
                    <div>
                      <div className="font-semibold text-slate-300 text-xs">
                        {t('batchModal.exportFormatJson')}
                      </div>
                      <p className="text-[10px] text-slate-500 mt-1">
                        Export complet avec métadonnées, taille, empreintes SHA-256 et statut.
                      </p>
                    </div>

                    <button
                      type="button"
                      onClick={() => {
                        const json = JSON.stringify(downloads, null, 2);
                        const blob = new Blob([json], { type: 'application/json' });
                        const url = URL.createObjectURL(blob);
                        const a = document.createElement('a');
                        a.href = url;
                        a.download = `hyper-dm-export-${new Date().toISOString().slice(0, 10)}.json`;
                        a.click();
                        URL.revokeObjectURL(url);
                      }}
                      className="w-full py-1.5 px-3 rounded bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold flex items-center justify-center gap-1.5 transition-colors cursor-pointer shadow-glow-purple/20"
                    >
                      <Download className="w-3.5 h-3.5" />
                      <span>{t('batchModal.downloadFileBtn')}</span>
                    </button>
                  </div>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="mt-4 pt-3 border-t border-slate-800 flex justify-end shrink-0">
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium text-xs transition-colors cursor-pointer"
          >
            {t('common.close')}
          </button>
        </div>
      </div>
    </div>
  );
};
