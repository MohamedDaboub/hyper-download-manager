import { useState, useEffect, useCallback, useRef } from 'react';
import { DownloadItem, DownloadProgressEvent } from '../types/download';
import {
  apiGetDownloads,
  apiPauseDownload,
  apiResumeDownload,
  apiUpdateDownloadUrl,
  apiRetrySingleStream,
  apiCancelDownload,
  apiRemoveDownload,
  apiAddDownload,
  apiOpenFolder,
  apiPauseAllDownloads,
  apiCancelAllDownloads,
  apiResumeAllDownloads,
  apiClearCompletedDownloads,
  onDownloadProgress,
} from '../lib/tauri';

export function useDownloads() {
  const [downloads, setDownloads] = useState<DownloadItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  // Keep a ref to avoid stale closures in event handler
  const downloadsRef = useRef<DownloadItem[]>([]);
  downloadsRef.current = downloads;

  const refreshDownloads = useCallback(async () => {
    try {
      const list = await apiGetDownloads();
      setDownloads(list);
    } catch (err: any) {
      setError(typeof err === 'string' ? err : err.message || 'Erreur chargement');
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => {
    refreshDownloads();

    let unlisten: (() => void) | null = null;
    let mounted = true;
    let pendingRefresh = false;

    const setupListener = async () => {
      unlisten = await onDownloadProgress((event: DownloadProgressEvent) => {
        if (!mounted) return;
        let missedItem = false;

        setDownloads((prev) => {
          let found = false;
          const next = prev.map((item) => {
            if (item.id === event.id) {
              found = true;
              return {
                ...item,
                downloaded_bytes: event.downloaded_bytes,
                total_size: event.total_size ?? item.total_size,
                speed: event.speed,
                avg_speed: event.avg_speed,
                eta_seconds: event.eta_seconds,
                status: event.status,
                segments: event.segments,
                sha256_status: event.sha256_status,
                computed_sha256: event.computed_sha256 ?? item.computed_sha256,
                error_message: event.error_message ?? item.error_message,
              };
            }
            return item;
          });

          if (!found) {
            missedItem = true;
          }

          return next;
        });

        // Trigger async refresh outside React state updater to avoid StrictMode side-effect loops
        if (missedItem && !pendingRefresh) {
          pendingRefresh = true;
          refreshDownloads().finally(() => {
            pendingRefresh = false;
          });
        }
      });
    };

    setupListener();

    return () => {
      mounted = false;
      if (unlisten) unlisten();
    };
  }, [refreshDownloads]);

  const addDownload = useCallback(
    async (
      url: string,
      destDir?: string,
      streams?: number,
      expectedSha256?: string,
      autoStart?: boolean,
      mirrors?: string[]
    ) => {
      await apiAddDownload(url, destDir, streams, expectedSha256, autoStart ?? true, mirrors);
      await refreshDownloads();
    },
    [refreshDownloads]
  );

  const pauseDownload = useCallback(async (id: string) => {
    await apiPauseDownload(id);
    setDownloads((prev) =>
      prev.map((d) => (d.id === id ? { ...d, status: 'paused', speed: 0, eta_seconds: null } : d))
    );
  }, []);

  const resumeDownload = useCallback(async (id: string) => {
    await apiResumeDownload(id);
    setDownloads((prev) =>
      prev.map((d) => (d.id === id ? { ...d, status: 'downloading', error_message: null } : d))
    );
  }, []);

  const updateDownloadUrl = useCallback(
    async (id: string, newUrl: string) => {
      await apiUpdateDownloadUrl(id, newUrl);
      await refreshDownloads();
    },
    [refreshDownloads]
  );

  const retrySingleStream = useCallback(
    async (id: string) => {
      await apiRetrySingleStream(id);
      await refreshDownloads();
    },
    [refreshDownloads]
  );

  const cancelDownload = useCallback(async (id: string) => {
    await apiCancelDownload(id);
    setDownloads((prev) =>
      prev.map((d) => (d.id === id ? { ...d, status: 'cancelled', speed: 0, eta_seconds: null } : d))
    );
  }, []);

  const removeDownload = useCallback(
    async (id: string, deleteFile: boolean = false) => {
      // Instantaneous UI removal (optimistic)
      const previous = downloadsRef.current;
      setDownloads((prev) => prev.filter((d) => d.id !== id));
      try {
        await apiRemoveDownload(id, deleteFile);
      } catch (err: any) {
        console.error('Erreur lors de la suppression du téléchargement:', err);
        // Revert if error
        setDownloads(previous);
        alert(`Erreur de suppression: ${typeof err === 'string' ? err : err.message || err}`);
        await refreshDownloads();
      }
    },
    [refreshDownloads]
  );

  const pauseAll = useCallback(async () => {
    await apiPauseAllDownloads();
    setDownloads((prev) =>
      prev.map((d) =>
        d.status === 'downloading' || d.status === 'queued'
          ? { ...d, status: 'paused', speed: 0, eta_seconds: null }
          : d
      )
    );
    await refreshDownloads();
  }, [refreshDownloads]);

  const cancelAll = useCallback(async () => {
    await apiCancelAllDownloads();
    setDownloads((prev) =>
      prev.map((d) =>
        d.status !== 'completed'
          ? { ...d, status: 'cancelled', speed: 0, eta_seconds: null }
          : d
      )
    );
    await refreshDownloads();
  }, [refreshDownloads]);

  const resumeAll = useCallback(async () => {
    await apiResumeAllDownloads();
    await refreshDownloads();
  }, [refreshDownloads]);

  const clearCompleted = useCallback(async () => {
    await apiClearCompletedDownloads();
    await refreshDownloads();
  }, [refreshDownloads]);

  const openFolder = useCallback(async (path: string) => {
    try {
      await apiOpenFolder(path);
    } catch (err) {
      console.error('Erreur ouverture dossier :', err);
    }
  }, []);

  const updateComputedHash = useCallback((id: string, hash: string) => {
    setDownloads((prev) =>
      prev.map((d) => {
        if (d.id === id) {
          const matched =
            d.expected_sha256 &&
            d.expected_sha256.toLowerCase() === hash.toLowerCase();
          return {
            ...d,
            computed_sha256: hash,
            sha256_status: matched
              ? 'matched'
              : d.expected_sha256
              ? { mismatched: { computed: hash, expected: d.expected_sha256 } }
              : 'none',
          };
        }
        return d;
      })
    );
  }, []);

  return {
    downloads,
    loading,
    error,
    refreshDownloads,
    addDownload,
    pauseDownload,
    resumeDownload,
    updateDownloadUrl,
    retrySingleStream,
    cancelDownload,
    removeDownload,
    pauseAll,
    cancelAll,
    resumeAll,
    clearCompleted,
    openFolder,
    updateComputedHash,
  };
}
