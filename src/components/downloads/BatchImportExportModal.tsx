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
  CheckCircle2,
} from 'lucide-react';
import { DownloadItem } from '../../types/download';
import { useI18n } from '../../lib/i18n';

interface BatchImportExportModalProps {
  isOpen: boolean;
  onClose: () => void;
  downloads: DownloadItem[];
  defaultDir: string;
  defaultStreams: number;
  onAddBatch: (urls: string[], streams: number, autoStart: boolean) => Promise<void>;
}

export const BatchImportExportModal: React.FC<BatchImportExportModalProps> = ({
  isOpen,
  onClose,
  downloads,
  defaultStreams,
  onAddBatch,
}) => {
  const { t } = useI18n();
  if (!isOpen) return null;

  const [activeTab, setActiveTab] = useState<'import' | 'export'>('import');

  // Import State
  const [inputText, setInputText] = useState('');
  const [streams, setStreams] = useState(defaultStreams || 8);
  const [autoStart, setAutoStart] = useState(true);
  const [importing, setImporting] = useState(false);
  const [importSuccess, setImportSuccess] = useState(false);

  // Export State
  const [copiedUrls, setCopiedUrls] = useState(false);

  // Extract valid URLs from inputText
  const extractUrls = (text: string): string[] => {
    const lines = text.split('\n');
    const result: string[] = [];
    for (const raw of lines) {
      const line = raw.trim();
      if (!line) continue;
      if (line.startsWith('http://') || line.startsWith('https://')) {
        result.push(line);
      }
    }
    return result;
  };

  const detectedUrls = extractUrls(inputText);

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
            .filter((u) => u && (u.startsWith('http://') || u.startsWith('https://')));
          setInputText(urls.join('\n'));
          return;
        }
      } catch {
        setInputText(content);
      }
    };
    reader.readAsText(file);
  };

  const handleImportSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    if (detectedUrls.length === 0) return;

    setImporting(true);
    try {
      await onAddBatch(detectedUrls, streams, autoStart);
      setImportSuccess(true);
      setTimeout(() => {
        setImportSuccess(false);
        onClose();
      }, 1000);
    } catch (err) {
      console.error('Erreur import batch :', err);
    } finally {
      setImporting(false);
    }
  };

  const handleCopyAllUrls = () => {
    const urlsText = downloads.map((d) => d.url).join('\n');
    navigator.clipboard.writeText(urlsText);
    setCopiedUrls(true);
    setTimeout(() => setCopiedUrls(false), 2000);
  };

  const handleDownloadJson = () => {
    const exportData = downloads.map((d) => ({
      url: d.url,
      file_name: d.file_name,
      dest_path: d.dest_path,
      total_size: d.total_size,
      downloaded_bytes: d.downloaded_bytes,
      status: d.status,
      streams: d.streams,
      created_at: d.created_at,
    }));

    const blob = new Blob([JSON.stringify(exportData, null, 2)], { type: 'application/json' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `hdm_export_${new Date().toISOString().slice(0, 10)}.json`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm select-none">
      <div className="glass-card w-full max-w-2xl rounded-2xl border border-slate-700/80 shadow-2xl p-6 relative animate-in fade-in zoom-in-95 duration-200 flex flex-col max-h-[90vh] overflow-y-auto">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800/60 transition-colors"
          title={t('common.close')}
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3 mb-5 flex-shrink-0">
          <div className="p-2.5 rounded-xl gradient-accent shadow-glow-accent">
            <ListPlus className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">{t('batchModal.title')}</h2>
            <p className="text-xs text-slate-400">
              {t('batchModal.pasteUrlsLabel')}
            </p>
          </div>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center gap-2 border-b border-slate-800 mb-4 flex-shrink-0">
          <button
            onClick={() => setActiveTab('import')}
            className={`flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-t-lg transition-colors ${
              activeTab === 'import'
                ? 'bg-slate-800 text-cyan-400 border-t border-l border-r border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Download className="w-3.5 h-3.5" />
            <span>{t('batchModal.importTab')}</span>
          </button>
          <button
            onClick={() => setActiveTab('export')}
            className={`flex items-center gap-2 px-4 py-2 text-xs font-semibold rounded-t-lg transition-colors ${
              activeTab === 'export'
                ? 'bg-slate-800 text-cyan-400 border-t border-l border-r border-slate-700'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            <Upload className="w-3.5 h-3.5" />
            <span>{t('batchModal.exportTab')} ({downloads.length})</span>
          </button>
        </div>

        {/* TAB 1: IMPORT */}
        {activeTab === 'import' && (
          <form onSubmit={handleImportSubmit} className="space-y-4 text-xs flex-1 flex flex-col">
            <div className="flex items-center justify-between">
              <label className="text-slate-300 font-semibold">
                {t('batchModal.pasteUrlsLabel')}
              </label>
              <label className="flex items-center gap-1.5 text-cyan-400 hover:text-cyan-300 cursor-pointer font-medium">
                <FileText className="w-3.5 h-3.5" />
                <span>.txt / .json</span>
                <input
                  type="file"
                  accept=".txt,.json"
                  onChange={handleFileUpload}
                  className="hidden"
                />
              </label>
            </div>

            <textarea
              rows={7}
              value={inputText}
              onChange={(e) => setInputText(e.target.value)}
              placeholder={t('batchModal.pasteUrlsPlaceholder')}
              className="w-full glass-input rounded-xl p-3 font-mono text-[11px] text-cyan-200 placeholder-slate-600 focus:ring-1 focus:ring-cyan-500/50 resize-none select-all"
            />

            <div className="flex items-center justify-between text-[11px]">
              <span
                className={`font-semibold ${
                  detectedUrls.length > 0 ? 'text-emerald-400' : 'text-slate-500'
                }`}
              >
                {t('batchModal.detectedUrlsCount', { count: detectedUrls.length })}
              </span>
              <button
                type="button"
                onClick={() => setInputText('')}
                className="text-slate-500 hover:text-slate-300"
              >
                {t('common.reset')}
              </button>
            </div>

            {/* Batch Options */}
            <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-slate-300 font-semibold mb-1 flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                  <span>{t('settings.defaultStreams')}</span>
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="range"
                    min="1"
                    max="64"
                    value={streams}
                    onChange={(e) => setStreams(parseInt(e.target.value, 10))}
                    className="flex-1 accent-cyan-500"
                  />
                  <span className="font-mono text-cyan-300 font-bold w-12 text-right">
                    {streams}
                  </span>
                </div>
              </div>

              <div className="flex items-center">
                <label className="flex items-center gap-2 cursor-pointer text-slate-300">
                  <input
                    type="checkbox"
                    checked={autoStart}
                    onChange={(e) => setAutoStart(e.target.checked)}
                    className="rounded border-slate-700 text-cyan-500 focus:ring-cyan-500/30"
                  />
                  <span>{t('addModal.startImmediately')}</span>
                </label>
              </div>
            </div>

            <div className="flex justify-end gap-3 pt-3 border-t border-slate-800 mt-auto">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-transparent hover:bg-slate-800 text-slate-400 text-xs font-medium"
              >
                {t('common.cancel')}
              </button>
              <button
                type="submit"
                disabled={detectedUrls.length === 0 || importing}
                className="px-5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold shadow-glow-cyan/20 flex items-center gap-2 disabled:opacity-50"
              >
                {importSuccess ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                    <span>{t('common.success')}</span>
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

        {/* TAB 2: EXPORT */}
        {activeTab === 'export' && (
          <div className="space-y-4 text-xs flex-1 flex flex-col">
            <p className="text-slate-300">
              {t('batchModal.exportTitle')}
            </p>

            <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col gap-3">
              <div className="flex items-center justify-between">
                <div>
                  <h4 className="font-semibold text-slate-200">{t('batchModal.exportFormatTxt')}</h4>
                  <p className="text-[11px] text-slate-400">
                    {t('batchModal.pasteUrlsLabel')}
                  </p>
                </div>
                <button
                  onClick={handleCopyAllUrls}
                  disabled={downloads.length === 0}
                  className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-slate-700 text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-50"
                >
                  {copiedUrls ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                  <span>{copiedUrls ? t('common.copied') : t('batchModal.copyClipboardBtn')}</span>
                </button>
              </div>

              <div className="border-t border-slate-800 pt-3 flex items-center justify-between">
                <div>
                  <h4 className="font-semibold text-slate-200">{t('batchModal.exportFormatJson')}</h4>
                  <p className="text-[11px] text-slate-400">
                    {t('downloadDetail.fileInfo')} + {t('downloadDetail.networkStats')}
                  </p>
                </div>
                <button
                  onClick={handleDownloadJson}
                  disabled={downloads.length === 0}
                  className="px-3.5 py-1.5 rounded-lg bg-cyan-950/60 hover:bg-cyan-900 text-cyan-300 border border-cyan-500/40 text-xs font-medium flex items-center gap-1.5 transition-colors disabled:opacity-50"
                >
                  <Download className="w-3.5 h-3.5" />
                  <span>{t('batchModal.downloadFileBtn')}</span>
                </button>
              </div>
            </div>

            <div className="flex justify-end pt-3 border-t border-slate-800 mt-auto">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-200 text-xs font-medium"
              >
                {t('common.close')}
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
