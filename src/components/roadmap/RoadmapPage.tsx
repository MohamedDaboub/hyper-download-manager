import React, { useState } from 'react';
import {
  Compass,
  CheckCircle2,
  Clock,
  Calendar,
  Sparkles,
  Zap,
  Package,
  Cpu,
  Shield,
  Key,
  Layers,
  Server,
  Play,
  Terminal,
  Wifi,
  Smartphone,
  Activity,
  FileCheck,
  Filter,
  Globe,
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
      title: 'Multi-Miroirs, Metalink RFC 5854, Trait Resolver & Débrideurs',
      targetDate: 'Octobre 2026',
      status: 'completed',
      description:
        'Téléchargement simultané depuis plusieurs serveurs miroirs, trait modulaire Resolver avec table d\'alias, et connecteurs débrideurs (Real-Debrid, AllDebrid, Premiumize).',
      icon: <CheckCircle2 className="w-5 h-5 text-emerald-400" />,
      tags: ['Multi-Source', 'Miroirs Redondants', 'Metalink RFC 5854', 'Trait Resolver', 'Real-Debrid', 'AllDebrid'],
      features: [
        { name: 'Architecture modulaire des résolveurs (resolvers/)', done: true, desc: 'Trait Resolver Send + Sync avec DirectLink, Resolution et table d\'alias de domaines.' },
        { name: 'Moteur Multi-Miroirs (Multi-Source Parallel Fetching)', done: true, desc: 'Associer de 2 à 16 serveurs pour le même fichier et répartir dynamiquement les segments.' },
        { name: 'Parseur de fichiers Metalink (.metalink XML)', done: true, desc: 'Extraction automatique RFC 5854 de la liste ordonnée des miroirs et checksums SHA-256.' },
        { name: 'Connecteurs Débrideurs Premium (Real-Debrid & AllDebrid)', done: true, desc: 'Débridage direct des hébergeurs de fichiers (1fichier, Rapidgator, etc.) avec clé API.' },
      ],
    },
    {
      version: 'v1.6',
      title: 'Hébergeurs « Simples » : Liens Directs & API Publiques',
      targetDate: 'Octobre 2026',
      status: 'completed',
      description:
        'Prise en charge native des clouds et hébergeurs à API publique ou transformations d\'URLs sans captcha.',
      icon: <CheckCircle2 className="w-5 h-5 text-emerald-400" />,
      tags: ['Dropbox', 'OneDrive', 'Pixeldrain', 'Nextcloud', 'Yandex Disk', 'pCloud', 'MediaFire'],
      features: [
        { name: 'Résolveurs Dropbox (dl=1), Pixeldrain (API) et Nextcloud (/download)', done: true, desc: 'Transformation directe de lien pour obtenir le flux binaire sans page HTML.' },
        { name: 'Résolveurs OneDrive, Yandex Disk, pCloud et Hugging Face', done: true, desc: 'Interrogation des APIs publiques officielles pour récupérer le lien direct haut débit.' },
        { name: 'Résolveurs MediaFire et SourceForge avec extraction sélecteurs CSS', done: true, desc: 'Lecture de page HTML avec extraction robuste du bouton de téléchargement.' },
        { name: 'Badge « ⚡ Résolu par : {id} » et sélecteur de dossiers partagés', done: true, desc: 'Indicateur visuel sur la carte et sélection granulaire des fichiers dans les répertoires.' },
      ],
    },
    {
      version: 'v1.7',
      title: 'Hébergeurs à Attente/Captcha & Comptes Premium',
      targetDate: 'Octobre 2026',
      status: 'completed',
      description:
        'Support propre des hébergeurs commerciaux (1fichier, Rapidgator, Turbobit, Nitroflare, XFileSharing) via mode assisté et clés API premium.',
      icon: <Key className="w-5 h-5 text-amber-400" />,
      tags: ['1fichier', 'Rapidgator', 'Turbobit', 'Nitroflare', 'XFileSharing', 'Mode Assisté', 'Trousseau Clés API'],
      features: [
        { name: 'Mode assisté sans contournement de captcha', done: true, desc: 'Ouverture de page, compte à rebours visible et capture automatique par l\'extension de navigateur.' },
        { name: 'Résolveurs officiels premium par API (1fichier, Rapidgator, Turbobit, Nitroflare)', done: true, desc: 'Liaison directe avec compte payant ou clé API pour télécharger sans attente et multi-flux jusqu\'à 16 connexions.' },
        { name: 'Résolveur générique XFileSharing (DDownload, Katfile, Rapidrar, etc.)', done: true, desc: 'Moteur mutualisé pour tous les hébergeurs basés sur la plateforme logicielle XFS avec limitation 1 flux.' },
        { name: 'Trousseau sécurisé de clés API et gestion de sessions dans les Paramètres', done: true, desc: 'Mémorisation protégée des tokens et sessions dans SQLite et configuration complète dans l\'UI.' },
      ],
    },
    {
      version: 'v1.8',
      title: 'Hébergeurs Chiffrés & Jetons Dynamiques : Mega, GoFile, WeTransfer, Cloud Mail.ru',
      targetDate: 'Octobre 2026',
      status: 'completed',
      description:
        'Résolveurs haute vitesse pour hébergeurs chiffrés et à jetons dynamiques : dérivation de clé AES-128, déchiffrement d\'attributs Mega, jetons invités GoFile, WeTransfer S3 et Cloud Mail.ru.',
      icon: <Shield className="w-5 h-5 text-emerald-400" />,
      tags: ['Mega AES-128', 'GoFile API v2', 'WeTransfer S3', 'Cloud Mail.ru', '16 Flux'],
      features: [
        { name: 'Dérivation de clé & déchiffrement d\'attributs Mega AES-128-CBC', done: true, desc: 'Extraction de la clé 128-bit, déchiffrement CBC du nom réel du fichier et CDN direct.' },
        { name: 'Gestion des quotas Mega avec alerte explicite', done: true, desc: 'Détection des plafonds de transfert par IP et message clair pour l\'utilisateur sans boucle d\'erreur.' },
        { name: 'Résolveur GoFile avec gestion de jeton invité', done: true, desc: 'Création automatique de session temporaire via /accounts et interrogation de l\'API /contents/{id}.' },
        { name: 'Résolveur WeTransfer avec hash de sécurité', done: true, desc: 'Résolution des liens courts we.tl et récupération des transferts S3 jusqu\'à 16 connexions.' },
        { name: 'Résolveur Cloud Mail.ru multi-flux', done: true, desc: 'API v2 /file et dispatcher de shards Cloclo avec prise en charge intégrale de 16 flux HTTP 206.' },
      ],
    },
    {
      version: 'v1.9',
      title: 'Fondations Réseau & Sécurité',
      targetDate: 'Octobre 2026',
      status: 'completed',
      description:
        'Robustesse réseau maximale face aux cas réels : proxys HTTP/SOCKS5, cookies Netscape, arrêt d\'urgence, assainissement strict et contrôle d\'espace disque.',
      icon: <Layers className="w-5 h-5 text-emerald-400" />,
      tags: ['Proxy SOCKS5/HTTP', 'Cookies Netscape', 'Arrêt d\'urgence', 'Contrôle Disque', 'Sanitizer Windows'],
      features: [
        { name: 'Support des proxys HTTP / SOCKS5 et testeur de latence', done: true, desc: 'Routage transparent configurable avec test de connectivité en direct depuis les paramètres.' },
        { name: 'Import de cookies Netscape (cookies.txt)', done: true, desc: 'Authentification par session de navigateur injectée automatiquement par domaine.' },
        { name: 'Boutons d\'urgence Arrêter tout & Annuler tout', done: true, desc: 'Arrêt instantané de tous les flux actifs et de la file d\'attente depuis la barre supérieure ou la liste.' },
        { name: 'Contrôle d\'espace disque avant allocation & assainissement Windows', done: true, desc: 'Protection anti-saturation disque (GetDiskFreeSpaceExW) et neutralisation des erreurs Windows os error 123.' },
      ],
    },
    {
      version: 'v1.10',
      title: 'Cœur Découplé, API aria2 JSON-RPC & Mises à Jour Signées',
      targetDate: 'Octobre 2026',
      status: 'completed',
      description:
        'Séparation modulaire de la bibliothèque centrale hdm-core, compatibilité aria2 et mises à jour cryptographiquement signées par clé Ed25519.',
      icon: <Terminal className="w-5 h-5 text-emerald-400" />,
      tags: ['hdm-core', 'aria2 JSON-RPC', 'AriaNg', 'Ed25519 dalek'],
      features: [
        { name: 'Workspace et architecture modulaire découplée (hdm-core)', done: true, desc: 'Le moteur devient une bibliothèque Rust autonome sans dépendance forcée à l\'UI graphique.' },
        { name: 'Serveur JSON-RPC 2.0 compatible aria2 (AriaNg & Extensions)', done: true, desc: 'Pilotable par toutes les interfaces tierces de l\'écosystème aria2 (POST /jsonrpc, aria2.addUri, aria2.tellStatus).' },
        { name: 'Mises à jour automatiques signées cryptographiquement (Ed25519)', done: true, desc: 'Téléchargement et vérification cryptographique des binaires d\'installation avant application.' },
      ],
    },
    {
      version: 'v1.11',
      title: 'WebUI Distante, Mode Daemon, Docker & Webhooks',
      targetDate: 'Octobre 2026',
      status: 'completed',
      description:
        'Piloter HDM à distance sur un NAS (Synology, QNAP, TrueNAS), un serveur dédié ou une seedbox depuis n\'importe quel appareil avec alertes webhooks.',
      icon: <Server className="w-5 h-5 text-emerald-400" />,
      tags: ['WebUI Distante', 'Docker multi-arch', 'Daemon Headless', 'Webhooks Discord/Telegram'],
      features: [
        { name: 'WebUI Réactive embarquée sur le réseau local', done: true, desc: 'Dashboard accessible via navigateur web sur GET / et GET /webui avec tableau de bord et ajout à distance.' },
        { name: 'Mode Daemon headless sans affichage graphique', done: true, desc: 'Exécution silencieuse en service d\'arrière-plan sous Linux/Windows.' },
        { name: 'Image Docker multi-architectures (amd64 / arm64) & compose', done: true, desc: 'Déploiement en 1 ligne sur NAS, Raspberry Pi 4/5 et serveurs distants.' },
        { name: 'Webhooks de notification (Discord, Telegram, Ntfy, Gotify)', done: true, desc: 'Alertes en direct de fin de téléchargement sur votre smartphone ou serveur Discord.' },
      ],
    },
    {
      version: 'v1.12',
      title: 'Extracteur d\'Archives Sécurisé & Scan Antivirus',
      targetDate: 'Octobre 2026',
      status: 'completed',
      description:
        'Décompression automatique post-téléchargement avec protection stricte contre les archives piégées et analyse antivirus locale.',
      icon: <Package className="w-5 h-5 text-emerald-400" />,
      tags: ['Auto-Extract', 'RAR5 / 7z / ZIP', 'Anti-Zip-Slip', 'Windows Defender / ClamAV'],
      features: [
        { name: 'Décompression automatique avec protection Zip-Slip & Zip-Bomb', done: true, desc: 'Extraction sécurisée pour .zip, .rar (RAR5), .7z, .tar.gz et .iso sans risque d\'écrasement.' },
        { name: 'Reconstitution des archives multi-parties (.part01.rar, .z01)', done: true, desc: 'Attente et fusion automatique de toutes les parties avant l\'extraction.' },
        { name: 'Scan antivirus local post-téléchargement (Windows Defender, ClamAV)', done: true, desc: 'Analyse automatique via MpCmdRun.exe et blocage immédiat des fichiers malveillants.' },
        { name: 'Boutons interactifs d\'extraction et d\'analyse sur chaque carte', done: true, desc: 'Scan à la demande et décompression 1-clic avec accès direct au dossier extrait.' },
      ],
    },
    {
      version: 'v1.13',
      title: 'Intégration yt-dlp, HLS Chiffré & Preview Vidéo',
      targetDate: 'T1 2028',
      status: 'completed',
      description:
        'Téléchargement optimisé des vidéos en ligne, déchiffrement HLS AES-128 et prévisualisation multimédia pendant le téléchargement.',
      icon: <Play className="w-5 h-5 text-rose-400" />,
      tags: ['yt-dlp', 'ffmpeg sidecar', 'HLS AES-128', 'Preview Streaming moov atom'],
      features: [
        { name: 'Intégration sidecar yt-dlp avec fusion ffmpeg (-c copy)', done: true, desc: 'Détection des flux vidéo et assemblage direct sans réencodage.' },
        { name: 'Déchiffrement des flux vidéo HLS chiffrés AES-128-CBC', done: true, desc: 'Lecture de la clé #EXT-X-KEY et déchiffrement à la volée des segments .ts (RFC 8216).' },
        { name: 'Preview multimédia pendant le téléchargement (Moov atom faststart)', done: true, desc: 'Priorisation séquentielle de l\'atome moov (MP4) et serveur de streaming HTTP 206 local.' },
      ],
    },
    {
      version: 'v1.14',
      title: 'Performance Adaptative (Work Stealing, AIMD) & Règles Signées',
      targetDate: 'T2 2028',
      status: 'completed',
      description:
        'Contrôle de congestion réseau scientifique (AIMD), vol de travail entre flux et mise à jour à chaud de règles déclaratives signées.',
      icon: <Zap className="w-5 h-5 text-yellow-400" />,
      tags: ['Work Stealing', 'AIMD Congestion', 'Endgame Mode', 'Règles Signées Ed25519'],
      features: [
        { name: 'Algorithme Work Stealing entre segments', done: true, desc: 'Un flux qui termine avant les autres divise dynamiquement le segment le plus lent en cours.' },
        { name: 'Régulateur adaptatif AIMD basé sur le RTT et la gigue', done: true, desc: 'Ajuste continuellement le nombre optimal de flux sans saturer la bande passante du foyer.' },
        { name: 'Mode endgame en fin de téléchargement', done: true, desc: 'Duplication des derniers octets restants sur tous les miroirs pour éliminer la traîne de fin.' },
        { name: 'Règles d\'hébergeurs déclaratives signées Ed25519', done: true, desc: 'Mise à jour instantanée des sélecteurs de sites sans réinstaller l\'application.' },
      ],
    },
    {
      version: 'v1.15',
      title: 'Plugins WASM, Internationalisation, Distribution & Candidat v2.0',
      targetDate: 'T3 2028',
      status: 'in_progress',
      description:
        'Ouverture aux extensions communautaires WASM sandboxed, traduction multilingue complète et distribution officielle tout OS.',
      icon: <Cpu className="w-5 h-5 text-indigo-400" />,
      tags: ['Plugins WASM Wasmtime', 'i18n FR/EN', 'winget / Scoop / Flatpak', 'Candidat v2.0'],
      features: [
        { name: 'Architecture de plugins WASM sandboxed (Wasmtime)', done: false, desc: 'Ajout de nouveaux résolveurs par la communauté sans accès disque avec permissions déclarées.' },
        { name: 'Internationalisation multilingue (Français & Anglais)', done: true, desc: 'Support complet i18n réactif FR/EN avec commutateur instantané et stockage persistant.' },
        { name: 'Distribution sur les gestionnaires de paquets officiels', done: false, desc: 'Publication officielle sur winget, Scoop, Homebrew Cask, Flatpak et AppImage.' },
        { name: 'Finalisation et stabilisation de l\'API publique v2.0', done: true, desc: 'Points d\'accès RESTful /api/v2/* versionnés, envelopes typées et spécification OpenAPI 3.0.' },
      ],
    },
    {
      version: 'v1.16',
      title: 'Fiabilité Système & Résilience Réelle',
      targetDate: 'T4 2026',
      status: 'completed',
      description:
        'Survie aux aléas du système réel : mise en veille empêchée (keepawake), détection instantanée de bascule réseau (Wi-Fi/Ethernet), coupe-circuit VPN et gestion de saturation disque.',
      icon: <Shield className="w-5 h-5 text-emerald-400" />,
      tags: ['Keepawake', 'VPN Killswitch', 'Network-watch', 'FAT32 check', 'Anti-DNS-rebinding'],
      features: [
        { name: 'Empêcher la mise en veille pendant les téléchargements actifs', done: true, desc: 'Utilisation de SetThreadExecutionState sous Windows et systemd-inhibit pour éviter toute interruption.' },
        { name: 'Détection des changements de réseau et reconnexion', done: true, desc: 'Fermeture des connexions fantômes et réouverture rapide en quelques secondes lors d\'un basculement d\'interface.' },
        { name: 'Coupe-circuit VPN (VPN Killswitch)', done: true, desc: 'Option stricte interrompant les téléchargements sensibles si le tunnel VPN est déconnecté.' },
        { name: 'Gestion globale de saturation de l\'espace disque', done: true, desc: 'Pause propre de l\'ensemble de la file avant erreur d\'écriture fatale.' },
        { name: 'Dossier temporaire SSD & transfert atomique', done: true, desc: 'Écriture haute vitesse sur SSD local puis déplacement vérifié vers le dossier final (HDD/NAS).' },
        { name: 'Protection anti-DNS rebinding', done: true, desc: 'Vérification stricte de l\'en-tête Host et rejet de toute requête externe ciblant 127.0.0.1.' },
      ],
    },
    {
      version: 'v1.17',
      title: 'Intégrité Cryptographique & Confiance Automatique',
      targetDate: 'T1 2027',
      status: 'completed',
      description:
        'Validation automatique de l\'authenticité des fichiers sans saisie manuelle : Digest HTTP standardisé (RFC 9530/3230), signatures Minisign/Authenticode, Mark of the Web et réparation par segment.',
      icon: <FileCheck className="w-5 h-5 text-emerald-400" />,
      tags: ['RFC 3230/9530', 'Minisign', 'Authenticode', 'Zone.Identifier', 'Repair-segments', 'VirusTotal'],
      features: [
        { name: 'Détection automatique d\'empreintes (Digest RFC 3230/9530 & S3)', done: true, desc: 'Extraction transparente des sommes de contrôle depuis les en-têtes HTTP et fichiers voisins .sha256.' },
        { name: 'Vérification de signatures Minisign (Ed25519) et Authenticode', done: true, desc: 'Validation cryptographique de confiance basée sur les signatures .minisig ou certificats d\'éditeurs binaires.' },
        { name: 'Marque d\'origine Mark of the Web (Zone.Identifier)', done: true, desc: 'Écriture du flux NTFS sous Windows pour une inspection transparente par SmartScreen/Defender.' },
        { name: 'Vérification et réparation granulaire par segment', done: true, desc: 'Contrôle des blocs et retéléchargement ciblé des seuls morceaux altérés sans recommencer le fichier.' },
        { name: 'Contrôle de réputation par hachage VirusTotal opt-in', done: true, desc: 'Envoi strict de l\'empreinte SHA-256 sans jamais transmettre le contenu du fichier (zero-knowledge).' },
      ],
    },
    {
      version: 'v1.18',
      title: 'Capture Intelligente, Collecte & Native Messaging',
      targetDate: 'T2 2027',
      status: 'completed',
      description:
        'Collecte de liens par lots, Link Grabber de page web, vérificateur d\'état de disponibilité en ligne/hors-ligne et extension Native Messaging.',
      icon: <Filter className="w-5 h-5 text-emerald-400" />,
      tags: ['Link Grabber', 'Native Messaging', 'Probe HEAD/0-0', 'Duplicate Filter', 'Media Sniffer'],
      features: [
        { name: 'Vérificateur d\'état de liens en parallèle (HEAD / Range 0-0)', done: true, desc: 'Affichage instantané du statut en ligne 🟢, hors ligne 🔴 ou protégé 🟡 avec taille et support 206.' },
        { name: 'Détection proactive des doublons', done: true, desc: 'Identification d\'URL normalisée, de taille ou d\'empreinte déjà existante avec renommage non destructif.' },
        { name: 'Link Grabber de pages web & code HTML', done: true, desc: 'Extraction par lots de tous les fichiers d\'une page avec filtres puissants par extension et regex.' },
        { name: 'Intégration Native Messaging sans port ouvert', done: true, desc: 'Communication directe avec Chrome/Firefox via stdin/stdout sans exposer de port HTTP local.' },
        { name: 'Détecteur de flux multimédia (Media Sniffer)', done: true, desc: 'Capture transparente des manifestes HLS/DASH et flux vidéo avec badge dynamique.' },
      ],
    },
    {
      version: 'v1.19',
      title: 'Moteur de Règles, Automatisation & Synchronisation Cloud',
      targetDate: 'Octobre 2026',
      status: 'completed',
      description:
        'Automatisation complète « Si... Alors... », surveillance de dossiers locaux, flux RSS/Atom et synchronisation vers Google Drive, S3 ou SFTP via rclone.',
      icon: <Layers className="w-5 h-5 text-amber-400" />,
      tags: ['Rules Engine', 'Watched Folder', 'RSS/Atom', 'rclone', 'CLI'],
      features: [
        { name: 'Moteur de règles automatisées « Si... Alors... »', done: true, desc: 'Routage automatique vers dossiers de destination selon domaine, extension, taille ou calendrier.' },
        { name: 'Dossier surveillé (Watched Folder)', done: true, desc: 'Dépôt de fichiers .torrent, .metalink, .txt ou .url pour ajout immédiat en file active.' },
        { name: 'Lecteur de flux RSS/Atom automatisé avec regex', done: true, desc: 'Surveillance et téléchargement périodique des nouvelles parutions ou mises à jour logicielles.' },
        { name: 'Envoi automatique vers le Cloud via rclone', done: true, desc: 'Copie post-téléchargement vers Google Drive, AWS S3, Backblaze B2, pCloud ou SFTP distant.' },
        { name: 'Interface CLI complète scriptable', done: true, desc: 'Commandes en ligne hyper-download-manager add, list, status avec sortie JSON exploitable.' },
      ],
    },
    {
      version: 'v1.20',
      title: 'Protocoles Étendus & Stockage Distant',
      targetDate: 'Octobre 2026',
      status: 'completed',
      description:
        'Prise en charge de tous les protocoles réseau serveur : SFTP avec clés SSH, FTP/FTPS, stockage objet S3 direct et vrai WebDAV PROPFIND.',
      icon: <Server className="w-5 h-5 text-blue-400" />,
      tags: ['SFTP russh', 'FTPS', 'S3 SigV4', 'WebDAV PROPFIND', 'hdm:// URL'],
      features: [
        { name: 'Client SFTP natif multi-flux', done: true, desc: 'Téléchargement sécurisé par clé SSH ou mot de passe avec reprise de segment.' },
        { name: 'Support FTP / FTPS avec commande REST', done: true, desc: 'Prise en charge du protocole de transfert de fichiers classique avec TLS explicite et mode passif PASV.' },
        { name: 'Stockage Objet S3 natif avec AWS SigV4', done: true, desc: 'URLs pré-signées et protocole s3:// avec trousseau d\'identifiants AWS/MinIO/Wasabi.' },
        { name: 'Vrai client WebDAV avec commande PROPFIND', done: true, desc: 'Parcours des arborescences de dossiers distants et sélection fine de fichiers.' },
        { name: 'Schéma d\'URL hdm:// pour déclenchement web', done: true, desc: 'Ajout de téléchargements depuis un lien cliquable dans n\'importe quel navigateur avec enregistrement système.' },
      ],
    },
    {
      version: 'v1.21',
      title: 'Réseau Avancé & Multi-Homing Concurrent',
      targetDate: 'T1 2028',
      status: 'planned',
      description:
        'Agrégation multi-interfaces (Wi-Fi + Ethernet), contrôle de congestion poli style LEDBAT, DNS sécurisé (DoH) et Happy Eyeballs.',
      icon: <Wifi className="w-5 h-5 text-indigo-400" />,
      tags: ['Multi-interfaces', 'LEDBAT background', 'DoH', 'Happy Eyeballs', 'PAC Proxy'],
      features: [
        { name: 'Multi-interfaces concurrentes (Wi-Fi + Ethernet)', done: false, desc: 'Distribution des flux sur plusieurs cartes réseau simultanées pour contourner les plafonds par connexion.' },
        { name: 'Mode arrière-plan poli style LEDBAT', done: false, desc: 'Surveillance de la latence passerelle et réduction dynamique pour préserver les jeux et visioconférences.' },
        { name: 'Résolution DNS chiffrée (DNS-over-HTTPS)', done: false, desc: 'Protection de la vie privée et support IPv6 avec Happy Eyeballs.' },
        { name: 'Règles de routage proxy et fichiers PAC', done: false, desc: 'Attribution de proxy dédiée par domaine ou par hébergeur spécifique.' },
      ],
    },
    {
      version: 'v1.22',
      title: 'Moteur BitTorrent Pair-à-Pair Complet',
      targetDate: 'T2 2028',
      status: 'planned',
      description:
        'Intégration d\'un client P2P moderne via librqbit : DHT Kademlia, échange de pairs PEX, transport uTP, règles de seed et mode séquentiel.',
      icon: <Globe className="w-5 h-5 text-rose-400" />,
      tags: ['librqbit', 'DHT Kademlia', 'PEX', 'uTP', 'Seeding ratio'],
      features: [
        { name: 'Intégration du moteur P2P librqbit', done: false, desc: 'Protocole complet pair-à-pair avec DHT, trackers UDP/HTTP et échange PEX.' },
        { name: 'Règles de partage et de ratio configurables', done: false, desc: 'Plafonds d\'émission, ratio cible et arrêt automatique après durée de seed.' },
        { name: 'Mode séquentiel pour aperçu vidéo immédiat', done: false, desc: 'Téléchargement ordonné des pièces du début à la fin pour regarder pendant le transfert.' },
      ],
    },
    {
      version: 'v1.23',
      title: 'Expérience Utilisateur Moderne & Intégration Système',
      targetDate: 'T3 2028',
      status: 'planned',
      description:
        'Palette de commandes clavier Ctrl+K, liste virtualisée pour 10 000+ éléments, mini-widget flottant et jauge dans la barre des tâches.',
      icon: <Terminal className="w-5 h-5 text-emerald-400" />,
      tags: ['Ctrl+K cmdk', 'Virtual list 10k+', 'Mini-widget', 'Taskbar progress', 'Wizard'],
      features: [
        { name: 'Palette de commandes rapide (Ctrl+K)', done: false, desc: 'Accès instantané au clavier à toutes les actions, filtres et paramètres.' },
        { name: 'Liste virtualisée haute performance (@tanstack/react-virtual)', done: false, desc: 'Fluidité totale garantie même avec plus de 10 000 téléchargements dans la liste.' },
        { name: 'Mini-widget flottant transparent', done: false, desc: 'Fenêtre compacte discrète toujours visible affichant le débit en direct.' },
        { name: 'Jauge de progression dans la barre des tâches Windows', done: false, desc: 'Indicateur visuel vert/jaune d\'avancement direct sur l\'icône de la barre des tâches.' },
      ],
    },
    {
      version: 'v1.24',
      title: 'Écosystème Mobile, Multi-Machines & Sécurité',
      targetDate: 'T4 2028',
      status: 'planned',
      description:
        'WebUI Progressive Web App (PWA), appairage instantané par QR Code, double authentification TOTP et coffre de secrets chiffré.',
      icon: <Smartphone className="w-5 h-5 text-pink-400" />,
      tags: ['PWA Mobile', 'QR Code Pair', 'TOTP 2FA', 'Scoped Tokens', 'Encrypted Vault'],
      features: [
        { name: 'Application PWA installable sur mobile & tablette', done: false, desc: 'Interface tactile ergonomique accessible depuis n\'importe quel smartphone sur le LAN.' },
        { name: 'Appairage instantané par QR Code sécurisé', done: false, desc: 'Connexion mobile en un scan sans saisie de token ou d\'adresse IP.' },
        { name: 'Double authentification TOTP pour la WebUI', done: false, desc: 'Sécurisation de l\'accès distant via Google Authenticator ou Bitwarden.' },
        { name: 'Jetons d\'API avec restrictions de portée (scopes)', done: false, desc: 'Création de clés API spécifiques en lecture seule ou ajout seul avec journal d\'audit.' },
      ],
    },
    {
      version: 'v1.25',
      title: 'Observabilité, Diagnostic & Tableau de Santé',
      targetDate: 'T1 2029',
      status: 'planned',
      description:
        'Surveillance proactive de l\'écosystème : tableau de santé des hébergeurs 🟢🟡🔴, métriques Prometheus /metrics et paquets de diagnostic sans secrets.',
      icon: <Activity className="w-5 h-5 text-emerald-400" />,
      tags: ['Resolver Health', 'Prometheus /metrics', 'HAR trace', 'Sanitized diag'],
      features: [
        { name: 'Tableau de santé des résolveurs en direct (🟢🟡🔴)', done: false, desc: 'Indicateur de statut, taux d\'échec sur 7 jours et bouton de test pour chaque hébergeur.' },
        { name: 'Génération de paquets de diagnostic expurgés', done: false, desc: 'Rapports d\'erreurs techniques anonymisés masquant automatiquement clés API et cookies privés.' },
        { name: 'Point de métriques Prometheus (/metrics)', done: false, desc: 'Supervision des débits et erreurs sous Grafana pour installations NAS et serveurs.' },
      ],
    },
    {
      version: 'v1.26',
      title: 'Chaîne d\'Approvisionnement & Confiance Logicielle',
      targetDate: 'T2 2029',
      status: 'planned',
      description:
        'Sécurité de la chaîne de compilation : audit continu des dépendances (cargo-deny), SBOM CycloneDX, attestations Cosign et signature binaire Authenticode/macOS.',
      icon: <Package className="w-5 h-5 text-cyan-400" />,
      tags: ['cargo-deny', 'SBOM CycloneDX', 'Cosign', 'Authenticode', 'Notarisation'],
      features: [
        { name: 'Audit automatisé des vulnérabilités de dépendances (cargo-deny)', done: false, desc: 'Contrôle continu des failles de sécurité et licences de toutes les crates Rust.' },
        { name: 'Génération de SBOM normalisé (CycloneDX)', done: false, desc: 'Fourniture de la liste complète des composants logiciels pour chaque release officielle.' },
        { name: 'Signature numérique Authenticode & notarisation Apple', done: false, desc: 'Installation sereine sous Windows et macOS sans alertes SmartScreen ou Gatekeeper.' },
      ],
    },
    {
      version: 'v2.0',
      title: 'Stabilisation Finale & Publication Majeure',
      targetDate: 'T3 2029',
      status: 'vision',
      description:
        'Aboutissement complet du projet Hyper Download Manager : API publique figée, guides de migration, benchmarks certifiés et suite de tests à 100 % au vert.',
      icon: <Sparkles className="w-5 h-5 text-yellow-400" />,
      tags: ['Stable Release', 'Zero Blocker', 'Migration Guides', 'Certified Benchmarks'],
      features: [
        { name: 'Gel officiel de l\'API publique v2.0', done: false, desc: 'Garantie de compatibilité ascendante stricte pour l\'ensemble des scripts et intégrations externes.' },
        { name: 'Guides de migration assistés depuis JDownloader et IDM', done: false, desc: 'Import facile de l\'historique, des paramètres de connexion et des listes de liens.' },
        { name: 'Publication des rapports de benchmarks certifiés', done: false, desc: 'Comparaisons documentées sur réseaux réels et latences simulées démontrant la supériorité du moteur Rust.' },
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
                Roadmap v1.0 → v2.0 (2026 - 2029)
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
          { id: 'all', label: 'Toutes les versions (v1.0 → v2.0)' },
          { id: 'completed', label: '✅ Complétées (v1.0 → v1.14)' },
          { id: 'in_progress', label: '🔄 En cours (v1.15)' },
          { id: 'planned', label: '📅 Planifiées (v1.16 → v2.0)' },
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
