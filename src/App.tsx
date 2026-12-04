import React, { useState, useEffect, useMemo, useCallback, Suspense, lazy } from 'react';
import { Sidebar, CategoryFilter, ActiveView } from './components/layout/Sidebar';
import { Topbar } from './components/layout/Topbar';
import { DownloadList } from './components/downloads/DownloadList';
import { AddDownloadModal } from './components/downloads/AddDownloadModal';
import { SettingsModal } from './components/settings/SettingsModal';
import { ExtensionSnippetModal } from './components/settings/ExtensionSnippetModal';
import { Sha256Modal } from './components/downloads/Sha256Modal';
import { ServerDiagnosticModal } from './components/settings/ServerDiagnosticModal';
import { DownloadDetailModal } from './components/downloads/DownloadDetailModal';
import { UpdateUrlModal } from './components/downloads/UpdateUrlModal';
import { CommandPaletteModal } from './components/navigation/CommandPaletteModal';
import { FloatingSpeedWidget } from './components/widgets/FloatingSpeedWidget';
import { useDownloads } from './hooks/useDownloads';
import { useClipboardMonitor } from './hooks/useClipboardMonitor';
import { AppSettings, DownloadItem, GitHubReleaseAsset, GitHubUpdateCheckResult } from './types/download';
import {
  apiCheckGitHubUpdates,
  apiDownloadAndInstallUpdate,
  apiGetSettings,
  apiUpdateSettings,
  apiTriggerSystemAction,
} from './lib/tauri';
import { playDownloadCompleteChime } from './lib/audio';
import { I18nProvider, Language, useI18n } from './lib/i18n';
import { Sparkles, Download, ExternalLink, X as CloseIcon, RefreshCw } from 'lucide-react';

// Code-split heavy views and on-demand modals for ultra-fast startup and lower RAM usage
const ExplanationPage = lazy(() =>
  import('./components/guide/ExplanationPage').then((m) => ({ default: m.ExplanationPage }))
);
const RoadmapPage = lazy(() =>
  import('./components/roadmap/RoadmapPage').then((m) => ({ default: m.RoadmapPage }))
);
const AutomationPage = lazy(() =>
  import('./components/automation/AutomationPage').then((m) => ({ default: m.AutomationPage }))
);
const GroupsView = lazy(() =>
  import('./components/groups/GroupsView').then((m) => ({ default: m.GroupsView }))
);
const NetworkBenchmarkPage = lazy(() =>
  import('./components/benchmark/NetworkBenchmarkPage').then((m) => ({ default: m.NetworkBenchmarkPage }))
);
const BatchImportExportModal = lazy(() =>
  import('./components/downloads/BatchImportExportModal').then((m) => ({ default: m.BatchImportExportModal }))
);
const OnboardingWizardModal = lazy(() =>
  import('./components/settings/OnboardingWizardModal').then((m) => ({ default: m.OnboardingWizardModal }))
);
const SecurityModal = lazy(() =>
  import('./components/security/SecurityModal').then((m) => ({ default: m.SecurityModal }))
);
const ObservabilityModal = lazy(() =>
  import('./components/diagnostics/ObservabilityModal').then((m) => ({ default: m.ObservabilityModal }))
);
const SupplyChainModal = lazy(() =>
  import('./components/trust/SupplyChainModal').then((m) => ({ default: m.SupplyChainModal }))
);

const ViewLoadingFallback = () => (
  <div className="flex-1 flex flex-col items-center justify-center p-8 select-none">
    <div className="w-8 h-8 rounded-full border-2 border-cyan-500/30 border-t-cyan-400 animate-spin mb-3 shadow-glow-cyan/20" />
    <span className="text-xs text-slate-400 font-mono">Chargement du module...</span>
  </div>
);

interface UpdateNotificationBannerProps {
  update: GitHubUpdateCheckResult;
  installing: boolean;
  onInstall: () => void;
  onDismiss: () => void;
}

const UpdateNotificationBanner: React.FC<UpdateNotificationBannerProps> = ({
  update,
  installing,
  onInstall,
  onDismiss,
}) => {
  const { t } = useI18n();
  return (
    <div className="mx-4 mt-3 px-4 py-2.5 rounded-xl bg-gradient-to-r from-cyan-950/70 via-slate-900/90 to-violet-950/70 border border-cyan-500/40 backdrop-blur-md flex items-center justify-between gap-3 shadow-lg shadow-cyan-500/10">
      <div className="flex items-center gap-3 min-w-0">
        <div className="p-1.5 rounded-lg bg-cyan-500/20 border border-cyan-400/30 text-cyan-300 shrink-0">
          <Sparkles className="w-4 h-4" />
        </div>
        <div className="min-w-0">
          <div className="flex items-center gap-2 flex-wrap">
            <span className="text-xs font-bold text-white truncate">
              {t('updates.newAvailable', { tag: update.tag_name })}
            </span>
            {update.is_prerelease && (
              <span className="px-1.5 py-0.5 rounded bg-violet-500/25 border border-violet-400/40 text-violet-200 font-mono text-[10px]">
                NIGHTLY
              </span>
            )}
          </div>
          {update.changelog && (
            <p className="text-[11px] text-slate-300 truncate">{update.changelog}</p>
          )}
        </div>
      </div>

      <div className="flex items-center gap-2 shrink-0">
        <a
          href={update.html_url}
          target="_blank"
          rel="noreferrer"
          className="px-2.5 py-1.5 rounded-lg text-[11px] font-medium text-cyan-200 hover:text-white bg-slate-900/70 border border-slate-700/80 flex items-center gap-1"
        >
          <ExternalLink className="w-3 h-3" />
          <span>{t('updates.viewOnGitHub')}</span>
        </a>
        <button
          type="button"
          onClick={onInstall}
          disabled={installing}
          className="px-3 py-1.5 rounded-lg text-xs font-bold bg-gradient-to-r from-cyan-400 to-emerald-400 hover:from-cyan-300 hover:to-emerald-300 text-slate-950 flex items-center gap-1.5 cursor-pointer disabled:opacity-60"
        >
          {installing ? (
            <RefreshCw className="w-3.5 h-3.5 animate-spin" />
          ) : (
            <Download className="w-3.5 h-3.5" />
          )}
          <span>{installing ? t('updates.installingBtn') : t('updates.installNowBtn')}</span>
        </button>
        <button
          type="button"
          onClick={onDismiss}
          aria-label="Dismiss update banner"
          className="p-1.5 rounded-lg text-slate-400 hover:text-white hover:bg-slate-800/70 cursor-pointer"
        >
          <CloseIcon className="w-3.5 h-3.5" />
        </button>
      </div>
    </div>
  );
};

export const App: React.FC = () => {
  const [activeView, setActiveView] = useState<ActiveView>('downloads');
  const [currentFilter, setCurrentFilter] = useState<CategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [clipboardPrefillUrl, setClipboardPrefillUrl] = useState('');
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [isServerDiagOpen, setIsServerDiagOpen] = useState(false);
  const [sha256Item, setSha256Item] = useState<DownloadItem | null>(null);
  const [inspectItem, setInspectItem] = useState<DownloadItem | null>(null);
  const [updateUrlItem, setUpdateUrlItem] = useState<DownloadItem | null>(null);
  const [isBatchModalOpen, setIsBatchModalOpen] = useState(false);
  const [isCommandPaletteOpen, setIsCommandPaletteOpen] = useState(false);
  const [isFloatingWidgetVisible, setIsFloatingWidgetVisible] = useState(false);
  const [isOnboardingOpen, setIsOnboardingOpen] = useState(false);
  const [isSecurityModalOpen, setIsSecurityModalOpen] = useState(false);
  const [isObservabilityModalOpen, setIsObservabilityModalOpen] = useState(false);
  const [isSupplyChainModalOpen, setIsSupplyChainModalOpen] = useState(false);
  const [isExtensionModalOpen, setIsExtensionModalOpen] = useState(false);
  const [availableUpdate, setAvailableUpdate] = useState<GitHubUpdateCheckResult | null>(null);
  const [installingBannerUpdate, setInstallingBannerUpdate] = useState(false);
  const [updateBannerDismissed, setUpdateBannerDismissed] = useState(false);

  const [settings, setSettings] = useState<AppSettings>({
    download_dir: '',
    max_active_downloads: 3,
    default_streams: 8,
    global_speed_limit_bytes: 0,
    local_server_enabled: true,
    local_server_port: 9654,
    local_server_token: '',
    clipboard_watch_enabled: false,
    auto_verify_sha256: true,
    auto_categorize: true,
    schedule_enabled: false,
    schedule_start_time: '02:00',
    schedule_end_time: '06:00',
    post_download_action: 'notify',
    play_sound_on_complete: true,
    language: 'fr',
    update_channel: 'nightly',
    auto_check_updates: true,
    github_update_repo: 'MohamedDaboub/hyper-download-manager',
    installed_release_tag: 'v0.2.0',
  });

  const {
    downloads,
    addDownload,
    pauseDownload,
    resumeDownload,
    cancelDownload,
    removeDownload,
    pauseAll,
    cancelAll,
    resumeAll,
    clearCompleted,
    updateDownloadUrl,
    retrySingleStream,
    openFolder,
    updateComputedHash,
    refreshDownloads,
  } = useDownloads();

  // Load app settings from SQLite backend & run background GitHub Nightly/Release update check
  useEffect(() => {
    let cancelled = false;
    let updateTimer: number | undefined;
    const fetchSettings = async () => {
      try {
        const loaded = await apiGetSettings();
        if (cancelled) return;
        setSettings(loaded);
        if (loaded.auto_check_updates !== false) {
          updateTimer = window.setTimeout(async () => {
            try {
              const res = await apiCheckGitHubUpdates(
                loaded.github_update_repo || 'MohamedDaboub/hyper-download-manager',
                loaded.update_channel || 'nightly',
                loaded.installed_release_tag,
              );
              if (!cancelled && res.update_available) {
                setAvailableUpdate(res);
              }
            } catch {
              // Silent background check failure (offline or rate limit)
            }
          }, 1500);
        }
      } catch (err) {
        console.error('Erreur chargement paramètres :', err);
      }
    };
    fetchSettings();
    return () => {
      cancelled = true;
      if (updateTimer) window.clearTimeout(updateTimer);
    };
  }, []);

  const pickReleaseAsset = (assets: GitHubReleaseAsset[]): GitHubReleaseAsset | undefined => {
    if (!assets.length) return undefined;
    const ua = navigator.userAgent.toLowerCase();
    if (ua.includes('win')) {
      return (
        assets.find((a) => a.name.toLowerCase().endsWith('-setup.exe')) ||
        assets.find((a) => a.name.toLowerCase().endsWith('.exe')) ||
        assets.find((a) => a.name.toLowerCase().endsWith('.msi')) ||
        assets[0]
      );
    }
    if (ua.includes('mac')) {
      return assets.find((a) => a.name.toLowerCase().endsWith('.dmg')) || assets[0];
    }
    return (
      assets.find((a) => a.name.toLowerCase().endsWith('.appimage')) ||
      assets.find((a) => a.name.toLowerCase().endsWith('.deb')) ||
      assets[0]
    );
  };

  const handleInstallBannerUpdate = useCallback(async () => {
    if (!availableUpdate) return;
    const asset = pickReleaseAsset(availableUpdate.assets || []);
    if (!asset) {
      if (availableUpdate.html_url) {
        window.open(availableUpdate.html_url, '_blank', 'noreferrer');
      }
      return;
    }
    setInstallingBannerUpdate(true);
    try {
      await apiDownloadAndInstallUpdate(asset.download_url, asset.name);
      const updated = { ...settings, installed_release_tag: availableUpdate.tag_name };
      await apiUpdateSettings(updated);
      setSettings(updated);
      setAvailableUpdate(null);
    } catch (err) {
      console.error('Update install failed:', err);
    } finally {
      setInstallingBannerUpdate(false);
    }
  }, [availableUpdate, settings]);

  // Save settings handler
  const handleSaveSettings = useCallback(async (newSettings: AppSettings) => {
    await apiUpdateSettings(newSettings);
    setSettings(newSettings);
  }, []);

  // Toggle clipboard monitor
  const handleToggleClipboard = useCallback(async () => {
    setSettings((prev) => {
      const updated = {
        ...prev,
        clipboard_watch_enabled: !prev.clipboard_watch_enabled,
      };
      apiUpdateSettings(updated).catch(console.error);
      return updated;
    });
  }, []);

  // Clipboard URL detected callback
  useClipboardMonitor({
    enabled: settings.clipboard_watch_enabled,
    onUrlDetected: (detectedUrl) => {
      setClipboardPrefillUrl(detectedUrl);
      setIsAddModalOpen(true);
    },
  });

  // Global shortcut: Ctrl+K / Cmd+K for Command Palette
  useEffect(() => {
    const handleGlobalKeyDown = (e: KeyboardEvent) => {
      if ((e.ctrlKey || e.metaKey) && e.key.toLowerCase() === 'k') {
        e.preventDefault();
        setIsCommandPaletteOpen((prev) => !prev);
      }
    };
    window.addEventListener('keydown', handleGlobalKeyDown);
    return () => window.removeEventListener('keydown', handleGlobalKeyDown);
  }, []);

  // Calculate live aggregate speed in a single optimized pass
  const { totalSpeed, totalUploadSpeed, activeCount } = useMemo(() => {
    let speed = 0;
    let upSpeed = 0;
    let active = 0;
    for (const d of downloads) {
      if (d.status === 'downloading') {
        speed += d.speed || 0;
        active++;
      }
      if (d.status === 'downloading' || d.status === 'completed') {
        upSpeed += d.upload_speed || 0;
      }
    }
    return { totalSpeed: speed, totalUploadSpeed: upSpeed, activeCount: active };
  }, [downloads]);

  // Batch add handler
  const handleBatchAdd = useCallback(
    async (urls: string[], batchStreams: number, autoStart: boolean) => {
      for (const url of urls) {
        await addDownload(url, settings.download_dir, batchStreams, undefined, autoStart);
      }
    },
    [addDownload, settings.download_dir]
  );

  // Play chime and trigger post-download action on completion
  const prevCompletedCountRef = React.useRef(0);
  useEffect(() => {
    const completedCount = downloads.filter((d) => d.status === 'completed').length;
    const runningCount = downloads.filter((d) => d.status === 'downloading' || d.status === 'queued').length;

    if (completedCount > prevCompletedCountRef.current && prevCompletedCountRef.current > 0) {
      if (settings.play_sound_on_complete) {
        playDownloadCompleteChime();
      }

      // If all active downloads are finished
      if (runningCount === 0 && settings.post_download_action && settings.post_download_action !== 'none' && settings.post_download_action !== 'notify') {
        apiTriggerSystemAction(settings.post_download_action).catch(console.error);
      }
    }
    prevCompletedCountRef.current = completedCount;
  }, [downloads, settings.play_sound_on_complete, settings.post_download_action]);

  return (
    <I18nProvider
      initialLanguage={settings.language || 'fr'}
      onLanguageChange={(newLang: Language) => {
        handleSaveSettings({ ...settings, language: newLang });
      }}
    >
      <div className="flex h-screen w-screen overflow-hidden bg-[#0B0F17] text-slate-100 font-sans">
      {/* Sidebar navigation */}
      <Sidebar
        activeView={activeView}
        onSelectView={setActiveView}
        currentFilter={currentFilter}
        onSelectFilter={setCurrentFilter}
        downloads={downloads}
        onOpenSettings={() => setIsSettingsModalOpen(true)}
        onOpenExtension={() => setIsExtensionModalOpen(true)}
        serverOnline={settings.local_server_enabled}
        clipboardEnabled={settings.clipboard_watch_enabled}
      />

      {/* Main Content Area */}
      <div className="flex-1 flex flex-col min-w-0 h-full overflow-hidden">
        {/* Top bar */}
        <Topbar
          searchQuery={searchQuery}
          onSearchChange={setSearchQuery}
          onOpenAddModal={() => setIsAddModalOpen(true)}
          totalSpeed={totalSpeed}
          activeDownloadsCount={activeCount}
          clipboardMonitoring={settings.clipboard_watch_enabled}
          onToggleClipboard={handleToggleClipboard}
          scheduleEnabled={settings.schedule_enabled}
          scheduleStartTime={settings.schedule_start_time}
          scheduleEndTime={settings.schedule_end_time}
          globalSpeedLimitBytes={settings.global_speed_limit_bytes}
          serverPort={settings.local_server_port}
          serverOnline={settings.local_server_enabled}
          onOpenServerDiag={() => setIsServerDiagOpen(true)}
          onPauseAll={pauseAll}
          onOpenCommandPalette={() => setIsCommandPaletteOpen(true)}
          floatingWidgetVisible={isFloatingWidgetVisible}
          onToggleFloatingWidget={() => setIsFloatingWidgetVisible((prev) => !prev)}
          onOpenSecurity={() => setIsSecurityModalOpen(true)}
          onOpenObservability={() => setIsObservabilityModalOpen(true)}
          onOpenSupplyChain={() => setIsSupplyChainModalOpen(true)}
        />

        {availableUpdate && availableUpdate.update_available && !updateBannerDismissed && (
          <UpdateNotificationBanner
            update={availableUpdate}
            installing={installingBannerUpdate}
            onInstall={handleInstallBannerUpdate}
            onDismiss={() => setUpdateBannerDismissed(true)}
          />
        )}

        {/* Dynamic Views with Suspense code-splitting */}
        <Suspense fallback={<ViewLoadingFallback />}>
          {activeView === 'downloads' && (
            <DownloadList
              downloads={downloads}
              currentFilter={currentFilter}
              searchQuery={searchQuery}
              onPause={pauseDownload}
              onResume={resumeDownload}
              onCancel={cancelDownload}
              onRemove={removeDownload}
              onOpenFolder={openFolder}
              onOpenSha256Modal={(item) => setSha256Item(item)}
              onOpenAddModal={() => setIsAddModalOpen(true)}
              onInspect={(item) => setInspectItem(item)}
              onRetrySingleStream={retrySingleStream}
              onOpenUpdateUrlModal={(item) => setUpdateUrlItem(item)}
              onPauseAll={pauseAll}
              onCancelAll={cancelAll}
              onResumeAll={resumeAll}
              onClearCompleted={clearCompleted}
              onOpenBatchModal={() => setIsBatchModalOpen(true)}
            />
          )}

          {activeView === 'guide' && <ExplanationPage />}

          {activeView === 'roadmap' && <RoadmapPage />}

          {activeView === 'automation' && (
            <AutomationPage
              settings={settings}
              onSaveSettings={handleSaveSettings}
              onAddDownload={addDownload}
            />
          )}

          {activeView === 'groups' && (
            <GroupsView
              downloads={downloads}
              onStartDownload={resumeDownload}
              onRemoveDownload={removeDownload}
              onOpenFolder={openFolder}
              onRefreshDownloads={refreshDownloads}
            />
          )}

          {activeView === 'benchmark' && (
            <NetworkBenchmarkPage
              settings={settings}
              onUpdateSettings={handleSaveSettings}
            />
          )}
        </Suspense>
      </div>

      {/* Add Download Modal */}
      <AddDownloadModal
        isOpen={isAddModalOpen}
        onClose={() => {
          setIsAddModalOpen(false);
          setClipboardPrefillUrl('');
        }}
        onAdd={addDownload}
        defaultDir={settings.download_dir}
        defaultStreams={settings.default_streams}
        initialUrl={clipboardPrefillUrl}
        onOpenGuide={() => setActiveView('guide')}
        debridProvider={settings.debrid_provider}
        debridApiKey={settings.debrid_api_key}
      />

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsModalOpen}
        onClose={() => setIsSettingsModalOpen(false)}
        settings={settings}
        onSave={handleSaveSettings}
        onOpenGuide={() => setActiveView('guide')}
      />

      {/* Browser Extension v0.2.0 Modal */}
      <ExtensionSnippetModal
        isOpen={isExtensionModalOpen}
        onClose={() => setIsExtensionModalOpen(false)}
        serverPort={settings.local_server_port}
        serverToken={settings.local_server_token}
        onOpenGuide={() => setActiveView('guide')}
      />

      {/* SHA-256 Verification Modal */}
      <Sha256Modal
        item={sha256Item}
        isOpen={Boolean(sha256Item)}
        onClose={() => setSha256Item(null)}
        onHashUpdated={updateComputedHash}
        settings={settings}
      />

      {/* Live Server Port Diagnostic Modal */}
      <ServerDiagnosticModal
        isOpen={isServerDiagOpen}
        onClose={() => setIsServerDiagOpen(false)}
        port={settings.local_server_port}
        token={settings.local_server_token}
      />

      {/* Detailed Download Inspection Modal */}
      <DownloadDetailModal
        item={inspectItem}
        isOpen={Boolean(inspectItem)}
        onClose={() => setInspectItem(null)}
        onPause={pauseDownload}
        onResume={resumeDownload}
        onOpenFolder={openFolder}
        onVerifySha256={(item) => {
          setInspectItem(null);
          setSha256Item(item);
        }}
      />

      {/* Refresh / Update Expired Download URL Modal */}
      <UpdateUrlModal
        item={updateUrlItem}
        isOpen={Boolean(updateUrlItem)}
        onClose={() => setUpdateUrlItem(null)}
        onUpdateUrl={updateDownloadUrl}
      />

      {/* Batch URL Import & Export Modal */}
      {isBatchModalOpen && (
        <Suspense fallback={null}>
          <BatchImportExportModal
            isOpen={isBatchModalOpen}
            onClose={() => setIsBatchModalOpen(false)}
            downloads={downloads}
            defaultDir={settings.download_dir}
            defaultStreams={settings.default_streams}
            onAddBatch={handleBatchAdd}
          />
        </Suspense>
      )}

      {/* Modern Command Palette Modal (Ctrl+K) */}
      <CommandPaletteModal
        isOpen={isCommandPaletteOpen}
        onClose={() => setIsCommandPaletteOpen(false)}
        downloads={downloads}
        onOpenAddModal={() => setIsAddModalOpen(true)}
        onOpenBatchModal={() => setIsBatchModalOpen(true)}
        onOpenSettingsModal={() => setIsSettingsModalOpen(true)}
        onOpenServerDiag={() => setIsServerDiagOpen(true)}
        onOpenOnboarding={() => setIsOnboardingOpen(true)}
        onOpenSecurityModal={() => setIsSecurityModalOpen(true)}
        onOpenObservabilityModal={() => setIsObservabilityModalOpen(true)}
        onOpenSupplyChainModal={() => setIsSupplyChainModalOpen(true)}
        onNavigateView={(view) => setActiveView(view as any)}
        onNavigateFilter={(filter) => {
          setActiveView('downloads');
          setCurrentFilter(filter);
        }}
        onResumeAll={resumeAll}
        onPauseAll={pauseAll}
        onClearCompleted={clearCompleted}
        onCancelAll={cancelAll}
        onToggleClipboard={handleToggleClipboard}
        onToggleFloatingWidget={() => setIsFloatingWidgetVisible((prev) => !prev)}
        onOpenFolder={openFolder}
        clipboardMonitoring={settings.clipboard_watch_enabled}
        floatingWidgetVisible={isFloatingWidgetVisible}
      />

      {/* Floating Speed Widget HUD (v1.23) */}
      <FloatingSpeedWidget
        visible={isFloatingWidgetVisible}
        onClose={() => setIsFloatingWidgetVisible(false)}
        totalDownloadSpeed={totalSpeed}
        totalUploadSpeed={totalUploadSpeed}
        activeCount={activeCount}
        totalCount={downloads.length}
        onPauseAll={pauseAll}
        onResumeAll={resumeAll}
        onOpenAddModal={() => setIsAddModalOpen(true)}
      />

      {/* Step-by-Step Onboarding Setup Wizard (v1.23) */}
      {isOnboardingOpen && (
        <Suspense fallback={null}>
          <OnboardingWizardModal
            isOpen={isOnboardingOpen}
            onClose={() => setIsOnboardingOpen(false)}
            settings={settings}
            onSaveSettings={handleSaveSettings}
          />
        </Suspense>
      )}

      {/* Security, Mobile QR Code & TOTP 2FA Modal (v1.24) */}
      {isSecurityModalOpen && (
        <Suspense fallback={null}>
          <SecurityModal
            isOpen={isSecurityModalOpen}
            onClose={() => setIsSecurityModalOpen(false)}
          />
        </Suspense>
      )}

      {/* Observability, Prometheus & HAR Modal (v1.25) */}
      {isObservabilityModalOpen && (
        <Suspense fallback={null}>
          <ObservabilityModal
            isOpen={isObservabilityModalOpen}
            onClose={() => setIsObservabilityModalOpen(false)}
            downloads={downloads}
          />
        </Suspense>
      )}

      {/* Software Supply Chain, SBOM & Attestation Modal (v1.26) */}
      {isSupplyChainModalOpen && (
        <Suspense fallback={null}>
          <SupplyChainModal
            isOpen={isSupplyChainModalOpen}
            onClose={() => setIsSupplyChainModalOpen(false)}
          />
        </Suspense>
      )}
    </div>
  </I18nProvider>
  );
};
