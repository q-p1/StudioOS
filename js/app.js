/**
 * StudioOS — Application Bootstrap (entry point)
 * ============================================================================
 * The composition root. Loaded LAST, it wires the independent layers together
 * and starts the application. It contains orchestration only — no business
 * logic, no persistence, and no UI construction of its own (those live in their
 * respective layers).
 *
 * Boot sequence (fully wired across later phases):
 *   1. Verify the runtime environment / namespace is ready.        [Phase 1 ✓]
 *   2. Apply the persisted/preferred theme early (no flash).        [Phase 2]
 *   3. Detect storage; hydrate saved data OR seed on first run.     [Phase 3]
 *   4. Mount the app shell (sidebar/header/main + overlay hosts).   [Phase 2]
 *   5. Register module routes and start the router.                 [Phase 4+]
 *   6. Announce readiness (EVENTS.APP_READY) and show onboarding
 *      on first run.                                                [Phase 2/3]
 *
 * In Phase 1 only step 1 runs; steps 2–6 are documented TODO calls so the boot
 * contract is visible and reviewable without invoking unimplemented layers.
 *
 * Public API (exports): StudioOS.app
 *   - init() → void   (idempotent application start)
 *
 * @see docs/UX-Spec.md §5.0 (Application Shell), §6.1 (First launch flow)
 */
(function (StudioOS) {
  'use strict';

  let started = false;

  /**
   * Initialize and start the application. Idempotent — safe to call once the
   * DOM is ready; repeat calls are ignored.
   * @returns {void}
   */
  function init() {
    if (started) return;
    started = true;

    const { config, utils } = StudioOS;
    const root = utils.qs('#app');

    if (!root) {
      // The shell root is required; without it there is nothing to mount into.
      // eslint-disable-next-line no-console
      console.error('[StudioOS] Missing #app root element; aborting boot.');
      return;
    }

    // --- Step 1: environment ready (Phase 1) --------------------------------
    // Mark the shell as booted so tooling/tests can assert the scaffold loaded.
    root.dataset.appState = 'ready';

    if (config.debug) {
      // eslint-disable-next-line no-console
      console.info(
        `[StudioOS] ${config.appName} v${config.version} — Phase 1 scaffold booted (offline, no backend).`
      );
    }

    // --- Step 4: build the application shell (Phase 2) ----------------------
    // The UI layer constructs the persistent sidebar/header/main frame into the
    // root. No data, routing, or feature logic is involved yet.
    StudioOS.ui.mount(root);

    // --- Remaining steps: wired in later phases -----------------------------
    // The calls below stay documented (not invoked) because their layers are
    // still interface-only and would throw "not implemented". They record the
    // composition order for the engineer picking up Phase 3+.
    //
    // TODO(phase-9): StudioOS.ui.setTheme(<persisted-or-preferred-theme>);
    // TODO(phase-3): const data = StudioOS.storage.isAvailable()
    //                  ? (StudioOS.storage.read() || seedFirstRun())
    //                  : seedFirstRun();   // deepClone(StudioOS.seedData)
    // TODO(phase-4): registerModuleRoutes(); StudioOS.router.start();
    // TODO(phase-3): emit EVENTS.APP_READY; show onboarding on first run.
  }

  StudioOS.app = { init };

  // Auto-boot once the DOM is parsed. Scripts load at the end of <body>, so the
  // #app element already exists; the readyState guard keeps this robust anyway.
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', init, { once: true });
  } else {
    init();
  }
})((window.StudioOS = window.StudioOS || {}));
