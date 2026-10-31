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
} from 'lucide-react';
import { useI18n } from '../../lib/i18n';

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
  const [pathCopied, setPathCopied] = useState(false);

  const manifestJson = `{
  "manifest_version": 3,
  "name": "Hyper Download Manager Connector",
  "version": "1.0",
  "description": "Envoie les téléchargements vers Hyper Download Manager",
  "permissions": ["contextMenus", "storage", "notifications"],
  "host_permissions": ["http://127.0.0.1/*"],
  "background": {
    "service_worker": "background.js"
  },
  "action": {
    "default_popup": "popup.html",
    "default_icon": {
      "48": "icons/icon-48.png",
      "128": "icons/icon-128.png"
    }
  },
  "icons": {
    "48": "icons/icon-48.png",
    "128": "icons/icon-128.png"
  }
}`;

  const backgroundJs = `// background.js - Hyper Download Manager Browser Bridge
const DEFAULT_PORT = ${serverPort};
const DEFAULT_TOKEN = "${serverToken}";

chrome.runtime.onInstalled.addListener(() => {
  // Clic droit : actif à tout moment pour le téléchargement sur demande
  chrome.contextMenus.create({
    id: "hdm-capture-link",
    title: "⚡ Télécharger avec Hyper DM",
    contexts: ["link", "video", "audio", "image", "selection", "page"]
  });

  // Booléen d'interception automatique (par défaut: false = sur demande)
  chrome.storage.local.get(['hdm_auto_intercept'], (res) => {
    if (res.hdm_auto_intercept === undefined) {
      chrome.storage.local.set({ hdm_auto_intercept: false });
    }
  });
});

// Interception automatique si et seulement si la case est cochée
if (chrome.downloads && chrome.downloads.onCreated) {
  chrome.downloads.onCreated.addListener(async (downloadItem) => {
    const stored = await chrome.storage.local.get(['hdm_auto_intercept']);
    if (!stored.hdm_auto_intercept) {
      return; // Case décochée : le navigateur télécharge normalement
    }

    const downloadUrl = downloadItem.finalUrl || downloadItem.url;
    if (!downloadUrl || downloadUrl.startsWith('blob:') || downloadUrl.startsWith('data:')) return;

    chrome.downloads.cancel(downloadItem.id, () => {
      chrome.downloads.erase({ id: downloadItem.id }, () => {});
    });

    sendUrlToHyperDM(downloadUrl, downloadItem.referrer);
  });
}

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'hdm-capture-link') {
    const targetUrl = info.linkUrl || info.srcUrl || info.pageUrl || tab?.url;
    if (targetUrl) sendUrlToHyperDM(targetUrl, info.pageUrl || tab?.url);
  }
});

async function sendUrlToHyperDM(url, referer) {
  const items = await chrome.storage.local.get({ hdm_port: DEFAULT_PORT, hdm_token: DEFAULT_TOKEN });
  try {
    const res = await fetch(\`http://127.0.0.1:\${items.hdm_port}/download\`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": \`Bearer \${items.hdm_token}\`
      },
      body: JSON.stringify({ url, referer, auto_start: true })
    });
    if (res.ok) {
      chrome.notifications?.create({
        type: "basic",
        iconUrl: "icons/icon-48.png",
        title: "Hyper Download Manager",
        message: "Téléchargement transmis avec succès au moteur !"
      });
    }
  } catch (err) {
    console.error("[Hyper DM] Erreur transmission :", err);
  }
}`;

  const popupJs = `// popup.js - État de connexion & Configuration du Jeton
document.addEventListener("DOMContentLoaded", async () => {
  const portInput = document.getElementById("port");
  const tokenInput = document.getElementById("token");
  const statusBadge = document.getElementById("status");

  chrome.storage.local.get({ hdm_port: ${serverPort}, hdm_token: "${serverToken}" }, (items) => {
    portInput.value = items.hdm_port;
    tokenInput.value = items.hdm_token;
    checkStatus(items.hdm_port);
  });

  async function checkStatus(port) {
    try {
      const res = await fetch(\`http://127.0.0.1:\${port}/status\`);
      if (res.ok) {
        statusBadge.textContent = "● Connecté au moteur";
        statusBadge.className = "connected";
      } else {
        throw new Error();
      }
    } catch {
      statusBadge.textContent = "○ Serveur non joignable";
      statusBadge.className = "disconnected";
    }
  }
});`;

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

  const handleCopyFolder = () => {
    navigator.clipboard.writeText("browser-extension");
    setPathCopied(true);
    setTimeout(() => setPathCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm select-none">
      <div className="glass-card w-full max-w-2xl rounded-2xl border border-slate-700/80 shadow-2xl p-6 relative animate-in fade-in zoom-in-95 duration-200 flex flex-col max-h-[90vh]">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800/60 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        {/* Modal Header */}
        <div className="flex items-center gap-3 mb-4 flex-shrink-0">
          <div className="p-2.5 rounded-xl gradient-accent shadow-glow-accent">
            <Puzzle className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">{t('extensionSnippetModal.title')}</h2>
            <p className="text-xs text-slate-400">
              {t('extensionSnippetModal.subtitle')}
            </p>
          </div>
        </div>

        {/* Security & Location banner */}
        <div className="mb-4 p-3 rounded-xl bg-cyan-950/30 border border-cyan-500/30 flex items-center justify-between gap-3 text-xs flex-shrink-0">
          <div className="flex items-center gap-2 text-cyan-300">
            <ShieldCheck className="w-4 h-4 text-cyan-400 flex-shrink-0" />
            <span>
              {t('extensionSnippetModal.bannerText')}{' '}
              <strong className="text-white font-mono bg-cyan-900/50 px-1.5 py-0.5 rounded border border-cyan-500/40">
                browser-extension/
              </strong>
            </span>
          </div>
          <button
            onClick={handleCopyFolder}
            className="flex items-center gap-1 px-2.5 py-1 rounded bg-cyan-500/20 hover:bg-cyan-500/30 text-cyan-300 border border-cyan-500/40 text-[11px] font-medium transition-colors"
          >
            {pathCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
            <span>{pathCopied ? t('extensionSnippetModal.btnCopied') : t('extensionSnippetModal.btnCopy')}</span>
          </button>
        </div>

        {/* Navigation Tabs */}
        <div className="flex items-center justify-between border-b border-slate-800 mb-3 flex-shrink-0">
          <div className="flex gap-1">
            <button
              onClick={() => setActiveTab('quick')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-t-lg transition-colors flex items-center gap-1.5 ${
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
              className={`px-3 py-1.5 text-xs font-semibold rounded-t-lg transition-colors flex items-center gap-1.5 ${
                activeTab === 'background'
                  ? 'bg-slate-800 text-cyan-400 border-t border-l border-r border-slate-700'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Code className="w-3.5 h-3.5" />
              <span>background.js</span>
            </button>
            <button
              onClick={() => setActiveTab('manifest')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-t-lg transition-colors flex items-center gap-1.5 ${
                activeTab === 'manifest'
                  ? 'bg-slate-800 text-cyan-400 border-t border-l border-r border-slate-700'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Code className="w-3.5 h-3.5" />
              <span>manifest.json</span>
            </button>
            <button
              onClick={() => setActiveTab('popup')}
              className={`px-3 py-1.5 text-xs font-semibold rounded-t-lg transition-colors flex items-center gap-1.5 ${
                activeTab === 'popup'
                  ? 'bg-slate-800 text-cyan-400 border-t border-l border-r border-slate-700'
                  : 'text-slate-400 hover:text-slate-200'
              }`}
            >
              <Code className="w-3.5 h-3.5" />
              <span>popup.js</span>
            </button>
          </div>

          {activeTab !== 'quick' && (
            <button
              onClick={handleCopyCode}
              className="flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 transition-colors mb-1"
            >
              {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-cyan-400" />}
              <span>{copied ? t('extensionSnippetModal.btnCopied') : t('extensionSnippetModal.btnCopy')}</span>
            </button>
          )}
        </div>

        {/* Tab Content */}
        <div className="flex-1 overflow-y-auto">
          {activeTab === 'quick' ? (
            <div className="space-y-4 text-xs pr-1">
              <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2">
                <div className="flex items-center gap-2 text-cyan-400 font-semibold">
                  <Chrome className="w-4 h-4 text-cyan-400" />
                  <span>Google Chrome / Brave / Edge (Navigateurs Chromium)</span>
                </div>
                <ol className="list-decimal list-inside space-y-1.5 text-slate-300 leading-relaxed pl-1">
                  <li>
                    Ouvrez <code className="text-cyan-300 font-mono bg-slate-950 px-1 py-0.5 rounded">chrome://extensions</code> ou{' '}
                    <code className="text-cyan-300 font-mono bg-slate-950 px-1 py-0.5 rounded">edge://extensions</code>
                  </li>
                  <li>Activez le <strong>« Mode développeur »</strong> (en haut à droite sous Chrome, à gauche sous Edge).</li>
                  <li>
                    Cliquez sur <strong>« Charger l'extension non empaquetée »</strong> et sélectionnez le dossier{' '}
                    <code className="text-cyan-300 font-mono">browser-extension</code> du projet.
                  </li>
                </ol>
              </div>

              <div className="p-3.5 rounded-xl bg-slate-900/90 border border-slate-800 space-y-2">
                <div className="flex items-center gap-2 text-amber-400 font-semibold">
                  <Flame className="w-4 h-4 text-amber-400" />
                  <span>Mozilla Firefox</span>
                </div>
                <ol className="list-decimal list-inside space-y-1.5 text-slate-300 leading-relaxed pl-1">
                  <li>
                    Ouvrez{' '}
                    <code className="text-amber-300 font-mono bg-slate-950 px-1 py-0.5 rounded">
                      about:debugging#/runtime/this-firefox
                    </code>
                  </li>
                  <li>
                    Cliquez sur <strong>« Charger un module temporaire... »</strong>.
                  </li>
                  <li>
                    Sélectionnez le fichier <code className="text-amber-300 font-mono">browser-extension/manifest.json</code>.
                  </li>
                </ol>
              </div>

              <div className="p-3 rounded-xl bg-purple-950/20 border border-purple-500/30 flex items-center justify-between text-purple-200">
                <div className="flex items-center gap-2">
                  <BookOpen className="w-4 h-4 text-purple-400" />
                  <span>Consultez le guide visuel complet avec captures et simulateur dans l'app.</span>
                </div>
                {onOpenGuide && (
                  <button
                    onClick={() => {
                      onClose();
                      onOpenGuide();
                    }}
                    className="flex items-center gap-1.5 px-3 py-1 rounded-lg bg-purple-600 hover:bg-purple-500 text-white text-xs font-semibold shadow-glow-accent transition-all"
                  >
                    <span>Voir le guide</span>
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
            Écoute : 127.0.0.1:{serverPort}
          </span>
          <button
            onClick={onClose}
            className="px-4 py-2 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-medium text-xs transition-colors"
          >
            Fermer
          </button>
        </div>
      </div>
    </div>
  );
};
