/**
 * Automated Test Suite for Anti-DevTools Bypass Engine
 * Verifies that all detection hooks and anti-debugging mechanisms are defeated.
 */
const fs = require('fs');
const path = require('path');
const https = require('https');

let passedTests = 0;
let totalTests = 0;

function assert(condition, testName) {
  totalTests++;
  if (condition) {
    console.log(`  \x1b[32m✔ PASS:\x1b[0m ${testName}`);
    passedTests++;
  } else {
    console.error(`  \x1b[31m✖ FAIL:\x1b[0m ${testName}`);
  }
}

async function runTests() {
  console.log('\n======================================================');
  console.log(' Anti-DevTools Bypass Engine — Automated Test Suite');
  console.log('======================================================\n');

  // Test 1: Verify all required extension files exist
  console.log('Group 1: File Integrity Checks');
  const baseDir = path.resolve(__dirname, '..');
  const requiredFiles = [
    'manifest.json',
    'rules.json',
    'inject.js',
    'content.js',
    'background.js',
    'popup.html',
    'popup.css',
    'popup.js',
    'icons/icon16.png',
    'icons/icon48.png',
    'icons/icon128.png',
    'test/test-page.html'
  ];

  for (const relPath of requiredFiles) {
    const fullPath = path.join(baseDir, relPath);
    assert(fs.existsSync(fullPath), `File exists: ${relPath}`);
  }

  // Test 2: Verify manifest.json schema
  console.log('\nGroup 2: Manifest V3 Schema & Permissions');
  const manifest = JSON.parse(fs.readFileSync(path.join(baseDir, 'manifest.json'), 'utf8'));
  assert(manifest.manifest_version === 3, 'Manifest version is 3');
  assert(manifest.permissions.includes('declarativeNetRequest'), 'Has declarativeNetRequest permission');
  assert(manifest.permissions.includes('storage'), 'Has storage permission');
  assert(manifest.content_scripts.some(cs => cs.world === 'MAIN' && cs.run_at === 'document_start'), 'Has MAIN world content script running at document_start');

  // Test 3: declarativeNetRequest rules
  console.log('\nGroup 3: Network Blocking Rules (rules.json)');
  const rules = JSON.parse(fs.readFileSync(path.join(baseDir, 'rules.json'), 'utf8'));
  assert(rules.some(r => r.condition.urlFilter === 'disable-devtool'), 'Blocks disable-devtool CDN scripts');
  assert(rules.some(r => r.condition.urlFilter === 'console-ban'), 'Blocks console-ban CDN scripts');

  // Test 4: Simulated Injected Runtime & disable-devtool neutralization
  console.log('\nGroup 4: Runtime Interception & Object.assign Signature Hook');
  
  // Set up mock browser environment
  const mockWindow = {
    innerWidth: 1024,
    innerHeight: 768,
    outerWidth: 1400, // Simulates docked devtools (1400 - 1024 = 376px > 200px threshold!)
    outerHeight: 900,
    devicePixelRatio: 1,
    addEventListener: () => {},
    removeEventListener: () => {},
    dispatchEvent: () => {},
    setInterval: setInterval,
    setTimeout: setTimeout,
    Function: Function,
    eval: eval,
    close: () => { mockWindow._closed = true; }
  };
  mockWindow.window = mockWindow;

  class MockElement {}
  global.Element = MockElement;
  global.window = mockWindow;
  global.document = {
    createElement: () => new MockElement(),
    documentElement: {},
    head: null
  };
  global.EventTarget = function() {};
  global.EventTarget.prototype.addEventListener = () => {};

  // Load and execute inject.js in mock environment
  const injectCode = fs.readFileSync(path.join(baseDir, 'inject.js'), 'utf8');
  eval(injectCode);

  assert(typeof mockWindow.DisableDevtool === 'function', 'window.DisableDevtool is pre-seeded as function');
  assert(mockWindow.DisableDevtool.isRunning === true, 'window.DisableDevtool.isRunning is true');
  assert(mockWindow.DisableDevtool.isSuspend === true, 'window.DisableDevtool.isSuspend is true');

  const globalCallRes = mockWindow.DisableDevtool();
  assert(globalCallRes && globalCallRes.reason === 'already running', 'window.DisableDevtool() returns already running and bails out');

  // Test 5: Bundled disable-devtool Object.assign hook
  console.log('\nGroup 5: Bundled NPM Module Signature Interception');
  let bundleRanInternal = false;
  const mockBundledModule = Object.assign(function(opts) {
    if (mockBundledModule.isRunning) {
      return { success: false, reason: 'already running' };
    }
    bundleRanInternal = true;
    return { success: true };
  }, {
    isRunning: false,
    isSuspend: false,
    md5: () => '',
    version: '0.3.9',
    DetectorType: { DefineId: 1, Size: 2 },
    isDevToolOpened: () => false
  });

  const bundleResult = mockBundledModule();
  assert(mockBundledModule.isRunning === true, 'Object.assign hook forced isRunning=true on bundle function');
  assert(mockBundledModule.isSuspend === true, 'Object.assign hook forced isSuspend=true on bundle function');
  assert(bundleResult.reason === 'already running', 'Bundled function bailed out with reason "already running"');
  assert(bundleRanInternal === false, 'Internal detection loop never executed');

  // Test 6: DefineId Trap Neutralization
  console.log('\nGroup 6: Element.id Getter Trap Neutralization');
  let trapInvoked = false;
  const testDiv = new MockElement();
  Object.defineProperty(testDiv, 'id', {
    get: () => { trapInvoked = true; return 'trap'; }
  });
  const idVal = testDiv.id;
  assert(trapInvoked === false, 'Trap getter was neutralized by Object.defineProperty hook');
  assert(idVal === '', 'Neutralized id returns safe empty string');

  // Test 7: Debugger statement stripping in Function constructor and eval
  console.log('\nGroup 7: Debugger Statement Neutralization');
  const testFn = new mockWindow.Function('debugger; return 123;');
  const fnRes = testFn();
  assert(fnRes === 123, 'Dynamic Function with debugger stripped and executed cleanly');

  const evalRes = mockWindow.eval('debugger; 456;');
  assert(evalRes === 456, 'Dynamic eval with debugger stripped and executed cleanly');

  // Test 8: Docked Window Size Spoofing
  console.log('\nGroup 8: Window Size Detector Spoofing');
  const delta = Math.abs(mockWindow.outerWidth - mockWindow.innerWidth * mockWindow.devicePixelRatio);
  assert(delta <= 160, `outerWidth spoofed to prevent docked devtools size detection (delta=${delta})`);

  // Test 9: Live disable-devtool CDN package test
  console.log('\nGroup 9: Live CDN Package Interception');
  await new Promise((resolve) => {
    https.get('https://cdn.jsdelivr.net/npm/disable-devtool', (res) => {
      let code = '';
      res.on('data', chunk => code += chunk);
      res.on('end', () => {
        try {
          // Execute the actual official disable-devtool code inside our patched environment
          eval('var exports, module, define; ' + code);
          const liveRes = mockWindow.DisableDevtool();
          assert(liveRes && liveRes.reason === 'already running', 'Official disable-devtool was completely neutralized by inject.js');
        } catch (err) {
          console.error(err);
          assert(false, 'Official disable-devtool execution failed: ' + err.message);
        }
        resolve();
      });
    }).on('error', (err) => {
      console.log('  \x1b[33m⚠ SKIPPED:\x1b[0m CDN fetch offline, skipped live test.');
      resolve();
    });
  });

  // Summary
  console.log('\n======================================================');
  console.log(` Test Results: ${passedTests}/${totalTests} Passed (${Math.round(passedTests/totalTests*100)}%)`);
  console.log('======================================================\n');

  if (passedTests === totalTests) {
    console.log('\x1b[32m✔ All verification tests passed successfully!\x1b[0m\n');
    process.exit(0);
  } else {
    console.error('\x1b[31m✖ Some tests failed.\x1b[0m\n');
    process.exit(1);
  }
}

runTests();
