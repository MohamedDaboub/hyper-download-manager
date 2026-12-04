import React, { useState } from 'react';
import {
  X,
  Copy,
  Check,
  Code,
  Puzzle,
  ShieldCheck,
  ExternalLink,
  Chrome,
  Flame,
  Globe,
  BookOpen,
  FolderDown,
  RefreshCw,
  CheckCircle2,
  AlertCircle,
} from 'lucide-react';
import { useI18n } from '../../lib/i18n';
import { apiExportBrowserExtension } from '../../lib/tauri';
import { ExtensionExportResult } from '../../types/download';

interface ExtensionSnippetModalProps {
  isOpen: boolean;
  onClose: () => void;
  serverPort: number;
  serverToken: string;
  onOpenGuide?: () => void;
}

export const ExtensionSnippetModal: React.FC<ExtensionSnippetModalProps> = ({
  isOpen,
  onClose,
  serverPort,
  serverToken,
  onOpenGuide,
}) => {
  const { t } = useI18n();
  if (!isOpen) return null;

  const [activeTab, setActiveTab] = useState<'quick' | 'manifest' | 'background' | 'popup'>('quick');
  const [copied, setCopied] = useState(false);
  const [copiedTarget, setCopiedTarget] = useState<string | null>(null);
  const [exporting, setExporting] = useState(false);
  const [exportResult, setExportResult] = useState<ExtensionExportResult | null>(null);
  const [exportError, setExportError] = useState<string | null>(null);

  const manifestJson = `{
  "manifest_version": 3,
  "name": "Hyper Download Manager Connector",
  "version": "0.2.0",
  "description": "Capture, authentifie (cookies) et transmet vos téléchargements vers Hyper Download Manager v0.2.0",
  "permissions": ["contextMenus", "storage", "notifications", "downloads", "activeTab", "nativeMessaging", "webRequest", "cookies"],
  "host_permissions": ["http://127.0.0.1/*", "http://localhost/*", "<all_urls>"],
  "background": { "service_worker": "background.js" },
  "action": {
    "default_popup": "popup.html",
    "default_title": "Hyper Download Manager v0.2.0",
    "default_icon": { "48": "icons/icon-48.png", "128": "icons/icon-128.png" }
  }
}`;

  const backgroundJs = `// Hyper Download Manager - Background Service Worker (v0.2.0)
const DEFAULT_PORT = ${serverPort};
const DEFAULT_TOKEN = ${JSON.stringify(serverToken)};
const NATIVE_HOST = 'com.hyperdm.connector';

// 1. Interception clic droit & lots multimédia + cookies de session
// 2. Native Messaging avec repli automatique HTTP 127.0.0.1:${serverPort}/download
async function sendUrlToHyperDM(url, referer, customFileName) {
  const res = await fetch(\`http://127.0.0.1:\${DEFAULT_PORT}/download\`, {
    method: 'POST',
    headers: {
      'Content-Type': 'application/json',
      'Authorization': \`Bearer \${DEFAULT_TOKEN}\`
    },
    body: JSON.stringify({ url, file_name: customFileName, referer, auto_start: true })
  });
  return res.json();
}`;

  const popupJs = `// popup.js (v0.2.0) - Port ${serverPort} préconfiguré + détection médias & Native Host
const DEFAULT_PORT = ${serverPort};
const DEFAULT_TOKEN = ${JSON.stringify(serverToken)};

async function checkStatus(port) {
  const res = await fetch(\`http://127.0.0.1:\${port}/status\`);
  const info = await res.json();
  console.log('Connected HyperDM v' + info.version);
}`;

  const getCode = () => {
    if (activeTab === 'manifest') return manifestJson;
    if (activeTab === 'background') return backgroundJs;
    if (activeTab === 'popup') return popupJs;
    return '';
  };

  const handleCopyCode = () => {
    navigator.clipboard.writeText(getCode());
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  const handleCopyText = (key: string, value: string) => {
    navigator.clipboard.writeText(value);
    setCopiedTarget(key);
    setTimeout(() => setCopiedTarget(null), 2000);
  };

  const handleExportExtension = async () => {
    setExporting(true);
    setExportError(null);
    try {
      const res = await apiExportBrowserExtension(undefined, true);
      setExportResult(res);
    } catch (err: any) {
      setExportError(typeof err === 'string' ? err : err?.message || 'Export error');
    } finally {
      setExporting(false);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm select-none">
      <div className="glass-card w-full max-w-2xl rounded-2xl border border-slate-700/80 shadow-2xl p-6 relative animate-in fade-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800/60 transition-colors cursor-pointer"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3 mb-4 flex-shrink-0">
          <div className="p-2.5 rounded-xl gradient-accent shadow-glow-accent">
            <Puzzle className="w-5 h-5 text-white" />
          </div>
          <div className="flex-1 min-w-0">
            <div className="flex items-center gap-2 flex-wrap">
              <h2 className="text-base font-bold text-white">{t('extensionSnippetModal.title')}</h2>
              <span className="px-2 py-0.5 rounded-full bg-cyan-500/20 text-cyan-300 border border-cyan-500/40 font-mono text-[10px] font-bold">
                v0.2.0
              </span>
            </div>
            <p className="text-xs text-slate-400">
              {t('extensionSnippetModal.subtitle')}
            </p>
          </div>
        </div>

        {/* One-Click Preconfigured Extension Export Card */}
        <div className="mb-4 p-3.5 rounded-xl bg-gradient-to-r from-cyan-950/50 via-slate-900/90 to-purple-950/40 border border-cyan-500/35 space-y-2.5 flex-shrink-0">
          <div className="flex flex-col sm:flex-row sm:items-center justify-between gap-3">
            <div className="flex items-start gap-2.5 text-xs text-slate-200">
              <ShieldCheck className="w-4 h-4 text-cyan-400 flex-shrink-0 mt-0.5" />
              <div>
                <div className="font-semibold text-white">{t('extensionSnippetModal.bannerText')}</div>
                <div className="text-[11px] text-slate-400">{t('extensionSnippetModal.exportHint')}</div>
              </div>
            </div>
            <button
              type="button"
              onClick={handleExportExtension}
              disabled={exporting}
              className="px-3.5 py-2 rounded-xl bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 shadow-glow-cyan/25 transition-all cursor-pointer disabled:opacity-60 shrink-0"
            >
              {exporting ? (
                <RefreshCw className="w-3.5 h-3.5 animate-spin" />
              ) : (
                <FolderDown className="w-3.5 h-3.5" />
              )}
              <span>{exporting ? t('extensionSnippetModal.exportingBtn') : t('extensionSnippetModal.exportBtn')}</span>
            </button>
          </div>

          {exportError && (
            <div className="p-2 rounded-lg bg-rose-950/60 border border-rose-500/40 text-rose-200 text-[11px] flex items-center gap-2">
              <AlertCircle className="w-3.5 h-3.5 text-rose-400 shrink-0" />
              <span>{exportError}</span>
            </div>
          )}

          {exportResult && (
            <div className="p-2.5 rounded-lg bg-emerald-950/40 border border-emerald-500/35 text-[11px] space-y-1.5">
              <div className="flex items-center gap-1.5 text-emerald-300 font-semibold">
                <CheckCircle2 className="w-3.5 h-3.5 text-emerald-400 shrink-0" />
                <span>
                  {t('extensionSnippetModal.exportSuccess', {
                    version: exportResult.version,
                    count: exportResult.files_written,
                  })}
                </span>
              </div>
              <div className="grid grid-cols-1 gap-1.5">
                <div className="flex items-center justify-between gap-2 bg-slate-950/70 px-2.5 py-1 rounded border border-slate-800">
                  <span className="text-slate-400 truncate">
                    <strong className="text-cyan-300">{t('extensionSnippetModal.chromeFolderLabel')}</strong>{' '}
                    <code className="font-mono text-slate-200">{exportResult.chrome_dir}</code>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyText('chrome', exportResult.chrome_dir)}
                    className="text-cyan-300 hover:text-white px-2 py-0.5 rounded bg-slate-800 text-[10px] shrink-0 cursor-pointer flex items-center gap-1"
                  >
                    {copiedTarget === 'chrome' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedTarget === 'chrome' ? t('extensionSnippetModal.btnCopied') : t('extensionSnippetModal.btnCopy')}</span>
                  </button>
                </div>
                <div className="flex items-center justify-between gap-2 bg-slate-950/70 px-2.5 py-1 rounded border border-slate-800">
                  <span className="text-slate-400 truncate">
                    <strong className="text-amber-300">{t('extensionSnippetModal.firefoxFolderLabel')}</strong>{' '}
                    <code className="font-mono text-slate-200">{exportResult.firefox_dir}\manifest.json</code>
                  </span>
                  <button
                    type="button"
                    onClick={() => handleCopyText('firefox', `${exportResult.firefox_dir}\\manifest.json`)}
                    className="text-amber-300 hover:text-white px-2 py-0.5 rounded bg-slate-800 text-[10px] shrink-0 cursor-pointer flex items-center gap-1"
                  >
                    {copiedTarget === 'firefox' ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    <span>{copiedTarget === 'firefox' ? t('extensionSnippetModal.btnCopied') : t('extensionSnippetModal.btnCopy')}</span>
                  </button>
                </div>
              </div>
            </div>
          )}
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center justify-between border-b border-slate-800 mb-3 flex-shrink-0">
          <div className="flex gap-1 overflow-x-auto">
            <button
              onClick={() => setActiveTab('quick')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-t-lg transition-colors flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'quick'
                  ? 'bg-slate-800 text-cyan-400 border-t border-l border-r border-slate-700'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Globe className="w-3.5 h-3.5" />
              <span>{t('extensionSnippetModal.tabQuick')}</span>
            </button>
            <button
              onClick={() => setActiveTab('background')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-t-lg transition-colors flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'background'
                  ? 'bg-slate-800 text-cyan-400 border-t border-l border-r border-slate-700'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Code className="w-3.5 h-3.5" />
              <span>{t('extensionSnippetModal.tabBackground')}</span>
            </button>
            <button
              onClick={() => setActiveTab('manifest')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-t-lg transition-colors flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'manifest'
                  ? 'bg-slate-800 text-cyan-400 border-t border-l border-r border-slate-700'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Code className="w-3.5 h-3.5" />
              <span>{t('extensionSnippetModal.tabManifest')}</span>
            </button>
            <button
              onClick={() => setActiveTab('popup')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-t-lg transition-colors flex items-center gap-1.5 cursor-pointer ${
                activeTab === 'popup'
                  ? 'bg-slate-800 text-cyan-400 border-t border-l border-r border-slate-700'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Code className="w-3.5 h-3.5" />
              <span>{t('extensionSnippetModal.tabPopup')}</span>
            </button>
          </div>

          {activeTab !== 'quick' && (
            <button
              onClick={handleCopyCode}
              className="flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 transition-colors mb-1 cursor-pointer"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-cyan-400" />}
              <span>{copied ? t('extensionSnippetModal.btnCopied') : t('extensionSnippetModal.btnCopy')}</span>
            </button>
          )}
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto">
          {activeTab === 'quick' ? (
            <div className="space-y-3 text-xs pr-1">
              <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2">
                <div className="flex items-center gap-2 text-cyan-400 font-semibold">
                  <Chrome className="w-4 h-4 text-cyan-400" />
                  <span>Google Chrome / Brave / Edge</span>
                </div>
                <ol className="list-decimal list-inside space-y-1.5 text-slate-300 leading-relaxed pl-1">
                  <li>{t('extensionSnippetModal.step1Desc')}</li>
                  <li>{t('extensionSnippetModal.step2Desc')}</li>
                  <li>{t('extensionSnippetModal.step3Desc')}</li>
                </ol>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2">
                <div className="flex items-center gap-2 text-amber-400 font-semibold">
                  <Flame className="w-4 h-4 text-amber-400" />
                  <span>Mozilla Firefox</span>
                </div>
                <ol className="list-decimal list-inside space-y-1.5 text-slate-300 leading-relaxed pl-1">
                  <li>{t('extensionSnippetModal.firefoxStep1')}</li>
                  <li>{t('extensionSnippetModal.firefoxStep2')}</li>
                  <li>{t('extensionSnippetModal.firefoxStep3')}</li>
                </ol>
              </div>

              <div className="p-3 rounded-xl bg-purple-950/20 border border-purple-500/30 flex items-center justify-between text-purple-200 gap-2">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-purple-400 shrink-0" />
                  <span>{t('extensionSnippetModal.guidePrompt')}</span>
                </div>
                {onOpenGuide && (
                  <button
                    onClick={() => {
                      onClose();
                      onOpenGuide();
                    }}
                    className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold shadow-glow-accent transition-all cursor-pointer shrink-0"
                  >
                    <span>{t('extensionSnippetModal.viewGuide')}</span>
                    <ExternalLink className="w-3.5 h-3.5" />
                  </button>
                )}
              </div>
            </div>
          ) : (
            <div className="bg-[#05080E] p-3 rounded-xl border border-slate-800/80">
              <pre className="text-[11px] font-mono text-cyan-200/90 whitespace-pre leading-relaxed select-all">
                {getCode()}
              </pre>
            </div>
          )}
        </div>

        {/* Modal Footer */}
        <div className="mt-4 pt-3 border-t border-slate-800 flex justify-between items-center flex-shrink-0">
          <span className="text-[11px] text-slate-500 font-mono">
            {t('extensionSnippetModal.listeningPort', { port: serverPort })}
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium text-xs transition-colors cursor-pointer"
          >
            {t('extensionSnippetModal.btnClose')}
          </button>
        </div>
      </div>
    </div>
  );
};
