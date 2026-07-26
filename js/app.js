/**
 * StudioOS — Application Bootstrap (entry point)
 * ============================================================================
 * The composition root. Loaded LAST, it wires the independent layers together
 * and starts the application. Orchestration only — no business logic, no
 * persistence, and no UI construction of its own.
 *
 * BOOT SEQUENCE — the order matters:
 *   1. Find the root element.                     Nothing works without it.
 *   2. Apply the remembered theme.                BEFORE any paint, so the app
 *                                                 never flashes the wrong
 *                                                 palette (see js/theme.js).
 *   3. Hydrate stored data, or seed a first run.  Screens read from storage as
 *                                                 they mount, so data comes
 *                                                 before the shell.
 *   4. Reconcile the theme with stored settings.  The store is authoritative;
 *                                                 step 2 used a cache.
 *   5. Mount the shell.                           Frame only; no page yet.
 *   6. Register routes and start the router.      This is what renders the first
 *                                                 screen — so a deep-linked or
 *                                                 refreshed URL paints correctly
 *                                                 the first time.
 *   7. Attach global keyboard shortcuts.
 *   8. Surface any storage problem.               Never silently.
 *
 * @see docs/UX-Spec.md §5.0 (Application Shell), §6.1 (First launch flow)
 */
(function (StudioOS) {
  'use strict';

  let started = false;

  /**
   * Point every route at the UI layer, which shows the page and hands the params
   * to that page's module. One handler shape for all five routes — the modules
   * differ, the wiring does not.
   */
  function registerRoutes() {
    const { router, constants } = StudioOS;
    Object.keys(constants.ROUTES).forEach((key) => {
      const routeId = constants.ROUTES[key];
      router.register(routeId, (route) => StudioOS.ui.render(route.routeId, route.params));
    });
  }

  /**
   * Tell the user when persistence is degraded, rather than letting them find
   * out by losing work (PRD FR-46). Recovered data and unavailable storage are
   * different problems, so they read differently.
   */
  function reportStorageStatus(status) {
    const C = StudioOS.components;

    if (!status.available) {
      C.Toast.show({
        variant: 'warning',
        title: 'StudioOS cannot save in this browser',
        message:
          'Your work will be lost when you close the tab. This usually means private ' +
          'browsing or blocked site data. Export a backup to keep anything you do now.',
        duration: 0,
        action: {
          label: 'Open Settings',
          onClick: () => StudioOS.router.navigate('settings', { section: 'data' }),
        },
      });
      return;
    }

    if (status.status === 'recovered') {
      C.Toast.show({
        variant: 'warning',
        title: 'Some saved data could not be read',
        message:
          'StudioOS recovered what it could and kept the unreadable copy aside. Check your ' +
          'projects, and restore from a backup if something is missing.',
        duration: 0,
      });
      return;
    }

    if (status.migration && status.migration.applied && status.migration.applied.length) {
      C.Toast.show({
        variant: 'info',
        title: 'Your data was upgraded',
        message: `Updated to schema v${status.migration.toVersion} for this version of StudioOS.`,
      });
    }
  }

  /**
   * Initialize and start the application. Idempotent — safe to call once the
   * DOM is ready; repeat calls are ignored.
   * @returns {void}
   */
  function init() {
    if (started) return;
    started = true;

    const { utils } = StudioOS;
    const root = utils.qs('#app');

    if (!root) {
      // The shell root is required; without it there is nothing to mount into.
      // eslint-disable-next-line no-console
      console.error('[StudioOS] Missing #app root element; aborting boot.');
      return;
    }

    // --- Step 1: environment ready ------------------------------------------
    root.dataset.appState = 'ready';

    // --- Step 2: theme, before anything paints ------------------------------
    StudioOS.theme.applyStoredEarly();

    // --- Step 3: data layer -------------------------------------------------
    // Load the saved workspace, or seed a fresh one on first run. All failures
    // are reported in the returned status rather than thrown, so a storage
    // problem can never stop the app from starting.
    const storageStatus = StudioOS.storage.initialize();
    root.dataset.dataState = storageStatus.status;

    // --- Step 4: the store is the authority on the theme --------------------
    StudioOS.theme.syncFromSettings();

    // --- Step 5: build the application shell --------------------------------
    StudioOS.ui.mount(root);

    // --- Step 6: routing renders the first screen ---------------------------
    registerRoutes();
    StudioOS.router.start();

    // --- Step 7: global shortcuts ------------------------------------------
    StudioOS.keyboard.init();

    // --- Step 8: be honest about storage problems --------------------------
    reportStorageStatus(storageStatus);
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
