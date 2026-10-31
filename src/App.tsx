import React, { useState, useEffect } from 'react';
import { Sidebar, CategoryFilter, ActiveView } from './components/layout/Sidebar';
import { Topbar } from './components/layout/Topbar';
import { DownloadList } from './components/downloads/DownloadList';
import { AddDownloadModal } from './components/downloads/AddDownloadModal';
import { SettingsModal } from './components/settings/SettingsModal';
import { Sha256Modal } from './components/downloads/Sha256Modal';
import { ServerDiagnosticModal } from './components/settings/ServerDiagnosticModal';
import { DownloadDetailModal } from './components/downloads/DownloadDetailModal';
import { UpdateUrlModal } from './components/downloads/UpdateUrlModal';
import { BatchImportExportModal } from './components/downloads/BatchImportExportModal';
import { ExplanationPage } from './components/guide/ExplanationPage';
import { RoadmapPage } from './components/roadmap/RoadmapPage';
import { AutomationPage } from './components/automation/AutomationPage';
import { GroupsView } from './components/groups/GroupsView';
import { NetworkBenchmarkPage } from './components/benchmark/NetworkBenchmarkPage';
import { CommandPaletteModal } from './components/navigation/CommandPaletteModal';
import { FloatingSpeedWidget } from './components/widgets/FloatingSpeedWidget';
import { OnboardingWizardModal } from './components/settings/OnboardingWizardModal';
import { SecurityModal } from './components/security/SecurityModal';
import { ObservabilityModal } from './components/diagnostics/ObservabilityModal';
import { SupplyChainModal } from './components/trust/SupplyChainModal';
import { useDownloads } from './hooks/useDownloads';
import { useClipboardMonitor } from './hooks/useClipboardMonitor';
import { AppSettings, DownloadItem } from './types/download';
import { apiGetSettings, apiUpdateSettings, apiTriggerSystemAction } from './lib/tauri';
import { playDownloadCompleteChime } from './lib/audio';
import { I18nProvider, Language } from './lib/i18n';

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

  // Load app settings from SQLite backend
  useEffect(() => {
    const fetchSettings = async () => {
      try {
        const loaded = await apiGetSettings();
        setSettings(loaded);
      } catch (err) {
        console.error('Erreur chargement paramètres :', err);
      }
    };
    fetchSettings();
  }, []);

  // Save settings handler
  const handleSaveSettings = async (newSettings: AppSettings) => {
    await apiUpdateSettings(newSettings);
    setSettings(newSettings);
  };

  // Toggle clipboard monitor
  const handleToggleClipboard = async () => {
    const updated = {
      ...settings,
      clipboard_watch_enabled: !settings.clipboard_watch_enabled,
    };
    await handleSaveSettings(updated);
  };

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

  // Calculate live aggregate speed
  const totalSpeed = downloads.reduce(
    (acc, d) => (d.status === 'downloading' ? acc + (d.speed || 0) : acc),
    0
  );
  const totalUploadSpeed = downloads.reduce(
    (acc, d) => (d.status === 'downloading' || d.status === 'completed' ? acc + (d.upload_speed || 0) : acc),
    0
  );
  const activeCount = downloads.filter((d) => d.status === 'downloading').length;

  // Batch add handler
  const handleBatchAdd = async (urls: string[], batchStreams: number, autoStart: boolean) => {
    for (const url of urls) {
      await addDownload(url, settings.download_dir, batchStreams, undefined, autoStart);
    }
  };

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

        {/* Dynamic Views */}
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
      <BatchImportExportModal
        isOpen={isBatchModalOpen}
        onClose={() => setIsBatchModalOpen(false)}
        downloads={downloads}
        defaultDir={settings.download_dir}
        defaultStreams={settings.default_streams}
        onAddBatch={handleBatchAdd}
      />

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
      <OnboardingWizardModal
        isOpen={isOnboardingOpen}
        onClose={() => setIsOnboardingOpen(false)}
        settings={settings}
        onSaveSettings={handleSaveSettings}
      />

      {/* Security, Mobile QR Code & TOTP 2FA Modal (v1.24) */}
      <SecurityModal
        isOpen={isSecurityModalOpen}
        onClose={() => setIsSecurityModalOpen(false)}
      />

      {/* Observability, Prometheus & HAR Modal (v1.25) */}
      <ObservabilityModal
        isOpen={isObservabilityModalOpen}
        onClose={() => setIsObservabilityModalOpen(false)}
        downloads={downloads}
      />

      {/* Software Supply Chain, SBOM & Attestation Modal (v1.26) */}
      <SupplyChainModal
        isOpen={isSupplyChainModalOpen}
        onClose={() => setIsSupplyChainModalOpen(false)}
      />
    </div>
  </I18nProvider>
  );
};
