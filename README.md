# Hyper Download Manager (HDM) ⚡

[![Build Status](https://img.shields.io/badge/build-passing-brightgreen.svg)]()
[![Rust](https://img.shields.io/badge/Rust-1.98+-orange.svg)](https://www.rust-lang.org/)
[![Tauri](https://img.shields.io/badge/Tauri-v2.2-blue.svg)](https://tauri.app/)
[![React](https://img.shields.io/badge/React-19.0-61dafb.svg)](https://react.dev/)
[![TypeScript](https://img.shields.io/badge/TypeScript-5.7-blue.svg)](https://www.typescriptlang.org/)
[![Tailwind CSS](https://img.shields.io/badge/Tailwind-3.4-38bdf8.svg)](https://tailwindcss.com/)
[![Tests Cargo](https://img.shields.io/badge/Tests%20Cargo-170%20%2F%20170%20passed-success.svg)]()
[![Vitest](https://img.shields.io/badge/Vitest-12%20%2F%2012%20passed-success.svg)]()
[![CycloneDX](https://img.shields.io/badge/SBOM-CycloneDX%201.5-blueviolet.svg)](https://cyclonedx.org/)
[![SLSA](https://img.shields.io/badge/SLSA-Level%203%20Provenance-blue.svg)](https://slsa.dev/)
[![License](https://img.shields.io/badge/License-MIT-green.svg)](LICENSE)

> **Gestionnaire de téléchargement multiplateforme de nouvelle génération, ultra-rapide et néo-futuriste**, conçu avec **Tauri v2**, **Rust**, **React 19**, **TypeScript** et **Tailwind CSS**.

---

## 1. Vue d'Ensemble & Philosophie

**Hyper Download Manager (HDM)** a été conçu dès le premier jour pour dépasser les gestionnaires de téléchargement traditionnels (IDM, JDownloader 2, Free Download Manager, aria2) en combinant :
- Une **vitesse brute maximale** grâce à un parallélisme contrôlé de **1 à 64 flux** sans contention de verrou.
- Une **empreinte mémoire dérisoire** : moins de **40 Mo de RAM** même pour des fichiers de **12 Go à 100 Go**, grâce à des écritures positionnelles directes sur disque (`seek_write` sous Windows, `write_all_at` sous Unix) et des tampons bornés de 64 Ko à 256 Ko.
- Une **résilience absolue** face aux pannes : persistance SQLite en mode WAL avec checkpoints cadencés, comparaison des validateurs distants (`ETag`, `Last-Modified`), algorithme AIMD d'adaptation dynamique du débit et vol de travail (*Work Stealing*) entre segments.
- Une **sécurité intransigeante (Privacy-First)** : 0% de télémétrie, authentification TOTP RFC 6238, jetons d'API scopés, génération de SBOM CycloneDX 1.5, attestations SLSA v1.0 et vérification cryptographique continue.

---

## 2. Architecture Globale du Système

L'application respecte une séparation stricte et étanche en trois couches interconnectées :

```
┌────────────────────────────────────────────────────────────────────────┐
│                      INTERFACE UTILISATEUR REACT 19                    │
│  - Palette de commandes globale (Ctrl+K) & Navigation Clavier          │
│  - Mini-Widget Flottant Débit HUD transparent & réductible            │
│  - Assistant de premier lancement pas-à-pas (Onboarding 4 étapes)      │
│  - Liste virtualisée par fenêtrage (60 FPS constants sur 10 000+ items) │
│  - Modales spécialisées : Swarm P2P, Sécurité 2FA, Métriques & SBOM    │
│  - Thème Cyberpunk Néo-Futuriste (#0B0F17, glassmorphism, animations)  │
└───────────────────────────────────▲────────────────────────────────────┘
                                    │ Tauri IPC (Commandes & Événements à 2Hz)
┌───────────────────────────────────▼────────────────────────────────────┐
│                       COUCHE TAURI v2 RUNTIME                          │
│  - Isolation des permissions et matrice de capabilities minimales      │
│  - Intégration OS : barre des tâches Windows & Dock macOS IPC          │
│  - Protocole d'URL système personnalisé "hdm://"                       │
│  - Hôte Native Messaging bidirectionnel stdio pour extensions          │
└───────────────────────────────────▲────────────────────────────────────┘
                                    │
┌───────────────────────────────────▼────────────────────────────────────┐
│                    BIBLIOTHÈQUE MÉTIER RUST (Engine)                   │
│  ┌───────────────────────┬──────────────────────┬────────────────────┐ │
│  │     MOTEUR RÉSEAU     │   PROTOCOLES ÉTENDUS │ INTÉGRITÉ & SÉCURITÉ│ │
│  │ - 1..64 flux parallèles│ - BitTorrent (BEP)   │ - SHA-256 continu  │ │
│  │ - Écriture positionnelle│ - SFTP / SSH (Key)   │ - Minisign Ed25519 │ │
│  │ - AIMD & LEDBAT       │ - FTP / FTPS         │ - Windows ZoneId=3 │ │
│  │ - Work Stealing       │ - AWS S3 SigV4       │ - TOTP RFC 6238    │ │
│  │ - Happy Eyeballs & DoH│ - WebDAV PROPFIND    │ - CycloneDX SBOM   │ │
│  │ - Multi-Homing Wi-Fi  │ - HLS / DASH AES-128 │ - SLSA v1.0 Proven.│ │
│  └───────────────────────┴──────────────────────┴────────────────────┘ │
│  ┌───────────────────────────────────────────────────────────────────┐ │
│  │             PERSISTANCE & EXPOSITION DE SERVICES                  │ │
│  │ - SQLite WAL (downloads, segments, settings, groups, rss, rules) │ │
│  │ - Serveur HTTP Loopback (127.0.0.1) & WebUI LAN distante (PWA)    │ │
│  │ - API REST v2.0 (/api/v2/*) & Compatibilité aria2 JSON-RPC 2.0    │ │
│  │ - Exportateur OpenMetrics Prometheus (/metrics) & Traces HAR 1.2  │ │
│  └───────────────────────────────────────────────────────────────────┘ │
└────────────────────────────────────────────────────────────────────────┘
```

---

## 3. Matrice des Protocoles & Capacités

| Protocole / Source | Statut | Fonctionnalités Clés |
| :--- | :---: | :--- |
| **HTTP / HTTPS** | ✅ Actif | Découpage de 1 à 64 flux, en-têtes `Range: bytes=X-Y`, sonde GET 0-0, reprise automatique |
| **BitTorrent P2P** | ✅ Actif | BEP 15 UDP Trackers, BEP 3 HTTP, Peer Wire (handshake 68 octets), DHT Kademlia BEP 5, PEX BEP 11, mode séquentiel streaming, règles de ratio/seed |
| **SFTP** | ✅ Actif | Authentification par clé SSH ou mot de passe, division en morceaux décalés, streaming SSH direct |
| **FTP / FTPS** | ✅ Actif | Mode passif `PASV`, TLS explicite, commande `REST` pour reprise par plage d'octets |
| **Stockage Objet S3** | ✅ Actif | URLs `s3://` et HTTP, signature cryptographique AWS SigV4 (AWS, Cloudflare R2, MinIO, Wasabi) |
| **WebDAV** | ✅ Actif | Requêtes `PROPFIND` XML multi-status, navigation dans l'arborescence distante, téléchargement de dossiers |
| **Streaming HLS & DASH** | ✅ Actif | Manifestes `.m3u8` et `.mpd`, déchiffrement AES-128-CBC des segments, réordonnancement `moov` MP4 faststart |
| **YouTube & Vidéo Web** | ✅ Actif | Sidecar yt-dlp intégré avec fallbacks et extraction de flux haute résolution |
| **Multi-Miroirs & Metalink**| ✅ Actif | Format Metalink v4 RFC 5854, basculement dynamique inter-miroirs, débrideurs Real-Debrid / Alldebrid |
| **Watched Folder** | ✅ Actif | Dépôt automatique de fichiers `.txt`, `.torrent`, `.url` avec renommage `.added` et traitement instantané |
| **Flux RSS / Atom** | ✅ Actif | Interrogation périodique, filtrage Regex sur les titres, déduplication SQLite des GUIDs |
| **Cloud Sync (`rclone`)** | ✅ Actif | Détection du binaire, listing des remotes configurés, transfert automatique post-téléchargement |

---

## 4. Historique Détaillé de l'Évolution (v1.0 à v1.26)

Le tableau ci-dessous retrace l'intégralité des briques ajoutées au fil des versions :

### 🚀 v1.0 — Architecture Fondatrice & Moteur Parallèle Multi-Flux
- Découpage strict de 1 à 64 segments contigus sans chevauchement ni manque.
- Écriture directe concurrente sans verrou de curseur (`seek_write` / `write_all_at`).
- Persistance transactionnelle SQLite WAL avec checkpoints durables.
- Calcul SHA-256 en continu par blocs de 256 Ko (sans charger le fichier en RAM).
- Interface réactive néo-futuriste avec grille d'état des segments `#01` à `#64`.

### 🌐 v1.1 — Capture & Intégration Navigateur
- Serveur local HTTP sur loopback (`127.0.0.1:9654`) protégé par jeton Bearer aléatoire.
- Surveillance opt-in sécurisée du presse-papiers avec filtrage d'URL regex.
- Scripts et manifeste d'extension prêts à l'emploi pour Google Chrome et Mozilla Firefox.

### 📁 v1.2 — Qualité de Vie & Gestion de Fichiers
- Renommage préventif avant téléchargement et a posteriori.
- Détection et résolution automatique de collisions de noms de fichiers.
- Ouverture directe du fichier ou de son dossier conteneur dans l'explorateur OS.

### ⏱️ v1.3 — Planification & Automatisation de Base
- Mode nocturne avec plages horaires de déclenchement (`02:00` - `06:00`).
- Limiteur global de bande passante avec adaptation en temps réel.
- Actions automatiques de fin de file : notification, mise en veille ou extinction du système.

### 🧲 v1.4 — P2P BitTorrent Initial & Fichiers .torrent
- Parseur binaire Bencode conforme (dictionnaires, listes, entiers, chaînes d'octets).
- Extraction d'InfoHash SHA-1, de la liste des pièces et de l'arborescence multi-fichiers.
- Prise en charge des liens `magnet:?xt=urn:btih:`.

### 🪞 v1.5 — Résolveurs Multi-Miroirs & Débridage
- Parseur Metalink v4 (RFC 5854) avec répartition équilibrée des segments par miroir.
- Basculement instantané en cas d'indisponibilité ou d'erreur sur un miroir.
- Connecteurs débrideurs pour Real-Debrid et AllDebrid avec conversion en direct.

### 🧩 v1.6 — Résolveurs Hébergeurs Déclaratifs Signés
- Détection et résolution directe de liens Google Drive, GoFile, FileMirage, 1fichier, Mail.ru.
- Moteur déclaratif basé sur des manifestes de règles signés cryptographiquement en Ed25519.

### ⚡ v1.7 — Reprise Intelligente & Résilience Réseau
- Algorithme AIMD (Additive Increase Multiplicative Decrease - RFC 5681).
- Détection des codes HTTP 429 Too Many Requests et 503 avec backoff exponentiel et gigue aléatoire (jitter).
- Mode Endgame pour accélérer le dernier segment traînant.
- Vol de travail dynamique (*Work Stealing*) entre segments actifs.

### 🛡️ v1.8 — Sécurité Proactive & Antivirus Local
- Intégration native avec Microsoft Defender (`MpCmdRun.exe`), ClamAV (`clamscan`) et macOS XProtect.
- Analyse automatique à la fin du téléchargement et mise en quarantaine en cas de menace.

### 📦 v1.9 — Inspection & Extraction d'Archives
- Inspection d'archives ZIP, TAR et GZ en flux sans décompression préalable sur disque.
- Détection proactive d'attaques par décompression géante (*Zip-Bomb*) et traversée de chemin (*Zip-Slip*).
- Option d'extraction automatique post-téléchargement vers un sous-dossier dédié.

### 🎬 v1.10 — Vidéo Streaming & Audio HLS/DASH
- Analyseur de playlists `.m3u8` (HLS) et manifestes `.mpd` (DASH).
- Déchiffrement AES-128-CBC des segments vidéo protégés.
- Intégration transparente du sidecar yt-dlp pour les plateformes vidéo grand public.

### 📱 v1.11 — WebUI Distante & Contrôle Multi-Machines
- Interface Web responsive servie directement par le moteur Rust sur le port local.
- Visualisation de la file et ajout de téléchargements depuis un autre ordinateur ou smartphone sur le LAN.

### 🔌 v1.12 — Compatibilité aria2 JSON-RPC 2.0
- Émulation de l'API standard `aria2.addUri`, `aria2.tellStatus`, `aria2.pause`, `aria2.unpause`.
- Interopérabilité directe avec les frontends Web existants (AriaNg, extensions navigateur tiers).

### 👁️ v1.13 — Prévisualisation Média en Cours de Téléchargement
- Endpoint de streaming local HTTP Range pour la lecture immédiate via VLC ou mpv.
- Réordonnancement automatique des atomes MP4 `moov` et `mdat` (FastStart).

### 🔔 v1.14 — Webhooks & Notifications Externes
- Notifications automatisées vers Discord, Telegram, Pushbullet, Slack et webhooks génériques.
- Modèles d'envoi personnalisés avec gestion des réessais en cas d'échec réseau.

### 📖 v1.15 — REST API v2.0 & Spécification OpenAPI
- Routes normalisées `/api/v2/*` avec enveloppe JSON uniforme (`success`, `data`, `error`).
- Spécification OpenAPI 3.0 générée dynamiquement sur `/api/v2/openapi.json`.

### 🛡️ v1.16 — Fiabilité Système & Résilience Réelle
- Prévention de la mise en veille (`keepawake` via `SetThreadExecutionState` sous Windows).
- Coupe-circuit VPN dédié (Killswitch) arrêtant les flux si l'interface VPN tombe.
- Détection des connexions facturées / données limitées (`GetConnectionCost`).
- Prise en charge des chemins longs Windows (`\\?\`) et alerte préventive FAT32 (> 4 Gio).
- Durcissement anti-DNS rebinding avec validation stricte du header `Host` et tokens en temps constant.

### 🔐 v1.17 — Intégrité & Confiance Automatique
- Détection automatique d'empreintes : `Digest` / `Repr-Digest` (RFC 3230/9530), `ETag`, fichiers `.sha256`.
- Vérification de signatures cryptographiques Minisign Ed25519 (`ed25519-dalek`).
- Inspection des signatures de binaires Windows Authenticode et macOS codesign.
- Écriture de la Marque du Web NTFS (`Zone.Identifier` ZoneId=3) pour protection SmartScreen.
- Vérification de réputation par hachage VirusTotal v3 sans jamais envoyer d'octet du fichier.
- Vérification et réparation granulaire par segment altéré.

### 🎯 v1.18 — Capture, Collecte de Liens & Native Messaging
- Vérificateur d'état en masse par requêtes légères HEAD / Range 0-0 parallèles.
- Link Grabber puissant : extraction de liens depuis du code HTML source ou URL distante.
- Détection multidimensionnelle des doublons (URL normalisée, hash, nom/taille).
- Hôte Native Messaging bidirectionnel par entrée/sortie standard sans port réseau ouvert.
- Détection non bloquante des manifestes vidéo dans l'extension navigateur.

### ⚙️ v1.19 — Règles, Automatisation & Cloud Sync
- Moteur de règles conditionnelles « Si... Alors... » (domaine, extension, taille -> dossier, priorité).
- Dossier surveillé (*Watched Folder*) avec prise en charge `.txt`, `.torrent`, `.url`.
- Lecteur RSS/Atom avec filtrage Regex et déduplication SQLite des GUIDs.
- Synchronisation Cloud post-téléchargement via `rclone` (Google Drive, Dropbox, OneDrive, etc.).
- Interface en ligne de commande (CLI) scriptable en PowerShell ou Bash.

### 🌐 v1.20 — Protocoles Étendus & Stockage Réseau
- SFTP natif avec gestion des clés privées SSH et reprises sans perte.
- FTP / FTPS avec mode passif `PASV` et TLS explicite.
- Stockage Objet S3 avec signature AWS SigV4 pour AWS, Wasabi, MinIO et Cloudflare R2.
- WebDAV avec requêtes XML `PROPFIND` et exploration d'arborescences distantes.
- Enregistrement du protocole d'URL système `hdm://` dans le registre OS.

### ⚡ v1.21 — Réseau Avancé & Multi-Homing
- Agrégation multi-interfaces simultanées (Wi-Fi + Ethernet concurrents).
- Mode arrière-plan poli LEDBAT (RFC 6817) régulant le débit selon la latence de file.
- Résolution DNS sécurisée DNS-over-HTTPS (DoH Cloudflare, Google, Quad9).
- Happy Eyeballs (RFC 8305) avec priorité IPv6 et repli transparent IPv4.
- Routage conditionnel par proxy et fichiers PAC.

### 🧲 v1.22 — Moteur BitTorrent Complet
- Implémentation complète des protocoles Trackers UDP (BEP 15) et HTTP (BEP 3).
- Protocole Peer Wire complet (BEP 3 & BEP 10) avec handshake binaire 68 octets.
- DHT Kademlia décentralisée (BEP 5) et échange de pairs PEX (BEP 11).
- Mode séquentiel pour lecture vidéo immédiate (streaming continu de pièces 0, 1, 2...).
- Politiques d'arrêt par ratio cible (ex: 1.5) ou durée maximale de seed.
- Tableau de bord interactif d'essaim `TorrentSwarmModal`.

### 💻 v1.23 — Expérience Utilisateur Moderne & Intégration OS
- Palette de commandes clavier Spotlight/Raycast (`Ctrl+K` ou `Cmd+K`) avec navigation au clavier.
- Liste virtualisée haute performance garantissant un scrolling fluide à 60 FPS au-delà de 10 000 éléments.
- Mini-widget HUD transparent et repositionnable affichant les débits combinés et contrôles rapides.
- Progression dynamique dans la barre des tâches OS (`set_os_taskbar_progress`).
- Assistant de premier lancement pas-à-pas (Onboarding Wizard en 4 étapes).

### 📱 v1.24 — Mobile, Écosystème Multi-Machines & Sécurité
- Application Web Progressive (PWA) installable sur smartphone/tablette avec Service Worker hors-ligne.
- Couplage instantané par QR Code SVG vectoriel sur réseau Wi-Fi local.
- Double authentification TOTP (RFC 6238) en Rust natif (HMAC-SHA1, Base32, dérive $\pm 30\text{ s}$, codes de secours).
- Jetons d'API scopés (`read`, `add`, `admin`) stockés par hachage SHA-256 dans SQLite.
- Journal d'audit de sécurité persistant (`security_audit_log`) horodatant chaque accès distant.
- Modal dédiée `SecurityModal`.

### 📊 v1.25 — Observabilité, Diagnostic & Métriques
- Tableau de bord de santé des hébergeurs cloud en temps réel avec sondes de latence (ms) et taux de succès 7 jours.
- Exportateur natif OpenMetrics Prometheus (`/metrics`) pour Grafana et NAS.
- Paquets de diagnostic certifiés *Zero-Leak* (remplacement automatique de tout secret par `[REDACTED]`).
- Traces réseau complètes au format standard HTTP Archive (HAR 1.2).
- Modal dédiée `ObservabilityModal`.

### 🔒 v1.26 — Chaîne de Confiance Logicielle & SBOM
- Inventaire logiciel standardisé **CycloneDX 1.5** (JSON/XML) cartographiant 23 composants tiers, Package URLs (PURL), licences SPDX et empreintes SHA-256.
- Politiques continues de sécurité `deny.toml` (`cargo-deny` & `cargo-audit`) garantissant **0 CVE** et des licences strictement permissives (MIT, Apache-2.0, ISC, BSD).
- Attestation de provenance cryptographique **SLSA v1.0** (format in-toto Statement) pour build certifié reproductible.
- Vérification de signature officielle Authenticode Windows (SHA-256 avec horodatage RFC 3161) et Apple Notarization.
- Modal dédiée `SupplyChainModal`.

---

## 5. Démarrage Rapide & Développement

### Prérequis
- [Node.js](https://nodejs.org/) v18+ (testé sous v22 LTS)
- [Rust & Cargo](https://rustup.rs/) (testé sous rustc 1.98+)
- WebView2 Runtime (inclus par défaut sous Windows 10/11)

### Installation
```bash
# Cloner le dépôt et installer les dépendances frontend
git clone https://github.com/hyper-download-manager/hyper-download-manager.git
cd hyper-download-manager
npm install
```

### Lancement des Tests Automatisés
```bash
# 1. Tests unitaires et d'intégration Rust (170 tests)
cargo test --manifest-path src-tauri/Cargo.toml --lib

# 2. Tests unitaires frontend Vitest (12 tests)
npm test -- --run
```

### Compilation & Mode Développement
```bash
# Lancement de l'application desktop en développement avec rechargement à chaud
npm run tauri dev

# Compilation de l'exécutable de production autonome
npm run tauri build
```

---

## 6. Métriques de Qualité & Vérification

- **Tests Rust Cargo** : **170 / 170 tests réussis (0 échec)**
- **Tests Frontend Vitest** : **12 / 12 tests réussis (0 échec)**
- **Compilation TypeScript & Vite** : **0 erreur (100% type-safe)**
- **Audit de Sécurité des Dépendances** : **0 vulnérabilité (0 CVE)**, licences conformes
- **Conformité aux Standards** : RFC 6238 (TOTP), RFC 5681 (AIMD), RFC 6817 (LEDBAT), RFC 5854 (Metalink), CycloneDX 1.5, SLSA v1.0, HAR 1.2, BEP 3/5/11/15.

---

## 7. Licence
Distribué sous licence **MIT**. Libre d'utilisation pour tout usage personnel ou commercial.
