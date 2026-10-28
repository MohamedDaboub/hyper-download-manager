document.addEventListener('DOMContentLoaded', async () => {
  const portInput = document.getElementById('portInput');
  const tokenInput = document.getElementById('tokenInput');
  const saveBtn = document.getElementById('saveBtn');
  const statusBadge = document.getElementById('statusBadge');
  const statusDot = document.getElementById('statusDot');
  const statusText = document.getElementById('statusText');

  // Load saved settings
  const stored = await chrome.storage.local.get(['hdm_port', 'hdm_token']);
  const port = stored.hdm_port || 9654;
  portInput.value = port;
  if (stored.hdm_token) {
    tokenInput.value = stored.hdm_token;
  }

  // Check connection to Hyper DM
  checkConnection(port);

  saveBtn.addEventListener('click', async () => {
    const newPort = parseInt(portInput.value, 10) || 9654;
    const newToken = tokenInput.value.trim();

    await chrome.storage.local.set({
      hdm_port: newPort,
      hdm_token: newToken
    });

    saveBtn.textContent = 'Enregistré !';
    setTimeout(() => { saveBtn.textContent = 'Enregistrer & Tester'; }, 1500);

    checkConnection(newPort);
  });

  async function checkConnection(targetPort) {
    statusText.textContent = 'Test...';
    try {
      const res = await fetch(`http://127.0.0.1:${targetPort}/status`);
      if (res.ok) {
        statusBadge.className = 'status-badge status-online';
        statusDot.className = 'dot dot-online';
        statusText.textContent = 'Connecté (: ' + targetPort + ')';
      } else {
        throw new Error('Non joignable');
      }
    } catch (e) {
      statusBadge.className = 'status-badge status-offline';
      statusDot.className = 'dot dot-offline';
      statusText.textContent = 'Déconnecté';
    }
  }
});
