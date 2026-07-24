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
   * NOTE: per the Phase 2 brief the shell ships four modules — Dashboard,
   * Projects, Workflow, Settings. `Resources` (present in the UX spec §2 and in
   * StudioOS.constants.ROUTES) is intentionally omitted here; see the Phase 2
   * summary "to review" note.
   */
  const PAGES = [
    {
      id: 'dashboard',
      label: 'Dashboard',
      icon: 'dashboard',
      title: 'Dashboard',
      subtitle: 'See where every project stands and what needs your attention today.',
      purpose:
        'The Dashboard gives you an at-a-glance overview of your studio — active ' +
        'projects, upcoming key dates, and anything that needs action.',
      placeholder: 'Your dashboard overview will appear here.',
      action: 'New project',
    },
    {
      id: 'projects',
      label: 'Projects',
      icon: 'projects',
      title: 'Projects',
      subtitle: 'Create, find, and manage client projects from inquiry to follow-up.',
      purpose:
        'Projects is the home for every client engagement — the details, current ' +
        'stage, and history of each job in one place.',
      placeholder: 'Your project list will appear here.',
      action: 'New project',
    },
    {
      id: 'workflow',
      label: 'Workflow',
      icon: 'workflow',
      title: 'Workflow',
      subtitle: 'Move projects through your eight-stage pipeline with prompts on hand.',
      purpose:
        'Workflow defines your guided pipeline and holds your reusable prompt ' +
        'templates, surfaced in context as you work each stage.',
      placeholder: 'Your pipeline and prompt library will appear here.',
      action: 'New prompt',
    },
    {
      id: 'settings',
      label: 'Settings',
      icon: 'settings',
      title: 'Settings',
      subtitle: 'Personalize your studio, choose your theme, and manage your data.',
      purpose:
        'Settings is where you set up your studio profile, switch appearance, and ' +
        'back up, restore, or reset your data.',
      placeholder: 'Your settings will appear here.',
      action: null,
    },
  ];

  const DEFAULT_PAGE = 'dashboard';

  // Cached element references (populated on mount).
  let navItems = [];
  let pageEls = [];
  let headerTitleEl = null;
  let breadcrumbCurrentEl = null;
  let currentPageId = null;

  /* ----------------------------------------------------------------------- */
  /* Markup builders (pure functions returning HTML strings)                 */
  /* ----------------------------------------------------------------------- */

  /** Disabled placeholder primary action (no behavior — see Phase 2 scope). */
  function actionButton(label) {
    return (
      '<button class="btn btn--primary" type="button" disabled aria-disabled="true" ' +
      'title="Available in a later phase">' +
      `<span class="btn__icon">${icons.get('plus', { size: 16 })}</span>` +
      `<span>${label}</span>` +
      '</button>'
    );
  }

  function buildSidebar() {
    const navItemsMarkup = PAGES.map(
      (p) =>
        '<li>' +
        `<button class="nav__item" type="button" data-nav="${p.id}" title="${p.label}">` +
        `<span class="nav__icon">${icons.get(p.icon, { size: 20 })}</span>` +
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
      '<div class="header__left">' +
      '<nav class="breadcrumb" aria-label="Breadcrumb">' +
      `<span class="breadcrumb__root">${config.appName}</span>` +
      '<span class="breadcrumb__sep" aria-hidden="true">/</span>' +
      '<span class="breadcrumb__current" data-breadcrumb-current></span>' +
      '</nav>' +
      '<span class="header__title" data-header-title></span>' +
      '</div>' +
      '<div class="header__right">' +
      // Search — placeholder, disabled (UX-Spec §4.6 / Phase 2 brief).
      '<div class="search" title="Search — available in a later phase">' +
      `<span class="search__icon">${icons.get('search', { size: 16 })}</span>` +
      '<input class="search__input" type="text" placeholder="Search…" disabled ' +
      'aria-label="Search (coming soon)" />' +
      '<kbd class="search__hint">⌘K</kbd>' +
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

  /** The reusable page container (UX-Spec §5: title, subtitle, actions, body). */
  function buildPage(p) {
    const hiddenAttr = p.id === DEFAULT_PAGE ? '' : ' hidden';
    return (
      `<section class="page" data-page="${p.id}" role="region" ` +
      `aria-labelledby="page-${p.id}-title"${hiddenAttr}>` +
      '<div class="page__header">' +
      '<div class="page__heading">' +
      `<h1 class="page__title" id="page-${p.id}-title">${p.title}</h1>` +
      `<p class="page__subtitle">${p.subtitle}</p>` +
      '</div>' +
      `<div class="page__actions">${p.action ? actionButton(p.action) : ''}</div>` +
      '</div>' +
      '<div class="page__body">' +
      `<p class="page__lead">${p.purpose}</p>` +
      `<div class="page__placeholder">${p.placeholder}</div>` +
      '</div>' +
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
   * Show one placeholder page and reflect it in the nav + header. Purely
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

    if (headerTitleEl) headerTitleEl.textContent = page.title;
    if (breadcrumbCurrentEl) breadcrumbCurrentEl.textContent = page.label;

    currentPageId = pageId;
  }

  function wireNav(root) {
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
    headerTitleEl = utils.qs('[data-header-title]', root);
    breadcrumbCurrentEl = utils.qs('[data-breadcrumb-current]', root);

    wireNav(root);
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
