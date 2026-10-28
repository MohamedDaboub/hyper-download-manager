import React, { useState } from 'react';
import {
  Compass,
  CheckCircle2,
  Clock,
  Calendar,
  Sparkles,
  Zap,
  Globe,
  HardDrive,
  Share2,
} from 'lucide-react';

interface Milestone {
  version: string;
  title: string;
  targetDate: string;
  status: 'completed' | 'in_progress' | 'planned' | 'vision';
  description: string;
  icon: React.ReactNode;
  tags: string[];
  features: { name: string; done: boolean; desc: string }[];
}

export const RoadmapPage: React.FC = () => {
  const [filter, setFilter] = useState<'all' | 'completed' | 'in_progress' | 'planned'>('all');

  const milestones: Milestone[] = [
    {
      version: 'v1.0',
      title: 'Les Fondations Haute Performance',
      targetDate: 'Octobre 2026',
      status: 'completed',
      description:
        'Cœur du moteur de téléchargement en Rust, écriture directe sur disque sans curseur partagé, persistance transactionnelle SQLite et interface réactive React 19.',
      icon: <Zap className="w-5 h-5 text-emerald-400" />,
      tags: ['Rust', 'Tauri v2', 'React 19', 'SQLite WAL', 'SHA-256'],
      features: [
        { name: 'Moteur asynchrone multi-flux (1 à 64 flux)', done: true, desc: 'Calcul mathématique équilibré des segments contigus sans chevauchement.' },
        { name: 'Écriture positionnelle directe (PositionalFileWriter)', done: true, desc: 'seek_write sous Windows et write_all_at sous Unix sans verrou de curseur.' },
        { name: 'Persistance SQLite en mode WAL & Checkpoints', done: true, desc: 'Sauvegarde périodique durable et reprise après crash ou interruption.' },
        { name: 'Vérification SHA-256 en continu (streaming)', done: true, desc: 'Hachage par blocs de 256 Ko adapté aux fichiers de 12 Go+ sans saturer la RAM.' },
        { name: 'Serveur local de capture HTTP (127.0.0.1:9654)', done: true, desc: 'Loopback sécurisé avec jeton Bearer et CORS pour extensions de navigateur.' },
        { name: 'Surveillance opt-in du presse-papiers', done: true, desc: 'Détection transparente des URL HTTP/HTTPS sans conservation d\'historique.' },
        { name: 'Visualiseur de flux interactif (#01 à #64)', done: true, desc: 'Grille d\'avancement reliée aux octets réels reçus par le moteur Rust.' },
      ],
    },
    {
      version: 'v1.1',
      title: 'Planificateur Intelligent & Automatisation',
      targetDate: 'T1 2027',
      status: 'in_progress',
      description:
        'Contrôle avancé du calendrier de téléchargement, règles d\'extinction automatique et organisation par dossiers intelligents.',
      icon: <Clock className="w-5 h-5 text-cyan-400" />,
      tags: ['Scheduler', 'Automatisation', 'Bande Passante', 'Système'],
      features: [
        { name: 'Planificateur horaire dédié (Scheduler)', done: false, desc: 'Programmation de créneaux de téléchargement (ex: heures creuses 02h00 - 06h00).' },
        { name: 'Limitation de vitesse adaptative par créneau', done: false, desc: 'Ajuster automatiquement la bande passante allouée selon l\'activité réseau.' },
        { name: 'Règles de catégorisation automatique', done: false, desc: 'Classement automatique dans Archives/, Vidéos/, Musique/, ISOs/ selon l\'extension.' },
        { name: 'Actions post-téléchargement', done: false, desc: 'Mettre en veille, éteindre le PC ou lancer une commande sécurisée en fin de file.' },
      ],
    },
    {
      version: 'v1.2',
      title: 'Extensions Navigateurs & Streaming HLS/DASH',
      targetDate: 'T2 2027',
      status: 'planned',
      description:
        'Publication des extensions officielles sur les stores et prise en charge des flux vidéo en streaming fractionné.',
      icon: <Globe className="w-5 h-5 text-purple-400" />,
      tags: ['Chrome Store', 'Firefox Add-ons', 'HLS .m3u8', 'DASH .mpd', 'ffmpeg'],
      features: [
        { name: 'Publication sur Chrome Web Store & Firefox Add-ons', done: false, desc: 'Installation en un clic pour intercepter les téléchargements des navigateurs.' },
        { name: 'Capture et multiplexage de flux HLS (.m3u8)', done: false, desc: 'Téléchargement parallèle des segments vidéo et assemblage sans perte.' },
        { name: 'Support des flux DASH (.mpd)', done: false, desc: 'Fusion automatique des pistes audio et vidéo séparées.' },
        { name: 'Support FTP, SFTP et WebDAV', done: false, desc: 'Protocoles de transfert de fichiers distants avec reprise.' },
      ],
    },
    {
      version: 'v1.3',
      title: 'Moteur Hybride BitTorrent & P2P',
      targetDate: 'T3 2027',
      status: 'planned',
      description:
        'Intégration d\'un client torrent natif en Rust ultra-léger sans publicité ni bloatware, avec téléchargement hybride HTTP + P2P.',
      icon: <Share2 className="w-5 h-5 text-blue-400" />,
      tags: ['BitTorrent', 'P2P', 'Magnet Links', 'Hybride HTTP+P2P'],
      features: [
        { name: 'Moteur torrent natif Rust (librqbit/vortex)', done: false, desc: 'Prise en charge complète des fichiers .torrent et liens magnet:.' },
        { name: 'Téléchargement hybride HTTP + P2P', done: false, desc: 'Combiner simultanément des sources HTTP et des pairs P2P pour les distributions Linux.' },
        { name: 'Sélection granulaire des fichiers dans les torrents', done: false, desc: 'Télécharger uniquement les fichiers choisis au sein d\'un torrent.' },
        { name: 'Chiffrement du trafic pair-à-pair (uTP/MSE)', done: false, desc: 'Protection de la vie privée et contournement du bridage FAI.' },
      ],
    },
    {
      version: 'v1.4',
      title: 'Multi-Miroirs & Connecteurs Cloud',
      targetDate: 'T4 2027',
      status: 'planned',
      description:
        'Téléchargement simultané depuis plusieurs URL miroirs pour le même fichier et intégration avec les espaces de stockage cloud.',
      icon: <HardDrive className="w-5 h-5 text-amber-400" />,
      tags: ['Multi-Source', 'Miroirs HTTP', 'Cloud Storage', 'Décompression'],
      features: [
        { name: 'Téléchargement Multi-Miroirs (Multi-Source)', done: false, desc: 'Télécharger différents segments depuis différents serveurs miroirs en parallèle.' },
        { name: 'Connecteurs Google Drive & OneDrive avec OAuth', done: false, desc: 'Télécharger directement des fichiers volumineux stockés dans le cloud.' },
        { name: 'Extraction automatique des archives (.zip, .rar, .7z)', done: false, desc: 'Décompression autonome dès que l\'intégrité SHA-256 est validée.' },
      ],
    },
    {
      version: 'v1.5',
      title: 'WebUI Distante & Synchronisation Haute Disponibilité',
      targetDate: '2028',
      status: 'vision',
      description:
        'Contrôlez vos téléchargements depuis votre smartphone ou réseau local via une WebUI chiffrée de bout en bout.',
      icon: <Sparkles className="w-5 h-5 text-pink-400" />,
      tags: ['WebUI', 'Contrôle Mobile', 'Sync Chiffrée', 'Zero-Trust'],
      features: [
        { name: 'Interface Web distante protégée par mot de passe & TLS', done: false, desc: 'Surveiller et ajouter des téléchargements depuis son téléphone.' },
        { name: 'Synchronisation multi-machines chiffrée', done: false, desc: 'Partager l\'état des téléchargements entre son PC fixe, portable et NAS.' },
      ],
    },
  ];

  const filteredMilestones = milestones.filter((m) => {
    if (filter === 'all') return true;
    if (filter === 'completed') return m.status === 'completed';
    if (filter === 'in_progress') return m.status === 'in_progress';
    if (filter === 'planned') return m.status === 'planned' || m.status === 'vision';
    return true;
  });

  return (
    <div className="flex-1 overflow-y-auto px-8 py-6 select-none">
      {/* Header Banner */}
      <div className="mb-6 p-6 rounded-2xl glass-card border border-slate-700/80 shadow-glow-accent/10 relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-96 bg-gradient-to-l from-purple-500/10 via-cyan-500/5 to-transparent pointer-events-none" />
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl gradient-accent flex items-center justify-center shadow-glow-accent flex-shrink-0">
            <Compass className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white flex items-center gap-2">
              <span>Feuille de Route (Roadmap)</span>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-purple-500/20 text-purple-300 border border-purple-500/30">
                2026 — 2028
              </span>
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Découvrez les prochaines fonctionnalités planifiées pour Hyper Download Manager : planificateur, BitTorrent, HLS et multi-miroirs.
            </p>
          </div>
        </div>
      </div>

      {/* Filter Chips */}
      <div className="flex items-center gap-2 mb-6">
        {[
          { id: 'all', label: 'Tous les jalons' },
          { id: 'completed', label: 'Complétés (v1.0)' },
          { id: 'in_progress', label: 'En cours (v1.1)' },
          { id: 'planned', label: 'Futurs jalons (v1.2 - v1.5)' },
        ].map((btn) => (
          <button
            key={btn.id}
            onClick={() => setFilter(btn.id as any)}
            className={`px-3 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              filter === btn.id
                ? 'bg-slate-800 text-cyan-300 border border-cyan-500/40 shadow-glow-cyan/20'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
            }`}
          >
            {btn.label}
          </button>
        ))}
      </div>

      {/* Milestones List */}
      <div className="space-y-6">
        {filteredMilestones.map((m) => {
          const isDone = m.status === 'completed';
          const isInProgress = m.status === 'in_progress';
          const isVision = m.status === 'vision';

          return (
            <div
              key={m.version}
              className={`glass-card rounded-2xl p-6 border transition-all ${
                isDone
                  ? 'border-emerald-500/30 bg-slate-900/40'
                  : isInProgress
                  ? 'border-cyan-500/40 bg-slate-900/60 shadow-glow-cyan/10'
                  : 'border-slate-800 bg-slate-900/30'
              }`}
            >
              {/* Header row */}
              <div className="flex items-start justify-between gap-4 mb-3">
                <div className="flex items-center gap-3">
                  <div className="p-2.5 rounded-xl bg-slate-900 border border-slate-800">
                    {m.icon}
                  </div>
                  <div>
                    <div className="flex items-center gap-2">
                      <span className="font-mono text-sm font-bold text-white">{m.version}</span>
                      <span className="text-slate-500">•</span>
                      <h3 className="text-sm font-bold text-slate-100">{m.title}</h3>
                    </div>
                    <div className="flex items-center gap-2 text-[11px] text-slate-400 mt-0.5">
                      <Calendar className="w-3.5 h-3.5 text-slate-500" />
                      <span>Échéance cible : {m.targetDate}</span>
                    </div>
                  </div>
                </div>

                {/* Status Badge */}
                <div>
                  {isDone && (
                    <span className="px-3 py-1 rounded-full text-[10px] font-bold font-mono bg-emerald-500/20 text-emerald-300 border border-emerald-500/30 flex items-center gap-1">
                      <CheckCircle2 className="w-3 h-3" />
                      <span>Complété</span>
                    </span>
                  )}
                  {isInProgress && (
                    <span className="px-3 py-1 rounded-full text-[10px] font-bold font-mono bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 flex items-center gap-1 animate-pulse">
                      <Clock className="w-3 h-3" />
                      <span>En développement actif</span>
                    </span>
                  )}
                  {!isDone && !isInProgress && !isVision && (
                    <span className="px-3 py-1 rounded-full text-[10px] font-bold font-mono bg-purple-500/20 text-purple-300 border border-purple-500/30">
                      Planifié
                    </span>
                  )}
                  {isVision && (
                    <span className="px-3 py-1 rounded-full text-[10px] font-bold font-mono bg-pink-500/20 text-pink-300 border border-pink-500/30">
                      Vision Future
                    </span>
                  )}
                </div>
              </div>

              {/* Description */}
              <p className="text-xs text-slate-300 mb-4 leading-relaxed">{m.description}</p>

              {/* Tags */}
              <div className="flex flex-wrap gap-1.5 mb-4">
                {m.tags.map((t) => (
                  <span
                    key={t}
                    className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-800 text-slate-300 border border-slate-700/60"
                  >
                    #{t}
                  </span>
                ))}
              </div>

              {/* Feature items */}
              <div className="space-y-2 pt-3 border-t border-slate-800/80">
                <span className="text-[11px] font-semibold uppercase tracking-wider text-slate-400">
                  Fonctionnalités & Spécifications :
                </span>
                <div className="grid grid-cols-1 md:grid-cols-2 gap-2 mt-1">
                  {m.features.map((f, i) => (
                    <div
                      key={i}
                      className="p-2.5 rounded-lg bg-slate-900/80 border border-slate-800/80 flex items-start gap-2.5 text-xs"
                    >
                      {f.done ? (
                        <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0 mt-0.5" />
                      ) : (
                        <Clock className="w-4 h-4 text-slate-500 flex-shrink-0 mt-0.5" />
                      )}
                      <div>
                        <div className={`font-semibold ${f.done ? 'text-slate-100' : 'text-slate-300'}`}>
                          {f.name}
                        </div>
                        <div className="text-[11px] text-slate-400 leading-snug mt-0.5">{f.desc}</div>
                      </div>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          );
        })}
      </div>
    </div>
  );
};
