document.addEventListener('DOMContentLoaded', async () => {
  const portInput = document.getElementById('portInput');
  const tokenInput = document.getElementById('tokenInput');
  const autoInterceptCheckbox = document.getElementById('autoInterceptCheckbox');
  const saveBtn = document.getElementById('saveBtn');
  const testPortBtn = document.getElementById('testPortBtn');
  const copyPsCmdBtn = document.getElementById('copyPsCmdBtn');
  const openStatusLink = document.getElementById('openStatusLink');

  const statusBadge = document.getElementById('statusBadge');
  const statusDot = document.getElementById('statusDot');
  const statusText = document.getElementById('statusText');
  const diagTitle = document.getElementById('diagTitle');
  const diagDesc = document.getElementById('diagDesc');

  // Load saved settings from Chrome storage
  const stored = await chrome.storage.local.get(['hdm_port', 'hdm_token', 'hdm_auto_intercept']);
  const currentPort = stored.hdm_port || 9654;
  portInput.value = currentPort;
  if (stored.hdm_token) {
    tokenInput.value = stored.hdm_token;
  }
  if (stored.hdm_auto_intercept !== undefined) {
    autoInterceptCheckbox.checked = stored.hdm_auto_intercept;
  }

  updateLinkHref(currentPort);

  // Auto-intercept toggle listener
  autoInterceptCheckbox.addEventListener('change', async () => {
    await chrome.storage.local.set({
      hdm_auto_intercept: autoInterceptCheckbox.checked,
    });
  });

  // Initial connection check
  await runPortDiagnosis(currentPort);

  // Test button click
  testPortBtn.addEventListener('click', async () => {
    const port = parseInt(portInput.value, 10) || 9654;
    updateLinkHref(port);
    testPortBtn.textContent = '⏳ Test du port en cours...';
    await runPortDiagnosis(port);
    testPortBtn.textContent = '🔄 Tester le port ' + port + ' maintenant';
  });

  // Save settings click
  saveBtn.addEventListener('click', async () => {
    const newPort = parseInt(portInput.value, 10) || 9654;
    const newToken = tokenInput.value.trim();
    const newAutoIntercept = autoInterceptCheckbox.checked;

    await chrome.storage.local.set({
      hdm_port: newPort,
      hdm_token: newToken,
      hdm_auto_intercept: newAutoIntercept,
    });

    updateLinkHref(newPort);
    saveBtn.textContent = '✓ Configuration enregistrée !';
    setTimeout(() => {
      saveBtn.textContent = '💾 Enregistrer la configuration';
    }, 1500);

    await runPortDiagnosis(newPort);
  });

  // Copy PowerShell diagnostic command
  copyPsCmdBtn.addEventListener('click', () => {
    const port = parseInt(portInput.value, 10) || 9654;
    const cmd = `Test-NetConnection -ComputerName 127.0.0.1 -Port ${port}`;
    navigator.clipboard.writeText(cmd);
    copyPsCmdBtn.textContent = '✓ Commande PowerShell copiée !';
    setTimeout(() => {
      copyPsCmdBtn.textContent = '📋 Copier la commande de test Windows';
    }, 2000);
  });

  function updateLinkHref(port) {
    openStatusLink.href = `http://127.0.0.1:${port}/status`;
    openStatusLink.textContent = `🌐 Ouvrir http://127.0.0.1:${port}/status`;
  }

  async function runPortDiagnosis(targetPort) {
    statusBadge.className = 'badge badge-offline';
    statusDot.className = 'dot dot-offline';
    statusText.textContent = 'Test en cours...';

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
        const data = await res.json();
        statusBadge.className = 'badge badge-online';
        statusDot.className = 'dot dot-online';
        statusText.textContent = `Ouvert (${latency} ms)`;

        diagTitle.innerHTML = `✅ Port ${targetPort} OUVERT et OPÉRATIONNEL`;
        diagTitle.style.color = '#34d399';
        diagDesc.innerHTML = `Le moteur <strong>${data.app || 'Hyper DM'}</strong> répond en <strong>${latency} ms</strong>. Votre navigateur peut envoyer tous vos téléchargements d'un clic droit !`;
      } else {
        throw new Error('HTTP ' + res.status);
      }
    } catch (err) {
      statusBadge.className = 'badge badge-offline';
      statusDot.className = 'dot dot-offline';
      statusText.textContent = `Fermé / Déconnecté`;

      diagTitle.innerHTML = `❌ Port ${targetPort} NON JOIGNABLE`;
      diagTitle.style.color = '#f87171';
      diagDesc.innerHTML = `<strong>Pourquoi ce message ?</strong> Le port ${targetPort} s'ouvre uniquement lorsque l'application <strong>Hyper Download Manager est lancée sur votre PC</strong>. Lancez l'application pour ouvrir automatiquement le port.`;
    }
  }
});
