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
  Wifi,
  Server,
  Play,
  SlidersHorizontal,
  Smartphone,
  BarChart3,
  Package,
} from 'lucide-react';
import { formatBytes } from '../../lib/formatters';
import { apiAnalyzeUrl } from '../../lib/tauri';
import { useI18n } from '../../lib/i18n';
import { AdvancedNetworkTab } from './AdvancedNetworkTab';
import { ProtocolsTab } from './ProtocolsTab';
import { StreamingTab } from './StreamingTab';
import { AutomationRulesTab } from './AutomationRulesTab';
import { MobileSecurityTab } from './MobileSecurityTab';
import { ObservabilityTab } from './ObservabilityTab';
import { SupplyChainTab } from './SupplyChainTab';

export const ExplanationPage: React.FC = () => {
  const { t, language } = useI18n();
  const isFr = language === 'fr';

  const [activeTab, setActiveTab] = useState<
    | 'pipeline'
    | 'segmentation'
    | 'disk'
    | 'resumption'
    | 'sha256'
    | 'security'
    | 'browser_guide'
    | 'cloud_guide'
    | 'p2p_guide'
    | 'metalink_debrid'
    | 'advanced_network'
    | 'protocols'
    | 'streaming'
    | 'automation_rules'
    | 'mobile_security'
    | 'observability'
    | 'supply_chain'
  >('pipeline');

  const [tabCategory, setTabCategory] = useState<'all' | 'core' | 'network' | 'media' | 'security'>('all');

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
    setDriveTestStatus(t('guide.cloudGuide.toolAnalyzing'));
    try {
      const meta = await apiAnalyzeUrl(driveConvertedResult.directUrl);
      if (meta.is_html_landing_page) {
        setDriveTestStatus(t('guide.cloudGuide.toolProtected'));
      } else {
        setDriveTestStatus(
          t('guide.cloudGuide.toolSuccess', {
            name: meta.file_name,
            size: formatBytes(meta.total_size),
            multi: meta.accepts_ranges ? t('guide.cloudGuide.toolMultiYes') : t('guide.cloudGuide.toolMultiNo'),
          })
        );
      }
    } catch (err: any) {
      setDriveTestStatus(t('guide.cloudGuide.toolFail', { err: err.message || String(err) }));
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
        setPortTestResult({ ok: true, message: t('guide.browserGuide.portOk', { ms }), ms });
      } else {
        setPortTestResult({ ok: false, message: t('guide.browserGuide.portHttpErr', { status: res.status }) });
      }
    } catch {
      setPortTestResult({ ok: false, message: t('guide.browserGuide.portUnreachable') });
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
              <span>{t('guide.header.title')}</span>
              <span className="text-[11px] font-mono px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                {t('guide.header.badge')}
              </span>
            </h1>
            <p className="text-xs text-slate-400 mt-1">
              {t('guide.header.desc')}
            </p>
          </div>
        </div>
      </div>

      {/* Category Filter Pills & Navigation Tabs */}
      <div className="space-y-3 mb-6">
        {/* Category Pills */}
        <div className="flex items-center gap-1.5 overflow-x-auto no-scrollbar">
          {[
            { id: 'all', label: isFr ? 'Toutes les catégories (17)' : 'All Categories (17)' },
            { id: 'core', label: isFr ? '⚡ Cœur & Disque (5)' : '⚡ Core & Disk (5)' },
            { id: 'network', label: isFr ? '🌐 Réseau & Protocoles (7)' : '🌐 Network & Protocols (7)' },
            { id: 'media', label: isFr ? '🎬 Média & Règles (2)' : '🎬 Media & Rules (2)' },
            { id: 'security', label: isFr ? '🛡️ Supervision & Sécurité (3)' : '🛡️ Security & Observability (3)' },
          ].map((cat) => (
            <button
              key={cat.id}
              onClick={() => setTabCategory(cat.id as any)}
              className={`px-3 py-1 rounded-xl text-xs font-semibold transition-all cursor-pointer ${
                tabCategory === cat.id
                  ? 'bg-slate-800 text-cyan-300 border border-cyan-500/40 shadow-glow-cyan/20'
                  : 'bg-slate-900/60 border border-slate-800 text-slate-400 hover:text-slate-200'
              }`}
            >
              {cat.label}
            </button>
          ))}
        </div>

        {/* Tab Buttons */}
        <div className="flex items-center gap-2 border-b border-slate-800/80 pb-3 overflow-x-auto no-scrollbar">
          {[
            { id: 'pipeline', num: '01', category: 'core', label: t('guide.tabs.pipeline') || 'Pipeline de Téléchargement', icon: <Activity className="w-4 h-4 text-cyan-400" /> },
            { id: 'segmentation', num: '02', category: 'core', label: t('guide.tabs.segmentation') || 'Segmentation & Simulateur', icon: <Layers className="w-4 h-4 text-purple-400" /> },
            { id: 'disk', num: '03', category: 'core', label: t('guide.tabs.disk') || 'Écriture Directe Disque', icon: <HardDrive className="w-4 h-4 text-blue-400" /> },
            { id: 'resumption', num: '04', category: 'core', label: t('guide.tabs.resumption') || 'Reprise SQLite WAL', icon: <Database className="w-4 h-4 text-emerald-400" /> },
            { id: 'sha256', num: '05', category: 'core', label: t('guide.tabs.sha256') || 'Intégrité SHA-256', icon: <ShieldCheck className="w-4 h-4 text-amber-400" /> },
            { id: 'security', num: '06', category: 'network', label: t('guide.tabs.security') || 'Capture Locale & Sécurité', icon: <Radio className="w-4 h-4 text-rose-400" /> },
            { id: 'browser_guide', num: '07', category: 'network', label: t('guide.tabs.browserGuide') || 'Extensions Navigateur', icon: <Globe className="w-4 h-4 text-cyan-400" /> },
            { id: 'cloud_guide', num: '08', category: 'network', label: t('guide.tabs.cloudGuide') || 'Hébergeurs & Anti-50 Ko', icon: <CloudDownload className="w-4 h-4 text-purple-400" /> },
            { id: 'p2p_guide', num: '09', category: 'network', label: t('guide.tabs.p2pGuide') || 'Moteur BitTorrent P2P', icon: <Share2 className="w-4 h-4 text-emerald-400" /> },
            { id: 'metalink_debrid', num: '10', category: 'network', label: t('guide.tabs.metalinkDebrid') || 'Multi-Miroirs & Débrideurs', icon: <Zap className="w-4 h-4 text-amber-400" /> },
            { id: 'advanced_network', num: '11', category: 'network', label: t('guide.tabs.advancedNetwork') || 'Réseau Avancé : AIMD & LEDBAT', icon: <Wifi className="w-4 h-4 text-indigo-400" /> },
            { id: 'protocols', num: '12', category: 'network', label: t('guide.tabs.protocols') || 'SFTP, FTP/FTPS, S3 & WebDAV', icon: <Server className="w-4 h-4 text-teal-400" /> },
            { id: 'streaming', num: '13', category: 'media', label: t('guide.tabs.streaming') || 'Streaming HLS/DASH (AES-128)', icon: <Play className="w-4 h-4 text-rose-400" /> },
            { id: 'automation_rules', num: '14', category: 'media', label: t('guide.tabs.automationRules') || 'Règles « Si... Alors... » & RSS', icon: <SlidersHorizontal className="w-4 h-4 text-amber-400" /> },
            { id: 'mobile_security', num: '15', category: 'security', label: t('guide.tabs.mobileSecurity') || 'Mobile, PWA & 2FA TOTP', icon: <Smartphone className="w-4 h-4 text-pink-400" /> },
            { id: 'observability', num: '16', category: 'security', label: t('guide.tabs.observability') || 'Observabilité & Prometheus', icon: <BarChart3 className="w-4 h-4 text-blue-400" /> },
            { id: 'supply_chain', num: '17', category: 'security', label: t('guide.tabs.supplyChain') || 'Chaîne de Confiance & SBOM', icon: <Package className="w-4 h-4 text-emerald-400" /> },
          ]
            .filter((tab) => tabCategory === 'all' || tab.category === tabCategory)
            .map((tab) => (
              <button
                key={tab.id}
                onClick={() => setActiveTab(tab.id as any)}
                className={`flex items-center gap-2 px-3 py-1.5 rounded-xl text-xs font-semibold whitespace-nowrap transition-all cursor-pointer ${
                  activeTab === tab.id
                    ? 'bg-slate-800 text-cyan-300 border border-cyan-500/40 shadow-glow-cyan/20'
                    : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40 border border-transparent'
                }`}
              >
                {tab.icon}
                <span>{tab.label}</span>
              </button>
            ))}
        </div>
      </div>

      {/* TAB 1: PIPELINE */}
      {activeTab === 'pipeline' && (
        <div className="space-y-6">
          <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-4">
            <h2 className="text-base font-bold text-white flex items-center gap-2">
              <Activity className="w-5 h-5 text-cyan-400" />
              <span>{t('guide.pipeline.title')}</span>
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              {t('guide.pipeline.desc')}
            </p>

            {/* Stepper Diagram */}
            <div className="grid grid-cols-1 md:grid-cols-5 gap-3 pt-2">
              {[
                {
                  step: '01',
                  title: t('guide.pipeline.s1Title'),
                  desc: t('guide.pipeline.s1Desc'),
                  color: 'border-cyan-500/30 bg-cyan-950/20 text-cyan-300',
                },
                {
                  step: '02',
                  title: t('guide.pipeline.s2Title'),
                  desc: t('guide.pipeline.s2Desc'),
                  color: 'border-purple-500/30 bg-purple-950/20 text-purple-300',
                },
                {
                  step: '03',
                  title: t('guide.pipeline.s3Title'),
                  desc: t('guide.pipeline.s3Desc'),
                  color: 'border-blue-500/30 bg-blue-950/20 text-blue-300',
                },
                {
                  step: '04',
                  title: t('guide.pipeline.s4Title'),
                  desc: t('guide.pipeline.s4Desc'),
                  color: 'border-amber-500/30 bg-amber-950/20 text-amber-300',
                },
                {
                  step: '05',
                  title: t('guide.pipeline.s5Title'),
                  desc: t('guide.pipeline.s5Desc'),
                  color: 'border-emerald-500/30 bg-emerald-950/20 text-emerald-300',
                },
              ].map((item, idx) => (
                <div key={idx} className={`p-4 rounded-xl border ${item.color} space-y-2 relative flex flex-col justify-between`}>
                  <div>
                    <div className="font-mono text-xs font-bold opacity-75">{t('guide.pipeline.stepPrefix')} {item.step}</div>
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
                <span>{t('guide.pipeline.faq1Title')}</span>
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                {t('guide.pipeline.faq1P1')}
              </p>
              <p className="text-xs text-slate-300 leading-relaxed">
                {t('guide.pipeline.faq1P2')}
              </p>
            </div>

            <div className="glass-card rounded-2xl p-5 border border-slate-800 space-y-3">
              <h3 className="text-sm font-semibold text-white flex items-center gap-2">
                <Zap className="w-4 h-4 text-purple-400" />
                <span>{t('guide.pipeline.faq2Title')}</span>
              </h3>
              <p className="text-xs text-slate-300 leading-relaxed">
                {t('guide.pipeline.faq2P1')}
              </p>
              <p className="text-xs text-slate-300 leading-relaxed">
                {t('guide.pipeline.faq2P2')}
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
              <span>{t('guide.segmentation.title')}</span>
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              {t('guide.segmentation.desc')}
            </p>

            {/* Simulator Controls */}
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-4 p-4 rounded-xl bg-slate-900/80 border border-slate-800">
              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  {t('guide.segmentation.fileSize')} <span className="font-mono text-cyan-300">{formatBytes(simTotalBytes)}</span> ({simFileSizeMb} {t('guide.segmentation.unitMb')})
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
                        {mb >= 1024 ? `${mb / 1024} ${t('guide.segmentation.unitGb')}` : `${mb} ${t('guide.segmentation.unitMb')}`}
                      </button>
                    ))}
                  </div>
                </div>
              </div>

              <div>
                <label className="block text-xs font-semibold text-slate-300 mb-1">
                  {t('guide.segmentation.streamsCount')} <span className="font-mono text-purple-300">{t('guide.segmentation.streamsUnit', { count: simStreams })}</span>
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
              <div className="text-cyan-400 font-semibold">{t('guide.segmentation.formulaComment')}</div>
              <div>{t('guide.segmentation.formulaBase', { baseSize: formatBytes(baseSize), bytes: baseSize })}</div>
              <div>{t('guide.segmentation.formulaRemainder', { remainder })}</div>
            </div>

            {/* Segments Visual Grid */}
            <div className="space-y-2">
              <div className="flex items-center justify-between text-xs text-slate-400 font-medium">
                <span>{t('guide.segmentation.generatedCount', { count: simulatedSegments.length })}</span>
                <span className="text-[10px] text-emerald-400 font-mono">{t('guide.segmentation.coverage')}</span>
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
              <span>{t('guide.segmentation.warningTitle')}</span>
            </h3>
            <p className="leading-relaxed">
              {t('guide.segmentation.warningP1')}
            </p>
            <ul className="list-disc list-inside space-y-1 text-slate-400 pl-2">
              <li>{t('guide.segmentation.warningB1')}</li>
              <li>{t('guide.segmentation.warningB2')}</li>
              <li>{t('guide.segmentation.warningB3')}</li>
            </ul>
            <p className="text-cyan-400 font-medium pt-1">
              {t('guide.segmentation.warningRec')}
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
              <span>{t('guide.disk.title')}</span>
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              {t('guide.disk.desc')}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2">
                <div className="flex items-center gap-2 text-rose-400 text-xs font-semibold">
                  <span>{t('guide.disk.naiveTitle')}</span>
                </div>
                <p className="text-[11px] text-slate-400 leading-relaxed">
                  {t('guide.disk.naiveDesc')}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-cyan-950/20 border border-cyan-500/30 space-y-2">
                <div className="flex items-center gap-2 text-cyan-300 text-xs font-semibold">
                  <span>{t('guide.disk.hdmTitle')}</span>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {t('guide.disk.hdmDesc')}
                  <br />• {t('guide.disk.hdmWin')}
                  <br />• {t('guide.disk.hdmUnix')}
                  <br />{t('guide.disk.hdmNote')}
                </p>
              </div>
            </div>

            <div className="p-4 rounded-xl bg-slate-950 font-mono text-xs border border-slate-800 space-y-2">
              <div className="text-slate-400">{t('guide.disk.codeSnippetTitle')}</div>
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
              <span>{t('guide.resumption.title')}</span>
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              {t('guide.resumption.desc')}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
              <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
                <div className="font-bold text-sm text-white">{t('guide.resumption.c1Title')}</div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {t('guide.resumption.c1Desc')}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
                <div className="font-bold text-sm text-white">{t('guide.resumption.c2Title')}</div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {t('guide.resumption.c2Desc')}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
                <div className="font-bold text-sm text-white">{t('guide.resumption.c3Title')}</div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {t('guide.resumption.c3Desc')}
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
              <span>{t('guide.sha256.title')}</span>
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              {t('guide.sha256.desc')}
            </p>

            <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-3">
              <div className="font-bold text-sm text-white flex items-center gap-2">
                <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                <span>{t('guide.sha256.chunkTitle')}</span>
              </div>
              <p className="text-xs text-slate-300 leading-relaxed">
                {t('guide.sha256.chunkDesc')}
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
                {t('guide.sha256.chunkResult')}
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
              <span>{t('guide.security.title')}</span>
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              {t('guide.security.desc')}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
                <div className="font-bold text-sm text-cyan-300">{t('guide.security.c1Title')}</div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {t('guide.security.c1Desc')}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
                <div className="font-bold text-sm text-purple-300">{t('guide.security.c2Title')}</div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {t('guide.security.c2Desc')}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
                <div className="font-bold text-sm text-amber-300">{t('guide.security.c3Title')}</div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {t('guide.security.c3Desc')}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
                <div className="font-bold text-sm text-emerald-300">{t('guide.security.c4Title')}</div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {t('guide.security.c4Desc')}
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
                  <span>{t('guide.browserGuide.title')}</span>
                </h2>
                <p className="text-xs text-slate-300 mt-1 leading-relaxed">
                  {t('guide.browserGuide.desc')}
                </p>
              </div>

              <div className="flex items-center gap-2 p-2 rounded-xl bg-cyan-950/40 border border-cyan-500/30 text-cyan-300 text-xs">
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <span className="font-semibold">{t('guide.browserGuide.folderReady')}</span>
              </div>
            </div>

            {/* Folder location box */}
            <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 flex items-center justify-between gap-3">
              <div className="flex items-center gap-2.5 min-w-0">
                <Folder className="w-4 h-4 text-amber-400 flex-shrink-0" />
                <span className="text-xs text-slate-400">{t('guide.browserGuide.folderLabel')}</span>
                <code className="text-xs font-mono text-cyan-300 truncate bg-slate-900 px-2 py-0.5 rounded border border-slate-800">
                  browser-extension/
                </code>
              </div>
              <button
                onClick={handleCopyPath}
                className="flex items-center gap-1.5 px-3 py-1.5 rounded-lg text-xs font-semibold bg-slate-800 hover:bg-slate-700 text-slate-200 border border-slate-700 transition-colors flex-shrink-0"
              >
                {pathCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-cyan-400" />}
                <span>{pathCopied ? t('guide.browserGuide.copied') : t('guide.browserGuide.copyFolder')}</span>
              </button>
            </div>

            {/* Live Port 9654 Check Box */}
            <div className="p-4 rounded-xl bg-slate-900/90 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between gap-3">
                <div className="flex items-center gap-2">
                  <Radio className="w-4 h-4 text-cyan-400" />
                  <span className="text-xs font-bold text-white uppercase tracking-wider">
                    {t('guide.browserGuide.portCheckTitle')}
                  </span>
                </div>
                <button
                  onClick={testPort9654}
                  disabled={portTesting}
                  className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold shadow-glow-cyan/20 transition-all"
                >
                  <RefreshCw className={`w-3.5 h-3.5 ${portTesting ? 'animate-spin' : ''}`} />
                  <span>{portTesting ? t('guide.browserGuide.testingPort') : t('guide.browserGuide.testPortBtn')}</span>
                </button>
              </div>

              <p className="text-[11px] text-slate-400">
                {t('guide.browserGuide.portDesc')}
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
                      <span>{t('guide.browserGuide.testInBrowser')}</span>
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
              { id: 'chrome', label: t('guide.browserGuide.chromeTab'), badge: t('guide.browserGuide.chromiumBadge') },
              { id: 'edge', label: t('guide.browserGuide.edgeTab'), badge: t('guide.browserGuide.chromiumBadge') },
              { id: 'firefox', label: t('guide.browserGuide.firefoxTab'), badge: t('guide.browserGuide.geckoBadge') },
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
                  <span>{t('guide.browserGuide.cStep1Title')}</span>
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {t('guide.browserGuide.cStep1Desc')}
                </p>
                <div className="p-2.5 rounded-lg bg-slate-950 font-mono text-xs text-cyan-300 border border-slate-800 select-all">
                  chrome://extensions/
                </div>
                <p className="text-[11px] text-slate-400">
                  {t('guide.browserGuide.cStep1Brave')}
                </p>
              </div>

              <div className="glass-card rounded-2xl p-5 border border-slate-800 space-y-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 flex items-center justify-center text-xs font-mono">2</span>
                  <span>{t('guide.browserGuide.cStep2Title')}</span>
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {t('guide.browserGuide.cStep2Desc')}
                </p>
                <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 text-xs text-slate-300 flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400 flex-shrink-0" />
                  <span>{t('guide.browserGuide.cStep2Tip')}</span>
                </div>
              </div>

              <div className="glass-card rounded-2xl p-5 border border-slate-800 space-y-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 flex items-center justify-center text-xs font-mono">3</span>
                  <span>{t('guide.browserGuide.cStep3Title')}</span>
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {t('guide.browserGuide.cStep3Desc1')}
                </p>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {t('guide.browserGuide.cStep3Desc2')}
                </p>
              </div>

              <div className="glass-card rounded-2xl p-5 border border-slate-800 space-y-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 flex items-center justify-center text-xs font-mono">4</span>
                  <span>{t('guide.browserGuide.cStep4Title')}</span>
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {t('guide.browserGuide.cStep4Desc')}
                </p>
                <div className="p-3 rounded-xl bg-purple-950/30 border border-purple-500/30 text-purple-200 text-xs flex items-center gap-2">
                  <MousePointerClick className="w-4 h-4 flex-shrink-0 text-cyan-400" />
                  <span>{t('guide.browserGuide.cStep4Tip')}</span>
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
                  <span>{t('guide.browserGuide.eStep1Title')}</span>
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {t('guide.browserGuide.eStep1Desc')}
                </p>
                <div className="p-2.5 rounded-lg bg-slate-950 font-mono text-xs text-cyan-300 border border-slate-800 select-all">
                  edge://extensions/
                </div>
              </div>

              <div className="glass-card rounded-2xl p-5 border border-slate-800 space-y-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 flex items-center justify-center text-xs font-mono">2</span>
                  <span>{t('guide.browserGuide.eStep2Title')}</span>
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {t('guide.browserGuide.eStep2Desc')}
                </p>
              </div>

              <div className="glass-card rounded-2xl p-5 border border-slate-800 space-y-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 flex items-center justify-center text-xs font-mono">3</span>
                  <span>{t('guide.browserGuide.eStep3Title')}</span>
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {t('guide.browserGuide.eStep3Desc')}
                </p>
              </div>

              <div className="glass-card rounded-2xl p-5 border border-slate-800 space-y-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 flex items-center justify-center text-xs font-mono">4</span>
                  <span>{t('guide.browserGuide.eStep4Title')}</span>
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {t('guide.browserGuide.eStep4Desc')}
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
                  <span>{t('guide.browserGuide.fStep1Title')}</span>
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {t('guide.browserGuide.fStep1Desc')}
                </p>
                <div className="p-2.5 rounded-lg bg-slate-950 font-mono text-xs text-cyan-300 border border-slate-800 select-all">
                  about:debugging#/runtime/this-firefox
                </div>
              </div>

              <div className="glass-card rounded-2xl p-5 border border-slate-800 space-y-4">
                <h3 className="text-sm font-bold text-white flex items-center gap-2">
                  <span className="w-6 h-6 rounded-full bg-cyan-500/20 border border-cyan-500/40 text-cyan-300 flex items-center justify-center text-xs font-mono">2</span>
                  <span>{t('guide.browserGuide.fStep2Title')}</span>
                </h3>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {t('guide.browserGuide.fStep2Desc1')}
                </p>
                <p className="text-xs text-slate-300 leading-relaxed">
                  {t('guide.browserGuide.fStep2Desc2')}
                </p>
              </div>
            </div>
          )}

          {/* FAQ & Troubleshooting */}
          <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 text-xs space-y-2">
            <h3 className="font-semibold text-white flex items-center gap-2">
              <AlertTriangle className="w-4 h-4 text-amber-400" />
              <span>{t('guide.browserGuide.faqTitle')}</span>
            </h3>
            <ul className="list-disc list-inside space-y-1 text-slate-300 pl-2">
              <li>{t('guide.browserGuide.faq1')}</li>
              <li>{t('guide.browserGuide.faq2')}</li>
              <li>{t('guide.browserGuide.faq3')}</li>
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
              <span>{t('guide.cloudGuide.title')}</span>
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              {t('guide.cloudGuide.desc')}
            </p>

            {/* Diagnostic Diagram: What happens vs What HDM does */}
            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 pt-2">
              <div className="p-4 rounded-xl border border-rose-500/40 bg-rose-950/20 space-y-2">
                <div className="flex items-center gap-2 text-rose-300 font-bold text-xs">
                  <AlertTriangle className="w-4 h-4 text-rose-400" />
                  <span>{t('guide.cloudGuide.classicTitle')}</span>
                </div>
                <p className="text-[11px] text-slate-300 leading-snug">
                  {t('guide.cloudGuide.driveWarningIntro')}
                </p>
                <div className="p-2 rounded bg-black/40 border border-rose-500/20 text-[10px] font-mono text-rose-200 italic">
                  {t('guide.cloudGuide.driveQuote')}
                </div>
                <p className="text-[11px] text-slate-400 leading-snug">
                  {t('guide.cloudGuide.driveConsequence')}
                </p>
              </div>

              <div className="p-4 rounded-xl border border-emerald-500/40 bg-emerald-950/20 space-y-2">
                <div className="flex items-center gap-2 text-emerald-300 font-bold text-xs">
                  <Sparkles className="w-4 h-4 text-emerald-400" />
                  <span>{t('guide.cloudGuide.hdmTitle')}</span>
                </div>
                <p className="text-[11px] text-slate-300 leading-snug">
                  {t('guide.cloudGuide.hdmIntro')}
                </p>
                <ul className="text-[11px] text-slate-300 space-y-1.5 list-disc pl-4">
                  <li>{t('guide.cloudGuide.hdmB1')}</li>
                  <li>{t('guide.cloudGuide.hdmB2')}</li>
                  <li>{t('guide.cloudGuide.hdmB3')}</li>
                </ul>
              </div>
            </div>
          </div>

          {/* Interactive Google Drive Converter Tool */}
          <div className="glass-card rounded-2xl p-6 border border-cyan-500/30 space-y-4">
            <div className="flex items-center justify-between">
              <h3 className="text-sm font-bold text-white flex items-center gap-2">
                <Sparkles className="w-4 h-4 text-cyan-400" />
                <span>{t('guide.cloudGuide.toolTitle')}</span>
              </h3>
              <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 border border-cyan-500/30">
                {t('guide.cloudGuide.toolBadge')}
              </span>
            </div>
            <p className="text-xs text-slate-300">
              {t('guide.cloudGuide.toolDesc')}
            </p>

            <div className="space-y-3">
              <div className="flex gap-2">
                <input
                  type="text"
                  value={driveInputUrl}
                  onChange={(e) => handleConvertDrive(e.target.value)}
                  placeholder={t('guide.cloudGuide.toolPlaceholder')}
                  className="flex-1 glass-input rounded-lg px-3 py-2 text-xs font-mono text-slate-100 placeholder-slate-500"
                />
                <button
                  type="button"
                  onClick={() => handleConvertDrive(driveInputUrl)}
                  className="px-4 py-2 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors"
                >
                  <RefreshCw className="w-3.5 h-3.5" />
                  <span>{t('guide.cloudGuide.toolResolveBtn')}</span>
                </button>
              </div>

              {driveConvertedResult && (
                <div className="p-3.5 rounded-xl bg-slate-900/90 border border-cyan-500/40 space-y-2 animate-in fade-in duration-150">
                  <div className="flex items-center justify-between text-xs">
                    <span className="text-slate-400">{t('guide.cloudGuide.toolExtractedId')}</span>
                    <span className="font-mono text-cyan-300 font-bold bg-slate-950 px-2 py-0.5 rounded border border-slate-800">
                      {driveConvertedResult.id}
                    </span>
                  </div>
                  <div className="space-y-1">
                    <span className="text-[11px] text-slate-400">{t('guide.cloudGuide.toolDirectUrl')}</span>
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
                        title={t('guide.cloudGuide.toolCopyTitle')}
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
                      <span>{t('guide.cloudGuide.toolTestBtn')}</span>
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
              <span>{t('guide.cloudGuide.guidesTitle')}</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-4 gap-4">
              {/* Method 1: Google Drive */}
              <div className="glass-card rounded-2xl p-5 border border-cyan-500/30 flex flex-col justify-between space-y-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="w-6 h-6 rounded-full bg-cyan-500/20 text-cyan-300 flex items-center justify-center font-bold text-xs">1</span>
                    <span className="text-[10px] font-semibold text-emerald-400 bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-500/30">
                      {t('guide.cloudGuide.g1Badge')}
                    </span>
                  </div>
                  <h4 className="text-xs font-bold text-white">{t('guide.cloudGuide.g1Title')}</h4>
                  <p className="text-[11px] text-slate-300 leading-relaxed whitespace-pre-line">
                    {t('guide.cloudGuide.g1L1')}{'\n'}
                    {t('guide.cloudGuide.g1L2')}{'\n'}
                    {t('guide.cloudGuide.g1L3')}
                  </p>
                </div>
                <div className="p-2 rounded bg-cyan-950/30 border border-cyan-500/30 text-[10px] text-cyan-300">
                  {t('guide.cloudGuide.g1Tag')}
                </div>
              </div>

              {/* Method 2: SwissTransfer */}
              <div className="glass-card rounded-2xl p-5 border border-emerald-500/30 flex flex-col justify-between space-y-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="w-6 h-6 rounded-full bg-emerald-500/20 text-emerald-300 flex items-center justify-center font-bold text-xs">2</span>
                    <span className="text-[10px] font-semibold text-emerald-300 bg-emerald-950/40 px-2 py-0.5 rounded-full border border-emerald-500/30">
                      {t('guide.cloudGuide.g2Badge')}
                    </span>
                  </div>
                  <h4 className="text-xs font-bold text-white">{t('guide.cloudGuide.g2Title')}</h4>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    {t('guide.cloudGuide.g2Desc')}
                  </p>
                </div>
                <div className="p-2 rounded bg-emerald-950/30 border border-emerald-500/30 text-[10px] text-emerald-300">
                  {t('guide.cloudGuide.g2Tag')}
                </div>
              </div>

              {/* Method 3: FileMirage */}
              <div className="glass-card rounded-2xl p-5 border border-purple-500/30 flex flex-col justify-between space-y-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="w-6 h-6 rounded-full bg-purple-500/20 text-purple-300 flex items-center justify-center font-bold text-xs">3</span>
                    <span className="text-[10px] font-semibold text-purple-300 bg-purple-950/40 px-2 py-0.5 rounded-full border border-purple-500/30">
                      {t('guide.cloudGuide.g3Badge')}
                    </span>
                  </div>
                  <h4 className="text-xs font-bold text-white">{t('guide.cloudGuide.g3Title')}</h4>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    {t('guide.cloudGuide.g3Desc')}
                  </p>
                </div>
                <div className="p-2 rounded bg-purple-950/30 border border-purple-500/30 text-[10px] text-purple-300">
                  {t('guide.cloudGuide.g3Tag')}
                </div>
              </div>

              {/* Method 4: Autres Hébergeurs */}
              <div className="glass-card rounded-2xl p-5 border border-blue-500/30 flex flex-col justify-between space-y-3">
                <div className="space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="w-6 h-6 rounded-full bg-blue-500/20 text-blue-300 flex items-center justify-center font-bold text-xs">4</span>
                    <span className="text-[10px] font-semibold text-blue-300 bg-blue-950/40 px-2 py-0.5 rounded-full border border-blue-500/30">
                      {t('guide.cloudGuide.g4Badge')}
                    </span>
                  </div>
                  <h4 className="text-xs font-bold text-white">{t('guide.cloudGuide.g4Title')}</h4>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    {t('guide.cloudGuide.g4Desc')}
                  </p>
                </div>
                <div className="p-2 rounded bg-blue-950/30 border border-blue-500/30 text-[10px] text-blue-300">
                  {t('guide.cloudGuide.g4Tag')}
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
              <span>{t('guide.p2pGuide.title')}</span>
            </h2>
            <p className="text-xs text-slate-300 leading-relaxed">
              {t('guide.p2pGuide.desc')}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-3 gap-4 pt-2">
              <div className="p-4 rounded-xl bg-slate-900/80 border border-emerald-500/30 space-y-2">
                <div className="flex items-center gap-2 text-emerald-300 font-bold text-xs">
                  <span className="text-lg">🧲</span>
                  <span>{t('guide.p2pGuide.magnetTitle')}</span>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {t('guide.p2pGuide.magnetDesc')}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/80 border border-cyan-500/30 space-y-2">
                <div className="flex items-center gap-2 text-cyan-300 font-bold text-xs">
                  <span className="text-lg">📁</span>
                  <span>{t('guide.p2pGuide.torrentTitle')}</span>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {t('guide.p2pGuide.torrentDesc')}
                </p>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/80 border border-purple-500/30 space-y-2">
                <div className="flex items-center gap-2 text-purple-300 font-bold text-xs">
                  <span className="text-lg">⚡</span>
                  <span>{t('guide.p2pGuide.hybridTitle')}</span>
                </div>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {t('guide.p2pGuide.hybridDesc')}
                </p>
              </div>
            </div>
          </div>

          {/* Architecture comparison */}
          <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-4">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <ShieldCheck className="w-4 h-4 text-cyan-400" />
              <span>{t('guide.p2pGuide.comparisonTitle')}</span>
            </h3>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4 text-xs">
              <div className="p-4 rounded-xl bg-slate-900/80 border border-emerald-500/30 space-y-2.5">
                <div className="font-bold text-emerald-300 flex items-center gap-1.5">
                  <CheckCircle2 className="w-4 h-4 text-emerald-400" />
                  <span>{t('guide.p2pGuide.hdmBadge')}</span>
                </div>
                <ul className="space-y-1.5 text-[11px] text-slate-300 list-disc list-inside">
                  <li>{t('guide.p2pGuide.hdmB1')}</li>
                  <li>{t('guide.p2pGuide.hdmB2')}</li>
                  <li>{t('guide.p2pGuide.hdmB3')}</li>
                  <li>{t('guide.p2pGuide.hdmB4')}</li>
                  <li>{t('guide.p2pGuide.hdmB5')}</li>
                </ul>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/80 border border-rose-500/30 space-y-2.5">
                <div className="font-bold text-rose-300 flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4 text-rose-400" />
                  <span>{t('guide.p2pGuide.legacyBadge')}</span>
                </div>
                <ul className="space-y-1.5 text-[11px] text-slate-300 list-disc list-inside">
                  <li>{t('guide.p2pGuide.legacyB1')}</li>
                  <li>{t('guide.p2pGuide.legacyB2')}</li>
                  <li>{t('guide.p2pGuide.legacyB3')}</li>
                  <li>{t('guide.p2pGuide.legacyB4')}</li>
                </ul>
              </div>
            </div>
          </div>

          {/* How to use */}
          <div className="glass-card rounded-2xl p-6 border border-slate-800 space-y-3">
            <h3 className="text-sm font-bold text-white flex items-center gap-2">
              <Sparkles className="w-4 h-4 text-purple-400" />
              <span>{t('guide.p2pGuide.howToTitle')}</span>
            </h3>
            <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
              <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1.5">
                <span className="text-cyan-400 font-bold font-mono text-[11px]">{t('guide.p2pGuide.s1Label')}</span>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {t('guide.p2pGuide.s1Desc')}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1.5">
                <span className="text-cyan-400 font-bold font-mono text-[11px]">{t('guide.p2pGuide.s2Label')}</span>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {t('guide.p2pGuide.s2Desc')}
                </p>
              </div>
              <div className="p-3.5 rounded-xl bg-slate-900/60 border border-slate-800 space-y-1.5">
                <span className="text-cyan-400 font-bold font-mono text-[11px]">{t('guide.p2pGuide.s3Label')}</span>
                <p className="text-[11px] text-slate-300 leading-relaxed">
                  {t('guide.p2pGuide.s3Desc')}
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
                <span>{t('guide.metalinkDebrid.metalinkTitle')}</span>
              </h2>
              <span className="px-2.5 py-1 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/30 font-mono text-xs">
                {t('guide.metalinkDebrid.metalinkBadge')}
              </span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              {t('guide.metalinkDebrid.metalinkDesc')}
            </p>

            <div className="p-4 rounded-xl bg-slate-900/80 border border-cyan-500/30 space-y-3">
              <h3 className="text-xs font-bold text-cyan-300 uppercase tracking-wider">
                {t('guide.metalinkDebrid.metalinkHowTitle')}
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5">
                  <span className="text-purple-400 font-bold font-mono text-[11px]">{t('guide.metalinkDebrid.mStep1Title')}</span>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    {t('guide.metalinkDebrid.mStep1Desc')}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5">
                  <span className="text-cyan-400 font-bold font-mono text-[11px]">{t('guide.metalinkDebrid.mStep2Title')}</span>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    {t('guide.metalinkDebrid.mStep2Desc')}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-950 border border-slate-800 space-y-1.5">
                  <span className="text-emerald-400 font-bold font-mono text-[11px]">{t('guide.metalinkDebrid.mStep3Title')}</span>
                  <p className="text-[11px] text-slate-300 leading-relaxed">
                    {t('guide.metalinkDebrid.mStep3Desc')}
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
                <span>{t('guide.metalinkDebrid.debridTitle')}</span>
              </h2>
              <span className="px-2.5 py-1 rounded-full bg-amber-500/20 text-amber-300 border border-amber-500/30 font-mono text-xs">
                {t('guide.metalinkDebrid.debridBadge')}
              </span>
            </div>

            <p className="text-xs text-slate-300 leading-relaxed">
              {t('guide.metalinkDebrid.debridDesc')}
            </p>

            <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
              <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
                <span className="text-rose-400 font-bold text-xs flex items-center gap-1.5">
                  <AlertCircle className="w-4 h-4" />
                  <span>{t('guide.metalinkDebrid.withoutTitle')}</span>
                </span>
                <ul className="text-[11px] text-slate-400 space-y-1.5 list-disc list-inside">
                  <li>{t('guide.metalinkDebrid.withoutB1')}</li>
                  <li>{t('guide.metalinkDebrid.withoutB2')}</li>
                  <li>{t('guide.metalinkDebrid.withoutB3')}</li>
                  <li>{t('guide.metalinkDebrid.withoutB4')}</li>
                </ul>
              </div>

              <div className="p-4 rounded-xl bg-slate-900/80 border border-purple-500/40 space-y-2">
                <span className="text-purple-300 font-bold text-xs flex items-center gap-1.5">
                  <Zap className="w-4 h-4 text-purple-400" />
                  <span>{t('guide.metalinkDebrid.withTitle')}</span>
                </span>
                <ul className="text-[11px] text-slate-300 space-y-1.5 list-disc list-inside">
                  <li>{t('guide.metalinkDebrid.withB1')}</li>
                  <li>{t('guide.metalinkDebrid.withB2')}</li>
                  <li>{t('guide.metalinkDebrid.withB3')}</li>
                  <li>{t('guide.metalinkDebrid.withB4')}</li>
                </ul>
              </div>
            </div>

            {/* Step-by-step Setup Guide */}
            <div className="p-4 rounded-xl bg-gradient-to-r from-purple-950/40 to-slate-900 border border-purple-500/30 space-y-3">
              <h3 className="text-xs font-bold text-purple-300 uppercase tracking-wider flex items-center gap-1.5">
                <Key className="w-4 h-4 text-amber-400" />
                <span>{t('guide.metalinkDebrid.setupTitle')}</span>
              </h3>
              <div className="grid grid-cols-1 md:grid-cols-3 gap-3 text-xs">
                <div className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 space-y-1">
                  <span className="text-slate-200 font-bold text-[11px]">{t('guide.metalinkDebrid.s1Title')}</span>
                  <p className="text-[11px] text-slate-400 leading-relaxed whitespace-pre-line">
                    {t('guide.metalinkDebrid.s1Desc')}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 space-y-1">
                  <span className="text-slate-200 font-bold text-[11px]">{t('guide.metalinkDebrid.s2Title')}</span>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    {t('guide.metalinkDebrid.s2Desc')}
                  </p>
                </div>
                <div className="p-3 rounded-lg bg-slate-950/80 border border-slate-800 space-y-1">
                  <span className="text-slate-200 font-bold text-[11px]">{t('guide.metalinkDebrid.s3Title')}</span>
                  <p className="text-[11px] text-slate-400 leading-relaxed">
                    {t('guide.metalinkDebrid.s3Desc')}
                  </p>
                </div>
              </div>
            </div>
          </div>
        </div>
      )}

      {/* TAB 11: ADVANCED NETWORK & LEDBAT */}
      {activeTab === 'advanced_network' && <AdvancedNetworkTab />}

      {/* TAB 12: PROTOCOLS (SFTP, FTP/FTPS, S3, WebDAV) */}
      {activeTab === 'protocols' && <ProtocolsTab />}

      {/* TAB 13: STREAMING HLS/DASH & AES-128 */}
      {activeTab === 'streaming' && <StreamingTab />}

      {/* TAB 14: AUTOMATION RULES & RSS */}
      {activeTab === 'automation_rules' && <AutomationRulesTab />}

      {/* TAB 15: MOBILE PWA & 2FA TOTP */}
      {activeTab === 'mobile_security' && <MobileSecurityTab />}

      {/* TAB 16: OBSERVABILITY & PROMETHEUS */}
      {activeTab === 'observability' && <ObservabilityTab />}

      {/* TAB 17: SOFTWARE SUPPLY CHAIN & SBOM */}
      {activeTab === 'supply_chain' && <SupplyChainTab />}
    </div>
  );
};
