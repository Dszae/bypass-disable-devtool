/**
 * Anti-DevTools Bypass Content Script (Isolated World)
 * Bridges communication between the page (inject.js) and the extension popup/background.
 */
(function() {
  'use strict';

  let tabStats = {
    disableDevtoolNeutralized: 0,
    shortcutsUnlocked: 0,
    contextmenuUnlocked: 0,
    debuggerLoopsKilled: 0,
    consoleTrapsNeutralized: 0,
    sizeDetectorsNeutralized: 0,
    url: window.location.href,
    hostname: window.location.hostname
  };

  // Listen for bypass events dispatched from the MAIN world inject.js
  window.addEventListener('__ANTI_DEVTOOLS_BYPASS_EVENT__', function(e) {
    if (e.detail) {
      tabStats = {
        ...tabStats,
        ...e.detail
      };

      // Notify background script to update badge
      const totalBypassed = 
        (tabStats.disableDevtoolNeutralized || 0) +
        (tabStats.shortcutsUnlocked || 0) +
        (tabStats.contextmenuUnlocked || 0) +
        (tabStats.debuggerLoopsKilled || 0) +
        (tabStats.consoleTrapsNeutralized || 0) +
        (tabStats.sizeDetectorsNeutralized || 0);

      try {
        chrome.runtime.sendMessage({
          type: 'STATS_UPDATE',
          stats: tabStats,
          total: totalBypassed
        });
      } catch (err) {
        // Extension context might be invalid if reloaded
      }
    }
  });

  // Listen for requests from popup
  chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
    if (message.type === 'GET_TAB_STATS') {
      sendResponse({ stats: tabStats });
    }
    return true;
  });
})();
