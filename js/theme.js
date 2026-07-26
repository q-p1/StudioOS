/**
 * StudioOS — Theme Service
 * ============================================================================
 * Owns the light / dark / system decision: applying it to the document,
 * remembering it, and following the OS when asked to.
 *
 * WHY ITS OWN FILE (and not part of ui.js):
 *   The theme must be on the document BEFORE the shell renders, otherwise the
 *   app paints in the wrong palette and visibly flips. That means it has to run
 *   earlier than the UI layer and cannot depend on it. It also has to work
 *   before the main store has hydrated, so the chosen mode is mirrored in its
 *   own small localStorage key (config.themeStorageKey) which `apply()` reads
 *   synchronously at boot. The store remains the source of truth; the mirror is
 *   a cache that is rewritten on every change.
 *
 * HOW THE THREE MODES WORK:
 *   'light' / 'dark' — written to <html data-theme> and the CSS variable layer
 *                      switches on that attribute.
 *   'system'         — the attribute is REMOVED, letting the stylesheet's
 *                      `prefers-color-scheme` media query decide. A matchMedia
 *                      listener re-announces changes so the header toggle and
 *                      Settings stay accurate when the OS flips.
 *
 * Public API (exports): StudioOS.theme
 *   - MODES                          → ['system','light','dark']
 *   - get()                          → the chosen mode
 *   - resolved()                     → 'light' | 'dark' (what is actually shown)
 *   - set(mode, { persist })         → apply + remember + notify
 *   - cycle()                        → step system → light → dark → system
 *   - applyStoredEarly()             → boot-time apply from the mirror key
 *   - syncFromSettings()             → adopt the mode held in the store
 *   - subscribe(listener)            → () => void   (unsubscribe)
 *
 * @see docs/UX-Spec.md §3.11 (Dark mode policy), §5.13 (Settings → Appearance)
 */
(function (StudioOS) {
  'use strict';

  const { config, constants } = StudioOS;
  const { THEME } = constants;

  const MODES = [THEME.SYSTEM, THEME.LIGHT, THEME.DARK];

  /** Human labels, shared by the Settings control and the header tooltip. */
  const LABELS = {
    system: 'Follow system',
    light: 'Light',
    dark: 'Dark',
  };

  let mode = config.defaultTheme;
  let systemQuery = null;
  const listeners = [];

  /* ----------------------------------------------------------------------- */
  /* Storage mirror (small, independent of the main envelope)                */
  /* ----------------------------------------------------------------------- */

  /**
   * The theme mirror is the ONE exception to "only storage.js touches
   * localStorage", and it is deliberate: the value has to be readable before
   * the storage service hydrates so the first paint is correct. It is a cache
   * of settings.theme, never authoritative, and it holds a single enum value.
   */
  function readMirror() {
    try {
      return window.localStorage.getItem(config.themeStorageKey);
    } catch (err) {
      return null;
    }
  }

  function writeMirror(value) {
    try {
      window.localStorage.setItem(config.themeStorageKey, value);
    } catch (err) {
      // A full or unavailable store must not break theming — the in-memory
      // mode still applies for this session.
    }
  }

  /* ----------------------------------------------------------------------- */
  /* Applying                                                                */
  /* ----------------------------------------------------------------------- */

  function normalize(value) {
    return MODES.indexOf(value) === -1 ? config.defaultTheme : value;
  }

  function prefersDark() {
    return !!(window.matchMedia && window.matchMedia('(prefers-color-scheme: dark)').matches);
  }

  /** @returns {'light'|'dark'} what the user actually sees right now. */
  function resolved() {
    if (mode === THEME.SYSTEM) return prefersDark() ? THEME.DARK : THEME.LIGHT;
    return mode;
  }

  function applyToDocument() {
    const root = document.documentElement;
    if (mode === THEME.SYSTEM) {
      root.removeAttribute('data-theme');
    } else {
      root.setAttribute('data-theme', mode);
    }
    // Keep the native UI (form controls, scrollbars) in step with the choice.
    const meta = document.querySelector('meta[name="color-scheme"]');
    if (meta) meta.setAttribute('content', mode === THEME.SYSTEM ? 'light dark' : mode);
  }

  function announce() {
    const snapshot = { mode, resolved: resolved() };
    listeners.slice().forEach((listener) => {
      try {
        listener(snapshot);
      } catch (err) {
        // One bad listener must not stop the others.
      }
    });
  }

  /**
   * Watch the OS preference so 'system' stays live. Registered once; the
   * listener is cheap and only does work while the mode is 'system'.
   */
  function watchSystem() {
    if (systemQuery || !window.matchMedia) return;
    systemQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const onChange = () => {
      if (mode !== THEME.SYSTEM) return;
      applyToDocument();
      announce();
    };
    if (typeof systemQuery.addEventListener === 'function') {
      systemQuery.addEventListener('change', onChange);
    } else if (typeof systemQuery.addListener === 'function') {
      systemQuery.addListener(onChange); // Safari < 14
    }
  }

  /* ----------------------------------------------------------------------- */
  /* Public API                                                              */
  /* ----------------------------------------------------------------------- */

  function get() {
    return mode;
  }

  function label(value) {
    return LABELS[value] || LABELS.system;
  }

  /**
   * Choose a theme. Applies instantly, mirrors it for the next boot, and (by
   * default) records it in the store so it travels with a backup.
   * @param {'system'|'light'|'dark'} next
   * @param {Object} [options] { persist=true }
   */
  function set(next, options) {
    const opts = options || {};
    mode = normalize(next);
    applyToDocument();
    writeMirror(mode);
    if (opts.persist !== false && StudioOS.storage && StudioOS.storage.updateSettings) {
      StudioOS.storage.updateSettings({ theme: mode });
    }
    announce();
    return mode;
  }

  /** Step through the three modes — the header toggle's behaviour. */
  function cycle() {
    const index = MODES.indexOf(mode);
    return set(MODES[(index + 1) % MODES.length]);
  }

  /**
   * Boot step 1: apply the mirrored choice before anything renders. Safe to
   * call before the storage service exists.
   */
  function applyStoredEarly() {
    mode = normalize(readMirror());
    applyToDocument();
    watchSystem();
    return mode;
  }

  /**
   * Boot step 2: once the store has hydrated, adopt its value (authoritative)
   * and refresh the mirror if the two had drifted — which happens after an
   * import or a reset, since those replace settings wholesale.
   */
  function syncFromSettings() {
    const settings = StudioOS.storage.getSettings();
    const stored = normalize(settings && settings.theme);
    if (stored === mode) {
      writeMirror(mode);
      return mode;
    }
    return set(stored, { persist: false });
  }

  /** @returns {Function} unsubscribe */
  function subscribe(listener) {
    if (typeof listener !== 'function') return function () {};
    listeners.push(listener);
    return function unsubscribe() {
      const index = listeners.indexOf(listener);
      if (index !== -1) listeners.splice(index, 1);
    };
  }

  StudioOS.theme = {
    MODES,
    label,
    get,
    resolved,
    set,
    cycle,
    applyStoredEarly,
    syncFromSettings,
    subscribe,
  };
})((window.StudioOS = window.StudioOS || {}));
