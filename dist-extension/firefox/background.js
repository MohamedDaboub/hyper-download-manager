// Hyper Download Manager - Background Service Worker
const DEFAULT_PORT = 9654;

// Cache des URLs récemment interceptées pour éviter les doublons instantanés
const recentlyInterceptedUrls = new Set();

// Initialisation des menus et des paramètres par défaut
chrome.runtime.onInstalled.addListener(() => {
  // Menu contextuel sur clic droit (toujours actif pour les demandes explicites)
  chrome.contextMenus.create({
    id: 'hdm-capture-link',
    title: '⚡ Télécharger avec Hyper DM',
    contexts: ['link', 'image', 'video', 'audio', 'selection', 'page']
  });

  // Initialisation du booléen d'interception automatique (par défaut: false pour mode sur demande)
  chrome.storage.local.get(['hdm_auto_intercept', 'hdm_port'], (res) => {
    if (res.hdm_auto_intercept === undefined) {
      chrome.storage.local.set({ hdm_auto_intercept: false });
    }
    if (!res.hdm_port) {
      chrome.storage.local.set({ hdm_port: DEFAULT_PORT });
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

// Interception automatique des téléchargements du navigateur
// Ce code s'exécute uniquement si le booléen 'hdm_auto_intercept' est COCHÉ (true)
if (chrome.downloads && chrome.downloads.onCreated) {
  chrome.downloads.onCreated.addListener(async (downloadItem) => {
    const stored = await chrome.storage.local.get(['hdm_auto_intercept']);
    
    // Si la case n'est PAS cochée, on ne touche à rien : le navigateur télécharge normalement
    if (!stored.hdm_auto_intercept) {
      return;
    }

    const downloadUrl = downloadItem.finalUrl || downloadItem.url;
    if (!downloadUrl) return;

    // Ignorer les URLs internes au navigateur
    if (
      downloadUrl.startsWith('blob:') ||
      downloadUrl.startsWith('data:') ||
      downloadUrl.startsWith('chrome:') ||
      downloadUrl.startsWith('edge:') ||
      downloadUrl.startsWith('about:')
    ) {
      return;
    }

    // Éviter les boucles si déjà intercepté dans les 10 secondes
    if (recentlyInterceptedUrls.has(downloadUrl)) {
      return;
    }

    recentlyInterceptedUrls.add(downloadUrl);
    setTimeout(() => {
      recentlyInterceptedUrls.delete(downloadUrl);
    }, 10000);

    // Annuler le téléchargement natif du navigateur
    chrome.downloads.cancel(downloadItem.id, () => {
      if (chrome.runtime.lastError) {
        // Déjà terminé ou annulé
      }
      chrome.downloads.erase({ id: downloadItem.id }, () => {});
    });

    // Transmettre le flux à Hyper Download Manager
    await sendUrlToHyperDM(downloadUrl, downloadItem.referrer);
  });
}

// Écouteur de messages pour le popup (téléchargement à la demande)
chrome.runtime.onMessage.addListener((request, sender, sendResponse) => {
  if (request.action === 'send_to_hdm' && request.url) {
    sendUrlToHyperDM(request.url, request.referer).then((result) => {
      sendResponse(result);
    });
    return true; // Réponse asynchrone
  }
});

async function sendUrlToHyperDM(url, referer) {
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
      showNotification(
        'Téléchargement transmis',
        `Envoyé à Hyper DM : ${data.file_name || 'Nouveau fichier'}`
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
      `Assurez-vous qu'Hyper Download Manager est ouvert sur votre PC (Port ${port}).`
    );
    return { success: false, message: `Port ${port} injoignable` };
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
