// Hyper Download Manager - Background Service Worker (v0.2.0)
const DEFAULT_PORT = 9654;
const DEFAULT_TOKEN = '';
const NATIVE_HOST = 'com.hyperdm.connector';

// Cache des URLs récemment interceptées pour éviter les doublons instantanés
const recentlyInterceptedUrls = new Set();

// Registre des flux multimédia détectés par onglet { [tabId]: Array<{ url, type, title, timestamp }> }
const tabMediaStreams = new Map();

function ensureContextMenus() {
  if (!chrome.contextMenus) return;
  chrome.contextMenus.removeAll(() => {
    chrome.contextMenus.create({
      id: 'hdm-capture-link',
      title: '⚡ Télécharger avec Hyper DM',
      contexts: ['link', 'image', 'video', 'audio', 'selection', 'page']
    });
    chrome.contextMenus.create({
      id: 'hdm-capture-all-media',
      title: '🎬 Envoyer tous les médias détectés vers Hyper DM',
      contexts: ['page', 'video', 'audio']
    });
  });
}

// Initialisation des menus et des paramètres par défaut
chrome.runtime.onInstalled.addListener(() => {
  ensureContextMenus();

  chrome.storage.local.get(['hdm_auto_intercept', 'hdm_port', 'hdm_token', 'hdm_use_native'], (res) => {
    const patch = {};
    if (res.hdm_auto_intercept === undefined) patch.hdm_auto_intercept = false;
    if (!res.hdm_port) patch.hdm_port = DEFAULT_PORT;
    if (!res.hdm_token && DEFAULT_TOKEN) patch.hdm_token = DEFAULT_TOKEN;
    if (res.hdm_use_native === undefined) patch.hdm_use_native = true;
    if (Object.keys(patch).length > 0) {
      chrome.storage.local.set(patch);
    }
  });
});

if (chrome.runtime.onStartup) {
  chrome.runtime.onStartup.addListener(() => {
    ensureContextMenus();
  });
}

// Écouteur Clic Droit
chrome.contextMenus?.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'hdm-capture-link') {
    const rawSelection = info.selectionText && /^https?:\/\//i.test(info.selectionText.trim())
      ? info.selectionText.trim()
      : null;
    const targetUrl = info.linkUrl || info.srcUrl || rawSelection || info.pageUrl || tab?.url;
    if (!targetUrl) return;
    await sendUrlToHyperDM(targetUrl, info.pageUrl || tab?.url);
  } else if (info.menuItemId === 'hdm-capture-all-media') {
    const tabId = tab?.id;
    const streams = tabId ? (tabMediaStreams.get(tabId) || []) : [];
    if (streams.length === 0) {
      showNotification('Hyper DM v0.2.0', 'Aucun flux vidéo/audio détecté sur cet onglet.');
      return;
    }
    let okCount = 0;
    for (const s of streams) {
      const res = await sendUrlToHyperDM(s.url, tab?.url, s.title);
      if (res.success) okCount++;
    }
    showNotification('Hyper DM v0.2.0', `${okCount}/${streams.length} flux transmis au moteur.`);
  }
});

// Détecteur de flux multimédia (Media Sniffer HLS / DASH / Vidéo / Audio)
if (chrome.webRequest && chrome.webRequest.onBeforeRequest) {
  chrome.webRequest.onBeforeRequest.addListener(
    (details) => {
      if (!details.tabId || details.tabId < 0) return;
      const url = details.url;
      if (!url || !url.startsWith('http')) return;
      // Ignorer les appels loopback locaux
      if (url.startsWith('http://127.0.0.1:') || url.startsWith('http://localhost:')) return;

      const lower = url.toLowerCase();
      let mediaType = null;

      if (lower.includes('.m3u8') || lower.includes('manifest.m3u8')) {
        mediaType = 'HLS (m3u8)';
      } else if (lower.includes('.mpd') || lower.includes('manifest.mpd')) {
        mediaType = 'DASH (mpd)';
      } else if (lower.endsWith('.mp4') || lower.includes('.mp4?')) {
        mediaType = 'Vidéo MP4';
      } else if (lower.endsWith('.webm') || lower.includes('.webm?')) {
        mediaType = 'Vidéo WebM';
      } else if (lower.endsWith('.mkv') || lower.includes('.mkv?')) {
        mediaType = 'Vidéo MKV';
      } else if (
        lower.endsWith('.mp3') || lower.includes('.mp3?') ||
        lower.endsWith('.flac') || lower.endsWith('.aac') || lower.endsWith('.m4a')
      ) {
        mediaType = 'Audio';
      }

      if (mediaType) {
        const streams = tabMediaStreams.get(details.tabId) || [];
        if (!streams.some((s) => s.url === url)) {
          streams.push({
            url,
            type: mediaType,
            title: extractMediaFilename(url),
            timestamp: Date.now(),
          });
          // Cap à 40 entrées par onglet pour limiter la mémoire
          if (streams.length > 40) streams.shift();
          tabMediaStreams.set(details.tabId, streams);

          chrome.action?.setBadgeText({
            text: streams.length.toString(),
            tabId: details.tabId,
          });
          chrome.action?.setBadgeBackgroundColor({
            color: '#06b6d4',
            tabId: details.tabId,
          });
        }
      }
    },
    { urls: ['<all_urls>'] }
  );
}

// Nettoyage mémoire fermeture d'onglet
chrome.tabs?.onRemoved.addListener((tabId) => {
  tabMediaStreams.delete(tabId);
});

// Interception automatique des téléchargements du navigateur
if (chrome.downloads && chrome.downloads.onCreated) {
  chrome.downloads.onCreated.addListener(async (downloadItem) => {
    const stored = await chrome.storage.local.get(['hdm_auto_intercept']);
    if (!stored.hdm_auto_intercept) return;

    const downloadUrl = downloadItem.finalUrl || downloadItem.url;
    if (!downloadUrl) return;

    if (
      downloadUrl.startsWith('blob:') ||
      downloadUrl.startsWith('data:') ||
      downloadUrl.startsWith('chrome:') ||
      downloadUrl.startsWith('edge:') ||
      downloadUrl.startsWith('about:')
    ) {
      return;
    }

    if (recentlyInterceptedUrls.has(downloadUrl)) return;
    recentlyInterceptedUrls.add(downloadUrl);
    setTimeout(() => recentlyInterceptedUrls.delete(downloadUrl), 10000);

    chrome.downloads.cancel(downloadItem.id, () => {
      if (chrome.runtime.lastError) { /* ignore */ }
      chrome.downloads.erase({ id: downloadItem.id }, () => {});
    });

    await sendUrlToHyperDM(downloadUrl, downloadItem.referrer, downloadItem.filename);
  });
}

// Écouteur de messages pour le popup
chrome.runtime.onMessage.addListener((request, _sender, sendResponse) => {
  if (request.action === 'send_to_hdm' && request.url) {
    sendUrlToHyperDM(request.url, request.referer, request.fileName).then(sendResponse);
    return true;
  }

  if (request.action === 'batch_send_to_hdm' && Array.isArray(request.items)) {
    (async () => {
      let ok = 0;
      for (const item of request.items) {
        if (item?.url) {
          const res = await sendUrlToHyperDM(item.url, item.referer, item.fileName);
          if (res.success) ok++;
        }
      }
      sendResponse({ success: ok > 0, sent: ok, total: request.items.length });
    })();
    return true;
  }

  if (request.action === 'get_detected_media') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const activeTabId = tabs[0]?.id;
      const streams = activeTabId ? (tabMediaStreams.get(activeTabId) || []) : [];
      sendResponse({ streams });
    });
    return true;
  }

  if (request.action === 'clear_detected_media') {
    chrome.tabs.query({ active: true, currentWindow: true }, (tabs) => {
      const activeTabId = tabs[0]?.id;
      if (activeTabId) {
        tabMediaStreams.delete(activeTabId);
        chrome.action?.setBadgeText({ text: '', tabId: activeTabId });
      }
      sendResponse({ success: true });
    });
    return true;
  }

  if (request.action === 'test_native_messaging') {
    testNativeMessaging().then(sendResponse);
    return true;
  }
});

async function collectCookieHeader(url) {
  if (!chrome.cookies || !chrome.cookies.getAll) return '';
  try {
    const cookies = await chrome.cookies.getAll({ url });
    if (!cookies || cookies.length === 0) return '';
    return cookies.map((c) => `${c.name}=${c.value}`).join('; ');
  } catch {
    return '';
  }
}

// Test Native Messaging Host
async function testNativeMessaging() {
  if (!chrome.runtime.sendNativeMessage) {
    return { available: false, error: 'API Native Messaging non supportée' };
  }
  return new Promise((resolve) => {
    chrome.runtime.sendNativeMessage(NATIVE_HOST, { action: 'ping' }, (response) => {
      if (chrome.runtime.lastError) {
        resolve({ available: false, error: chrome.runtime.lastError.message });
      } else {
        resolve({ available: true, response });
      }
    });
  });
}

// Transmission unifiée : Native Messaging puis HTTP local
async function sendUrlToHyperDM(url, referer, customFileName) {
  const stored = await chrome.storage.local.get(['hdm_port', 'hdm_token', 'hdm_use_native']);
  const port = stored.hdm_port || DEFAULT_PORT;
  const token = (stored.hdm_token !== undefined && stored.hdm_token !== '')
    ? stored.hdm_token
    : DEFAULT_TOKEN;
  const useNative = stored.hdm_use_native !== false;
  const cookieHeader = await collectCookieHeader(url);
  const resolvedName = customFileName || extractMediaFilename(url);

  // 1. Tenter Native Messaging
  if (useNative && chrome.runtime.sendNativeMessage) {
    try {
      const nativeRes = await new Promise((resolve, reject) => {
        chrome.runtime.sendNativeMessage(
          NATIVE_HOST,
          {
            action: 'download',
            url,
            referer,
            file_name: resolvedName,
            cookies: cookieHeader || undefined
          },
          (response) => {
            if (chrome.runtime.lastError) {
              reject(chrome.runtime.lastError);
            } else {
              resolve(response);
            }
          }
        );
      });

      if (nativeRes && nativeRes.status === 'ok') {
        showNotification(
          'Hyper DM v0.2.0 (Native)',
          `Téléchargement démarré : ${nativeRes.file_name || resolvedName}`
        );
        return { success: true, message: 'Transmis via Native Messaging' };
      }
    } catch {
      // Fallback HTTP loopback ci-dessous
    }
  }

  // 2. HTTP Port local
  try {
    const response = await fetch(`http://127.0.0.1:${port}/download`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        url,
        file_name: resolvedName,
        referer: referer || undefined,
        cookies: cookieHeader || undefined,
        auto_start: true
      })
    });

    const data = await response.json().catch(() => ({}));

    if (response.ok && data.status === 'ok') {
      const displayName = data.file_name || resolvedName;
      showNotification('Hyper DM v0.2.0', `Téléchargement démarré : ${displayName}`);
      return { success: true, message: `Transmis (${displayName})` };
    } else {
      const errMsg = data.error || data.message || `HTTP ${response.status}`;
      showNotification('Erreur Hyper DM', `Échec d'envoi : ${errMsg}`);
      return { success: false, message: errMsg };
    }
  } catch {
    showNotification(
      'Hyper DM non joignable',
      `Lancez Hyper Download Manager sur votre PC (Port ${port}).`
    );
    return { success: false, message: `Port ${port} injoignable` };
  }
}

function extractMediaFilename(url) {
  try {
    const parsed = new URL(url);
    const last = parsed.pathname.split('/').filter(Boolean).pop();
    return decodeURIComponent(last || 'telechargement');
  } catch {
    return 'telechargement';
  }
}

function showNotification(title, message) {
  if (chrome.notifications) {
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icons/icon-48.png',
      title,
      message,
      priority: 1
    });
  }
}
