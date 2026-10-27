import React, { useState } from 'react';
import { X, Copy, Check, Code, Puzzle, ShieldCheck } from 'lucide-react';

interface ExtensionSnippetModalProps {
  isOpen: boolean;
  onClose: () => void;
  serverPort: number;
  serverToken: string;
}

export const ExtensionSnippetModal: React.FC<ExtensionSnippetModalProps> = ({
  isOpen,
  onClose,
  serverPort,
  serverToken,
}) => {
  if (!isOpen) return null;

  const [activeTab, setActiveTab] = useState<'manifest' | 'background'>('background');
  const [copied, setCopied] = useState(false);

  const manifestJson = `{
  "manifest_version": 3,
  "name": "Hyper Download Manager Connector",
  "version": "1.0",
  "description": "Envoie les téléchargements vers Hyper Download Manager",
  "permissions": ["contextMenus", "downloads"],
  "background": {
    "service_worker": "background.js"
  }
}`;

  const backgroundJs = `// background.js - Hyper Download Manager Browser Bridge
const HDM_PORT = ${serverPort};
const HDM_TOKEN = "${serverToken}";

chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: "send-to-hdm",
    title: "Télécharger avec Hyper DM",
    contexts: ["link", "video", "audio", "image"]
  });
});

chrome.contextMenus.onClicked.addListener(async (info) => {
  const targetUrl = info.linkUrl || info.srcUrl;
  if (!targetUrl) return;

  try {
    const response = await fetch(\`http://127.0.0.1:\${HDM_PORT}/download\`, {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": \`Bearer \${HDM_TOKEN}\`
      },
      body: JSON.stringify({
        url: targetUrl,
        auto_start: true
      })
    });

    const data = await response.json();
    if (response.ok) {
      console.log("[Hyper DM] Téléchargement capturé avec succès:", data.id);
    } else {
      console.error("[Hyper DM] Échec:", data.message);
    }
  } catch (err) {
    console.error("[Hyper DM] Impossible de joindre le serveur local:", err);
  }
});`;

  const codeToShow = activeTab === 'manifest' ? manifestJson : backgroundJs;

  const handleCopy = () => {
    navigator.clipboard.writeText(codeToShow);
    setCopied(true);
    setTimeout(() => setCopied(false), 2000);
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm select-none">
      <div className="glass-card w-full max-w-2xl rounded-2xl border border-slate-700/80 shadow-2xl p-6 relative animate-in fade-in zoom-in-95 duration-200">
        <button
          onClick={onClose}
          className="absolute top-5 right-5 text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800/60 transition-colors"
        >
          <X className="w-5 h-5" />
        </button>

        <div className="flex items-center gap-3 mb-4">
          <div className="p-2.5 rounded-xl gradient-accent shadow-glow-accent">
            <Puzzle className="w-5 h-5 text-white" />
          </div>
          <div>
            <h2 className="text-base font-bold text-white">Intégration Extension Navigateur</h2>
            <p className="text-xs text-slate-400">
              Capturez les téléchargements d'un clic droit dans Chrome ou Firefox
            </p>
          </div>
        </div>

        {/* Security badge */}
        <div className="mb-4 p-2.5 rounded-lg bg-cyan-950/30 border border-cyan-500/30 text-cyan-300 text-xs flex items-center gap-2">
          <ShieldCheck className="w-4 h-4 flex-shrink-0 text-cyan-400" />
          <span>
            Le serveur écoute strictement sur <strong>127.0.0.1:{serverPort}</strong> et requiert le jeton Bearer généré.
          </span>
        </div>

        {/* Code tabs */}
        <div className="flex items-center justify-between border-b border-slate-800 mb-3">
          <div className="flex gap-2">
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
          </div>

          <button
            onClick={handleCopy}
            className="flex items-center gap-1.5 px-3 py-1 rounded-md text-xs font-medium text-slate-200 bg-slate-800 hover:bg-slate-700 border border-slate-700 transition-colors mb-1"
          >
            {copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5 text-cyan-400" />}
            <span>{copied ? 'Copié dans le presse-papiers !' : 'Copier le code'}</span>
          </button>
        </div>

        {/* Code area */}
        <div className="bg-[#05080E] p-3 rounded-xl border border-slate-800/80 max-h-72 overflow-y-auto">
          <pre className="text-[11px] font-mono text-cyan-200/90 whitespace-pre leading-relaxed select-all">
            {codeToShow}
          </pre>
        </div>

        <div className="mt-5 pt-3 border-t border-slate-800 flex justify-end">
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
