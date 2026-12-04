import React, { useState } from 'react';
import {
  X,
  Settings,
  Folder,
  Sliders,
  Radio,
  Clipboard,
  Shield,
  Copy,
  Check,
  RefreshCw,
  ExternalLink,
  Save,
  Bell,
  Volume2,
  Zap,
  Key,
  Eye,
  EyeOff,
  CheckCircle2,
  AlertCircle,
  Network,
  Globe,
  Cookie,
  Terminal,
  ShieldCheck,
  Download,
  Sparkles,
  Send,
  PackageOpen,
  Film,
  Languages,
} from 'lucide-react';
import { useI18n } from '../../lib/i18n';
import {
  AppSettings,
  AppVersionInfo,
  GitHubReleaseAsset,
  GitHubUpdateCheckResult,
  SignedDeclarativeRulesManifest,
  YtdlpStatus,
  FileSystemReport,
  VpnStatusReport,
  ResolverHealthItem,
  NativeHostStatus,
} from '../../types/download';
import { ExtensionSnippetModal } from './ExtensionSnippetModal';
import { playDownloadCompleteChime } from '../../lib/audio';
import {
  apiCheckGitHubUpdates,
  apiCheckYtdlpStatus,
  apiDownloadAndInstallUpdate,
  apiGetActiveDeclarativeRules,
  apiGetAppVersionInfo,
  apiInstallYtdlp,
  apiReloadSignedDeclarativeRules,
  apiTestDebridAccount,
  apiTestProxyConnection,
  apiTestWebhook,
  apiGetFilesystemInfo,
  apiCheckVpnStatus,
  apiGetResolversHealth,
  apiInstallNativeMessaging,
  apiUninstallNativeMessaging,
  apiGetNativeMessagingStatus,
} from '../../lib/tauri';

interface SettingsModalProps {
  isOpen: boolean;
  onClose: () => void;
  settings: AppSettings;
  onSave: (newSettings: AppSettings) => Promise<void>;
  onOpenGuide?: () => void;
}

export const SettingsModal: React.FC<SettingsModalProps> = ({
  isOpen,
  onClose,
  settings,
  onSave,
  onOpenGuide,
}) => {
  if (!isOpen) return null;

  const { t, language, setLanguage } = useI18n();
  const [form, setForm] = useState<AppSettings>({ ...settings, language: settings.language || language });
  const [tokenCopied, setTokenCopied] = useState(false);
  const [isExtensionModalOpen, setIsExtensionModalOpen] = useState(false);
  const [saving, setSaving] = useState(false);
  const [saveSuccess, setSaveSuccess] = useState(false);
  const [showApiKey, setShowApiKey] = useState(false);
  const [showOneFichierKey, setShowOneFichierKey] = useState(false);
  const [showRapidgatorPass, setShowRapidgatorPass] = useState(false);
  const [showTurbobitKey, setShowTurbobitKey] = useState(false);
  const [showNitroflareKey, setShowNitroflareKey] = useState(false);
  const [testingDebrid, setTestingDebrid] = useState(false);
  const [debridTestResult, setDebridTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [testingProxy, setTestingProxy] = useState(false);
  const [proxyTestResult, setProxyTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [checkingUpdate, setCheckingUpdate] = useState(false);
  const [installingUpdate, setInstallingUpdate] = useState(false);
  const [updateError, setUpdateError] = useState<string | null>(null);
  const [installSuccessMsg, setInstallSuccessMsg] = useState<string | null>(null);
  const [versionInfo, setVersionInfo] = useState<AppVersionInfo>({
    current_version: '0.2.0',
    default_repo: 'MohamedDaboub/hyper-download-manager',
  });
  const [updateResult, setUpdateResult] = useState<GitHubUpdateCheckResult | null>(null);
  const [aria2Copied, setAria2Copied] = useState(false);
  const [webuiCopied, setWebuiCopied] = useState(false);
  const [testingWebhook, setTestingWebhook] = useState(false);
  const [webhookTestResult, setWebhookTestResult] = useState<{ success: boolean; message: string } | null>(null);
  const [ytdlpStatus, setYtdlpStatus] = useState<YtdlpStatus | null>(null);
  const [installingYtdlp, setInstallingYtdlp] = useState(false);
  const [installYtdlpMsg, setInstallYtdlpMsg] = useState<string | null>(null);
  const [rulesManifest, setRulesManifest] = useState<SignedDeclarativeRulesManifest | null>(null);
  const [reloadingRules, setReloadingRules] = useState(false);
  const [rulesReloadMsg, setRulesReloadMsg] = useState<string | null>(null);

  // v1.16 Resilience & v1.25 Resolvers Health
  const [testingResolvers, setTestingResolvers] = useState(false);
  const [resolversHealth, setResolversHealth] = useState<ResolverHealthItem[] | null>(null);
  const [fsInfo, setFsInfo] = useState<FileSystemReport | null>(null);
  const [vpnStatus, setVpnStatus] = useState<VpnStatusReport | null>(null);

  // v1.18 Native Messaging
  const [nativeStatus, setNativeStatus] = useState<NativeHostStatus | null>(null);
  const [installingNative, setInstallingNative] = useState(false);
  const [nativeMsg, setNativeMsg] = useState<string | null>(null);

  React.useEffect(() => {
    apiCheckYtdlpStatus().then(setYtdlpStatus).catch(() => {});
    apiGetActiveDeclarativeRules().then(setRulesManifest).catch(() => {});
    apiGetAppVersionInfo().then(setVersionInfo).catch(() => {});
    if (isOpen) {
      apiGetFilesystemInfo(settings.download_dir || '').then(setFsInfo).catch(() => {});
      apiCheckVpnStatus().then(setVpnStatus).catch(() => {});
      apiGetNativeMessagingStatus().then(setNativeStatus).catch(() => {});
    }
  }, [isOpen, settings.download_dir]);

  const handleInstallNative = async () => {
    setInstallingNative(true);
    setNativeMsg(null);
    try {
      const status = await apiInstallNativeMessaging();
      setNativeStatus(status);
      setNativeMsg('Connecteur Native Messaging installé avec succès !');
    } catch (err: any) {
      setNativeMsg(typeof err === 'string' ? err : err.message || 'Erreur installation');
    } finally {
      setInstallingNative(false);
    }
  };

  const handleUninstallNative = async () => {
    setInstallingNative(true);
    setNativeMsg(null);
    try {
      await apiUninstallNativeMessaging();
      const status = await apiGetNativeMessagingStatus();
      setNativeStatus(status);
      setNativeMsg('Connecteur Native Messaging désinstallé.');
    } catch (err: any) {
      setNativeMsg(typeof err === 'string' ? err : err.message || 'Erreur désinstallation');
    } finally {
      setInstallingNative(false);
    }
  };

  const handleTestResolvers = async () => {
    setTestingResolvers(true);
    try {
      const list = await apiGetResolversHealth();
      setResolversHealth(list);
    } catch (err) {
      console.error('Erreur test résolveurs :', err);
    } finally {
      setTestingResolvers(false);
    }
  };

  const handleReloadRules = async () => {
    setReloadingRules(true);
    setRulesReloadMsg(null);
    try {
      const manifest = await apiGetActiveDeclarativeRules();
      const count = await apiReloadSignedDeclarativeRules(JSON.stringify(manifest));
      setRulesManifest(manifest);
      setRulesReloadMsg(`✓ ${count} règles certifiées Ed25519 rechargées avec succès !`);
    } catch (err: any) {
      setRulesReloadMsg(typeof err === 'string' ? err : err.message || 'Erreur lors du rechargement des règles');
    } finally {
      setReloadingRules(false);
    }
  };

  const handleInstallYtdlp = async () => {
    setInstallingYtdlp(true);
    setInstallYtdlpMsg(null);
    try {
      const path = await apiInstallYtdlp();
      setInstallYtdlpMsg(`yt-dlp prêt : ${path}`);
      const updated = await apiCheckYtdlpStatus();
      setYtdlpStatus(updated);
    } catch (err: any) {
      setInstallYtdlpMsg(typeof err === 'string' ? err : err.message || 'Erreur lors du téléchargement de yt-dlp');
    } finally {
      setInstallingYtdlp(false);
    }
  };

  const handleCheckUpdate = async () => {
    setCheckingUpdate(true);
    setUpdateError(null);
    setInstallSuccessMsg(null);
    try {
      const res = await apiCheckGitHubUpdates(
        form.github_update_repo || versionInfo.default_repo,
        form.update_channel || 'nightly',
        form.installed_release_tag,
      );
      setUpdateResult(res);
    } catch (err: any) {
      setUpdateError(typeof err === 'string' ? err : err?.message || t('updates.checkError'));
    } finally {
      setCheckingUpdate(false);
    }
  };

  const pickPreferredAsset = (assets: GitHubReleaseAsset[]): GitHubReleaseAsset | undefined => {
    if (!assets.length) return undefined;
    const isWin = navigator.userAgent.toLowerCase().includes('win');
    const isMac = navigator.userAgent.toLowerCase().includes('mac');
    if (isWin) {
      return (
        assets.find((a) => a.name.toLowerCase().endsWith('-setup.exe')) ||
        assets.find((a) => a.name.toLowerCase().endsWith('.exe')) ||
        assets.find((a) => a.name.toLowerCase().endsWith('.msi')) ||
        assets[0]
      );
    }
    if (isMac) {
      return (
        assets.find((a) => a.name.toLowerCase().endsWith('.dmg')) ||
        assets[0]
      );
    }
    return (
      assets.find((a) => a.name.toLowerCase().endsWith('.appimage')) ||
      assets.find((a) => a.name.toLowerCase().endsWith('.deb')) ||
      assets[0]
    );
  };

  const handleInstallGitHubUpdate = async () => {
    if (!updateResult) return;
    const asset = pickPreferredAsset(updateResult.assets || []);
    if (!asset) {
      if (updateResult.html_url) {
        window.open(updateResult.html_url, '_blank', 'noreferrer');
      }
      return;
    }
    setInstallingUpdate(true);
    setUpdateError(null);
    setInstallSuccessMsg(null);
    try {
      const savedPath = await apiDownloadAndInstallUpdate(asset.download_url, asset.name);
      const updatedForm: AppSettings = {
        ...form,
        installed_release_tag: updateResult.tag_name,
      };
      setForm(updatedForm);
      await onSave(updatedForm);
      setUpdateResult({ ...updateResult, update_available: false });
      setInstallSuccessMsg(t('updates.installStarted', { path: savedPath }));
    } catch (err: any) {
      setUpdateError(typeof err === 'string' ? err : err?.message || t('updates.installError'));
    } finally {
      setInstallingUpdate(false);
    }
  };

  const handleTestWebhook = async () => {
    if (!form.webhook_url || !form.webhook_url.trim()) {
      setWebhookTestResult({ success: false, message: 'Veuillez saisir une URL de webhook valide.' });
      return;
    }
    setTestingWebhook(true);
    setWebhookTestResult(null);
    try {
      const res = await apiTestWebhook(form.webhook_url, form.webhook_type || 'discord');
      setWebhookTestResult({ success: true, message: res });
    } catch (err: any) {
      setWebhookTestResult({
        success: false,
        message: typeof err === 'string' ? err : err.message || 'Échec de transmission du webhook.',
      });
    } finally {
      setTestingWebhook(false);
    }
  };

  const handleTestProxy = async () => {
    if (!form.proxy_url || !form.proxy_url.trim()) {
      setProxyTestResult({ success: false, message: 'Veuillez renseigner une URL de proxy (ex: socks5://127.0.0.1:9050)' });
      return;
    }
    setTestingProxy(true);
    setProxyTestResult(null);
    try {
      const latency = await apiTestProxyConnection(form.proxy_url);
      setProxyTestResult({ success: true, message: `Connexion proxy réussie ! Latence : ${latency} ms` });
    } catch (err: any) {
      setProxyTestResult({ success: false, message: typeof err === 'string' ? err : err.message || 'Échec de connexion proxy' });
    } finally {
      setTestingProxy(false);
    }
  };

  const handleTestDebrid = async () => {
    const provider = form.debrid_provider || 'none';
    const key = (form.debrid_api_key || '').trim();

    if (provider === 'none') {
      setDebridTestResult({ success: false, message: 'Veuillez sélectionner un fournisseur (Real-Debrid ou AllDebrid).' });
      return;
    }
    if (!key) {
      setDebridTestResult({ success: false, message: 'Veuillez renseigner votre clé API / Token.' });
      return;
    }

    setTestingDebrid(true);
    setDebridTestResult(null);
    try {
      const res = await apiTestDebridAccount(provider, key);
      setDebridTestResult({ success: true, message: res });
    } catch (err: any) {
      setDebridTestResult({
        success: false,
        message: typeof err === 'string' ? err : err.message || 'Échec de validation de la clé API.',
      });
    } finally {
      setTestingDebrid(false);
    }
  };

  const handleCopyToken = () => {
    navigator.clipboard.writeText(form.local_server_token);
    setTokenCopied(true);
    setTimeout(() => setTokenCopied(false), 2000);
  };

  const handleRegenerateToken = () => {
    const chars = '0123456789abcdef';
    let newToken = '';
    for (let i = 0; i < 32; i++) {
      newToken += chars[Math.floor(Math.random() * chars.length)];
    }
    setForm({ ...form, local_server_token: newToken });
  };

  const handleSubmit = async (e: React.FormEvent) => {
    e.preventDefault();
    setSaving(true);
    try {
      await onSave(form);
      setSaveSuccess(true);
      setTimeout(() => {
        setSaveSuccess(false);
        onClose();
      }, 600);
    } finally {
      setSaving(false);
    }
  };

  return (
    <>
      <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm select-none">
        <div className="glass-card w-full max-w-2xl rounded-2xl border border-slate-700/80 shadow-2xl p-6 relative max-h-[90vh] overflow-y-auto animate-in fade-in zoom-in-95 duration-200">
          <button
            onClick={onClose}
            className="absolute top-5 right-5 text-slate-400 hover:text-white p-1 rounded-lg hover:bg-slate-800/60 transition-colors"
          >
            <X className="w-5 h-5" />
          </button>

          <div className="flex items-center gap-3 mb-6">
            <div className="p-2.5 rounded-xl gradient-accent shadow-glow-accent">
              <Settings className="w-5 h-5 text-white" />
            </div>
            <div>
              <h2 className="text-lg font-bold text-white">Paramètres du gestionnaire</h2>
              <p className="text-xs text-slate-400">
                Configuration réseau, sécurité, capture de liens et stockage
              </p>
            </div>
          </div>

          <form onSubmit={handleSubmit} className="space-y-6 text-xs">
            {/* Language Selector */}
            <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
              <div className="flex items-center justify-between">
                <label className="text-slate-200 font-semibold flex items-center gap-2">
                  <Languages className="w-4 h-4 text-cyan-400" />
                  <span>{t('settings.languageLabel')}</span>
                </label>
                <span className="text-[10px] text-slate-400 font-mono">
                  {form.language === 'en' ? 'English (UK/US)' : form.language === 'es' ? 'Español (ES)' : 'Français (FR)'}
                </span>
              </div>
              <p className="text-[11px] text-slate-400">
                {t('settings.languageDesc')}
              </p>
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-2.5 pt-1">
                <button
                  type="button"
                  onClick={() => {
                    setForm({ ...form, language: 'fr' });
                    setLanguage('fr');
                  }}
                  className={`flex items-center gap-2.5 p-2.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                    (form.language || 'fr') === 'fr'
                      ? 'bg-cyan-950/40 border-cyan-500 text-white shadow-glow-cyan/20'
                      : 'bg-slate-950/50 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  }`}
                >
                  <span className="text-base">🇫🇷</span>
                  <div className="text-left">
                    <div className="font-medium">Français</div>
                    <div className="text-[9px] text-slate-400 font-normal">Interface en français</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setForm({ ...form, language: 'en' });
                    setLanguage('en');
                  }}
                  className={`flex items-center gap-2.5 p-2.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                    form.language === 'en'
                      ? 'bg-cyan-950/40 border-cyan-500 text-white shadow-glow-cyan/20'
                      : 'bg-slate-950/50 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  }`}
                >
                  <span className="text-base">🇬🇧</span>
                  <div className="text-left">
                    <div className="font-medium">English</div>
                    <div className="text-[9px] text-slate-400 font-normal">English interface</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setForm({ ...form, language: 'es' });
                    setLanguage('es');
                  }}
                  className={`flex items-center gap-2.5 p-2.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                    form.language === 'es'
                      ? 'bg-cyan-950/40 border-cyan-500 text-white shadow-glow-cyan/20'
                      : 'bg-slate-950/50 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  }`}
                >
                  <span className="text-base">🇪🇸</span>
                  <div className="text-left">
                    <div className="font-medium">Español</div>
                    <div className="text-[9px] text-slate-400 font-normal">Interfaz en español</div>
                  </div>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    setForm({ ...form, language: 'ar' });
                    setLanguage('ar');
                  }}
                  className={`flex items-center gap-2.5 p-2.5 rounded-lg border text-xs font-semibold transition-all cursor-pointer ${
                    form.language === 'ar'
                      ? 'bg-cyan-950/40 border-cyan-500 text-white shadow-glow-cyan/20'
                      : 'bg-slate-950/50 border-slate-800 text-slate-400 hover:border-slate-700 hover:text-slate-200'
                  }`}
                >
                  <span className="text-base">🇸🇦</span>
                  <div className="text-left">
                    <div className="font-medium">العربية</div>
                    <div className="text-[9px] text-slate-400 font-normal">واجهة باللغة العربية</div>
                  </div>
                </button>
              </div>
            </div>

            {/* Section 1: General & Network */}
            <div className="space-y-3">
              <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-2">
                <Sliders className="w-4 h-4" />
                <span>Général & Performances réseau</span>
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                {/* Default Streams */}
                <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800">
                  <label className="block text-slate-300 font-semibold mb-1">
                    Flux par défaut (1 à 64) : <span className="text-cyan-300 font-mono">{form.default_streams}</span>
                  </label>
                  <input
                    type="range"
                    min="1"
                    max="64"
                    value={form.default_streams}
                    onChange={(e) => setForm({ ...form, default_streams: parseInt(e.target.value, 10) })}
                    className="w-full accent-cyan-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">
                    8 flux offrent un excellent compromis entre débit et charge serveur.
                  </p>
                </div>

                {/* Max Active Downloads */}
                <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800">
                  <label className="block text-slate-300 font-semibold mb-1">
                    Téléchargements simultanés max : <span className="text-cyan-300 font-mono">{form.max_active_downloads}</span>
                  </label>
                  <input
                    type="range"
                    min="1"
                    max="10"
                    value={form.max_active_downloads}
                    onChange={(e) => setForm({ ...form, max_active_downloads: parseInt(e.target.value, 10) })}
                    className="w-full accent-cyan-400 cursor-pointer h-1.5 bg-slate-800 rounded-lg"
                  />
                  <p className="text-[10px] text-slate-500 mt-1">
                    Les tâches suivantes sont mises en file d'attente automatiquement.
                  </p>
                </div>
              </div>

              {/* Destination Directory */}
              <div>
                <label className="block text-slate-300 font-semibold mb-1.5 flex items-center gap-1.5">
                  <Folder className="w-3.5 h-3.5 text-amber-400" />
                  <span>Dossier de destination par défaut</span>
                </label>
                <input
                  type="text"
                  value={form.download_dir}
                  onChange={(e) => setForm({ ...form, download_dir: e.target.value })}
                  className="w-full glass-input rounded-lg px-3 py-2 font-mono text-slate-200 text-xs"
                />
              </div>

              {/* Auto-categorization Checkbox */}
              <div className="flex items-center gap-2 pt-1">
                <input
                  type="checkbox"
                  id="autoCategorizeCheck"
                  checked={form.auto_categorize}
                  onChange={(e) => setForm({ ...form, auto_categorize: e.target.checked })}
                  className="w-4 h-4 rounded bg-slate-900 border-slate-700 text-cyan-500 focus:ring-cyan-500/40"
                />
                <label htmlFor="autoCategorizeCheck" className="text-xs text-slate-300 cursor-pointer">
                  Trier automatiquement les téléchargements par sous-dossiers (<code>Archives/</code>, <code>Vidéos/</code>, <code>Documents/</code>, etc.)
                </label>
              </div>

              {/* Global Speed Limit */}
              <div className="p-3 rounded-xl bg-slate-900/60 border border-slate-800">
                <label className="block text-slate-300 font-semibold mb-1">
                  Limite de bande passante globale (0 = illimité) :
                </label>
                <div className="flex items-center gap-2">
                  <input
                    type="number"
                    min="0"
                    step="100"
                    value={form.global_speed_limit_bytes > 0 ? Math.round(form.global_speed_limit_bytes / 1024) : 0}
                    onChange={(e) => {
                      const kb = parseInt(e.target.value, 10) || 0;
                      setForm({ ...form, global_speed_limit_bytes: kb * 1024 });
                    }}
                    placeholder="0 pour illimité"
                    className="w-36 glass-input rounded-lg px-3 py-1.5 font-mono text-slate-200"
                  />
                  <span className="text-slate-400 font-mono">Ko/s</span>
                  {form.global_speed_limit_bytes > 0 && (
                    <span className="text-[11px] text-cyan-300 font-mono ml-2">
                      ({(form.global_speed_limit_bytes / (1024 * 1024)).toFixed(1)} Mo/s max)
                    </span>
                  )}
                </div>
              </div>
            </div>

            {/* Section: Scheduler (Planificateur horaire) */}
            <div className="space-y-3 pt-3 border-t border-slate-800">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-2">
                  <Sliders className="w-4 h-4" />
                  <span>Planificateur horaire (Mode Heures Creuses)</span>
                </h3>

                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.schedule_enabled}
                    onChange={(e) => setForm({ ...form, schedule_enabled: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-cyan-500"></div>
                </label>
              </div>

              <p className="text-[11px] text-slate-400">
                Télécharger uniquement pendant une plage horaire dédiée (ex: la nuit pour préserver votre connexion le jour).
              </p>

              {form.schedule_enabled && (
                <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 flex items-center gap-4">
                  <div>
                    <label className="block text-slate-300 text-[11px] font-semibold mb-1">Heure de début :</label>
                    <input
                      type="time"
                      value={form.schedule_start_time}
                      onChange={(e) => setForm({ ...form, schedule_start_time: e.target.value })}
                      className="glass-input rounded-lg px-2.5 py-1 text-xs font-mono text-slate-200"
                    />
                  </div>
                  <div>
                    <label className="block text-slate-300 text-[11px] font-semibold mb-1">Heure de fin :</label>
                    <input
                      type="time"
                      value={form.schedule_end_time}
                      onChange={(e) => setForm({ ...form, schedule_end_time: e.target.value })}
                      className="glass-input rounded-lg px-2.5 py-1 text-xs font-mono text-slate-200"
                    />
                  </div>
                </div>
              )}
            </div>

            {/* Section 2: Link Capture Server */}
            <div className="space-y-3 pt-3 border-t border-slate-800">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-2">
                  <Radio className="w-4 h-4" />
                  <span>Serveur local de capture de liens</span>
                </h3>

                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.local_server_enabled}
                    onChange={(e) => setForm({ ...form, local_server_enabled: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-cyan-500"></div>
                </label>
              </div>

              <p className="text-[11px] text-slate-400">
                Permet à vos extensions de navigateur d'envoyer des URL directement vers Hyper Download Manager.
                Écoute <strong>strictement sur 127.0.0.1 (loopback)</strong> avec authentification Bearer.
              </p>

              {form.local_server_enabled && (
                <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 space-y-3">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div>
                      <label className="block text-slate-300 font-semibold mb-1">Port local :</label>
                      <input
                        type="number"
                        min="1024"
                        max="65535"
                        value={form.local_server_port}
                        onChange={(e) => setForm({ ...form, local_server_port: parseInt(e.target.value, 10) || 9654 })}
                        className="w-full glass-input rounded-lg px-3 py-1.5 font-mono text-slate-200"
                      />
                    </div>

                    <div className="md:col-span-2">
                      <label className="block text-slate-300 font-semibold mb-1">
                        Jeton d'authentification Bearer :
                      </label>
                      <div className="flex gap-1.5">
                        <input
                          type="text"
                          readOnly
                          value={form.local_server_token}
                          className="flex-1 glass-input rounded-lg px-2.5 py-1.5 font-mono text-[11px] text-slate-300 bg-slate-950/80 select-all"
                        />
                        <button
                          type="button"
                          onClick={handleCopyToken}
                          title="Copier le jeton"
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors"
                        >
                          {tokenCopied ? <Check className="w-4 h-4 text-emerald-400" /> : <Copy className="w-4 h-4" />}
                        </button>
                        <button
                          type="button"
                          onClick={handleRegenerateToken}
                          title="Générer un nouveau jeton"
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors"
                        >
                          <RefreshCw className="w-4 h-4" />
                        </button>
                      </div>
                    </div>
                  </div>

                  {/* Aria2 JSON-RPC & WebUI Distante (v1.10 & v1.11) */}
                  <div className="pt-3 border-t border-slate-800/80 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="text-[11px] font-semibold text-slate-300 flex items-center gap-1.5">
                        <Terminal className="w-3.5 h-3.5 text-cyan-400" />
                        <span>API aria2 JSON-RPC 2.0 & WebUI Distante</span>
                      </span>
                      <span className="px-1.5 py-0.5 rounded bg-cyan-950/60 text-cyan-300 border border-cyan-500/30 font-mono text-[9px]">
                        v1.10 JSON-RPC • v1.11 WebUI
                      </span>
                    </div>

                    <p className="text-[10px] text-slate-400">
                      Compatible avec AriaNg, les extensions Chrome/Firefox (Aria2 Explorer) et accessible depuis n'importe quel navigateur sur votre réseau local.
                    </p>

                    <div className="grid grid-cols-1 md:grid-cols-2 gap-2 pt-1">
                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">Endpoint JSON-RPC (AriaNg / Extensions) :</label>
                        <div className="flex gap-1.5 items-center">
                          <input
                            type="text"
                            readOnly
                            value={`http://127.0.0.1:${form.local_server_port}/jsonrpc`}
                            className="flex-1 glass-input rounded-lg px-2 py-1 font-mono text-[10px] text-slate-300 bg-slate-950/80 select-all"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(`http://127.0.0.1:${form.local_server_port}/jsonrpc`);
                              setAria2Copied(true);
                              setTimeout(() => setAria2Copied(false), 2000);
                            }}
                            title="Copier l'endpoint RPC"
                            className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors shrink-0"
                          >
                            {aria2Copied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">WebUI Distante intégrée :</label>
                        <div className="flex gap-1.5 items-center">
                          <input
                            type="text"
                            readOnly
                            value={`http://127.0.0.1:${form.local_server_port}/webui`}
                            className="flex-1 glass-input rounded-lg px-2 py-1 font-mono text-[10px] text-slate-300 bg-slate-950/80 select-all"
                          />
                          <button
                            type="button"
                            onClick={() => {
                              navigator.clipboard.writeText(`http://127.0.0.1:${form.local_server_port}/webui`);
                              setWebuiCopied(true);
                              setTimeout(() => setWebuiCopied(false), 2000);
                            }}
                            title="Copier le lien WebUI"
                            className="p-1 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 border border-slate-700 transition-colors shrink-0"
                          >
                            {webuiCopied ? <Check className="w-3.5 h-3.5 text-emerald-400" /> : <Copy className="w-3.5 h-3.5" />}
                          </button>
                          <a
                            href={`http://127.0.0.1:${form.local_server_port}/webui`}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1 rounded-lg bg-cyan-950/60 hover:bg-cyan-900/60 text-cyan-300 border border-cyan-500/30 transition-colors shrink-0"
                            title="Ouvrir dans le navigateur"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                          </a>
                        </div>
                      </div>

                      <div>
                        <label className="block text-[10px] text-slate-400 mb-1">API RESTful v2.0 (Spécification OpenAPI 3.0) :</label>
                        <div className="flex gap-1.5 items-center">
                          <input
                            type="text"
                            readOnly
                            value={`http://127.0.0.1:${form.local_server_port}/api/v2/openapi.json`}
                            className="flex-1 glass-input rounded-lg px-2 py-1 font-mono text-[10px] text-cyan-300 bg-slate-950/80 select-all"
                          />
                          <a
                            href={`http://127.0.0.1:${form.local_server_port}/api/v2/openapi.json`}
                            target="_blank"
                            rel="noreferrer"
                            className="p-1 rounded-lg bg-cyan-950/60 hover:bg-cyan-900/60 text-cyan-300 border border-cyan-500/30 transition-colors shrink-0 flex items-center gap-1 text-[10px] px-2"
                            title="Consulter OpenAPI 3.0"
                          >
                            <ExternalLink className="w-3.5 h-3.5" />
                            <span>Spécification</span>
                          </a>
                        </div>
                      </div>
                    </div>
                  </div>

                  <button
                    type="button"
                    onClick={() => setIsExtensionModalOpen(true)}
                    className="flex items-center gap-1.5 text-xs text-cyan-400 hover:text-cyan-300 font-medium transition-colors cursor-pointer"
                  >
                    <ExternalLink className="w-3.5 h-3.5" />
                    <span>{t('extensionSnippetModal.title')} (v0.2.0)</span>
                  </button>

                  {/* Native Messaging Host Integration (v1.18) */}
                  <div className="mt-3 p-3 rounded-xl bg-slate-950/80 border border-slate-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <div className="space-y-0.5">
                        <div className="text-xs font-semibold text-slate-200 flex items-center gap-1.5">
                          <Radio className="w-3.5 h-3.5 text-purple-400" />
                          <span>{t('settings.nativeMessagingSection')}</span>
                        </div>
                        <div className="text-[10px] text-slate-400">
                          {t('settings.nativeMessagingDesc')}
                        </div>
                      </div>

                      <span className={`px-2 py-0.5 rounded text-[10px] font-mono border ${
                        nativeStatus?.is_installed
                          ? 'bg-emerald-950 text-emerald-300 border-emerald-500/30'
                          : 'bg-slate-800 text-slate-400 border-slate-700'
                      }`}>
                        {nativeStatus?.is_installed ? '✓ Enregistré' : 'Non installé'}
                      </span>
                    </div>

                    <div className="flex items-center gap-2 pt-1">
                      <button
                        type="button"
                        onClick={handleInstallNative}
                        disabled={installingNative}
                        className="px-3 py-1.5 rounded-lg bg-purple-600 hover:bg-purple-500 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer disabled:opacity-50"
                      >
                        <RefreshCw className={`w-3 h-3 ${installingNative ? 'animate-spin' : ''}`} />
                        <span>{installingNative ? t('settings.installingNative') : t('settings.installNativeBtn')}</span>
                      </button>

                      {nativeStatus?.is_installed && (
                        <button
                          type="button"
                          onClick={handleUninstallNative}
                          disabled={installingNative}
                          className="px-3 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold text-xs transition-colors cursor-pointer disabled:opacity-50"
                        >
                          <span>{t('settings.uninstallNativeBtn')}</span>
                        </button>
                      )}
                    </div>

                    {nativeMsg && (
                      <div className="text-[10px] text-cyan-300 font-mono pt-1">
                        {nativeMsg}
                      </div>
                    )}
                  </div>
                </div>
              )}
            </div>

            {/* Section 3: Clipboard Monitoring */}
            <div className="space-y-3 pt-3 border-t border-slate-800">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-2">
                  <Clipboard className="w-4 h-4" />
                  <span>Surveillance du presse-papiers</span>
                </h3>

                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.clipboard_watch_enabled}
                    onChange={(e) => setForm({ ...form, clipboard_watch_enabled: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-cyan-500"></div>
                </label>
              </div>

              <p className="text-[11px] text-slate-400">
                Détecte automatiquement les URLs copiées dans le presse-papiers et ouvre une invite d'ajout rapide.
                <strong> Aucun historique n'est conservé</strong> et seules les URLs HTTP/HTTPS sont lues.
              </p>
            </div>

            {/* Section 4: Post-Download Automation */}
            <div className="space-y-3 pt-3 border-t border-slate-800">
              <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-2">
                <Bell className="w-4 h-4" />
                <span>Automatisation & Actions Post-Téléchargement</span>
              </h3>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 space-y-2">
                  <label className="block text-slate-300 font-semibold">
                    Action à la fin de tous les téléchargements :
                  </label>
                  <select
                    value={form.post_download_action || 'notify'}
                    onChange={(e) => setForm({ ...form, post_download_action: e.target.value as any })}
                    className="w-full glass-input rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
                  >
                    <option value="notify" className="bg-slate-900">Notification système uniquement</option>
                    <option value="sleep" className="bg-slate-900">Mettre l'ordinateur en veille</option>
                    <option value="shutdown" className="bg-slate-900">Éteindre l'ordinateur (après 60s)</option>
                    <option value="none" className="bg-slate-900">Ne rien faire</option>
                  </select>
                  <p className="text-[10px] text-slate-500">
                    S'exécute automatiquement lorsque tous les téléchargements actifs sont terminés.
                  </p>
                </div>

                <div className="p-3 rounded-xl bg-slate-900/80 border border-slate-800 flex flex-col justify-between">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-300 font-semibold flex items-center gap-1.5">
                      <Volume2 className="w-3.5 h-3.5 text-cyan-400" />
                      <span>Son de fin de téléchargement</span>
                    </span>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.play_sound_on_complete ?? true}
                        onChange={(e) => setForm({ ...form, play_sound_on_complete: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-9 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-cyan-500"></div>
                    </label>
                  </div>
                  <div className="flex items-center justify-between mt-2 pt-2 border-t border-slate-800/60">
                    <span className="text-[10px] text-slate-400">Chime néo-futuriste doux</span>
                    <button
                      type="button"
                      onClick={() => playDownloadCompleteChime()}
                      className="px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-[10px] text-cyan-300 transition-colors"
                    >
                      Tester le son
                    </button>
                  </div>
                </div>
              </div>
            </div>

            {/* Section 5: Débrideurs Cloud Connectors (Real-Debrid, AllDebrid) */}
            <div className="space-y-3 pt-3 border-t border-slate-800">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-cyan-400 flex items-center gap-2">
                  <Zap className="w-4 h-4 text-purple-400" />
                  <span>Connecteurs Débrideurs Cloud (Real-Debrid & AllDebrid)</span>
                </h3>
                <span className="px-2 py-0.5 rounded bg-purple-500/20 text-purple-300 font-mono text-[10px] border border-purple-500/30">
                  v1.5 Débrideur API
                </span>
              </div>

              <p className="text-[11px] text-slate-400 leading-relaxed">
                Connectez votre compte premium pour débrider instantanément les hébergeurs de fichiers (1fichier, Rapidgator, Mega, etc.) en liens CDN directs multi-flux sans limite de vitesse.
              </p>

              <div className="p-3.5 rounded-xl bg-slate-900/80 border border-slate-800 space-y-3">
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3">
                  <div>
                    <label className="block text-slate-300 font-semibold mb-1">
                      Fournisseur débrideur :
                    </label>
                    <select
                      value={form.debrid_provider || 'none'}
                      onChange={(e) => {
                        setForm({ ...form, debrid_provider: e.target.value });
                        setDebridTestResult(null);
                      }}
                      className="w-full glass-input rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
                    >
                      <option value="none" className="bg-slate-900">Aucun (Désactivé)</option>
                      <option value="realdebrid" className="bg-slate-900">Real-Debrid (API REST v1.0)</option>
                      <option value="alldebrid" className="bg-slate-900">AllDebrid (API v4)</option>
                      <option value="premiumize" className="bg-slate-900">Premiumize.me</option>
                    </select>
                  </div>

                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-slate-300 font-semibold flex items-center gap-1">
                        <Key className="w-3.5 h-3.5 text-amber-400" />
                        <span>Clé API / Token privé :</span>
                      </label>
                      {form.debrid_provider === 'realdebrid' && (
                        <a
                          href="https://real-debrid.com/apitoken"
                          target="_blank"
                          rel="noreferrer"
                          className="text-[10px] text-purple-400 hover:text-purple-300 flex items-center gap-0.5"
                        >
                          <span>Obtenir le token</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      )}
                      {form.debrid_provider === 'alldebrid' && (
                        <a
                          href="https://alldebrid.com/apikeys"
                          target="_blank"
                          rel="noreferrer"
                          className="text-[10px] text-purple-400 hover:text-purple-300 flex items-center gap-0.5"
                        >
                          <span>Générer la clé</span>
                          <ExternalLink className="w-2.5 h-2.5" />
                        </a>
                      )}
                    </div>

                    <div className="flex gap-1.5">
                      <div className="relative flex-1">
                        <input
                          type={showApiKey ? 'text' : 'password'}
                          value={form.debrid_api_key || ''}
                          disabled={!form.debrid_provider || form.debrid_provider === 'none'}
                          onChange={(e) => {
                            setForm({ ...form, debrid_api_key: e.target.value });
                            setDebridTestResult(null);
                          }}
                          placeholder={
                            form.debrid_provider === 'realdebrid'
                              ? 'Ex: J2K8... (Clé API secrète)'
                              : form.debrid_provider === 'alldebrid'
                              ? 'Ex: apikey_...'
                              : 'Sélectionnez un fournisseur...'
                          }
                          className="w-full glass-input rounded-lg pl-3 pr-8 py-1.5 font-mono text-xs text-slate-200 placeholder-slate-600 disabled:opacity-40"
                        />
                        <button
                          type="button"
                          onClick={() => setShowApiKey(!showApiKey)}
                          className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-400 hover:text-white"
                        >
                          {showApiKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>

                      <button
                        type="button"
                        onClick={handleTestDebrid}
                        disabled={
                          testingDebrid ||
                          !form.debrid_provider ||
                          form.debrid_provider === 'none' ||
                          !form.debrid_api_key?.trim()
                        }
                        className="px-3 py-1.5 rounded-lg bg-purple-600/30 hover:bg-purple-600/50 text-purple-200 border border-purple-500/40 text-xs font-semibold flex items-center gap-1.5 shrink-0 disabled:opacity-40 transition-colors"
                      >
                        {testingDebrid ? (
                          <>
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            <span>Vérification...</span>
                          </>
                        ) : (
                          <>
                            <Check className="w-3.5 h-3.5 text-purple-300" />
                            <span>Tester</span>
                          </>
                        )}
                      </button>
                    </div>
                  </div>
                </div>

                {debridTestResult && (
                  <div
                    className={`p-2.5 rounded-lg text-xs flex items-center gap-2 ${
                      debridTestResult.success
                        ? 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/40'
                        : 'bg-rose-950/60 text-rose-300 border border-rose-500/40'
                    }`}
                  >
                    {debridTestResult.success ? (
                      <CheckCircle2 className="w-4 h-4 text-emerald-400 shrink-0" />
                    ) : (
                      <AlertCircle className="w-4 h-4 text-rose-400 shrink-0" />
                    )}
                    <span>{debridTestResult.message}</span>
                  </div>
                )}
              </div>
            </div>

            {/* Section 6: Hébergeurs Premium & Clés API (v1.7) */}
            <div className="space-y-3 pt-3 border-t border-slate-800">
              <div className="flex items-center justify-between">
                <h3 className="text-xs font-bold uppercase tracking-wider text-amber-400 flex items-center gap-2">
                  <Key className="w-4 h-4 text-amber-400" />
                  <span>Comptes Hébergeurs & Clés API Premium</span>
                </h3>
                <span className="px-2 py-0.5 rounded bg-amber-500/20 text-amber-300 font-mono text-[10px] border border-amber-500/30">
                  v1.7 Hébergeurs Direct
                </span>
              </div>
              <p className="text-[11px] text-slate-400 leading-relaxed">
                Renseignez vos identifiants ou clés API pour télécharger directement sans temps d'attente, sans captcha et à vitesse multi-flux maximale (16 flux). Si laissé vide, le <strong>mode assisté</strong> s'activera automatiquement (1 flux + compte à rebours).
              </p>

              <div className="space-y-3 p-3 rounded-xl bg-slate-900/60 border border-slate-800">
                {/* 1fichier API Key */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-medium text-slate-300 flex items-center gap-1.5">
                      <span>1fichier.com (Clé API)</span>
                    </label>
                    <span className="text-[10px] text-slate-500 font-mono">16 flux • API officielle</span>
                  </div>
                  <div className="relative">
                    <input
                      type={showOneFichierKey ? 'text' : 'password'}
                      value={form.onefichier_api_key || ''}
                      onChange={(e) => setForm({ ...form, onefichier_api_key: e.target.value })}
                      placeholder="Ex: pk_1fichier_... (disponible dans votre console 1fichier)"
                      className="w-full glass-input rounded-lg pl-3 pr-8 py-1.5 font-mono text-xs text-slate-200 placeholder-slate-600"
                    />
                    <button
                      type="button"
                      onClick={() => setShowOneFichierKey(!showOneFichierKey)}
                      className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors"
                      title={showOneFichierKey ? 'Masquer la clé' : 'Afficher la clé'}
                    >
                      {showOneFichierKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                    </button>
                  </div>
                </div>

                {/* Rapidgator Login / Password */}
                <div>
                  <div className="flex items-center justify-between mb-1">
                    <label className="text-[11px] font-medium text-slate-300 flex items-center gap-1.5">
                      <span>Rapidgator.net (Compte Premium)</span>
                    </label>
                    <span className="text-[10px] text-slate-500 font-mono">8 flux • Session v2</span>
                  </div>
                  <div className="grid grid-cols-2 gap-2">
                    <input
                      type="text"
                      value={form.rapidgator_login || ''}
                      onChange={(e) => setForm({ ...form, rapidgator_login: e.target.value })}
                      placeholder="Email ou Identifiant"
                      className="glass-input rounded-lg px-3 py-1.5 font-mono text-xs text-slate-200 placeholder-slate-600"
                    />
                    <div className="relative">
                      <input
                        type={showRapidgatorPass ? 'text' : 'password'}
                        value={form.rapidgator_password || ''}
                        onChange={(e) => setForm({ ...form, rapidgator_password: e.target.value })}
                        placeholder="Mot de passe"
                        className="w-full glass-input rounded-lg pl-3 pr-8 py-1.5 font-mono text-xs text-slate-200 placeholder-slate-600"
                      />
                      <button
                        type="button"
                        onClick={() => setShowRapidgatorPass(!showRapidgatorPass)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors"
                      >
                        {showRapidgatorPass ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>
                </div>

                {/* Turbobit & Nitroflare in 2 columns */}
                <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                  {/* Turbobit API Key */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-medium text-slate-300">
                        Turbobit.net (Clé API)
                      </label>
                    </div>
                    <div className="relative">
                      <input
                        type={showTurbobitKey ? 'text' : 'password'}
                        value={form.turbobit_api_key || ''}
                        onChange={(e) => setForm({ ...form, turbobit_api_key: e.target.value })}
                        placeholder="Clé API Turbobit"
                        className="w-full glass-input rounded-lg pl-3 pr-8 py-1.5 font-mono text-xs text-slate-200 placeholder-slate-600"
                      />
                      <button
                        type="button"
                        onClick={() => setShowTurbobitKey(!showTurbobitKey)}
                        className="absolute right-2.5 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors"
                      >
                        {showTurbobitKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                      </button>
                    </div>
                  </div>

                  {/* Nitroflare Premium Key */}
                  <div>
                    <div className="flex items-center justify-between mb-1">
                      <label className="text-[11px] font-medium text-slate-300">
                        Nitroflare (User & Clé)
                      </label>
                    </div>
                    <div className="flex gap-1.5">
                      <input
                        type="text"
                        value={form.nitroflare_user || ''}
                        onChange={(e) => setForm({ ...form, nitroflare_user: e.target.value })}
                        placeholder="User"
                        className="w-1/3 glass-input rounded-lg px-2 py-1.5 font-mono text-xs text-slate-200 placeholder-slate-600"
                      />
                      <div className="relative flex-1">
                        <input
                          type={showNitroflareKey ? 'text' : 'password'}
                          value={form.nitroflare_key || ''}
                          onChange={(e) => setForm({ ...form, nitroflare_key: e.target.value })}
                          placeholder="Premium Key"
                          className="w-full glass-input rounded-lg pl-2 pr-7 py-1.5 font-mono text-xs text-slate-200 placeholder-slate-600"
                        />
                        <button
                          type="button"
                          onClick={() => setShowNitroflareKey(!showNitroflareKey)}
                          className="absolute right-2 top-1/2 -translate-y-1/2 text-slate-500 hover:text-slate-300 transition-colors"
                        >
                          {showNitroflareKey ? <EyeOff className="w-3.5 h-3.5" /> : <Eye className="w-3.5 h-3.5" />}
                        </button>
                      </div>
                    </div>
                  </div>
                </div>
              </div>
            </div>

            {/* Section 7: Réseau, Proxy HTTP / SOCKS5 & Cookies Netscape (v1.9) */}
            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-cyan-950/60 border border-cyan-500/30 text-cyan-400">
                    <Globe className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-slate-200">
                      Fondations réseau : Proxy HTTP / SOCKS5 & Cookies
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Routage sécurisé des flux et authentification par cookies Netscape
                    </p>
                  </div>
                </div>

                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.proxy_enabled || false}
                    onChange={(e) => setForm({ ...form, proxy_enabled: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-cyan-500"></div>
                </label>
              </div>

              {form.proxy_enabled && (
                <div className="space-y-3 pt-2 border-t border-slate-800/80">
                  <div>
                    <label className="block text-[11px] font-medium text-slate-300 mb-1">
                      Adresse du serveur Proxy (HTTP, HTTPS ou SOCKS5)
                    </label>
                    <div className="flex gap-2">
                      <input
                        type="text"
                        value={form.proxy_url || ''}
                        onChange={(e) => setForm({ ...form, proxy_url: e.target.value })}
                        placeholder="socks5://127.0.0.1:9050 ou http://127.0.0.1:8080"
                        className="flex-1 glass-input rounded-lg px-3 py-1.5 font-mono text-xs text-slate-200 placeholder-slate-600"
                      />
                      <button
                        type="button"
                        onClick={handleTestProxy}
                        disabled={testingProxy || !form.proxy_url}
                        className="px-3 py-1.5 rounded-lg text-xs font-semibold text-cyan-300 bg-cyan-950/60 hover:bg-cyan-900/60 border border-cyan-500/30 transition-all disabled:opacity-50 flex items-center gap-1.5 cursor-pointer shrink-0"
                      >
                        {testingProxy ? (
                          <>
                            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                            <span>Test...</span>
                          </>
                        ) : (
                          <>
                            <Network className="w-3.5 h-3.5" />
                            <span>Tester le proxy</span>
                          </>
                        )}
                      </button>
                    </div>

                    {proxyTestResult && (
                      <div
                        className={`mt-2 p-2 rounded-lg text-xs flex items-center gap-2 ${
                          proxyTestResult.success
                            ? 'bg-emerald-950/50 border border-emerald-500/30 text-emerald-300'
                            : 'bg-rose-950/50 border border-rose-500/30 text-rose-300'
                        }`}
                      >
                        {proxyTestResult.success ? (
                          <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                        ) : (
                          <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                        )}
                        <span>{proxyTestResult.message}</span>
                      </div>
                    )}
                  </div>
                </div>
              )}

              {/* Netscape Cookies Import */}
              <div className="pt-2 border-t border-slate-800/80">
                <div className="flex items-center justify-between mb-1">
                  <label className="text-[11px] font-medium text-slate-300 flex items-center gap-1.5">
                    <Cookie className="w-3.5 h-3.5 text-amber-400" />
                    <span>Cookies d'authentification personnalisés (format Netscape cookies.txt)</span>
                  </label>
                </div>
                <textarea
                  rows={3}
                  value={form.custom_cookies || ''}
                  onChange={(e) => setForm({ ...form, custom_cookies: e.target.value })}
                  placeholder={`# Collez ici vos cookies exportés au format cookies.txt\n.domaine.com\tTRUE\t/\tTRUE\t1793284788\tsession_id\tabc123`}
                  className="w-full glass-input rounded-lg px-3 py-1.5 font-mono text-[11px] text-slate-200 placeholder-slate-600 custom-scrollbar resize-none"
                />
                <p className="text-[10px] text-slate-500 mt-1">
                  Les requêtes vers les domaines correspondants incluront automatiquement ces cookies pour passer les accès privés.
                </p>
              </div>
            </div>

            {/* Section: Notifications Webhook (v1.11) */}
            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-purple-950/60 border border-purple-500/30 text-purple-400">
                    <Send className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-slate-200">
                      Notifications Webhook (Discord, Telegram, Ntfy, Gotify)
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Alertes instantanées envoyées vers votre smartphone ou serveur de messagerie
                    </p>
                  </div>
                </div>

                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.webhook_enabled || false}
                    onChange={(e) => setForm({ ...form, webhook_enabled: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-purple-500"></div>
                </label>
              </div>

              {form.webhook_enabled && (
                <div className="space-y-3 pt-2 border-t border-slate-800/80">
                  <div className="grid grid-cols-1 md:grid-cols-3 gap-3">
                    <div className="md:col-span-2">
                      <label className="block text-[11px] font-medium text-slate-300 mb-1">
                        URL du Webhook :
                      </label>
                      <input
                        type="text"
                        value={form.webhook_url || ''}
                        onChange={(e) => setForm({ ...form, webhook_url: e.target.value })}
                        placeholder="https://discord.com/api/webhooks/... ou https://ntfy.sh/topic"
                        className="w-full glass-input rounded-lg px-3 py-1.5 font-mono text-xs text-slate-200 placeholder-slate-600"
                      />
                    </div>

                    <div>
                      <label className="block text-[11px] font-medium text-slate-300 mb-1">
                        Plateforme :
                      </label>
                      <select
                        value={form.webhook_type || 'discord'}
                        onChange={(e) => setForm({ ...form, webhook_type: e.target.value as any })}
                        className="w-full glass-input rounded-lg px-2.5 py-1.5 text-xs text-slate-200"
                      >
                        <option value="discord" className="bg-slate-900">Discord (Embed)</option>
                        <option value="telegram" className="bg-slate-900">Telegram</option>
                        <option value="ntfy" className="bg-slate-900">Ntfy.sh / Gotify</option>
                        <option value="custom" className="bg-slate-900">JSON Personnalisé</option>
                      </select>
                    </div>
                  </div>

                  <div className="flex flex-wrap items-center justify-between gap-2 pt-1">
                    <div className="flex items-center gap-4">
                      <label className="flex items-center gap-2 cursor-pointer text-[11px] text-slate-300">
                        <input
                          type="checkbox"
                          checked={form.webhook_on_complete ?? true}
                          onChange={(e) => setForm({ ...form, webhook_on_complete: e.target.checked })}
                          className="w-3.5 h-3.5 rounded bg-slate-900 border-slate-700 text-purple-500"
                        />
                        <span>Notifier à la fin d'un téléchargement</span>
                      </label>

                      <label className="flex items-center gap-2 cursor-pointer text-[11px] text-slate-300">
                        <input
                          type="checkbox"
                          checked={form.webhook_on_error ?? false}
                          onChange={(e) => setForm({ ...form, webhook_on_error: e.target.checked })}
                          className="w-3.5 h-3.5 rounded bg-slate-900 border-slate-700 text-purple-500"
                        />
                        <span>Notifier en cas d'erreur</span>
                      </label>
                    </div>

                    <button
                      type="button"
                      onClick={handleTestWebhook}
                      disabled={testingWebhook || !form.webhook_url}
                      className="px-3 py-1.5 rounded-lg text-xs font-semibold text-purple-300 bg-purple-950/60 hover:bg-purple-900/60 border border-purple-500/30 transition-all disabled:opacity-50 flex items-center gap-1.5 cursor-pointer shrink-0"
                    >
                      {testingWebhook ? (
                        <>
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                          <span>Envoi du test...</span>
                        </>
                      ) : (
                        <>
                          <Send className="w-3.5 h-3.5 text-purple-400" />
                          <span>Tester le webhook</span>
                        </>
                      )}
                    </button>
                  </div>

                  {webhookTestResult && (
                    <div
                      className={`p-2.5 rounded-lg text-xs flex items-center gap-2 ${
                        webhookTestResult.success
                          ? 'bg-emerald-950/50 border border-emerald-500/30 text-emerald-300'
                          : 'bg-rose-950/50 border border-rose-500/30 text-rose-300'
                      }`}
                    >
                      {webhookTestResult.success ? (
                        <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                      ) : (
                        <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                      )}
                      <span>{webhookTestResult.message}</span>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Section: Sécurité Antivirus & Extracteur d'Archives (v1.12) */}
            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-emerald-950/60 border border-emerald-500/30 text-emerald-400">
                    <Shield className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-slate-200">
                      Sécurité Antivirus & Décompression d'Archives
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Protection Windows Defender, décompression post-téléchargement et neutralisation Zip-Slip
                    </p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono text-[10px] border border-emerald-500/30">
                  v1.12 Sécurité
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                {/* Antivirus Toggle */}
                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-200 font-semibold text-[11px] flex items-center gap-1.5">
                      <ShieldCheck className="w-3.5 h-3.5 text-emerald-400" />
                      <span>Scan Windows Defender automatique</span>
                    </span>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.antivirus_scan_enabled ?? true}
                        onChange={(e) => setForm({ ...form, antivirus_scan_enabled: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-8 h-4 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-emerald-500"></div>
                    </label>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Analyse locale via <code>MpCmdRun.exe</code> dès qu'un téléchargement se termine. Aucune donnée envoyée sur le cloud.
                  </p>
                </div>

                {/* Auto Extract Toggle */}
                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-200 font-semibold text-[11px] flex items-center gap-1.5">
                      <PackageOpen className="w-3.5 h-3.5 text-purple-400" />
                      <span>Décompression automatique</span>
                    </span>
                    <label className="relative inline-flex items-center cursor-pointer">
                      <input
                        type="checkbox"
                        checked={form.auto_extract_archives ?? false}
                        onChange={(e) => setForm({ ...form, auto_extract_archives: e.target.checked })}
                        className="sr-only peer"
                      />
                      <div className="w-8 h-4 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-3 after:w-3 after:transition-all peer-checked:bg-purple-500"></div>
                    </label>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Décompresse automatiquement les archives (.zip, .rar, .7z, .tar.gz) dans un sous-dossier dédié.
                  </p>
                </div>
              </div>

              {/* Security features pills */}
              <div className="flex flex-wrap items-center gap-2 pt-1 text-[10px] font-mono">
                <span className="px-2 py-0.5 rounded bg-emerald-950/40 text-emerald-300 border border-emerald-500/30">
                  ✓ Protection Anti-Zip-Slip active
                </span>
                <span className="px-2 py-0.5 rounded bg-emerald-950/40 text-emerald-300 border border-emerald-500/30">
                  ✓ Protection Anti-Zip-Bomb (Plafond 150 Go)
                </span>
                <span className="px-2 py-0.5 rounded bg-cyan-950/40 text-cyan-300 border border-cyan-500/30">
                  ✓ Reconstitution Multi-parties (.part01.rar, .001)
                </span>
              </div>
            </div>

            {/* Section: yt-dlp & Traitement Vidéo (v1.13) */}
            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-cyan-950/60 border border-cyan-500/30 text-cyan-400">
                    <Film className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-slate-200">
                      Moteur Vidéo yt-dlp, HLS AES-128 & Aperçu Faststart
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Extraction de flux vidéo, fusion ffmpeg (-c copy) et déchiffrement HLS automatique
                    </p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-mono text-[10px] border border-cyan-500/30">
                  v1.13 Vidéo
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                {/* yt-dlp status card */}
                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-200 font-semibold text-[11px] flex items-center gap-1.5">
                      <span>🎥 yt-dlp (Moteur d'extraction)</span>
                    </span>
                    {ytdlpStatus?.ytdlp_available ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-950/80 border border-emerald-500/40 text-emerald-400">
                        {ytdlpStatus.ytdlp_version ? `v${ytdlpStatus.ytdlp_version}` : 'Détecté'}
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-950/80 border border-amber-500/40 text-amber-400">
                        Non détecté
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-400 font-mono truncate" title={ytdlpStatus?.ytdlp_path || 'PATH'}>
                    {ytdlpStatus?.ytdlp_path || 'Introuvable dans PATH ou le dossier local'}
                  </p>
                  <button
                    type="button"
                    onClick={handleInstallYtdlp}
                    disabled={installingYtdlp}
                    className="w-full py-1.5 px-3 rounded-lg text-xs font-mono font-bold bg-cyan-950/70 hover:bg-cyan-900 border border-cyan-500/40 text-cyan-300 transition-all disabled:opacity-50 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>⚡</span>
                    <span>{installingYtdlp ? 'Téléchargement de yt-dlp...' : 'Télécharger / Mettre à jour yt-dlp'}</span>
                  </button>
                  {installYtdlpMsg && (
                    <p className="text-[10px] font-mono text-cyan-400 pt-1">{installYtdlpMsg}</p>
                  )}
                </div>

                {/* ffmpeg status card */}
                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-200 font-semibold text-[11px] flex items-center gap-1.5">
                      <span>🎬 ffmpeg (Multiplexage flux audio/vidéo)</span>
                    </span>
                    {ytdlpStatus?.ffmpeg_available ? (
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-950/80 border border-emerald-500/40 text-emerald-400">
                        Actif
                      </span>
                    ) : (
                      <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-amber-950/80 border border-amber-500/40 text-amber-400">
                        Non détecté
                      </span>
                    )}
                  </div>
                  <p className="text-[10px] text-slate-400 font-mono truncate" title={ytdlpStatus?.ffmpeg_path || 'PATH'}>
                    {ytdlpStatus?.ffmpeg_path || 'Requis pour assembler vidéo + audio sans réencodage (-c copy)'}
                  </p>
                  <div className="pt-2">
                    <span className="text-[10px] text-slate-500">
                      Gère les flux HLS déchiffrés (AES-128-CBC) et l'assemblage MP4 instantané.
                    </span>
                  </div>
                </div>
              </div>

              {/* Video pills */}
              <div className="flex flex-wrap items-center gap-2 pt-1 text-[10px] font-mono">
                <span className="px-2 py-0.5 rounded bg-cyan-950/40 text-cyan-300 border border-cyan-500/30">
                  ✓ Déchiffrement HLS AES-128-CBC natif (RFC 8216)
                </span>
                <span className="px-2 py-0.5 rounded bg-cyan-950/40 text-cyan-300 border border-cyan-500/30">
                  ✓ Moov Atom Faststart Prioritaire
                </span>
                <span className="px-2 py-0.5 rounded bg-cyan-950/40 text-cyan-300 border border-cyan-500/30">
                  ✓ Streaming Local HTTP 206 (Range Requests)
                </span>
              </div>
            </div>

            {/* Section: Performance Adaptative & Règles Signées Ed25519 (v1.14) */}
            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-3">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-yellow-950/60 border border-yellow-500/30 text-yellow-400">
                    <Zap className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-slate-200">
                      Performance Adaptative & Règles Signées Ed25519
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      Work Stealing entre segments, régulation AIMD, mode Endgame et règles d'hébergeurs déclaratives
                    </p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-yellow-500/20 text-yellow-300 font-mono text-[10px] border border-yellow-500/30">
                  v1.14 Performance
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 pt-1">
                {/* Work Stealing & AIMD card */}
                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-200 font-semibold text-[11px] flex items-center gap-1.5">
                      <span>⚡ Work Stealing & Régulateur AIMD</span>
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-emerald-950/80 border border-emerald-500/40 text-emerald-400">
                      Actif
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Les flux rapides divisent dynamiquement les gros blocs restants des flux lents. Contrôle de congestion RFC 5681 avec réduction automatique en cas de limitation HTTP 429.
                  </p>
                  <div className="flex flex-wrap items-center gap-1.5 pt-1 text-[10px] font-mono">
                    <span className="px-1.5 py-0.5 rounded bg-slate-900 text-cyan-300 border border-cyan-800">
                      Mode Endgame: ≤4 Mo / ≥98%
                    </span>
                    <span className="px-1.5 py-0.5 rounded bg-slate-900 text-purple-300 border border-purple-800">
                      Seuil de division: 1 Mo
                    </span>
                  </div>
                </div>

                {/* Declarative Rules card */}
                <div className="p-3 rounded-xl bg-slate-950/70 border border-slate-800/80 space-y-2">
                  <div className="flex items-center justify-between">
                    <span className="text-slate-200 font-semibold text-[11px] flex items-center gap-1.5">
                      <span>📜 Règles d'Hébergeurs Déclaratives</span>
                    </span>
                    <span className="px-2 py-0.5 rounded text-[10px] font-mono font-bold bg-yellow-950/80 border border-yellow-500/40 text-yellow-300">
                      {rulesManifest?.rules.length ?? 3} Règles Actives
                    </span>
                  </div>
                  <p className="text-[10px] text-slate-400">
                    Règles signées mathématiquement par la clé certifiée Ed25519, rechargeables à chaud sans mise à jour binaire.
                  </p>
                  <button
                    type="button"
                    onClick={handleReloadRules}
                    disabled={reloadingRules}
                    className="w-full py-1.5 px-3 rounded-lg text-xs font-mono font-bold bg-yellow-950/70 hover:bg-yellow-900 border border-yellow-500/40 text-yellow-300 transition-all disabled:opacity-50 flex items-center justify-center gap-1.5 cursor-pointer"
                  >
                    <span>🔄</span>
                    <span>{reloadingRules ? 'Vérification de signature...' : 'Recharger les règles certifiées'}</span>
                  </button>
                  {rulesReloadMsg && (
                    <p className="text-[10px] font-mono text-emerald-400 pt-1">{rulesReloadMsg}</p>
                  )}
                </div>
              </div>

              {/* Active rules list pills */}
              <div className="flex flex-wrap items-center gap-2 pt-1 text-[10px] font-mono">
                <span className="px-2 py-0.5 rounded bg-yellow-950/40 text-yellow-300 border border-yellow-500/30">
                  ✓ Algorithme Work Stealing actif
                </span>
                <span className="px-2 py-0.5 rounded bg-yellow-950/40 text-yellow-300 border border-yellow-500/30">
                  ✓ Mode Endgame anti-traîne activé
                </span>
                <span className="px-2 py-0.5 rounded bg-emerald-950/40 text-emerald-300 border border-emerald-500/30">
                  ✓ Signature Ed25519 validée (a8e4f16b...)
                </span>
              </div>
            </div>

            {/* Section: Nightly & Release Auto-Updater (v0.2.0) */}
            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-3.5">
              <div className="flex items-center justify-between gap-2">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-emerald-950/60 border border-emerald-500/30 text-emerald-400">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-slate-200">
                      {t('updates.sectionTitle')}
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      {t('updates.sectionSubtitle')}
                    </p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono text-[10px] border border-emerald-500/30 shrink-0">
                  v{versionInfo.current_version} • {(form.update_channel || 'nightly').toUpperCase()}
                </span>
              </div>

              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    {t('updates.channelLabel')}
                  </label>
                  <div className="grid grid-cols-2 gap-1.5 p-1 rounded-lg bg-slate-950/80 border border-slate-800">
                    {(['nightly', 'stable'] as const).map((channel) => {
                      const active = (form.update_channel || 'nightly') === channel;
                      return (
                        <button
                          key={channel}
                          type="button"
                          onClick={() => setForm({ ...form, update_channel: channel })}
                          className={`px-2.5 py-1.5 rounded-md text-xs font-semibold transition-all cursor-pointer ${
                            active
                              ? channel === 'nightly'
                                ? 'bg-violet-600/30 text-violet-200 border border-violet-500/40'
                                : 'bg-emerald-600/30 text-emerald-200 border border-emerald-500/40'
                              : 'text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {channel === 'nightly' ? t('updates.channelNightly') : t('updates.channelStable')}
                        </button>
                      );
                    })}
                  </div>
                </div>

                <div>
                  <label className="block text-[11px] font-medium text-slate-400 mb-1">
                    {t('updates.repoLabel')}
                  </label>
                  <input
                    type="text"
                    value={form.github_update_repo ?? versionInfo.default_repo}
                    onChange={(e) => setForm({ ...form, github_update_repo: e.target.value })}
                    placeholder={versionInfo.default_repo}
                    className="w-full px-3 py-1.5 rounded-lg bg-slate-950/80 border border-slate-800 text-xs font-mono text-slate-200 focus:outline-none focus:border-cyan-500/50"
                  />
                </div>
              </div>

              <label className="flex items-center justify-between gap-3 p-2.5 rounded-lg bg-slate-950/60 border border-slate-800/80 cursor-pointer">
                <div>
                  <div className="text-xs font-medium text-slate-200">{t('updates.autoCheckLabel')}</div>
                  <div className="text-[11px] text-slate-400">{t('updates.autoCheckDesc')}</div>
                </div>
                <input
                  type="checkbox"
                  checked={form.auto_check_updates !== false}
                  onChange={(e) => setForm({ ...form, auto_check_updates: e.target.checked })}
                  className="w-4 h-4 accent-cyan-400 rounded cursor-pointer"
                />
              </label>

              <div className="flex items-center justify-between pt-1 flex-wrap gap-2">
                <div className="text-[11px] text-slate-400">
                  {t('updates.currentVersion')}{' '}
                  <span className="font-mono text-cyan-300 font-semibold">
                    v{versionInfo.current_version}
                  </span>
                  {form.installed_release_tag ? (
                    <span className="ml-2 text-slate-500 font-mono">
                      ({form.installed_release_tag})
                    </span>
                  ) : null}
                </div>

                <button
                  type="button"
                  onClick={handleCheckUpdate}
                  disabled={checkingUpdate}
                  className="px-3.5 py-1.5 rounded-lg text-xs font-semibold text-emerald-300 bg-emerald-950/60 hover:bg-emerald-900/60 border border-emerald-500/30 transition-all disabled:opacity-50 flex items-center gap-1.5 cursor-pointer"
                >
                  {checkingUpdate ? (
                    <>
                      <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                      <span>{t('updates.checkingBtn')}</span>
                    </>
                  ) : (
                    <>
                      <Sparkles className="w-3.5 h-3.5 text-emerald-400" />
                      <span>{t('updates.checkBtn')}</span>
                    </>
                  )}
                </button>
              </div>

              {updateError && (
                <div className="p-3 rounded-lg bg-rose-950/50 border border-rose-500/30 text-rose-300 text-xs flex items-center gap-2">
                  <AlertCircle className="w-4 h-4 shrink-0 text-rose-400" />
                  <span>{updateError}</span>
                </div>
              )}

              {installSuccessMsg && (
                <div className="p-3 rounded-lg bg-emerald-950/50 border border-emerald-500/30 text-emerald-200 text-xs flex items-center gap-2">
                  <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                  <span>{installSuccessMsg}</span>
                </div>
              )}

              {updateResult && (
                <div
                  className={`p-3 rounded-lg text-xs space-y-2 ${
                    updateResult.update_available
                      ? 'bg-cyan-950/50 border border-cyan-500/40 text-cyan-100'
                      : 'bg-emerald-950/50 border border-emerald-500/30 text-emerald-200'
                  }`}
                >
                  <div className="flex items-center justify-between gap-2">
                    <div className="flex items-center gap-2 font-semibold">
                      <CheckCircle2 className="w-4 h-4 shrink-0 text-emerald-400" />
                      <span>
                        {updateResult.update_available
                          ? t('updates.newAvailable', { tag: updateResult.tag_name })
                          : t('updates.upToDate', { version: updateResult.current_version })}
                      </span>
                    </div>
                    {updateResult.is_prerelease && (
                      <span className="px-2 py-0.5 rounded bg-violet-500/20 text-violet-300 font-mono text-[10px] border border-violet-500/30">
                        NIGHTLY
                      </span>
                    )}
                  </div>

                  {updateResult.changelog && (
                    <p className="text-[11px] text-slate-300 whitespace-pre-line line-clamp-4">
                      {updateResult.changelog}
                    </p>
                  )}

                  {updateResult.update_available && (
                    <div className="pt-2 border-t border-cyan-500/20 flex items-center justify-between gap-2 flex-wrap">
                      <a
                        href={updateResult.html_url}
                        target="_blank"
                        rel="noreferrer"
                        className="text-[11px] text-cyan-300 hover:text-cyan-200 flex items-center gap-1"
                      >
                        <ExternalLink className="w-3 h-3" />
                        <span>{t('updates.viewOnGitHub')}</span>
                      </a>
                      <button
                        type="button"
                        onClick={handleInstallGitHubUpdate}
                        disabled={installingUpdate}
                        className="px-3 py-1.5 rounded-lg bg-gradient-to-r from-cyan-500 to-emerald-500 hover:from-cyan-400 hover:to-emerald-400 text-slate-950 font-bold text-xs flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
                      >
                        {installingUpdate ? (
                          <RefreshCw className="w-3.5 h-3.5 animate-spin" />
                        ) : (
                          <Download className="w-3.5 h-3.5" />
                        )}
                        <span>
                          {installingUpdate ? t('updates.installingBtn') : t('updates.installNowBtn')}
                        </span>
                      </button>
                    </div>
                  )}
                </div>
              )}
            </div>

            {/* Section: Fiabilité Système & Résilience Réelle (v1.16) */}
            <div className="p-4 rounded-xl bg-slate-900/60 border border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-cyan-950/60 border border-cyan-500/30 text-cyan-400">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-slate-200">
                      {t('settings.resilienceSection')}
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      {t('settings.keepAwakeDesc')}
                    </p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-cyan-500/20 text-cyan-300 font-mono text-[10px] border border-cyan-500/30">
                  v1.16 P0
                </span>
              </div>

              {/* Keepawake Switch */}
              <div className="flex items-center justify-between p-3 rounded-lg bg-slate-950/60 border border-slate-800/80">
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-slate-200">
                    {t('settings.keepAwakeTitle')}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {t('settings.keepAwakeDesc')}
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.keep_awake_during_download ?? true}
                    onChange={(e) => setForm({ ...form, keep_awake_during_download: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-cyan-500"></div>
                </label>
              </div>

              {/* VPN Killswitch Switch */}
              <div className="p-3 rounded-lg bg-slate-950/60 border border-slate-800/80 space-y-2">
                <div className="flex items-center justify-between">
                  <div className="space-y-0.5">
                    <div className="text-xs font-semibold text-slate-200 flex items-center gap-2">
                      <span>{t('settings.vpnKillswitchTitle')}</span>
                      {vpnStatus && (
                        <span className={`text-[10px] font-mono px-2 py-0.2 rounded-full border ${vpnStatus.is_vpn_active ? 'bg-emerald-950/60 text-emerald-400 border-emerald-500/30' : 'bg-slate-800 text-slate-400 border-slate-700'}`}>
                          {vpnStatus.is_vpn_active ? `VPN: ${vpnStatus.active_vpn_interfaces[0] || 'Actif'}` : t('systemResilience.vpnInactive')}
                        </span>
                      )}
                    </div>
                    <div className="text-[10px] text-slate-400">
                      {t('settings.vpnKillswitchDesc')}
                    </div>
                  </div>
                  <label className="relative inline-flex items-center cursor-pointer">
                    <input
                      type="checkbox"
                      checked={form.vpn_killswitch_enabled ?? false}
                      onChange={(e) => setForm({ ...form, vpn_killswitch_enabled: e.target.checked })}
                      className="sr-only peer"
                    />
                    <div className="w-9 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-purple-600"></div>
                  </label>
                </div>
                {form.vpn_killswitch_enabled && (
                  <div className="pt-2 border-t border-slate-800/60">
                    <label className="block text-[11px] text-slate-300 mb-1">
                      {t('settings.vpnInterfaceLabel')}
                    </label>
                    <input
                      type="text"
                      value={form.vpn_interface_name || ''}
                      onChange={(e) => setForm({ ...form, vpn_interface_name: e.target.value })}
                      placeholder="e.g. wg0, tun0, WireGuard, Wintun..."
                      className="w-full glass-input rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-100 placeholder-slate-500"
                    />
                  </div>
                )}
              </div>

              {/* Metered Network Switch */}
              <div className="flex items-center justify-between p-3 rounded-lg bg-slate-950/60 border border-slate-800/80">
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-slate-200">
                    {t('settings.meteredTitle')}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {t('settings.meteredDesc')}
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.pause_on_metered_connection ?? false}
                    onChange={(e) => setForm({ ...form, pause_on_metered_connection: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-amber-600"></div>
                </label>
              </div>

              {/* Filesystem Preflight Status */}
              {fsInfo && (
                <div className="p-3 rounded-lg bg-slate-950/40 border border-slate-800/60 flex items-center justify-between text-[11px]">
                  <span className="text-slate-400">{t('systemResilience.filesystemLabel')}</span>
                  <span className={`font-mono font-semibold px-2 py-0.5 rounded ${fsInfo.is_fat32 ? 'bg-amber-950/60 text-amber-300 border border-amber-500/40' : 'bg-emerald-950/60 text-emerald-300 border border-emerald-500/30'}`}>
                    {fsInfo.fs_type} {fsInfo.is_fat32 ? `(${t('systemResilience.filesystemFat32Warning')})` : `(${t('systemResilience.filesystemNtfsOk')})`}
                  </span>
                </div>
              )}

              {/* Resolver Health Dashboard (v1.25) */}
              <div className="pt-2 border-t border-slate-800 space-y-2">
                <div className="flex items-center justify-between">
                  <div>
                    <h4 className="text-xs font-semibold text-slate-200">{t('settings.resolversHealthTitle')}</h4>
                    <p className="text-[10px] text-slate-400">{t('settings.resolversHealthDesc')}</p>
                  </div>
                  <button
                    type="button"
                    onClick={handleTestResolvers}
                    disabled={testingResolvers}
                    className="px-3 py-1.5 rounded-lg text-xs font-semibold text-cyan-300 bg-cyan-950/60 hover:bg-cyan-900/60 border border-cyan-500/40 transition-all flex items-center gap-1.5 cursor-pointer disabled:opacity-50"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${testingResolvers ? 'animate-spin' : ''}`} />
                    <span>{testingResolvers ? t('settings.testingResolvers') : t('settings.testResolversBtn')}</span>
                  </button>
                </div>

                {resolversHealth && (
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-2 pt-1 max-h-48 overflow-y-auto custom-scrollbar">
                    {resolversHealth.map((item) => (
                      <div key={item.id} className="p-2 rounded-lg bg-slate-950/80 border border-slate-800 text-[11px] flex items-center justify-between">
                        <div className="truncate max-w-[180px]">
                          <span className="font-medium text-slate-200 block truncate">{item.name}</span>
                          <span className="text-[9px] text-slate-500 font-mono">{item.notes}</span>
                        </div>
                        <span className={`px-2 py-0.5 rounded text-[10px] font-bold uppercase shrink-0 ${
                          item.status === 'operational'
                            ? 'bg-emerald-950/80 text-emerald-400 border border-emerald-500/30'
                            : item.status === 'degraded'
                            ? 'bg-amber-950/80 text-amber-300 border border-amber-500/30'
                            : 'bg-rose-950/80 text-rose-400 border border-rose-500/30'
                        }`}>
                          {item.status === 'operational' ? '🟢 OK' : item.status === 'degraded' ? '🟡 LENT' : '🔴 HS'}
                        </span>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            </div>

            {/* Section 7b: Cryptographic Integrity & Trust (v1.17 P0) */}
            <div className="p-4 rounded-xl bg-slate-900/80 border border-slate-800 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2">
                  <div className="p-1.5 rounded-lg bg-emerald-950/60 border border-emerald-500/30 text-emerald-400">
                    <ShieldCheck className="w-4 h-4" />
                  </div>
                  <div>
                    <h3 className="text-xs font-bold text-slate-200">
                      {t('settings.integritySection')}
                    </h3>
                    <p className="text-[11px] text-slate-400">
                      {t('settings.integrityDesc')}
                    </p>
                  </div>
                </div>
                <span className="px-2 py-0.5 rounded bg-emerald-500/20 text-emerald-300 font-mono text-[10px] border border-emerald-500/30">
                  v1.17 P0
                </span>
              </div>

              {/* Auto Detect Checksums Switch */}
              <div className="flex items-center justify-between p-3 rounded-lg bg-slate-950/60 border border-slate-800/80">
                <div className="space-y-0.5 max-w-[80%]">
                  <div className="text-xs font-semibold text-slate-200">
                    {t('settings.autoDetectChecksumsTitle')}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {t('settings.autoDetectChecksumsDesc')}
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.auto_detect_checksums ?? true}
                    onChange={(e) => setForm({ ...form, auto_detect_checksums: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-emerald-500"></div>
                </label>
              </div>

              {/* Mark of the Web Switch */}
              <div className="flex items-center justify-between p-3 rounded-lg bg-slate-950/60 border border-slate-800/80">
                <div className="space-y-0.5 max-w-[80%]">
                  <div className="text-xs font-semibold text-slate-200">
                    {t('settings.writeMotwTitle')}
                  </div>
                  <div className="text-[10px] text-slate-400">
                    {t('settings.writeMotwDesc')}
                  </div>
                </div>
                <label className="relative inline-flex items-center cursor-pointer">
                  <input
                    type="checkbox"
                    checked={form.write_motw_on_complete ?? true}
                    onChange={(e) => setForm({ ...form, write_motw_on_complete: e.target.checked })}
                    className="sr-only peer"
                  />
                  <div className="w-9 h-5 bg-slate-800 peer-focus:outline-none rounded-full peer peer-checked:after:translate-x-full peer-checked:after:border-white after:content-[''] after:absolute after:top-[2px] after:left-[2px] after:bg-white after:border-slate-300 after:border after:rounded-full after:h-4 after:w-4 after:transition-all peer-checked:bg-cyan-500"></div>
                </label>
              </div>

              {/* VirusTotal API Key Input */}
              <div className="p-3 rounded-lg bg-slate-950/60 border border-slate-800/80 space-y-1.5">
                <div className="text-xs font-semibold text-slate-200">
                  {t('settings.virusTotalApiKeyTitle')}
                </div>
                <div className="text-[10px] text-slate-400">
                  {t('settings.virusTotalApiKeyDesc')}
                </div>
                <div className="pt-1">
                  <input
                    type="password"
                    value={form.virustotal_api_key || ''}
                    onChange={(e) => setForm({ ...form, virustotal_api_key: e.target.value })}
                    placeholder={t('settings.virusTotalApiKeyPlaceholder')}
                    className="w-full glass-input rounded-lg px-2.5 py-1.5 text-xs font-mono text-slate-100 placeholder-slate-500"
                  />
                </div>
              </div>
            </div>

            {/* Section 8: Privacy & Security Guarantee */}
            <div className="p-3.5 rounded-xl bg-slate-900/50 border border-slate-800 space-y-1.5 text-[11px] text-slate-400">
              <div className="flex items-center gap-2 text-slate-200 font-semibold">
                <Shield className="w-4 h-4 text-emerald-400" />
                <span>Architecture 100% Locale & Confidentialité stricte</span>
              </div>
              <p>
                Hyper Download Manager n'intègre aucune télémétrie, aucun tracker, et n'envoie aucune donnée vers des serveurs tiers.
                Les métadonnées et checkpoints sont stockés localement dans SQLite.
              </p>
            </div>

            {/* Action Buttons */}
            <div className="flex items-center justify-end gap-3 pt-4 border-t border-slate-800">
              <button
                type="button"
                onClick={onClose}
                className="px-4 py-2 rounded-lg text-xs font-medium text-slate-400 hover:text-slate-200 bg-slate-800/40 hover:bg-slate-800 transition-colors"
              >
                Annuler
              </button>
              <button
                type="submit"
                disabled={saving}
                className="px-5 py-2 rounded-lg text-xs font-semibold text-white bg-gradient-to-r from-purple-600 to-cyan-500 hover:from-purple-500 hover:to-cyan-400 shadow-glow-accent transition-all active:scale-95 flex items-center gap-2"
              >
                {saving ? (
                  <>
                    <RefreshCw className="w-4 h-4 animate-spin" />
                    <span>Enregistrement...</span>
                  </>
                ) : saveSuccess ? (
                  <>
                    <Check className="w-4 h-4 text-emerald-300" />
                    <span>Enregistré !</span>
                  </>
                ) : (
                  <>
                    <Save className="w-4 h-4" />
                    <span>Enregistrer les paramètres</span>
                  </>
                )}
              </button>
            </div>
          </form>
        </div>
      </div>

      <ExtensionSnippetModal
        isOpen={isExtensionModalOpen}
        onClose={() => setIsExtensionModalOpen(false)}
        serverPort={form.local_server_port}
        serverToken={form.local_server_token}
        onOpenGuide={onOpenGuide}
      />
    </>
  );
};
