/**
 * StudioOS — Projects module
 * ============================================================================
 * The Projects page. It owns two views and swaps between them inside the page
 * body it is given:
 *
 *   LIST      — find and manage every client project (this file)
 *   WORKSPACE — one project in depth (js/modules/projectWorkspace.js)
 *
 * Swapping views here rather than through the router keeps this phase free of
 * routing: opening a project is a local view change. When routing arrives it can
 * call the same two functions.
 *
 * ARCHITECTURE
 *   - All reads and writes go through StudioOS.storage. No localStorage here.
 *   - All UI is composed from StudioOS.components. No bespoke widgets.
 *   - Project actions (create / edit / duplicate / archive / delete) come from
 *     StudioOS.projectShared, so the list and the workspace behave identically.
 *   - View state (search text, filters, sort, layout) is deliberately EPHEMERAL
 *     module state: it resets when the app restarts. Persisting it would mean
 *     writing user preferences, which belongs to Settings.
 *   - Rendering is explicit: a mutation writes through storage and then calls
 *     `renderResults()`. There is no reactive layer.
 *   - The toolbar is rebuilt only when the list view is (re)entered, never on a
 *     filter change, so typing in the search field cannot lose focus.
 *
 * Public API: StudioOS.modules.projects
 *   - mount(container) — build the module into a page body (called once)
 *   - render()         — refresh the current view (called when the page is shown)
 *
 * @see docs/UX-Spec.md §5.3 (Projects list), §5.4 (New project modal)
 * @see docs/PRD.md FR-11…FR-18
 */
(function (StudioOS) {
  'use strict';

  const { dom, icons, storage, constants, utils } = StudioOS;
  const C = StudioOS.components;
  const shared = StudioOS.projectShared;
  const { PROJECT_STATUS } = constants;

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

  const CARD_DATE_OPTS = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' };

  /** Ephemeral view state (see ARCHITECTURE note above). */
  const view = {
    layout: 'grid',
    query: '',
    stage: 'all',
    scope: 'active',
    sort: 'updated',
  };

  /** Long-lived toolbar controls, so filters can be reset without a rebuild. */
  const controls = { search: null, stage: null, scope: null, sort: null };

  let pageContainer = null;
  let currentView = 'list';
  let summaryEl = null;
  let resultsEl = null;
  let layoutButtons = [];
  /** id of a project to highlight briefly after it changes. */
  let flaggedId = null;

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
    if (needle) {
      list = list.filter((project) => matchesQuery(project, needle));
    }
    return sortProjects(list);
  }

  /* ======================================================================= */
  /* Card                                                                    */
  /* ======================================================================= */

  function cardDate(value) {
    return utils.formatDate(value, CARD_DATE_OPTS) || '—';
  }

  function metaItem(iconName, text, title) {
    return dom.el(
      'span',
      { class: 'project-card__meta-item', attrs: { title: title || null } },
      [dom.el('span', { html: icons.get(iconName, { size: 14 }) }), dom.el('span', { text })]
    );
  }

  /**
   * Quick actions. Each stops propagation so acting on a card never also opens
   * it. Icon-only buttons carry both aria-label and title.
   */
  function buildActions(project) {
    const isArchived = project.status === PROJECT_STATUS.ARCHIVED;
    const refresh = () => renderResults();

    const buttons = [
      C.IconButton.create({
        icon: 'edit',
        ariaLabel: `Edit ${project.title}`,
        size: 'sm',
        onClick: (event) => {
          event.stopPropagation();
          shared.openForm(project, { onSaved: (saved) => flagAndRender(saved.id) });
        },
      }),
      C.IconButton.create({
        icon: 'copy',
        ariaLabel: `Duplicate ${project.title}`,
        size: 'sm',
        onClick: (event) => {
          event.stopPropagation();
          shared.duplicate(project, { onDone: (copy) => flagAndRender(copy.id) });
        },
      }),
      C.IconButton.create({
        icon: isArchived ? 'restore' : 'archive',
        ariaLabel: `${isArchived ? 'Restore' : 'Archive'} ${project.title}`,
        size: 'sm',
        onClick: (event) => {
          event.stopPropagation();
          shared.setArchived(project, !isArchived, { onDone: refresh });
        },
      }),
      C.IconButton.create({
        icon: 'trash',
        ariaLabel: `Delete ${project.title}`,
        size: 'sm',
        className: 'icon-btn--danger',
        onClick: (event) => {
          event.stopPropagation();
          shared.confirmDelete(project, {
            onDeleted: refresh,
            onRestored: (record) => flagAndRender(record.id),
          });
        },
      }),
    ];

    buttons.forEach((button) => {
      // Native tooltip mirrors the accessible name — no extra listeners per card.
      button.setAttribute('title', button.getAttribute('aria-label'));
    });

    return dom.el('div', { class: 'project-card__actions' }, buttons);
  }

  /** The reusable pieces of a card, arranged differently per layout. */
  function buildCardParts(project, stages) {
    const progress = shared.progressOf(project, stages);

    const heading = dom.el('div', { class: 'project-card__heading' }, [
      dom.el('h3', { class: 'project-card__title', text: project.title }),
      dom.el('p', {
        class: 'project-card__client',
        text: project.clientName
          ? `${project.clientName} · ${shared.typeLabel(project)}`
          : shared.typeLabel(project),
      }),
    ]);

    const badges = dom.el(
      'div',
      { class: 'project-card__badges' },
      [shared.stageBadge(project, stages), shared.statusBadge(project)].filter(Boolean)
    );

    const progressBlock = dom.el('div', { class: 'project-card__progress' }, [
      dom.el('div', { class: 'project-card__progress-label' }, [
        dom.el('span', { text: 'Progress' }),
        dom.el('span', { text: `${progress.done}/${progress.total} tasks` }),
      ]),
      C.ProgressBar.create({
        value: progress.percent,
        label: `${project.title}: ${progress.percent}% of tasks complete`,
      }),
    ]);

    const meta = dom.el('div', { class: 'project-card__meta' }, [
      metaItem('calendar', cardDate(project.sessionDate), 'Shoot date'),
      metaItem('restore', `Updated ${utils.formatAgo(project.updatedAt)}`, 'Last updated'),
    ]);

    return { heading, badges, progressBlock, meta, actions: buildActions(project) };
  }

  function buildCard(project, stages, layout) {
    const parts = buildCardParts(project, stages);
    const classes = ['project-card'];
    if (layout === 'list') classes.push('project-card--list');
    if (project.status !== PROJECT_STATUS.ACTIVE) classes.push('is-inactive');
    if (project.id === flaggedId) classes.push('is-flagged');

    const children =
      layout === 'list'
        ? [parts.heading, parts.badges, parts.progressBlock, parts.meta, parts.actions]
        : [
            dom.el('div', { class: 'project-card__head' }, [parts.heading, parts.actions]),
            parts.badges,
            parts.progressBlock,
            parts.meta,
          ];

    const card = dom.el(
      'article',
      {
        class: classes.join(' '),
        dataset: { projectId: project.id },
        // The whole card opens the project; the quick actions above opt out by
        // stopping propagation.
        attrs: { role: 'button', tabindex: '0', 'aria-label': `Open ${project.title}` },
        on: {
          click: (event) => {
            if (event.target.closest('.project-card__actions')) return;
            showWorkspace(project.id);
          },
          keydown: (event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            // Let the action buttons handle their own keys.
            if (event.target !== card) return;
            event.preventDefault();
            showWorkspace(project.id);
          },
        },
      },
      children
    );

    return card;
  }

  /* ======================================================================= */
  /* Empty states                                                            */
  /* ======================================================================= */

  function clearFilters() {
    view.query = '';
    view.stage = 'all';
    view.scope = 'active';
    if (controls.search) controls.search.input.value = '';
    if (controls.stage) controls.stage.input.value = 'all';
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
    if (view.scope === 'archived' && !view.query.trim() && view.stage === 'all') {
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

    controls.sort = toolbarSelect('Sort projects', SORTS, view.sort, (value) => {
      view.sort = value;
      renderResults();
    });

    return dom.el('div', { class: 'projects__toolbar' }, [
      controls.search,
      controls.scope,
      controls.stage,
      controls.sort,
      dom.el('div', { class: 'projects__toolbar-spacer' }),
      buildViewToggle(),
      C.Button.create({
        label: 'New project',
        variant: 'primary',
        icon: 'plus',
        onClick: () => shared.openForm(null, { onSaved: onProjectCreated }),
      }),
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
    list.forEach((project) => container.append(buildCard(project, stages, view.layout)));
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
    flagAndRender(project.id);
  }

  /* ======================================================================= */
  /* Views                                                                   */
  /* ======================================================================= */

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

  /** Open one project in the workspace view. */
  function showWorkspace(projectId) {
    currentView = 'workspace';
    summaryEl = null;
    resultsEl = null;
    StudioOS.modules.projectWorkspace.render(pageContainer, projectId, {
      onBack: (id) => showList(id),
      // The list is rebuilt from storage whenever it is shown, so a change made
      // in the workspace needs no extra work here.
      onChanged: utils.noop,
    });
  }

  /**
   * Build the module into a container (the Projects page body).
   * @param {HTMLElement} container
   */
  function mount(container) {
    if (!container) return;
    pageContainer = container;
    showList();
  }

  /**
   * Refresh whatever view is showing. Called by the UI layer when the Projects
   * page is displayed again; the workspace keeps its place rather than throwing
   * the user back to the list.
   */
  function render() {
    if (currentView === 'workspace') return;
    renderResults();
  }

  StudioOS.modules = StudioOS.modules || {};
  StudioOS.modules.projects = { mount, render };
})((window.StudioOS = window.StudioOS || {}));
