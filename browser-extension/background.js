// Hyper Download Manager - Background Service Worker
const DEFAULT_PORT = 9654;

// Create context menu entry on install or startup
chrome.runtime.onInstalled.addListener(() => {
  chrome.contextMenus.create({
    id: 'hdm-capture-link',
    title: '⚡ Télécharger avec Hyper DM',
    contexts: ['link', 'image', 'video', 'audio']
  });
});

chrome.contextMenus.onClicked.addListener(async (info, tab) => {
  if (info.menuItemId === 'hdm-capture-link') {
    const targetUrl = info.linkUrl || info.srcUrl;
    if (!targetUrl) return;

    await sendUrlToHyperDM(targetUrl, info.pageUrl || tab?.url);
  }
});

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
      showNotification('Téléchargement intercepté', `Le lien a été transmis à Hyper DM (ID: ${data.id.substring(0, 8)}...)`);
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
