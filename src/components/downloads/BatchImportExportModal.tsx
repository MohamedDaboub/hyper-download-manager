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
      // Match http:// or https://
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
        // Try parsing JSON export
        const parsed = JSON.parse(content);
        if (Array.isArray(parsed)) {
          const urls = parsed
            .map((item) => (typeof item === 'string' ? item : item.url))
            .filter((u) => u && (u.startsWith('http://') || u.startsWith('https://')));
          setInputText(urls.join('\n'));
          return;
        }
      } catch {
        // Plain text file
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
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3 mb-5 flex-shrink-0">
          <div className="p-2.5 rounded-xl gradient-accent shadow-glow-accent">
            <ListPlus className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">Import / Export de Téléchargements</h2>
            <p className="text-xs text-slate-400">
              Ajoutez plusieurs liens simultanément ou sauvegardez votre file d'attente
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
            <span>📥 Importer des liens en masse</span>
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
            <span>📤 Exporter la file ({downloads.length})</span>
          </button>
        </div>

        {/* TAB 1: IMPORT */}
        {activeTab === 'import' && (
          <form onSubmit={handleImportSubmit} className="space-y-4 text-xs flex-1 flex flex-col">
            <div className="flex items-center justify-between">
              <label className="text-slate-300 font-semibold">
                Collez vos URL (une par ligne) :
              </label>
              <label className="flex items-center gap-1.5 text-cyan-400 hover:text-cyan-300 cursor-pointer font-medium">
                <FileText className="w-3.5 h-3.5" />
                <span>Charger un fichier .txt / .json</span>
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
              placeholder="https://serveur.com/fichier1.iso&#10;https://serveur.com/fichier2.zip&#10;https://serveur.com/fichier3.mkv"
              className="w-full glass-input rounded-xl p-3 font-mono text-[11px] text-cyan-200 placeholder-slate-600 focus:ring-1 focus:ring-cyan-500/50 resize-none select-all"
            />

            <div className="flex items-center justify-between text-[11px]">
              <span
                className={`font-semibold ${
                  detectedUrls.length > 0 ? 'text-emerald-400' : 'text-slate-500'
                }`}
              >
                {detectedUrls.length} URL{detectedUrls.length > 1 ? 's' : ''} valide{detectedUrls.length > 1 ? 's' : ''} détectée{detectedUrls.length > 1 ? 's' : ''}
              </span>
              <button
                type="button"
                onClick={() => setInputText('')}
                className="text-slate-500 hover:text-slate-300"
              >
                Effacer
              </button>
            </div>

            {/* Batch Options */}
            <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 grid grid-cols-1 md:grid-cols-2 gap-4">
              <div>
                <label className="block text-slate-300 font-semibold mb-1 flex items-center gap-1.5">
                  <Sliders className="w-3.5 h-3.5 text-cyan-400" />
                  <span>Flux parallèles par fichier :</span>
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
                    {streams} flux
                  </span>
                </div>
              </div>

              <div className="flex items-center justify-end">
                <label className="flex items-center gap-2 text-slate-300 cursor-pointer">
                  <input
                    type="checkbox"
                    checked={autoStart}
                    onChange={(e) => setAutoStart(e.target.checked)}
                    className="rounded bg-slate-950 border-slate-700 text-cyan-500 focus:ring-cyan-500"
                  />
                  <span>Démarrer automatiquement</span>
                </label>
              </div>
            </div>

            {/* Actions */}
            <div className="mt-auto pt-3 border-t border-slate-800 flex justify-end gap-2">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium transition-colors"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={detectedUrls.length === 0 || importing}
                className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-purple-600 to-cyan-500 hover:from-purple-500 hover:to-cyan-400 shadow-glow-accent transition-all disabled:opacity-40"
              >
                {importSuccess ? (
                  <>
                    <CheckCircle2 className="w-4 h-4 text-emerald-300" />
                    <span>Importé avec succès !</span>
                  </>
                ) : (
                  <>
                    <Download className="w-4 h-4" />
                    <span>
                      {importing
                        ? 'Ajout en cours...'
                        : `Ajouter les ${detectedUrls.length} téléchargement${detectedUrls.length > 1 ? 's' : ''}`}
                    </span>
                  </>
                )}
              </button>
            </div>
          </form>
        )}

        {/* TAB 2: EXPORT */}
        {activeTab === 'export' && (
          <div className="space-y-4 text-xs flex-1 flex flex-col">
            <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-3">
              <h3 className="font-semibold text-white">Exporter votre file de téléchargements</h3>
              <p className="text-slate-400 text-[11px] leading-relaxed">
                Vous pouvez exporter toutes les URLs actuelles vers le presse-papiers ou télécharger un fichier de sauvegarde JSON complet contenant les métadonnées de reprise.
              </p>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-2">
                <button
                  type="button"
                  onClick={handleCopyAllUrls}
                  className="flex items-center justify-center gap-2 p-3 rounded-xl bg-slate-800 hover:bg-slate-700 border border-slate-700 text-slate-200 font-semibold transition-colors"
                >
                  {copiedUrls ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4 text-cyan-400" />}
                  <span>{copiedUrls ? 'URLs copiées !' : 'Copier toutes les URLs'}</span>
                </button>

                <button
                  type="button"
                  onClick={handleDownloadJson}
                  className="flex items-center justify-center gap-2 p-3 rounded-xl bg-cyan-950/40 hover:bg-cyan-900/60 border border-cyan-500/30 text-cyan-300 font-semibold transition-colors"
                >
                  <Download className="w-4 h-4" />
                  <span>Télécharger la sauvegarde JSON</span>
                </button>
              </div>
            </div>

            {/* Preview of URLs to export */}
            <div className="flex-1 min-h-[140px] max-h-56 bg-slate-950 rounded-xl p-3 border border-slate-800 font-mono text-[11px] text-slate-300 overflow-y-auto select-all">
              {downloads.length > 0 ? (
                downloads.map((d, i) => (
                  <div key={d.id} className="truncate py-0.5">
                    <span className="text-slate-600 mr-2">{i + 1}.</span>
                    <span>{d.url}</span>
                  </div>
                ))
              ) : (
                <div className="text-slate-600 italic">Aucun téléchargement dans la file d'attente</div>
              )}
            </div>

            <div className="mt-auto pt-3 border-t border-slate-800 flex justify-end">
              <button
                onClick={onClose}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium transition-colors"
              >
                Fermer
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
