// Hyper Download Manager - Background Service Worker
const DEFAULT_PORT = 9654;

// Cache of recently intercepted download URLs to avoid duplicate triggers
const recentlyInterceptedUrls = new Set();

// Create context menu entry on install or startup
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'hdm-capture-link',
    title: '⚡ Télécharger avec Hyper DM',
    contexts: ['link', 'image', 'video', 'audio']
  });

  // Default auto-intercept setting to true
  chrome.storage.local.get(['hdm_auto_intercept'], (res) => {
    if (res.hdm_auto_intercept === undefined) {
      chrome.storage.local.set({ hdm_auto_intercept: true });
    }
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'hdm-capture-link') {
    const targetUrl = info.linkUrl || info.srcUrl;
    if (!targetUrl) return;

    await sendUrlToHyperDM(targetUrl, info.pageUrl || tab?.url);
  }
});

// Automatic Browser Download Interception
if (chrome.downloads && chrome.downloads.onCreated) {
  chrome.downloads.onCreated.addListener(async (downloadItem) => {
    const stored = await chrome.storage.local.get(['hdm_auto_intercept']);
    // If auto-intercept is explicitly disabled, do not intercept
    if (stored.hdm_auto_intercept === false) {
      return;
    }

    const downloadUrl = downloadItem.finalUrl || downloadItem.url;
    if (!downloadUrl) return;

    // Ignore blob:, data:, chrome:, edge:, or internal browser URLs
    if (
      downloadUrl.startsWith('blob:') ||
      downloadUrl.startsWith('data:') ||
      downloadUrl.startsWith('chrome:') ||
      downloadUrl.startsWith('edge:') ||
      downloadUrl.startsWith('about:')
    ) {
      return;
    }

    // Ignore if this exact URL was already intercepted in the last 10 seconds
    if (recentlyInterceptedUrls.has(downloadUrl)) {
      return;
    }

    // Add to cache and evict after 10 seconds
    recentlyInterceptedUrls.add(downloadUrl);
    setTimeout(() => {
      recentlyInterceptedUrls.delete(downloadUrl);
    }, 10000);

    // Cancel browser's native slow single-stream download
    chrome.downloads.cancel(downloadItem.id, () => {
      if (chrome.runtime.lastError) {
        // Ignored if already finished or cancelled
      }
      // Clean up the browser download history entry
      chrome.downloads.erase({ id: downloadItem.id }, () => {});
    });

    // Send the direct resolved download stream to Hyper Download Manager
    await sendUrlToHyperDM(downloadUrl, downloadItem.referrer);
  });
}

async function sendUrlToHyperDM(url, referer) {
  // Retrieve saved settings from chrome.storage
  const stored = await chrome.storage.local.get(['hdm_port', 'hdm_token']);
  const port = stored.hdm_port || DEFAULT_PORT;
  const token = stored.hdm_token || '';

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
      showNotification('Téléchargement intercepté', `Transmis avec succès au moteur Hyper DM (${data.file_name || 'Nouveau fichier'})`);
    } else {
      const errMsg = data.error || data.message || 'Erreur inconnue';
      showNotification('Erreur Hyper DM', `Échec d'envoi : ${errMsg}`);
    }
  } catch (err) {
    showNotification(
      'Hyper DM non joignable',
      'Assurez-vous qu\'Hyper Download Manager est lancé et que le serveur local est actif sur le port ' + port
    );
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
