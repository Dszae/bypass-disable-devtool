# Contributing to Anti-DevTools Bypass

Contributions from the developer community are welcome. Whether reporting a bug, proposing a new bypass feature, or submitting code improvements, please review the guidelines below.

---

## 🛠️ Development Workflow

1. **Fork and Clone**:
   ```bash
   git clone https://github.com/<your-username>/bypass-disable-devtool.git
   cd bypass-disable-devtool
   ```

2. **Create a Feature Branch**:
   ```bash
   git checkout -b feat/your-feature-name
   ```

3. **Make and Verify Changes**:
   * Verify that no dependencies are introduced into runtime files (`inject.js`, `content.js`, `background.js`).
   * Test the extension manually in Chromium (`chrome://extensions` -> Load unpacked).
   * Run the test suite:
     ```bash
     node test/test-suite.js
     ```
   * Open `test/test-page.html` in your browser and ensure all interactive checks pass.

4. **Commit Format**:
   Follow Conventional Commits:
   * `feat: ...` for new capabilities or detector bypasses
   * `fix: ...` for bug fixes or site compatibility adjustments
   * `docs: ...` for documentation updates
   * `test: ...` for adding or improving test coverage

5. **Submit a Pull Request**:
   * Open a PR against `main`.
   * Describe the problem solved and include any sample test cases or target behaviors verified.

---

## 🐛 Submitting Issue Reports

When reporting an issue where developer tools are still blocked on a site:
* State your browser name and version (e.g., Chrome 124, Edge 123).
* Provide the URL of the affected site (if public) or a minimal code reproduction.
* Describe the observed anti-devtool behavior (e.g., F12 swallow, debugger pause loop, tab close attempt, redirect).
* Paste any relevant diagnostic entries from the extension's Test Bench or browser console.
