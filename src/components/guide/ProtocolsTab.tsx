import React from 'react';
import {
  Server,
  Key,
  Database,
  Cloud,
  Link,
  CheckCircle2,
  Lock,
} from 'lucide-react';
import { useI18n } from '../../lib/i18n';

export const ProtocolsTab: React.FC = () => {
  const { language } = useI18n();
  const isFr = language === 'fr';

  return (
    <div className="space-y-6">
      {/* Header Card */}
      <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-4">
        <div className="flex items-center justify-between flex-wrap gap-2">
          <h2 className="text-base font-bold text-white flex items-center gap-2">
            <Server className="w-5 h-5 text-teal-400" />
            <span>
              {isFr
                ? 'Protocoles Serveurs & Stockage Distant : SFTP, FTP/FTPS, S3 & WebDAV'
                : 'Server Protocols & Remote Storage: SFTP, FTP/FTPS, S3 & WebDAV'}
            </span>
          </h2>
          <span className="px-2.5 py-1 rounded-full bg-teal-500/20 text-teal-300 border border-teal-500/30 font-mono text-xs">
            SFTP (SSH2) • FTPS PASV/REST • AWS SigV4 • WebDAV PROPFIND • hdm://
          </span>
        </div>

        <p className="text-xs text-slate-300 leading-relaxed">
          {isFr
            ? 'Hyper Download Manager s\'intègre dans les environnements professionnels et serveurs les plus exigeants grâce à ses connecteurs natifs en Rust pour SFTP avec clés SSH, FTP/FTPS sécurisé, clusters de stockage objet compatibles AWS S3, serveurs WebDAV et enregistrement du schéma d\'URL système hdm://.'
            : 'Hyper Download Manager interfaces with enterprise servers and remote storage through native Rust connectors for SFTP with SSH keys, secure FTPS, AWS S3 object storage clusters, WebDAV, and registered system hdm:// URLs.'}
        </p>

        {/* 4 Protocol Pills */}
        <div className="grid grid-cols-1 md:grid-cols-4 gap-3 pt-2">
          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-teal-500/30 space-y-1.5">
            <div className="flex items-center gap-2 text-teal-300 font-bold text-xs">
              <Key className="w-4 h-4 text-teal-400" />
              <span>SFTP (librussh)</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {isFr
                ? 'Connexions SSH2 chiffrées, clés Ed25519/RSA avec passphrase et multi-flux via requêtes SSH_FXP_READ.'
                : 'Encrypted SSH2, Ed25519/RSA keys with passphrase, and multi-streaming via SSH_FXP_READ offsets.'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-blue-500/30 space-y-1.5">
            <div className="flex items-center gap-2 text-blue-300 font-bold text-xs">
              <Lock className="w-4 h-4 text-blue-400" />
              <span>FTP / FTPS (TLS)</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {isFr
                ? 'Chiffrement TLS explicite (port 21), mode passif PASV/EPSV et commande REST pour reprise de segment.'
                : 'Explicit TLS (port 21), passive mode PASV/EPSV, and REST command for resumable segments.'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-amber-500/30 space-y-1.5">
            <div className="flex items-center gap-2 text-amber-300 font-bold text-xs">
              <Cloud className="w-4 h-4 text-amber-400" />
              <span>AWS S3 SigV4</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {isFr
                ? 'Signature HMAC-SHA256 AWS SigV4 native. Compatible S3, MinIO, Wasabi et Backblaze B2.'
                : 'Native HMAC-SHA256 AWS SigV4 signatures. Compatible with S3, MinIO, Wasabi, and Backblaze B2.'}
            </p>
          </div>

          <div className="p-3.5 rounded-xl bg-slate-900/90 border border-purple-500/30 space-y-1.5">
            <div className="flex items-center gap-2 text-purple-300 font-bold text-xs">
              <Database className="w-4 h-4 text-purple-400" />
              <span>WebDAV & PROPFIND</span>
            </div>
            <p className="text-[11px] text-slate-400 leading-relaxed">
              {isFr
                ? 'Parcours récursif XML PROPFIND, extraction des quotas et téléchargement haute vitesse Nextcloud.'
                : 'Recursive XML PROPFIND queries, quota extraction, and high-speed Nextcloud/ownCloud transfers.'}
            </p>
          </div>
        </div>
      </div>

      {/* Detail: SFTP & FTP/FTPS */}
      <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
        {/* SFTP Deep-Dive */}
        <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Key className="w-4 h-4 text-teal-400" />
            <span>{isFr ? 'Client SFTP Multi-Flux (librussh)' : 'Multi-Stream SFTP Client (librussh)'}</span>
          </h3>
          <p className="text-xs text-slate-300 leading-relaxed">
            {isFr
              ? 'Le protocole SFTP s\'appuie sur le protocole SSH v2 standard. Alors que la plupart des clients SFTP ne supportent qu\'une seule lecture séquentielle bridée par la fenêtre SSH, HDM émule un partitionnement multi-flux :'
              : 'SFTP runs over standard SSH2. While standard tools only read sequentially throttled by the SSH window, HDM implements multi-stream range partitioning:'}
          </p>

          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-xs font-mono">
            <div className="text-teal-400 font-bold text-[11px]">
              SSH_FXP_READ(Handle, Offset, Length = 64KB)
            </div>
            <p className="text-slate-400 font-sans text-[11px] leading-relaxed">
              {isFr
                ? 'Plusieurs canaux Tokio émettent des requêtes de blocs asynchrones concurrentes avec des offsets distincts. Les données reçues sont écrites directement par PositionalFileWriter aux positions calculées.'
                : 'Concurrent Tokio channels dispatch parallel block requests at distinct file offsets. Arriving packets are flushed directly via PositionalFileWriter with zero cursor contention.'}
            </p>
          </div>

          <div className="text-[11px] text-slate-400 space-y-1">
            <div className="flex items-center gap-1.5 text-slate-300 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5 text-teal-400" />
              <span>{isFr ? 'Authentification supportée :' : 'Supported Auth Methods:'}</span>
            </div>
            <div className="pl-5 text-slate-400">
              {isFr
                ? 'Clés privées RSA (2048/4096), Ed25519 OpenSSH, ECDSA et mot de passe standard.'
                : 'RSA (2048/4096), OpenSSH Ed25519, ECDSA keys with passphrase, and standard password.'}
            </div>
          </div>
        </div>

        {/* FTP/FTPS Deep-Dive */}
        <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-4">
          <h3 className="text-sm font-bold text-white flex items-center gap-2">
            <Lock className="w-4 h-4 text-blue-400" />
            <span>{isFr ? 'FTP & FTPS (TLS Explicite) avec REST' : 'FTP & FTPS (Explicit TLS) with REST'}</span>
          </h3>
          <p className="text-xs text-slate-300 leading-relaxed">
            {isFr
              ? 'Le vénérable protocole FTP reste incontournable pour les seedbox et serveurs d\'archives. HDM le modernise avec TLS moderne et reprise multi-connexions :'
              : 'The legacy FTP protocol remains ubiquitous on seedboxes and archive servers. HDM modernizes it with TLS and multi-connection range resumption:'}
          </p>

          <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2 text-xs font-mono">
            <div className="text-blue-400 font-bold text-[11px]">
              AUTH TLS → PBSZ 0 → PROT P → PASV → REST &lt;offset&gt; → RETR
            </div>
            <p className="text-slate-400 font-sans text-[11px] leading-relaxed">
              {isFr
                ? 'Chaque flux ouvre un canal de données passif TLS distinct. La commande REST ordonne au serveur de commencer la transmission à l\'octet exact du segment alloué.'
                : 'Each stream opens a distinct passive TLS data channel. The REST command instructs the server to stream starting precisely at the assigned segment offset.'}
            </p>
          </div>

          <div className="text-[11px] text-slate-400 space-y-1">
            <div className="flex items-center gap-1.5 text-slate-300 font-medium">
              <CheckCircle2 className="w-3.5 h-3.5 text-blue-400" />
              <span>{isFr ? 'Traversée de pare-feu NAT :' : 'NAT Firewall Traversal:'}</span>
            </div>
            <div className="pl-5 text-slate-400">
              {isFr
                ? 'Mode passif étendu EPSV (RFC 2428) pour compatibilité totale IPv4 et IPv6 sans ouverture de ports entrants.'
                : 'Extended passive mode EPSV (RFC 2428) for seamless IPv4/IPv6 compatibility without open inbound ports.'}
            </div>
          </div>
        </div>
      </div>

      {/* S3 & WebDAV & hdm:// URI */}
      <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-4">
        <h3 className="text-sm font-bold text-white flex items-center gap-2">
          <Cloud className="w-4 h-4 text-amber-400" />
          <span>
            {isFr
              ? 'Stockage Objet S3 (SigV4), WebDAV PROPFIND & Protocole Système hdm://'
              : 'S3 Object Storage (SigV4), WebDAV PROPFIND & System hdm:// Protocol'}
          </span>
        </h3>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
          <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
            <span className="text-amber-300 font-bold flex items-center gap-1.5">
              <Cloud className="w-4 h-4 text-amber-400" />
              <span>AWS S3 SigV4</span>
            </span>
            <p className="text-slate-400 leading-relaxed">
              {isFr
                ? 'Signature cryptographique à la volée des en-têtes HTTP avec Access Key et Secret Key. Prise en charge des URLs présignées avec expiration et des seaux (buckets) privés.'
                : 'On-the-fly cryptographic HMAC signing of HTTP headers using Access Key and Secret Key. Full support for presigned expiring URLs and private buckets.'}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
            <span className="text-purple-300 font-bold flex items-center gap-1.5">
              <Database className="w-4 h-4 text-purple-400" />
              <span>WebDAV PROPFIND</span>
            </span>
            <p className="text-slate-400 leading-relaxed">
              {isFr
                ? 'Émission de requêtes XML PROPFIND avec Depth: 1 pour naviguer dans l\'arborescence distante, inspecter les types MIME réels et télécharger avec reprise HTTP Range.'
                : 'Issues XML PROPFIND requests with Depth: 1 to inspect remote tree hierarchies, parse MIME types, and stream via standard HTTP Range headers.'}
            </p>
          </div>

          <div className="p-4 rounded-xl bg-slate-900/80 border border-cyan-500/30 space-y-2">
            <span className="text-cyan-300 font-bold flex items-center gap-1.5">
              <Link className="w-4 h-4 text-cyan-400" />
              <span>Schéma URI hdm://</span>
            </span>
            <p className="text-slate-400 leading-relaxed">
              {isFr
                ? 'Enregistré dans le système d\'exploitation (Windows Registry / Linux xdg-open). Permet aux sites web de lancer un téléchargement dans HDM en un clic : hdm://download?url=...&group=ISOs.'
                : 'Registered in the OS (Windows Registry / Linux xdg-open). Allows websites to trigger HDM downloads in one click: hdm://download?url=...&group=ISOs.'}
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
