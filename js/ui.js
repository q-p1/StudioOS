/**
 * StudioOS — UI Layer
 * ============================================================================
 * The rendering and overlay layer. It owns *how* things are shown: it builds
 * the persistent application shell (sidebar + header + main) and, in later
 * phases, hosts cross-cutting surfaces (toasts, modals, dialogs) and delegates
 * screen rendering to feature modules.
 *
 * PHASE 2 SCOPE (this file):
 *   - `mount()` builds the complete, polished application SHELL.
 *   - A lightweight, PRESENTATIONAL view switcher lets the four placeholder
 *     pages be shown with a subtle transition. This is NOT routing: there is no
 *     URL/hash, no history, and no storage. Real routing (router.js + `render`)
 *     arrives in Phase 4 and will replace `setActiveView()`.
 *
 * Still interface-only (implemented in later phases): render, showToast,
 * showModal, showDialog, setTheme.
 *
 * Public API (exports): StudioOS.ui — see method docs below.
 *
 * @see docs/UX-Spec.md §5.0 (Application Shell), §4.1 (Sidebar), §4.2 (Header)
 */
(function (StudioOS) {
  'use strict';

  const { config, utils, icons } = StudioOS;

  /**
   * Placeholder page definitions for the shell. The navigation and the main
   * content area are both generated from this single list (one source of truth).
   *
   * Each page carries a clean heading (`title` + short `subtitle`) and a
   * realistic empty-state (`emptyTitle` + `emptyText`, and an optional disabled
   * `action`) so the shell reads like a real application rather than a mockup.
   *
   * These are the five modules of the frozen UX spec (§2): Dashboard, Projects,
   * Workflow, Resources, Settings. Resources was held back while it had nothing
   * behind it and is restored now that the module exists.
   */
  const PAGES = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: 'dashboard',
      title: 'Dashboard',
      subtitle: 'A calm overview of everything that needs your attention.',
      emptyTitle: 'Nothing needs your attention yet',
      emptyText:
        'Once you add projects, your upcoming shoots and to-dos will gather here.',
      action: null,
    },
    {
      id: 'projects',
      label: 'Projects',
      icon: 'projects',
      title: 'Projects',
      subtitle: 'Every client project, from first inquiry to final delivery.',
      emptyTitle: 'No projects yet',
      emptyText:
        'Create your first client project, or explore the sample project to see ' +
        'how StudioOS works.',
      action: 'New project',
    },
    {
      id: 'workflow',
      label: 'Workflow',
      icon: 'workflow',
      title: 'Workflow',
      subtitle: 'Your eight-stage pipeline and reusable prompts, always in context.',
      emptyTitle: 'No prompts yet',
      emptyText:
        'Save the emails, questionnaires, and posing cues you reuse — they’ll be ' +
        'one click away in every project.',
      action: 'New prompt',
    },
    {
      id: 'resources',
      label: 'Resources',
      icon: 'book',
      title: 'Resources',
      subtitle: 'The reference material you reach for, shared across your projects.',
      emptyTitle: 'No resources yet',
      emptyText:
        'Keep your checklists, contract terms, pricing notes and useful links here, ' +
        'ready to link to any project.',
      action: null,
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: 'settings',
      title: 'Settings',
      subtitle: 'Personalize your studio and manage your data.',
      emptyTitle: 'Make StudioOS yours',
      emptyText:
        'Add your studio details, switch between light and dark, and back up or ' +
        'restore your data — all offline, on your device.',
      action: null,
    },
  ];

  const DEFAULT_PAGE = 'dashboard';

  /** Shared microcopy for disabled placeholder actions. */
  const DISABLED_HINT = 'Available in an upcoming release';

  // Cached element references (populated on mount).
  let navItems = [];
  let pageEls = [];
  let breadcrumbCurrentEl = null;
  let currentPageId = null;
  /** page ids whose feature module has already been mounted. */
  const mountedModules = Object.create(null);

  /* ----------------------------------------------------------------------- */
  /* Markup builders (pure functions returning HTML strings)                 */
  /* ----------------------------------------------------------------------- */

  /** Empty-state block for a page (icon + headline + copy + optional action). */
  function emptyState(p) {
    const action = p.action
      ? '<div class="empty-state__action">' +
        '<button class="btn" type="button" disabled aria-disabled="true">' +
        `<span class="btn__icon">${icons.get('plus', { size: 16 })}</span>` +
        `<span>${p.action}</span>` +
        '</button>' +
        `<span class="empty-state__hint">${DISABLED_HINT}</span>` +
        '</div>'
      : '';

    return (
      '<div class="empty-state">' +
      `<span class="empty-state__icon">${icons.get(p.icon, { size: 24 })}</span>` +
      `<h2 class="empty-state__title">${p.emptyTitle}</h2>` +
      `<p class="empty-state__text">${p.emptyText}</p>` +
      action +
      '</div>'
    );
  }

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
      `<span class="brand__name">${config.appName}</span>` +
      '</div>' +
      '<nav class="nav" aria-label="Primary">' +
      `<ul class="nav__list" role="list">${navItemsMarkup}</ul>` +
      '</nav>' +
      `<div class="sidebar__footer">${config.appName} v${config.version}</div>` +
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
      // Search — disabled placeholder, styled to read as inert (not clickable).
      '<div class="search is-disabled" title="Search will be available soon">' +
      `<span class="search__icon">${icons.get('search', { size: 16 })}</span>` +
      '<input class="search__input" type="text" placeholder="Search" disabled ' +
      'aria-label="Search (coming soon)" />' +
      '</div>' +
      // Theme toggle — placeholder (no functionality in Phase 2).
      '<button class="icon-btn" type="button" aria-label="Toggle theme (coming soon)" ' +
      `title="Theme">${icons.get('moon', { size: 20 })}</button>` +
      // Help — placeholder (no functionality in Phase 2).
      '<button class="icon-btn" type="button" aria-label="Help (coming soon)" ' +
      `title="Help">${icons.get('help', { size: 20 })}</button>` +
      '</div>' +
      '</header>'
    );
  }

  /** The reusable page container: clean heading + body (UX-Spec §5). */
  function buildPage(p) {
    const hiddenAttr = p.id === DEFAULT_PAGE ? '' : ' hidden';
    return (
      `<section class="page" data-page="${p.id}" role="region" ` +
      `aria-labelledby="page-${p.id}-title"${hiddenAttr}>` +
      '<div class="page__header">' +
      `<h1 class="page__title" id="page-${p.id}-title">${p.title}</h1>` +
      `<p class="page__subtitle">${p.subtitle}</p>` +
      '</div>' +
      `<div class="page__body">${emptyState(p)}</div>` +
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
  /* Presentational view switching (NOT routing — replaced in Phase 4)       */
  /* ----------------------------------------------------------------------- */

  /**
   * Hand a page's content area to its feature module, if one is registered
   * under `StudioOS.modules[pageId]`. Pages without a module keep the shell's
   * placeholder content.
   *
   * This is the seam between the shell and feature modules: the shell owns the
   * frame and the page heading, the module owns the page body. It stays here
   * (rather than in the router) so the shell has exactly one place where feature
   * content is attached.
   *
   * @param {string} pageId
   */
  function activateModule(pageId) {
    const modules = StudioOS.modules || {};
    const module = modules[pageId];
    if (!module) return;

    if (!mountedModules[pageId]) {
      const pageEl = pageEls.filter((el) => el.dataset.page === pageId)[0];
      const body = pageEl && utils.qs('.page__body', pageEl);
      if (!body || typeof module.mount !== 'function') return;
      module.mount(body);
      mountedModules[pageId] = true;
      return;
    }
    if (typeof module.render === 'function') module.render();
  }

  /**
   * Show one placeholder page and reflect it in the nav + breadcrumb. Purely
   * presentational: no URL, no history, no persistence.
   * @param {string} pageId
   */
  function setActiveView(pageId) {
    if (pageId === currentPageId) return;
    const page = PAGES.find((p) => p.id === pageId);
    if (!page) return;

    navItems.forEach((btn) => {
      const isActive = btn.dataset.nav === pageId;
      btn.classList.toggle('is-active', isActive);
      if (isActive) {
        btn.setAttribute('aria-current', 'page');
      } else {
        btn.removeAttribute('aria-current');
      }
    });

    pageEls.forEach((el) => {
      el.hidden = el.dataset.page !== pageId;
    });

    if (breadcrumbCurrentEl) breadcrumbCurrentEl.textContent = page.label;

    currentPageId = pageId;
    activateModule(pageId);
  }

  function wireNav() {
    navItems.forEach((btn) => {
      btn.addEventListener('click', () => setActiveView(btn.dataset.nav));
    });
  }

  /* ----------------------------------------------------------------------- */
  /* Public API                                                              */
  /* ----------------------------------------------------------------------- */

  /**
   * Build the persistent application shell into the given root element and
   * activate the default view.
   * @param {HTMLElement} root — the #app container.
   * @returns {void}
   */
  function mount(root) {
    if (!root) return;

    root.innerHTML = buildShell();

    navItems = utils.qsa('[data-nav]', root);
    pageEls = utils.qsa('[data-page]', root);
    breadcrumbCurrentEl = utils.qs('[data-breadcrumb-current]', root);

    wireNav();
    setActiveView(DEFAULT_PAGE);
  }

  const NOT_IMPLEMENTED = (method, phase) =>
    new Error(`StudioOS.ui.${method}() is not implemented yet (Phase ${phase}).`);

  /**
   * Render the screen for a route into the main content region.
   * @todo Phase 4+: delegate to the registered module renderer; this replaces
   *       the presentational `setActiveView` used by the Phase 2 shell.
   */
  function render(_routeId, _params) {
    throw NOT_IMPLEMENTED('render', '4+');
  }

  /**
   * Queue a transient toast notification (UX-Spec §4.13).
   * @todo Phase 3: implement the toast host + queue + a11y live region.
   */
  function showToast(_options) {
    throw NOT_IMPLEMENTED('showToast', '3');
  }

  /**
   * Open a modal overlay (UX-Spec §4.14).
   * @todo Phase 5: implement modal host with focus trap + return-focus.
   */
  function showModal(_options) {
    throw NOT_IMPLEMENTED('showModal', '5');
  }

  /**
   * Open a confirmation dialog; resolves with the user's choice (UX-Spec §4.15).
   * @todo Phase 3: implement alertdialog gating destructive actions (FR-41).
   */
  function showDialog(_options) {
    return Promise.reject(NOT_IMPLEMENTED('showDialog', '3'));
  }

  /**
   * Apply a theme via data-theme on the document root (UX-Spec §3.11).
   * @todo Deferred: the Phase 2 header theme toggle is a placeholder with no
   *       functionality; theme wiring lands with Settings → Appearance (Phase 9).
   */
  function setTheme(_mode) {
    throw NOT_IMPLEMENTED('setTheme', '9');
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
