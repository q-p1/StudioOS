/**
 * StudioOS — UI Layer
 * ============================================================================
 * The rendering shell. It owns the persistent frame — sidebar, header, main —
 * and the seam where feature modules attach their screens. It does not decide
 * WHICH screen is showing: the router does that, and calls `render()`.
 *
 * THE SEAM (unchanged since Phase 2)
 *   The shell owns the frame and each page's heading; a feature module owns that
 *   page's body. `PAGES` below is the single source for the navigation, the page
 *   containers and the headings, so adding a screen means adding one entry.
 *
 * WHY PAGES ARE HIDDEN RATHER THAN DESTROYED
 *   All five page containers exist from mount and are toggled with `hidden`.
 *   A module therefore mounts once and keeps its DOM, so returning to a screen
 *   restores it instantly with its scroll position and filters intact — and the
 *   app never rebuilds a screen the user is coming back to. `render()` on each
 *   activation refreshes whatever reads live data.
 *
 * Public API (exports): StudioOS.ui
 *   - mount(root)                     — build the shell (once, at boot)
 *   - render(routeId, params)         — show a page and hand it to its module
 *   - currentPage()                   — the visible page id
 *   - setPageActions(pageId, nodes)   — fill a page header's action slot
 *   - clearPageActions(pageId)        — empty and collapse that slot
 *
 * Toasts, modals and dialogs are components (StudioOS.components.Toast/Modal),
 * used directly by the modules that need them; the UI layer does not proxy them.
 * Theme lives in StudioOS.theme, which has to run before this file (see there).
 *
 * @see docs/UX-Spec.md §5.0 (Application Shell), §4.1 (Sidebar), §4.2 (Header)
 */
(function (StudioOS) {
  'use strict';

  const { config, utils, icons, theme } = StudioOS;

  /**
   * The five modules of the frozen UX spec (§2). Each page carries a clean
   * heading (`title` + short `subtitle`); its body comes from the feature module
   * registered under `StudioOS.modules[id]`.
   */
  const PAGES = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: 'dashboard',
      title: 'Dashboard',
      subtitle: 'A calm overview of everything that needs your attention.',
    },
    {
      id: 'projects',
      label: 'Projects',
      icon: 'projects',
      title: 'Projects',
      subtitle: 'Every client project, from first inquiry to final delivery.',
    },
    {
      id: 'workflow',
      label: 'Workflow',
      icon: 'workflow',
      title: 'Workflow',
      subtitle: 'Your eight-stage pipeline and reusable prompts, always in context.',
    },
    {
      id: 'resources',
      label: 'Resources',
      icon: 'book',
      title: 'Resources',
      subtitle: 'The reference material you reach for, shared across your projects.',
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: 'settings',
      title: 'Settings',
      subtitle: 'Personalize your studio and manage your data.',
    },
  ];

  // Cached element references (populated on mount).
  let navItems = [];
  let pageEls = [];
  let breadcrumbCurrentEl = null;
  let themeButton = null;
  let currentPageId = null;
  /** page ids whose feature module has already been mounted. */
  const mountedModules = Object.create(null);
  /** page id → its `.page__actions` element, cached on mount. */
  let actionSlots = Object.create(null);

  /* ----------------------------------------------------------------------- */
  /* Markup builders (pure functions returning HTML strings)                 */
  /* ----------------------------------------------------------------------- */

  function buildSidebar() {
    const navItemsMarkup = PAGES.map(
      (p) =>
        '<li>' +
        `<button class="nav__item" type="button" data-nav="${p.id}" title="${p.label}">` +
        `<span class="nav__icon">${icons.get(p.icon, { size: 22 })}</span>` +
        `<span class="nav__label">${p.label}</span>` +
        '</button>' +
        '</li>'
    ).join('');

    return (
      '<div class="app-shell__sidebar sidebar">' +
      '<div class="brand">' +
      `<span class="brand__logo">${icons.get('aperture', { size: 24 })}</span>` +
      // The wordmark is an inert span inside the existing name element: it gives
      // the visible "StudioOS" its own display treatment without touching the
      // brand's text content, so the accessible name is unchanged.
      `<span class="brand__name"><span class="brand__wordmark">${config.appName}</span></span>` +
      '</div>' +
      '<nav class="nav" aria-label="Primary">' +
      `<ul class="nav__list" role="list">${navItemsMarkup}</ul>` +
      '</nav>' +
      '<div class="sidebar__footer">' +
      `<span class="sidebar__version">${config.appName} v${config.version}</span>` +
      // States what the app is, not what it promises: the workspace is on this
      // machine and needs no connection. No privacy, licence or cloud claim.
      '<span class="sidebar__note">Local workspace · offline</span>' +
      '</div>' +
      '</div>'
    );
  }

  function buildHeader() {
    return (
      '<header class="app-shell__header header">' +
      // Left: breadcrumb only — the page title lives in the content heading, so
      // it is not repeated here (kept as lightweight context that persists as
      // the content scrolls).
      '<nav class="breadcrumb" aria-label="Breadcrumb">' +
      `<span class="breadcrumb__root">${config.appName}</span>` +
      '<span class="breadcrumb__sep" aria-hidden="true">/</span>' +
      '<span class="breadcrumb__current" data-breadcrumb-current></span>' +
      '</nav>' +
      '<div class="header__right">' +
      // Search opens the command palette, which is the app's one search surface.
      '<button class="search search--trigger" type="button" data-open-palette ' +
      'aria-label="Search projects, pages and actions">' +
      `<span class="search__icon">${icons.get('search', { size: 16 })}</span>` +
      '<span class="search__placeholder">Search</span>' +
      '<kbd class="search__kbd" data-mod-key>Ctrl K</kbd>' +
      '</button>' +
      '<button class="icon-btn" type="button" data-theme-toggle>' +
      `${icons.get('moon', { size: 20 })}</button>` +
      '<button class="icon-btn" type="button" data-open-shortcuts ' +
      'aria-label="Keyboard shortcuts" title="Keyboard shortcuts (?)">' +
      `${icons.get('help', { size: 20 })}</button>` +
      '</div>' +
      '</header>'
    );
  }

  /**
   * The reusable page container: clean heading + body (UX-Spec §5).
   *
   * The header is now two slots side by side — the heading block on the left and
   * an empty `.page__actions` on the right. The action slot ships hidden and
   * stays with the page container for the life of the session, so a module can
   * fill it without the shell rebuilding anything (see `setPageActions`).
   */
  function buildPage(p) {
    return (
      `<section class="page" data-page="${p.id}" role="region" ` +
      `aria-labelledby="page-${p.id}-title" hidden>` +
      '<div class="page__header">' +
      '<div class="page__heading">' +
      `<h1 class="page__title" id="page-${p.id}-title">${p.title}</h1>` +
      `<p class="page__subtitle">${p.subtitle}</p>` +
      '</div>' +
      `<div class="page__actions" data-page-actions="${p.id}" hidden></div>` +
      '</div>' +
      '<div class="page__body"></div>' +
      '</section>'
    );
  }

  function buildMain() {
    return (
      '<main class="app-shell__main" id="main" tabindex="-1">' +
      `<div class="app-shell__content">${PAGES.map(buildPage).join('')}</div>` +
      '</main>'
    );
  }

  function buildShell() {
    return (
      '<a class="skip-link" href="#main">Skip to main content</a>' +
      '<div class="app-shell">' +
      buildSidebar() +
      buildHeader() +
      buildMain() +
      '</div>'
    );
  }

  /* ----------------------------------------------------------------------- */
  /* Screen activation                                                       */
  /* ----------------------------------------------------------------------- */

  /**
   * Hand a page's content area to its feature module. The module is mounted the
   * first time its page is shown (so boot only builds what is needed) and given
   * `render(params)` on every activation.
   *
   * @param {string} pageId
   * @param {Object} params — route params for this activation
   */
  function activateModule(pageId, params) {
    const modules = StudioOS.modules || {};
    const module = modules[pageId];
    if (!module) return;

    if (!mountedModules[pageId]) {
      const pageEl = pageEls.filter((el) => el.dataset.page === pageId)[0];
      const body = pageEl && utils.qs('.page__body', pageEl);
      if (!body || typeof module.mount !== 'function') return;
      module.mount(body);
      mountedModules[pageId] = true;
    }
    if (typeof module.render === 'function') module.render(params);
  }

  /**
   * Show one page and hand it its params. Called by the router — never directly
   * by a click, so the URL and the screen cannot disagree.
   *
   * @param {string} routeId
   * @param {Object} [params]
   */
  function render(routeId, params) {
    const page = PAGES.filter((p) => p.id === routeId)[0];
    if (!page) return;

    if (routeId !== currentPageId) {
      navItems.forEach((btn) => {
        const isActive = btn.dataset.nav === routeId;
        btn.classList.toggle('is-active', isActive);
        if (isActive) {
          btn.setAttribute('aria-current', 'page');
        } else {
          btn.removeAttribute('aria-current');
        }
      });

      pageEls.forEach((el) => {
        el.hidden = el.dataset.page !== routeId;
      });

      if (breadcrumbCurrentEl) breadcrumbCurrentEl.textContent = page.label;
      currentPageId = routeId;
    }

    activateModule(routeId, params || {});
  }

  function currentPage() {
    return currentPageId;
  }

  /* ----------------------------------------------------------------------- */
  /* Page actions — shell infrastructure only                                */
  /* ----------------------------------------------------------------------- */

  /**
   * The action slot for a page, or null if the id names no page. Every lookup
   * goes through here so an unknown id is a quiet no-op rather than a throw:
   * the shell must never be the reason a screen fails to render.
   *
   * @param {string} pageId
   * @returns {HTMLElement|null}
   */
  function actionSlot(pageId) {
    if (typeof pageId !== 'string' || !pageId) return null;
    if (!PAGES.some((p) => p.id === pageId)) return null;
    return actionSlots[pageId] || null;
  }

  /** Empty a slot and collapse it. The slot element itself always survives. */
  function emptySlot(slot) {
    while (slot.firstChild) slot.removeChild(slot.firstChild);
    slot.hidden = true;
  }

  /**
   * Put controls in a page's header action slot, replacing whatever was there.
   *
   * Nodes only — a string is ignored rather than parsed, so this can never
   * become an HTML injection seam. The slot stays hidden (and so consumes no
   * layout) until it actually holds something.
   *
   * @param {string} pageId — an existing `PAGES` id
   * @param {Node|Node[]|null} nodes
   * @returns {HTMLElement|null} the slot, or null for an unknown page id
   */
  function setPageActions(pageId, nodes) {
    const slot = actionSlot(pageId);
    if (!slot) return null;

    const list = (nodes == null ? [] : Array.isArray(nodes) ? nodes : [nodes]).filter(
      (node) => node instanceof window.Node
    );

    emptySlot(slot);
    list.forEach((node) => slot.appendChild(node));
    slot.hidden = list.length === 0;
    return slot;
  }

  /**
   * Remove a page's actions and collapse the slot again.
   * @param {string} pageId
   * @returns {HTMLElement|null} the slot, or null for an unknown page id
   */
  function clearPageActions(pageId) {
    const slot = actionSlot(pageId);
    if (!slot) return null;
    emptySlot(slot);
    return slot;
  }

  /* ----------------------------------------------------------------------- */
  /* Header controls                                                         */
  /* ----------------------------------------------------------------------- */

  /** Keep the theme button's icon and label describing the CURRENT choice. */
  function syncThemeButton() {
    if (!themeButton) return;
    const mode = theme.get();
    const icon = mode === 'system' ? 'monitor' : mode === 'dark' ? 'moon' : 'sun';
    themeButton.innerHTML = icons.get(icon, { size: 20 });
    const label = `Theme: ${theme.label(mode)}. Change theme.`;
    themeButton.setAttribute('aria-label', label);
    themeButton.setAttribute('title', label);
  }

  /** Show ⌘ instead of Ctrl on Apple keyboards. */
  function syncModKey(root) {
    const kbd = utils.qs('[data-mod-key]', root);
    if (!kbd) return;
    const platform = String(
      (window.navigator && (window.navigator.userAgentData || {}).platform) ||
        (window.navigator && window.navigator.platform) ||
        ''
    );
    kbd.textContent = /mac|iphone|ipad|ipod/i.test(platform) ? '⌘ K' : 'Ctrl K';
  }

  function wireShell(root) {
    navItems.forEach((btn) => {
      // A click only changes the URL; rendering happens when the router
      // resolves it. That is what makes Back and Forward work.
      btn.addEventListener('click', () => StudioOS.router.navigate(btn.dataset.nav));
    });

    const search = utils.qs('[data-open-palette]', root);
    if (search) {
      search.addEventListener('click', () => StudioOS.modules.commandPalette.open());
    }

    themeButton = utils.qs('[data-theme-toggle]', root);
    if (themeButton) {
      themeButton.addEventListener('click', () => theme.cycle());
    }

    const shortcuts = utils.qs('[data-open-shortcuts]', root);
    if (shortcuts) {
      shortcuts.addEventListener('click', () => StudioOS.keyboard.openHelp());
    }

    syncThemeButton();
    syncModKey(root);
    // One subscription keeps the button honest, including when the OS flips
    // while the app is open in 'system' mode.
    theme.subscribe(syncThemeButton);
  }

  /* ----------------------------------------------------------------------- */
  /* Mount                                                                   */
  /* ----------------------------------------------------------------------- */

  /**
   * Build the persistent application shell into the given root element. No page
   * is shown yet — the router does that immediately afterwards, so a deep link
   * renders its screen on the first paint.
   * @param {HTMLElement} root — the #app container.
   */
  function mount(root) {
    if (!root) return;

    root.innerHTML = buildShell();

    navItems = utils.qsa('[data-nav]', root);
    pageEls = utils.qsa('[data-page]', root);
    breadcrumbCurrentEl = utils.qs('[data-breadcrumb-current]', root);

    actionSlots = Object.create(null);
    utils.qsa('[data-page-actions]', root).forEach((slot) => {
      actionSlots[slot.dataset.pageActions] = slot;
    });

    wireShell(root);
  }

  StudioOS.ui = { PAGES, mount, render, currentPage, setPageActions, clearPageActions };
})((window.StudioOS = window.StudioOS || {}));
