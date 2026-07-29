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
 *   9. Offer the first-run introduction.          Over an already-painted
 *                                                 screen; a no-op once it has
 *                                                 been dismissed.
 *
 * @see docs/UX-Spec.md §5.0 (Application Shell), §6.1 (First launch flow)
 */
(function (StudioOS) {
  'use strict';

  let started = false;
  let conflictNotice = null;
  let recoveryNotice = null;
  let persistenceNotice = null;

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

    if (status.status === 'recovery-blocked') {
      recoveryNotice = C.Toast.show({
        variant: 'error',
        title: 'Original workspace data is protected',
        message:
          'StudioOS could not create and verify a recovery copy, so the original stored ' +
          'value was left untouched. This tab is using temporary seed data, and saving is ' +
          'disabled to protect the original. Open recovery options only if you choose to reset it.',
        duration: 0,
        action: {
          label: 'Open recovery options',
          onClick: () => StudioOS.router.navigate('settings', { section: 'data' }),
        },
      });
      return;
    }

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

    if (status.persistenceFailure) {
      reportPersistenceFailure(status);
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
   * A storage conflict is latched until reload, so its warning must be equally
   * durable. The storage layer has already blocked the write before this runs.
   */
  function reportStorageConflict() {
    if (conflictNotice) return;

    conflictNotice = StudioOS.components.Toast.show({
      variant: 'error',
      title: 'Newer data exists in another tab',
      message:
        'This tab was blocked from saving so it cannot overwrite that data. If you entered ' +
        'anything here, copy it or export a backup before reloading this tab to continue.',
      duration: 0,
      action: {
        label: 'Reload newer data',
        onClick: () => window.location.reload(),
      },
    });
  }

  function reportPersistenceFailure(status) {
    if (
      persistenceNotice ||
      status.recoveryBlocked ||
      !status.available
    ) {
      return;
    }

    persistenceNotice = StudioOS.components.Toast.show({
      variant: 'error',
      title: 'Not saved',
      message:
        'StudioOS could not write the latest operation to browser storage. The durable ' +
        'workspace was not updated, and unsaved changes in this tab may disappear after ' +
        'refresh or closing the browser. Free browser storage, then press Ctrl/Cmd-S to ' +
        'retry unsaved edits or repeat the failed import or reset.',
      duration: 0,
      action: {
        label: 'Open Settings',
        onClick: () => StudioOS.router.navigate('settings', { section: 'data' }),
      },
    });
  }

  function suppressHandledStorageError(event) {
    const error = event.error || event.reason;
    if (
      !StudioOS.storage.isConflictError(error) &&
      !StudioOS.storage.isPersistenceError(error)
    ) {
      return;
    }
    event.preventDefault();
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
    StudioOS.storage.subscribe((_data, reason) => {
      if (reason === 'conflict') reportStorageConflict();
      if (reason === 'save-failed') {
        reportPersistenceFailure(StudioOS.storage.getStatus());
      }
      if (reason === 'save-recovered' && persistenceNotice) {
        persistenceNotice.dismiss();
        persistenceNotice = null;
      }
      if (reason === 'recovery-reset' && recoveryNotice) {
        recoveryNotice.dismiss();
        recoveryNotice = null;
      }
    });
    if (storageStatus.conflict) reportStorageConflict();

    // Feature handlers stop immediately with a known storage error when a stale
    // or failed mutation must not continue into success UI. The persistent
    // warnings above are the visible errors, so suppress only those exceptions.
    window.addEventListener('error', suppressHandledStorageError);
    window.addEventListener('unhandledrejection', suppressHandledStorageError);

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

    // --- Step 9: introduce the app to a first-time user --------------------
    // Last, so the panel opens over a screen that has already rendered, and so
    // nothing about the boot above depends on it. It is a no-op for anyone who
    // has dismissed it before.
    StudioOS.modules.onboarding.maybeShow();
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
