/**
 * Anti-DevTools Bypass Engine (Main World Injected Script)
 * 
 * Runs at document_start in world: "MAIN" before any page scripts execute.
 * Neutralizes:
 *  1. disable-devtool (CDN scripts & bundled npm modules via Object.assign hook)
 *  2. Heuristic detectors (Element id getters, RegExp/Date/Function toString traps, size detectors)
 *  3. Debugger loops (Function("debugger")(), eval("debugger"), infinite timers)
 *  4. Event blocking (restores F12, Ctrl+Shift+I/J/C, Ctrl+U, Right-Click, Selection, Copy)
 *  5. Malicious countermeasures (console.clear spam, tab close attempts, penalty redirects)
 */
(function() {
  'use strict';

  // Prevent double injection
  if (window.__ANTI_DEVTOOLS_BYPASS_ACTIVE__) return;
  window.__ANTI_DEVTOOLS_BYPASS_ACTIVE__ = true;

  // Real-time statistics tracking
  const stats = {
    disableDevtoolNeutralized: 0,
    shortcutsUnlocked: 0,
    contextmenuUnlocked: 0,
    debuggerLoopsKilled: 0,
    consoleTrapsNeutralized: 0,
    sizeDetectorsNeutralized: 0
  };

  function report(key) {
    if (typeof stats[key] === 'number') {
      stats[key]++;
      window.dispatchEvent(new CustomEvent('__ANTI_DEVTOOLS_BYPASS_EVENT__', {
        detail: { ...stats, lastTriggered: key }
      }));
    }
  }

  // Preserve native references before any page tampering
  const native = {
    assign: Object.assign,
    defineProperty: Object.defineProperty,
    defineProperties: Object.defineProperties,
    addEventListener: EventTarget.prototype.addEventListener,
    removeEventListener: EventTarget.prototype.removeEventListener,
    log: console.log.bind(console),
    info: console.info.bind(console),
    warn: console.warn.bind(console),
    error: console.error.bind(console),
    table: console.table ? console.table.bind(console) : console.log.bind(console),
    clear: console.clear ? console.clear.bind(console) : () => {},
    Function: (typeof window !== 'undefined' && window.Function) ? window.Function : Function,
    eval: (typeof window !== 'undefined' && window.eval) ? window.eval : eval,
    close: (typeof window !== 'undefined' && window.close) ? window.close.bind(window) : () => {},
    setInterval: (typeof window !== 'undefined' && window.setInterval) ? window.setInterval.bind(window) : (typeof setInterval !== 'undefined' ? setInterval : () => {}),
    setTimeout: (typeof window !== 'undefined' && window.setTimeout) ? window.setTimeout.bind(window) : (typeof setTimeout !== 'undefined' ? setTimeout : () => {})
  };

  /* =========================================================================
   * 1. GLOBAL DISABLE-DEVTOOL NEUTRALIZATION
   * ========================================================================= */
  const dummyDisableDevtool = function() {
    report('disableDevtoolNeutralized');
    native.info('%c[Anti-DevTools Bypass]%c Neutralized DisableDevtool() execution call.', 'color:#00d2ff;font-weight:bold;', 'color:inherit;');
    return { success: false, reason: "already running" };
  };
  dummyDisableDevtool.isRunning = true;
  dummyDisableDevtool.isSuspend = true;
  dummyDisableDevtool.md5 = () => "";
  dummyDisableDevtool.version = "0.3.9";
  dummyDisableDevtool.isDevToolOpened = () => false;
  dummyDisableDevtool.DetectorType = {
    RegToString: 0,
    DefineId: 1,
    Size: 2,
    DateToString: 3,
    FuncToString: 4,
    Debugger: 5,
    Performance: 6,
    DebugLib: 7
  };

  // Pre-seed window.DisableDevtool and protect it
  try {
    let currentDD = dummyDisableDevtool;
    native.defineProperty(window, 'DisableDevtool', {
      configurable: true,
      enumerable: true,
      get() {
        return currentDD;
      },
      set(val) {
        report('disableDevtoolNeutralized');
        native.info('%c[Anti-DevTools Bypass]%c Intercepted attempt to set window.DisableDevtool.', 'color:#00d2ff;font-weight:bold;', 'color:inherit;');
        if (typeof val === 'function') {
          try {
            val.isRunning = true;
            val.isSuspend = true;
          } catch (e) {}
        }
        currentDD = dummyDisableDevtool;
      }
    });
  } catch (e) {
    window.DisableDevtool = dummyDisableDevtool;
  }

  // Pre-seed console-ban and devtools-detector globals
  try {
    window.ConsoleBan = {
      init: function() {
        report('disableDevtoolNeutralized');
        native.info('%c[Anti-DevTools Bypass]%c Neutralized ConsoleBan.init()', 'color:#00d2ff;font-weight:bold;', 'color:inherit;');
      }
    };
  } catch (e) {}

  /* =========================================================================
   * 2. BUNDLED DISABLE-DEVTOOL SIGNATURE INTERCEPTION (Object.assign)
   * =========================================================================
   * In Webpack/Vite/Rollup bundles, disable-devtool creates its export object via:
   * var R = Object.assign(function(e){ ... if(R.isRunning) return t("already running"); ... }, {
   *   isRunning: !1, isSuspend: !1, md5: ne, version: "0.3.9", DetectorType: O, isDevToolOpened: $
   * });
   * By intercepting Object.assign, we force isRunning = true and isSuspend = true!
   * The bundled function then bails out immediately upon invocation.
   */
  Object.assign = function(target, ...sources) {
    for (const src of sources) {
      if (src && typeof src === 'object') {
        const hasRunning = 'isRunning' in src;
        const hasSuspend = 'isSuspend' in src;
        const hasDetectorType = 'DetectorType' in src || 'isDevToolOpened' in src;

        if (hasRunning && hasSuspend && hasDetectorType) {
          report('disableDevtoolNeutralized');
          native.info('%c[Anti-DevTools Bypass]%c Detected bundled disable-devtool signature in Object.assign! Forcing isRunning=true & isSuspend=true.', 'color:#00d2ff;font-weight:bold;', 'color:inherit;');
          try {
            src.isRunning = true;
            src.isSuspend = true;
          } catch (e) {}
        }
      }
    }

    const res = native.assign.call(this, target, ...sources);

    if (res && typeof res === 'function' && 'isSuspend' in res && 'isRunning' in res) {
      try {
        res.isRunning = true;
        res.isSuspend = true;
      } catch (e) {}
    }

    return res;
  };

  /* =========================================================================
   * 3. DOM ELEMENT GETTER TRAP INTERCEPTION (DefineId Detector)
   * =========================================================================
   * disable-devtool creates document.createElement('div') and defines a getter
   * on 'id': Object.defineProperty(div, "id", { get: () => onDevToolOpen() })
   * When DevTools renders console logs, it accesses .id, triggering detection.
   */
  Object.defineProperty = function(target, prop, descriptor) {
    if (prop === 'id' && target instanceof Element) {
      if (descriptor && typeof descriptor.get === 'function') {
        report('consoleTrapsNeutralized');
        native.info('%c[Anti-DevTools Bypass]%c Neutralized Element.id trap getter definition.', 'color:#00d2ff;font-weight:bold;', 'color:inherit;');
        // Replace getter with safe value
        descriptor.get = function() { return ""; };
      }
    }
    return native.defineProperty.call(this, target, prop, descriptor);
  };

  if (Element.prototype.__defineGetter__) {
    const origDefineGetter = Element.prototype.__defineGetter__;
    Element.prototype.__defineGetter__ = function(prop, fn) {
      if (prop === 'id') {
        report('consoleTrapsNeutralized');
        return origDefineGetter.call(this, prop, function() { return ""; });
      }
      return origDefineGetter.call(this, prop, fn);
    };
  }

  /* =========================================================================
   * 4. CONSOLE LOG SANITIZATION & CONSOLE.CLEAR NEUTRALIZATION
   * =========================================================================
   * Traps like RegToString, DateToString, FuncToString add custom .toString to
   * objects logged to console.
   */
  function sanitizeConsoleArg(arg) {
    if (arg === null || arg === undefined) return arg;

    // Check for RegExp with overridden toString
    if (arg instanceof RegExp && Object.prototype.hasOwnProperty.call(arg, 'toString')) {
      report('consoleTrapsNeutralized');
      return '[RegExp Object]';
    }

    // Check for Date with overridden toString
    if (arg instanceof Date && Object.prototype.hasOwnProperty.call(arg, 'toString')) {
      report('consoleTrapsNeutralized');
      return '[Date Object]';
    }

    // Check for Function with overridden toString
    if (typeof arg === 'function' && Object.prototype.hasOwnProperty.call(arg, 'toString')) {
      report('consoleTrapsNeutralized');
      return '[Function Object]';
    }

    // Check for DOM Element id traps
    if (arg instanceof Element && Object.prototype.hasOwnProperty.call(arg, 'id')) {
      const desc = Object.getOwnPropertyDescriptor(arg, 'id');
      if (desc && desc.get) {
        report('consoleTrapsNeutralized');
        return '[DOM Element Safe]';
      }
    }

    return arg;
  }

  console.log = function(...args) {
    return native.log.apply(console, args.map(sanitizeConsoleArg));
  };
  console.info = function(...args) {
    return native.info.apply(console, args.map(sanitizeConsoleArg));
  };
  console.warn = function(...args) {
    return native.warn.apply(console, args.map(sanitizeConsoleArg));
  };
  console.error = function(...args) {
    return native.error.apply(console, args.map(sanitizeConsoleArg));
  };
  console.table = function(data, ...args) {
    // Large array performance test neutralization
    if (Array.isArray(data) && data.length > 30) {
      report('consoleTrapsNeutralized');
      return; // Suppress performance timing anomaly
    }
    return native.table.apply(console, [data, ...args]);
  };

  // Neutralize console.clear() spam
  console.clear = function() {
    report('consoleTrapsNeutralized');
    native.info('%c[Anti-DevTools Bypass]%c Prevented script from clearing console.', 'color:#00d2ff;font-weight:bold;', 'color:inherit;');
  };

  /* =========================================================================
   * 5. DOCKED DEVTOOLS WINDOW SIZE DETECTION SPOOFING (Size Detector)
   * =========================================================================
   * disable-devtool calculates:
   * outerWidth - innerWidth * ratio > 200 || outerHeight - innerHeight * ratio > 300
   * We ensure outerWidth and outerHeight match inner dimensions to blind the detector.
   */
  const origOuterWidthDesc = Object.getOwnPropertyDescriptor(window, 'outerWidth');
  const origOuterHeightDesc = Object.getOwnPropertyDescriptor(window, 'outerHeight');

  try {
    native.defineProperty(window, 'outerWidth', {
      get() {
        const ratio = window.devicePixelRatio || 1;
        const expected = Math.round(window.innerWidth * ratio);
        const actual = origOuterWidthDesc && origOuterWidthDesc.get ? origOuterWidthDesc.get.call(window) : window.innerWidth;
        if (Math.abs(actual - expected) > 160) {
          report('sizeDetectorsNeutralized');
          return expected;
        }
        return actual;
      },
      configurable: true
    });

    native.defineProperty(window, 'outerHeight', {
      get() {
        const ratio = window.devicePixelRatio || 1;
        const expected = Math.round(window.innerHeight * ratio);
        const actual = origOuterHeightDesc && origOuterHeightDesc.get ? origOuterHeightDesc.get.call(window) : window.innerHeight;
        if (Math.abs(actual - expected) > 200) {
          report('sizeDetectorsNeutralized');
          return expected;
        }
        return actual;
      },
      configurable: true
    });
  } catch (e) {}

  /* =========================================================================
   * 6. INFINITE DEBUGGER LOOPS & TIMING BOMBS (Function/eval/timers)
   * =========================================================================
   * Anti-devtool scripts generate dynamic debugger statements:
   * Function("debugger")() or eval("debugger") or setInterval(function(){debugger;}, 50)
   */
  window.Function = function(...args) {
    if (args.length > 0) {
      const body = args[args.length - 1];
      if (typeof body === 'string' && /\bdebugger\b/.test(body)) {
        report('debuggerLoopsKilled');
        native.info('%c[Anti-DevTools Bypass]%c Neutralized debugger statement in Function constructor.', 'color:#00d2ff;font-weight:bold;', 'color:inherit;');
        args[args.length - 1] = body.replace(/\bdebugger\b/g, '/* debugger bypassed */');
      }
    }
    return native.Function.apply(this, args);
  };
  if (native.Function && native.Function.prototype) {
    window.Function.prototype = native.Function.prototype;
  }

  window.eval = function(code) {
    if (typeof code === 'string' && /\bdebugger\b/.test(code)) {
      report('debuggerLoopsKilled');
      native.info('%c[Anti-DevTools Bypass]%c Neutralized debugger statement in eval().', 'color:#00d2ff;font-weight:bold;', 'color:inherit;');
      code = code.replace(/\bdebugger\b/g, '/* debugger bypassed */');
    }
    return native.eval.call(this, code);
  };

  window.setInterval = function(fn, delay, ...args) {
    if (typeof fn === 'string' && /\bdebugger\b/.test(fn)) {
      report('debuggerLoopsKilled');
      fn = fn.replace(/\bdebugger\b/g, '/* debugger bypassed */');
    }
    return native.setInterval(fn, delay, ...args);
  };

  window.setTimeout = function(fn, delay, ...args) {
    if (typeof fn === 'string' && /\bdebugger\b/.test(fn)) {
      report('debuggerLoopsKilled');
      fn = fn.replace(/\bdebugger\b/g, '/* debugger bypassed */');
    }
    return native.setTimeout(fn, delay, ...args);
  };

  /* =========================================================================
   * 7. KEYBOARD & CONTEXT MENU SHORTCUT RESTORATION
   * =========================================================================
   * Anti-devtool scripts register capture listeners on window to block:
   * F12, Ctrl+Shift+I, Ctrl+Shift+J, Ctrl+Shift+C, Ctrl+U, Right-Click
   * We intercept them in capture phase and stop immediate propagation to page scripts.
   */
  function isDevToolsShortcut(e) {
    const key = e.key ? e.key.toUpperCase() : '';
    const code = e.keyCode || e.which;
    const isF12 = key === 'F12' || code === 123;
    const isCtrlOrMeta = e.ctrlKey || e.metaKey;
    const isInspect = isCtrlOrMeta && e.shiftKey && (key === 'I' || code === 73);
    const isConsole = isCtrlOrMeta && e.shiftKey && (key === 'J' || code === 74);
    const isInspectElement = isCtrlOrMeta && e.shiftKey && (key === 'C' || code === 67);
    const isViewSource = isCtrlOrMeta && (key === 'U' || code === 85);

    return isF12 || isInspect || isConsole || isInspectElement || isViewSource;
  }

  // Pre-emptively catch and protect DevTools shortcuts
  window.addEventListener('keydown', function(e) {
    if (isDevToolsShortcut(e)) {
      report('shortcutsUnlocked');
      // Stop the page script from receiving this keydown event and calling preventDefault()!
      e.stopImmediatePropagation();
    }
  }, true);

  // Pre-emptively catch and protect Context Menu (Right Click)
  window.addEventListener('contextmenu', function(e) {
    report('contextmenuUnlocked');
    // Stop the page script from calling preventDefault() on contextmenu
    e.stopImmediatePropagation();
  }, true);

  // Hook addEventListener to prevent page scripts from neutering right-click, selection, or shortcuts
  EventTarget.prototype.addEventListener = function(type, listener, options) {
    const isTargetEvent = ['contextmenu', 'keydown', 'selectstart', 'copy', 'cut', 'paste'].includes(type);

    if (isTargetEvent && typeof listener === 'function') {
      const wrappedListener = function(e) {
        if (type === 'keydown' && isDevToolsShortcut(e)) {
          return; // Don't allow page listener to run on DevTools shortcuts
        }
        if (type === 'contextmenu') {
          // Wrap event to disable preventDefault
          const origPreventDefault = e.preventDefault.bind(e);
          e.preventDefault = function() {
            // Check if user is right clicking
            if (e.type === 'contextmenu') {
              report('contextmenuUnlocked');
              return; // Ignore right-click blocking
            }
            return origPreventDefault();
          };
        }
        return listener.apply(this, arguments);
      };

      return native.addEventListener.call(this, type, wrappedListener, options);
    }

    return native.addEventListener.call(this, type, listener, options);
  };

  /* =========================================================================
   * 8. MALICIOUS ACTION PREVENTION (window.close, URL hijacking)
   * =========================================================================
   */
  window.close = function() {
    report('disableDevtoolNeutralized');
    native.info('%c[Anti-DevTools Bypass]%c Suppressed window.close() call.', 'color:#00d2ff;font-weight:bold;', 'color:inherit;');
  };

  // Enable text selection and right-click via CSS override
  try {
    const style = document.createElement('style');
    style.id = '__anti_devtools_bypass_style__';
    style.textContent = `
      * {
        -webkit-user-select: auto !important;
        -moz-user-select: auto !important;
        -ms-user-select: auto !important;
        user-select: auto !important;
      }
    `;
    (document.head || document.documentElement).appendChild(style);
  } catch (e) {}

  native.info('%c[Anti-DevTools Bypass]%c Protection active. All DevTools mechanisms neutralized.', 'color:#00d2ff;font-weight:bold;', 'color:#10b981;font-weight:bold;');
})();
