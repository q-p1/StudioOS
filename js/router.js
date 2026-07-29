/**
 * StudioOS — Router
 * ============================================================================
 * Maps the URL to the active screen, and is the ONLY thing that decides which
 * screen is showing.
 *
 * ARCHITECTURE NOTE — hash-based routing:
 *   The History API (pushState + clean paths) does not work under the file://
 *   protocol, and StudioOS must run by opening index.html directly. The router
 *   therefore uses HASH routing (e.g. `index.html#/projects`), which works
 *   identically from the filesystem and from a static host, and which gives
 *   real browser history — Back and Forward, plus refresh and deep links — for
 *   free, because every navigation is a genuine URL change.
 *
 * ONE DIRECTION OF FLOW:
 *   Nothing renders itself in response to a click. A click calls `navigate()`,
 *   which changes the hash; the resulting `hashchange` resolves the route and
 *   invokes the handler, which renders. Back/Forward enter through exactly the
 *   same door, so history can never disagree with the screen. This is why there
 *   is no event bus: the URL *is* the shared state.
 *
 * ROUTE SHAPE — `#/<routeId>[/<segment>[/<segment>]]`
 *   #/dashboard
 *   #/projects                     → the list
 *   #/projects/<projectId>         → one project's workspace
 *   #/projects/<projectId>/<tab>   → a specific workspace tab (deep link)
 *   #/workflow[/<tab>]             → pipeline | prompts
 *   #/resources
 *   #/settings[/<section>]
 *
 * Unknown routes fall back to the default (dashboard) with a replace, so a
 * stale or hand-typed link cannot leave the app on a blank screen or wedge an
 * unreachable entry into history.
 *
 * Public API (exports): StudioOS.router
 *   - register(routeId, handler)          → void
 *   - navigate(routeId, params?, opts?)   → void
 *   - replace(routeId, params?)           → void
 *   - getCurrentRoute()                   → { routeId, params } | null
 *   - buildHash(routeId, params?)         → string
 *   - start()                             → void   (call once at boot)
 *
 * @see docs/UX-Spec.md §2 (Sitemap & Navigation), §9 (keyboard "go to")
 */
(function (StudioOS) {
  'use strict';

  const { constants } = StudioOS;
  const { ROUTES } = constants;

  const DEFAULT_ROUTE = ROUTES.DASHBOARD;
  const VALID_ROUTES = Object.keys(ROUTES).map((key) => ROUTES[key]);

  /**
   * Which URL segments each route understands, in order. A route with no entry
   * takes no segments. Keeping this as data means `buildHash` and the parser
   * cannot drift apart.
   */
  const SEGMENTS = {
    projects: ['projectId', 'tab'],
    workflow: ['tab'],
    settings: ['section'],
  };

  /** @type {Map<string, Function>} routeId → handler */
  const routes = new Map();

  let current = null;
  let started = false;

  /* ----------------------------------------------------------------------- */
  /* Parsing & building                                                      */
  /* ----------------------------------------------------------------------- */

  function isValidRoute(routeId) {
    return VALID_ROUTES.indexOf(routeId) !== -1;
  }

  /**
   * Turn a route id and params into a hash string.
   * @returns {string} e.g. "#/projects/p_123/workflow"
   */
  function buildHash(routeId, params) {
    const id = isValidRoute(routeId) ? routeId : DEFAULT_ROUTE;
    const names = SEGMENTS[id] || [];
    const parts = [id];
    // Segments are positional, so stop at the first one that is absent —
    // emitting a gap would shift every later segment into the wrong slot.
    for (let i = 0; i < names.length; i += 1) {
      const value = params ? params[names[i]] : null;
      if (value == null || value === '') break;
      parts.push(encodeURIComponent(String(value)));
    }
    return `#/${parts.join('/')}`;
  }

  /**
   * Parse a raw location hash into a route descriptor.
   * @param {string} hash
   * @returns {{ routeId:string, params:Object }|null} null when unrecognized
   */
  function parseHash(hash) {
    const raw = String(hash || '').replace(/^#\/?/, '');
    if (raw === '') return null;

    const encodedParts = raw
      .split('/')
      .map((part) => part.trim())
      .filter((part) => part !== '');
    if (!encodedParts.length) return null;

    const parts = [];
    for (let i = 0; i < encodedParts.length; i += 1) {
      try {
        parts.push(decodeURIComponent(encodedParts[i]));
      } catch (error) {
        // A malformed bookmark is just an invalid route. `dispatch()` already
        // owns the safe Dashboard fallback, so decoding must never escape.
        return null;
      }
    }

    const routeId = parts[0].toLowerCase();
    if (!isValidRoute(routeId)) return null;

    const names = SEGMENTS[routeId] || [];
    const params = {};
    names.forEach((name, index) => {
      const value = parts[index + 1];
      if (value != null) params[name] = value;
    });
    return { routeId, params };
  }

  function sameRoute(a, b) {
    if (!a || !b) return false;
    if (a.routeId !== b.routeId) return false;
    const names = SEGMENTS[a.routeId] || [];
    return names.every((name) => (a.params[name] || null) === (b.params[name] || null));
  }

  /* ----------------------------------------------------------------------- */
  /* Dispatch                                                               */
  /* ----------------------------------------------------------------------- */

  /**
   * Register the renderer for a route. Called once per route at boot.
   * @param {string} routeId — one of StudioOS.constants.ROUTES
   * @param {Function} handler — invoked with ({ routeId, params })
   */
  function register(routeId, handler) {
    if (!isValidRoute(routeId)) {
      throw new Error(`Unknown route "${routeId}". Expected one of: ${VALID_ROUTES.join(', ')}.`);
    }
    if (typeof handler !== 'function') {
      throw new Error(`register("${routeId}") expects a handler function.`);
    }
    routes.set(routeId, handler);
  }

  /**
   * Resolve the current hash and hand it to its handler. An unrecognized hash
   * is rewritten to the default route, which re-enters here through the
   * resulting hashchange.
   */
  function dispatch() {
    if (current && StudioOS.storage && StudioOS.storage.flushEditors) {
      const editorResult = StudioOS.storage.flushEditors();
      if (!editorResult.ok) {
        const currentHash = buildHash(current.routeId, current.params);
        if ((window.location.hash || '') !== currentHash) {
          if (window.history && typeof window.history.replaceState === 'function') {
            try {
              const url =
                `${window.location.pathname}${window.location.search}${currentHash}`;
              window.history.replaceState(null, '', url);
            } catch (error) {
              window.location.hash = currentHash;
            }
          } else {
            window.location.hash = currentHash;
          }
        }
        return;
      }
    }

    const parsed = parseHash(window.location.hash);
    if (!parsed) {
      replace(DEFAULT_ROUTE);
      return;
    }

    current = parsed;
    const handler = routes.get(parsed.routeId);
    if (handler) handler({ routeId: parsed.routeId, params: parsed.params });
  }

  /* ----------------------------------------------------------------------- */
  /* Navigation                                                             */
  /* ----------------------------------------------------------------------- */

  /**
   * Point the URL at `hash`.
   *
   * Assigning `location.hash` fires `hashchange`, which dispatches — the same
   * door Back and Forward come through, so there is only ever one render path.
   * `replaceState` does NOT fire the event, so that branch dispatches itself.
   */
  function writeHash(hash, useReplace) {
    if ((window.location.hash || '') === hash) {
      // Same URL, so no hashchange would fire. Dispatch directly, which makes
      // "navigate to where I already am" behave as a refresh of that screen.
      dispatch();
      return;
    }

    if (useReplace && window.history && typeof window.history.replaceState === 'function') {
      try {
        // Safe under file:// because only the fragment changes (unlike
        // pushState with a path, which throws on a file:// origin).
        const url = `${window.location.pathname}${window.location.search}${hash}`;
        window.history.replaceState(null, '', url);
        dispatch();
        return;
      } catch (err) {
        // Fall through: a plain assignment always works, at the cost of one
        // extra history entry.
      }
    }

    window.location.hash = hash;
  }

  /**
   * Navigate to a route, adding a history entry.
   * @param {string} routeId
   * @param {Object} [params]
   * @param {Object} [options] { replace=false }
   */
  function navigate(routeId, params, options) {
    const opts = options || {};
    writeHash(buildHash(routeId, params), !!opts.replace);
  }

  /** Navigate without adding a history entry (redirects, tab switches). */
  function replace(routeId, params) {
    navigate(routeId, params, { replace: true });
  }

  /** @returns {{routeId:string, params:Object}|null} */
  function getCurrentRoute() {
    return current ? { routeId: current.routeId, params: Object.assign({}, current.params) } : null;
  }

  /**
   * Begin listening and dispatch the initial route. Called once from boot after
   * every route has registered, so a deep-linked or refreshed URL renders the
   * correct screen on the first paint rather than flashing the default.
   */
  function start() {
    if (started) return;
    started = true;

    window.addEventListener('hashchange', dispatch);
    dispatch();
  }

  StudioOS.router = {
    DEFAULT_ROUTE,
    register,
    navigate,
    replace,
    getCurrentRoute,
    buildHash,
    parseHash,
    sameRoute,
    start,
  };
})((window.StudioOS = window.StudioOS || {}));
