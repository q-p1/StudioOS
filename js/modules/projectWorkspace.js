/**
 * StudioOS — Project Workspace
 * ============================================================================
 * The screen a user lands on after opening a project: a compact header, tab
 * navigation, and scrollable content. This phase builds the permanent structure;
 * only the Overview tab has working content.
 *
 * SCOPE
 *   Overview is complete and read-only. Workflow, Templates, Resources and Notes
 *   are professional placeholders — they describe what is coming and nothing
 *   more. No workflow rules, no notes editor, no template library.
 *
 * ARCHITECTURE
 *   The workspace is a second view of the Projects page, not a route. The list
 *   module owns the page body and swaps between the two views, so no routing is
 *   needed (routing arrives in a later phase and will simply call `render`).
 *   Project actions (edit / duplicate / archive / delete) come from
 *   StudioOS.projectShared, the same implementation the list uses.
 *
 * The activity feed is derived from timestamps StudioOS already records —
 * `createdAt`, each task's `doneAt`, and `updatedAt`. Nothing is invented and
 * there is no event log: entries that would need timestamps we do not store
 * (stage changes, archiving) are deliberately absent rather than faked.
 *
 * Public API: StudioOS.modules.projectWorkspace
 *   - render(container, projectId, { onBack, onChanged })
 *   - unmount()
 *
 * @see docs/UX-Spec.md §5.5 (Project Detail), §4.10 (Tabs)
 */
(function (StudioOS) {
  'use strict';

  const { dom, icons, storage, constants, utils } = StudioOS;
  const C = StudioOS.components;
  const shared = StudioOS.projectShared;
  const { PROJECT_STATUS } = constants;

  /** How many activity entries to show before summarising the rest. */
  const ACTIVITY_LIMIT = 12;

  /** Tab ids, in the order they appear. Also the vocabulary of the URL segment. */
  const TAB_IDS = ['overview', 'workflow', 'templates', 'resources', 'notes'];

  const state = {
    container: null,
    projectId: null,
    callbacks: {},
    activeTabId: 'overview',
    escapeHandler: null,
    /** the header element, so progress can be refreshed without a full render */
    headerEl: null,
    /** the Tabs element, so the router can switch tabs without a re-render */
    tabsEl: null,
    /**
     * Set while the tab is being changed programmatically (initial build, or the
     * router asking for a tab). The Tabs component fires onChange for those too,
     * and echoing them back into the URL would loop: replace → dispatch →
     * setTab → onChange → replace.
     */
    syncingTab: false,
  };

  /* ======================================================================= */
  /* Small formatting helpers                                                */
  /* ======================================================================= */

  const DATE_OPTS = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' };

  function formatDate(value) {
    return utils.formatDate(value, DATE_OPTS) || '—';
  }

  /** "in 21 days" / "today" / "12 days ago" — or null without a date. */
  function relativeDay(value) {
    const days = utils.daysUntil(value);
    if (days == null) return null;
    if (days === 0) return 'today';
    if (days === 1) return 'tomorrow';
    if (days === -1) return 'yesterday';
    return days > 0 ? `in ${days} days` : `${Math.abs(days)} days ago`;
  }

  function formatAmount(project) {
    if (project.amount == null || project.amount === '' || Number.isNaN(Number(project.amount))) {
      return null;
    }
    try {
      return new Intl.NumberFormat(undefined, {
        style: 'currency',
        // A project may carry its own currency (an overseas booking); otherwise
        // the studio's preference from Settings applies.
        currency: project.currency || storage.getSettings().currency || 'USD',
        maximumFractionDigits: 0,
      }).format(Number(project.amount));
    } catch (err) {
      return String(project.amount);
    }
  }

  /** One row of a definition list. Skipped by the caller when there is no value. */
  function defRow(label, value) {
    return dom.el('div', { class: 'deflist__row' }, [
      dom.el('dt', { class: 'deflist__label', text: label }),
      dom.el('dd', { class: 'deflist__value', text: value }),
    ]);
  }

  function sectionCard(title, children, options) {
    const o = options || {};
    const head = dom.el('div', { class: 'section-card__head' }, [
      dom.el('h3', { class: 'section-card__title', text: title }),
      o.aside || null,
    ]);
    return C.Card.create({
      className: 'section-card',
      children: [head].concat(Array.isArray(children) ? children : [children]),
    });
  }

  /* ======================================================================= */
  /* Header                                                                  */
  /* ======================================================================= */

  function buildActions(project) {
    const isArchived = project.status === PROJECT_STATUS.ARCHIVED;

    const edit = C.Button.create({
      label: 'Edit',
      variant: 'secondary',
      size: 'sm',
      icon: 'edit',
      onClick: () => {
        if (!storage.flushEditors().ok) return;
        shared.openForm(currentProject() || project, {
          onSaved: () => refresh(),
        });
      },
    });
    const duplicate = C.Button.create({
      label: 'Duplicate',
      variant: 'secondary',
      size: 'sm',
      icon: 'copy',
      onClick: () => shared.duplicate(project, { onDone: () => notifyChanged() }),
    });
    const archive = C.Button.create({
      label: isArchived ? 'Restore' : 'Archive',
      variant: 'secondary',
      size: 'sm',
      icon: isArchived ? 'restore' : 'archive',
      onClick: () =>
        shared.setArchived(project, !isArchived, {
          onDone: () => refresh(),
        }),
    });
    const remove = C.Button.create({
      label: 'Delete',
      variant: 'ghost',
      size: 'sm',
      icon: 'trash',
      className: 'btn--delete',
      onClick: () =>
        shared.confirmDelete(project, {
          // The record is gone from every view, so there is nothing to show.
          onDeleted: () => goBack(),
          onRestored: () => notifyChanged(),
        }),
    });

    return dom.el('div', { class: 'workspace__actions' }, [edit, duplicate, archive, remove]);
  }

  function buildHeader(project, stages) {
    const progress = shared.progressOf(project, stages);
    const status = shared.statusBadge(project);

    const backButton = C.Button.create({
      label: 'Back to projects',
      variant: 'ghost',
      size: 'sm',
      icon: 'arrowLeft',
      onClick: () => goBack(),
    });

    const identity = [project.clientName, shared.typeLabel(project)].filter(Boolean).join(' · ');

    const metrics = dom.el('div', { class: 'workspace__metrics' }, [
      dom.el('div', { class: 'workspace__progress' }, [
        C.ProgressBar.create({
          value: progress.percent,
          showValue: true,
          label: `${project.title}: ${progress.percent}% of tasks complete`,
        }),
        dom.el('span', {
          class: 'workspace__progress-count',
          text: `${progress.done}/${progress.total} tasks`,
        }),
      ]),
      dom.el('div', { class: 'workspace__facts' }, [
        fact('calendar', 'Shoot', formatDate(project.sessionDate)),
        fact('clock', 'Created', formatDate(project.createdAt)),
        fact('restore', 'Updated', utils.formatAgo(project.updatedAt)),
      ]),
    ]);

    const children = [
      dom.el('div', { class: 'workspace__topbar' }, [backButton, buildActions(project)]),
      dom.el('div', { class: 'workspace__heading' }, [
        dom.el('h2', { class: 'workspace__title', text: project.title }),
        dom.el(
          'div',
          { class: 'workspace__identity' },
          [
            identity ? dom.el('span', { text: identity }) : null,
            shared.sampleBadge(project),
            shared.stageBadge(project, stages),
            status,
          ].filter(Boolean)
        ),
      ]),
      metrics,
    ];

    // Sample indicator: the badge above is the label, this is the explanation —
    // what this project is, and where to go to be rid of it.
    if (shared.isSample(project)) {
      children.push(
        dom.el('div', { class: 'workspace__notice workspace__notice--sample', attrs: { role: 'note' } }, [
          dom.el('span', {
            html: icons.get('info', { size: 16 }),
            attrs: { 'aria-hidden': 'true' },
          }),
          dom.el('span', {
            text:
              'This is one of the sample projects included with StudioOS, not a real ' +
              'booking of yours. It behaves like any other project, so it is safe to ' +
              'experiment with.',
          }),
          C.Button.create({
            label: 'Manage sample data',
            variant: 'ghost',
            size: 'sm',
            onClick: () => StudioOS.router.navigate('settings', { section: 'data' }),
          }),
        ])
      );
    }

    // Archive indicator: an unmistakable notice, not just a badge.
    if (project.status === PROJECT_STATUS.ARCHIVED) {
      children.push(
        dom.el('div', { class: 'workspace__notice', attrs: { role: 'status' } }, [
          dom.el('span', { html: icons.get('archive', { size: 16 }) }),
          dom.el('span', {
            text:
              'This project is archived. It stays in your data but is hidden from your ' +
              'active project list.',
          }),
        ])
      );
    }

    return dom.el('header', { class: 'workspace__header' }, children);
  }

  function fact(iconName, label, value) {
    return dom.el('span', { class: 'workspace__fact' }, [
      dom.el('span', { class: 'workspace__fact-icon', html: icons.get(iconName, { size: 14 }) }),
      dom.el('span', { class: 'workspace__fact-label', text: `${label}:` }),
      dom.el('span', { class: 'workspace__fact-value', text: value }),
    ]);
  }

  /* ======================================================================= */
  /* Overview — quick stats                                                  */
  /* ======================================================================= */

  function statCard(label, value, hint) {
    return C.Card.create({
      className: 'stat-card',
      children: [
        dom.el('span', { class: 'stat-card__label', text: label }),
        dom.el('span', { class: 'stat-card__value', text: value }),
        dom.el('span', { class: 'stat-card__hint', text: hint || '' }),
      ],
    });
  }

  function buildQuickStats(project, stages) {
    const progress = shared.progressOf(project, stages);
    const open = progress.total - progress.done;
    const stage = shared.stageFor(project.currentStage, stages);

    // Days until shoot, phrased for whichever side of today it falls on.
    const days = utils.daysUntil(project.sessionDate);
    let shootValue = '—';
    let shootHint = 'No shoot date set';
    if (days != null) {
      if (days === 0) {
        shootValue = 'Today';
        shootHint = 'Shoot day';
      } else if (days > 0) {
        shootValue = String(days);
        shootHint = days === 1 ? 'day away' : 'days away';
      } else {
        shootValue = String(Math.abs(days));
        shootHint = Math.abs(days) === 1 ? 'day ago' : 'days ago';
      }
    }

    return dom.el('div', { class: 'stat-grid' }, [
      statCard('Open tasks', String(open), `of ${progress.total} total`),
      statCard('Completed', String(progress.done), `of ${progress.total} total`),
      statCard('Progress', `${progress.percent}%`, 'of all tasks'),
      statCard('Days until shoot', shootValue, shootHint),
      statCard('Current stage', stage.name, `Stage ${stage.order} of ${stages.length}`),
    ]);
  }

  /* ======================================================================= */
  /* Overview — cards                                                        */
  /* ======================================================================= */

  function buildSummaryCard(project) {
    const rows = [];
    if (project.clientName) rows.push(defRow('Client', project.clientName));
    if (project.clientEmail) rows.push(defRow('Email', project.clientEmail));
    if (project.clientPhone) rows.push(defRow('Phone', project.clientPhone));
    if (project.location) rows.push(defRow('Location', project.location));
    if (project.deliverables) rows.push(defRow('Deliverables', project.deliverables));
    if (project.notes) rows.push(defRow('Notes', project.notes));
    const amount = formatAmount(project);
    if (amount) rows.push(defRow('Amount', amount));

    const body = rows.length
      ? dom.el('dl', { class: 'deflist' }, rows)
      : dom.el('p', {
          class: 'section-card__empty',
          text: 'No client details yet. Use Edit to add the contact, location and deliverables.',
        });

    return sectionCard('Project summary', body);
  }

  function buildDatesCard(project) {
    const rows = [];

    const shootRelative = relativeDay(project.sessionDate);
    rows.push(
      defRow(
        'Shoot date',
        project.sessionDate
          ? `${formatDate(project.sessionDate)} (${shootRelative})`
          : 'Not set yet'
      )
    );

    const deliveryRelative = relativeDay(project.deliveryDeadline);
    rows.push(
      defRow(
        'Delivery deadline',
        project.deliveryDeadline
          ? `${formatDate(project.deliveryDeadline)} (${deliveryRelative})`
          : 'Not set yet'
      )
    );

    rows.push(defRow('Created', formatDate(project.createdAt)));
    rows.push(defRow('Last updated', `${formatDate(project.updatedAt)} (${utils.formatAgo(project.updatedAt)})`));

    return sectionCard('Important dates', dom.el('dl', { class: 'deflist' }, rows));
  }

  function buildMetadataCard(project, stages) {
    const stage = shared.stageFor(project.currentStage, stages);
    const statusLabels = {
      active: 'Active',
      archived: 'Archived',
      completed: 'Completed',
      cancelled: 'Cancelled',
    };

    const rows = [
      defRow('Shoot type', shared.typeLabel(project)),
      defRow('Status', statusLabels[project.status] || project.status),
      defRow('Workflow stage', `${stage.name} (${stage.order} of ${stages.length})`),
    ];
    if (shared.isSample(project)) {
      rows.push(defRow('Origin', 'Sample project included with StudioOS'));
    }

    const idRow = dom.el('div', { class: 'deflist__row' }, [
      dom.el('dt', { class: 'deflist__label', text: 'Project ID' }),
      dom.el('dd', { class: 'deflist__value deflist__value--mono', text: project.id }),
    ]);
    rows.push(idRow);

    return sectionCard('Project metadata', dom.el('dl', { class: 'deflist' }, rows));
  }

  /**
   * Read-only task statistics, including a per-stage breakdown. This displays
   * stored task state; it applies no workflow rules and offers no way to change
   * anything (that arrives with the workflow phase).
   */
  function buildTaskStatsCard(project, stages) {
    const progress = shared.progressOf(project, stages);
    const open = progress.total - progress.done;

    const totals = dom.el('div', { class: 'task-totals' }, [
      dom.el('div', { class: 'task-totals__item' }, [
        dom.el('span', { class: 'task-totals__value', text: String(progress.total) }),
        dom.el('span', { class: 'task-totals__label', text: 'Total tasks' }),
      ]),
      dom.el('div', { class: 'task-totals__item' }, [
        dom.el('span', { class: 'task-totals__value', text: String(progress.done) }),
        dom.el('span', { class: 'task-totals__label', text: 'Completed' }),
      ]),
      dom.el('div', { class: 'task-totals__item' }, [
        dom.el('span', { class: 'task-totals__value', text: String(open) }),
        dom.el('span', { class: 'task-totals__label', text: 'Open' }),
      ]),
      dom.el('div', { class: 'task-totals__item' }, [
        dom.el('span', { class: 'task-totals__value', text: `${progress.percent}%` }),
        dom.el('span', { class: 'task-totals__label', text: 'Complete' }),
      ]),
    ]);

    const rows = stages.map((stage) => {
      const stats = progress.byStage[stage.key] || { total: 0, done: 0, percent: 0 };
      const isCurrent = stage.key === project.currentStage;
      return dom.el(
        'div',
        { class: `stage-row${isCurrent ? ' is-current' : ''}` },
        [
          dom.el('span', { class: 'stage-row__name' }, [
            dom.el('span', { class: 'stage-row__dot', dataset: { stageOrder: String(stage.order) } }),
            dom.el('span', { text: stage.name }),
            isCurrent ? dom.el('span', { class: 'stage-row__current', text: 'current' }) : null,
          ]),
          dom.el('span', {
            class: 'stage-row__count',
            text: stats.total ? `${stats.done}/${stats.total}` : '—',
          }),
          C.ProgressBar.create({
            value: stats.percent,
            label: `${stage.name}: ${stats.done} of ${stats.total} tasks complete`,
          }),
        ]
      );
    });

    return sectionCard('Task statistics', [
      totals,
      dom.el('div', { class: 'stage-rows' }, rows),
    ]);
  }

  /* ======================================================================= */
  /* Overview — activity                                                     */
  /* ======================================================================= */

  /**
   * Build the activity feed from timestamps already stored on the project.
   * Newest first. No event log is written or invented.
   */
  function collectActivity(project, stages) {
    const entries = [];

    project.tasks.forEach((task) => {
      if (!task.done || !task.doneAt) return;
      entries.push({
        at: task.doneAt,
        icon: 'check',
        text: `Completed “${task.label}”`,
        meta: shared.stageFor(task.stage, stages).name,
      });
    });

    // `updatedAt` records the most recent write of any kind, so it is reported
    // plainly rather than guessing which field changed.
    if (project.updatedAt && project.updatedAt !== project.createdAt) {
      entries.push({
        at: project.updatedAt,
        icon: 'edit',
        text: 'Project details last updated',
        meta: null,
      });
    }

    entries.sort((a, b) => (utils.parseDate(b.at) || 0) - (utils.parseDate(a.at) || 0));

    // "Project created" is the origin of the feed, so it is appended last and
    // kept even when the recent entries are trimmed — otherwise a busy project
    // would hide the one event every project has.
    entries.push({
      at: project.createdAt,
      icon: 'plus',
      text: 'Project created',
      meta: shared.typeLabel(project),
    });

    return entries;
  }

  function buildActivityCard(project, stages) {
    const entries = collectActivity(project, stages);
    // Trim the recent entries, never the pinned "Project created" at the end.
    const created = entries[entries.length - 1];
    const shown =
      entries.length > ACTIVITY_LIMIT
        ? entries.slice(0, ACTIVITY_LIMIT - 1).concat([created])
        : entries;

    const list = dom.el(
      'ol',
      { class: 'timeline', attrs: { role: 'list' } },
      shown.map((entry) =>
        dom.el('li', { class: 'timeline__item' }, [
          dom.el('span', { class: 'timeline__icon', html: icons.get(entry.icon, { size: 14 }) }),
          dom.el('div', { class: 'timeline__body' }, [
            dom.el('p', { class: 'timeline__text', text: entry.text }),
            dom.el('p', {
              class: 'timeline__meta',
              text: [entry.meta, formatDate(entry.at), utils.formatAgo(entry.at)]
                .filter(Boolean)
                .join(' · '),
            }),
          ]),
        ])
      )
    );

    const children = [list];
    if (entries.length > shown.length) {
      children.push(
        dom.el('p', {
          class: 'section-card__note',
          text: `Showing ${shown.length} of ${entries.length} events.`,
        })
      );
    }
    children.push(
      dom.el('p', {
        class: 'section-card__note',
        text:
          'Built from the dates StudioOS already records. A fuller history arrives ' +
          'with the workflow phase.',
      })
    );

    return sectionCard('Recent changes', children);
  }

  /* ======================================================================= */
  /* Tabs                                                                    */
  /* ======================================================================= */

  function buildOverview(project, stages) {
    return dom.el('div', { class: 'overview' }, [
      buildQuickStats(project, stages),
      dom.el('div', { class: 'overview__columns' }, [
        dom.el('div', { class: 'overview__main' }, [
          buildSummaryCard(project),
          buildTaskStatsCard(project, stages),
          buildActivityCard(project, stages),
        ]),
        dom.el('div', { class: 'overview__rail' }, [
          buildDatesCard(project),
          buildMetadataCard(project, stages),
        ]),
      ]),
    ]);
  }

  function buildTabs(project, stages) {
    return C.Tabs.create({
      ariaLabel: 'Project sections',
      activeId: state.activeTabId,
      beforeChange: () => storage.flushEditors().ok,
      onChange: (id) => {
        state.activeTabId = id;
        // Only a real click or arrow-key press should rewrite the URL.
        if (state.syncingTab) return;
        if (typeof state.callbacks.onTabChanged === 'function') {
          state.callbacks.onTabChanged(id);
        }
      },
      tabs: [
        {
          // Reads live task data, so it is rebuilt each time it is shown rather
          // than cached — otherwise work done in the Workflow tab would not be
          // reflected here.
          id: 'overview',
          label: 'Overview',
          icon: 'dashboard',
          cache: false,
          panel: () => buildOverview(project, stages),
        },
        {
          id: 'workflow',
          label: 'Workflow',
          icon: 'workflow',
          cache: false,
          panel: () =>
            StudioOS.modules.projectWorkflow.build(project, stages, {
              // A task was ticked: refresh the header's progress in place, which
              // keeps focus and scroll position where the user left them.
              onChanged: refreshHeader,
              // The stage or status changed: re-render the whole workspace.
              onStageChanged: () => refresh(),
            }),
        },
        {
          // The prompt library itself, in browse mode: filtered to this project's
          // stage, with placeholders filled in from the project when copying.
          id: 'templates',
          label: 'Templates',
          icon: 'copy',
          cache: false,
          panel: () =>
            StudioOS.modules.promptLibrary.build({ project, onChanged: refreshHeader }),
        },
        {
          id: 'resources',
          label: 'Resources',
          icon: 'book',
          cache: false,
          panel: () =>
            StudioOS.modules.projectResources.build(project, { onChanged: refreshHeader }),
        },
        {
          id: 'notes',
          label: 'Notes',
          icon: 'note',
          cache: false,
          panel: () => StudioOS.modules.projectNotes.build(project, { onChanged: refreshHeader }),
        },
      ],
    });
  }

  /* ======================================================================= */
  /* Lifecycle                                                               */
  /* ======================================================================= */

  function goBack() {
    const id = state.projectId;
    unmount();
    if (typeof state.callbacks.onBack === 'function') state.callbacks.onBack(id);
  }

  /** Tell the owner that project data changed, without leaving the workspace. */
  function notifyChanged() {
    if (typeof state.callbacks.onChanged === 'function') state.callbacks.onChanged();
  }

  /** Re-render in place, keeping the active tab. */
  /**
   * Rebuild the whole workspace after a change that affects the header AND the
   * panels (a stage move, an edit, an archive). The tab the user is on is kept —
   * moving a stage from the Workflow tab must not throw them to Overview.
   */
  function refresh() {
    notifyChanged();
    if (!state.container || !state.projectId) return;
    const project = currentProject();
    if (!project) return;
    draw(project, storage.getStages());
  }

  /**
   * Swap just the header for a freshly built one. Used when a task is ticked, so
   * the progress bar and counts update without disturbing focus or scroll.
   */
  function refreshHeader() {
    notifyChanged();
    if (!state.headerEl || !state.projectId) return;
    const project = storage.get('projects', state.projectId);
    if (!project) return;
    const next = buildHeader(project, storage.getStages());
    state.headerEl.replaceWith(next);
    state.headerEl = next;
  }

  function attachEscape() {
    if (state.escapeHandler) return;
    state.escapeHandler = function onKeydown(event) {
      if (event.key !== 'Escape') return;
      // A modal owns Escape while it is open.
      if (document.body.classList.contains('has-modal')) return;
      goBack();
    };
    document.addEventListener('keydown', state.escapeHandler);
  }

  function detachEscape() {
    if (!state.escapeHandler) return;
    document.removeEventListener('keydown', state.escapeHandler);
    state.escapeHandler = null;
  }

  /**
   * Draw the workspace using whatever tab `state.activeTabId` names. Callers
   * decide the tab first; this only builds.
   */
  function draw(project, stages) {
    dom.clear(state.container);
    state.headerEl = buildHeader(project, stages);
    state.syncingTab = true;
    state.tabsEl = buildTabs(project, stages);
    state.syncingTab = false;
    state.container.append(
      dom.el('div', { class: 'workspace' }, [state.headerEl, state.tabsEl])
    );
    attachEscape();
  }

  /** The project this workspace should be showing, or null if it is gone. */
  function currentProject() {
    const project = storage.get('projects', state.projectId);
    if (project && !project.deletedAt) return project;
    // Deleted from underneath us (e.g. an undo window expired).
    state.projectId = null;
    detachEscape();
    if (typeof state.callbacks.onBack === 'function') state.callbacks.onBack(null);
    return null;
  }

  /**
   * OPEN a project in the workspace. The tab comes from the URL, so this is the
   * only place `initialTab` is read — a later refresh must not bounce the user
   * back to the tab they arrived on.
   *
   * @param {HTMLElement} container — the page body to render into
   * @param {string} projectId
   * @param {Object} callbacks
   *   { initialTab?, onBack(projectId), onChanged(), onTabChanged(tabId) }
   */
  function render(container, projectId, callbacks) {
    state.container = container;
    state.callbacks = callbacks || state.callbacks || {};
    state.projectId = projectId;

    const project = currentProject();
    if (!project) return;

    // A deep link may name a tab; an unknown one falls back to Overview.
    const requested = state.callbacks.initialTab;
    state.activeTabId = TAB_IDS.indexOf(requested) === -1 ? 'overview' : requested;

    draw(project, storage.getStages());
  }

  /**
   * Switch tabs without rebuilding the workspace — used when the URL changes
   * tab within the project already on screen (a deep link, or Back/Forward
   * across tabs), so scroll position and the header survive.
   * @param {string} tabId
   */
  function setTab(tabId) {
    const id = TAB_IDS.indexOf(tabId) === -1 ? 'overview' : tabId;
    if (!state.tabsEl || state.tabsEl.getActive() === id) return;
    state.syncingTab = true;
    state.tabsEl.setActive(id);
    state.syncingTab = false;
  }

  /** Tear down listeners. Called when leaving the workspace. */
  function unmount() {
    detachEscape();
    state.projectId = null;
    state.tabsEl = null;
  }

  StudioOS.modules = StudioOS.modules || {};
  StudioOS.modules.projectWorkspace = {
    render,
    setTab,
    unmount,
    getProjectId: () => state.projectId,
    getActiveTab: () => state.activeTabId,
  };
})((window.StudioOS = window.StudioOS || {}));
