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
| **v1.5** | ✅ **Complété** | **Téléchargement Multi-Miroirs (Metalink) & Connecteurs Débrideurs** | Octobre 2026 |
| **v1.6** | 🔄 **En préparation** | **WebUI Distante, Mode Daemon & Synchronisation NAS/Docker** | T2 2027 |
| **v1.7** | 📦 **Planifié** | **Auto-Extracteur Intelligent (RAR5, 7z, Multi-Volumes & Mots de Passe)** | T3 2027 |
| **v1.8** | 🧠 **Vision Future** | **IA Prédictive, Preview Streaming & Optimisation Réseau Adaptative** | 2028 |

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

### ✅ Version 1.5 — Multi-Miroirs (Metalink) & Connecteurs Débrideurs
> *Statut : 100% Complété & Testé (32 Tests Unitaires + 2 Benchmarks)*

- [x] **Moteur Multi-Miroirs (Multi-Source Parallel Fetching)** :
  - Permettre d'associer de 2 à 16 URLs miroirs alternatives pour le même fichier binaire.
  - Répartition dynamique des segments de téléchargement à travers les différents serveurs miroirs pour contourner les plafonds de bande passante par serveur.
  - Basculement instantané (Mirror Failover) : si un miroir renvoie une erreur HTTP 429, 403 ou 5xx, le segment est réassigné à chaud à un miroir sain sans perte d'octets.
  - Parseur de fichiers `.metalink` (spécifications XML Metalink v3 & v4 RFC 5854) avec extraction des miroirs prioritaires et empreintes de contrôle.
- [x] **Connecteurs Débrideurs & Multi-Hébergeurs** :
  - Intégration transparente avec les services de débridage premium (**Real-Debrid**, **AllDebrid**, **Premiumize**).
  - Détection automatique des liens hébergeurs bridés (1fichier, Rapidgator, Turbobit, Mega, Uploaded).
  - Résolution et débridage en 1 clic via clé API sécurisée stockée localement dans HDM.
  - Formulaire d'ajout enrichi avec zone de saisie pour miroirs redondants et importation de fichiers `.metalink`.

---

### 📅 Version 1.6 — WebUI Distante, Mode Daemon & Synchronisation NAS/Docker
> *Objectif : Piloter HDM sur un serveur personnel, NAS (Synology, QNAP, TrueNAS) ou seedbox depuis n'importe quel appareil.*

- [ ] **WebUI Réactive embarquée** :
  - Serveur web HTTP léger intégré pour accéder à l'interface HDM depuis un smartphone, tablette ou autre ordinateur sur le réseau local.
  - Authentification par mot de passe ou jeton sécurisé, support HTTPS avec certificats auto-générés ou Let's Encrypt.
- [ ] **Mode Daemon / Headless & Conteneur Docker Officiel** :
  - Exécution en arrière-plan sans interface graphique (CLI `hdm daemon`) pour Linux et serveurs sans écran.
  - Image Docker officielle multi-architectures (`amd64`, `arm64` pour Raspberry Pi).
- [ ] **Notifications Push et Webhooks** :
  - Envoi automatique de notifications de fin de téléchargement via **Discord Webhooks**, **Telegram Bot**, ou notifications push mobiles (Ntfy / Gotify).

---

### 📦 Version 1.7 — Auto-Extracteur Intelligent & Gestionnaire d'Archives
> *Objectif : Décompresser et préparer automatiquement les fichiers immédiatement après leur téléchargement sans intervention manuelle.*

- [ ] **Décompression automatique post-téléchargement** :
  - Moteur d'extraction natif pour archives `.zip`, `.rar` (RAR5), `.7z`, `.tar.gz`, `.tar.xz`, `.iso`.
  - Détection et recomposition automatique des archives multi-parties fractionnées (`.part01.rar`, `.z01`, `.001`).
- [ ] **Trousseau sécurisé de mots de passe pour archives** :
  - Mémorisation locale sécurisée des mots de passe d'archives fréquents.
  - Test automatique des mots de passe connus lors de la détection d'une archive chiffrée.
- [ ] **Nettoyage automatique configurable** :
  - Option de suppression automatique des fichiers d'archives `.rar`/`.zip` après extraction réussie et vérification d'intégrité, libérant immédiatement l'espace disque.

---

### 🧠 Version 1.8 — IA Prédictive & Optimisation Réseau Adaptative
> *Objectif : Exploiter des algorithmes heuristiques et d'IA locale pour maximiser les débits et l'expérience utilisateur.*

- [ ] **Preview & Streaming vidéo pendant le téléchargement** :
  - Priorisation séquentielle intelligente des segments initiaux et finaux (`moov atom` pour MP4, header pour MKV) permettant de prévisualiser une vidéo pendant son téléchargement.
- [ ] **Régulateur adaptatif de bande passante par Machine Learning heuristique** :
  - Analyse continue de la gigue (jitter), de la latence RTT et de la perte de paquets pour ajuster dynamiquement la taille des buffers de flux sans saturer la connexion Internet du domicile.
- [ ] **Score de réputation et détection intelligente anti-malware** :
  - Analyse heuristique des extensions trompeuses (ex: `document.pdf.exe`) et vérification automatique des réputations d'URL.
