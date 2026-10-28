# 🗺️ Feuille de Route (Roadmap) — Hyper Download Manager

Ce document présente la vision stratégique, les jalons de développement et les évolutions prévues pour **Hyper Download Manager (HDM)**.

---

## 📌 Synthèse des Versions et Jalons

| Version | Statut | Thématique Principale | Date Cible |
| :--- | :--- | :--- | :--- |
| **v1.0** | ✅ **Complété** | **Moteur Rust Haute Performance & Architecture Néo-Futuriste** | Octobre 2026 |
| **v1.1** | 🔄 **En cours** | **Planificateur Intelligent & Automatisation Post-Téléchargement** | T1 2027 |
| **v1.2** | 📅 **Planifié** | **Extensions Web Officielles & Streaming Avancé (HLS/DASH)** | T2 2027 |
| **v1.3** | 📅 **Planifié** | **Moteur Hybride BitTorrent & P2P Décentralisé** | T3 2027 |
| **v1.4** | 📅 **Planifié** | **Téléchargement Multi-Miroirs & Connecteurs Cloud** | T4 2027 |
| **v1.5** | 🚀 **Vision Future** | **WebUI Distante & Synchronisation Haute Disponibilité** | 2028 |

---

## 🚀 Détail des Jalons

### ✅ Version 1.0 — Les Fondations (Version Actuelle)
> *Objectif : Créer un moteur de téléchargement robuste, ultra-rapide, économe en mémoire et résilient aux coupures.*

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

### 🔄 Version 1.1 — Planification & Automatisation
> *Objectif : Offrir à l'utilisateur un contrôle total sur quand et comment ses fichiers sont téléchargés.*

- [ ] **Planificateur horaire (Scheduler)** :
  - Définir des plages horaires dédiées au téléchargement (ex: heures creuses 02h00 - 06h00).
  - Mise en pause automatique dès la fin du créneau horaire.
- [ ] **Règles de limitation de vitesse dynamiques** :
  - Limite de bande passante automatique selon l'heure ou l'activité réseau de l'ordinateur.
- [ ] **Catégorisation automatique et dossiers dynamiques** :
  - Détection automatique par extension (`Archives/`, `Images/`, `Vidéos/`, `Programmes/`, `Documents/`).
  - Règles configurables par l'utilisateur.
- [ ] **Actions post-téléchargement** :
  - Mettre l'ordinateur en veille ou l'éteindre à la fin de tous les téléchargements.
  - Déclenchement automatique d'un scan antivirus local.
  - Notification système native à la fin du téléchargement.

---

### 📅 Version 1.2 — Écosystème Web & Flux Multimédia
> *Objectif : Rendre la capture de liens transparente depuis tous les navigateurs et prendre en charge les flux multimédia modernes.*

- [ ] **Extensions officielles pour navigateurs** :
  - Publication sur le Chrome Web Store, Firefox Add-ons et Microsoft Edge Add-ons.
  - Intégration en 1 clic dans le menu contextuel du clic droit.
  - Remplacement automatique du gestionnaire de téléchargement par défaut du navigateur.
- [ ] **Téléchargement de flux vidéo en streaming** :
  - Prise en charge des manifestes **HLS** (`.m3u8`) et **DASH** (`.mpd`).
  - Téléchargement parallèle des segments vidéo/audio et multiplexage automatique via `ffmpeg` embarqué.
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
- [ ] **Décompression et extraction automatique** :
  - Extraction automatique des archives `.zip`, `.tar.gz`, `.rar` ou `.7z` dès la fin du téléchargement avec vérification du mot de passe.

---

### 🚀 Version 1.5 — WebUI Distante & Synchronisation
> *Objectif : Permettre de piloter Hyper Download Manager depuis n'importe quel appareil.*

- [ ] **WebUI distante sécurisée** :
  - Interface web responsive hébergée sur le serveur local, protégée par mot de passe et TLS.
  - Possibilité d'ajouter et de surveiller des téléchargements depuis un smartphone sur le réseau local ou via un tunnel sécurisé.
- [ ] **Synchronisation multi-machines** :
  - Synchronisation de l'état des téléchargements et des paramètres entre plusieurs ordinateurs (bureau, PC portable, serveur NAS) via un canal chiffré de bout en bout.

---

## 🛡️ Engagements Techniques Invariables

Quel que soit le jalon atteint, Hyper Download Manager s'engage à respecter les principes suivants :
1. **Zéro Télémétrie** : Aucun suivi, aucun log envoyé à des tiers, respect absolu de la vie privée.
2. **Faible Consommation de Ressources** : Empreinte mémoire minimale, buffers bornés, pas d'effets visuels superflus ralentissant la machine.
3. **Vérité des Mesures** : Jamais d'animations artificielles de fausse progression ; chaque barre, chiffre et statut reflète l'état réel du disque et du réseau.
