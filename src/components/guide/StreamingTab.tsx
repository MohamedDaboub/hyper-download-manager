import React from 'react';
import {
  Play,
  Layers,
  FileVideo,
  Zap,
  Lock,
} from 'lucide-react';
import { useI18n } from '../../lib/i18n';

export const StreamingTab: React.FC = () => {
  const { language } = useI18n();
  const isFr = language === 'fr';

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Play className="w-5 h-5 text-rose-400" />
            <span>
              {isFr
                ? 'Streaming Multimédia HLS & DASH : Déchiffrement AES-128 & FastStart'
                : 'Multimedia Streaming HLS & DASH: AES-128 Decryption & FastStart'}
            </span>
          </h2>
          <span className="px-2.5 py-1 rounded-full bg-rose-500/20 text-rose-300 border border-rose-500/30 font-mono text-xs">
            Apple HLS .m3u8 • MPEG-DASH .mpd • AES-128 CBC • MP4 Moov Atom
          </span>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed">
          {isFr
            ? 'Hyper Download Manager capture et assemble les flux vidéo segmentés des plateformes modernes : analyse des manifestes HLS/DASH, téléchargement en parallèle des chunks .ts/.m4s, déchiffrement AES-128 en direct et réorganisation de l\'atome moov MP4 pour permettre la prévisualisation instantanée sans attendre la fin du téléchargement.'
            : 'Hyper Download Manager captures and stitches adaptive segmented media streams from modern platforms: parses HLS/DASH manifests, downloads .ts/.m4s chunks in parallel, decrypts AES-128 on-the-fly, and rearranges MP4 moov atoms for instant live playback preview.'}
        </p>

        {/* 4 Core Capabilities */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2">
          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-rose-500/30 space-y-1.5">
            <div className="flex items-center gap-2 text-rose-300 font-bold text-xs">
              <Play className="w-4 h-4 text-rose-400" />
              <span>Apple HLS (.m3u8)</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {isFr
                ? 'Résolution des Master Playlists, choix automatique de la résolution maximale et concaténation binaire.'
                : 'Parses Master Playlists, automatically picks highest bitrate resolution, and concatenates segments.'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-purple-500/30 space-y-1.5">
            <div className="flex items-center gap-2 text-purple-300 font-bold text-xs">
              <Lock className="w-4 h-4 text-purple-400" />
              <span>Déchiffrement AES-128</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {isFr
                ? 'Parseur #EXT-X-KEY, récupération de la clé binaire 16 octets et déchiffrement CBC à la volée.'
                : 'Parses #EXT-X-KEY tags, fetches 16-byte keys, and decrypts CBC streams in memory.'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-blue-500/30 space-y-1.5">
            <div className="flex items-center gap-2 text-blue-300 font-bold text-xs">
              <Layers className="w-4 h-4 text-blue-400" />
              <span>MPEG-DASH (.mpd)</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {isFr
                ? 'Parseur XML SegmentTemplate ($Number$, $Time$) et multiplexage audio/vidéo synchronisé.'
                : 'XML SegmentTemplate parsing ($Number$, $Time$) and synchronized audio/video track multiplexing.'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-emerald-500/30 space-y-1.5">
            <div className="flex items-center gap-2 text-emerald-300 font-bold text-xs">
              <Zap className="w-4 h-4 text-emerald-400" />
              <span>FastStart Moov Atom</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {isFr
                ? 'Déplacement du bloc moov avant le bloc mdat : lecture vidéo immédiate pendant le téléchargement.'
                : 'Relocates moov atom before mdat payload: instant video preview during active download.'}
            </p>
          </div>
        </div>
      </div>

      {/* Technical breakdown: HLS & AES-128 */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <FileVideo className="w-4 h-4 text-rose-400" />
            <span>{isFr ? 'Structure d\'un Flux HLS (.m3u8)' : 'Structure of an HLS Stream (.m3u8)'}</span>
          </h3>
          <p className="text-xs text-slate-300 leading-relaxed">
            {isFr
              ? 'Le protocole HLS découpe un média en centaines de petits fichiers TS ou MP4 de 2 à 6 secondes. HDM analyse la liste et télécharge les segments en parallèle plutôt qu\'un par un :'
              : 'HLS slices media into hundreds of 2-to-6 second TS or MP4 chunks. HDM parses the playlist and streams chunks concurrently instead of sequentially:'}
          </p>

          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 font-mono text-[11px] text-slate-300 space-y-1">
            <div className="text-rose-400">#EXTM3U</div>
            <div>#EXT-X-VERSION:3</div>
            <div className="text-purple-400">#EXT-X-KEY:METHOD=AES-128,URI="https://cdn.example.com/key.bin"</div>
            <div>#EXTINF:6.000,</div>
            <div className="text-cyan-400">segment_0001.ts</div>
            <div>#EXTINF:6.000,</div>
            <div className="text-cyan-400">segment_0002.ts</div>
          </div>
        </div>

        <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Lock className="w-4 h-4 text-purple-400" />
            <span>{isFr ? 'Déchiffrement AES-128-CBC en Mémoire' : 'In-Memory AES-128-CBC Decryption'}</span>
          </h3>
          <p className="text-xs text-slate-300 leading-relaxed">
            {isFr
              ? 'Si le manifeste contient une balise #EXT-X-KEY avec METHOD=AES-128, le moteur effectue les étapes suivantes avant toute écriture sur disque :'
              : 'When the manifest includes #EXT-X-KEY with METHOD=AES-128, the Rust engine runs these steps before writing to disk:'}
          </p>

          <ol className="text-xs text-slate-300 space-y-2 list-decimal list-inside">
            <li>
              <span className="font-semibold text-white">{isFr ? 'Récupération de la clé :' : 'Key Acquisition:'}</span>{' '}
              {isFr
                ? 'Téléchargement de la clé de 16 octets avec transmission des en-têtes d\'authentification / cookies.'
                : 'Downloads the 16-byte cryptographic key with cookies and auth headers.'}
            </li>
            <li>
              <span className="font-semibold text-white">{isFr ? 'Calcul du vecteur IV :' : 'IV Derivation:'}</span>{' '}
              {isFr
                ? 'Utilisation de l\'IV explicite en hexadécimal ou du numéro de séquence du segment sur 128 bits.'
                : 'Uses explicit hex IV tag or 128-bit segment sequence counter.'}
            </li>
            <li>
              <span className="font-semibold text-white">{isFr ? 'Déchiffrement CBC :' : 'CBC Decryption:'}</span>{' '}
              {isFr
                ? 'Déchiffrement AES-128 avec remplissage PKCS#7 en mémoire tampon Tokio sans laisser de segments chiffrés sur le disque.'
                : 'Decrypts AES-128 with PKCS#7 padding in memory buffers without persisting encrypted fragments on disk.'}
            </li>
          </ol>
        </div>
      </div>

      {/* FastStart Moov Atom Section */}
      <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-4">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Zap className="w-4 h-4 text-emerald-400" />
          <span>
            {isFr
              ? 'Optimisation FastStart & Priorisation de l\'Atome Moov (Prévisualisation Directe)'
              : 'FastStart Optimization & Moov Atom Prioritization (Instant Preview)'}
          </span>
        </h3>
        <p className="text-xs text-slate-300 leading-relaxed">
          {isFr
            ? 'Dans un conteneur MP4 standard, la table des métadonnées (durée, codecs, pistes audio, index des images clés) est stockée dans l\'atome moov, situé traditionnellement à la toute fin du fichier. Un lecteur vidéo ne peut pas lire le fichier tant que cet atome n\'a pas été lu.'
            : 'In standard MP4 files, track metadata and keyframe indices live inside the moov atom, usually placed at the very end. Standard video players refuse playback until this footer is present.'}
        </p>

        <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs font-mono">
          <div className="p-3.5 rounded-xl bg-slate-950 border border-rose-500/30 space-y-1.5">
            <span className="text-rose-400 font-bold text-[11px] uppercase">
              {isFr ? 'MP4 Classique (Non-optimisé)' : 'Standard MP4 (Unoptimized)'}
            </span>
            <div className="p-2 rounded bg-slate-900 border border-slate-800 text-slate-400 text-[10px]">
              [ ftyp ] [ &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; mdat (données vidéo 4 Go) &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; ] [ moov ]
            </div>
            <p className="text-slate-400 font-sans text-[11px]">
              {isFr
                ? 'Le lecteur doit attendre 100% de complétion pour lire la table moov située à la fin.'
                : 'Players must wait for 100% completion to read the moov index at the file end.'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-950 border border-emerald-500/30 space-y-1.5">
            <span className="text-emerald-400 font-bold text-[11px] uppercase">
              {isFr ? 'MP4 FastStart HDM (Optimisé)' : 'HDM FastStart MP4 (Optimized)'}
            </span>
            <div className="p-2 rounded bg-slate-900 border border-slate-800 text-emerald-300 text-[10px]">
              [ ftyp ] [ moov ] [ &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; mdat (données vidéo progressives) &nbsp;&nbsp;&nbsp;&nbsp;&nbsp;&nbsp; ]
            </div>
            <p className="text-slate-400 font-sans text-[11px]">
              {isFr
                ? 'L\'atome moov est déplacé au début. VLC ou le lecteur intégré peuvent prévisualiser la vidéo dès les premières secondes.'
                : 'Moov atom is prepended. VLC and the built-in media preview play video immediately during download.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
