import React, { useState } from 'react';
import {
  Cpu,
  Layers,
  HardDrive,
  Database,
  ShieldCheck,
  Radio,
  CheckCircle2,
  AlertTriangle,
  AlertCircle,
  Activity,
  Zap,
  Globe,
  Copy,
  Check,
  MousePointerClick,
  Folder,
  RefreshCw,
  ExternalLink,
  CloudDownload,
  Sparkles,
  Key,
  Share2,
} from 'lucide-react';
import { formatBytes } from '../../lib/formatters';
import { apiAnalyzeUrl } from '../../lib/tauri';

export const ExplanationPage: React.FC = () => {
  const [activeTab, setActiveTab] = useState<
    'pipeline' | 'segmentation' | 'disk' | 'resumption' | 'sha256' | 'security' | 'browser_guide' | 'cloud_guide' | 'p2p_guide' | 'metalink_debrid'
  >('pipeline');

  const [selectedBrowser, setSelectedBrowser] = useState<'chrome' | 'edge' | 'firefox'>('chrome');
  const [pathCopied, setPathCopied] = useState(false);

  // Interactive Google Drive Converter state
  const [driveInputUrl, setDriveInputUrl] = useState('');
  const [driveConvertedResult, setDriveConvertedResult] = useState<{ id: string; directUrl: string } | null>(null);
  const [driveCopied, setDriveCopied] = useState(false);
  const [driveTesting, setDriveTesting] = useState(false);
  const [driveTestStatus, setDriveTestStatus] = useState<string | null>(null);

  const handleConvertDrive = (input: string) => {
    setDriveInputUrl(input);
    setDriveTestStatus(null);
    try {
      const u = new URL(input.trim());
      let id: string | null = null;
      if (
        u.hostname.includes('drive.google.com') ||
        u.hostname.includes('docs.google.com') ||
        u.hostname.includes('drive.usercontent.google.com')
      ) {
        const match = u.pathname.match(/\/file\/d\/([a-zA-Z0-9_-]+)/);
        if (match && match[1]) id = match[1];
        if (!id) {
          id = u.searchParams.get('id');
        }
      }
      if (id) {
        const directUrl = `https://drive.usercontent.google.com/download?id=${id}&export=download&confirm=t`;
        setDriveConvertedResult({ id, directUrl });
      } else {
        setDriveConvertedResult(null);
      }
    } catch {
      setDriveConvertedResult(null);
    }
  };

  const testDriveConversion = async () => {
    if (!driveConvertedResult) return;
    setDriveTesting(true);
    setDriveTestStatus('Analyse en cours via le moteur Rust...');
    try {
      const meta = await apiAnalyzeUrl(driveConvertedResult.directUrl);
      if (meta.is_html_landing_page) {
        setDriveTestStatus(`⚠️ Fichier protégé par Google Drive : nécessite confirmation antivirus. Utilisez la méthode 1 (clic sur 'Télécharger quand même').`);
      } else {
        setDriveTestStatus(`✅ Résolution réussie ! Fichier : "${meta.file_name}" (${formatBytes(meta.total_size)}) - Multi-flux : ${meta.accepts_ranges ? 'Oui (HTTP 206)' : 'Non'}`);
      }
    } catch (err: any) {
      setDriveTestStatus(`Échec : ${err.message || String(err)}`);
    } finally {
      setDriveTesting(false);
    }
  };

  // Interactive Segment Simulator state
  const [simFileSizeMb, setSimFileSizeMb] = useState<number>(1024); // 1 GB
  const [simStreams, setSimStreams] = useState<number>(8);

  // Compute simulated segments
  const simTotalBytes = simFileSizeMb * 1024 * 1024;
  const activeStreams = Math.min(simStreams, Math.max(1, simTotalBytes));
  const baseSize = Math.floor(simTotalBytes / activeStreams);
  const remainder = simTotalBytes % activeStreams;

  const simulatedSegments = Array.from({ length: activeStreams }).map((_, i) => {
    const extra = i < remainder ? 1 : 0;
    const segLen = baseSize + extra;
    let start = 0;
    for (let j = 0; j < i; j++) {
      start += baseSize + (j < remainder ? 1 : 0);
    }
    const end = start + segLen - 1;
    return { index: i, start, end, len: segLen };
  });

  const extensionPath = "browser-extension";

  const [portTesting, setPortTesting] = useState(false);
  const [portTestResult, setPortTestResult] = useState<{ ok: boolean; message: string; ms?: number } | null>(null);

  const testPort9654 = async () => {
    setPortTesting(true);
    const start = performance.now();
    try {
      const res = await fetch('http://127.0.0.1:9654/status');
      const ms = Math.round(performance.now() - start);
      if (res.ok) {
        setPortTestResult({ ok: true, message: `Port 9654 ouvert et répond en ${ms} ms (HTTP 200 OK)`, ms });
      } else {
        setPortTestResult({ ok: false, message: `Le serveur a renvoyé un code HTTP ${res.status}` });
      }
    } catch {
      setPortTestResult({ ok: false, message: 'Port 9654 non joignable (Lancez l\'application Hyper DM)' });
    } finally {
      setPortTesting(false);
    }
  };

  const handleCopyPath = () => {
    navigator.clipboard.writeText(extensionPath);
    setPathCopied(true);
    setTimeout(() => setPathCopied(false), 2000);
  };

  return (
    <div className="flex-1 overflow-y-auto px-8 py-6 select-none">
      {/* Header Banner */}
      <div className="mb-6 p-6 rounded-2xl glass-card border border-slate-700/80 shadow-glow-accent/10 relative overflow-hidden">
        <div className="absolute right-0 top-0 bottom-0 w-96 bg-gradient-to-l from-purple-500/10 via-cyan-500/5 to-transparent pointer-events-none" />
        <div className="flex items-center gap-4">
          <div className="w-12 h-12 rounded-xl gradient-accent flex items-center justify-center shadow-glow-accent flex-shrink-0">
            <Cpu className="w-6 h-6 text-white" />
          </div>
          <div>
            <h1 className="text-xl font-bold text-white flex items-center gap-2">
              <span>Architecture & Fonctionnement du Moteur</span>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                Rust + Tauri v2
              </span>
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              Explorez le fonctionnement interne d'Hyper DM : pipeline de téléchargement, écriture positionnelle directe, reprise SQLite et installation navigateur.
            </p>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="flex items-center gap-2 border-b border-slate-800/80 pb-3 mb-6 overflow-x-auto">
        {[
          { id: 'pipeline', label: '1. Pipeline de Téléchargement', icon: <Activity className="w-4 h-4" /> },
          { id: 'segmentation', label: '2. Segmentation & Simulateur', icon: <Layers className="w-4 h-4" /> },
          { id: 'disk', label: '3. Écriture Directe sur Disque', icon: <HardDrive className="w-4 h-4" /> },
          { id: 'resumption', label: '4. Reprise Fiable & SQLite WAL', icon: <Database className="w-4 h-4" /> },
          { id: 'sha256', label: '5. Intégrité Cryptographique', icon: <ShieldCheck className="w-4 h-4" /> },
          { id: 'security', label: '6. Capture Locale & Sécurité', icon: <Radio className="w-4 h-4" /> },
          { id: 'browser_guide', label: '7. Installer sur votre Navigateur', icon: <Globe className="w-4 h-4 text-cyan-400" /> },
          { id: 'cloud_guide', label: '8. Google Drive & Hébergeurs (Anti-50 Ko)', icon: <CloudDownload className="w-4 h-4 text-purple-400" /> },
          { id: 'p2p_guide', label: '9. Moteur Hybride BitTorrent & P2P', icon: <Share2 className="w-4 h-4 text-emerald-400" /> },
          { id: 'metalink_debrid', label: '10. Multi-Miroirs (Metalink) & Débrideurs Cloud', icon: <Zap className="w-4 h-4 text-amber-400" /> },
        ].map((tab) => (
          <button
            key={tab.id}
            onClick={() => setActiveTab(tab.id as any)}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold whitespace-nowrap transition-all ${
              activeTab === tab.id
                ? 'bg-slate-800 text-cyan-300 border border-cyan-500/40 shadow-glow-cyan/20'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
            }`}
          >
            {tab.icon}
            <span>{tab.label}</span>
          </button>
        ))}
      </div>

      {/* TAB 1: PIPELINE */}
      {activeTab === 'pipeline' && (
        <div className="space-y-6">
          <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Activity className="w-5 h-5 text-cyan-400" />
              <span>Cycle de Vie Complet d'un Téléchargement</span>
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Dès qu'une URL est soumise, le moteur Rust applique une chaîne de traitement ordonnée conçue pour éliminer tout risque d'incohérence ou de corruption.
            </p>

            {/* Stepper Diagram */}
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3 pt-2">
              {[
                {
                  step: '01',
                  title: 'Analyse HTTP',
                  desc: 'Requête HEAD avec repli probe GET Range: bytes=0-0 pour valider le statut 206 et la taille réelle.',
                  color: 'border-cyan-500/30 bg-cyan-950/20 text-cyan-300',
                },
                {
                  step: '02',
                  title: 'Partitionnement',
                  desc: 'Calcul de 1 à 64 segments contigus et pré-allocation logique set_len sur disque.',
                  color: 'border-purple-500/30 bg-purple-950/20 text-purple-300',
                },
                {
                  step: '03',
                  title: 'Flux Asynchrones',
                  desc: 'Requêtes Range concurrentes sous Tokio avec buffers bornés de 64 Ko à 256 Ko par tâche.',
                  color: 'border-blue-500/30 bg-blue-950/20 text-blue-300',
                },
                {
                  step: '04',
                  title: 'Checkpoints SQLite',
                  desc: 'Enregistrement périodique durable en WAL. En cas de crash, reprise exacte au dernier checkpoint.',
                  color: 'border-amber-500/30 bg-amber-950/20 text-amber-300',
                },
                {
                  step: '05',
                  title: 'Vérification SHA-256',
                  desc: 'Calcul cryptographique en flux continu sans jamais charger le fichier de 12 Go+ en RAM.',
                  color: 'border-emerald-500/30 bg-emerald-950/20 text-emerald-300',
                },
              ].map((item, idx) => (
                <div key={idx} className={`p-4 rounded-xl border ${item.color} space-y-2 relative flex flex-col justify-between`}>
                  <div>
                    <div className="font-mono text-xs font-bold opacity-75">ÉTAPE {item.step}</div>
                    <div className="font-semibold text-sm text-white mt-1">{item.title}</div>
                    <p className="text-[11px] text-slate-300 mt-1 leading-snug">{item.desc}</p>
                  </div>
                </div>
              ))}
            </div>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
            <div className="glass-card rounded-2xl p-5 border border-slate-800 space-y-3">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Pourquoi un repli sur GET Range: bytes=0-0 ?</span>
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                De nombreux serveurs (CDN, proxies d'équilibrage de charge, serveurs de stockage d'objets S3/GCS) bloquent ou répondent mal aux requêtes <code className="text-cyan-300 font-mono">HEAD</code> (erreurs 405 Method Not Allowed ou absence de <code className="text-cyan-300 font-mono">Content-Length</code>).
              </p>
              <p className="text-xs text-slate-300 leading-relaxed">
                Hyper DM effectue automatiquement une sonde légère de 1 octet (<code className="text-cyan-300 font-mono">Range: bytes=0-0</code>). Si le serveur renvoie <code className="text-emerald-300 font-mono">206 Partial Content</code>, nous obtenons avec certitude la taille totale via l'en-tête <code className="text-cyan-300 font-mono">Content-Range</code> et la confirmation absolue que la reprise multi-flux est supportée.
              </p>
            </div>

            <div className="glass-card rounded-2xl p-5 border border-slate-800 space-y-3">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Zap className="w-4 h-4 text-purple-400" />
                <span>Cadencement d'événements à 2Hz</span>
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                Sur des connexions gigabit, un téléchargement peut recevoir des milliers de paquets par seconde. Émettre un événement IPC Tauri pour chaque paquet saturerait le runtime WebView et ferait chuter les performances.
              </p>
              <p className="text-xs text-slate-300 leading-relaxed">
                Le moteur Rust accumule les octets de manière atomique et diffuse un paquet d'état regroupé toutes les 500 ms (2Hz). L'interface React 19 reste ainsi à 60 FPS constants sans aucune surcharge de rendu.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: SEGMENTATION & SIMULATOR */}
      {activeTab === 'segmentation' && (
        <div className="space-y-6">
          <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Layers className="w-5 h-5 text-purple-400" />
              <span>Simulateur Interactif de Segmentation Multi-Flux</span>
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Testez en direct comment le moteur découpe n'importe quelle taille de fichier en segments contigus sans chevauchement ni trou d'octet.
            </p>

            {/* Simulator Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-900/80 border border-slate-800">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Taille du fichier : <span className="font-mono text-cyan-300">{formatBytes(simTotalBytes)}</span> ({simFileSizeMb} Mo)
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min="1"
                    max="12288"
                    step="50"
                    value={simFileSizeMb}
                    onChange={(e) => setSimFileSizeMb(parseInt(e.target.value, 10))}
                    className="flex-1 accent-cyan-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
                  />
                  <div className="flex gap-1">
                    {[100, 1024, 4096, 12288].map((mb) => (
                      <button
                        key={mb}
                        onClick={() => setSimFileSizeMb(mb)}
                        className="px-2 py-0.5 rounded text-[10px] font-mono bg-slate-800 hover:bg-slate-700 text-slate-300 transition-colors"
                      >
                        {mb >= 1024 ? `${mb / 1024} Go` : `${mb} Mo`}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  Nombre de flux parallèles : <span className="font-mono text-purple-300">{simStreams} flux</span>
                </label>
                <div className="flex items-center gap-3">
                  <input
                    type="range"
                    min="1"
                    max="64"
                    value={simStreams}
                    onChange={(e) => setSimStreams(parseInt(e.target.value, 10))}
                    className="flex-1 accent-purple-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
                  />
                  <div className="flex gap-1">
                    {[1, 4, 8, 16, 32, 64].map((s) => (
                      <button
                        key={s}
                        onClick={() => setSimStreams(s)}
                        className={`px-2 py-0.5 rounded text-[10px] font-mono transition-colors ${
                          simStreams === s
                            ? 'bg-purple-600 text-white font-bold'
                            : 'bg-slate-800 hover:bg-slate-700 text-slate-300'
                        }`}
                      >
                        {s}
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            </div>

            {/* Mathematical Formula Preview */}
            <div className="p-3 rounded-xl bg-slate-950 font-mono text-xs border border-slate-800/80 text-slate-300 space-y-1">
              <div className="text-cyan-400 font-semibold">// Formule de répartition mathématique équilibrée</div>
              <div>base_size = total_size / streams = {formatBytes(baseSize)} ({baseSize} octets)</div>
              <div>remainder = total_size % streams = {remainder} octets distribués sur les {remainder} premiers segments</div>
            </div>

            {/* Segments Visual Grid */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400 font-medium">
                <span>Segments générés ({simulatedSegments.length}) :</span>
                <span className="text-[10px] text-emerald-400 font-mono">Couverture : 100% (aucun chevauchement)</span>
              </div>
              <div className="grid grid-cols-2 sm:grid-cols-4 md:grid-cols-8 gap-1.5 max-h-48 overflow-y-auto pr-1">
                {simulatedSegments.map((seg) => (
                  <div
                    key={seg.index}
                    className="p-2 rounded-lg bg-slate-900/90 border border-slate-800 text-[10px] font-mono text-slate-300"
                  >
                    <div className="flex justify-between font-bold text-purple-400 mb-0.5">
                      <span>#{(seg.index + 1).toString().padStart(2, '0')}</span>
                      <span className="text-cyan-300">{formatBytes(seg.len, 1)}</span>
                    </div>
                    <div className="text-[9px] text-slate-500 truncate" title={`${seg.start} - ${seg.end}`}>
                      {seg.start} - {seg.end}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 text-xs text-slate-300 space-y-2">
            <h3 className="font-semibold text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <span>Vérité Technique : Pourquoi 64 flux ne sont pas systématiquement plus rapides ?</span>
            </h3>
            <p className="leading-relaxed">
              Sur beaucoup de connexions, passer de 8 à 64 flux n'accélère pas le téléchargement et peut même le ralentir.
              Chaque flux supplémentaire implique :
            </p>
            <ul className="list-disc list-inside space-y-1 text-slate-400 pl-2">
              <li>Une poignée de main TCP et une négociation TLS/SSL additionnelles.</li>
              <li>Une congestion au niveau de la table de routage et des sockets de l'OS.</li>
              <li>Des limites de débit côté serveur (rate-limiting par adresse IP).</li>
            </ul>
            <p className="text-cyan-400 font-medium pt-1">
              💡 Recommandation : 8 flux offrent le débit optimal dans 95% des situations.
            </p>
          </div>
        </div>
      )}

      {/* TAB 3: DIRECT DISK WRITER */}
      {activeTab === 'disk' && (
        <div className="space-y-6">
          <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <HardDrive className="w-5 h-5 text-cyan-400" />
              <span>Écriture Directe sur Disque sans Curseur Partagé</span>
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Pour télécharger de très gros fichiers (12 Go, 50 Go ou plus), le moteur Rust utilise le composant <code className="text-cyan-300 font-mono">PositionalFileWriter</code>.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2">
                <div className="flex items-center gap-2 text-rose-400 text-xs font-semibold">
                  <span>❌ Approche naïve (Verrou global de curseur)</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  Utilise un <code className="font-mono text-slate-300">Mutex&lt;File&gt;</code> partagé avec <code className="font-mono text-slate-300">seek()</code> puis <code className="font-mono text-slate-300">write()</code>. Chaque tâche doit attendre que l'autre libère le fichier, provoquant une contention sévère sur les threads Tokio et des risques d'écritures entrelacées si le curseur bouge.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-cyan-950/20 border border-cyan-500/30 space-y-2">
                <div className="flex items-center gap-2 text-cyan-300 text-xs font-semibold">
                  <span>✅ Approche Hyper DM (Écriture Positionnelle OS)</span>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Utilise les primitives système natives indépendantes du curseur :
                  <br />• <strong>Windows</strong> : <code className="font-mono text-cyan-300">FileExt::seek_write(&file, buf, offset)</code>
                  <br />• <strong>Unix / macOS</strong> : <code className="font-mono text-cyan-300">FileExt::write_all_at(&file, buf, offset)</code>
                  <br />Les 64 flux écrivent en simultané sur le même descripteur de fichier sans aucun verrou d'attente !
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-950 font-mono text-xs border border-slate-800 space-y-2">
              <div className="text-slate-400">// Extrait du code Rust : src-tauri/src/engine/writer.rs</div>
              <pre className="text-cyan-200/90 text-[11px] overflow-x-auto leading-relaxed">
{`pub fn write_at(&self, offset: u64, buf: &[u8]) -> io::Result<usize> {
    #[cfg(windows)]
    {
        let mut total_written = 0;
        while total_written < buf.len() {
            let current_offset = offset + total_written as u64;
            let slice = &buf[total_written..];
            let written = self.file.seek_write(slice, current_offset)?;
            total_written += written;
        }
        Ok(total_written)
    }

    #[cfg(unix)]
    {
        self.file.write_all_at(buf, offset)?;
        Ok(buf.len())
    }
}`}
              </pre>
            </div>
          </div>
        </div>
      )}

      {/* TAB 4: RESUMPTION & SQLITE */}
      {activeTab === 'resumption' && (
        <div className="space-y-6">
          <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Database className="w-5 h-5 text-amber-400" />
              <span>Reprise Fiable après Interruption & Persistance Transactionnelle</span>
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              La reprise n'est pas une simple supposition : elle repose sur des transactions ACID SQLite garanties sur le disque.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
                <div className="font-bold text-sm text-white">1. Mode WAL SQLite</div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  La base est configurée avec <code className="text-cyan-300 font-mono">PRAGMA journal_mode = WAL</code> et <code className="text-cyan-300 font-mono">synchronous = NORMAL</code>, offrant une écriture transactionnelle ultra-rapide sans ralentir les disques SSD/NVMe.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
                <div className="font-bold text-sm text-white">2. Checkpoints Durables</div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Le moteur persiste l'avancement de chaque segment par checkpoint durable. En cas de coupure de courant ou de crash, le téléchargement redémarre exactement à partir des octets validés sur disque.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
                <div className="font-bold text-sm text-white">3. Validation ETag & Last-Modified</div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Avant de reprendre, le moteur vérifie que le fichier distant est identique. Si le serveur a mis à jour le fichier pendant la pause, le moteur avertit l'utilisateur pour éviter tout mélange d'anciennes et de nouvelles données.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 5: SHA-256 INTEGRITY */}
      {activeTab === 'sha256' && (
        <div className="space-y-6">
          <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-5 h-5 text-emerald-400" />
              <span>Vérification d'Intégrité Cryptographique en Streaming</span>
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Un fichier de 12 Go ou 40 Go ne peut pas être lu en mémoire d'un seul bloc sans saturer instantanément la RAM du système.
            </p>

            <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-3">
              <div className="font-bold text-sm text-white flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>Streaming par blocs bornés de 256 Ko</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                Le module <code className="text-cyan-300 font-mono">hasher.rs</code> ouvre le fichier en streaming via un <code className="text-cyan-300 font-mono">BufReader</code> de 256 Ko et met à jour le hacheur <code className="text-cyan-300 font-mono">sha2::Sha256</code> de manière itérative :
              </p>
              <div className="p-3 rounded-xl bg-slate-950 font-mono text-[11px] text-cyan-200 border border-slate-800">
{`let mut reader = std::io::BufReader::with_capacity(256 * 1024, file);
let mut hasher = Sha256::new();
let mut buffer = [0u8; 256 * 1024];

loop {
    let bytes_read = reader.read(&mut buffer)?;
    if bytes_read == 0 { break; }
    hasher.update(&buffer[..bytes_read]);
}`}
              </div>
              <p className="text-[11px] text-slate-400">
                Résultat : une empreinte SHA-256 calculée avec une précision absolue, une vitesse maximale limitée uniquement par le débit de lecture de votre disque, et une consommation mémoire ne dépassant pas <strong>quelques mégaoctets</strong>.
              </p>
            </div>
          </div>
        </div>
      )}

      {/* TAB 6: SECURITY & CAPTURE */}
      {activeTab === 'security' && (
        <div className="space-y-6">
          <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Radio className="w-5 h-5 text-cyan-400" />
              <span>Serveur Local de Capture & Confidentialité Absolue</span>
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Pour communiquer avec les extensions Chrome ou Firefox sans ouvrir de brèche de sécurité, l'architecture respecte des règles inviolables.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
                <div className="font-bold text-sm text-cyan-300">🔒 Loopback Strict (127.0.0.1)</div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Le serveur HTTP local n'écoute <strong>jamais</strong> sur toutes les interfaces réseau (<code className="font-mono text-slate-400">0.0.0.0</code>). Seules les applications locales s'exécutant sur votre propre machine peuvent échanger avec lui.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
                <div className="font-bold text-sm text-purple-300">🔑 Jeton Bearer Unique</div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Chaque requête POST <code className="font-mono text-slate-400">/download</code> doit fournir l'en-tête <code className="font-mono text-slate-400">Authorization: Bearer &lt;token&gt;</code>. Tout script web distant ou page malveillante essayant d'envoyer un lien se voit immédiatement refuser avec un code HTTP 401.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
                <div className="font-bold text-sm text-amber-300">📋 Presse-papiers Opt-in</div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  La surveillance du presse-papiers est <strong>désactivée par défaut</strong>. Lorsqu'elle est activée, elle ne conserve aucun historique et n'analyse que les chaînes débutant rigoureusement par <code className="font-mono text-slate-400">http://</code> ou <code className="font-mono text-slate-400">https://</code>.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
                <div className="font-bold text-sm text-emerald-300">🛡️ Zéro Télémétrie</div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Aucun appel vers des serveurs d'analyse ou de télémétrie. Vos URL téléchargées, métadonnées, clés et empreintes restent 100% sur votre ordinateur, stockées uniquement dans votre base SQLite locale.
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 7: BROWSER EXTENSION INSTALLATION GUIDE */}
      {activeTab === 'browser_guide' && (
        <div className="space-y-6">
          {/* Top Banner with Folder Path */}
          <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-4">
            <div className="flex items-start justify-between gap-4">
              <div>
                <h2 className="text-base font-bold text-white flex items-center gap-2">
                  <Globe className="w-5 h-5 text-cyan-400" />
                  <span>Guide d'Installation de l'Extension sur votre Navigateur</span>
                </h2>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  L'extension permet à votre navigateur d'intercepter les liens de téléchargement par un simple <strong>clic droit</strong> et de les envoyer directement à Hyper DM.
                </p>
              </div>

              <div className="flex items-center gap-2 p-2 rounded-xl bg-cyan-950/40 border border-cyan-500/30 text-cyan-300 text-xs">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="font-semibold">Dossier prêt à l'emploi</span>
              </div>
            </div>

            {/* Folder location box */}
            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Folder className="w-4 h-4 text-amber-400 flex-shrink-0" />
                <span className="text-xs text-slate-400">Dossier de l'extension :</span>
                <code className="text-xs font-mono text-cyan-300 truncate bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
                  browser-extension/
                </code>
              </div>
              <button
                onClick={handleCopyPath}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors flex-shrink-0"
              >
                {pathCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-cyan-400" />}
                <span>{pathCopied ? 'Nom copié !' : 'Copier le dossier'}</span>
              </button>
            </div>

            {/* Live Port 9654 Check Box */}
            <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Radio className="w-4 h-4 text-cyan-400" />
                  <span className="text-xs font-bold text-white uppercase tracking-wider">
                    Vérification en direct du Port 9654
                  </span>
                </div>
                <button
                  onClick={testPort9654}
                  disabled={portTesting}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold shadow-glow-cyan/20 transition-all"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${portTesting ? 'animate-spin' : ''}`} />
                  <span>{portTesting ? 'Test...' : 'Tester le port 9654'}</span>
                </button>
              </div>

              <p className="text-[11px] text-slate-400">
                L'extension de navigateur nécessite que le port <strong>9654</strong> soit ouvert sur votre ordinateur.
                Ce port <strong>s'ouvre automatiquement dès que l'application Hyper Download Manager est en cours d'exécution</strong>.
              </p>

              {portTestResult && (
                <div
                  className={`p-2.5 rounded-lg text-xs flex items-center justify-between gap-2 ${
                    portTestResult.ok
                      ? 'bg-emerald-950/40 border border-emerald-500/40 text-emerald-300'
                      : 'bg-rose-950/40 border border-rose-500/40 text-rose-300'
                  }`}
                >
                  <div className="flex items-center gap-2">
                    {portTestResult.ok ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                    ) : (
                      <AlertTriangle className="w-4 h-4 text-rose-400 flex-shrink-0" />
                    )}
                    <span className="font-medium">{portTestResult.message}</span>
                  </div>
                  {portTestResult.ok && (
                    <a
                      href="http://127.0.0.1:9654/status"
                      target="_blank"
                      rel="noopener noreferrer"
                      className="text-[11px] text-emerald-400 hover:underline flex items-center gap-1 font-mono"
                    >
                      <span>Tester dans le navigateur</span>
                      <ExternalLink className="w-3 h-3" />
                    </a>
                  )}
                </div>
              )}
            </div>
          </div>

          {/* Browser Selection Switcher */}
          <div className="flex items-center gap-2">
            {[
              { id: 'chrome', label: 'Google Chrome / Brave / Opera', badge: 'Chromium' },
              { id: 'edge', label: 'Microsoft Edge', badge: 'Chromium' },
              { id: 'firefox', label: 'Mozilla Firefox', badge: 'Gecko' },
            ].map((b) => (
              <button
                key={b.id}
                onClick={() => setSelectedBrowser(b.id as any)}
                className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold transition-all ${
                  selectedBrowser === b.id
                    ? 'bg-gradient-to-r from-purple-600 to-cyan-500 text-white shadow-glow-cyan/20'
                    : 'bg-slate-900/60 border border-slate-800 text-slate-400 hover:text-slate-200'
                }`}
              >
                <span>{b.label}</span>
                <span className="text-[10px] opacity-75 font-mono">({b.badge})</span>
              </button>
            ))}
          </div>

          {/* CHROME / BRAVE / OPERA GUIDE */}
          {selectedBrowser === 'chrome' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="glass-card rounded-2xl p-5 border border-slate-800 space-y-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 flex items-center justify-center text-xs font-mono">1</span>
                  <span>Ouvrir la page des extensions</span>
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Dans la barre d'adresse de Chrome, Brave ou Opera, collez l'URL suivante et appuyez sur Entrée :
                </p>
                <div className="p-2.5 rounded-lg bg-slate-950 font-mono text-xs text-cyan-300 border border-slate-800 select-all">
                  chrome://extensions/
                </div>
                <p className="text-[11px] text-slate-400">
                  (Sur Brave, vous pouvez aussi taper <code className="text-slate-300 font-mono">brave://extensions/</code>).
                </p>
              </div>

              <div className="glass-card rounded-2xl p-5 border border-slate-800 space-y-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 flex items-center justify-center text-xs font-mono">2</span>
                  <span>Activer le Mode Développeur</span>
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  En haut à droite de la page des extensions, activez le bouton à bascule intitulé <strong>« Mode développeur »</strong> (Developer Mode).
                </p>
                <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 text-xs text-slate-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                  <span>Trois nouveaux boutons apparaissent en haut à gauche de la page.</span>
                </div>
              </div>

              <div className="glass-card rounded-2xl p-5 border border-slate-800 space-y-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 flex items-center justify-center text-xs font-mono">3</span>
                  <span>Charger l'extension non empaquetée</span>
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Cliquez sur le bouton <strong>« Charger l'extension non empaquetée »</strong> (Load unpacked) situé en haut à gauche.
                </p>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Dans la boîte de dialogue de fichiers, sélectionnez le dossier <code className="text-cyan-300 font-mono">browser-extension</code> situé à la racine du projet et cliquez sur <strong>Sélectionner un dossier</strong>.
                </p>
              </div>

              <div className="glass-card rounded-2xl p-5 border border-slate-800 space-y-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 flex items-center justify-center text-xs font-mono">4</span>
                  <span>Vérification & Utilisation</span>
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  L'icône <strong>⚡ Hyper DM Connector</strong> apparaît dans votre navigateur. Cliquez dessus pour vérifier le voyant vert « Connecté » (port 9654).
                </p>
                <div className="p-3 rounded-xl bg-purple-950/30 border border-purple-500/30 text-purple-200 text-xs flex items-center gap-2">
                  <MousePointerClick className="w-4 h-4 flex-shrink-0 text-cyan-400" />
                  <span><strong>Clic droit</strong> sur n'importe quel lien ➔ <em>« Télécharger avec Hyper DM »</em>.</span>
                </div>
              </div>
            </div>
          )}

          {/* EDGE GUIDE */}
          {selectedBrowser === 'edge' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="glass-card rounded-2xl p-5 border border-slate-800 space-y-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 flex items-center justify-center text-xs font-mono">1</span>
                  <span>Ouvrir les extensions Edge</span>
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Dans Microsoft Edge, entrez l'adresse suivante :
                </p>
                <div className="p-2.5 rounded-lg bg-slate-950 font-mono text-xs text-cyan-300 border border-slate-800 select-all">
                  edge://extensions/
                </div>
              </div>

              <div className="glass-card rounded-2xl p-5 border border-slate-800 space-y-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 flex items-center justify-center text-xs font-mono">2</span>
                  <span>Activer le Mode Développeur</span>
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Dans le panneau latéral gauche d'Edge, cochez l'interrupteur <strong>« Mode développeur »</strong>.
                </p>
              </div>

              <div className="glass-card rounded-2xl p-5 border border-slate-800 space-y-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 flex items-center justify-center text-xs font-mono">3</span>
                  <span>Charger les fichiers décompressés</span>
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Cliquez sur le bouton <strong>« Charger les fichiers décompressés »</strong> et sélectionnez le dossier <code className="text-cyan-300 font-mono">browser-extension</code> du projet.
                </p>
              </div>

              <div className="glass-card rounded-2xl p-5 border border-slate-800 space-y-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 flex items-center justify-center text-xs font-mono">4</span>
                  <span>Prêt à l'emploi</span>
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  L'extension intercepte désormais les téléchargements via le menu contextuel du clic droit !
                </p>
              </div>
            </div>
          )}

          {/* FIREFOX GUIDE */}
          {selectedBrowser === 'firefox' && (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="glass-card rounded-2xl p-5 border border-slate-800 space-y-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 flex items-center justify-center text-xs font-mono">1</span>
                  <span>Ouvrir le Débogage Firefox</span>
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Dans Firefox, saisissez cette URL interne :
                </p>
                <div className="p-2.5 rounded-lg bg-slate-950 font-mono text-xs text-cyan-300 border border-slate-800 select-all">
                  about:debugging#/runtime/this-firefox
                </div>
              </div>

              <div className="glass-card rounded-2xl p-5 border border-slate-800 space-y-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 flex items-center justify-center text-xs font-mono">2</span>
                  <span>Charger un module temporaire</span>
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Cliquez sur le bouton <strong>« Charger un module temporaire... »</strong>.
                </p>
                <p className="text-xs text-slate-300 leading-relaxed">
                  Naviguez dans le dossier <code className="text-cyan-300 font-mono">browser-extension</code> et sélectionnez le fichier <strong>manifest.json</strong>.
                </p>
              </div>
            </div>
          )}

          {/* FAQ & Troubleshooting */}
          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 text-xs space-y-2">
            <h3 className="font-semibold text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <span>Que faire si l'extension affiche « Déconnecté » ?</span>
            </h3>
            <ul className="list-disc list-inside space-y-1 text-slate-300 pl-2">
              <li>Vérifiez qu'Hyper Download Manager est bien ouvert sur votre ordinateur.</li>
              <li>Dans les <strong>Paramètres</strong> d'Hyper DM, vérifiez que le <em>Serveur local de capture</em> est activé sur le port 9654.</li>
              <li>Copiez le <strong>Jeton Bearer</strong> depuis les paramètres d'Hyper DM et collez-le dans le popup de l'extension du navigateur en cliquant sur « Enregistrer & Tester ».</li>
            </ul>
          </div>
        </div>
      )}

      {/* TAB 8: GOOGLE DRIVE & CLOUD (ANTI-50 KO) */}
      {activeTab === 'cloud_guide' && (
        <div className="space-y-6">
          {/* Main Hero Card */}
          <div className="glass-card rounded-2xl p-6 border border-purple-500/30 space-y-4 relative overflow-hidden">
            <div className="absolute right-0 top-0 bottom-0 w-80 bg-gradient-to-l from-purple-600/10 to-transparent pointer-events-none" />
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <CloudDownload className="w-5 h-5 text-purple-400" />
              <span>Pourquoi certains téléchargements font 50 Ko au lieu du vrai fichier ?</span>
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              C'est le piège n°1 des gestionnaires de téléchargement sur le web moderne : lorsque vous faites clic droit sur un bouton de téléchargement ou que vous collez un lien de partage, de nombreux hébergeurs renvoient une <strong>page web HTML d'avertissement (~50 Ko)</strong> et non le fichier binaire !
            </p>

            {/* Diagnostic Diagram: What happens vs What HDM does */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-xl border border-rose-500/40 bg-rose-950/20 space-y-2">
                <div className="flex items-center gap-2 text-rose-300 font-bold text-xs">
                  <AlertTriangle className="w-4 h-4 text-rose-400" />
                  <span>Le problème classique (Téléchargement de 50 Ko)</span>
                </div>
                <p className="text-[11px] text-slate-300 leading-snug">
                  Sur <strong>Google Drive</strong>, les fichiers supérieurs à 100 Mo ne peuvent pas être scannés automatiquement par l'antivirus de Google. Google affiche alors une page web HTML disant :
                </p>
                <div className="p-2 rounded bg-black/40 border border-rose-500/20 text-[10px] font-mono text-rose-200 italic">
                  « Google Drive ne peut pas analyser ce fichier contre les virus. Souhaitez-vous le télécharger quand même ? »
                </div>
                <p className="text-[11px] text-slate-400 leading-snug">
                  Si un téléchargeur tente de sauvegarder cette URL, le serveur répond avec succès en HTTP 200, mais le contenu est du texte HTML pesant <strong>~50 Ko</strong>. Le fichier téléchargé est donc inutilisable.
                </p>
              </div>

              <div className="p-4 rounded-xl border border-emerald-500/40 bg-emerald-950/20 space-y-2">
                <div className="flex items-center gap-2 text-emerald-300 font-bold text-xs">
                  <Sparkles className="w-4 h-4 text-emerald-400" />
                  <span>La solution Hyper Download Manager</span>
                </div>
                <p className="text-[11px] text-slate-300 leading-snug">
                  Hyper DM intègre une triple protection conçue pour éliminer ce piège :
                </p>
                <ul className="text-[11px] text-slate-300 space-y-1.5 list-disc pl-4">
                  <li><strong>Résolveur natif Google Drive :</strong> Conversion automatique des URLs de partage en requêtes de confirmation directe.</li>
                  <li><strong>Safeguard Anti-50 Ko :</strong> Détection préalable du Content-Type HTML avec avertissement bloquant immédiat avant l'enregistrement.</li>
                  <li><strong>Interception de flux du navigateur :</strong> Capture automatique du vrai flux de données lorsque vous cliquez sur « Télécharger quand même ».</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Interactive Google Drive Converter Tool */}
          <div className="glass-card rounded-2xl p-6 border border-cyan-500/30 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-cyan-400" />
                <span>Convertisseur & Testeur de Liens Google Drive en direct</span>
              </h3>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                Outil intégré
              </span>
            </div>
            <p className="text-xs text-slate-300">
              Collez n'importe quelle URL Google Drive ci-dessous (lien de partage, lien d'affichage ou lien de prévisualisation) pour extraire instantanément son identifiant et générer le lien de téléchargement direct :
            </p>

            <div className="space-y-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={driveInputUrl}
                  onChange={(e) => handleConvertDrive(e.target.value)}
                  placeholder="https://drive.google.com/file/d/1BxiMVs0XRA5nFMdKvBdBZjgmUUqptlbs/view?usp=sharing"
                  className="flex-1 glass-input rounded-lg px-3 py-2 text-xs font-mono text-slate-100 placeholder-slate-500"
                />
                <button
                  type="button"
                  onClick={() => handleConvertDrive(driveInputUrl)}
                  className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>Résoudre</span>
                </button>
              </div>

              {driveConvertedResult && (
                <div className="p-3.5 rounded-xl bg-slate-900/90 border border-cyan-500/40 space-y-2 animate-in fade-in duration-150">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">Identifiant extrait :</span>
                    <span className="font-mono text-cyan-300 font-bold bg-slate-950 px-2 py-0.5 rounded border border-slate-800">
                      {driveConvertedResult.id}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[11px] text-slate-400">Lien direct généré :</span>
                    <div className="p-2 rounded bg-slate-950 border border-slate-800 text-[11px] font-mono text-purple-300 break-all select-all flex items-center justify-between gap-2">
                      <span>{driveConvertedResult.directUrl}</span>
                      <button
                        type="button"
                        onClick={() => {
                          navigator.clipboard.writeText(driveConvertedResult.directUrl);
                          setDriveCopied(true);
                          setTimeout(() => setDriveCopied(false), 2000);
                        }}
                        className="p-1 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 flex-shrink-0"
                        title="Copier le lien"
                      >
                        {driveCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  <div className="pt-2 flex items-center gap-3">
                    <button
                      type="button"
                      disabled={driveTesting}
                      onClick={testDriveConversion}
                      className="px-3 py-1.5 rounded-lg bg-purple-600/40 hover:bg-purple-600/60 border border-purple-500/40 text-purple-200 text-xs font-semibold flex items-center gap-1.5 transition-colors disabled:opacity-50"
                    >
                      {driveTesting ? <RefreshCw className="w-3.5 h-3.5 animate-spin" /> : <Activity className="w-3.5 h-3.5" />}
                      <span>Tester avec le moteur Rust HDM</span>
                    </button>
                    {driveTestStatus && (
                      <span className="text-xs text-slate-200 font-medium">
                        {driveTestStatus}
                      </span>
                    )}
                  </div>
                </div>
              )}
            </div>
          </div>

          {/* Step-by-Step Practical Solutions */}
          <div className="space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Key className="w-4 h-4 text-purple-400" />
              <span>Guides Spécifiques : Google Drive, SwissTransfer & FileMirage</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Method 1: Google Drive */}
              <div className="glass-card rounded-2xl p-5 border border-cyan-500/30 flex flex-col justify-between space-y-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="w-6 h-6 rounded-full bg-cyan-500/20 text-cyan-300 flex items-center justify-center font-bold text-xs">1</span>
                    <span className="text-[10px] font-semibold text-emerald-400 bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-500/30">
                      Google Drive
                    </span>
                  </div>
                  <h4 className="text-xs font-bold text-white">Drive (&gt;100 Mo)</h4>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    1. Ouvrez le lien Drive dans votre navigateur.<br />
                    2. Cliquez sur <strong>« Télécharger quand même »</strong>.<br />
                    3. L'extension HDM capture le flux et le jeton <code className="text-cyan-300">confirm=t</code> pour démarrer en multi-flux.
                  </p>
                </div>
                <div className="p-2 rounded bg-cyan-950/30 border border-cyan-500/30 text-[10px] text-cyan-300">
                  ✓ Contournement de l'alerte antivirus.
                </div>
              </div>

              {/* Method 2: SwissTransfer */}
              <div className="glass-card rounded-2xl p-5 border border-emerald-500/30 flex flex-col justify-between space-y-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center font-bold text-xs">2</span>
                    <span className="text-[10px] font-semibold text-emerald-300 bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-500/30">
                      SwissTransfer
                    </span>
                  </div>
                  <h4 className="text-xs font-bold text-white">Infomaniak SwissTransfer</h4>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    Les liens <code className="text-emerald-300">swisstransfer.com/d/UUID</code> sont des pages web SPA. HDM interroge l'API Infomaniak pour extraire le lien de stockage direct avec le <code className="text-emerald-300">Referer</code> requis.
                  </p>
                </div>
                <div className="p-2 rounded bg-emerald-950/30 border border-emerald-500/30 text-[10px] text-emerald-300">
                  ✓ Résolution automatique API intégrée.
                </div>
              </div>

              {/* Method 3: FileMirage */}
              <div className="glass-card rounded-2xl p-5 border border-purple-500/30 flex flex-col justify-between space-y-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="w-6 h-6 rounded-full bg-purple-500/20 text-purple-300 flex items-center justify-center font-bold text-xs">3</span>
                    <span className="text-[10px] font-semibold text-purple-300 bg-purple-950/40 px-2 py-0.5 rounded-full border border-purple-500/30">
                      FileMirage
                    </span>
                  </div>
                  <h4 className="text-xs font-bold text-white">FileMirage & Miroirs</h4>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    Les serveurs FileMirage bloquent en HTTP 403 si l'en-tête <code className="text-purple-300">Referer: filemirage.com</code> n'est pas envoyé. HDM injecte le Referer et résout le miroir binaire direct automatiquement.
                  </p>
                </div>
                <div className="p-2 rounded bg-purple-950/30 border border-purple-500/30 text-[10px] text-purple-300">
                  ✓ En-tête anti-hotlink Referer actif.
                </div>
              </div>

              {/* Method 4: Autres Hébergeurs */}
              <div className="glass-card rounded-2xl p-5 border border-blue-500/30 flex flex-col justify-between space-y-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="w-6 h-6 rounded-full bg-blue-500/20 text-blue-300 flex items-center justify-center font-bold text-xs">4</span>
                    <span className="text-[10px] font-semibold text-blue-300 bg-blue-950/40 px-2 py-0.5 rounded-full border border-blue-500/30">
                      MediaFire & Autres
                    </span>
                  </div>
                  <h4 className="text-xs font-bold text-white">Compte à rebours & Captchas</h4>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    Attendez toujours que le compte à rebours se termine dans le navigateur. Cliquez sur le bouton final : l'extension HDM intercepte le téléchargement sans passer par la page web d'attente.
                  </p>
                </div>
                <div className="p-2 rounded bg-blue-950/30 border border-blue-500/30 text-[10px] text-blue-300">
                  ✓ Interception native après captcha.
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 9: P2P & BITTORRENT HYBRID ENGINE */}
      {activeTab === 'p2p_guide' && (
        <div className="space-y-6">
          <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Share2 className="w-5 h-5 text-emerald-400" />
              <span>Moteur BitTorrent & P2P Décentralisé (Zéro Bloatware)</span>
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              Hyper Download Manager intègre un moteur BitTorrent natif écrit en Rust, respectant rigoureusement les spécifications officielles BitTorrent (BEP 0003, BEP 0009 Magnet URI, BEP 0019 WebSeeds). Contrairement aux clients commerciaux historiques qui sont devenus des usines à gaz bardées de publicités ou de mineurs de cryptomonnaies, HDM reste 100% propre, ultra-léger et respectueux de votre machine.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              <div className="p-4 rounded-xl bg-slate-900/80 border border-emerald-500/30 space-y-2">
                <div className="flex items-center gap-2 text-emerald-300 font-bold text-xs">
                  <span className="text-lg">🧲</span>
                  <span>Liens Magnet Universels</span>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Collez simplement un lien <code className="text-cyan-300">magnet:?xt=urn:btih:...</code> dans le formulaire d'ajout. HDM extrait automatiquement l'empreinte BTIH (40 hex ou 32 Base32), les trackers et le nom d'affichage.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/80 border border-cyan-500/30 space-y-2">
                <div className="flex items-center gap-2 text-cyan-300 font-bold text-xs">
                  <span className="text-lg">📁</span>
                  <span>Fichiers .torrent & Bencode</span>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Grâce au parseur Bencode natif sans allocation superflue, les fichiers <code className="text-cyan-300">.torrent</code> sont analysés instantanément. Vous visualisez la taille totale, le nombre de pièces et la liste complète des fichiers.
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/80 border border-purple-500/30 space-y-2">
                <div className="flex items-center gap-2 text-purple-300 font-bold text-xs">
                  <span className="text-lg">⚡</span>
                  <span>Hybride P2P + WebSeed (HTTP)</span>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Support des WebSeeds (BEP 19 / GetRight). Pour les distributions Linux et fichiers open-source, HDM combine la vitesse des miroirs HTTP/HTTPS et la résilience de l'essaim P2P.
                </p>
              </div>
            </div>
          </div>

          {/* Architecture comparison */}
          <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-cyan-400" />
              <span>Pourquoi le moteur P2P de HDM est supérieur aux clients torrent classiques</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-slate-900/80 border border-emerald-500/30 space-y-2.5">
                <div className="font-bold text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>Hyper Download Manager (Rust)</span>
                </div>
                <ul className="space-y-1.5 text-[11px] text-slate-300 list-disc list-inside">
                  <li>0% de publicité, 0% de télémétrie commerciale.</li>
                  <li>Écriture directe sur disque sans curseur global verrouillé (<code className="text-cyan-300">PositionalFileWriter</code>).</li>
                  <li>Validation cryptographique SHA-1 / SHA-256 en continu.</li>
                  <li>Téléchargement multi-protocoles unifié dans la même file d'attente (HTTP, HTTPS, HLS, DASH, Magnet, Torrent).</li>
                  <li>Empreinte mémoire constante sous 35 Mo de RAM.</li>
                </ul>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/80 border border-rose-500/30 space-y-2.5">
                <div className="font-bold text-rose-300 flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-rose-400" />
                  <span>Clients Torrent Commerciaux Usuels</span>
                </div>
                <ul className="space-y-1.5 text-[11px] text-slate-300 list-disc list-inside">
                  <li>Bandeaux publicitaires intrusifs et traceurs tiers.</li>
                  <li>Tentatives d'installation d'adwares et logiciels partenaires lors de l'installation.</li>
                  <li>Consommation excessive de mémoire vive lors de gros téléchargements (&gt; 500 Mo de RAM).</li>
                  <li>Incapable de gérer les flux directs HTTP/HTTPS ou les flux de streaming HLS/DASH.</li>
                </ul>
              </div>
            </div>
          </div>

          {/* How to use */}
          <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-purple-400" />
              <span>Comment lancer un téléchargement Torrent ou Magnet</span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1.5">
                <span className="text-cyan-400 font-bold font-mono text-[11px]">Étape 1 :</span>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Cliquez sur <strong>« Nouveau »</strong> dans la barre supérieure de HDM.
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1.5">
                <span className="text-cyan-400 font-bold font-mono text-[11px]">Étape 2 :</span>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Collez votre lien <strong>magnet:</strong> ou cliquez sur <strong>« Charger un fichier .torrent »</strong> pour sélectionner une archive locale.
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1.5">
                <span className="text-cyan-400 font-bold font-mono text-[11px]">Étape 3 :</span>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  Cliquez sur <strong>« Lancer le téléchargement »</strong>. Le moteur Rust alloue l'espace et télécharge les pièces avec surveillance de l'essaim en direct !
                </p>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 10: METALINK & DEBRIDEURS */}
      {activeTab === 'metalink_debrid' && (
        <div className="space-y-6">
          {/* Section 1: Metalink RFC 5854 */}
          <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Globe className="w-5 h-5 text-cyan-400" />
                <span>Téléchargement Multi-Miroirs (Metalink RFC 5854)</span>
              </h2>
              <span className="px-2.5 py-1 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 font-mono text-xs">
                Agrégation de Bande Passante Multi-Sources
              </span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Le standard <strong>Metalink</strong> (extensions <code>.metalink</code> ou <code>.meta4</code>) est un format XML normalisé par l'IETF (RFC 5854) qui référence un même fichier hébergé sur des dizaines de serveurs miroirs répartis dans le monde entier, tout en incluant des sommes de contrôle cryptographiques (SHA-256).
            </p>

            <div className="p-4 rounded-xl bg-slate-900/80 border border-cyan-500/30 space-y-3">
              <h3 className="text-xs font-bold text-cyan-300 uppercase tracking-wider">
                Comment Hyper Download Manager démultiplie la vitesse avec Metalink
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5">
                  <span className="text-purple-400 font-bold font-mono text-[11px]">01. Élimination du goulot d'étranglement :</span>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    Si un miroir bride la bande passante par IP à 2 Mo/s, HDM interroge 4 miroirs simultanément et atteint <strong>8 Mo/s</strong> cumulés.
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5">
                  <span className="text-cyan-400 font-bold font-mono text-[11px]">02. Répartition par segment (Round-Robin) :</span>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    Le flux #1 s'alimente sur le miroir A, le flux #2 sur le miroir B, le flux #3 sur le miroir C. Tous écrivent directement sur le même fichier local sans conflit.
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5">
                  <span className="text-emerald-400 font-bold font-mono text-[11px]">03. Tolérance aux pannes totale :</span>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    Si un miroir tombe ou subit une erreur HTTP 503, les segments restants basculent instantanément sur les autres miroirs sans interrompre le téléchargement.
                  </p>
                </div>
              </div>
            </div>
          </div>

          {/* Section 2: Connecteurs Débrideurs Cloud */}
          <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-4">
            <div className="flex items-center justify-between flex-wrap gap-2">
              <h2 className="text-base font-bold text-white flex items-center gap-2">
                <Zap className="w-5 h-5 text-amber-400" />
                <span>Connecteurs Débrideurs Cloud (Real-Debrid, AllDebrid)</span>
              </h2>
              <span className="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 font-mono text-xs">
                Contournement des Hébergeurs Limités
              </span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              Les hébergeurs de fichiers (1fichier, Rapidgator, Mega, Turbobit, Katfile, etc.) restreignent sévèrement les utilisateurs gratuits : temps d'attente de 60 secondes, captchas infinis, bridage à 50 Ko/s et impossibilité de reprendre un téléchargement interrompu.
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
                <span className="text-rose-400 font-bold text-xs flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4" />
                  <span>Sans Débrideur (Accès direct hébergeur)</span>
                </span>
                <ul className="text-[11px] text-slate-400 space-y-1.5 list-disc list-inside">
                  <li>Téléchargement d'un fichier HTML de 50 Ko au lieu du binaire.</li>
                  <li>Vitesse plafonnée artificiellement entre 50 et 200 Ko/s.</li>
                  <li>Téléchargement mono-flux (HTTP Range 206 désactivé).</li>
                  <li>Expiration du lien au bout de quelques heures.</li>
                </ul>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/80 border border-purple-500/40 space-y-2">
                <span className="text-purple-300 font-bold text-xs flex items-center gap-1.5">
                  <Zap className="w-4 h-4 text-purple-400" />
                  <span>Avec Connecteur Débrideur HDM</span>
                </span>
                <ul className="text-[11px] text-slate-300 space-y-1.5 list-disc list-inside">
                  <li>Conversion instantanée en lien CDN direct haute performance.</li>
                  <li>Bande passante maximale débridée (jusqu'à 10 Gbit/s).</li>
                  <li>Multi-flux actif (8 à 32 flux parallèles simultanés).</li>
                  <li>Reprise sur incident (Resume) 100% fonctionnelle via SQLite.</li>
                </ul>
              </div>
            </div>

            {/* Step-by-step Setup Guide */}
            <div className="p-4 rounded-xl bg-gradient-to-r from-purple-950/40 to-slate-900 border border-purple-500/30 space-y-3">
              <h3 className="text-xs font-bold text-purple-300 uppercase tracking-wider flex items-center gap-1.5">
                <Key className="w-4 h-4 text-amber-400" />
                <span>Guide de Configuration des Clés Débrideurs</span>
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 space-y-1">
                  <span className="text-slate-200 font-bold text-[11px]">Étape 1 : Récupérer votre clé API</span>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Sur <strong>Real-Debrid</strong>, allez sur <code>real-debrid.com/apitoken</code>.<br />
                    Sur <strong>AllDebrid</strong>, rendez-vous sur <code>alldebrid.com/apikeys</code>.
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 space-y-1">
                  <span className="text-slate-200 font-bold text-[11px]">Étape 2 : Activer dans les Paramètres</span>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Ouvrez les Paramètres de HDM, sélectionnez votre fournisseur dans <strong>« Connecteurs Débrideurs »</strong>, collez votre token et cliquez sur <strong>« Tester »</strong>.
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 space-y-1">
                  <span className="text-slate-200 font-bold text-[11px]">Étape 3 : Débrider en 1 Clic</span>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    Collez n'importe quel lien d'hébergeur (Rapidgator, 1fichier, etc.) dans l'invite d'ajout. HDM affiche un bouton <strong>« ⚡ Débrider le lien »</strong> qui effectue la conversion en un clin d'œil.
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
