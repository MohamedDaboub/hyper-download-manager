import React, { useState, useEffect } from 'react';
import { Sidebar, CategoryFilter } from './components/layout/Sidebar';
import { Topbar } from './components/layout/Topbar';
import { DownloadList } from './components/downloads/DownloadList';
import { AddDownloadModal } from './components/downloads/AddDownloadModal';
import { SettingsModal } from './components/settings/SettingsModal';
import { Sha256Modal } from './components/downloads/Sha256Modal';
import { useDownloads } from './hooks/useDownloads';
import { useClipboardMonitor } from './hooks/useClipboardMonitor';
import { AppSettings, DownloadItem } from './types/download';
import { apiGetSettings, apiUpdateSettings } from './lib/tauri';

export const App: React.FC = () => {
  const [currentFilter, setCurrentFilter] = useState<CategoryFilter>('all');
  const [searchQuery, setSearchQuery] = useState('');
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [clipboardPrefillUrl, setClipboardPrefillUrl] = useState('');
  const [isSettingsModalOpen, setIsSettingsModalOpen] = useState(false);
  const [sha256Item, setSha256Item] = useState<DownloadItem | null>(null);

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
  });

  const {
    downloads,
    addDownload,
    pauseDownload,
    resumeDownload,
    cancelDownload,
    removeDownload,
    openFolder,
    updateComputedHash,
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

  // Calculate live aggregate speed
  const totalSpeed = downloads.reduce(
    (acc, d) => (d.status === 'downloading' ? acc + (d.speed || 0) : acc),
    0
  );
  const activeCount = downloads.filter((d) => d.status === 'downloading').length;

  return (
    <div className="flex h-screen w-screen overflow-hidden bg-[#0B0F17] text-slate-100 font-sans">
      {/* Sidebar navigation */}
      <Sidebar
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
        />

        {/* Download items list */}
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
        />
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
      />

      {/* Settings Modal */}
      <SettingsModal
        isOpen={isSettingsModalOpen}
        onClose={() => setIsSettingsModalOpen(false)}
        settings={settings}
        onSave={handleSaveSettings}
      />

      {/* SHA-256 Verification Modal */}
      <Sha256Modal
        item={sha256Item}
        isOpen={Boolean(sha256Item)}
        onClose={() => setSha256Item(null)}
        onHashUpdated={updateComputedHash}
      />
    </div>
  );
};
