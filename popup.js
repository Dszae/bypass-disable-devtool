document.addEventListener('DOMContentLoaded', async () => {
  const currentDomainEl = document.getElementById('currentDomain');
  const masterToggle = document.getElementById('masterToggle');
  const statusBadge = document.getElementById('statusBadge');
  const btnTestPage = document.getElementById('btnTestPage');
  const btnReload = document.getElementById('btnReload');

  const statScripts = document.getElementById('statScripts');
  const statShortcuts = document.getElementById('statShortcuts');
  const statContext = document.getElementById('statContext');
  const statDebuggers = document.getElementById('statDebuggers');
  const statTraps = document.getElementById('statTraps');
  const statSize = document.getElementById('statSize');

  // Get active tab
  const [activeTab] = await chrome.tabs.query({ active: true, currentWindow: true });

  if (activeTab && activeTab.url) {
    try {
      const url = new URL(activeTab.url);
      currentDomainEl.textContent = url.hostname || 'Local / System Page';
    } catch (e) {
      currentDomainEl.textContent = 'Special Page';
    }

    // Request statistics from background
    chrome.runtime.sendMessage({
      type: 'GET_TAB_STATS',
      tabId: activeTab.id
    }, (response) => {
      if (response && response.stats) {
        updateStatsUI(response.stats);
      }
    });

    // Also attempt direct message to content script for freshest stats
    try {
      chrome.tabs.sendMessage(activeTab.id, { type: 'GET_TAB_STATS' }, (response) => {
        if (!chrome.runtime.lastError && response && response.stats) {
          updateStatsUI(response.stats);
        }
      });
    } catch (err) {}
  }

  function updateStatsUI(stats) {
    statScripts.textContent = stats.disableDevtoolNeutralized || 0;
    statShortcuts.textContent = stats.shortcutsUnlocked || 0;
    statContext.textContent = stats.contextmenuUnlocked || 0;
    statDebuggers.textContent = stats.debuggerLoopsKilled || 0;
    statTraps.textContent = stats.consoleTrapsNeutralized || 0;
    statSize.textContent = stats.sizeDetectorsNeutralized || 0;
  }

  // Load storage settings
  chrome.storage.local.get(['settings'], (res) => {
    const settings = res.settings || { enabled: true };
    masterToggle.checked = settings.enabled !== false;
    updateBadgeStatus(masterToggle.checked);
  });

  // Handle toggle switch
  masterToggle.addEventListener('change', () => {
    const isEnabled = masterToggle.checked;
    updateBadgeStatus(isEnabled);

    chrome.storage.local.get(['settings'], (res) => {
      const settings = res.settings || {};
      settings.enabled = isEnabled;
      chrome.storage.local.set({ settings });
    });
  });

  function updateBadgeStatus(isActive) {
    if (isActive) {
      statusBadge.className = 'status-indicator active';
      statusBadge.querySelector('.status-text').textContent = 'Active';
    } else {
      statusBadge.className = 'status-indicator paused';
      statusBadge.querySelector('.status-text').textContent = 'Paused';
    }
  }

  // Open Test Bench
  btnTestPage.addEventListener('click', () => {
    chrome.tabs.create({ url: chrome.runtime.getURL('test/test-page.html') });
  });

  // Reload current tab
  btnReload.addEventListener('click', () => {
    if (activeTab && activeTab.id) {
      chrome.tabs.reload(activeTab.id);
      window.close();
    }
  });
});
