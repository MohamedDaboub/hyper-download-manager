import React, { useState } from 'react';
import { X, Link2, RefreshCw, AlertTriangle, ShieldCheck } from 'lucide-react';
import { DownloadItem } from '../../types/download';
import { formatBytes } from '../../lib/formatters';
import { useI18n } from '../../lib/i18n';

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
  const { t } = useI18n();
  if (!isOpen || !item) return null;

  const [url, setUrl] = useState(item.url);
  const [submitting, setSubmitting] = useState(false);
  const [error, setError] = useState<string | null>(null);

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    const cleanUrl = url.trim();
    if (!cleanUrl) {
      setError(t('common.error'));
      return;
    }

    if (!cleanUrl.startsWith('http://') && !cleanUrl.startsWith('https://')) {
      setError('http:// / https://');
      return;
    }

    setSubmitting(true);
    setError(null);
    try {
      await onUpdateUrl(item.id, cleanUrl);
      onClose();
    } catch (err: any) {
      setError(typeof err === 'string' ? err : err.message || t('common.error'));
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
          title={t('common.close')}
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="p-2.5 rounded-xl gradient-accent shadow-glow-accent">
            <Link2 className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">{t('updateUrlModal.title')}</h2>
            <p className="text-xs text-slate-400">
              {t('updateUrlModal.subtitle')}
            </p>
          </div>
        </div>

        {/* File and Progress Info */}
        <div className="mb-4 p-3 rounded-xl bg-slate-900/80 border border-slate-800 space-y-1.5 text-xs">
          <div className="font-semibold text-slate-200 truncate">{item.file_name}</div>
          <div className="flex items-center gap-2 text-slate-400 font-mono text-[11px]">
            <span>{formatBytes(item.downloaded_bytes)}</span>
            <span>/</span>
            <span>{item.total_size ? formatBytes(item.total_size) : t('common.unknown')}</span>
          </div>
        </div>

        {/* Explanatory Alert */}
        <div className="mb-4 p-3 rounded-xl bg-cyan-950/30 border border-cyan-500/30 text-cyan-200 text-xs flex items-start gap-2.5">
          <ShieldCheck className="w-4 h-4 text-cyan-400 flex-shrink-0 mt-0.5" />
          <p className="leading-relaxed">
            {t('updateUrlModal.helpText')}
          </p>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          <div>
            <label className="block text-xs font-semibold text-slate-300 mb-1.5">
              {t('updateUrlModal.newUrlLabel')}
            </label>
            <textarea
              rows={3}
              value={url}
              onChange={(e) => {
                setUrl(e.target.value);
                setError(null);
              }}
              placeholder={t('updateUrlModal.newUrlPlaceholder')}
              className="w-full glass-input rounded-xl px-3 py-2 text-xs font-mono text-slate-100 placeholder-slate-500 focus:outline-none focus:ring-2 focus:ring-cyan-500/50 resize-none break-all"
            />
          </div>

          {error && (
            <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-500/40 text-rose-300 text-xs flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 flex-shrink-0" />
              <span>{error}</span>
            </div>
          )}

          <div className="flex justify-end gap-3 pt-2">
            <button
              type="button"
              onClick={onClose}
              disabled={submitting}
              className="px-4 py-2 rounded-xl bg-transparent hover:bg-slate-800/80 text-slate-300 text-xs font-medium transition-colors"
            >
              {t('common.cancel')}
            </button>
            <button
              type="submit"
              disabled={submitting}
              className="px-5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold shadow-glow-cyan/20 flex items-center gap-2 transition-all disabled:opacity-50"
            >
              <RefreshCw className={`w-3.5 h-3.5 ${submitting ? 'animate-spin' : ''}`} />
              <span>{submitting ? t('updateUrlModal.updating') : t('updateUrlModal.updateBtn')}</span>
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
