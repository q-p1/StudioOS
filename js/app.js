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

    // --- Step 1: environment ready ------------------------------------------
    // Mark the shell as booted so tooling/tests can assert the scaffold loaded.
    root.dataset.appState = 'ready';

    // --- Step 2: data layer -------------------------------------------------
    // Load the saved workspace, or seed a fresh one on first run. All failures
    // are reported in the returned status rather than thrown, so a storage
    // problem can never stop the app from starting.
    const storageStatus = StudioOS.storage.initialize();
    root.dataset.dataState = storageStatus.status;

    if (config.debug) {
      // eslint-disable-next-line no-console
      console.info(
        `[StudioOS] ${config.appName} v${config.version} booted (offline, no backend). ` +
          `Data: ${storageStatus.status}, schema v${storageStatus.schemaVersion}, ` +
          `storage ${storageStatus.available ? 'available' : 'UNAVAILABLE'}.`
      );
      storageStatus.messages.forEach((message) => {
        // eslint-disable-next-line no-console
        console.warn('[StudioOS]', message);
      });
    }

    // --- Step 3: build the application shell --------------------------------
    // The UI layer constructs the persistent sidebar/header/main frame. It does
    // not read application data yet — feature screens arrive in later phases.
    StudioOS.ui.mount(root);

    // --- Remaining steps: wired in later phases -----------------------------
    // Documented (not invoked) because these layers are still interface-only.
    //
    // TODO(theme): StudioOS.ui.setTheme(StudioOS.storage.getSettings().theme);
    // TODO(routing): registerModuleRoutes(); StudioOS.router.start();
    // TODO(onboarding): if (!StudioOS.storage.getSettings().onboardingDismissed)
    //                     show the first-run introduction.
    // TODO(storage warnings): surface storageStatus.messages in the UI when
    //                     storage is unavailable or data was recovered (FR-46).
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
