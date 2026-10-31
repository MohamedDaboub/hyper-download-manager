import React, { useState, useEffect } from 'react';
import {
  Workflow,
  Rss,
  FolderSync,
  Cloud,
  Terminal,
  Plus,
  Trash2,
  Edit2,
  Check,
  RefreshCw,
  Play,
  Copy,
  Server,
  FolderOpen,
  Link,
  ShieldCheck,
} from 'lucide-react';
import {
  AutomationRule,
  ConditionField,
  ConditionOperator,
  ActionType,
  RssFeed,
  RssItem,
  RcloneStatus,
  AppSettings,
  WebDavResource,
  ExtendedProtocolInfo,
} from '../../types/download';
import {
  apiGetRules,
  apiSaveRule,
  apiDeleteRule,
  apiGetRssFeeds,
  apiSaveRssFeed,
  apiDeleteRssFeed,
  apiCheckRssFeedNow,
  apiGetRcloneStatus,
  apiTriggerWatchedFolderScan,
  apiInspectExtendedUrl,
  apiListWebDavDirectory,
  apiResolveS3Url,
  apiRegisterHdmProtocol,
} from '../../lib/tauri';
import { useI18n } from '../../lib/i18n';

interface AutomationPageProps {
  settings: AppSettings;
  onSaveSettings: (settings: AppSettings) => Promise<void>;
  onAddDownload?: (url: string, destDir?: string) => Promise<any>;
}

export const AutomationPage: React.FC<AutomationPageProps> = ({
  settings,
  onSaveSettings,
  onAddDownload,
}) => {
  const { t } = useI18n();
  const [activeTab, setActiveTab] = useState<'rules' | 'rss' | 'watched' | 'cloud' | 'protocols' | 'cli'>('rules');

  // Rules state
  const [rules, setRules] = useState<AutomationRule[]>([]);
  const [editingRule, setEditingRule] = useState<AutomationRule | null>(null);
  const [loadingRules, setLoadingRules] = useState(false);

  // RSS state
  const [feeds, setFeeds] = useState<RssFeed[]>([]);
  const [loadingFeeds, setLoadingFeeds] = useState(false);
  const [checkingFeedId, setCheckingFeedId] = useState<string | null>(null);
  const [feedItemsModal, setFeedItemsModal] = useState<{ feedName: string; items: RssItem[] } | null>(null);
  const [showAddFeedModal, setShowAddFeedModal] = useState(false);
  const [newFeed, setNewFeed] = useState<Partial<RssFeed>>({
    name: '',
    url: '',
    filter_regex: '',
    target_dir: '',
    check_interval_mins: 30,
    enabled: true,
  });

  // Cloud & Watched folder state
  const [rcloneStatus, setRcloneStatus] = useState<RcloneStatus | null>(null);
  const [scanningWatched, setScanningWatched] = useState(false);
  const [scanMessage, setScanMessage] = useState<string | null>(null);
  const [copiedCli, setCopiedCli] = useState<string | null>(null);

  // Form state for watched folder settings
  const [watchedEnabled, setWatchedEnabled] = useState(settings.watched_folder_enabled ?? false);
  const [watchedPath, setWatchedPath] = useState(settings.watched_folder_path ?? '');
  const [watchedAction, setWatchedAction] = useState(settings.watched_folder_action ?? 'rename');

  // Form state for rclone settings
  const [rcloneEnabled, setRcloneEnabled] = useState(settings.rclone_auto_upload_enabled ?? false);
  const [rcloneRemote, setRcloneRemote] = useState(settings.rclone_remote_target ?? '');
  const [rcloneDelete, setRcloneDelete] = useState(settings.rclone_delete_after_upload ?? false);

  const [savingSettings, setSavingSettings] = useState(false);
  const [saveSuccessMsg, setSaveSuccessMsg] = useState<string | null>(null);

  // Extended Protocols state (v1.20)
  const [webdavUrl, setWebdavUrl] = useState('https://cloud.example.com/remote.php/dav/files/user/');
  const [webdavUser, setWebdavUser] = useState('');
  const [webdavPass, setWebdavPass] = useState('');
  const [webdavResources, setWebdavResources] = useState<WebDavResource[]>([]);
  const [loadingWebdav, setLoadingWebdav] = useState(false);
  const [webdavError, setWebdavError] = useState<string | null>(null);

  const [s3Url, setS3Url] = useState('s3://my-bucket/archives/data.zip');
  const [s3Region, setS3Region] = useState('eu-west-1');
  const [s3AccessKey, setS3AccessKey] = useState('');
  const [s3SecretKey, setS3SecretKey] = useState('');
  const [resolvedS3Url, setResolvedS3Url] = useState<string | null>(null);

  const [inspectUrlInput, setInspectUrlInput] = useState('');
  const [inspectedProto, setInspectedProto] = useState<ExtendedProtocolInfo | null>(null);
  const [registeringHdm, setRegisteringHdm] = useState(false);
  const [hdmRegisteredMsg, setHdmRegisteredMsg] = useState<string | null>(null);

  // Load initial data
  useEffect(() => {
    loadRulesData();
    loadFeedsData();
    loadRcloneData();
  }, []);

  const loadRulesData = async () => {
    setLoadingRules(true);
    try {
      const data = await apiGetRules();
      setRules(data);
    } catch (e) {
      console.error('Failed to load rules:', e);
    } finally {
      setLoadingRules(false);
    }
  };

  const loadFeedsData = async () => {
    setLoadingFeeds(true);
    try {
      const data = await apiGetRssFeeds();
      setFeeds(data);
    } catch (e) {
      console.error('Failed to load RSS feeds:', e);
    } finally {
      setLoadingFeeds(false);
    }
  };

  const loadRcloneData = async () => {
    try {
      const data = await apiGetRcloneStatus();
      setRcloneStatus(data);
    } catch (e) {
      console.error('Failed to load rclone status:', e);
    }
  };

  const handleSaveRule = async (rule: AutomationRule) => {
    try {
      await apiSaveRule(rule);
      setEditingRule(null);
      await loadRulesData();
    } catch (e: any) {
      alert(`Erreur enregistrement règle : ${e?.message || e}`);
    }
  };

  const handleDeleteRule = async (id: string) => {
    if (confirm('Voulez-vous supprimer cette règle d\'automatisation ?')) {
      await apiDeleteRule(id);
      await loadRulesData();
    }
  };

  const handleToggleRule = async (rule: AutomationRule) => {
    const updated = { ...rule, enabled: !rule.enabled };
    await apiSaveRule(updated);
    await loadRulesData();
  };

  const handleSaveFeed = async () => {
    if (!newFeed.name || !newFeed.url) return;
    const feed: RssFeed = {
      id: `feed_${Date.now()}`,
      name: newFeed.name,
      url: newFeed.url,
      filter_regex: newFeed.filter_regex || null,
      target_dir: newFeed.target_dir || null,
      category: newFeed.category || null,
      check_interval_mins: newFeed.check_interval_mins || 30,
      enabled: newFeed.enabled ?? true,
    };
    await apiSaveRssFeed(feed);
    setShowAddFeedModal(false);
    setNewFeed({ name: '', url: '', filter_regex: '', target_dir: '', check_interval_mins: 30, enabled: true });
    await loadFeedsData();
  };

  const handleDeleteFeed = async (id: string) => {
    if (confirm('Voulez-vous supprimer ce flux RSS ?')) {
      await apiDeleteRssFeed(id);
      await loadFeedsData();
    }
  };

  const handleCheckFeedNow = async (feed: RssFeed) => {
    setCheckingFeedId(feed.id);
    try {
      const items = await apiCheckRssFeedNow(feed.id);
      setFeedItemsModal({ feedName: feed.name, items });
    } catch (e: any) {
      alert(`Erreur lecture du flux : ${e?.message || e}`);
    } finally {
      setCheckingFeedId(null);
    }
  };

  const handleTriggerWatchedScan = async () => {
    setScanningWatched(true);
    setScanMessage(null);
    try {
      const count = await apiTriggerWatchedFolderScan();
      setScanMessage(`${count} ressource(s) ingérée(s) depuis le dossier surveillé.`);
    } catch (e: any) {
      setScanMessage(`Erreur de scan : ${e?.message || e}`);
    } finally {
      setScanningWatched(false);
    }
  };

  const handleSaveWatchedAndCloudSettings = async () => {
    setSavingSettings(true);
    setSaveSuccessMsg(null);
    try {
      const updated: AppSettings = {
        ...settings,
        watched_folder_enabled: watchedEnabled,
        watched_folder_path: watchedPath,
        watched_folder_action: watchedAction as any,
        rclone_auto_upload_enabled: rcloneEnabled,
        rclone_remote_target: rcloneRemote,
        rclone_delete_after_upload: rcloneDelete,
      };
      await onSaveSettings(updated);
      setSaveSuccessMsg('Paramètres d\'automatisation sauvegardés avec succès !');
      setTimeout(() => setSaveSuccessMsg(null), 3000);
    } catch (e: any) {
      alert(`Erreur enregistrement : ${e?.message || e}`);
    } finally {
      setSavingSettings(false);
    }
  };

  const handleListWebdav = async () => {
    if (!webdavUrl.trim()) return;
    setLoadingWebdav(true);
    setWebdavError(null);
    try {
      const res = await apiListWebDavDirectory(
        webdavUrl.trim(),
        webdavUser || undefined,
        webdavPass || undefined,
        undefined
      );
      setWebdavResources(res);
    } catch (e: any) {
      setWebdavError(typeof e === 'string' ? e : e?.message || 'Erreur requête WebDAV PROPFIND');
    } finally {
      setLoadingWebdav(false);
    }
  };

  const handleResolveS3 = async () => {
    if (!s3Url.trim()) return;
    try {
      const res = await apiResolveS3Url(
        s3Url.trim(),
        s3Region || undefined,
        s3AccessKey || undefined,
        s3SecretKey || undefined
      );
      setResolvedS3Url(res);
    } catch (e: any) {
      alert(`Erreur signature S3 : ${e?.message || e}`);
    }
  };

  const handleInspectUrl = async (input: string) => {
    setInspectUrlInput(input);
    if (!input.trim()) {
      setInspectedProto(null);
      return;
    }
    try {
      const info = await apiInspectExtendedUrl(input.trim());
      setInspectedProto(info);
    } catch {}
  };

  const handleRegisterHdm = async () => {
    setRegisteringHdm(true);
    setHdmRegisteredMsg(null);
    try {
      await apiRegisterHdmProtocol();
      setHdmRegisteredMsg('Schéma hdm:// enregistré avec succès dans le registre système !');
    } catch (e: any) {
      setHdmRegisteredMsg(`Erreur : ${e?.message || e}`);
    } finally {
      setRegisteringHdm(false);
    }
  };

  const copyToClipboard = (text: string, id: string) => {
    navigator.clipboard.writeText(text);
    setCopiedCli(id);
    setTimeout(() => setCopiedCli(null), 2000);
  };

  return (
    <div className="flex-1 flex flex-col h-full bg-[#0B0F17] overflow-y-auto text-slate-200">
      {/* Top Header */}
      <div className="border-b border-slate-800 bg-slate-900/60 p-6 backdrop-blur">
        <div className="max-w-6xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3">
            <div className="p-3 rounded-2xl bg-gradient-to-tr from-cyan-600 to-blue-600 shadow-glow-cyan/20">
              <Workflow className="w-6 h-6 text-white" />
            </div>
            <div>
              <h1 className="text-xl font-bold text-white tracking-wide">
                {t('automation.title')}
              </h1>
              <p className="text-xs text-slate-400">
                {t('automation.subtitle')}
              </p>
            </div>
          </div>

          <div className="flex items-center gap-2">
            <span className="text-[11px] font-mono px-2.5 py-1 rounded-full bg-cyan-950/60 border border-cyan-500/30 text-cyan-400">
              Roadmap v1.19 Active
            </span>
          </div>
        </div>
      </div>

      {/* Navigation Tabs */}
      <div className="border-b border-slate-800/80 bg-slate-950/40 px-6">
        <div className="max-w-6xl mx-auto flex items-center gap-3 py-2 text-xs">
          <button
            onClick={() => setActiveTab('rules')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-medium transition-all ${
              activeTab === 'rules'
                ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
            }`}
          >
            <Workflow className="w-4 h-4" />
            <span>{t('automation.tabRules')}</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-800 text-slate-300">
              {rules.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('rss')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-medium transition-all ${
              activeTab === 'rss'
                ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
            }`}
          >
            <Rss className="w-4 h-4" />
            <span>{t('automation.tabRss')}</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-slate-800 text-slate-300">
              {feeds.length}
            </span>
          </button>

          <button
            onClick={() => setActiveTab('watched')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-medium transition-all ${
              activeTab === 'watched'
                ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
            }`}
          >
            <FolderSync className="w-4 h-4" />
            <span>{t('automation.tabWatched')}</span>
            {watchedEnabled && (
              <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('cloud')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-medium transition-all ${
              activeTab === 'cloud'
                ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
            }`}
          >
            <Cloud className="w-4 h-4" />
            <span>{t('automation.tabCloud')}</span>
            {rcloneStatus?.is_available && (
              <span className="w-2 h-2 rounded-full bg-cyan-400" />
            )}
          </button>

          <button
            onClick={() => setActiveTab('protocols')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-medium transition-all ${
              activeTab === 'protocols'
                ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
            }`}
          >
            <Server className="w-4 h-4" />
            <span>{t('automation.tabProtocols')}</span>
            <span className="text-[10px] px-1.5 py-0.2 rounded-full bg-cyan-950 text-cyan-300 font-mono">
              v1.20
            </span>
          </button>

          <button
            onClick={() => setActiveTab('cli')}
            className={`flex items-center gap-2 px-3.5 py-2 rounded-lg font-medium transition-all ${
              activeTab === 'cli'
                ? 'bg-cyan-500/10 text-cyan-400 border border-cyan-500/30'
                : 'text-slate-400 hover:text-white hover:bg-slate-800/40'
            }`}
          >
            <Terminal className="w-4 h-4" />
            <span>{t('automation.tabCli')}</span>
          </button>
        </div>
      </div>

      {/* Main Content Area */}
      <div className="max-w-6xl mx-auto w-full p-6 space-y-6">
        {/* TAB 1: RULES ENGINE */}
        {activeTab === 'rules' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-white">Règles Conditionnelles Prioritaires</h2>
                <p className="text-xs text-slate-400">
                  Déclenchez des actions spécifiques dès l'ajout d'une URL selon son domaine, son extension, sa taille ou regex
                </p>
              </div>
              <div className="flex items-center gap-3">
                {loadingRules && <RefreshCw className="w-4 h-4 animate-spin text-cyan-400" />}
                <button
                  onClick={() =>
                    setEditingRule({
                      id: `rule_${Date.now()}`,
                      name: 'Nouvelle Règle',
                      enabled: true,
                      priority: rules.length + 1,
                      conditions: [{ field: 'extension', operator: 'equals', value: 'iso' }],
                      actions: [{ action_type: 'set_dir', value: 'C:\\Downloads\\ISOs' }],
                    })
                  }
                  className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-medium text-xs transition-colors shadow-glow-cyan/20 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Créer une Règle</span>
                </button>
              </div>
            </div>

            {rules.length === 0 ? (
              <div className="p-8 rounded-2xl border border-dashed border-slate-800 bg-slate-900/30 text-center space-y-3">
                <Workflow className="w-10 h-10 text-slate-600 mx-auto" />
                <div className="text-sm font-medium text-slate-300">Aucune règle définie</div>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Automatisez le routage vers des sous-dossiers, ajustez le nombre de flux pour les hébergeurs lents ou exécutez un script post-téléchargement.
                </p>
              </div>
            ) : (
              <div className="space-y-3">
                {rules.map((rule) => (
                  <div
                    key={rule.id}
                    className={`p-4 rounded-xl border transition-all ${
                      rule.enabled
                        ? 'bg-slate-900/70 border-slate-800 hover:border-slate-700'
                        : 'bg-slate-950/40 border-slate-900 opacity-60'
                    }`}
                  >
                    <div className="flex items-start justify-between gap-4">
                      <div className="space-y-2 flex-1">
                        <div className="flex items-center gap-2.5">
                          <button
                            onClick={() => handleToggleRule(rule)}
                            className={`w-4 h-4 rounded flex items-center justify-center border transition-colors ${
                              rule.enabled
                                ? 'bg-cyan-600 border-cyan-500 text-white'
                                : 'border-slate-700 bg-slate-950'
                            }`}
                          >
                            {rule.enabled && <Check className="w-3 h-3" />}
                          </button>
                          <span className="font-semibold text-sm text-white">{rule.name}</span>
                          <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-400">
                            Priorité #{rule.priority}
                          </span>
                        </div>

                        {/* Conditions summary */}
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="text-slate-400 font-semibold text-[11px]">SI :</span>
                          {rule.conditions.map((c, i) => (
                            <span
                              key={i}
                              className="px-2 py-0.5 rounded-md bg-slate-800/80 border border-slate-700 font-mono text-[11px] text-cyan-300"
                            >
                              {c.field} {c.operator} "{c.value}"
                            </span>
                          ))}
                        </div>

                        {/* Actions summary */}
                        <div className="flex flex-wrap items-center gap-1.5 text-xs">
                          <span className="text-slate-400 font-semibold text-[11px]">ALORS :</span>
                          {rule.actions.map((a, i) => (
                            <span
                              key={i}
                              className="px-2 py-0.5 rounded-md bg-cyan-950/50 border border-cyan-800/40 font-mono text-[11px] text-cyan-200"
                            >
                              {a.action_type} ➔ {a.value}
                            </span>
                          ))}
                        </div>
                      </div>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => setEditingRule(rule)}
                          className="p-2 rounded-lg bg-slate-800/60 hover:bg-slate-800 text-slate-300 hover:text-white transition-colors cursor-pointer"
                          title="Modifier la règle"
                        >
                          <Edit2 className="w-3.5 h-3.5" />
                        </button>
                        <button
                          onClick={() => handleDeleteRule(rule.id)}
                          className="p-2 rounded-lg bg-slate-800/60 hover:bg-rose-950/60 text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
                          title="Supprimer la règle"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 2: RSS / ATOM FEEDS */}
        {activeTab === 'rss' && (
          <div className="space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-semibold text-white">Flux RSS / Atom avec Filtrage Regex</h2>
                <p className="text-xs text-slate-400">
                  Surveillez des flux de podcasts, distributions Linux ou trackers torrent et lancez automatiquement les nouveaux items
                </p>
              </div>
              <div className="flex items-center gap-3">
                {loadingFeeds && <RefreshCw className="w-4 h-4 animate-spin text-cyan-400" />}
                <button
                  onClick={() => setShowAddFeedModal(true)}
                  className="flex items-center gap-2 px-3.5 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-medium text-xs transition-colors shadow-glow-cyan/20 cursor-pointer"
                >
                  <Plus className="w-4 h-4" />
                  <span>Ajouter un Flux RSS</span>
                </button>
              </div>
            </div>

            {feeds.length === 0 ? (
              <div className="p-8 rounded-2xl border border-dashed border-slate-800 bg-slate-900/30 text-center space-y-3">
                <Rss className="w-10 h-10 text-slate-600 mx-auto" />
                <div className="text-sm font-medium text-slate-300">Aucun flux RSS configuré</div>
                <p className="text-xs text-slate-500 max-w-md mx-auto">
                  Ajoutez l'URL d'un flux RSS 2.0 ou Atom. Hyper DM inspectera régulièrement les balises d'enclosure ou liens pour initier le téléchargement.
                </p>
              </div>
            ) : (
              <div className="grid grid-cols-1 md:grid-cols-2 gap-4">
                {feeds.map((feed) => (
                  <div
                    key={feed.id}
                    className="p-4 rounded-xl border border-slate-800 bg-slate-900/60 space-y-3 flex flex-col justify-between"
                  >
                    <div className="space-y-2">
                      <div className="flex items-center justify-between">
                        <div className="flex items-center gap-2 font-semibold text-white">
                          <Rss className="w-4 h-4 text-amber-400" />
                          <span>{feed.name}</span>
                        </div>
                        <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 text-slate-400">
                          Toutes les {feed.check_interval_mins} min
                        </span>
                      </div>

                      <div className="text-xs text-slate-400 font-mono truncate" title={feed.url}>
                        {feed.url}
                      </div>

                      {feed.filter_regex && (
                        <div className="text-[11px] font-mono text-cyan-300 bg-slate-950/60 p-1.5 rounded border border-slate-800">
                          Regex : {feed.filter_regex}
                        </div>
                      )}
                    </div>

                    <div className="flex items-center justify-between pt-2 border-t border-slate-800/80">
                      <span className="text-[10px] text-slate-500">
                        {feed.last_checked ? `Vérifié le ${new Date(feed.last_checked).toLocaleTimeString()}` : 'Jamais vérifié'}
                      </span>

                      <div className="flex items-center gap-2">
                        <button
                          onClick={() => handleCheckFeedNow(feed)}
                          disabled={checkingFeedId === feed.id}
                          className="flex items-center gap-1.5 px-2.5 py-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-xs text-white transition-colors disabled:opacity-50 cursor-pointer"
                        >
                          <RefreshCw className={`w-3.5 h-3.5 ${checkingFeedId === feed.id ? 'animate-spin' : ''}`} />
                          <span>Vérifier</span>
                        </button>
                        <button
                          onClick={() => handleDeleteFeed(feed.id)}
                          className="p-1.5 rounded-lg bg-slate-800 hover:bg-rose-950/60 text-slate-400 hover:text-rose-400 transition-colors cursor-pointer"
                        >
                          <Trash2 className="w-3.5 h-3.5" />
                        </button>
                      </div>
                    </div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* TAB 3: WATCHED FOLDER */}
        {activeTab === 'watched' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-base font-semibold text-white">Dossier Surveillé ("Watched Folder")</h2>
              <p className="text-xs text-slate-400">
                Déposez des fichiers .torrent, .metalink, raccourcis .url ou listes de liens .txt dans un dossier surveillé pour les lancer automatiquement
              </p>
            </div>

            <div className="p-5 rounded-2xl border border-slate-800 bg-slate-900/60 space-y-5">
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <div className="text-sm font-semibold text-white">Activer le dossier surveillé</div>
                  <div className="text-xs text-slate-400">
                    Scanne le dossier désigné et ingère les fichiers supportés dès leur apparition
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={watchedEnabled}
                  onChange={(e) => setWatchedEnabled(e.target.checked)}
                  className="w-5 h-5 accent-cyan-500 rounded cursor-pointer"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-300">Chemin du dossier surveillé</label>
                <div className="flex gap-2">
                  <input
                    type="text"
                    value={watchedPath}
                    onChange={(e) => setWatchedPath(e.target.value)}
                    placeholder="ex: C:\Users\User\Downloads\Watched"
                    className="flex-1 glass-input rounded-xl px-3 py-2 text-xs font-mono text-white placeholder-slate-500"
                  />
                  <button
                    onClick={handleTriggerWatchedScan}
                    disabled={scanningWatched || !watchedPath}
                    className="flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold disabled:opacity-50 transition-colors cursor-pointer"
                  >
                    <RefreshCw className={`w-3.5 h-3.5 ${scanningWatched ? 'animate-spin' : ''}`} />
                    <span>Scanner maintenant</span>
                  </button>
                </div>
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-300">Action après traitement du fichier</label>
                <div className="grid grid-cols-3 gap-3">
                  {[
                    { id: 'rename', title: 'Renommer (.added)', desc: 'Garde le fichier avec extension .added' },
                    { id: 'move', title: 'Déplacer (processed/)', desc: 'Archive dans le sous-dossier processed' },
                    { id: 'delete', title: 'Supprimer', desc: 'Efface le fichier source après ingestion' },
                  ].map((act) => (
                    <button
                      key={act.id}
                      type="button"
                      onClick={() => setWatchedAction(act.id as any)}
                      className={`p-3 rounded-xl border text-left transition-all cursor-pointer ${
                        watchedAction === act.id
                          ? 'bg-cyan-950/40 border-cyan-500 text-white'
                          : 'bg-slate-950/40 border-slate-800 text-slate-400 hover:border-slate-700'
                      }`}
                    >
                      <div className="font-semibold text-xs text-white">{act.title}</div>
                      <div className="text-[10px] text-slate-400">{act.desc}</div>
                    </button>
                  ))}
                </div>
              </div>

              {scanMessage && (
                <div className="p-3 rounded-xl bg-cyan-950/40 border border-cyan-800/40 text-cyan-300 text-xs font-mono">
                  {scanMessage}
                </div>
              )}

              <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
                {saveSuccessMsg ? (
                  <span className="text-emerald-400 text-xs font-semibold flex items-center gap-1.5">
                    <Check className="w-4 h-4" />
                    {saveSuccessMsg}
                  </span>
                ) : <span />}
                <button
                  onClick={handleSaveWatchedAndCloudSettings}
                  disabled={savingSettings}
                  className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  {savingSettings ? 'Enregistrement...' : 'Enregistrer la configuration'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 4: CLOUD SYNC (RCLONE) */}
        {activeTab === 'cloud' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-base font-semibold text-white">Synchronisation Cloud via Rclone</h2>
              <p className="text-xs text-slate-400">
                Téléversez automatiquement les fichiers terminés vers Google Drive, OneDrive, S3, Dropbox, Mega ou serveurs SFTP
              </p>
            </div>

            <div className="p-5 rounded-2xl border border-slate-800 bg-slate-900/60 space-y-5">
              {/* Rclone status badge */}
              <div className="flex items-center justify-between p-3.5 rounded-xl bg-slate-950/60 border border-slate-800">
                <div className="flex items-center gap-3">
                  <Cloud className="w-5 h-5 text-cyan-400" />
                  <div>
                    <div className="text-xs font-semibold text-white">Statut Rclone binaire</div>
                    <div className="text-[11px] font-mono text-slate-400">
                      {rcloneStatus?.is_available ? rcloneStatus.version : 'Binaire rclone non détecté dans le PATH'}
                    </div>
                  </div>
                </div>
                <div className="flex items-center gap-2">
                  <span
                    className={`text-[11px] font-semibold px-2.5 py-1 rounded-full ${
                      rcloneStatus?.is_available
                        ? 'bg-emerald-500/10 text-emerald-400 border border-emerald-500/30'
                        : 'bg-amber-500/10 text-amber-400 border border-amber-500/30'
                    }`}
                  >
                    {rcloneStatus?.is_available ? 'Disponible' : 'Non détecté'}
                  </span>
                  <button
                    onClick={loadRcloneData}
                    className="p-1.5 rounded-lg bg-slate-800 hover:bg-slate-700 text-slate-300"
                    title="Actualiser"
                  >
                    <RefreshCw className="w-3.5 h-3.5" />
                  </button>
                </div>
              </div>

              {/* Rclone settings */}
              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <div className="text-sm font-semibold text-white">Téléversement automatique dès achèvement</div>
                  <div className="text-xs text-slate-400">
                    Transfère le fichier téléchargé vers le stockage distant sélectionné
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={rcloneEnabled}
                  onChange={(e) => setRcloneEnabled(e.target.checked)}
                  className="w-5 h-5 accent-cyan-500 rounded cursor-pointer"
                />
              </div>

              <div className="space-y-2">
                <label className="text-xs font-semibold text-slate-300">
                  Cible de remote Rclone (ex: <code className="text-cyan-400">gdrive:Backups/Downloads</code>)
                </label>
                {rcloneStatus?.remotes && rcloneStatus.remotes.length > 0 && (
                  <div className="flex flex-wrap gap-1.5 mb-1.5">
                    {rcloneStatus.remotes.map((remote) => (
                      <button
                        key={remote}
                        type="button"
                        onClick={() => setRcloneRemote(remote)}
                        className="text-[10px] font-mono px-2 py-0.5 rounded bg-slate-800 hover:bg-slate-700 text-slate-300 cursor-pointer"
                      >
                        {remote}
                      </button>
                    ))}
                  </div>
                )}
                <input
                  type="text"
                  value={rcloneRemote}
                  onChange={(e) => setRcloneRemote(e.target.value)}
                  placeholder="remote:chemin/dossier"
                  className="w-full glass-input rounded-xl px-3 py-2 text-xs font-mono text-white placeholder-slate-500"
                />
              </div>

              <div className="flex items-center justify-between">
                <div className="space-y-0.5">
                  <div className="text-xs font-semibold text-slate-300">Supprimer le fichier local après envoi réussi</div>
                  <div className="text-[11px] text-slate-400">
                    Libère immédiatement l'espace disque sur votre SSD ou machine locale
                  </div>
                </div>
                <input
                  type="checkbox"
                  checked={rcloneDelete}
                  onChange={(e) => setRcloneDelete(e.target.checked)}
                  className="w-4 h-4 accent-cyan-500 rounded cursor-pointer"
                />
              </div>

              <div className="pt-3 border-t border-slate-800 flex items-center justify-between">
                {saveSuccessMsg ? (
                  <span className="text-emerald-400 text-xs font-semibold flex items-center gap-1.5">
                    <Check className="w-4 h-4" />
                    {saveSuccessMsg}
                  </span>
                ) : <span />}
                <button
                  onClick={handleSaveWatchedAndCloudSettings}
                  disabled={savingSettings}
                  className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold transition-colors cursor-pointer"
                >
                  {savingSettings ? 'Enregistrement...' : 'Enregistrer la configuration Cloud'}
                </button>
              </div>
            </div>
          </div>
        )}

        {/* TAB 5: EXTENDED PROTOCOLS (SFTP, FTP, S3, WEBDAV, HDM) */}
        {activeTab === 'protocols' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-base font-semibold text-white">Protocoles Étendus & Stockage Distant (v1.20)</h2>
              <p className="text-xs text-slate-400">
                Support natif SFTP (SSH), FTP/FTPS avec reprise REST, WebDAV PROPFIND, connecteur S3 SigV4 et protocole d'URL hdm://
              </p>
            </div>

            {/* SECTION 1: WEBDAV REMOTE BROWSER */}
            <div className="p-5 rounded-2xl border border-slate-800 bg-slate-900/60 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-semibold text-white text-sm">
                  <FolderOpen className="w-4 h-4 text-cyan-400" />
                  <span>Explorateur WebDAV Distant (Nextcloud, ownCloud, NAS Synology)</span>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-950/80 text-cyan-400 border border-cyan-800/40">
                  PROPFIND XML Multi-Status
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="md:col-span-2">
                  <label className="font-semibold text-slate-300">URL du dossier WebDAV</label>
                  <div className="flex gap-2 mt-1">
                    <input
                      type="text"
                      value={webdavUrl}
                      onChange={(e) => setWebdavUrl(e.target.value)}
                      placeholder="https://cloud.example.com/remote.php/dav/files/user/"
                      className="flex-1 glass-input rounded-xl px-3 py-2 text-xs font-mono text-white placeholder-slate-500"
                    />
                    <button
                      onClick={handleListWebdav}
                      disabled={loadingWebdav || !webdavUrl.trim()}
                      className="flex items-center gap-2 px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-xs transition-colors disabled:opacity-50 cursor-pointer"
                    >
                      <RefreshCw className={`w-3.5 h-3.5 ${loadingWebdav ? 'animate-spin' : ''}`} />
                      <span>Explorer</span>
                    </button>
                  </div>
                </div>

                <div>
                  <label className="font-semibold text-slate-300">Nom d'utilisateur (Optionnel)</label>
                  <input
                    type="text"
                    value={webdavUser}
                    onChange={(e) => setWebdavUser(e.target.value)}
                    placeholder="user"
                    className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white mt-1"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-300">Mot de passe ou Jeton d'application</label>
                  <input
                    type="password"
                    value={webdavPass}
                    onChange={(e) => setWebdavPass(e.target.value)}
                    placeholder="••••••••••••"
                    className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white mt-1"
                  />
                </div>
              </div>

              {webdavError && (
                <div className="p-3 rounded-xl bg-rose-950/40 border border-rose-800/40 text-rose-300 text-xs font-mono">
                  {webdavError}
                </div>
              )}

              {webdavResources.length > 0 && (
                <div className="space-y-2 pt-2 border-t border-slate-800">
                  <div className="text-xs font-semibold text-slate-300">
                    Fichiers trouvés sur le serveur ({webdavResources.length}) :
                  </div>
                  <div className="max-h-60 overflow-y-auto space-y-1.5 pr-1">
                    {webdavResources.map((res, i) => (
                      <div
                        key={i}
                        className="p-2.5 rounded-xl bg-slate-950/70 border border-slate-800 flex items-center justify-between text-xs gap-3"
                      >
                        <div className="flex items-center gap-2.5 truncate">
                          {res.is_directory ? (
                            <FolderOpen className="w-4 h-4 text-amber-400 shrink-0" />
                          ) : (
                            <Server className="w-4 h-4 text-cyan-400 shrink-0" />
                          )}
                          <span className="font-medium text-white truncate" title={res.href}>
                            {res.name}
                          </span>
                          {res.content_length && (
                            <span className="text-[10px] text-slate-400 font-mono">
                              ({(res.content_length / 1048576).toFixed(1)} Mo)
                            </span>
                          )}
                        </div>

                        {!res.is_directory && onAddDownload && (
                          <button
                            onClick={() => {
                              const base = webdavUrl.replace(/\/+$/, '');
                              const full = res.href.startsWith('http') ? res.href : `${base}/${res.name}`;
                              onAddDownload(full);
                            }}
                            className="px-2.5 py-1 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white font-semibold text-[11px] flex items-center gap-1 shrink-0 cursor-pointer"
                          >
                            <Play className="w-3 h-3" />
                            <span>Télécharger</span>
                          </button>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
              )}
            </div>

            {/* SECTION 2: S3 OBJECT STORAGE & SIGV4 */}
            <div className="p-5 rounded-2xl border border-slate-800 bg-slate-900/60 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-semibold text-white text-sm">
                  <Cloud className="w-4 h-4 text-cyan-400" />
                  <span>Stockage Objet S3, MinIO & Wasabi (AWS Signature V4)</span>
                </div>
                <span className="text-[10px] font-mono px-2 py-0.5 rounded bg-cyan-950/80 text-cyan-400 border border-cyan-800/40">
                  s3:// & Presigned URLs
                </span>
              </div>

              <div className="grid grid-cols-1 md:grid-cols-2 gap-3 text-xs">
                <div className="md:col-span-2">
                  <label className="font-semibold text-slate-300">URL S3 ou chemin s3://</label>
                  <input
                    type="text"
                    value={s3Url}
                    onChange={(e) => setS3Url(e.target.value)}
                    placeholder="s3://nom-bucket/chemin/fichier.zip"
                    className="w-full glass-input rounded-xl px-3 py-2 text-xs font-mono text-white mt-1"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-300">Région AWS</label>
                  <input
                    type="text"
                    value={s3Region}
                    onChange={(e) => setS3Region(e.target.value)}
                    placeholder="eu-west-1"
                    className="w-full glass-input rounded-xl px-3 py-2 text-xs font-mono text-white mt-1"
                  />
                </div>

                <div>
                  <label className="font-semibold text-slate-300">Access Key ID</label>
                  <input
                    type="text"
                    value={s3AccessKey}
                    onChange={(e) => setS3AccessKey(e.target.value)}
                    placeholder="AKIA..."
                    className="w-full glass-input rounded-xl px-3 py-2 text-xs font-mono text-white mt-1"
                  />
                </div>

                <div className="md:col-span-2">
                  <label className="font-semibold text-slate-300">Secret Access Key</label>
                  <input
                    type="password"
                    value={s3SecretKey}
                    onChange={(e) => setS3SecretKey(e.target.value)}
                    placeholder="Secret Key S3"
                    className="w-full glass-input rounded-xl px-3 py-2 text-xs font-mono text-white mt-1"
                  />
                </div>
              </div>

              <div className="flex items-center justify-between pt-2 border-t border-slate-800">
                {resolvedS3Url ? (
                  <div className="flex items-center gap-2 truncate text-xs text-cyan-300 font-mono">
                    <Check className="w-4 h-4 text-emerald-400 shrink-0" />
                    <span className="truncate" title={resolvedS3Url}>Prêt : {resolvedS3Url}</span>
                  </div>
                ) : <span />}

                <div className="flex gap-2">
                  <button
                    onClick={handleResolveS3}
                    className="px-3.5 py-1.5 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white transition-colors cursor-pointer"
                  >
                    Générer Signature SigV4
                  </button>
                  {resolvedS3Url && onAddDownload && (
                    <button
                      onClick={() => onAddDownload(resolvedS3Url)}
                      className="px-4 py-1.5 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-xs font-semibold text-white transition-colors cursor-pointer"
                    >
                      Lancer le téléchargement S3
                    </button>
                  )}
                </div>
              </div>
            </div>

            {/* SECTION 3: SYSTEM PROTOCOL HDM:// & INSPECTOR */}
            <div className="p-5 rounded-2xl border border-slate-800 bg-slate-900/60 space-y-4">
              <div className="flex items-center justify-between">
                <div className="flex items-center gap-2 font-semibold text-white text-sm">
                  <Link className="w-4 h-4 text-amber-400" />
                  <span>Protocole Système Profond (hdm://) & Inspecteur SFTP/FTP</span>
                </div>
                <button
                  onClick={handleRegisterHdm}
                  disabled={registeringHdm}
                  className="px-3 py-1.5 rounded-xl bg-amber-600 hover:bg-amber-500 text-white font-semibold text-xs flex items-center gap-1.5 transition-colors cursor-pointer"
                >
                  <ShieldCheck className="w-3.5 h-3.5" />
                  <span>{registeringHdm ? 'Enregistrement...' : 'Enregistrer hdm:// dans Windows'}</span>
                </button>
              </div>

              {hdmRegisteredMsg && (
                <div className="p-3 rounded-xl bg-emerald-950/40 border border-emerald-800/40 text-emerald-300 text-xs font-mono">
                  {hdmRegisteredMsg}
                </div>
              )}

              <div className="space-y-2 text-xs">
                <label className="font-semibold text-slate-300">
                  Inspecter une URL distante (SFTP, FTPS, FTP, S3, WebDAV ou hdm://)
                </label>
                <input
                  type="text"
                  value={inspectUrlInput}
                  onChange={(e) => handleInspectUrl(e.target.value)}
                  placeholder="ex: sftp://user@server.com:22/file.iso ou hdm://add?url=https://..."
                  className="w-full glass-input rounded-xl px-3 py-2 text-xs font-mono text-white placeholder-slate-500"
                />

                {inspectedProto && (
                  <div className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-2">
                    <div className="flex items-center justify-between">
                      <span className="font-semibold text-white">{inspectedProto.display_name}</span>
                      <span className="text-[11px] font-mono px-2 py-0.5 rounded bg-cyan-950 text-cyan-300 uppercase">
                        {inspectedProto.protocol}
                      </span>
                    </div>
                    <div className="grid grid-cols-3 gap-2 text-[11px] font-mono text-slate-300">
                      <div>Port par défaut : <span className="text-cyan-400">{inspectedProto.default_port}</span></div>
                      <div>Reprise 206 : <span className="text-emerald-400">Supportée</span></div>
                      <div>Multi-flux : <span className="text-emerald-400">Supporté</span></div>
                    </div>
                  </div>
                )}
              </div>
            </div>
          </div>
        )}

        {/* TAB 6: CLI TERMINAL INTERFACE */}
        {activeTab === 'cli' && (
          <div className="space-y-6">
            <div>
              <h2 className="text-base font-semibold text-white">Interface Ligne de Commande (CLI)</h2>
              <p className="text-xs text-slate-400">
                Contrôlez le gestionnaire directement depuis votre terminal PowerShell, Bash ou script d'automatisation
              </p>
            </div>

            <div className="p-5 rounded-2xl border border-slate-800 bg-slate-900/60 space-y-4">
              <div className="text-xs text-slate-300">
                L'exécutable <code className="text-cyan-400 font-mono">hyper-download-manager.exe</code> peut être appelé en ligne de commande :
              </div>

              <div className="space-y-3">
                {[
                  {
                    title: 'Ajouter un téléchargement',
                    cmd: 'hyper-download-manager add https://releases.ubuntu.com/24.04/ubuntu-24.04.1-desktop-amd64.iso --streams 16',
                    desc: 'Transmet directement le lien vers l\'instance en arrière-plan',
                  },
                  {
                    title: 'Lister les téléchargements actifs',
                    cmd: 'hyper-download-manager list',
                    desc: 'Affiche un tableau synthétique avec vitesse et progression',
                  },
                  {
                    title: 'Sortie JSON scriptable',
                    cmd: 'hyper-download-manager list --json',
                    desc: 'Idéal pour le parsing automatisé dans des scripts Python ou scripts CI/CD',
                  },
                  {
                    title: 'Vérifier le statut du service',
                    cmd: 'hyper-download-manager status',
                    desc: 'Indique si le serveur local (port 9654) et le runtime sont opérationnels',
                  },
                ].map((item, idx) => (
                  <div key={idx} className="p-3.5 rounded-xl bg-slate-950 border border-slate-800 space-y-1.5">
                    <div className="flex items-center justify-between">
                      <span className="text-xs font-semibold text-slate-200">{item.title}</span>
                      <button
                        onClick={() => copyToClipboard(item.cmd, `cli_${idx}`)}
                        className="flex items-center gap-1 text-[11px] text-cyan-400 hover:text-cyan-300 font-mono cursor-pointer"
                      >
                        {copiedCli === `cli_${idx}` ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                        <span>{copiedCli === `cli_${idx}` ? 'Copié' : 'Copier'}</span>
                      </button>
                    </div>
                    <pre className="text-xs font-mono text-cyan-300 bg-slate-900/80 p-2 rounded border border-slate-800/80 overflow-x-auto">
                      {item.cmd}
                    </pre>
                    <div className="text-[10px] text-slate-400">{item.desc}</div>
                  </div>
                ))}
              </div>
            </div>
          </div>
        )}
      </div>

      {/* MODAL: EDIT / CREATE AUTOMATION RULE */}
      {editingRule && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="glass-card w-full max-w-xl rounded-2xl border border-slate-700 p-6 space-y-4 max-h-[90vh] overflow-y-auto">
            <h3 className="text-base font-bold text-white">Configurer la Règle d'Automatisation</h3>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-300">Nom de la règle</label>
                <input
                  type="text"
                  value={editingRule.name}
                  onChange={(e) => setEditingRule({ ...editingRule, name: e.target.value })}
                  className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white mt-1"
                />
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="font-semibold text-slate-300">Priorité (plus petit = évalué en premier)</label>
                  <input
                    type="number"
                    value={editingRule.priority}
                    onChange={(e) => setEditingRule({ ...editingRule, priority: parseInt(e.target.value) || 1 })}
                    className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white mt-1"
                  />
                </div>
                <div className="flex items-center gap-2 pt-5">
                  <input
                    type="checkbox"
                    checked={editingRule.enabled}
                    onChange={(e) => setEditingRule({ ...editingRule, enabled: e.target.checked })}
                    className="w-4 h-4 accent-cyan-500 rounded cursor-pointer"
                  />
                  <span className="font-semibold text-slate-200">Règle active</span>
                </div>
              </div>

              {/* Conditions */}
              <div className="space-y-2 pt-2 border-t border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-200">Conditions ("SI")</span>
                  <button
                    onClick={() =>
                      setEditingRule({
                        ...editingRule,
                        conditions: [
                          ...editingRule.conditions,
                          { field: 'extension', operator: 'equals', value: '' },
                        ],
                      })
                    }
                    className="text-[11px] text-cyan-400 hover:text-cyan-300 cursor-pointer"
                  >
                    + Ajouter condition
                  </button>
                </div>

                {editingRule.conditions.map((cond, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <select
                      value={cond.field}
                      onChange={(e) => {
                        const next = [...editingRule.conditions];
                        next[idx].field = e.target.value as ConditionField;
                        setEditingRule({ ...editingRule, conditions: next });
                      }}
                      className="glass-input rounded-lg px-2 py-1.5 text-xs text-white bg-slate-900"
                    >
                      <option value="extension">Extension fichier</option>
                      <option value="domain">Domaine hôte</option>
                      <option value="size_min">Taille min (Mo)</option>
                      <option value="size_max">Taille max (Mo)</option>
                      <option value="url_regex">Regex URL</option>
                      <option value="filename_regex">Regex Nom</option>
                      <option value="time_range">Plage horaire (HH:MM-HH:MM)</option>
                    </select>

                    <select
                      value={cond.operator}
                      onChange={(e) => {
                        const next = [...editingRule.conditions];
                        next[idx].operator = e.target.value as ConditionOperator;
                        setEditingRule({ ...editingRule, conditions: next });
                      }}
                      className="glass-input rounded-lg px-2 py-1.5 text-xs text-white bg-slate-900"
                    >
                      <option value="equals">Égal à</option>
                      <option value="contains">Contient</option>
                      <option value="matches">Correspond regex</option>
                      <option value="greater_than">Supérieur à</option>
                      <option value="less_than">Inférieur à</option>
                    </select>

                    <input
                      type="text"
                      value={cond.value}
                      placeholder="Valeur"
                      onChange={(e) => {
                        const next = [...editingRule.conditions];
                        next[idx].value = e.target.value;
                        setEditingRule({ ...editingRule, conditions: next });
                      }}
                      className="flex-1 glass-input rounded-lg px-2 py-1.5 text-xs text-white"
                    />

                    <button
                      onClick={() => {
                        const next = editingRule.conditions.filter((_, i) => i !== idx);
                        setEditingRule({ ...editingRule, conditions: next });
                      }}
                      className="p-1.5 text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>

              {/* Actions */}
              <div className="space-y-2 pt-2 border-t border-slate-800">
                <div className="flex items-center justify-between">
                  <span className="font-semibold text-slate-200">Actions ("ALORS")</span>
                  <button
                    onClick={() =>
                      setEditingRule({
                        ...editingRule,
                        actions: [
                          ...editingRule.actions,
                          { action_type: 'set_dir', value: '' },
                        ],
                      })
                    }
                    className="text-[11px] text-cyan-400 hover:text-cyan-300 cursor-pointer"
                  >
                    + Ajouter action
                  </button>
                </div>

                {editingRule.actions.map((act, idx) => (
                  <div key={idx} className="flex items-center gap-2">
                    <select
                      value={act.action_type}
                      onChange={(e) => {
                        const next = [...editingRule.actions];
                        next[idx].action_type = e.target.value as ActionType;
                        setEditingRule({ ...editingRule, actions: next });
                      }}
                      className="glass-input rounded-lg px-2 py-1.5 text-xs text-white bg-slate-900"
                    >
                      <option value="set_dir">Dossier destination</option>
                      <option value="set_streams">Nombre de flux</option>
                      <option value="set_speed_limit">Limite vitesse (Ko/s)</option>
                      <option value="set_tag">Ajouter tag</option>
                      <option value="auto_extract">Extraire archive</option>
                      <option value="rclone_upload">Cible rclone</option>
                      <option value="run_command">Script / Commande</option>
                    </select>

                    <input
                      type="text"
                      value={act.value}
                      placeholder="Valeur de l'action"
                      onChange={(e) => {
                        const next = [...editingRule.actions];
                        next[idx].value = e.target.value;
                        setEditingRule({ ...editingRule, actions: next });
                      }}
                      className="flex-1 glass-input rounded-lg px-2 py-1.5 text-xs text-white"
                    />

                    <button
                      onClick={() => {
                        const next = editingRule.actions.filter((_, i) => i !== idx);
                        setEditingRule({ ...editingRule, actions: next });
                      }}
                      className="p-1.5 text-slate-500 hover:text-rose-400"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                ))}
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800 flex justify-end gap-2">
              <button
                onClick={() => setEditingRule(null)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                Annuler
              </button>
              <button
                onClick={() => handleSaveRule(editingRule)}
                className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                Enregistrer la règle
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: ADD RSS FEED */}
      {showAddFeedModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="glass-card w-full max-w-md rounded-2xl border border-slate-700 p-6 space-y-4">
            <h3 className="text-base font-bold text-white">Ajouter un Flux RSS / Atom</h3>

            <div className="space-y-3 text-xs">
              <div>
                <label className="font-semibold text-slate-300">Nom du flux</label>
                <input
                  type="text"
                  value={newFeed.name}
                  onChange={(e) => setNewFeed({ ...newFeed, name: e.target.value })}
                  placeholder="ex: DistroWatch RSS"
                  className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white mt-1"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-300">URL du flux XML (RSS/Atom)</label>
                <input
                  type="text"
                  value={newFeed.url}
                  onChange={(e) => setNewFeed({ ...newFeed, url: e.target.value })}
                  placeholder="https://example.com/rss.xml"
                  className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white mt-1 font-mono"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-300">Filtre Regex (optionnel)</label>
                <input
                  type="text"
                  value={newFeed.filter_regex || ''}
                  onChange={(e) => setNewFeed({ ...newFeed, filter_regex: e.target.value })}
                  placeholder="ex: (?i)ubuntu|fedora"
                  className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white mt-1 font-mono"
                />
              </div>

              <div>
                <label className="font-semibold text-slate-300">Dossier de destination (optionnel)</label>
                <input
                  type="text"
                  value={newFeed.target_dir || ''}
                  onChange={(e) => setNewFeed({ ...newFeed, target_dir: e.target.value })}
                  placeholder="Dossier spécifique pour ce flux"
                  className="w-full glass-input rounded-xl px-3 py-2 text-xs text-white mt-1"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800 flex justify-end gap-2">
              <button
                onClick={() => setShowAddFeedModal(false)}
                className="px-4 py-2 rounded-xl bg-slate-800 hover:bg-slate-700 text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                Annuler
              </button>
              <button
                onClick={handleSaveFeed}
                className="px-4 py-2 rounded-xl bg-cyan-600 hover:bg-cyan-500 text-xs font-semibold text-white transition-colors cursor-pointer"
              >
                Ajouter le flux
              </button>
            </div>
          </div>
        </div>
      )}

      {/* MODAL: RSS FEED ITEMS VIEW */}
      {feedItemsModal && (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/80 backdrop-blur-sm">
          <div className="glass-card w-full max-w-2xl rounded-2xl border border-slate-700 p-6 space-y-4 max-h-[85vh] flex flex-col">
            <div className="flex items-center justify-between border-b border-slate-800 pb-3">
              <div>
                <h3 className="text-base font-bold text-white">{feedItemsModal.feedName}</h3>
                <p className="text-xs text-slate-400">
                  {feedItemsModal.items.length} ressource(s) trouvée(s) et filtrée(s)
                </p>
              </div>
              <button
                onClick={() => setFeedItemsModal(null)}
                className="text-slate-400 hover:text-white text-xs px-2 py-1 rounded bg-slate-800"
              >
                Fermer
              </button>
            </div>

            <div className="flex-1 overflow-y-auto space-y-2 pr-1">
              {feedItemsModal.items.map((item, idx) => (
                <div
                  key={idx}
                  className="p-3 rounded-xl bg-slate-950/60 border border-slate-800 flex items-center justify-between gap-3"
                >
                  <div className="space-y-0.5 truncate">
                    <div className="text-xs font-semibold text-white truncate" title={item.title}>
                      {item.title}
                    </div>
                    <div className="text-[10px] text-cyan-400 font-mono truncate" title={item.link}>
                      {item.enclosure_url || item.link}
                    </div>
                  </div>

                  {onAddDownload && (
                    <button
                      onClick={() => onAddDownload(item.enclosure_url || item.link)}
                      className="px-3 py-1.5 rounded-lg bg-cyan-600 hover:bg-cyan-500 text-white text-xs font-semibold flex items-center gap-1.5 transition-colors shrink-0 cursor-pointer"
                    >
                      <Play className="w-3 h-3" />
                      <span>Télécharger</span>
                    </button>
                  )}
                </div>
              ))}
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
