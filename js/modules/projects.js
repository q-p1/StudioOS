/**
 * StudioOS — Projects module
 * ============================================================================
 * The Projects page. It owns two views and swaps between them inside the page
 * body it is given:
 *
 *   LIST      — find and manage every client project (this file)
 *   WORKSPACE — one project in depth (js/modules/projectWorkspace.js)
 *
 * Which of the two is showing is decided by the URL, not by this module: the
 * router resolves `#/projects[/<id>[/<tab>]]` and calls `render(params)`. A
 * click's only job is to navigate. That is what makes Back, Forward, refresh and
 * deep links work without this module tracking history itself.
 *
 * ARCHITECTURE
 *   - All reads and writes go through StudioOS.storage. No localStorage here.
 *   - All UI is composed from StudioOS.components. No bespoke widgets.
 *   - Project actions (create / edit / duplicate / archive / delete) and the
 *     project card come from StudioOS.projectShared, so the list, the workspace
 *     and the Dashboard behave and look identically.
 *   - View state (search text, filters, sort, layout) is deliberately EPHEMERAL
 *     module state: it resets when the app restarts. Persisting it would mean
 *     writing user preferences, which belongs to Settings.
 *   - Rendering is explicit: a mutation writes through storage and then calls
 *     `renderResults()`. There is no reactive layer.
 *   - The toolbar is rebuilt only when the list view is (re)entered, never on a
 *     filter change, so typing in the search field cannot lose focus.
 *
 * Public API: StudioOS.modules.projects
 *   - mount(container)  — take the page body (called once by the UI layer)
 *   - render(params)    — show the view the URL asks for: the list, or one
 *                         project's workspace on a given tab
 *
 * @see docs/UX-Spec.md §5.3 (Projects list), §5.4 (New project modal)
 * @see docs/PRD.md FR-11…FR-18
 */
(function (StudioOS) {
  'use strict';

  const { dom, storage, constants, utils } = StudioOS;
  const C = StudioOS.components;
  const shared = StudioOS.projectShared;
  const { PROJECT_STATUS, PROJECT_TYPES } = constants;

  /** Which projects the list is showing. */
  const SCOPES = [
    { value: 'active', label: 'Active' },
    { value: 'upcoming', label: 'Upcoming' },
    { value: 'completed', label: 'Completed' },
    { value: 'archived', label: 'Archived' },
    { value: 'all', label: 'All projects' },
  ];

  const SORTS = [
    { value: 'updated', label: 'Last updated' },
    { value: 'name', label: 'Alphabetical' },
    { value: 'shoot', label: 'Shoot date' },
    { value: 'created', label: 'Date created' },
  ];

  /** Ephemeral view state (see ARCHITECTURE note above). */
  const view = {
    layout: 'grid',
    query: '',
    stage: 'all',
    type: 'all',
    scope: 'active',
    sort: 'updated',
  };

  /** Long-lived toolbar controls, so filters can be reset without a rebuild. */
  const controls = { search: null, stage: null, type: null, scope: null, sort: null };

  let pageContainer = null;
  let currentView = 'list';
  let summaryEl = null;
  let resultsEl = null;
  let layoutButtons = [];
  /** id of a project to highlight briefly after it changes. */
  let flaggedId = null;
  /** id of the project the workspace is currently showing (null on the list). */
  let openProjectId = null;
  /**
   * A card to highlight the next time the list is shown — set when leaving the
   * workspace. Ephemeral presentation sugar, so it stays out of the URL.
   */
  let pendingFlagId = null;

  /* ======================================================================= */
  /* Selecting, filtering, sorting                                           */
  /* ======================================================================= */

  /** Every project the user could see — soft-deleted records are never listed. */
  function allVisible() {
    return storage.getProjects().filter((project) => !project.deletedAt);
  }

  function matchesScope(project) {
    switch (view.scope) {
      case 'upcoming': {
        const days = utils.daysUntil(project.sessionDate);
        return project.status === PROJECT_STATUS.ACTIVE && days != null && days >= 0;
      }
      case 'completed':
        return project.status === PROJECT_STATUS.COMPLETED;
      case 'archived':
        return project.status === PROJECT_STATUS.ARCHIVED;
      case 'all':
        return true;
      default:
        return project.status === PROJECT_STATUS.ACTIVE;
    }
  }

  /** Case-insensitive match across project name, client name and notes. */
  function matchesQuery(project, needle) {
    return (
      `${project.title} ${project.clientName} ${project.notes}`.toLowerCase().indexOf(needle) !== -1
    );
  }

  function sortProjects(list) {
    const sorted = list.slice();
    if (view.sort === 'name') {
      sorted.sort((a, b) => a.title.localeCompare(b.title));
    } else if (view.sort === 'shoot') {
      // Soonest first; projects without a shoot date sink to the bottom.
      sorted.sort((a, b) => {
        const av = utils.parseDate(a.sessionDate);
        const bv = utils.parseDate(b.sessionDate);
        if (!av && !bv) return 0;
        if (!av) return 1;
        if (!bv) return -1;
        return av - bv;
      });
    } else if (view.sort === 'created') {
      sorted.sort((a, b) => (utils.parseDate(b.createdAt) || 0) - (utils.parseDate(a.createdAt) || 0));
    } else {
      sorted.sort((a, b) => (utils.parseDate(b.updatedAt) || 0) - (utils.parseDate(a.updatedAt) || 0));
    }
    return sorted;
  }

  /** The projects to render, after scope + stage + search + sort. */
  function selectProjects() {
    const needle = view.query.trim().toLowerCase();
    let list = allVisible().filter(matchesScope);
    if (view.stage !== 'all') {
      list = list.filter((project) => project.currentStage === view.stage);
    }
    if (view.type !== 'all') {
      list = list.filter((project) => project.type === view.type);
    }
    if (needle) {
      list = list.filter((project) => matchesQuery(project, needle));
    }
    return sortProjects(list);
  }

  /* ======================================================================= */
  /* Empty states                                                            */
  /* ======================================================================= */

  function clearFilters() {
    view.query = '';
    view.stage = 'all';
    view.type = 'all';
    view.scope = 'active';
    if (controls.search) controls.search.input.value = '';
    if (controls.stage) controls.stage.input.value = 'all';
    if (controls.type) controls.type.input.value = 'all';
    if (controls.scope) controls.scope.input.value = 'active';
    renderResults();
  }

  function buildEmptyState(totalVisible) {
    // Nothing in the workspace at all.
    if (totalVisible === 0) {
      return C.EmptyState.create({
        icon: 'projects',
        title: 'No projects yet',
        description:
          'Create your first client project and it will appear here, ready to move ' +
          'through your workflow.',
        action: C.Button.create({
          label: 'New project',
          variant: 'primary',
          icon: 'plus',
          onClick: () => shared.openForm(null, { onSaved: onProjectCreated }),
        }),
      });
    }

    // The archived view, with nothing archived.
    if (
      view.scope === 'archived' &&
      !view.query.trim() &&
      view.stage === 'all' &&
      view.type === 'all'
    ) {
      return C.EmptyState.create({
        icon: 'archive',
        title: 'No archived projects',
        description:
          'Archiving hides a finished or paused project from your active list without ' +
          'deleting anything. Archived projects will show up here.',
        action: C.Button.create({
          label: 'View active projects',
          variant: 'secondary',
          onClick: clearFilters,
        }),
      });
    }

    // Filters or search excluded everything.
    return C.EmptyState.create({
      icon: 'search',
      title: 'No projects match',
      description: view.query.trim()
        ? `Nothing matches “${view.query.trim()}”. Try a different spelling, or clear ` +
          'your filters to see everything.'
        : 'No projects match the filters you have selected.',
      action: C.Button.create({
        label: 'Clear filters',
        variant: 'secondary',
        onClick: clearFilters,
      }),
    });
  }

  /* ======================================================================= */
  /* Toolbar                                                                 */
  /* ======================================================================= */

  /** A compact, unlabelled select for the toolbar (named for screen readers). */
  function toolbarSelect(ariaLabel, options, value, onChange) {
    const field = C.Input.create({
      type: 'select',
      value,
      options,
      className: 'projects__filter',
      onChange: (event) => onChange(event.target.value),
    });
    field.input.setAttribute('aria-label', ariaLabel);
    return field;
  }

  function syncLayoutButtons() {
    layoutButtons.forEach((entry) => {
      const isActive = entry.layout === view.layout;
      entry.el.classList.toggle('is-active', isActive);
      entry.el.setAttribute('aria-pressed', isActive ? 'true' : 'false');
    });
  }

  function setLayout(layout) {
    if (view.layout === layout) return;
    view.layout = layout;
    syncLayoutButtons();
    renderResults();
  }

  function buildViewToggle() {
    const gridButton = C.IconButton.create({
      icon: 'grid',
      ariaLabel: 'Grid view',
      size: 'sm',
      onClick: () => setLayout('grid'),
    });
    const listButton = C.IconButton.create({
      icon: 'list',
      ariaLabel: 'List view',
      size: 'sm',
      onClick: () => setLayout('list'),
    });
    gridButton.setAttribute('title', 'Grid view');
    listButton.setAttribute('title', 'List view');
    layoutButtons = [
      { layout: 'grid', el: gridButton },
      { layout: 'list', el: listButton },
    ];
    syncLayoutButtons();
    return dom.el(
      'div',
      { class: 'view-toggle', attrs: { role: 'group', 'aria-label': 'Layout' } },
      [gridButton, listButton]
    );
  }

  function buildToolbar() {
    const stages = storage.getStages();

    controls.search = C.SearchInput.create({
      placeholder: 'Search projects, clients, notes',
      ariaLabel: 'Search projects',
      className: 'projects__search',
      value: view.query,
      onInput: (event) => {
        view.query = event.target.value;
        renderResults();
      },
    });

    controls.scope = toolbarSelect('Show projects', SCOPES, view.scope, (value) => {
      view.scope = value;
      renderResults();
    });

    controls.stage = toolbarSelect(
      'Filter by workflow stage',
      [{ value: 'all', label: 'All stages' }].concat(
        stages.map((stage) => ({ value: stage.key, label: stage.name }))
      ),
      view.stage,
      (value) => {
        view.stage = value;
        renderResults();
      }
    );

    controls.type = toolbarSelect(
      'Filter by project type',
      [{ value: 'all', label: 'All types' }].concat(
        PROJECT_TYPES.map((type) => ({ value: type.key, label: type.name }))
      ),
      view.type,
      (value) => {
        view.type = value;
        renderResults();
      }
    );

    controls.sort = toolbarSelect('Sort projects', SORTS, view.sort, (value) => {
      view.sort = value;
      renderResults();
    });

    // Two groups rather than one long flex line: the finding controls wrap
    // together and the actions stay together on the right, so a narrow viewport
    // never strands "New project" on a line of its own between two selects.
    // Grouping is layout only — the same controls, the same handlers, the same
    // `controls` references the filter reset writes back to.
    return dom.el('div', { class: 'projects__toolbar' }, [
      dom.el('div', { class: 'projects__toolbar-find' }, [
        controls.search,
        dom.el('div', { class: 'projects__filters' }, [
          controls.scope,
          controls.stage,
          controls.type,
          controls.sort,
        ]),
      ]),
      dom.el('div', { class: 'projects__toolbar-actions' }, [
        buildViewToggle(),
        C.Button.create({
          label: 'New project',
          variant: 'primary',
          icon: 'plus',
          onClick: () => shared.openForm(null, { onSaved: onProjectCreated }),
        }),
      ]),
    ]);
  }

  /* ======================================================================= */
  /* Render                                                                  */
  /* ======================================================================= */

  function summaryText(shown, total) {
    if (!total) return '';
    const scope = SCOPES.filter((entry) => entry.value === view.scope)[0];
    const scopeLabel = scope ? scope.label.toLowerCase() : 'projects';
    if (shown === total) return `${shown} ${shown === 1 ? 'project' : 'projects'}`;
    return `${shown} of ${total} ${total === 1 ? 'project' : 'projects'} · ${scopeLabel}`;
  }

  function renderResults() {
    if (!resultsEl) return;
    const stages = storage.getStages();
    const total = allVisible().length;
    const list = selectProjects();

    summaryEl.textContent = summaryText(list.length, total);
    dom.clear(resultsEl);

    if (!list.length) {
      resultsEl.append(buildEmptyState(total));
      return;
    }

    const container = dom.el('div', {
      class: view.layout === 'grid' ? 'projects__grid' : 'projects__list',
    });
    list.forEach((project) =>
      container.append(
        shared.buildCard(project, stages, {
          layout: view.layout,
          flagged: project.id === flaggedId,
          onChanged: renderResults,
          onFlag: flagAndRender,
        })
      )
    );
    resultsEl.append(container);
  }

  /** Re-render the list with one card briefly highlighted. */
  function flagAndRender(id) {
    flaggedId = id || null;
    renderResults();
    flaggedId = null;
  }

  /** After creating a project, make sure the current filters can actually show it. */
  function onProjectCreated(project) {
    if (view.scope !== 'active' && view.scope !== 'all') {
      view.scope = 'active';
      if (controls.scope) controls.scope.input.value = view.scope;
    }
    if (view.stage !== 'all' && view.stage !== project.currentStage) {
      view.stage = 'all';
      if (controls.stage) controls.stage.input.value = 'all';
    }
    if (view.type !== 'all' && view.type !== project.type) {
      view.type = 'all';
      if (controls.type) controls.type.input.value = 'all';
    }
    flagAndRender(project.id);
  }

  /* ======================================================================= */
  /* Views — driven by the URL, never by a click                              */
  /* ======================================================================= */

  /*
   * Phase 9 made this module route-driven. `showList` and `showWorkspace` are
   * no longer called by clicks; they are called by `render(params)` when the
   * router resolves `#/projects[/<id>[/<tab>]]`. A click's only job is to
   * navigate, which is why Back and Forward work without this module tracking
   * history itself.
   */

  /** Show the project list. Pass an id to highlight that card on arrival. */
  function showList(flagId) {
    currentView = 'list';
    StudioOS.modules.projectWorkspace.unmount();

    dom.clear(pageContainer);
    summaryEl = dom.el('p', { class: 'projects__summary', attrs: { 'aria-live': 'polite' } });
    resultsEl = dom.el('div', { class: 'projects__results' });
    pageContainer.append(
      dom.el('div', { class: 'projects' }, [buildToolbar(), summaryEl, resultsEl])
    );

    flagAndRender(flagId);
  }

  /** Open one project in the workspace view, optionally on a given tab. */
  function showWorkspace(projectId, tab) {
    const alreadyOpen = currentView === 'workspace' && openProjectId === projectId;
    currentView = 'workspace';
    openProjectId = projectId;
    summaryEl = null;
    resultsEl = null;

    // Switching tabs inside the project the user is already looking at must not
    // rebuild the workspace — that would lose scroll position and focus.
    if (alreadyOpen) {
      StudioOS.modules.projectWorkspace.setTab(tab);
      return;
    }

    StudioOS.modules.projectWorkspace.render(pageContainer, projectId, {
      initialTab: tab,
      onBack: (id) => {
        pendingFlagId = id || null;
        StudioOS.router.navigate('projects');
      },
      // Tab changes are reflected in the URL so a project tab can be deep-linked
      // and restored on refresh. `replace` keeps tab-flipping out of history.
      onTabChanged: (tabId) =>
        StudioOS.router.replace('projects', { projectId: projectId, tab: tabId }),
      // The list is rebuilt from storage whenever it is shown, so a change made
      // in the workspace needs no extra work here. Deleting routes through
      // onBack, so it needs no separate callback.
      onChanged: utils.noop,
    });
  }

  /**
   * Build the module into a container (the Projects page body). The router
   * decides which view to show immediately afterwards, so nothing is drawn here.
   * @param {HTMLElement} container
   */
  function mount(container) {
    if (!container) return;
    pageContainer = container;
  }

  /**
   * Show the view the URL asks for.
   * @param {Object} [params] { projectId?, tab? }
   */
  function render(params) {
    if (!pageContainer) return;
    const p = params || {};

    if (p.projectId) {
      // A link to a project that no longer exists falls back to the list rather
      // than rendering an error screen.
      if (storage.get('projects', p.projectId)) {
        showWorkspace(p.projectId, p.tab);
        return;
      }
      StudioOS.router.replace('projects');
      return;
    }

    openProjectId = null;
    const flag = pendingFlagId;
    pendingFlagId = null;

    if (currentView !== 'list' || !resultsEl) {
      showList(flag);
      return;
    }
    if (flag) {
      flagAndRender(flag);
      return;
    }
    renderResults();
  }

  StudioOS.modules = StudioOS.modules || {};
  StudioOS.modules.projects = { mount, render };
})((window.StudioOS = window.StudioOS || {}));
