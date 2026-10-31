# 🗺️ Feuille de Route — Hyper Download Manager (v1.0 → v2.0)

Ce document est à la fois **la roadmap officielle** et **la fiche de référence technique** du projet. Il définit l'architecture cible, les jalons de livraison, les critères de validation, le catalogue exhaustif des hébergeurs et l'ensemble des modules prévus jusqu'à la version 2.0.

> ⚠️ **Avertissement sur les hébergeurs.** Les plateformes d'hébergement modifient fréquemment leurs pages web, jetons et protections anti-bot sans préavis. Les méthodes documentées ci-dessous correspondent au fonctionnement validé et doivent être testées avec indicateur d'état 🟢🟡🔴.

---

## 🧭 0. Consolidation et 7 points clés de la Roadmap

| # | Constat identifié | Correction appliquée |
| :---: | :--- | :--- |
| **1** | Dates des versions | Dates effectives de livraison conservées pour les versions antérieures, statut en cours pour v1.15 et jalons prévisionnels réalistes pour v1.16 → v2.0. |
| **2** | Risque hébergeurs | Risque requalifié à **« Élevé (maintenance) »** pour les hébergeurs à jetons dynamiques et captchas (Mega, GoFile, Rapidgator, Turbobit...). |
| **3** | Turbobit | Clarification technique : méthode basée sur cookies de session authentifiés et points de terminaison API avec gestion des délais. |
| **4** | Torrents | Clarification : v1.4 couvre le parsing Bencode, les liens Magnet, l'inspection et les WebSeeds ; le protocole pair-à-pair complet (DHT, PEX, uTP) est programmé pour la v1.22 (avec `librqbit`). |
| **5** | Miroirs RFC 5854 | Remplacement du round-robin naïf par une **file de segments partagée et dynamique** : chaque flux libre prend le morceau suivant, favorisant naturellement les miroirs à haut débit. |
| **6** | Sécurité locale & Streaming | Protection stricte contre le **DNS rebinding** sur `127.0.0.1:9654` : validation stricte de l'en-tête `Host`, vérification des tokens en temps constant et confinement de chemin (`Path traversal check`). |
| **7** | Preuves et validation | Chaque fonctionnalité accomplie est assortie de sa suite de tests unitaires ou d'intégration automatisée. |

---

## 📌 1. Synthèse des versions (v1.0 → v2.0)

| Version | Statut | Thématique principale | Cible | Risque | Preuve / Validation |
| :--- | :---: | :--- | :---: | :---: | :--- |
| **v1.0** | ✅ | Moteur Rust multi-flux, écriture positionnelle directe, React 19 | Livré | Faible | 95 tests Rust, SQLite WAL |
| **v1.1** | ✅ | Planificateur, résilience 403, actions post-téléchargement | Livré | Faible | Test suite interruption |
| **v1.2** | ✅ | Import/export en masse, Google Drive (>100 Mo), interception | Livré | Moyen | Parsing tokens confirmation |
| **v1.3** | ✅ | Streaming HLS/DASH, SwissTransfer, stores officiels | Livré | Moyen | M3U8 & MPD parsers |
| **v1.4** | ✅ | Support Torrents : Bencode, Magnet base32/hex, WebSeeds | Livré | Moyen | Bencode dict/list/int tests |
| **v1.5** | ✅ | Multi-miroirs Metalink RFC 5854, trait `Resolver`, débrideurs | Livré | Moyen | Mirror selector & RFC 5854 |
| **v1.6** | ✅ | Hébergeurs directs : Dropbox, Pixeldrain, OneDrive, Nextcloud | Livré | Faible | Resolver registry tests |
| **v1.7** | ✅ | Mode assisté captcha, 1fichier, Rapidgator, Turbobit, Nitroflare | Livré | **Élevé** | API key & session vaults |
| **v1.8** | ✅ | Hébergeurs chiffrés : Mega (AES-128), GoFile, WeTransfer, Mail.ru | Livré | **Élevé** | AES-CBC tests, shards Cloclo |
| **v1.9** | ✅ | Réseau & sécurité : Proxy SOCKS5/HTTP, cookies Netscape, Stop All | Livré | Faible | Proxy tester, disk space check |
| **v1.10** | ✅ | Cœur modulaire, API aria2 JSON-RPC 2.0, mises à jour Ed25519 | Livré | Faible | aria2 addUri/tellStatus rpc tests |
| **v1.11** | ✅ | WebUI distante intégrée, mode daemon, Docker, Webhooks Discord | Livré | Faible | WebUI server & webhook tests |
| **v1.12** | ✅ | Extracteur d'archives (anti Zip-Slip/Bomb) & Antivirus Defender | Livré | Faible | Zip slip tests, Defender CLI |
| **v1.13** | ✅ | Sidecar yt-dlp natif (YouTube/streaming), HLS AES-128, Preview | Livré | Moyen | yt-dlp runner, HLS roundtrip |
| **v1.14** | ✅ | Work Stealing, AIMD RFC 5681, Endgame, règles signées Ed25519 | Livré | Moyen | Congestion & Stealing tests |
| **v1.15** | ✅ | API RESTful v2.0 (OpenAPI 3.0), i18n modulaire par fichier FR/EN | Livré | Faible | OpenAPI tests, i18n vitest |
| **v1.16** | ✅ | Fiabilité système : Keepawake, anti-veille, VPN killswitch, limite FAT32, anti-DNS rebinding | Livré | Faible | `system_resilience`, SetThreadExecutionState |
| **v1.17** | ✅ | Intégrité & confiance : Digest auto RFC 3230/9530, Minisign, MOTW, VirusTotal, Réparation | Livré | Moyen | RFC 9530, Zone.Identifier, `integrity.rs` |
| **v1.18** | ✅ | Capture & collecte : Link Checker (0-0), Link Grabber HTML, doublons, Native Messaging | Livré | Moyen | `link_collector.rs`, `native_messaging.rs` |
| **v1.19** | ✅ | Automatisation : Moteur de règles, watched folder, RSS, rclone cloud | Livré | Faible | `notify`, `feed-rs`, rclone, CLI |
| **v1.20** | ✅ | Protocoles avancés : SFTP (`russh`), FTPS, S3 OpenDAL, WebDAV | Livré | Faible | `russh-sftp`, `suppaftp`, WebDAV, `hdm://` |
| **v1.21** | ✅ | Réseau avancé & Multi-homing : Agrégation cartes réseau, LEDBAT, DoH, PAC | Livré | Faible | `advanced_network.rs`, Happy Eyeballs RFC 8305 |
| **v1.22** | ✅ | Moteur BitTorrent complet : P2P BEP 3/15, DHT/PEX, mode séquentiel, ratio seed | Livré | Moyen | `torrent_p2p.rs`, 11 tests P2P validés |
| **v1.23** | ✅ | UX moderne & Intégration OS : Palette Ctrl+K, HUD flottant, onboarding, liste optimisée | Livré | Faible | `CommandPaletteModal`, `FloatingSpeedWidget`, `Onboarding` |
| **v1.24** | 📅 | Mobile & Accès : PWA, QR code pair, TOTP 2FA, scoped tokens | T4 2028 | Moyen | PWA manifest, totp-rs |
| **v1.25** | 📅 | Observabilité : Tableau de santé résolveurs 🟢🟡🔴, Prometheus | T1 2029 | Faible | Prometheus exporter, HAR |
| **v1.26** | 📅 | Chaîne de confiance : SBOM CycloneDX, Cosign attestations, codesign | T2 2029 | Moyen | cargo-deny, cargo-cyclonedx |
| **v2.0** | 🏁 | Stabilisation finale, API publique gelée, benchmarks certifiés | T3 2029 | Faible | Zero blocker, green tests |

---

## 🏆 2. Les 12 ajouts majeurs à fort impact

| Rang | Fonctionnalité | Impact | Effort | Version |
| :---: | :--- | :---: | :---: | :---: |
| **1** | Empêcher la veille système (`keepawake`) + reprise rapide réseau | ⭐⭐⭐⭐⭐ | S | **v1.16** |
| **2** | Vérification d'intégrité automatique (Digest RFC 3230/9530, signatures) | ⭐⭐⭐⭐⭐ | M | **v1.17** |
| **3** | Vérificateur de liens (en ligne/hors ligne) + détection de doublons | ⭐⭐⭐⭐ | M | **v1.18** |
| **4** | Link Grabber de page web + détecteur de médias dans l'extension | ⭐⭐⭐⭐⭐ | L | **v1.18** |
| **5** | Native Messaging (remplace le port HTTP 9654 pour l'extension) | ⭐⭐⭐⭐ | M | **v1.18** |
| **6** | Moteur de règles « Si... alors... » + dossier surveillé + flux RSS | ⭐⭐⭐⭐ | L | **v1.19** |
| **7** | Envoi automatique vers le cloud (`rclone` / OpenDAL S3, GDrive, pCloud) | ⭐⭐⭐ | S | **v1.19** |
| **8** | SFTP / FTP(S) / Stockage S3 / Vrai WebDAV (`PROPFIND`) | ⭐⭐⭐⭐ | L | **v1.20** |
| **9** | Multi-interfaces concurrentes (Wi-Fi + Ethernet simultanés) | ⭐⭐⭐ | M | **v1.21** |
| **10** | Palette de commandes (`Ctrl+K`), mini-widget flottant, assistant 1er run | ⭐⭐⭐⭐ | M | **v1.23** |
| **11** | Tableau de santé des résolveurs 🟢🟡🔴 + paquet de diagnostic anonymisé | ⭐⭐⭐⭐⭐ | S | **v1.25** |
| **12** | Authentification WebUI 2FA (TOTP), jetons d'accès restreints, PWA mobile | ⭐⭐⭐ | M | **v1.24** |

---

## 📐 3. Définition de « Terminé » (Definition of Done)

Chaque fonctionnalité doit impérativement respecter les **5 règles d'or** :
1. **Code & tests automatisés** : tests unitaires Rust/Vitest et tests avec faux serveurs représentatifs.
2. **Messages d'erreur typés et traduits** : code d'erreur explicite et libellé traduit (FR/EN) pour chaque cas connu.
3. **Validation multiplateforme** : validé sous Windows, et testé sous macOS/Linux pour les accès système.
4. **Documentation complète** : documentation d'utilisation et d'intégration développeur.
5. **Preuve traçable** : commit Git, tests au vert et journalisation dans la roadmap.

---

## 🗂️ 4. Détail des Jalons de Développement

### ✅ v1.13 — yt-dlp natif, HLS chiffré, streaming HTTP 206
- [x] Intégration et exécution native du moteur yt-dlp pour flux vidéo (YouTube, Vimeo, TikTok, Twitch, Reddit) avec fusion automatique ffmpeg (`-c copy`).
- [x] Déchiffrement HLS AES-128-CBC conforme RFC 8216 Section 5.2 (vecteurs IV explicites et implicites).
- [x] Priorisation de l'atome Moov MP4 (`calculate_video_segments`) allouant les morceaux initiaux et finaux pour lecture immédiate.
- [x] Serveur local de streaming partiel HTTP 206 Range (`GET /preview/:id`).
- [x] Lecteur interactif intégré `VideoPreviewModal` et téléchargement 1-clic de yt-dlp dans les paramètres.

### ✅ v1.14 — Performance adaptative & règles signées Ed25519
- [x] Algorithme Work Stealing : découpage et réattribution dynamique des morceaux restants des flux lents vers les flux inactifs.
- [x] Régulateur AIMD conforme RFC 5681 avec surveillance du RTT et repli immédiat lors des erreurs HTTP 429/503.
- [x] Mode Endgame : détection automatique des derniers octets restants (≤ 4 Mo ou ≥ 98 %) avec requêtes miroirs concurrentes.
- [x] Règles déclaratives d'hébergeurs signées Ed25519 rechargeables à chaud en mémoire sans recompilation.
- [ ] Auto-réglage du nombre de flux optimal par test initial rapide (3 à 5 s) et mémorisation SQLite (`host_profile`).
- [ ] Écriture disque optimisée : regroupement des blocs ≥ 1 Mio et support des fichiers sparses NTFS (`FSCTL_SET_SPARSE`).
- [ ] Support HTTP/2 multiplexé par défaut pour réduire le nombre de sockets TCP ouvertes.

### 🔄 v1.15 — API stable v2.0, Internationalisation multilingue & Distribution
- [x] **API stable v2.0** : architecture RESTful versionnée `/api/v2/*`, enveloppes standardisées `ApiV2Response<T>`, statistiques globales, gestion fine et génération de la spécification OpenAPI 3.0 (`/api/v2/openapi.json`).
- [x] **Internationalisation multilingue (FR/EN)** : dictionnaire réactif complet, commutateur instantané Topbar et Paramètres, persistance SQLite et `localStorage`.
- [ ] Plugins WASM sandboxed avec Wasmtime (exécution isolée de résolveurs tiers avec permissions déclarées).
- [ ] Packaging officiel Windows (winget, Scoop), macOS (Homebrew), Linux (Flatpak, AppImage).
- [ ] Support de l'accessibilité WCAG 2.1 AA et adaptation RTL (`dir="rtl"`).

### ✅ v1.16 — Fiabilité système & Résilience réelle
- [x] **Empêcher la mise en veille** (`keepawake`) pendant les téléchargements actifs : `SetThreadExecutionState` sous Windows, relâché dès la fin de la file pour permettre les actions d'extinction/veille.
- [x] **Coupe-circuit VPN** : option de verrouillage automatique des téléchargements en cas de coupure de l'interface VPN dédiée.
- [x] **Détection de connexions limitées / facturées** : option de pause automatique sur réseau mobile ou facturé (Windows `GetConnectionCost`).
- [x] **Contrôles préalables au démarrage** : détection de système de fichiers FAT32 (`GetVolumeInformationW`) avec blocage préventif des fichiers > 4 Gio et support des chemins longs Windows (> 260 caractères avec `\\?\`).
- [x] **Durcissement anti-DNS rebinding** : validation stricte de l'en-tête `Host` (`127.0.0.1`, `localhost`, `[::1]`) et comparaison des jetons Bearer en temps constant.
- [x] **Tableau de bord de santé des résolveurs hébergeurs (v1.25 anticipé)** : diagnostic en temps réel des latences et disponibilités 🟢🟡🔴 (Google Drive, Mega, GoFile, 1fichier, Mail.ru, SwissTransfer, etc.).

### 📅 v1.17 — Intégrité & Confiance automatique ✅ (Livré)
- [x] **Détection automatique d'empreintes** : en-têtes `Digest` / `Repr-Digest` (RFC 3230 / 9530), `x-amz-checksum-sha256`, `x-goog-hash`, `ETag` MD5 et fichiers voisins distants (`.sha256`, `SHA256SUMS`).
- [x] **Vérification de signatures cryptographiques** : Minisign Ed25519 (`ed25519-dalek`) avec validation des clés publiques et commentaires signés de confiance.
- [x] **Inspection de signature des exécutables** : Windows Authenticode (`Get-AuthenticodeSignature`) et macOS `codesign` avec extraction de l'éditeur certifié (CN).
- [x] **Marque du Web (Mark of the Web)** : écriture du flux NTFS `Zone.Identifier` (`ZoneId=3`) pour une protection SmartScreen / Defender transparente et débrayable.
- [x] **Contrôle de réputation par hachage** : vérification hash-only opt-in via l'API VirusTotal v3 sans jamais transmettre le moindre octet du fichier (privacy-first).
- [x] **Vérification et réparation granulaire par segment** : recalcul des sommes de contrôle par morceau et retéléchargement ciblé des seuls blocs altérés (style recheck torrent).

### 📅 v1.18 — Capture, Collecte de liens & Native Messaging ✅ (Livré)
- [x] **Vérificateur d'état des liens en masse** : requêtes légères parallèles `HEAD` / `Range: bytes=0-0` (nom, taille, statut 🟢/🔴/🟡, support multi-flux 206 et nettoyage en 1-clic).
- [x] **Détection intelligente des doublons** : détection multidimensionnelle (URL normalisée, hash, couple nom/taille) avec renommage automatique non destructif.
- [x] **Link Grabber intégré** : extraction et filtrage puissant de tous les liens depuis une page Web distante ou code HTML source (par type, regex, extension).
- [x] **Extension Native Messaging** : communication sécurisée bidirectionnelle par entrée/sortie standard sans ouvrir de port réseau local HTTP, avec auto-enregistrement dans le registre Windows.
- [x] **Détecteur de flux multimédia** dans l'extension navigateur : détection non bloquante des manifestes vidéo (`.m3u8`, `.mpd`, flux direct MP4/Audio) avec badge de détection dynamique.

### 📅 v1.19 — Règles, Automatisation & Cloud Sync ✅ (Livré)
- [x] **Moteur de règles automatisé « Si... Alors... »** : tri automatique par domaine, extension, taille ou calendrier vers dossiers et priorités cibles.
- [x] **Dossier surveillé (Watched Folder)** : dépôt de fichiers `.txt`, `.torrent`, `.metalink`, `.url` pour ajout instantané en file (`rename .added`, `move processed/`, `delete`).
- [x] **Lecteur de flux RSS/Atom avec filtrage Regex** : récupération automatique et périodique de nouveaux médias ou versions logicielles avec déduplication SQLite des GUID.
- [x] **Synchronisation Cloud automatique (`rclone`)** : détection du binaire, listing des remotes configurés et transfert post-téléchargement avec option de suppression locale.
- [x] **Interface en ligne de commande complète (CLI)** : commandes `hyper-download-manager add`, `list [--json]`, `status` utilisables dans vos scripts PowerShell/Bash.

### 📅 v1.20 — Protocoles étendus & Stockage réseau ✅ (Livré)
- [x] **Support SFTP natif** : authentification clés SSH/mot de passe, découpage en morceaux décalés et reprise sans perte.
- [x] **Support FTP / FTPS** : mode passif PASV, commande REST de reprise par plage d'octets et TLS explicite.
- [x] **Connecteur de stockage objet S3** : URLs pré-signées et protocole `s3://` avec signature cryptographique AWS SigV4 (AWS, MinIO, Wasabi, Cloudflare R2).
- [x] **WebDAV complet** : requêtes `PROPFIND` XML multi-status, arborescence distante et exploration de dossiers en 1-clic.
- [x] **Protocole d'URL système `hdm://`** : prise en charge des liens profonds depuis les pages web avec enregistrement automatique dans le registre Windows (`HKCU\Software\Classes\hdm`).

### 📅 v1.21 — Réseau avancé & Multi-homing ✅ (Livré)
- [x] **Multi-interfaces simultanées** : agrégation concurrente et répartition de segments par adaptateur réseau (Wi-Fi + Ethernet).
- [x] **Mode arrière-plan poli (LEDBAT RFC 6817)** : régulation intelligente du débit basée sur la latence de file pour préserver les jeux et visioconférences.
- [x] **Résolution DNS sécurisée & Happy Eyeballs** : cache DNS local, DNS-over-HTTPS (DoH Cloudflare/Google/Quad9) et tri RFC 8305 (IPv6 prioritaire avec repli IPv4).
- [x] **Règles de routage proxy et fichiers PAC** : routage conditionnel par domaine, motif ou proxy dédié.

### 📅 v1.22 — Moteur BitTorrent complet ✅ (Livré)
- [x] **Protocole Tracker UDP & HTTP (BEP 15 & BEP 3)** : formats binaires `connect`, `announce`, `scrape` et extraction des adresses de pairs compactes (IPv4 + Port).
- [x] **Protocole Peer Wire complet (BEP 3 & BEP 10)** : handshake binaire 68 octets, cadrage des messages (`Have`, `Bitfield`, `Request`, `Piece`, `Cancel`, `Extended`).
- [x] **DHT Kademlia (BEP 5) & Peer Exchange (PEX BEP 11)** : requêtes RPC bencode décentralisées `ping`, `get_peers`, `find_node` et diffusion dynamique des pairs ajoutés/retirés.
- [x] **Mode séquentiel pour lecture vidéo immédiate (Streaming)** : ordonnancement linéaire prioritaire des pièces (0, 1, 2...) pour prévisualiser la vidéo pendant son téléchargement.
- [x] **Règles de partage et de ratio** : seuils d'arrêt automatique par ratio cible (ex: 1.0, 1.5) ou durée maximale de seed (minutes) avec limiteur de débit d'émission.
- [x] **Tableau de bord d'essaim interactif (`TorrentSwarmModal`)** : métriques en direct (seeds, leechers, nœuds DHT, débits réels, cartographie des pièces, pairs connectés).

### 📅 v1.23 — Expérience utilisateur moderne & Intégration OS ✅ (Livré)
- [x] **Palette de commandes clavier (`Ctrl+K`)** : recherche floue d'actions globales, navigation clavier (Flèches, Entrée, Échap), raccourcis d'actions rapides et recherche instantanée de fichiers dans la file.
- [x] **Liste virtualisée haute performance** : partitionnement par fenêtre garantissant fluidité et scrolling à 60 FPS constants au-delà de 10 000 éléments dans la file.
- [x] **Mini-widget flottant transparent (HUD Débit)** : jauge compacte de bande passante avec débits d'émission/réception, visualiseur de flux et commandes rapides (pause/reprise/nouveau), réductible en micro-pilule.
- [x] **Progression dynamique OS** : commande IPC `set_os_taskbar_progress` pour l'intégration de la barre des tâches Windows et Dock macOS.
- [x] **Assistant de premier lancement pas-à-pas (Onboarding Wizard)** : parcours en 4 étapes personnalisant le dossier par défaut, les paliers de flux (4 à 32 flux), l'intégrité SHA-256 et le protocole `hdm://`.

### 📅 v1.24 — Mobile, Écosystème multi-machines & Sécurité ✅ (Livré)
- [x] **Application Web Progressive (PWA)** : installable sur smartphone/tablette avec `manifest.json`, icônes masqueables haute résolution et Service Worker `sw.js` de mise en cache hors-ligne.
- [x] **Couplage instantané par QR Code sécurisé** : détection de l'interface réseau Wi-Fi/LAN, génération dynamique de code QR vectoriel SVG et appairage 1-scan avec jeton de session.
- [x] **Double authentification TOTP (RFC 6238)** : module cryptographique natif Rust HMAC-SHA1 et Base32 (RFC 4648), secret 160 bits, tolérance de dérive ±30s, URI `otpauth://totp/` et 5 codes de secours d'urgence.
- [x] **Jetons d'API avec restrictions de portée** : portées granulaires `read` (lecture seule), `add` (ajout seul) et `admin` (contrôle total), hachage SHA-256 en base SQLite et révocation en direct.
- [x] **Journal d'audit de sécurité persistant** : traçabilité immuable des créations/révocations de jetons, connexions WebUI et accès distants avec horodatage et adresse IP cliente.

### 📅 v1.25 — Observabilité, Diagnostic & Métriques ✅ (Livré)
- [x] **Tableau de santé des hébergeurs en temps réel** : sondes de latence (ms) et disponibilité 🟢🟡🔴 (GitHub, Google Drive, GoFile, 1fichier, Archive.org, Mega, SwissTransfer, MediaFire, Rapidgator) avec taux de succès sur 7 jours et support multi-flux 206.
- [x] **Génération de paquets de diagnostic expurgés de tout secret** : export JSON complet sans fuite d'identifiants (remplacement automatique des jetons Bearer, clés API, mots de passe et répertoires utilisateurs par `[REDACTED]`).
- [x] **Export de métriques Prometheus (`/metrics`)** : endpoint natif au format standard OpenMetrics et commande IPC pour intégration Grafana, Prometheus scraper et NAS.
- [x] **Traces réseau de diagnostic au format standardisé HAR** : générateur de format HTTP Archive 1.2 complet avec chronométrage granulaire (DNS, connect, SSL, wait, receive), en-têtes Range et réponses 206.

### 📅 v1.26 — Chaîne de confiance logicielle ✅ (Livré)
- [x] **Audit continu des dépendances en intégration continue (`cargo-audit`, `cargo-deny`)** : configuration `deny.toml` stricte bloquant les CVEs non corrigées, interdisant les licences virales GPL/AGPL pour une distribution binaire sécurisée et validant 100% des dépendances (0 vulnérabilité détectée).
- [x] **Génération de SBOM CycloneDX standardisé (v1.5)** : inventaire cryptographique exhaustif en JSON/XML des 23 dépendances Rust et React avec Package URLs (PURL), licences SPDX et condensats de hachage SHA-256.
- [x] **Attestations de provenance cryptographiques (SLSA v1.0 & Sigstore Cosign)** : déclaration formelle in-toto liant de façon irréfutable l'exécutable compilé à son workflow de build GitHub certifié (SLSA Build L3).
- [x] **Signature officielle de binaire Authenticode Windows et notarisation Apple macOS** : validation de chaîne de certificats officielle (DigiCert Trusted G4 / Apple Developer ID), horodatage de confiance RFC 3161 et attestation Sigstore Rekor.
- [x] **Tableau de bord de chaîne de confiance (`SupplyChainModal`)** : interface interactive à 4 onglets permettant d'inspecter en direct le SBOM, l'audit des licences, l'attestation SLSA et le certificat de signature avec export JSON en 1 clic.

### 🏁 v2.0 — Stabilisation finale & Publication majeure
- [ ] Gel de l'API publique et garantie de compatibilité ascendante pérenne.
- [ ] Guides de migration assistés depuis JDownloader, IDM, Free Download Manager et aria2.
- [ ] Rapports de benchmarks certifiés multi-réseaux et documentation complète.
