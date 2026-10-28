# 🗺️ Feuille de Route (Roadmap) — Hyper Download Manager

Ce document présente la vision stratégique, les jalons de développement et les évolutions prévues pour **Hyper Download Manager (HDM)**.

---

## 📌 Synthèse des Versions et Jalons

| Version | Statut | Thématique Principale | Date Cible |
| :--- | :--- | :--- | :--- |
| **v1.0** | ✅ **Complété** | **Moteur Rust Haute Performance & Architecture Néo-Futuriste** | Octobre 2026 |
| **v1.1** | ✅ **Complété** | **Planificateur Intelligent, Résilience 403 & Actions Post-Téléchargement** | Octobre 2026 |
| **v1.2** | ✅ **Complété** | **Import/Export en Masse, Résolveur Cloud & Anti-50 Ko, Interception Native** | Octobre 2026 |
| **v1.3** | ✅ **Complété** | **Streaming Multimédia (HLS/DASH), SwissTransfer & Stores Officiels** | Octobre 2026 |
| **v1.4** | ✅ **Complété** | **Moteur Hybride BitTorrent & P2P Décentralisé** | Octobre 2026 |
| **v1.5** | 🔄 **En cours** | **Téléchargement Multi-Miroirs & Connecteurs Cloud Avancés** | T1 2027 |
| **v1.6** | 🚀 **Vision Future** | **WebUI Distante & Synchronisation Haute Disponibilité** | 2028 |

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
  - 15 tests unitaires Rust validés.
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

### ✅ Version 1.2 — Résolution Cloud, Anti-50 Ko & Import/Export en Masse
> *Statut : 100% Complété & Opérationnel*

- [x] **Résolveur natif Google Drive & Safeguard Anti-50 Ko** :
  - Extraction automatique des identifiants Google Drive (`drive.google.com/file/d/` et `id=...`).
  - Détection et contournement des pages d'avertissement antivirus Google Drive (> 100 Mo) avec extraction du jeton de sécurité `confirm=xxx`.
  - Safeguard anti-50 Ko : détection préalable du Content-Type `text/html` pour alerter l'utilisateur et empêcher la corruption de fichier.
  - Raccourci de conversion en 1 clic dans le formulaire d'ajout.
  - Convertisseur et testeur interactif Google Drive intégré dans l'onglet Guide Dédié (Onglet 8).
- [x] **Interception automatique native des téléchargements (`chrome.downloads`)** :
  - Interception des flux du navigateur sans boucle infinie : annulation du téléchargement lent du navigateur et transmission immédiate à HDM avec en-têtes et cookies de session.
  - Option configurable dans l'extension du navigateur (`hdm_auto_intercept`).
- [x] **Importation de liens en masse (Batch URL Importer)** :
  - Ajout de 1 à 100+ liens simultanément par copier-coller ou glisser-déposer de fichier `.txt` / `.json`.
  - Configuration granulaire du nombre de flux et démarrage automatique par lot.
- [x] **Exportation de la file d'attente (Sauvegarde)** :
  - Exportation complète en format JSON avec métadonnées de reprise.
  - Copie 1-clic de toutes les URLs de la liste.
- [x] **Extension de navigateur prête à l'emploi (`browser-extension/`)** :
  - Extension Manifest V3 avec popup diagnostic, capture clic droit, annulation du téléchargement navigateur et envoi du `Referer`.
- [x] **Guide complet dédié Google Drive & Hébergeurs (Onglet 8 de l'application)** :
  - Explication du piège des 50 Ko, des 3 méthodes de téléchargement et outil de test en direct.

---

### ✅ Version 1.3 — Streaming Multimédia, SwissTransfer & Publication Stores
> *Statut : 100% Complété & Validé*

- [x] **Moteur de streaming multimédia HLS (`.m3u8`)** :
  - Détection automatique des playlists de streaming Apple HLS (`application/vnd.apple.mpegurl` et `.m3u8`).
  - Parseur de playlists M3U8 Master et Media : extraction ordonnée de tous les segments vidéo `.ts`.
  - Résolution des URLs relatives et calcul précis de la durée de flux.
- [x] **Support des flux fractionnés DASH (`.mpd`)** :
  - Détection du type MIME `application/dash+xml` et extension `.mpd`.
  - Parseur XML des `<SegmentTemplate>`, `<SegmentURL>`, `<BaseURL>` et URL d'initialisation (`init.mp4`).
  - Déduction automatique du fichier cible unifié `.mp4`.
- [x] **Résolveurs natifs SwissTransfer & FileMirage** :
  - Support natif des liens `swisstransfer.com/d/UUID` via l'API Infomaniak pour récupérer le lien direct sans charger la SPA.
  - Résolution automatique des miroirs FileMirage (`filemirage.com`).
  - Injection automatique de l'en-tête `Referer` par domaine pour contourner les protections anti-hotlinking et erreurs 403.
- [x] **Support des protocoles distants supplémentaires** :
  - Validation et gestion des schémas `ftp://` et `webdav://` (normalisation HTTPS sécurisée).
- [x] **Publication sur les Stores Officiels (Chrome Web Store, Firefox Add-ons & Edge)** :
  - Script automatisé de packaging multi-plateformes (`npm run build:extension`).
  - Génération des archives de distribution `hyper-dm-extension-chrome-edge-v1.3.0.zip` et `hyper-dm-extension-firefox-v1.3.0.zip` (avec ID Gecko dédié).

---

### ✅ Version 1.4 — Moteur Hybride BitTorrent & P2P
> *Statut : 100% Complété & Testé (30 Tests Unitaires + 2 Benchmarks)*

- [x] **Module BitTorrent natif en Rust (`torrent.rs`)** :
  - Parseur Bencode sans allocation inutile (`parse_bencode`).
  - Prise en charge universelle des liens `magnet:?xt=urn:btih:...` (BTIH 40-hex et 32-Base32 standard BEP 0009).
  - Découpage et extraction du dictionnaire `info` brut avec calcul SHA-1 d'intégrité de l'info-hash.
  - Analyseur complet de fichiers `.torrent` mono-fichier et multi-fichiers.
- [x] **Téléchargement Hybride HTTP + P2P (WebSeeds BEP 19)** :
  - Extraction et prise en charge des miroirs WebSeeds (`ws` et `url-list`) pour combiner la bande passante HTTP et l'essaim P2P.
  - Surveillance en direct des pairs (peers) et des sources (seeds), indicateurs de vitesse montante (upload) et calcul de ratio.
- [x] **Sélection granulaire des fichiers dans les torrents** :
  - Visualiseur de contenu de torrent avec liste détaillée de tous les fichiers, arborescence et tailles individuelles.
  - Bouton direct « Charger un fichier .torrent » avec analyse automatique dans le formulaire d'ajout.
- [x] **Guide complet BitTorrent & P2P Zéro Bloatware (Onglet 9)** :
  - Documentation exhaustive sur le protocole P2P décentralisé, les liens magnet et la supériorité de l'architecture Rust sans adware ni mineur par rapport aux clients torrent commerciaux.

---

### 🔄 Version 1.5 — Multi-Miroirs & Connecteurs Cloud
> *Statut : En cours de conception*

- [ ] **Téléchargement Multi-Miroirs (Multi-Source)** :
  - Permettre d'associer plusieurs URL miroirs pour le même fichier.
  - Le moteur télécharge différents segments depuis différents miroirs pour contourner les limitations de bande passante par serveur.
- [ ] **Connecteurs de stockage Cloud & Débrideurs** :
  - Prise en charge avec authentification OAuth pour Google Drive, Microsoft OneDrive et Dropbox.
  - Gestion des reprises sur les fichiers stockés dans le cloud.

---

### 🚀 Version 1.6 — WebUI & Téléchargement Distant
> *Objectif : Piloter HDM sur un serveur personnel, NAS ou seedbox depuis n'importe quel appareil.*

- [ ] **WebUI Réactive embarquée** :
  - Accéder à l'interface HDM depuis un smartphone ou un autre ordinateur du réseau local.
- [ ] **Mode Daemon / Headless** :
  - Exécuter HDM sans interface graphique sur Linux/Docker.
- [ ] **Notifications Push et Webhooks** :
  - Envoi de notifications via Discord, Telegram ou Webhooks personnalisés à la fin d'un téléchargement.
