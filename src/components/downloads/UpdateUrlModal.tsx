import React, { useState } from 'react';
import { X, Link2, RefreshCw, AlertTriangle, ShieldCheck } from 'lucide-react';
import { DownloadItem } from '../../types/download';
import { formatBytes } from '../../lib/formatters';

interface UpdateUrlModalProps {
  item: DownloadItem | null;
  isOpen: boolean;
  onClose: () => void;
  onUpdateUrl: (id: string, newUrl: string) => Promise<void>;
}

export const UpdateUrlModal: React.FC<UpdateUrlModalProps> = ({
  item,
  isOpen,
  onClose,
  onUpdateUrl,
}) => {
  if (!isOpen || !item) return null;

  const [url, setUrl] = useState(item.url);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUrl = url.trim();
    if (!cleanUrl) {
      setError('Veuillez saisir une URL valide.');
      return;
    }

    if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
      setError('L\'URL doit impérativement débuter par http:// ou https://');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onUpdateUrl(item.id, cleanUrl);
      onClose();
    } catch (err: any) {
      setError(typeof err === 'string' ? err : err.message || 'Échec de la mise à jour');
    } finally {
      setSubmitting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm select-none">
      <div className="glass-card w-full max-w-lg rounded-2xl border border-slate-700/80 shadow-2xl p-6 relative animate-in fade-in zoom-in-95 duration-200">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800/60 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="p-2.5 rounded-xl gradient-accent shadow-glow-accent">
            <Link2 className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">Actualiser l'adresse du lien</h2>
            <p className="text-xs text-slate-400">
              Renouvelez l'URL d'un lien expiré sans perdre votre progression
            </p>
          </div>
        </div>

        {/* File and Progress Info */}
        <div className="mb-4 p-3 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1.5 text-xs">
          <div className="font-semibold text-slate-200 truncate">{item.file_name}</div>
          <div className="flex items-center gap-2 text-slate-400 font-mono text-[11px]">
            <span>Déjà téléchargé : <strong className="text-cyan-300">{formatBytes(item.downloaded_bytes)}</strong></span>
            <span>/</span>
            <span>{item.total_size ? formatBytes(item.total_size) : 'Taille inconnue'}</span>
          </div>
        </div>

        {/* Explanatory Alert */}
        <div className="mb-4 p-3 rounded-xl bg-cyan-950/30 border border-cyan-500/30 text-cyan-200 text-xs flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-cyan-400 flex-shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            Si le serveur a renvoyé une erreur <strong>HTTP 403 Forbidden</strong>, votre lien de téléchargement direct a expiré (très fréquent sur les gros fichiers de 15 Go+).
            Collez la nouvelle URL générée par votre navigateur ci-dessous pour reprendre immédiatement là où le téléchargement s'était arrêté.
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              Nouvelle URL de téléchargement :
            </label>
            <textarea
              rows={3}
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                if (error) setError(null);
              }}
              placeholder="https://serveur.com/nouveau-lien-temporaire..."
              className="w-full glass-input rounded-xl p-3 text-xs font-mono text-cyan-200 placeholder-slate-500 focus:ring-1 focus:ring-cyan-500/50 resize-none select-all"
            />
          </div>

          {error && (
            <div className="p-2.5 rounded-lg bg-rose-950/40 border border-rose-500/40 text-rose-300 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="pt-2 border-t border-slate-800 flex justify-end gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium text-xs transition-colors"
            >
              Annuler
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="flex items-center gap-1.5 px-4 py-2 rounded-xl text-xs font-semibold text-white bg-gradient-to-r from-purple-600 to-cyan-500 hover:from-purple-500 hover:to-cyan-400 shadow-glow-accent transition-all disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${submitting ? 'animate-spin' : ''}`} />
              <span>{submitting ? 'Mise à jour...' : 'Actualiser & Reprendre'}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
