import React, { useEffect, useState } from 'react';
import { createPortal } from 'react-dom';
import {
  X,
  Film,
  AlertTriangle,
  Loader2,
  Sparkles,
  Info,
} from 'lucide-react';
import { DownloadItem, PreviewInfo } from '../../types/download';
import { apiInspectPreviewReadiness, apiOpenPreviewExternal } from '../../lib/tauri';
import { useI18n } from '../../lib/i18n';

interface VideoPreviewModalProps {
  item: DownloadItem;
  onClose: () => void;
}

export const VideoPreviewModal: React.FC<VideoPreviewModalProps> = ({ item, onClose }) => {
  const { t, language } = useI18n();
  const [previewInfo, setPreviewInfo] = useState<PreviewInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isExternalOpening, setIsExternalOpening] = useState(false);

  // Lock body scroll and register Escape listener
  useEffect(() => {
    const originalOverflow = document.body.style.overflow;
    document.body.style.overflow = 'hidden';

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        e.preventDefault();
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      document.body.style.overflow = originalOverflow;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [onClose]);

  // Inspect preview readiness on mount
  useEffect(() => {
    let mounted = true;

    const fetchPreview = async () => {
      try {
        const info = await apiInspectPreviewReadiness(item.id);
        if (mounted) {
          setPreviewInfo(info);
          setLoading(false);
        }
      } catch (err: any) {
        if (mounted) {
          setError(
            err?.toString() ||
              (language === 'fr'
                ? 'Erreur lors de la préparation de la prévisualisation.'
                : 'Error preparing video preview.')
          );
          setLoading(false);
        }
      }
    };

    fetchPreview();

    return () => {
      mounted = false;
    };
  }, [item.id, language]);

  const handleOpenExternal = async () => {
    setIsExternalOpening(true);
    try {
      await apiOpenPreviewExternal(item.id);
    } catch (err: any) {
      alert(`Erreur lecteur externe : ${err}`);
    } finally {
      setIsExternalOpening(false);
    }
  };

  const modalContent = (
    <div
      className="fixed inset-0 z-[99999] flex items-center justify-center p-3 sm:p-6 bg-black/85 backdrop-blur-md animate-fade-in select-none"
      onClick={onClose}
      role="dialog"
      aria-modal="true"
      aria-label="Aperçu vidéo"
    >
      <div
        className="relative w-full max-w-4xl max-h-[92vh] bg-slate-950/95 border border-cyan-500/40 rounded-2xl shadow-2xl shadow-cyan-950/60 overflow-hidden flex flex-col"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header (shrink-0 so it is NEVER pushed off-screen) */}
        <div className="shrink-0 flex items-center justify-between px-5 py-3.5 border-b border-slate-800 bg-slate-900/90 backdrop-blur">
          <div className="flex items-center space-x-3 truncate">
            <span className="flex h-3 w-3 relative shrink-0">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-cyan-500"></span>
            </span>
            <div className="flex flex-col min-w-0">
              <span className="text-[11px] font-mono tracking-widest text-cyan-400 uppercase font-semibold">
                HDM // {language === 'fr' ? 'APERÇU VIDÉO STREAMING' : 'STREAMING VIDEO PREVIEW'}
              </span>
              <span className="text-slate-300 text-xs sm:text-sm truncate max-w-md font-mono" title={item.file_name}>
                {item.file_name}
              </span>
            </div>
          </div>

          {/* Prominent Close button in top-right */}
          <button
            type="button"
            onClick={onClose}
            className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg bg-rose-500/15 hover:bg-rose-500/25 border border-rose-500/40 text-rose-300 hover:text-white transition shadow-sm group focus:outline-none focus:ring-2 focus:ring-rose-400 shrink-0 ml-3"
            title={`${t('common.close')} (Echap)`}
            aria-label={t('common.close')}
          >
            <X className="w-4 h-4 text-rose-400 group-hover:scale-110 transition-transform" />
            <span className="text-xs font-semibold uppercase tracking-wider">{t('common.close')}</span>
            <kbd className="hidden sm:inline-block px-1.5 py-0.5 text-[10px] bg-slate-800/90 text-slate-400 rounded border border-slate-700 font-mono">
              ESC
            </kbd>
          </button>
        </div>

        {/* Video Player Box (flex-1 min-h-0 with max-h to prevent overflow) */}
        <div className="relative flex-1 min-h-[220px] max-h-[58vh] bg-black flex items-center justify-center overflow-hidden">
          {loading ? (
            <div className="flex flex-col items-center justify-center space-y-3 p-8 text-cyan-400">
              <Loader2 className="animate-spin h-8 w-8 text-cyan-400" />
              <span className="text-sm font-mono tracking-wide">
                {language === 'fr'
                  ? 'Inspection des métadonnées vidéo (Moov/Faststart)...'
                  : 'Inspecting video metadata (Moov/Faststart)...'}
              </span>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center p-8 text-center text-rose-400 space-y-3">
              <AlertTriangle className="w-10 h-10 text-rose-500" />
              <p className="text-sm font-mono max-w-md">{error}</p>
              <button
                onClick={onClose}
                className="mt-2 px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium"
              >
                {t('common.close')}
              </button>
            </div>
          ) : previewInfo && !previewInfo.can_preview ? (
            <div className="flex flex-col items-center justify-center p-8 text-center text-slate-300 space-y-3 max-w-md">
              <Info className="w-10 h-10 text-amber-400" />
              <p className="text-sm font-medium text-amber-200">
                {language === 'fr' ? 'Aperçu non disponible pour l’instant' : 'Preview not available yet'}
              </p>
              <p className="text-xs text-slate-400 font-mono">
                {previewInfo.message ||
                  (language === 'fr'
                    ? 'Le fichier local n’a pas encore accumulé assez de données pour l’indexation.'
                    : 'The local file does not have enough data downloaded yet.')}
              </p>
              <div className="flex items-center gap-2 pt-2">
                <button
                  onClick={onClose}
                  className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 text-xs font-medium"
                >
                  {t('common.close')}
                </button>
              </div>
            </div>
          ) : previewInfo && previewInfo.stream_url ? (
            <video
              src={previewInfo.stream_url}
              controls
              autoPlay
              playsInline
              className="w-full h-full max-h-[58vh] object-contain bg-black shadow-inner"
            >
              {language === 'fr'
                ? 'Votre navigateur ne prend pas en charge la balise vidéo.'
                : 'Your browser does not support the video tag.'}
            </video>
          ) : (
            <div className="text-slate-400 text-sm font-mono p-8 text-center">
              {language === 'fr'
                ? 'Aucun flux vidéo disponible pour cet élément.'
                : 'No video stream available for this item.'}
            </div>
          )}
        </div>

        {/* Technical HUD Overlay / Status Badges Footer (shrink-0) */}
        <div className="shrink-0 px-5 py-3 bg-slate-900/95 border-t border-slate-800 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
          <div className="flex flex-wrap items-center gap-2 min-w-0">
            {previewInfo && (
              <>
                <span className="px-2 py-0.5 rounded bg-cyan-950/80 border border-cyan-800 text-cyan-300 font-semibold uppercase text-[11px]">
                  {previewInfo.format || 'VIDÉO'}
                </span>

                {previewInfo.is_faststart && (
                  <span className="px-2 py-0.5 rounded bg-emerald-950/80 border border-emerald-800 text-emerald-300 flex items-center space-x-1 text-[11px]">
                    <Sparkles className="w-3 h-3" />
                    <span>Faststart Moov OK</span>
                  </span>
                )}

                {previewInfo.moov_detected && !previewInfo.is_faststart && (
                  <span className="px-2 py-0.5 rounded bg-blue-950/80 border border-blue-800 text-blue-300 text-[11px]">
                    Moov Indexé
                  </span>
                )}

                <span className="text-slate-400 truncate max-w-xs text-[11px]" title={previewInfo.message}>
                  {previewInfo.message}
                </span>
              </>
            )}
          </div>

          {/* Action buttons on the right side */}
          <div className="flex items-center space-x-2.5 shrink-0">
            <span className="text-[11px] text-slate-500 hidden sm:inline">HTTP 206 Range Stream</span>

            {/* External VLC player button */}
            <button
              type="button"
              onClick={handleOpenExternal}
              disabled={isExternalOpening}
              className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-cyan-300 border border-cyan-500/30 transition flex items-center space-x-1.5 text-xs font-medium disabled:opacity-50"
              title={
                language === 'fr'
                  ? 'Ouvrir dans VLC ou votre lecteur multimédia externe par défaut'
                  : 'Open in VLC or default media player'
              }
            >
              <Film className="w-3.5 h-3.5" />
              <span>
                {isExternalOpening
                  ? language === 'fr'
                    ? 'Ouverture...'
                    : 'Opening...'
                  : 'Lecteur Externe (VLC)'}
              </span>
            </button>

            {/* Second explicit Close button in bottom-right */}
            <button
              type="button"
              onClick={onClose}
              className="px-3.5 py-1.5 rounded-lg bg-slate-800 hover:bg-rose-950/80 text-slate-200 hover:text-rose-200 border border-slate-700 hover:border-rose-500/50 transition flex items-center space-x-1.5 text-xs font-medium"
              title={`${t('common.close')} (Echap)`}
            >
              <X className="w-3.5 h-3.5 text-rose-400" />
              <span>{t('common.close')}</span>
            </button>
          </div>
        </div>
      </div>
    </div>
  );

  // Render via React Portal to document.body to break out of any parent stacking context or overflow
  if (typeof document !== 'undefined') {
    return createPortal(modalContent, document.body);
  }

  return modalContent;
};
