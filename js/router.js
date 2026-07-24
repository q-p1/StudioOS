/**
 * StudioOS — Router (interface / architecture)
 * ============================================================================
 * Client-side router that maps the URL to the active module screen. Phase 1
 * defines the CONTRACT only; the matching/dispatch logic lands in Phase 4.
 *
 * ARCHITECTURE NOTE — hash-based routing:
 *   The History API (pushState + clean paths) does not work under the file://
 *   protocol, and StudioOS must run by opening index.html directly. The router
 *   therefore uses HASH routing (e.g. `index.html#/projects`), which works
 *   identically from the filesystem and from a static host. Route ids come from
 *   StudioOS.constants.ROUTES (UX-Spec §2).
 *
 * Public API (exports): StudioOS.router
 *   - register(routeId, handler)  → void
 *   - navigate(routeId, params?)  → void
 *   - getCurrentRoute()           → { routeId, params } | null
 *   - start()                     → void   (begin listening; call once at boot)
 *
 * @see docs/UX-Spec.md §2 (Sitemap & Navigation), §9 (keyboard "go to")
 */
(function (StudioOS) {
  'use strict';

  const NOT_IMPLEMENTED = (method) =>
    new Error(`StudioOS.router.${method}() is not implemented yet (Phase 4).`);

  /** @type {Map<string, Function>} routeId → handler (populated by modules). */
  const routes = new Map();

  /**
   * Register a handler to render a route. Feature modules call this during
   * initialization (Phase 5+).
   * @param {string} _routeId — one of StudioOS.constants.ROUTES
   * @param {Function} _handler — invoked with ({ params }) when the route activates
   * @returns {void}
   */
  function register(_routeId, _handler) {
    // TODO(phase-4): validate the routeId against ROUTES and store the handler.
    throw NOT_IMPLEMENTED('register');
  }

  /**
   * Programmatically navigate to a route (updates the location hash, which
   * triggers the same path as a manual hash change).
   * @param {string} _routeId
   * @param {Object} [_params]
   * @returns {void}
   */
  function navigate(_routeId, _params) {
    // TODO(phase-4): serialize routeId (+ params) into location.hash.
    throw NOT_IMPLEMENTED('navigate');
  }

  /**
   * Parse the current location hash into a route descriptor.
   * @returns {{ routeId: string, params: Object } | null}
   */
  function getCurrentRoute() {
    // TODO(phase-4): parse location.hash → { routeId, params }.
    throw NOT_IMPLEMENTED('getCurrentRoute');
  }

  /**
   * Begin listening for hashchange events and dispatch the initial route.
   * Called once from app bootstrap after modules have registered their routes.
   * Defaults to ROUTES.DASHBOARD when no/unknown hash is present.
   * @returns {void}
   */
  function start() {
    // TODO(phase-4): add the hashchange listener, resolve the current route,
    // fall back to DASHBOARD, and emit EVENTS.ROUTE_CHANGED on each change.
    throw NOT_IMPLEMENTED('start');
  }

  StudioOS.router = {
    register,
    navigate,
    getCurrentRoute,
    start,
  };
})((window.StudioOS = window.StudioOS || {}));
