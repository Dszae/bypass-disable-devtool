/**
 * Anti-DevTools Bypass Background Service Worker
 * Manages extension state, declarative rules, badge updates, and tab statistics.
 */

const tabStatsMap = new Map();

// Initialize default settings
chrome.runtime.onInstalled.addListener(() => {
  chrome.storage.local.get(['settings'], (result) => {
    if (!result.settings) {
      chrome.storage.local.set({
        settings: {
          enabled: true,
          blockCDN: true,
          unlockShortcuts: true,
          unlockContextMenu: true,
          killDebuggerLoops: true,
          preventConsoleClear: true,
          whitelistedDomains: []
        }
      });
    }
  });
});

// Clean up tab stats when closed
chrome.tabs.onRemoved.addListener((tabId) => {
  tabStatsMap.delete(tabId);
});

// Handle incoming messages
chrome.runtime.onMessage.addListener((message, sender, sendResponse) => {
  if (message.type === 'STATS_UPDATE' && sender.tab) {
    const tabId = sender.tab.id;
    tabStatsMap.set(tabId, message.stats);

    // Update extension badge
    if (message.total > 0) {
      chrome.action.setBadgeText({
        tabId: tabId,
        text: message.total > 99 ? '99+' : String(message.total)
      });
      chrome.action.setBadgeBackgroundColor({
        tabId: tabId,
        color: '#10b981' // Green
      });
    } else {
      chrome.action.setBadgeText({
        tabId: tabId,
        text: ''
      });
    }
    sendResponse({ success: true });
    return true;
  }

  if (message.type === 'GET_TAB_STATS') {
    const stats = tabStatsMap.get(message.tabId) || {
      disableDevtoolNeutralized: 0,
      shortcutsUnlocked: 0,
      contextmenuUnlocked: 0,
      debuggerLoopsKilled: 0,
      consoleTrapsNeutralized: 0,
      sizeDetectorsNeutralized: 0
    };
    sendResponse({ stats });
    return true;
  }
});
