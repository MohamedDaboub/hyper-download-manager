// Hyper Download Manager - Background Service Worker (v1.18.0)
const DEFAULT_PORT = 9654;
const NATIVE_HOST = 'com.hyperdm.connector';

// Cache des URLs récemment interceptées pour éviter les doublons instantanés
const recentlyInterceptedUrls = new Set();

// Registre des flux multimédia détectés par onglet { [tabId]: Array<{ url, type, title, timestamp }> }
const tabMediaStreams = new Map();

// Initialisation des menus et des paramètres par défaut
chrome.runtime.onInstalled.addListener(() => {
  // Menu contextuel sur clic droit
  chrome.contextMenus.create({
    id: 'hdm-capture-link',
    title: '⚡ Télécharger avec Hyper DM',
    contexts: ['link', 'image', 'video', 'audio', 'selection', 'page']
  });

  // Initialisation du booléen d'interception automatique (par défaut: false pour mode sur demande)
  chrome.storage.local.get(['hdm_auto_intercept', 'hdm_port', 'hdm_use_native'], (res) => {
    if (res.hdm_auto_intercept === undefined) {
      chrome.storage.local.set({ hdm_auto_intercept: false });
    }
    if (!res.hdm_port) {
      chrome.storage.local.set({ hdm_port: DEFAULT_PORT });
    }
    if (res.hdm_use_native === undefined) {
      chrome.storage.local.set({ hdm_use_native: true });
    }
  });
});

// Écouteur Clic Droit : s'active toujours quand l'utilisateur le demande explicitement
chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'hdm-capture-link') {
    const targetUrl = info.linkUrl || info.srcUrl || (info.selectionText && info.selectionText.startsWith('http') ? info.selectionText.trim() : null) || info.pageUrl || tab?.url;
    if (!targetUrl) return;

    await sendUrlToHyperDM(targetUrl, info.pageUrl || tab?.url);
  }
});

// Détecteur de flux multimédia (Media Sniffer HLS / DASH / Vidéo / Audio)
if (chrome.webRequest && chrome.webRequest.onBeforeRequest) {
  chrome.webRequest.onBeforeRequest.addListener(
    (details) => {
      if (!details.tabId || details.tabId < 0) return;
      const url = details.url;
      if (!url || !url.startsWith('http')) return;

      const lower = url.toLowerCase();
      let mediaType = null;

      if (lower.includes('.m3u8') || lower.includes('manifest.m3u8')) {
        mediaType = 'HLS Stream (m3u8)';
      } else if (lower.includes('.mpd') || lower.includes('manifest.mpd')) {
        mediaType = 'DASH Stream (mpd)';
      } else if (lower.endsWith('.mp4') || lower.includes('.mp4?')) {
        mediaType = 'Vidéo MP4';
      } else if (lower.endsWith('.webm') || lower.includes('.webm?')) {
        mediaType = 'Vidéo WebM';
      } else if (lower.endsWith('.mkv') || lower.includes('.mkv?')) {
        mediaType = 'Vidéo MKV';
      } else if (lower.endsWith('.mp3') || lower.endsWith('.flac') || lower.endsWith('.aac') || lower.endsWith('.m4a')) {
        mediaType = 'Audio Direct';
      }

      if (mediaType) {
        let streams = tabMediaStreams.get(details.tabId) || [];
        // Éviter d'ajouter plusieurs fois le même segment ou la même playlist
        if (!streams.some((s) => s.url === url)) {
          streams.push({
            url,
            type: mediaType,
            title: extractMediaFilename(url),
            timestamp: Date.now(),
          });
          tabMediaStreams.set(details.tabId, streams);

          // Mise à jour du badge sur l'icône de l'extension
          chrome.action.setBadgeText({
            text: streams.length.toString(),
            tabId: details.tabId,
          });
          chrome.action.setBadgeBackgroundColor({
            color: '#8b5cf6',
            tabId: details.tabId,
          });
        }
      }
    },
    { urls: ['<all_urls>'] }
  );
}

// Nettoyage de la mémoire quand un onglet est fermé
chrome.tabs.onRemoved.addListener((tabId) => {
  tabMediaStreams.delete(tabId);
});

// Interception automatique des téléchargements du navigateur
if (chrome.downloads && chrome.downloads.onCreated) {
  chrome.downloads.onCreated.addListener(async (downloadItem) => {
    const stored = await chrome.storage.local.get(['hdm_auto_intercept']);
    
    // Si la case n'est PAS cochée, on ne touche à rien
    if (!stored.hdm_auto_intercept) {
      return;
    }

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

    if (recentlyInterceptedUrls.has(downloadUrl)) {
      return;
    }

    recentlyInterceptedUrls.add(downloadUrl);
    setTimeout(() => {
      recentlyInterceptedUrls.delete(downloadUrl);
    }, 10000);

    chrome.downloads.cancel(downloadItem.id, () => {
      if (chrome.runtime.lastError) {}
      chrome.downloads.erase({ id: downloadItem.id }, () => {});
    });

    await sendUrlToHyperDM(downloadUrl, downloadItem.referrer);
  });
}

// Écouteur de messages pour le popup
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'send_to_hdm' && request.url) {
    sendUrlToHyperDM(request.url, request.referer).then((result) => {
      sendResponse(result);
    });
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

  if (request.action === 'test_native_messaging') {
    testNativeMessaging().then(sendResponse);
    return true;
  }
});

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

// Transmission unifiée : Native Messaging avec repli automatique sur HTTP port 9654
async function sendUrlToHyperDM(url, referer) {
  const stored = await chrome.storage.local.get(['hdm_port', 'hdm_token', 'hdm_use_native']);
  const port = stored.hdm_port || DEFAULT_PORT;
  const token = stored.hdm_token || '';
  const useNative = stored.hdm_use_native !== false;

  // 1. Tenter le Native Messaging en premier si activé
  if (useNative && chrome.runtime.sendNativeMessage) {
    try {
      const nativeRes = await new Promise((resolve, reject) => {
        chrome.runtime.sendNativeMessage(
          NATIVE_HOST,
          { action: 'download', url, referer },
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
          'Téléchargement transmis (Native)',
          `Envoyé à Hyper DM : ${extractMediaFilename(url)}`
        );
        return { success: true, message: 'Transmis via Native Messaging' };
      }
    } catch (err) {
      // Échec Native Messaging (non installé ou non enregistré), repli sur HTTP
      console.log('Repli sur HTTP port local après échec Native Messaging:', err);
    }
  }

  // 2. Repli HTTP Port 9654
  try {
    const response = await fetch(`http://127.0.0.1:${port}/download`, {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'Authorization': `Bearer ${token}`
      },
      body: JSON.stringify({
        url: url,
        referer: referer || undefined,
        auto_start: true
      })
    });

    const data = await response.json();

    if (response.ok && data.status === 'ok') {
      showNotification(
        'Téléchargement transmis (HTTP)',
        `Envoyé à Hyper DM : ${data.file_name || extractMediaFilename(url)}`
      );
      return { success: true, message: `Transmis avec succès (${data.file_name || 'Fichier'})` };
    } else {
      const errMsg = data.error || data.message || 'Erreur inconnue';
      showNotification('Erreur Hyper DM', `Échec d'envoi : ${errMsg}`);
      return { success: false, message: errMsg };
    }
  } catch (err) {
    showNotification(
      'Hyper DM non joignable',
      `Assurez-vous qu'Hyper Download Manager est ouvert sur votre PC (Port ${port} ou Native Host).`
    );
    return { success: false, message: `Port ${port} injoignable` };
  }
}

function extractMediaFilename(url) {
  try {
    const parsed = new URL(url);
    const last = parsed.pathname.split('/').filter(Boolean).pop();
    return last || 'flux-media';
  } catch {
    return 'flux-media';
  }
}

function showNotification(title, message) {
  if (chrome.notifications) {
    chrome.notifications.create({
      type: 'basic',
      iconUrl: 'icons/icon-48.png',
      title: title,
      message: message,
      priority: 1
    });
  }
}
