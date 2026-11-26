# Anti-DevTools Bypass (Browser Extension)

A Manifest V3 browser extension for Google Chrome, Microsoft Edge, Brave, and other Chromium-based browsers that completely bypasses **`disable-devtool`** and aggressive anti-debugging mechanisms on web applications.

---

## 🚀 Key Advantages Over Manual Workarounds

Traditionally, attempting to bypass `disable-devtool` required tedious manual workarounds:
1. Typing `javascript:DisableDevtool.isSuspend = true` in the address bar on every navigation.
2. Setting up custom URL blocker rules for CDN scripts (`||cdn.jsdelivr.net/npm/disable-devtool$script`).
3. For bundled scripts (Webpack, Vite, Rollup): Opening DevTools, finding `already running` in minified source files, setting up Chrome "Local Overrides", adding an early `return;` statement, and saving locally for each site.

**This extension automates all of this seamlessly and transparently:**
* **Zero Configuration**: Defeats both external CDN scripts and bundled/inlined modules automatically.
* **No Manual Overrides**: Neutralizes bundled packages before initialization without needing DevTools Local Overrides.
* **Instant Input Liberation**: Restores `F12`, `Ctrl+Shift+I/J/C`, `Ctrl+U`, right-click context menu, and text selection.
* **Kills Debugger Bombs**: Automatically defuses `Function("debugger")()`, `eval("debugger")`, and infinite `setInterval` debugger loops.
* **Protects Dev Experience**: Prevents hostile `console.clear()` spam, tab close attempts (`window.close()`), and penalty redirects.

---

## 🛠️ How It Works (Bypass Architecture)

```
┌────────────────────────────────────────────────────────────────────────┐
│                        Anti-DevTools Bypass                            │
└──────────────────────────────────┬─────────────────────────────────────┘
                                   │
      ┌────────────────────────────┼────────────────────────────┐
      ▼                            ▼                            ▼
[Layer 1: Network]        [Layer 2: Pre-Execution]      [Layer 3: Heuristics]
declarativeNetRequest     world: "MAIN" @ doc_start     Trap Neutralization
Blocks external CDN       • Object.assign Hook          • Element.id getter
scripts (disable-devtool, • window.DisableDevtool       • toString traps
console-ban, etc.)          isSuspend & isRunning = true • Docked Size Spoofing
      │                            │                            │
      └────────────────────────────┼────────────────────────────┘
                                   │
      ┌────────────────────────────┴────────────────────────────┐
      ▼                                                         ▼
[Layer 4: Input Liberation]                               [Layer 5: Safe Guard]
Event capture phase interception                          Defuses debugger loops &
Unlocks F12, Ctrl+Shift+I/J/C, Right-Click, Selection    blocks tab closure / redirects
```

### 1. Bundled Script Interception (Bypassing Inlined Modules)
Bundled npm packages don't expose globals. However, `disable-devtool` defines its public controller via:
```javascript
var R = Object.assign(function(e) {
  if (R.isRunning) return t("already running"); // <-- Early bailout target
  ...
}, {
  isRunning: false,
  isSuspend: false,
  md5: ne,
  version: "0.3.9",
  DetectorType: O,
  isDevToolOpened: $
});
```
The extension hooks `Object.assign` at `document_start` in the page context (`world: "MAIN"`). When it matches the signature `{ isRunning: false, isSuspend: false, DetectorType: ... }`, it immediately flips `isRunning = true` and `isSuspend = true`. 
When the site later invokes `disableDevtool()`, the script's own internal check:
```javascript
if (R.isRunning) return t("already running");
```
immediately bails out! The package is never initialized, no timers start, and no event listeners are added.

### 2. Heuristic Detector Neutralization
* **DOM Element Getter (`DefineId`)**: Neutralizes trap getters defined on `Element.prototype.id` or `HTMLDivElement` so formatting nodes in DevTools never triggers detection.
* **Object `toString` Traps (`RegToString`, `DateToString`, `FuncToString`)**: Sanitizes arguments passed to `console.log`, `console.info`, `console.warn`, and `console.table` so hostile `toString()` triggers never fire.
* **Docked Window Size Detection (`Size`)**: Spoofs `window.outerWidth` and `window.outerHeight` when DevTools is docked to the side or bottom, ensuring `outerWidth - innerWidth * ratio <= 160`.
* **Debugger Loop Stripping**: Strips `debugger;` statements from dynamic `Function(...)`, `eval(...)`, and timer callbacks.

---

## 📦 Installation Instructions

1. **Download or Clone the Repository**:
   ```bash
   git clone https://github.com/Dszae/bypass-disable-devtool.git
   ```
   *(Alternatively, click **Code > Download ZIP** and extract it).*
2. **Open Extension Settings in Your Browser**:
   * Google Chrome: `chrome://extensions`
   * Microsoft Edge: `edge://extensions`
   * Brave: `brave://extensions`
3. **Enable Developer Mode**:
   * Toggle the **Developer mode** switch in the top-right corner.
4. **Load the Extension**:
   * Click the **Load unpacked** button.
   * Select the cloned or extracted `bypass-disable-devtool` folder.
5. **Pin the Extension**:
   * Click the puzzle piece icon on your browser toolbar and pin **Anti-DevTools Bypass**.

---

## 🧪 Verification & Test Bench

The extension comes with a built-in verification suite:
1. Click the **Anti-DevTools** extension icon in your browser toolbar.
2. Click **Test Bench** (or open `test/test-page.html` in your browser).
3. Click **Run All Tests** to test:
   * Global `DisableDevtool` call interception
   * Bundled module `Object.assign` interception
   * Element `id` getter traps
   * `toString` traps on RegExp, Date, and Function
   * Docked window size detection
   * Dynamic debugger loops
   * F12 and right-click unblocking
   * Console clear and tab close suppression

You can also run the automated Node.js test suite from the terminal:
```bash
node test/test-suite.js
```

---

## 📁 Project Structure

```
anti-devtools-bypass-extension/
├── manifest.json       # Chrome Manifest V3 configuration
├── rules.json          # Declarative network blocking rules (CDN scripts)
├── inject.js           # Core bypass engine (injected into page context)
├── content.js          # Isolated-world bridge to background & popup
├── background.js       # Background service worker (badge & stats tracking)
├── popup.html          # Extension popup dashboard UI
├── popup.css           # Modern dark-themed styling
├── popup.js            # Live telemetry and setting controls
├── icons/              # Extension icons (16px, 48px, 128px)
├── test/
│   ├── test-page.html  # Interactive browser test bench
│   └── test-suite.js   # Automated test runner (32 unit & integration tests)
└── README.md           # Documentation
```
