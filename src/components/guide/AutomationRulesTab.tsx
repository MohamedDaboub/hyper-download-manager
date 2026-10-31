import React from 'react';
import {
  SlidersHorizontal,
  FolderSync,
  Rss,
  Cloud,
  ArrowRight,
} from 'lucide-react';
import { useI18n } from '../../lib/i18n';

export const AutomationRulesTab: React.FC = () => {
  const { language } = useI18n();
  const isFr = language === 'fr';

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <SlidersHorizontal className="w-5 h-5 text-amber-400" />
            <span>
              {isFr
                ? 'Automatisation : Moteur de Règles « Si... Alors... », Dossier Surveillé & Flux RSS'
                : 'Automation: "If... Then..." Rules Engine, Watched Folder & RSS Feeds'}
            </span>
          </h2>
          <span className="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 font-mono text-xs">
            Boolean Engine • inotify / Win32 • RSS Deduplication • rclone
          </span>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed">
          {isFr
            ? 'Hyper Download Manager fonctionne comme un automate intelligent en tâche de fond : routage conditionnel des fichiers par domaine ou taille, surveillance temps réel de dossiers locaux (Watched Folder), détection et téléchargement continu d\'émissions ou releases par flux RSS/Atom et synchronisation cloud post-téléchargement via rclone.'
            : 'Hyper Download Manager operates as a smart background pipeline: conditional file routing based on domain or size, real-time filesystem watchers (Watched Folder), automated RSS/Atom releases grabber with SQLite deduplication, and cloud post-upload synchronization via rclone.'}
        </p>

        {/* 4 Pillars */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2">
          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-amber-500/30 space-y-1.5">
            <div className="flex items-center gap-2 text-amber-300 font-bold text-xs">
              <SlidersHorizontal className="w-4 h-4 text-amber-400" />
              <span>{isFr ? 'Règles « Si... Alors... »' : '"If... Then..." Rules'}</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {isFr
                ? 'Routage automatique vers sous-dossiers, affectation de groupe et bridage par domaine ou extension.'
                : 'Automated destination routing, group assignment, and connection limits based on regex and criteria.'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-cyan-500/30 space-y-1.5">
            <div className="flex items-center gap-2 text-cyan-300 font-bold text-xs">
              <FolderSync className="w-4 h-4 text-cyan-400" />
              <span>{isFr ? 'Dossier Surveillé' : 'Watched Folder'}</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {isFr
                ? 'Détection de .torrent, .metalink ou listes .txt sans latence et renommage transactionnel en .added.'
                : 'Zero-latency polling of .torrent, .metalink, or .txt queues with transactional .added renaming.'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-purple-500/30 space-y-1.5">
            <div className="flex items-center gap-2 text-purple-300 font-bold text-xs">
              <Rss className="w-4 h-4 text-purple-400" />
              <span>{isFr ? 'Flux RSS Dédupliqué' : 'Deduplicated RSS'}</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {isFr
                ? 'Surveillance périodique avec filtres regex et empreinte SQLite pour ne jamais retélécharger un item.'
                : 'Periodic polling with regex filters and SQLite GUID fingerprints to prevent duplicate downloads.'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-emerald-500/30 space-y-1.5">
            <div className="flex items-center gap-2 text-emerald-300 font-bold text-xs">
              <Cloud className="w-4 h-4 text-emerald-400" />
              <span>{isFr ? 'Sync Cloud rclone' : 'rclone Cloud Sync'}</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {isFr
                ? 'Upload post-téléchargement vers Google Drive, OneDrive, S3 ou SFTP distant avec vérification.'
                : 'Post-download upload to Google Drive, OneDrive, S3, or remote SFTP with checksum verification.'}
            </p>
          </div>
        </div>
      </div>

      {/* Rules Engine Breakdown */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
        <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <SlidersHorizontal className="w-4 h-4 text-amber-400" />
            <span>{isFr ? 'Évaluation Booléenne des Règles' : 'Boolean Rule Evaluation'}</span>
          </h3>
          <p className="text-slate-300 leading-relaxed">
            {isFr
              ? 'Chaque nouveau téléchargement soumis passe à travers un arbre de décision déclaratif évalué en mémoire vive en moins de 0.1 ms :'
              : 'Every submitted URL is evaluated against an in-memory declarative rule tree in under 0.1ms:'}
          </p>

          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 font-mono text-[11px] text-slate-300 space-y-2">
            <div className="text-amber-400 font-bold">
              SI (Domaine = "*.github.com" ET Ext = ".iso")
            </div>
            <div className="pl-4 text-cyan-300 flex items-center gap-1">
              <ArrowRight className="w-3 h-3 text-cyan-400" />
              <span>ALORS Dossier = &quot;D:\ISOs\Linux&quot;</span>
            </div>
            <div className="pl-4 text-emerald-300 flex items-center gap-1">
              <ArrowRight className="w-3 h-3 text-emerald-400" />
              <span>ALORS Groupe = "Archives & ISOs"</span>
            </div>
            <div className="pl-4 text-purple-300 flex items-center gap-1">
              <ArrowRight className="w-3 h-3 text-purple-400" />
              <span>ALORS Flux = 16 (Accélération maximale)</span>
            </div>
          </div>
        </div>

        {/* Watched Folder & RSS */}
        <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-3">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <FolderSync className="w-4 h-4 text-cyan-400" />
            <span>{isFr ? 'Dossier Surveillé & Sécurité .added' : 'Watched Folder & .added Safety'}</span>
          </h3>
          <p className="text-slate-300 leading-relaxed">
            {isFr
              ? 'Le module Watched Folder écoute les événements de création de fichiers du système sans boucle d\'attente active :'
              : 'The Watched Folder module taps OS filesystem notifications without CPU-heavy active busy-wait loops:'}
          </p>

          <ul className="space-y-1.5 text-slate-300 list-disc list-inside">
            <li>
              <span className="font-semibold text-white">Win32 ReadDirectoryChangesW :</span>{' '}
              {isFr ? 'Interception immédiate sans consommation CPU.' : 'Zero-overhead event-driven Windows file hook.'}
            </li>
            <li>
              <span className="font-semibold text-white">Linux inotify / epoll :</span>{' '}
              {isFr ? 'Écoute native des descripteurs de fichiers.' : 'Native epoll-based directory descriptor listening.'}
            </li>
            <li>
              <span className="font-semibold text-white">{isFr ? 'Renommage atomique :' : 'Atomic Renaming:'}</span>{' '}
              {isFr
                ? 'Le fichier ubuntu.iso.torrent devient ubuntu.iso.torrent.added pour éviter toute double soumission.'
                : 'ubuntu.iso.torrent is atomically renamed to .added, preventing re-triggering.'}
            </li>
          </ul>
        </div>
      </div>
    </div>
  );
};
