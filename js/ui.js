/**
 * StudioOS — UI Layer (interface / architecture)
 * ============================================================================
 * The rendering and overlay layer: it owns mounting the app shell and hosting
 * cross-cutting UI surfaces (toasts, modals, dialogs). Feature modules render
 * their screens into the region this layer exposes. Phase 1 defines the
 * CONTRACT only; DOM construction and rendering land from Phase 2 onward.
 *
 * SCOPE BOUNDARY:
 *   - ui.js owns *how* things are shown (mount points, overlay hosts, toast
 *     queue) — not *what* each screen contains. Screen markup belongs to the
 *     feature modules in js/modules/ (see js/modules/README.md).
 *   - No screen, sidebar, header, card, or button is built in Phase 1.
 *
 * Public API (exports): StudioOS.ui
 *   - mount(rootEl)              → void   (build the app shell into #app)
 *   - render(routeId, params)    → void   (swap the main content for a route)
 *   - showToast(options)         → void   (transient notification, UX-Spec §4.13)
 *   - showModal(options)         → void   (form/content overlay, §4.14)
 *   - showDialog(options)        → Promise<boolean>  (confirm, §4.15)
 *   - setTheme(mode)             → void   (apply data-theme, §3.11)
 *
 * @see docs/UX-Spec.md §4 (Component Library), §5.0 (Application Shell)
 */
(function (StudioOS) {
  'use strict';

  const NOT_IMPLEMENTED = (method) =>
    new Error(`StudioOS.ui.${method}() is not implemented yet (Phase 2+).`);

  /**
   * Build the persistent application shell (sidebar + header + main region +
   * overlay hosts) into the given root element.
   * @param {HTMLElement} _rootEl — the #app container.
   * @returns {void}
   * @todo Phase 2: construct the shell frame and overlay hosts.
   */
  function mount(_rootEl) {
    throw NOT_IMPLEMENTED('mount');
  }

  /**
   * Render the screen for a route into the main content region.
   * @param {string} _routeId
   * @param {Object} [_params]
   * @returns {void}
   * @todo Phase 4+: delegate to the registered module renderer.
   */
  function render(_routeId, _params) {
    throw NOT_IMPLEMENTED('render');
  }

  /**
   * Queue a transient toast notification.
   * @param {Object} _options — { message, variant?, action?, duration? }
   * @returns {void}
   * @todo Phase 2: implement the toast host + queue (max 3, a11y live region).
   */
  function showToast(_options) {
    throw NOT_IMPLEMENTED('showToast');
  }

  /**
   * Open a modal overlay (focus-trapped, Esc-to-close).
   * @param {Object} _options — { title, content, actions }
   * @returns {void}
   * @todo Phase 2: implement modal host with focus trap + return-focus.
   */
  function showModal(_options) {
    throw NOT_IMPLEMENTED('showModal');
  }

  /**
   * Open a confirmation dialog and resolve with the user's choice. Used to gate
   * every destructive action (delete / reset / replace-on-import) — PRD FR-41.
   * @param {Object} _options — { title, body, confirmLabel, danger? }
   * @returns {Promise<boolean>} resolves true on confirm, false on cancel.
   * @todo Phase 2: implement alertdialog with safe-action default focus.
   */
  function showDialog(_options) {
    return Promise.reject(NOT_IMPLEMENTED('showDialog'));
  }

  /**
   * Apply a theme by setting/removing the data-theme attribute on <html>
   * ('system' removes the attribute so the OS preference wins). UX-Spec §3.11.
   * @param {string} _mode — one of StudioOS.constants.THEME
   * @returns {void}
   * @todo Phase 2: set document root data-theme and persist via storage/theme key.
   */
  function setTheme(_mode) {
    throw NOT_IMPLEMENTED('setTheme');
  }

  StudioOS.ui = {
    mount,
    render,
    showToast,
    showModal,
    showDialog,
    setTheme,
  };
})((window.StudioOS = window.StudioOS || {}));
