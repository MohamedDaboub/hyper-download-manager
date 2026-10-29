import React, { useEffect, useState } from 'react';
import { DownloadItem, PreviewInfo } from '../../types/download';
import { apiInspectPreviewReadiness, apiOpenPreviewExternal } from '../../lib/tauri';

interface VideoPreviewModalProps {
  item: DownloadItem;
  onClose: () => void;
}

export const VideoPreviewModal: React.FC<VideoPreviewModalProps> = ({ item, onClose }) => {
  const [previewInfo, setPreviewInfo] = useState<PreviewInfo | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);
  const [isExternalOpening, setIsExternalOpening] = useState(false);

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
          setError(err?.toString() || 'Erreur lors de la préparation de la prévisualisation.');
          setLoading(false);
        }
      }
    };

    fetchPreview();

    const handleKeyDown = (e: KeyboardEvent) => {
      if (e.key === 'Escape') {
        onClose();
      }
    };
    window.addEventListener('keydown', handleKeyDown);

    return () => {
      mounted = false;
      window.removeEventListener('keydown', handleKeyDown);
    };
  }, [item.id, onClose]);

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

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-fade-in">
      <div
        className="relative w-full max-w-4xl bg-gray-950/95 border border-cyan-500/40 rounded-2xl shadow-2xl shadow-cyan-950/50 overflow-hidden flex flex-col max-h-[90vh]"
        onClick={(e) => e.stopPropagation()}
      >
        {/* Header */}
        <div className="flex items-center justify-between px-6 py-4 border-b border-gray-800 bg-gray-900/60">
          <div className="flex items-center space-x-3 truncate">
            <span className="flex h-3 w-3 relative">
              <span className="animate-ping absolute inline-flex h-full w-full rounded-full bg-cyan-400 opacity-75"></span>
              <span className="relative inline-flex rounded-full h-3 w-3 bg-cyan-500"></span>
            </span>
            <span className="text-xs font-mono tracking-widest text-cyan-400 uppercase font-semibold">
              HDM // STREAMING VIDEO PREVIEW
            </span>
            <span className="text-gray-400 text-sm truncate max-w-md font-mono" title={item.file_name}>
              {item.file_name}
            </span>
          </div>
          <button
            onClick={onClose}
            className="text-gray-400 hover:text-white p-1.5 rounded-lg hover:bg-gray-800 transition"
            title="Fermer (Echap)"
          >
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        {/* Video Player Box */}
        <div className="relative flex-1 bg-black flex items-center justify-center min-h-[360px] overflow-hidden">
          {loading ? (
            <div className="flex flex-col items-center justify-center space-y-3 p-8 text-cyan-400">
              <svg className="animate-spin h-8 w-8 text-cyan-500" fill="none" viewBox="0 0 24 24">
                <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4"></circle>
                <path
                  className="opacity-75"
                  fill="currentColor"
                  d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4zm2 5.291A7.962 7.962 0 014 12H0c0 3.042 1.135 5.824 3 7.938l3-2.647z"
                ></path>
              </svg>
              <span className="text-sm font-mono tracking-wide">Inspection des métadonnées vidéo...</span>
            </div>
          ) : error ? (
            <div className="flex flex-col items-center justify-center p-8 text-center text-red-400 space-y-2">
              <span className="text-2xl">⚠️</span>
              <p className="text-sm font-mono">{error}</p>
            </div>
          ) : previewInfo && previewInfo.stream_url ? (
            <video
              src={previewInfo.stream_url}
              controls
              autoPlay
              playsInline
              className="w-full h-full max-h-[60vh] object-contain bg-black shadow-inner"
            >
              Votre navigateur ne prend pas en charge la balise vidéo.
            </video>
          ) : (
            <div className="text-gray-400 text-sm font-mono p-8">Aucun flux disponible pour cette vidéo.</div>
          )}
        </div>

        {/* Technical HUD Overlay / Status Badges */}
        {previewInfo && (
          <div className="px-6 py-3 bg-gray-900/90 border-t border-gray-800 flex flex-wrap items-center justify-between gap-3 text-xs font-mono">
            <div className="flex flex-wrap items-center gap-2">
              <span className="px-2 py-0.5 rounded bg-cyan-950/80 border border-cyan-800 text-cyan-300 font-semibold uppercase">
                {previewInfo.format}
              </span>

              {previewInfo.is_faststart && (
                <span className="px-2 py-0.5 rounded bg-emerald-950/80 border border-emerald-800 text-emerald-300 flex items-center space-x-1">
                  <span>✨</span>
                  <span>Faststart Moov en tête</span>
                </span>
              )}

              {previewInfo.moov_detected && !previewInfo.is_faststart && (
                <span className="px-2 py-0.5 rounded bg-blue-950/80 border border-blue-800 text-blue-300">
                  Moov Indexé
                </span>
              )}

              <span className="text-gray-400 truncate max-w-xs">{previewInfo.message}</span>
            </div>

            <div className="flex items-center space-x-3 text-gray-400">
              <span className="text-[11px] text-gray-500">HTTP 206 Range Stream</span>
              <button
                onClick={handleOpenExternal}
                disabled={isExternalOpening}
                className="px-3 py-1.5 rounded-lg bg-gray-800 hover:bg-gray-700 text-cyan-300 border border-cyan-500/30 transition flex items-center space-x-1.5"
                title="Ouvrir dans VLC ou votre lecteur multimédia par défaut"
              >
                <span>🎬</span>
                <span>{isExternalOpening ? 'Ouverture...' : 'Lecteur Externe (VLC)'}</span>
              </button>
            </div>
          </div>
        )}
      </div>
    </div>
  );
};
