import React, { useState } from 'react';
import {
  Compass,
  CheckCircle2,
  Clock,
  Calendar,
  Sparkles,
  Zap,
  Globe,
  Package,
  Cpu,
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
      title: 'Planification, Résilience & Automatisation',
      targetDate: 'Octobre 2026',
      status: 'completed',
      description:
        'Contrôle complet des plages horaires, sous-dossiers automatiques, résilience HTTP 403 Forbidden et actions post-téléchargement.',
      icon: <CheckCircle2 className="w-5 h-5 text-emerald-400" />,
      tags: ['Scheduler', 'Automatisation', 'Bande Passante', 'Résilience 403', 'Chime Audio'],
      features: [
        { name: 'Planificateur horaire dédié (Scheduler)', done: true, desc: 'Créneaux de téléchargement programmés (ex: heures creuses 02h00 - 06h00) avec badge Topbar.' },
        { name: 'Limitation globale de vitesse asynchrone', done: true, desc: 'Régulateur de bande passante fluide sans bloquer les workers Tokio.' },
        { name: 'Catégorisation automatique et sous-dossiers', done: true, desc: 'Tri automatique dans Archives/, Vidéos/, Musique/, Documents/, Programmes/ selon l\'extension.' },
        { name: 'Résilience aux erreurs HTTP 403 & Fallback 1 flux', done: true, desc: 'User-Agent Chrome 131 standard, basculement en 1 flux et modal d\'actualisation de lien expiré.' },
        { name: 'Contrôles groupés de file d\'attente', done: true, desc: 'Démarrer tout, Pause tout et Nettoyer terminés en 1 clic.' },
        { name: 'Actions post-téléchargement & Chime sonore', done: true, desc: 'Veille / Extinction automatique du PC et synthétiseur sonore Web Audio.' },
      ],
    },
    {
      version: 'v1.2',
      title: 'Résolution Cloud, Anti-50 Ko & Import/Export en Masse',
      targetDate: 'Octobre 2026',
      status: 'completed',
      description:
        'Résolveur natif Google Drive, protection contre les faux fichiers HTML de 50 Ko, interception automatique native des téléchargements et import/export par lot.',
      icon: <CheckCircle2 className="w-5 h-5 text-emerald-400" />,
      tags: ['Google Drive', 'Anti-50 Ko', 'Batch URLs', 'Extension chrome.downloads', 'Export JSON'],
      features: [
        { name: 'Résolveur natif Google Drive & Contournement antivirus', done: true, desc: 'Extraction automatique de file ID et résolution des pages de confirmation de 50 Ko (>100 Mo).' },
        { name: 'Safeguard Anti-50 Ko & Landing Page HTML', done: true, desc: 'Détection préalable du Content-Type HTML avec alerte bloquante avant écriture corrompue.' },
        { name: 'Interception automatique native (chrome.downloads)', done: true, desc: 'Annulation du téléchargement lent du navigateur et transmission immédiate à HDM.' },
        { name: 'Importation de liens en masse (Batch Importer)', done: true, desc: 'Ajout simultané de 1 à 100+ liens par copier-coller ou fichier .txt/.json.' },
        { name: 'Exportation de la file d\'attente (Sauvegarde)', done: true, desc: 'Exportation JSON complète avec reprise ou copie 1-clic des URLs.' },
        { name: 'Guide interactif Cloud & Testeur Google Drive en direct', done: true, desc: 'Onglet 8 dédié avec outil de conversion et test via le moteur Rust.' },
      ],
    },
    {
      version: 'v1.3',
      title: 'Streaming Multimédia, SwissTransfer & Stores Officiels',
      targetDate: 'Octobre 2026',
      status: 'completed',
      description:
        'Capture de flux fractionnés HLS (.m3u8), DASH (.mpd), support des hébergeurs SwissTransfer & FileMirage, protocoles distants et packaging des extensions pour stores.',
      icon: <CheckCircle2 className="w-5 h-5 text-emerald-400" />,
      tags: ['HLS .m3u8', 'DASH .mpd', 'SwissTransfer', 'FileMirage', 'FTP / WebDAV', 'Stores Officiels'],
      features: [
        { name: 'Moteur de streaming HLS (.m3u8) & Parseur playlists', done: true, desc: 'Détection des flux Apple HLS, résolution des segments vidéo et concaténation.' },
        { name: 'Support des flux fractionnés DASH (.mpd)', done: true, desc: 'Parseur XML des SegmentTemplate, BaseURL et détection des chunks m4s.' },
        { name: 'Résolveur natif SwissTransfer (Infomaniak)', done: true, desc: 'Contournement de la page SPA via l\'API publique et extraction du lien de stockage direct.' },
        { name: 'Résolveur FileMirage & Injection automatique de Referer', done: true, desc: 'Résolution des miroirs directs et ajout de l\'en-tête Referer pour éliminer les erreurs HTTP 403.' },
        { name: 'Support des protocoles distants (FTP & WebDAV)', done: true, desc: 'Validation et normalisation des flux ftp:// et webdav:// avec reprise.' },
        { name: 'Publication sur Chrome Web Store & Firefox Add-ons', done: true, desc: 'Script de packaging automatisé générant les archives zip officielles prêtes pour soumission.' },
      ],
    },
    {
      version: 'v1.4',
      title: 'Moteur Hybride BitTorrent & P2P',
      targetDate: 'Octobre 2026',
      status: 'completed',
      description:
        'Intégration d\'un moteur torrent natif en Rust ultra-léger sans publicité ni bloatware, avec parsing bencode, magnet universel et téléchargement hybride HTTP + P2P.',
      icon: <CheckCircle2 className="w-5 h-5 text-emerald-400" />,
      tags: ['BitTorrent', 'P2P', 'Magnet Links', 'Bencode', 'Hybride HTTP+P2P', 'WebSeeds'],
      features: [
        { name: 'Module BitTorrent natif Rust (torrent.rs & Bencode)', done: true, desc: 'Parseur Bencode sans allocation inutile, validation BTIH 40-hex et 32-Base32.' },
        { name: 'Prise en charge universelle des liens magnet:', done: true, desc: 'Extraction automatique de l\'info-hash, trackers, display name et taille exacte.' },
        { name: 'Téléchargement hybride HTTP + P2P (WebSeeds BEP 19)', done: true, desc: 'Combiner simultanément des sources HTTP et des essaims P2P pour maximiser le débit.' },
        { name: 'Sélection granulaire des fichiers dans les torrents', done: true, desc: 'Inspection et affichage de l\'arborescence de fichiers avec bouton direct .torrent.' },
        { name: 'Métriques d\'essaim en direct (Pairs, Seeds, Upload, Ratio)', done: true, desc: 'Surveillance temps réel des connexions P2P, vitesse montante et ratio dans l\'interface.' },
      ],
    },
    {
      version: 'v1.5',
      title: 'Multi-Miroirs (Metalink) & Connecteurs Débrideurs',
      targetDate: 'Octobre 2026',
      status: 'completed',
      description:
        'Téléchargement simultané depuis plusieurs serveurs miroirs pour maximiser le débit, basculement à chaud (failover) et connecteurs débrideurs (Real-Debrid, AllDebrid).',
      icon: <CheckCircle2 className="w-5 h-5 text-emerald-400" />,
      tags: ['Multi-Source', 'Miroirs Redondants', 'Metalink RFC 5854', 'Real-Debrid', 'AllDebrid'],
      features: [
        { name: 'Moteur Multi-Miroirs (Multi-Source Parallel Fetching)', done: true, desc: 'Associer de 2 à 16 serveurs pour le même fichier et répartir dynamiquement les segments.' },
        { name: 'Basculement instantané (Mirror Failover)', done: true, desc: 'Réassigner les segments à chaud sans perte d\'octets si un serveur répond en erreur 429 ou 5xx.' },
        { name: 'Parseur de fichiers Metalink (.metalink XML)', done: true, desc: 'Extraction automatique de la liste ordonnée des miroirs et checksums de vérification.' },
        { name: 'Connecteurs Débrideurs Premium (Real-Debrid & AllDebrid)', done: true, desc: 'Débridage direct des hébergeurs de fichiers (1fichier, Rapidgator, etc.) avec clé API locale.' },
      ],
    },
    {
      version: 'v1.6',
      title: 'WebUI Distante, Mode Daemon & Synchronisation NAS/Docker',
      targetDate: 'T2 2027',
      status: 'planned',
      description:
        'Piloter HDM à distance sur un NAS, un serveur personnel ou une seedbox depuis un navigateur mobile ou desktop sans écran.',
      icon: <Globe className="w-5 h-5 text-pink-400" />,
      tags: ['Headless', 'WebUI', 'Docker / NAS', 'Webhooks Discord/Telegram'],
      features: [
        { name: 'WebUI Réactive embarquée', done: false, desc: 'Accès distant complet via le réseau local ou HTTPS sécurisé avec authentification.' },
        { name: 'Mode Daemon / Headless & Docker', done: false, desc: 'Exécuter HDM en arrière-plan sans interface graphique sous Linux/Docker.' },
        { name: 'Notifications Push et Webhooks', done: false, desc: 'Envoi d\'alertes automatiques sur Discord, Telegram ou Webhooks personnalisés.' },
      ],
    },
    {
      version: 'v1.7',
      title: 'Auto-Extracteur Intelligent & Gestionnaire d\'Archives',
      targetDate: 'T3 2027',
      status: 'planned',
      description:
        'Décompression automatique post-téléchargement pour archives RAR5, 7z, ZIP multi-volumes avec trousseau de mots de passe sécurisé.',
      icon: <Package className="w-5 h-5 text-amber-400" />,
      tags: ['Auto-Extract', 'RAR5 / 7z / ZIP', 'Multi-Volumes', 'Trousseau Mots de Passe'],
      features: [
        { name: 'Décompression automatique post-téléchargement', done: false, desc: 'Moteur d\'extraction natif pour .zip, .rar (RAR5), .7z, .tar.gz et .iso.' },
        { name: 'Fusion automatique des archives multi-parties', done: false, desc: 'Reconstitution automatique des séries .part01.rar, .z01, .001.' },
        { name: 'Trousseau de mots de passe mémorisé', done: false, desc: 'Test automatique des mots de passe enregistrés lors de la détection d\'archives chiffrées.' },
        { name: 'Nettoyage automatique configurable', done: false, desc: 'Suppression automatique des fichiers archives après extraction réussie pour libérer le disque.' },
      ],
    },
    {
      version: 'v1.8',
      title: 'IA Prédictive & Optimisation Réseau Adaptative',
      targetDate: '2028',
      status: 'vision',
      description:
        'Preview et streaming vidéo pendant le téléchargement, algorithme heuristique d\'allocation dynamique de bande passante et score anti-malware.',
      icon: <Cpu className="w-5 h-5 text-purple-400" />,
      tags: ['Machine Learning', 'Preview Streaming', 'QoS Adaptatif', 'Anti-Malware Heuristique'],
      features: [
        { name: 'Preview & Streaming vidéo pendant le téléchargement', done: false, desc: 'Priorisation séquentielle des métadonnées moov atom/header pour lire les vidéos avant la fin.' },
        { name: 'Régulateur adaptatif de bande passante par ML heuristique', done: false, desc: 'Analyse continue du jitter, de la latence RTT et des pertes de paquets.' },
        { name: 'Score de réputation et détection intelligente anti-malware', done: false, desc: 'Analyse heuristique des extensions trompeuses et réputation des URLs distantes.' },
      ],
    },
  ];

  const filteredMilestones = milestones.filter((m) => {
    if (filter === 'all') return true;
    return m.status === filter;
  });

  const getStatusBadge = (status: Milestone['status']) => {
    switch (status) {
      case 'completed':
        return (
          <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-emerald-500/10 text-emerald-400 border border-emerald-500/30 text-xs font-semibold">
            <CheckCircle2 className="w-3.5 h-3.5" />
            <span>Complété</span>
          </span>
        );
      case 'in_progress':
        return (
          <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-cyan-500/10 text-cyan-400 border border-cyan-500/30 text-xs font-semibold animate-pulse">
            <Clock className="w-3.5 h-3.5" />
            <span>En cours de développement</span>
          </span>
        );
      case 'planned':
        return (
          <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-purple-500/10 text-purple-400 border border-purple-500/30 text-xs font-semibold">
            <Calendar className="w-3.5 h-3.5" />
            <span>Planifié</span>
          </span>
        );
      case 'vision':
        return (
          <span className="flex items-center gap-1.5 px-3 py-1 rounded-full bg-pink-500/10 text-pink-400 border border-pink-500/30 text-xs font-semibold">
            <Sparkles className="w-3.5 h-3.5" />
            <span>Vision Future</span>
          </span>
        );
    }
  };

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
              <span>Feuille de Route Produit</span>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                Roadmap 2026 - 2028
              </span>
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Vision stratégique, jalons accomplis et prochaines évolutions d'Hyper Download Manager.
            </p>
          </div>
        </div>
      </div>

      {/* Filter Tabs */}
      <div className="flex items-center gap-2 mb-6">
        {[
          { id: 'all', label: 'Toutes les versions' },
          { id: 'completed', label: '✅ Complétées (v1.0 & v1.1)' },
          { id: 'in_progress', label: '🔄 En cours (v1.2)' },
          { id: 'planned', label: '📅 Planifiées' },
        ].map((btn) => (
          <button
            key={btn.id}
            onClick={() => setFilter(btn.id as any)}
            className={`px-3.5 py-1.5 rounded-xl text-xs font-semibold transition-all ${
              filter === btn.id
                ? 'bg-slate-800 text-cyan-300 border border-cyan-500/40 shadow-glow-cyan/20'
                : 'bg-slate-900/60 border border-slate-800 text-slate-400 hover:text-slate-200'
            }`}
          >
            {btn.label}
          </button>
        ))}
      </div>

      {/* Milestones List */}
      <div className="space-y-6">
        {filteredMilestones.map((m) => (
          <div
            key={m.version}
            className="glass-card rounded-2xl border border-slate-800/80 p-6 relative overflow-hidden transition-all hover:border-slate-700"
          >
            {/* Milestone Header */}
            <div className="flex items-start justify-between gap-4 mb-4">
              <div className="flex items-center gap-3">
                <div className="p-2.5 rounded-xl bg-slate-900/90 border border-slate-800 shadow-sm">
                  {m.icon}
                </div>
                <div>
                  <div className="flex items-center gap-2">
                    <span className="font-mono font-bold text-sm text-cyan-300">{m.version}</span>
                    <span className="text-slate-500">•</span>
                    <h2 className="text-base font-bold text-white">{m.title}</h2>
                  </div>
                  <p className="text-xs text-slate-400 mt-0.5">{m.description}</p>
                </div>
              </div>

              <div className="flex flex-col items-end gap-1.5 flex-shrink-0">
                {getStatusBadge(m.status)}
                <span className="text-[11px] font-mono text-slate-500">{m.targetDate}</span>
              </div>
            </div>

            {/* Tags */}
            <div className="flex flex-wrap gap-1.5 mb-5">
              {m.tags.map((tag) => (
                <span
                  key={tag}
                  className="px-2 py-0.5 rounded-md bg-slate-900/90 border border-slate-800 text-[10px] font-mono text-slate-400"
                >
                  #{tag}
                </span>
              ))}
            </div>

            {/* Feature Checklist */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-3 border-t border-slate-800/80">
              {m.features.map((feat) => (
                <div
                  key={feat.name}
                  className={`p-3 rounded-xl border transition-colors ${
                    feat.done
                      ? 'bg-emerald-950/15 border-emerald-500/20 text-slate-200'
                      : 'bg-slate-900/40 border-slate-800/80 text-slate-400'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {feat.done ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                    ) : (
                      <div className="w-4 h-4 rounded-full border-2 border-slate-600 flex-shrink-0" />
                    )}
                    <span
                      className={`text-xs font-semibold ${
                        feat.done ? 'text-white' : 'text-slate-300'
                      }`}
                    >
                      {feat.name}
                    </span>
                  </div>
                  <p className="text-[11px] text-slate-400 mt-1 pl-6 leading-relaxed">
                    {feat.desc}
                  </p>
                </div>
              ))}
            </div>
          </div>
        ))}
      </div>
    </div>
  );
};
