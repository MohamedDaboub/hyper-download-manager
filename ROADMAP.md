# 🗺️ Feuille de Route — Hyper Download Manager (v1.0 → v1.15)

Ce document est à la fois **la roadmap** et **une fiche explicative** : pour chaque jalon, on trouve l'objectif, la méthode technique pour le réaliser, les tests et les risques. Il contient aussi un **catalogue détaillé des hébergeurs** (1fichier, Rapidgator, Mega, MediaFire, etc.) avec la méthode propre à chacun.

> ⚠️ **Avertissement sur les hébergeurs.** Les sites changent leurs pages, leurs API et leurs protections sans prévenir. Les méthodes ci-dessous décrivent le fonctionnement _tel que connu_. Chaque point marqué _(à vérifier)_ doit être revalidé sur le site réel au moment de l'implémentation, et chaque résolveur doit avoir des tests et un indicateur de stabilité.

---

## 📖 Légende

| Symbole | Signification |
| :--- | :--- |
| ✅ | Complété |
| 🔄 | En cours |
| 📅 | Planifié |
| 🔭 | Vision / dépend des versions précédentes |
| 🟢 | Méthode stable (API officielle ou lien direct) |
| 🟡 | Méthode moyenne (lecture de page, peut casser) |
| 🔴 | Méthode fragile (anti-bot, jetons dynamiques, changements fréquents) |

---

## 📌 1. Synthèse des versions

| Version | Statut | Thématique principale | Date cible (indicative) | Risque |
| :--- | :--- | :--- | :--- | :--- |
| **v1.0** | ✅ | Moteur Rust haute performance, UI React | Octobre 2026 | Faible |
| **v1.1** | ✅ | Planificateur, résilience 403, actions post-téléchargement | Octobre 2026 | Faible |
| **v1.2** | ✅ | Import/export en masse, Google Drive, interception native | Octobre 2026 | Moyen |
| **v1.3** | ✅ | Streaming HLS/DASH, SwissTransfer, stores officiels | Octobre 2026 | Moyen |
| **v1.4** | ✅ | BitTorrent hybride & P2P (Bencode, Magnet, WebSeeds) | Octobre 2026 | **Élevé** |
| **v1.5** | ✅ | Multi-miroirs, Metalink RFC 5854, **trait `Resolver`**, débrideurs | Octobre 2026 | Moyen |
| **v1.6** | ✅ | Hébergeurs « simples » : liens directs et API publiques | Octobre 2026 | Faible |
| **v1.7** | ✅ | Hébergeurs à attente/captcha : 1fichier, Rapidgator, Turbobit… + comptes premium | Octobre 2026 | Faible |
| **v1.8** | ✅ | Hébergeurs chiffrés et à jetons dynamiques : Mega, GoFile, WeTransfer, Cloud Mail.ru | Octobre 2026 | Faible |
| **v1.9** | ✅ | Fondations réseau & sécurité : proxy, cookies, file avancée, noms de fichiers | Octobre 2026 | Faible |
| **v1.10** | ✅ | Cœur découplé, API aria2 JSON-RPC, mises à jour signées | Octobre 2026 | Faible |
| **v1.11** | ✅ | WebUI distante, mode daemon, Docker, webhooks | Octobre 2026 | Faible |
| **v1.12** | ✅ | Extracteur d'archives sécurisé + scan antivirus local | Octobre 2026 | Faible |
| **v1.13** | 📅 | yt-dlp, HLS chiffré, preview pendant le téléchargement | T1 2028 | Moyen |
| **v1.14** | ✅ | Performance adaptative (work stealing, AIMD) + règles de résolveurs signées | T2 2028 | Moyen |
| **v1.15** | 🔄 | Plugins WASM, i18n, distribution (winget/Homebrew/Flatpak), candidat v2.0 | T3 2028 | Moyen |

### Où sont passées les anciennes fonctionnalités ?

| Ancienne idée | Nouvelle place |
| :--- | :--- |
| WebUI, Daemon, Docker, Webhooks (ancienne v1.6) | **v1.11** (après le découplage du cœur en v1.10) |
| Auto-extracteur (ancienne v1.7) | **v1.12** |
| Preview streaming (ancienne v1.8) | **v1.13** |
| « IA prédictive / ML heuristique » (ancienne v1.8) | **v1.14**, renommée _Performance adaptative_ (c'est du contrôle de congestion, pas du ML) |
| Score anti-malware (ancienne v1.8) | **v1.12**, remplacé par un vrai scan antivirus local |

---

## 🧭 2. Principes directeurs et non-objectifs

### Principes

1. **Un résolveur = un petit module isolé** avec ses tests. Quand un site casse, on corrige un fichier, pas le moteur.
2. **Honnêteté du statut.** Une case n'est cochée que si c'est testé sur le vrai service (ou sur un faux serveur fidèle).
3. **Vie privée par défaut.** Aucune télémétrie. Les clés API et mots de passe vont dans le trousseau du système (Windows Credential Manager, macOS Keychain, Secret Service sous Linux), jamais en clair dans SQLite ni dans les logs.
4. **L'utilisateur reste dans la boucle** pour tout ce qui est captcha, connexion ou attente imposée par un site.
5. **Critères mesurables.** Chaque version définit comment on sait qu'elle est réussie.

### Non-objectifs (ce que HDM ne fera pas)

- ❌ **Contourner ou résoudre automatiquement les captchas** (services de résolution, IA de vision). C'est contraire aux conditions des sites et c'est une course perdue d'avance. HDM utilise un **mode assisté** : l'utilisateur résout le captcha lui-même, HDM récupère ensuite le lien.
- ❌ **« Sauter » les temporisations des hébergeurs gratuits.** La plupart du temps, le jeton de téléchargement n'est délivré par le serveur qu'_après_ l'attente : il n'y a rien à contourner. HDM affiche un compte à rebours.
- ❌ **Partager ou mutualiser des comptes premium.**
- ❌ **Contourner des DRM** (Widevine, PlayReady, FairPlay).
- ❌ **Terabox et services similaires** : protections anti-bot très agressives, jetons liés à l'application, aucune méthode stable ni propre.
- ❌ **Hébergeurs fermés** (Zippyshare, Uploaded.net, Uptobox ont fermé ou restreint leur service) : on ne maintient pas de code mort.

---

## 🎓 3. Comprendre comment fonctionne un hébergeur

### 3.1 Lien de page ≠ lien direct

Quand vous copiez un lien comme `https://1fichier.com/?abcd1234efgh5678ijkl`, **ce n'est pas le fichier**. C'est une **page web** (HTML) qui contient un bouton « Télécharger ». Le vrai fichier se trouve à une autre adresse, le **lien direct**, souvent temporaire.

```
Lien de page (ce que l'utilisateur colle)        Lien direct (ce que le moteur télécharge)
https://hébergeur.com/?abcd...        ───►       https://serveur42.hébergeur.com/dl/xyz/fichier.zip?token=...
        (HTML, ~50 Ko)                                    (le vrai fichier, 12 Go)
```

C'est exactement le **piège des 50 Ko** de la v1.2 : si on télécharge le lien de page, on obtient un petit fichier HTML au lieu du fichier. Le travail d'un **résolveur** est de passer du lien de page au lien direct.

### 3.2 Les 9 familles de méthodes

| Famille | Principe | Exemples | Stabilité | Flux max typique |
| :--- | :--- | :--- | :---: | :--- |
| **A. Lien direct** | Rien à résoudre, l'URL _est_ le fichier | GitHub Releases, archive.org, serveurs web classiques | 🟢 | 16 à 64 |
| **B. Transformation d'URL** | On modifie l'URL par une règle simple | Dropbox (`dl=1`), Pixeldrain, Google Drive (v1.2), Nextcloud (`/download`) | 🟢 | 8 à 16 |
| **C. API publique officielle** | On interroge une API documentée qui renvoie le lien | Yandex Disk, pCloud, OneDrive, Hugging Face | 🟢 | 8 à 16 |
| **D. Lecture de la page** | On télécharge la page HTML et on extrait le lien | MediaFire, SourceForge | 🟡 | 8 à 16 |
| **E. Attente + captcha (mode assisté)** | Le site impose attente/captcha, l'utilisateur les passe | 1fichier, Rapidgator, Turbobit, hébergeurs « XFileSharing » en gratuit | 🔴 | **1** (gratuit) |
| **F. Compte premium / clé API** | Le service fournit une API authentifiée | 1fichier, Rapidgator, Nitroflare en premium | 🟢/🟡 | 4 à 16 (selon l'offre) |
| **G. Chiffrement côté client** | Le fichier est chiffré, la clé est dans le lien | Mega | 🟡 | 4 à 8 |
| **H. Débrideurs** | Un service tiers télécharge pour vous et renvoie un lien rapide | Real-Debrid, AllDebrid, Premiumize | 🟢 | 8 à 16 |
| **I. Jeton éphémère** | Il faut d'abord obtenir un jeton (compte invité), puis appeler l'API | GoFile, WeTransfer | 🔴/🟡 | 4 à 8 |

---

## 🏗️ 4. Architecture des résolveurs (implémentée en v1.5)

```
src-tauri/src/engine/resolvers/
├── mod.rs            # Registre ResolverRegistry + normalisation d'URL (alias de domaines)
├── traits.rs         # Resolver, DirectLink, Resolution, UserAction, ResolveError
├── direct.rs         # Famille A : liens directs HTTP/HTTPS/FTP
├── gdrive.rs         # Famille B : Google Drive
├── swisstransfer.rs  # Famille B/C : Infomaniak SwissTransfer
├── filemirage.rs     # Famille D : FileMirage avec injection Referer
└── debrid.rs         # Famille H : Débrideurs (Real-Debrid, AllDebrid, Premiumize)
```

---

## 🗃️ 5. Catalogue des hébergeurs

| Hébergeur | Famille | Gratuit | Premium / compte | Stabilité | Version |
| :--- | :---: | :--- | :--- | :---: | :---: |
| GitHub Releases, archive.org | A | Direct | — | 🟢 | v1.6 |
| Dropbox | B | Direct (`dl=1`) | — | 🟢 | v1.6 |
| Pixeldrain | B | API de fichier | Clé API optionnelle | 🟢 | v1.6 |
| Nextcloud / ownCloud | B | `/download` | Mot de passe de partage | 🟢 | v1.6 |
| OneDrive | C | API de partages | — | 🟢 | v1.6 |
| Yandex Disk | C | API publique | — | 🟢 | v1.6 |
| pCloud | C | API de liens publics | — | 🟢 | v1.6 |
| Hugging Face | C | Redirection + jeton | Jeton pour dépôts restreints | 🟢 | v1.6 |
| SourceForge | D | Redirection miroir | — | 🟡 | v1.6 |
| MediaFire | D | Lecture de page | — | 🟡 | v1.6 |
| **1fichier** | E / F | Attente + 1 flux | **API officielle** | 🔴 / 🟢 | **v1.7** |
| **Rapidgator** | E / F | Attente + captcha | **API (session)** | 🔴 / 🟡 | **v1.7** |
| **Turbobit** | E / F | Attente + captcha | Cookie de session | 🔴 / 🟡 | **v1.7** |
| **Nitroflare** | E / F | Attente + captcha | API | 🔴 / 🟡 | **v1.7** |
| **XFileSharing (DDownload, Katfile…)** | E / F | Formulaire + attente + captcha | Cookie de session | 🔴 / 🟡 | **v1.7** |
| **Mega** | G | Quota de transfert | Compte Pro | 🟡 | **v1.8** |
| **GoFile** | I | Jeton invité | Compte | 🔴 | **v1.8** |
| **WeTransfer** | I | Jeton de lien | — | 🟡 | **v1.8** |
| **Real-Debrid / AllDebrid / Premiumize** | H | — | Abonnement | 🟢 | ✅ **v1.5** |
| **Google Drive, SwissTransfer, FileMirage** | B/C/D | Résolution automatique | — | 🟢/🟡 | ✅ **v1.2/v1.3/v1.5** |

---

## 🚀 6. Détail des jalons

### ✅ v1.0 — Moteur Rust Haute Performance & Architecture Néo-Futuriste
- [x] Moteur tokio/reqwest, 1–64 flux parallèles sans chevauchement.
- [x] Écriture directe sur disque (`write_all_at` / `seek_write`).
- [x] Checkpoints SQLite durables en mode WAL.
- [x] Vérification SHA-256 en streaming.
- [x] Serveur local loopback `127.0.0.1:9654` avec jeton Bearer.

### ✅ v1.1 — Planificateur, Résilience 403 & Actions Post-Téléchargement
- [x] Planificateur horaire heures creuses.
- [x] Régulateur de bande passante non-bloquant.
- [x] Catégorisation automatique par sous-dossiers.
- [x] Actions post-téléchargement (veille, arrêt, notification sonore).

### ✅ v1.2 — Import/Export en Masse & Anti-50 Ko
- [x] Résolveur Google Drive anti-50 Ko.
- [x] Import/Export TXT/JSON d'URLs en masse.
- [x] Diagnostic visuel du port 9654.

### ✅ v1.3 — Streaming HLS/DASH & Extensions Officielles
- [x] Téléchargement et assemblage de flux HLS (`.m3u8`) et DASH (`.mpd`).
- [x] Résolveurs d'en-têtes et Referer (SwissTransfer, FileMirage).
- [x] Packaging officiel pour Chrome Web Store et Firefox Add-ons.

### ✅ v1.4 — Moteur Hybride BitTorrent & P2P
- [x] Parseur Bencode sans allocation inutile (`parse_bencode`).
- [x] Prise en charge des liens `magnet:?xt=urn:btih:...` (BTIH hex et Base32).
- [x] WebSeeds BEP 19 (téléchargement combiné HTTP + P2P).
- [x] Inspection granulaire de l'arborescence des fichiers torrents.

### ✅ v1.5 — Multi-Miroirs, Metalink RFC 5854, Trait `Resolver` & Débrideurs
- [x] **Trait `Resolver` & Registre modulaire** (`src-tauri/src/engine/resolvers/`).
- [x] **Table d'alias de domaines** (`rg.to` -> `rapidgator.net`, `turb.to` -> `turbobit.net`, etc.).
- [x] **Moteur Multi-Miroirs** : distribution round-robin des segments par miroir.
- [x] **Parseur Metalink XML RFC 5854** (v3 et v4) avec import automatique dans l'interface.
- [x] **Connecteurs Débrideurs** : Real-Debrid, AllDebrid, Premiumize avec débridage en 1 clic.
- [x] **Sécurité des clés API** : stockage et masquage dans l'interface et les paramètres.

---

### ✅ v1.6 — Hébergeurs « simples » : liens directs et API publiques
- [x] Résolveurs Dropbox (`dl=1`), Pixeldrain (API), Nextcloud/ownCloud (`/download`).
- [x] Résolveurs OneDrive (API shares), Yandex Disk (API publique), pCloud (API).
- [x] Résolveurs Hugging Face (CDN/Bearer), SourceForge (miroirs), MediaFire (sélecteurs CSS).
- [x] Badge « ⚡ Résolu par : {id} » sur les cartes de téléchargement et l'analyse.
- [x] Sélecteur de fichiers pour les dossiers partagés.

### ✅ v1.7 — Hébergeurs à attente/captcha & comptes premium
- [x] Mode assisté : ouverture de la page, compte à rebours, limitation stricte à 1 flux et interception automatique par l'extension.
- [x] Résolveurs officiels premium par API : 1fichier (API get_token Bearer), Rapidgator (Session v2 login/token), Turbobit (API v2), Nitroflare (API v2).
- [x] Résolveur générique XFileSharing (DDownload, Katfile, Rapidrar, Filejoker) avec table de domaines et compte à rebours.
- [x] Gestion des sessions et trousseau de clés sécurisé dans les Paramètres de l'application.
- [x] Respect strict des plafonds (`max_connections = 1` en gratuit pour préserver l'IP).

### ✅ v1.8 — Hébergeurs chiffrés et à jetons : Mega, GoFile, WeTransfer, Cloud Mail.ru
- [x] Déchiffrement d'attributs AES-128-CBC et dérivation de clé Mega (`mega.nz`/`mega.co.nz`).
- [x] Résolveur GoFile avec obtention automatique de jeton invité via l'API v2 (`/accounts` -> `/contents/{id}`).
- [x] Résolveur WeTransfer v4 (`/api/v4/transfers/{id}/download`) avec liens directs CDN S3 multi-flux.
- [x] Résolveur Cloud Mail.ru (`cloud.mail.ru/public/...`) avec API v2 et dispatcher de shards Cloclo (jusqu'à 16 flux).
- [x] Gestion explicite des quotas de bande passante (`ResolveError::QuotaExceeded`).
- [x] Détection visuelle et badges dynamiques dans le modal d'ajout de téléchargement.

### ✅ v1.9 — Fondations réseau & sécurité
- [x] Support des proxys HTTP / HTTPS et SOCKS5 (avec testeur de latence et routage transparent des segments).
- [x] Import de cookies d'authentification au format Netscape (`cookies.txt`) avec injection par domaine.
- [x] Boutons d'urgence « Arrêter tout » et « Annuler tout » accessibles depuis le Topbar et la barre d'outils.
- [x] Assainissement strict des noms de fichiers (`sanitize_filename` étendu) et vérification d'espace disque avant allocation (`get_available_disk_space`).
- [x] Interface réactive avec en-tête et pied de page ancrés évitant tout dépassement d'écran sur les grands dossiers.

### ✅ v1.10 — Cœur découplé, API aria2 JSON-RPC & Mises à jour signées
- [x] Workspace et architecture modulaire découplée (`hdm-core`, API aria2, vérificateur de signature Ed25519).
- [x] Serveur JSON-RPC 2.0 compatible aria2 (`POST /jsonrpc`, `aria2.addUri`, `aria2.tellStatus`, `aria2.pause`, `aria2.remove`, `aria2.pauseAll`, `system.multicall`).
- [x] Mises à jour logicielles signées par clé publique Ed25519 (`a8e4f16b...`) avec validation d'intégrité avant téléchargement.
- [x] Intégration complète dans les paramètres (endpoint RPC, clé publique, testeur de mise à jour).

### ✅ v1.11 — WebUI distante, mode Daemon, Docker & Webhooks
- [x] WebUI distante intégrée responsive accessible sur le réseau local via navigateur mobile ou desktop (`GET /`, `GET /webui`).
- [x] Mode daemon headless optimisé pour NAS (Synology, QNAP, TrueNAS), serveurs Linux et micro-ordinateurs.
- [x] Image Docker multi-architectures (`amd64`, `arm64`) avec `docker-compose.yml` prêt à l'emploi.
- [x] Notifications webhook automatiques multi-plateformes (Discord Embed, Telegram, Ntfy.sh, Gotify, Custom) sur fin de téléchargement ou erreur.

### ✅ v1.12 — Extracteur d'archives sécurisé & scan antivirus local
- [x] Décompression automatique sécurisée (.zip, .rar RAR5, .7z, .tar.gz, .iso).
- [x] Protection stricte contre le Zip-Slip (traversée de répertoire) et les Zip-Bombs (plafond 150 Go et ratio).
- [x] Détection et reconstitution automatique des archives multi-parties (.part01.rar, .z01, .001).
- [x] Scan antivirus local en arrière-plan via Windows Defender (MpCmdRun.exe) et ClamAV.
- [x] Actions interactives sur chaque carte (Analyser avec Windows Defender, Extraire l'archive, Ouvrir dossier extrait).

### ✅ v1.13 — yt-dlp, HLS chiffré, preview pendant le téléchargement (T1 2028)
- [x] Détection et exécution du sidecar/binaire yt-dlp pour flux vidéo en ligne (YouTube, Vimeo, Twitter/X, TikTok, Twitch, Reddit) avec fusion automatique ffmpeg (`-c copy`).
- [x] Déchiffrement HLS AES-128-CBC conforme RFC 8216 Section 5.2 avec vecteurs d'initialisation explicites et implicites (séquence de segment).
- [x] Priorisation de l'atom Moov MP4 (`calculate_video_segments`) allouant les segments initiaux et finaux en priorité.
- [x] Serveur de streaming HTTP 206 local (`GET /preview/:id`) permettant la lecture en direct avec support des requêtes partielles Range.
- [x] Lecteur vidéo interactif intégré (`VideoPreviewModal`) avec inspection Faststart et redirection vers lecteur externe (VLC).
- [x] Gestionnaire automatique de téléchargement/mise à jour de `yt-dlp.exe` en 1 clic dans les Paramètres.

### ✅ v1.14 — Performance adaptative & règles de résolveurs signées (T2 2028)
- [x] Algorithme Work Stealing entre segments : division et réattribution dynamique des morceaux restants des flux lents vers les flux inactifs.
- [x] Régulateur adaptatif AIMD (Additive Increase Multiplicative Decrease) conforme RFC 5681 avec surveillance RTT et repli immédiat lors des erreurs HTTP 429/503.
- [x] Mode Endgame : détection automatique des derniers octets restants (≤4 Mo ou ≥98%) et lancement de requêtes miroirs concurrentes pour éliminer la traîne de fin.
- [x] Règles déclaratives d'hébergeurs signées Ed25519 (`a8e4f16b...`) rechargeables à chaud en mémoire sans republier l'application.
- [x] Panneau de contrôle et bouton de rechargement des règles dans les Paramètres.

### 🔄 v1.15 — Plugins, internationalisation, distribution, candidat v2.0 (T3 2028)
- [ ] Plugins WASM sandboxed avec Wasmtime.
- [x] Internationalisation multilingue (FR/EN) : dictionnaire complet FR/EN, commutateur instantané Topbar et Paramètres, stockage persistant.
- [ ] Packaging officiel Windows (winget, Scoop), macOS (Homebrew), Linux (Flatpak, AppImage).
- [x] API stable v2.0 : architecture RESTful versionnée `/api/v2/*`, envelopes typées `ApiV2Response<T>`, documentation et spécification OpenAPI 3.0 (`/api/v2/openapi.json`).
