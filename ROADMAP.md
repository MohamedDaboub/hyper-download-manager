# 🗺️ Feuille de Route (Roadmap) — Hyper Download Manager

Ce document présente la vision stratégique, les jalons de développement et les évolutions prévues pour **Hyper Download Manager (HDM)**.

---

## 📌 Synthèse des Versions et Jalons

| Version | Statut | Thématique Principale | Date Cible |
| :--- | :--- | :--- | :--- |
| **v1.0** | ✅ **Complété** | **Moteur Rust Haute Performance & Architecture Néo-Futuriste** | Octobre 2026 |
| **v1.1** | ✅ **Complété** | **Planificateur Intelligent, Résilience 403 & Actions Post-Téléchargement** | Octobre 2026 |
| **v1.2** | 🔄 **En cours** | **Import/Export en Masse, Écosystème Web & Streaming Multimédia** | T1 2027 |
| **v1.3** | 📅 **Planifié** | **Moteur Hybride BitTorrent & P2P Décentralisé** | T2 2027 |
| **v1.4** | 📅 **Planifié** | **Téléchargement Multi-Miroirs & Connecteurs Cloud** | T3 2027 |
| **v1.5** | 🚀 **Vision Future** | **WebUI Distante & Synchronisation Haute Disponibilité** | 2028 |

---

## 🚀 Détail des Jalons

### ✅ Version 1.0 — Les Fondations Haute Performance
> *Statut : 100% Complété & Testé*

- [x] **Moteur asynchrone Rust** propulsé par `tokio` et `reqwest`.
- [x] **Segmentation concurrente équilibrée (1 à 64 flux)** avec calcul strict des bornes sans chevauchement.
- [x] **Écriture directe sur disque (`PositionalFileWriter`)** :
  - Windows : `std::os::windows::fs::FileExt::seek_write`.
  - Unix : `std::os::unix::fs::FileExt::write_all_at`.
  - Pré-allocation de taille logique (`set_len`).
  - Aucun verrou de curseur de fichier mutable partagé.
- [x] **Persistance transactionnelle SQLite (WAL)** pour des checkpoints durables réguliers.
- [x] **Reprise après crash & intégrité** : vérification des validateurs HTTP (`ETag`, `Last-Modified`) pour empêcher la corruption de données si la ressource a changé.
- [x] **Vérification d'intégrité SHA-256 en continu (streaming)** par blocs de 256 Ko (aucun chargement de fichiers 12 Go+ en RAM).
- [x] **Serveur local de capture de liens** sur loopback `127.0.0.1:9654` avec authentification par jeton Bearer et politique CORS stricte.
- [x] **Surveillance opt-in du presse-papiers** (0% de conservation d'historique, capture exclusive des URL HTTP/HTTPS).
- [x] **Interface React 19 néo-futuriste** avec Tailwind CSS, Framer Motion, visualiseur de segments interactif (`#01` à `#64`) et jauges de vitesse en temps réel.
- [x] **Suite complète de tests automatisés** :
  - 14 tests unitaires Rust validés.
  - 2 tests d'intégration et benchmarks reproductibles (1..64 flux et reprise après interruption).
  - 6 tests unitaires Frontend (Vitest).

---

### ✅ Version 1.1 — Planification, Résilience & Automatisation
> *Statut : 100% Complété & Validé en Production*

- [x] **Planificateur horaire (Scheduler)** :
  - Définir des plages horaires dédiées au téléchargement (ex: heures creuses 02h00 - 06h00).
  - Indicateur visuel `🌙 Nuit` en direct dans la barre supérieure.
- [x] **Régulateur de bande passante non-bloquant (`global_speed_limit_bytes`)** :
  - Limite globale asynchrone sans bloquer les boucles Tokio.
  - Badge de vitesse max active dans la Topbar.
- [x] **Catégorisation automatique et sous-dossiers dynamiques** :
  - Détection automatique par extension (`Archives/`, `Videos/`, `Music/`, `Documents/`, `Programs/`, `Others/`).
- [x] **Résilience avancée aux erreurs réseau & HTTP 403 Forbidden** :
  - User-Agent officiel de navigateur Chrome 131 et en-têtes réalistes (`Accept`, `Accept-Language`, `Accept-Encoding: identity`).
  - Détection et basculement automatique en flux unique continu (1 flux) si le serveur distant bloque les requêtes multi-flux.
  - Bouton direct **`⚡ Réessayer en 1 flux`** sur la carte en erreur.
  - Modal **`🔗 Actualiser l'URL du lien`** pour renouveler les liens temporaires expirés sans perdre les gigaoctets déjà téléchargés.
- [x] **Actions groupées (Batch Actions)** :
  - `▶ Démarrer tout`, `⏸ Pause tout`, `🗑 Nettoyer terminés` avec volume de données transféré.
- [x] **Actions post-téléchargement configurables** :
  - Mettre l'ordinateur en veille (`sleep`) ou l'éteindre (`shutdown`) automatiquement à la fin de tous les téléchargements.
  - Notification système native à la fin du téléchargement.
  - Chime audio néo-futuriste synthétisé via la Web Audio API (zéro dépendance externe).
- [x] **Diagnostic et vérificateur en direct du Port 9654** :
  - Voyant vert temps réel dans la barre supérieure.
  - Modal de diagnostic réseau avec latence en ms et test PowerShell.

---

### 🔄 Version 1.2 — Import/Export en Masse & Streaming Multimédia
> *Statut : En cours de déploiement (50% réalisé)*

- [x] **Importation de liens en masse (Batch URL Importer)** :
  - Ajout de 1 à 100+ liens simultanément par copier-coller ou glisser-déposer de fichier `.txt` / `.json`.
  - Configuration granulaire du nombre de flux et démarrage automatique par lot.
- [x] **Exportation de la file d'attente (Sauvegarde)** :
  - Exportation complète en format JSON avec métadonnées de reprise.
  - Copie 1-clic de toutes les URLs de la liste.
- [x] **Extension de navigateur prête à l'emploi (`browser-extension/`)** :
  - Extension Manifest V3 avec popup diagnostic, capture clic droit et envoi du `Referer`.
- [ ] **Publication sur les Stores Officiels** :
  - Chrome Web Store, Firefox Add-ons et Edge Add-ons.
- [ ] **Téléchargement de flux vidéo en streaming** :
  - Prise en charge des manifestes **HLS** (`.m3u8`) et **DASH** (`.mpd`).
  - Téléchargement parallèle des segments vidéo/audio et multiplexage automatique.
- [ ] **Support des protocoles distants supplémentaires** :
  - Prise en charge de FTP, SFTP et WebDAV avec reprise sur erreur.

---

### 📅 Version 1.3 — Moteur Hybride BitTorrent & P2P
> *Objectif : Intégrer la puissance du réseau pair-à-pair dans la même interface épurée sans bloatware.*

- [ ] **Module BitTorrent natif en Rust** :
  - Intégration d'un moteur torrent performant et léger (`librqbit`).
  - Prise en charge des fichiers `.torrent` et liens `magnet:`.
  - Chiffrement du trafic (MSE/PE), DHT, PEX et uTP.
- [ ] **Téléchargement Hybride HTTP + P2P** :
  - Pour les distributions Linux et images open-source : accélérer les segments lents en combinant sources HTTP et pairs BitTorrent simultanément.
- [ ] **Sélection granulaire des fichiers dans les torrents** :
  - Possibilité de ne télécharger qu'un fichier spécifique au sein d'une archive torrent multi-fichiers.

---

### 📅 Version 1.4 — Multi-Miroirs & Connecteurs Cloud
> *Objectif : Maximiser la vitesse en téléchargeant simultanément depuis plusieurs serveurs miroirs et services de stockage.*

- [ ] **Téléchargement Multi-Miroirs (Multi-Source)** :
  - Permettre d'associer plusieurs URL miroirs pour le même fichier.
  - Le moteur télécharge différents segments depuis différents miroirs pour contourner les limitations de bande passante par serveur.
- [ ] **Connecteurs de stockage Cloud & Débrideurs** :
  - Prise en charge avec authentification OAuth pour Google Drive, Microsoft OneDrive et Dropbox.
  - Gestion des reprises sur les fichiers stockés dans le cloud.

---

### 🚀 Version 1.5 — WebUI & Téléchargement Distant
> *Objectif : Piloter HDM sur un serveur personnel, NAS ou seedbox depuis n'importe quel appareil.*

- [ ] **WebUI Réactive embarquée** :
  - Accéder à l'interface HDM depuis un smartphone ou un autre ordinateur du réseau local.
- [ ] **Mode Daemon / Headless** :
  - Exécuter HDM sans interface graphique sur Linux/Docker.
- [ ] **Notifications Push et Webhooks** :
  - Envoi de notifications via Discord, Telegram ou Webhooks personnalisés à la fin d'un téléchargement.
