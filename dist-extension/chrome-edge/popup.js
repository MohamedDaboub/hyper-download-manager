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
  const saveBtn = document.getElementById('saveBtn');

  const statusBadge = document.getElementById('statusBadge');
  const statusDot = document.getElementById('statusDot');
  const statusText = document.getElementById('statusText');

  // 1. Charger la configuration sauvegardée
  const stored = await chrome.storage.local.get(['hdm_port', 'hdm_token', 'hdm_auto_intercept']);
  const currentPort = stored.hdm_port || 9654;
  portInput.value = currentPort;

  if (stored.hdm_token) {
    tokenInput.value = stored.hdm_token;
  }

  // État initial de la case à cocher (false par défaut si jamais configuré)
  const isAuto = Boolean(stored.hdm_auto_intercept);
  autoInterceptCheckbox.checked = isAuto;
  updateInterceptUI(isAuto);

  // 2. Écouteur du Switch Booléen (Interception automatique vs Sur Demande)
  autoInterceptCheckbox.addEventListener('change', async () => {
    const checked = autoInterceptCheckbox.checked;
    await chrome.storage.local.set({ hdm_auto_intercept: checked });
    updateInterceptUI(checked);
  });

  function updateInterceptUI(checked) {
    if (checked) {
      modeBadge.className = 'switch-mode-badge mode-auto';
      modeBadge.textContent = '🟢 Mode Automatique (100% via Hyper DM)';
      interceptExplanation.innerHTML = '🟢 <strong>Case cochée :</strong> TOUS les téléchargements déclenchés dans le navigateur sont automatiquement transmis à l\'application Hyper Download Manager.';
    } else {
      modeBadge.className = 'switch-mode-badge mode-manual';
      modeBadge.textContent = '⚪ Mode Manuel (Sur demande uniquement)';
      interceptExplanation.innerHTML = '⚪ <strong>Case décochée :</strong> Le navigateur télécharge normalement. L\'application Hyper DM ne prend le relais <em>que</em> lorsque vous cliquez sur <strong>« ⚡ Télécharger avec Hyper DM »</strong> (clic droit ou boutons ci-dessous).';
    }
  }

  // 3. Télécharger à la demande : Onglet actif
  downloadActiveTabBtn.addEventListener('click', async () => {
    downloadActiveTabBtn.textContent = '⏳ Récupération de l\'onglet...';
    try {
      const [tab] = await chrome.tabs.query({ active: true, currentWindow: true });
      if (!tab || !tab.url) {
        alert('Impossible de récupérer l\'adresse de cet onglet.');
        downloadActiveTabBtn.textContent = '🌐 Télécharger l\'adresse de l\'onglet actif';
        return;
      }

      chrome.runtime.sendMessage(
        { action: 'send_to_hdm', url: tab.url, referer: tab.url },
        (response) => {
          if (response && response.success) {
            downloadActiveTabBtn.textContent = '✓ Transmis à Hyper DM !';
          } else {
            downloadActiveTabBtn.textContent = '❌ Échec transmission';
          }
          setTimeout(() => {
            downloadActiveTabBtn.textContent = '🌐 Télécharger l\'adresse de l\'onglet actif';
          }, 2000);
        }
      );
    } catch (e) {
      downloadActiveTabBtn.textContent = '🌐 Télécharger l\'adresse de l\'onglet actif';
    }
  });

  // 4. Télécharger à la demande : URL manuelle
  sendManualUrlBtn.addEventListener('click', async () => {
    const rawUrl = manualUrlInput.value.trim();
    if (!rawUrl) {
      manualUrlInput.focus();
      return;
    }

    sendManualUrlBtn.textContent = '⏳...';
    chrome.runtime.sendMessage(
      { action: 'send_to_hdm', url: rawUrl },
      (response) => {
        if (response && response.success) {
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

  // 5. Test de connexion sur le port local et Native Messaging
  await runPortDiagnosis(currentPort);
  await loadDetectedMediaStreams();

  testPortBtn.addEventListener('click', async () => {
    const port = parseInt(portInput.value, 10) || 9654;
    testPortBtn.textContent = '⏳ Test...';
    await runPortDiagnosis(port);
    testPortBtn.textContent = '🔄 Tester la connexion';
  });

  // Chargement des flux multimédia détectés par le renifleur d'arrière-plan
  async function loadDetectedMediaStreams() {
    const mediaCard = document.getElementById('mediaCard');
    const mediaCount = document.getElementById('mediaCount');
    const mediaList = document.getElementById('mediaList');
    if (!mediaCard || !mediaList) return;

    chrome.runtime.sendMessage({ action: 'get_detected_media' }, (res) => {
      const streams = res?.streams || [];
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
        info.innerHTML = `<span style="display: inline-block; padding: 1px 4px; border-radius: 3px; font-weight: 700; font-size: 9px; background: rgba(168, 85, 247, 0.25); color: #c084fc; margin-right: 4px;">${item.type}</span><span title="${item.url}">${item.title}</span>`;

        const btn = document.createElement('button');
        btn.textContent = '⚡ Télécharger';
        btn.style.cssText = 'padding: 3px 8px; font-size: 9px; font-weight: 600; background: #9333ea; color: white; border: none; border-radius: 4px; cursor: pointer; white-space: nowrap;';
        btn.onclick = () => {
          btn.textContent = '⏳...';
          chrome.runtime.sendMessage({ action: 'send_to_hdm', url: item.url }, (dlRes) => {
            btn.textContent = dlRes?.success ? '✓ Pris' : '❌ Err';
            setTimeout(() => { btn.textContent = '⚡ Télécharger'; }, 2000);
          });
        };

        row.appendChild(info);
        row.appendChild(btn);
        mediaList.appendChild(row);
      });
    });
  }

  // 6. Enregistrement de la configuration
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
        statusBadge.className = 'badge badge-online';
        statusDot.className = 'dot dot-online';
        statusText.textContent = `Connecté (${latency} ms)`;
      } else {
        throw new Error('HTTP ' + res.status);
      }
    } catch (err) {
      statusBadge.className = 'badge badge-offline';
      statusDot.className = 'dot dot-offline';
      statusText.textContent = `Inaccessible`;
    }
  }
});
