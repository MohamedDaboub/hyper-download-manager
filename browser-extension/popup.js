// Hyper Download Manager Connector - Popup Controller (v0.2.0)
const DEFAULT_PORT = 9654;
const DEFAULT_TOKEN = '';

document.addEventListener('DOMContentLoaded', async () => {
  const autoInterceptCheckbox = document.getElementById('autoInterceptCheckbox');
  const modeBadge = document.getElementById('modeBadge');
  const interceptExplanation = document.getElementById('interceptExplanation');

  const downloadActiveTabBtn = document.getElementById('downloadActiveTabBtn');
  const manualUrlInput = document.getElementById('manualUrlInput');
  const sendManualUrlBtn = document.getElementById('sendManualUrlBtn');

  const portInput = document.getElementById('portInput');
  const tokenInput = document.getElementById('tokenInput');
  const testPortBtn = document.getElementById('testPortBtn');
  const testNativeBtn = document.getElementById('testNativeBtn');
  const nativeStatusLine = document.getElementById('nativeStatusLine');
  const saveBtn = document.getElementById('saveBtn');

  const statusBadge = document.getElementById('statusBadge');
  const statusDot = document.getElementById('statusDot');
  const statusText = document.getElementById('statusText');

  const downloadAllMediaBtn = document.getElementById('downloadAllMediaBtn');
  const clearMediaBtn = document.getElementById('clearMediaBtn');

  // 1. Charger la configuration sauvegardée ou pré-injectée
  const stored = await chrome.storage.local.get(['hdm_port', 'hdm_token', 'hdm_auto_intercept']);
  const currentPort = stored.hdm_port || DEFAULT_PORT;
  const currentToken = (stored.hdm_token !== undefined && stored.hdm_token !== '')
    ? stored.hdm_token
    : DEFAULT_TOKEN;

  portInput.value = currentPort;
  if (currentToken) {
    tokenInput.value = currentToken;
    if (!stored.hdm_token) {
      await chrome.storage.local.set({ hdm_token: currentToken, hdm_port: currentPort });
    }
  }

  const isAuto = Boolean(stored.hdm_auto_intercept);
  autoInterceptCheckbox.checked = isAuto;
  updateInterceptUI(isAuto);

  autoInterceptCheckbox.addEventListener('change', async () => {
    const checked = autoInterceptCheckbox.checked;
    await chrome.storage.local.set({ hdm_auto_intercept: checked });
    updateInterceptUI(checked);
  });

  function updateInterceptUI(checked) {
    if (checked) {
      modeBadge.className = 'switch-mode-badge mode-auto';
      modeBadge.textContent = '🟢 Mode Automatique (100% via Hyper DM)';
      interceptExplanation.innerHTML = '🟢 <strong>Case cochée :</strong> TOUS les téléchargements du navigateur sont interceptés et accélérés par Hyper DM v0.2.0.';
    } else {
      modeBadge.className = 'switch-mode-badge mode-manual';
      modeBadge.textContent = '⚪ Mode Manuel (Sur demande uniquement)';
      interceptExplanation.innerHTML = '⚪ <strong>Case décochée :</strong> Le navigateur télécharge normalement. Hyper DM prend le relais sur clic droit ou bouton ci-dessous.';
    }
  }

  // 2. Télécharger l'onglet actif
  downloadActiveTabBtn.addEventListener('click', async () => {
    downloadActiveTabBtn.textContent = '⏳ Récupération de l\'onglet...';
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab || !tab.url) {
        downloadActiveTabBtn.textContent = '❌ Onglet indisponible';
        setTimeout(() => {
          downloadActiveTabBtn.textContent = '🌐 Télécharger l\'adresse de l\'onglet actif';
        }, 2000);
        return;
      }

      chrome.runtime.sendMessage(
        { action: 'send_to_hdm', url: tab.url, referer: tab.url },
        (response) => {
          downloadActiveTabBtn.textContent = response?.success ? '✓ Transmis à Hyper DM !' : '❌ Échec transmission';
          setTimeout(() => {
            downloadActiveTabBtn.textContent = '🌐 Télécharger l\'adresse de l\'onglet actif';
          }, 2000);
        }
      );
    } catch {
      downloadActiveTabBtn.textContent = '🌐 Télécharger l\'adresse de l\'onglet actif';
    }
  });

  // 3. Envoi d'URL manuelle
  sendManualUrlBtn.addEventListener('click', () => {
    const rawUrl = manualUrlInput.value.trim();
    if (!rawUrl) {
      manualUrlInput.focus();
      return;
    }

    sendManualUrlBtn.textContent = '⏳...';
    chrome.runtime.sendMessage(
      { action: 'send_to_hdm', url: rawUrl },
      (response) => {
        if (response?.success) {
          sendManualUrlBtn.textContent = '✓';
          manualUrlInput.value = '';
        } else {
          sendManualUrlBtn.textContent = '❌';
        }
        setTimeout(() => {
          sendManualUrlBtn.textContent = '⚡ Envoyer';
        }, 1500);
      }
    );
  });

  // 4. Diagnostic connexion & médias
  await runPortDiagnosis(currentPort);
  let cachedStreams = [];
  await loadDetectedMediaStreams();

  testPortBtn.addEventListener('click', async () => {
    const port = parseInt(portInput.value, 10) || 9654;
    testPortBtn.textContent = '⏳...';
    await runPortDiagnosis(port);
    testPortBtn.textContent = '🔄 HTTP';
  });

  testNativeBtn?.addEventListener('click', () => {
    testNativeBtn.textContent = '⏳...';
    chrome.runtime.sendMessage({ action: 'test_native_messaging' }, (res) => {
      testNativeBtn.textContent = '⚡ Native';
      if (res?.available) {
        nativeStatusLine.style.color = '#34d399';
        nativeStatusLine.textContent = `✓ Native Messaging actif (v${res.response?.version || '0.2.0'})`;
      } else {
        nativeStatusLine.style.color = '#fbbf24';
        nativeStatusLine.textContent = `○ Native Host non enregistré (repli HTTP :${portInput.value || 9654})`;
      }
    });
  });

  downloadAllMediaBtn?.addEventListener('click', () => {
    if (!cachedStreams.length) return;
    downloadAllMediaBtn.textContent = '⏳...';
    chrome.runtime.sendMessage(
      {
        action: 'batch_send_to_hdm',
        items: cachedStreams.map((s) => ({ url: s.url, fileName: s.title }))
      },
      (res) => {
        downloadAllMediaBtn.textContent = res?.success ? `✓ ${res.sent}/${res.total}` : '❌ Err';
        setTimeout(() => {
          downloadAllMediaBtn.textContent = '⚡ Tout envoyer';
        }, 2000);
      }
    );
  });

  clearMediaBtn?.addEventListener('click', () => {
    chrome.runtime.sendMessage({ action: 'clear_detected_media' }, () => {
      cachedStreams = [];
      const mediaCard = document.getElementById('mediaCard');
      if (mediaCard) mediaCard.style.display = 'none';
    });
  });

  async function loadDetectedMediaStreams() {
    const mediaCard = document.getElementById('mediaCard');
    const mediaCount = document.getElementById('mediaCount');
    const mediaList = document.getElementById('mediaList');
    if (!mediaCard || !mediaList) return;

    chrome.runtime.sendMessage({ action: 'get_detected_media' }, (res) => {
      const streams = res?.streams || [];
      cachedStreams = streams;
      if (streams.length === 0) {
        mediaCard.style.display = 'none';
        return;
      }

      mediaCard.style.display = 'block';
      mediaCount.textContent = streams.length;
      mediaList.innerHTML = '';

      streams.forEach((item) => {
        const row = document.createElement('div');
        row.style.cssText = 'display: flex; align-items: center; justify-content: space-between; gap: 6px; padding: 4px 6px; background: rgba(15, 23, 42, 0.6); border: 1px solid rgba(255, 255, 255, 0.08); border-radius: 6px; font-size: 10px;';

        const info = document.createElement('div');
        info.style.cssText = 'overflow: hidden; text-overflow: ellipsis; white-space: nowrap; flex: 1;';

        const tag = document.createElement('span');
        tag.textContent = item.type;
        tag.style.cssText = 'display: inline-block; padding: 1px 4px; border-radius: 3px; font-weight: 700; font-size: 9px; background: rgba(168, 85, 247, 0.25); color: #c084fc; margin-right: 4px;';

        const titleSpan = document.createElement('span');
        titleSpan.textContent = item.title;
        titleSpan.title = item.url;

        info.appendChild(tag);
        info.appendChild(titleSpan);

        const btn = document.createElement('button');
        btn.textContent = '⚡ DL';
        btn.style.cssText = 'padding: 3px 8px; font-size: 9px; font-weight: 600; background: #9333ea; color: white; border: none; border-radius: 4px; cursor: pointer; white-space: nowrap;';
        btn.onclick = () => {
          btn.textContent = '⏳...';
          chrome.runtime.sendMessage({ action: 'send_to_hdm', url: item.url, fileName: item.title }, (dlRes) => {
            btn.textContent = dlRes?.success ? '✓ Pris' : '❌ Err';
            setTimeout(() => { btn.textContent = '⚡ DL'; }, 2000);
          });
        };

        row.appendChild(info);
        row.appendChild(btn);
        mediaList.appendChild(row);
      });
    });
  }

  // 5. Enregistrement configuration
  saveBtn.addEventListener('click', async () => {
    const newPort = parseInt(portInput.value, 10) || 9654;
    const newToken = tokenInput.value.trim();
    const newAuto = autoInterceptCheckbox.checked;

    await chrome.storage.local.set({
      hdm_port: newPort,
      hdm_token: newToken,
      hdm_auto_intercept: newAuto,
    });

    saveBtn.textContent = '✓ Configuration enregistrée !';
    setTimeout(() => {
      saveBtn.textContent = '💾 Enregistrer la configuration';
    }, 1500);

    await runPortDiagnosis(newPort);
  });

  async function runPortDiagnosis(targetPort) {
    statusBadge.className = 'badge badge-offline';
    statusDot.className = 'dot dot-offline';
    statusText.textContent = 'Test...';

    const startTime = Date.now();
    try {
      const controller = new AbortController();
      const timeoutId = setTimeout(() => controller.abort(), 2000);

      const res = await fetch(`http://127.0.0.1:${targetPort}/status`, {
        signal: controller.signal,
      });
      clearTimeout(timeoutId);

      const latency = Date.now() - startTime;

      if (res.ok) {
        const info = await res.json().catch(() => ({}));
        const ver = info.version ? `v${info.version}` : 'v0.2.0';
        statusBadge.className = 'badge badge-online';
        statusDot.className = 'dot dot-online';
        statusText.textContent = `${ver} (${latency} ms)`;
      } else {
        throw new Error('HTTP ' + res.status);
      }
    } catch {
      statusBadge.className = 'badge badge-offline';
      statusDot.className = 'dot dot-offline';
      statusText.textContent = 'Inaccessible';
    }
  }
});
