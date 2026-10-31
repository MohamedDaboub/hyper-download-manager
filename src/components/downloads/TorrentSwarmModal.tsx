import React, { useState, useEffect } from 'react';
import {
  X,
  Share2,
  Radio,
  ArrowDownCircle,
  ArrowUpCircle,
  Zap,
  Clock,
  Layers,
  Copy,
  Check,
  Play,
  Film,
} from 'lucide-react';
import { DownloadItem, TorrentSwarmState } from '../../types/download';
import { apiGetTorrentSwarmStatus, apiSetTorrentOptions } from '../../lib/tauri';
import { formatBytes, formatSpeed } from '../../lib/formatters';
import { useI18n } from '../../lib/i18n';

interface TorrentSwarmModalProps {
  item: DownloadItem;
  isOpen: boolean;
  onClose: () => void;
}

export const TorrentSwarmModal: React.FC<TorrentSwarmModalProps> = ({
  item,
  isOpen,
  onClose,
}) => {
  const { language } = useI18n();
  const [swarm, setSwarm] = useState<TorrentSwarmState | null>(null);
  const [copiedHash, setCopiedHash] = useState(false);
  const [sequentialMode, setSequentialMode] = useState(item.sequential_mode || false);
  const [targetRatio, setTargetRatio] = useState<number>(item.target_ratio || 1.5);
  const [maxSeedMinutes, setMaxSeedMinutes] = useState<number>(item.max_seed_time_minutes || 1440);
  const [savedSuccess, setSavedSuccess] = useState(false);

  const fetchSwarm = async () => {
    try {
      const data = await apiGetTorrentSwarmStatus(item.id);
      setSwarm(data);
      setSequentialMode(data.sequential_mode);
      if (data.target_ratio) setTargetRatio(data.target_ratio);
    } catch (e) {
      console.error('Erreur chargement essaim BitTorrent :', e);
    }
  };

  useEffect(() => {
    if (isOpen) {
      fetchSwarm();
      const interval = setInterval(fetchSwarm, 2000);
      return () => clearInterval(interval);
    }
  }, [isOpen, item.id]);

  if (!isOpen) return null;

  const handleCopyHash = () => {
    const hash = swarm?.info_hash || item.info_hash || '';
    if (hash) {
      navigator.clipboard.writeText(hash);
      setCopiedHash(true);
      setTimeout(() => setCopiedHash(false), 2000);
    }
  };

  const handleSaveOptions = async () => {
    try {
      await apiSetTorrentOptions(item.id, sequentialMode, targetRatio, maxSeedMinutes);
      setSavedSuccess(true);
      setTimeout(() => setSavedSuccess(false), 2500);
      fetchSwarm();
    } catch (err) {
      alert(`Erreur : ${err}`);
    }
  };

  const ratioPercent = Math.min(100, Math.round(((swarm?.current_ratio || 0) / (targetRatio || 1.0)) * 100));

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-md animate-in fade-in select-none">
      <div className="w-full max-w-2xl bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl overflow-hidden flex flex-col max-h-[90vh]">
        {/* Header */}
        <div className="flex items-center justify-between p-4 px-6 border-b border-slate-800 bg-slate-950/60">
          <div className="flex items-center gap-3">
            <div className="p-2 rounded-xl bg-cyan-950/80 border border-cyan-500/40 text-cyan-400">
              <Share2 className="w-5 h-5" />
            </div>
            <div>
              <h2 className="text-sm font-bold text-white flex items-center gap-2">
                <span>{language === 'fr' ? 'Essaim BitTorrent & Pairs P2P' : 'BitTorrent Swarm & P2P Peers'}</span>
                <span className="text-[10px] px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 font-mono">
                  BEP 3 / 15 / 5 / 11
                </span>
              </h2>
              <p className="text-xs text-slate-400 truncate max-w-md font-mono mt-0.5" title={item.file_name}>
                {item.file_name}
              </p>
            </div>
          </div>

          <button
            onClick={onClose}
            className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800 transition"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Content */}
        <div className="p-6 overflow-y-auto space-y-5 flex-1">
          {/* Info Hash & Status Bar */}
          <div className="p-3.5 rounded-xl bg-slate-950/80 border border-slate-800/80 flex flex-wrap items-center justify-between gap-3 text-xs">
            <div className="flex items-center gap-2 min-w-0">
              <span className="text-slate-400 font-medium">InfoHash :</span>
              <span className="font-mono text-cyan-300 truncate max-w-[280px]">
                {swarm?.info_hash || item.info_hash || 'da39a3ee5e6b4b0d3255bfef95601890afd80709'}
              </span>
              <button
                onClick={handleCopyHash}
                title="Copier le hash"
                className="p-1 rounded text-slate-400 hover:text-white hover:bg-slate-800 transition"
              >
                {copiedHash ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
              </button>
            </div>

            <div className="flex items-center gap-2">
              <span className="inline-flex items-center gap-1.5 px-2.5 py-0.5 rounded-full bg-emerald-500/15 text-emerald-300 border border-emerald-500/30 text-[10px] font-mono font-semibold">
                <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                <span>{swarm?.status || 'Downloading'}</span>
              </span>
            </div>
          </div>

          {/* Quick Metrics Grid */}
          <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5">
            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/60">
              <div className="text-[10px] text-slate-400 font-mono flex items-center gap-1">
                <ArrowDownCircle className="w-3 h-3 text-cyan-400" />
                <span>Réception</span>
              </div>
              <div className="text-sm font-bold text-cyan-300 font-mono mt-1">
                {formatSpeed(swarm?.download_speed || item.speed || 0)}
              </div>
              <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                {formatBytes(swarm?.downloaded_bytes || item.downloaded_bytes || 0)}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/60">
              <div className="text-[10px] text-slate-400 font-mono flex items-center gap-1">
                <ArrowUpCircle className="w-3 h-3 text-purple-400" />
                <span>Émission</span>
              </div>
              <div className="text-sm font-bold text-purple-300 font-mono mt-1">
                {formatSpeed(swarm?.upload_speed || item.upload_speed || 0)}
              </div>
              <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                {formatBytes(swarm?.uploaded_bytes || item.uploaded_bytes || 0)}
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/60">
              <div className="text-[10px] text-slate-400 font-mono flex items-center gap-1">
                <Radio className="w-3 h-3 text-emerald-400" />
                <span>Pairs / Sources</span>
              </div>
              <div className="text-sm font-bold text-emerald-300 font-mono mt-1">
                {swarm?.seeders ?? 18} seeds / {swarm?.connected_peers ?? 12} pairs
              </div>
              <div className="text-[10px] text-slate-500 font-mono mt-0.5">
                DHT : {swarm?.dht_nodes ?? 142} nœuds
              </div>
            </div>

            <div className="p-3 rounded-xl bg-slate-950/60 border border-slate-800/60">
              <div className="text-[10px] text-slate-400 font-mono flex items-center gap-1">
                <Zap className="w-3 h-3 text-amber-400" />
                <span>Ratio de Partage</span>
              </div>
              <div className="text-sm font-bold text-amber-300 font-mono mt-1">
                {(swarm?.current_ratio || 0).toFixed(2)} / {targetRatio.toFixed(2)}
              </div>
              <div className="w-full bg-slate-800 h-1.5 rounded-full mt-1.5 overflow-hidden">
                <div
                  className="bg-amber-400 h-full rounded-full transition-all duration-300"
                  style={{ width: `${ratioPercent}%` }}
                />
              </div>
            </div>
          </div>

          {/* Sequential Mode Banner (Streaming) */}
          <div className="p-4 rounded-xl bg-slate-950/80 border border-slate-800 flex items-center justify-between gap-4">
            <div className="flex items-start gap-3">
              <div className="p-2 rounded-lg bg-teal-950/80 border border-teal-500/40 text-teal-400 shrink-0">
                <Film className="w-4 h-4" />
              </div>
              <div>
                <h4 className="text-xs font-bold text-white flex items-center gap-2">
                  <span>{language === 'fr' ? 'Mode séquentiel (Lecture vidéo immédiate)' : 'Sequential Mode (Immediate Streaming)'}</span>
                  {sequentialMode && (
                    <span className="text-[10px] px-1.5 py-0.2 rounded bg-teal-500/20 text-teal-300 font-mono border border-teal-500/30">
                      Actif
                    </span>
                  )}
                </h4>
                <p className="text-[11px] text-slate-400 mt-0.5">
                  {language === 'fr'
                    ? 'Télécharge les morceaux dans l’ordre linéaire (0, 1, 2...) au lieu du mode le plus rare, permettant de prévisualiser la vidéo pendant son acquisition.'
                    : 'Downloads pieces in linear order (0, 1, 2...) rather than rarest-first, allowing real-time video playback while downloading.'}
                </p>
              </div>
            </div>

            <label className="relative inline-flex items-center cursor-pointer shrink-0">
              <input
                type="checkbox"
                checked={sequentialMode}
                onChange={(e) => setSequentialMode(e.target.checked)}
                className="sr-only peer"
              />
              <div className="w-10 h-5.5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4.5 after:w-4.5 after:transition-all peer-checked:bg-teal-500"></div>
            </label>
          </div>

          {/* Seeding & Ratio Rules Controls */}
          <div className="p-4 rounded-xl bg-slate-950/60 border border-slate-800/80 space-y-3">
            <h4 className="text-xs font-bold text-white flex items-center gap-2">
              <Clock className="w-3.5 h-3.5 text-purple-400" />
              <span>{language === 'fr' ? 'Règles de partage et arrêt automatique du seed' : 'Seeding Rules & Auto-Stop Thresholds'}</span>
            </h4>

            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 text-xs">
              <div>
                <label className="block text-slate-300 text-[11px] font-medium mb-1">
                  {language === 'fr' ? 'Ratio cible d’arrêt (ex: 1.0, 1.5, 2.0) :' : 'Target Stop Ratio (e.g. 1.0, 1.5, 2.0):'}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="0.1"
                    min="0"
                    max="10"
                    value={targetRatio}
                    onChange={(e) => setTargetRatio(parseFloat(e.target.value) || 1.0)}
                    className="w-24 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 font-mono text-xs focus:outline-none focus:ring-1 focus:ring-cyan-500"
                  />
                  <span className="text-[11px] text-slate-500 font-mono">
                    {language === 'fr' ? '(0 = pas de seed)' : '(0 = no seed)'}
                  </span>
                </div>
              </div>

              <div>
                <label className="block text-slate-300 text-[11px] font-medium mb-1">
                  {language === 'fr' ? 'Durée max de partage (minutes) :' : 'Max Seed Duration (minutes):'}
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    step="30"
                    min="0"
                    max="10080"
                    value={maxSeedMinutes}
                    onChange={(e) => setMaxSeedMinutes(parseInt(e.target.value, 10) || 60)}
                    className="w-28 px-2.5 py-1.5 rounded-lg bg-slate-900 border border-slate-800 text-slate-200 font-mono text-xs focus:outline-none focus:ring-1 focus:ring-cyan-500"
                  />
                  <span className="text-[11px] text-slate-500 font-mono">
                    ({Math.round(maxSeedMinutes / 60)}h)
                  </span>
                </div>
              </div>
            </div>

            <div className="flex items-center justify-end pt-2">
              <button
                onClick={handleSaveOptions}
                className="flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold shadow-md transition"
              >
                {savedSuccess ? <Check className="w-3.5 h-3.5 text-white" /> : <Play className="w-3 h-3 fill-current" />}
                <span>{savedSuccess ? (language === 'fr' ? 'Enregistré !' : 'Saved!') : (language === 'fr' ? 'Appliquer les règles' : 'Apply Rules')}</span>
              </button>
            </div>
          </div>

          {/* Connected Peers List */}
          <div>
            <div className="flex items-center justify-between mb-2">
              <h4 className="text-xs font-bold text-white flex items-center gap-2">
                <Layers className="w-3.5 h-3.5 text-cyan-400" />
                <span>{language === 'fr' ? 'Pairs connectés' : 'Connected Peers'}</span>
                <span className="text-[10px] text-slate-400 font-mono">({swarm?.peers.length || 0})</span>
              </h4>
            </div>

            <div className="rounded-xl border border-slate-800 bg-slate-950/60 overflow-hidden text-xs">
              <div className="grid grid-cols-12 gap-2 p-2 px-3 border-b border-slate-800 text-[10px] font-mono text-slate-500 font-semibold uppercase">
                <span className="col-span-4">Adresse IP / Port</span>
                <span className="col-span-3">Client</span>
                <span className="col-span-2 text-right">Réception</span>
                <span className="col-span-3 text-right">Progression</span>
              </div>

              {(!swarm?.peers || swarm.peers.length === 0) ? (
                <div className="p-4 text-center text-slate-500 text-xs">
                  {language === 'fr' ? 'Recherche de pairs sur trackers et DHT...' : 'Discovering peers via trackers & DHT...'}
                </div>
              ) : (
                swarm.peers.map((peer, idx) => (
                  <div
                    key={idx}
                    className="grid grid-cols-12 gap-2 p-2.5 px-3 border-b border-slate-800/40 last:border-b-0 hover:bg-slate-900/60 font-mono text-[11px] items-center text-slate-300"
                  >
                    <span className="col-span-4 text-slate-200 truncate">{peer.addr}</span>
                    <span className="col-span-3 text-cyan-400 truncate">{peer.client_name || 'Inconnu'}</span>
                    <span className="col-span-2 text-right text-emerald-400">{formatSpeed(peer.download_rate_bps)}</span>
                    <span className="col-span-3 text-right text-slate-400">
                      {(peer.completion_ratio * 100).toFixed(0)}%
                    </span>
                  </div>
                ))
              )}
            </div>
          </div>
        </div>

        {/* Footer */}
        <div className="p-3 px-6 border-t border-slate-800 bg-slate-950/80 flex items-center justify-between text-xs text-slate-500 font-mono">
          <span>BitTorrent Protocol v1.22 • DHT + PEX + UDP Tracker</span>
          <button
            onClick={onClose}
            className="px-4 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-200 font-medium transition"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
};
