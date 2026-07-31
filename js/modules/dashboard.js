/**
 * StudioOS — Dashboard module
 * ============================================================================
 * The daily home: where everything stands, and what needs doing next.
 *
 * ONE JOB (UX-Spec §1): see the state of the studio and jump to what matters
 * now. It is therefore READ-ONLY apart from its quick actions — nothing is
 * edited here, every row is a way into the screen that owns the work.
 *
 * Everything is derived from data the app already keeps: project stages, task
 * completion, shoot dates and delivery deadlines. No new records, no counters
 * to maintain, nothing cached — each render recomputes from storage, which is
 * cheap at this scale (tens of projects) and can never drift out of date.
 *
 * Public API: StudioOS.modules.dashboard
 *   - mount(container) — build into the page body (called once by the UI layer)
 *   - render()         — recompute and redraw (called when the page is shown)
 *
 * @see docs/UX-Spec.md §5.2 (Dashboard)
 * @see docs/PRD.md FR-01…FR-05
 */
(function (StudioOS) {
  'use strict';

  const { dom, icons, storage, constants, utils } = StudioOS;
  const C = StudioOS.components;
  const shared = StudioOS.projectShared;
  const { PROJECT_STATUS } = constants;

  /** How far ahead "this week" looks. */
  const WEEK_DAYS = 7;
  /** How many rows the separate attention list shows before stopping. */
  const ATTENTION_LIMIT = 6;

  let container = null;

  /* ======================================================================= */
  /* Deriving                                                                */
  /* ======================================================================= */

  /** Projects a photographer would consider "on the books". */
  function activeProjects(projects) {
    return projects.filter((p) => p.status === PROJECT_STATUS.ACTIVE);
  }

  function liveProjects() {
    // Soft-deleted projects are excluded everywhere in the UI.
    return storage.getProjects().filter((p) => !p.deletedAt);
  }

  /**
   * Split the workspace into the studio's own projects and the bundled samples.
   *
   * WHY THE DASHBOARD CARES. Every figure on this page reads as a statement
   * about the business — "1 overdue" means a real client is waiting. Sample
   * projects carry real-looking dates so the app is not empty on arrival, which
   * makes them indistinguishable from actual work once they are summed into a
   * total. So the moment there is real work, the Dashboard reports on that
   * alone; until then it reports on the samples and says so plainly.
   *
   * @returns {{real:Array, samples:Array, operational:Array, sampleOnly:boolean}}
   */
  function partitionProjects(projects) {
    const real = projects.filter((project) => !shared.isSample(project));
    const samples = projects.filter((project) => shared.isSample(project));
    return {
      real,
      samples,
      operational: real.length ? real : samples,
      sampleOnly: real.length === 0 && samples.length > 0,
    };
  }

  /**
   * The headline numbers. `thisWeek` counts shoots in the next seven days;
   * `overdue` counts delivery deadlines that have passed on projects that are
   * still active (a completed project is not overdue, however late it ran).
   */
  function computeStats(projects) {
    const active = activeProjects(projects);
    let thisWeek = 0;
    let overdue = 0;

    active.forEach((project) => {
      const toShoot = utils.daysUntil(project.sessionDate);
      if (toShoot != null && toShoot >= 0 && toShoot <= WEEK_DAYS) thisWeek += 1;
      const toDeadline = utils.daysUntil(project.deliveryDeadline);
      if (toDeadline != null && toDeadline < 0) overdue += 1;
    });

    return {
      active: active.length,
      thisWeek,
      overdue,
      completed: projects.filter((p) => p.status === PROJECT_STATUS.COMPLETED).length,
    };
  }

  /**
   * Overdue task rows for one project (PRD FR-7).
   *
   * A task is overdue when it has a USABLE due date in the past and is not done.
   * `utils.daysUntil` returns null for a missing or unparseable value, so a
   * damaged date is skipped rather than producing NaN and corrupting the sort.
   *
   * The caller has already narrowed to active, undeleted projects, so archived,
   * cancelled, completed and deleted projects contribute nothing.
   */
  function overdueTaskRows(project) {
    const tasks = Array.isArray(project.tasks) ? project.tasks : [];
    const rows = [];

    tasks.forEach((task) => {
      if (!task || task.done) return;
      const days = utils.daysUntil(task.dueDate);
      if (days == null || days >= 0) return;
      rows.push({
        project,
        task,
        days,
        overdue: true,
        tab: 'workflow',
        kind: 'task',
        icon: 'warning',
        what: task.label || 'Untitled task',
        // The date itself, not just "5 days ago", so the row is unambiguous.
        detail: `Task was due ${utils.formatDate(task.dueDate, {
          day: 'numeric',
          month: 'short',
          year: 'numeric',
        })}`,
      });
    });

    return rows;
  }

  /**
   * Build the "needs attention" rows, most urgent first.
   *
   * Two sort keys. Anything overdue comes before anything merely upcoming, and
   * within each group the closest date wins — so the most overdue task or
   * delivery is always the first thing on the page, and a shoot next week can
   * never appear above work that is already late.
   *
   * Each row names the project, what is due, and when.
   */
  function computeAttention(projects) {
    const rows = [];

    activeProjects(projects).forEach((project) => {
      const deadline = utils.daysUntil(project.deliveryDeadline);
      if (deadline != null && deadline <= WEEK_DAYS) {
        rows.push({
          project,
          days: deadline,
          overdue: deadline < 0,
          tab: 'workflow',
          kind: deadline < 0 ? 'overdue' : 'delivery',
          icon: deadline < 0 ? 'warning' : 'clock',
          what: deadline < 0 ? 'Delivery overdue' : 'Delivery due',
        });
      }

      const shoot = utils.daysUntil(project.sessionDate);
      if (shoot != null && shoot >= 0 && shoot <= WEEK_DAYS) {
        rows.push({
          project,
          days: shoot,
          overdue: false,
          tab: 'workflow',
          kind: 'shoot',
          icon: 'calendar',
          what: 'Shoot day',
        });
      }

      overdueTaskRows(project).forEach((row) => rows.push(row));
    });

    rows.sort((a, b) => {
      if (a.overdue !== b.overdue) return a.overdue ? -1 : 1;
      return a.days - b.days;
    });

    // `all` is the same single pass, kept rather than discarded: the hero
    // summary counts from it instead of walking the projects a second time.
    return { rows: rows.slice(0, ATTENTION_LIMIT), total: rows.length, all: rows };
  }

  /**
   * Per-stage counts for the pipeline summary, in stage order. Counts in ONE
   * pass over the projects rather than a pass per stage.
   */
  function computePipeline(projects, stages) {
    const counts = Object.create(null);
    stages.forEach((stage) => {
      counts[stage.key] = 0;
    });

    let total = 0;
    activeProjects(projects).forEach((project) => {
      if (counts[project.currentStage] == null) return;
      counts[project.currentStage] += 1;
      total += 1;
    });

    return stages
      .slice()
      .sort((a, b) => (a.order || 0) - (b.order || 0))
      .map((stage) => ({
        stage,
        count: counts[stage.key],
        // Each bar is that stage's SHARE of the active pipeline. Scaling to the
        // busiest stage instead would fill every bar whenever the projects are
        // spread evenly, which reads as "all complete" rather than "one each".
        percent: total ? Math.round((counts[stage.key] / total) * 100) : 0,
      }));
  }

  /** The next date customers need to see for an active project. */
  function nextKeyDate(project) {
    const deliveryDays = utils.daysUntil(project.deliveryDeadline);
    if (deliveryDays != null && deliveryDays < 0) {
      return {
        label: 'Delivery overdue',
        value: project.deliveryDeadline,
        days: deliveryDays,
      };
    }

    const candidates = [
      {
        label: 'Session',
        value: project.sessionDate,
        days: utils.daysUntil(project.sessionDate),
      },
      {
        label: 'Delivery',
        value: project.deliveryDeadline,
        days: deliveryDays,
      },
    ].filter((entry) => entry.days != null);
    const upcoming = candidates
      .filter((entry) => entry.days >= 0)
      .sort((a, b) => a.days - b.days);
    if (upcoming.length) return upcoming[0];

    const past = candidates.sort((a, b) => b.days - a.days);
    return past.length
      ? Object.assign({}, past[0], { label: `${past[0].label} passed` })
      : null;
  }

  function dashboardProjects(projects) {
    return activeProjects(projects)
      .slice()
      .sort((a, b) => {
        const ad = nextKeyDate(a);
        const bd = nextKeyDate(b);
        if (ad && bd) return ad.days - bd.days;
        if (ad) return -1;
        if (bd) return 1;
        return (utils.parseDate(b.updatedAt) || 0) - (utils.parseDate(a.updatedAt) || 0);
      });
  }

  /* ======================================================================= */
  /* Presentation helpers                                                    */
  /* ======================================================================= */

  /** "today" / "tomorrow" / "in 4 days" / "3 days ago" — never "in 1 days". */
  function whenText(days) {
    if (days === 0) return 'today';
    if (days === 1) return 'tomorrow';
    if (days === -1) return 'yesterday';
    return days > 0 ? `in ${days} days` : `${Math.abs(days)} days ago`;
  }

  function sectionCard(title, children, action) {
    const head = [dom.el('h2', { class: 'section-card__title', text: title })];
    if (action) head.push(action);
    return dom.el('section', { class: 'section-card' }, [
      dom.el('div', { class: 'section-card__head' }, head),
      dom.el('div', { class: 'section-card__body' }, children),
    ]);
  }

  /* ======================================================================= */
  /* Blocks                                                                  */
  /* ======================================================================= */

  /**
   * The page's opening: who this is for on the left, where the studio stands on
   * the right.
   *
   * Every figure here is read off work already done — `stats.active` from
   * `computeStats`, and the other two counted from the attention rows
   * `computeAttention` has already built and sorted. Nothing is queried again
   * and no date is parsed twice. The card is a readout, not a control: the stat
   * tiles below are the way into Projects, so this adds no second set of
   * navigation targets.
   *
   * @param {Object} stats — from computeStats
   * @param {{all:Array}} attention — from computeAttention
   */
  function buildHero(stats, attention) {
    const all = attention.all || [];
    const summary = [
      { label: 'Active projects', value: stats.active },
      { label: 'Due today', value: all.filter((row) => row.days === 0).length },
      // Task rows are only ever pushed when a task is already overdue.
      { label: 'Overdue tasks', value: all.filter((row) => row.kind === 'task').length },
    ];

    return dom.el('section', { class: 'dash__hero' }, [
      dom.el('div', { class: 'dash__hero-intro' }, [
        dom.el('p', { class: 'dash__hero-eyebrow', text: 'Dashboard' }),
        dom.el('h2', { class: 'dash__hero-title', text: 'Welcome back' }),
        dom.el('p', {
          class: 'dash__hero-copy',
          text:
            'Here is where your studio stands right now — what is running, what is due, ' +
            'and what has slipped.',
        }),
      ]),
      dom.el(
        'div',
        { class: 'dash__summary' },
        summary.map((entry) =>
          dom.el('div', { class: 'dash__summary-item' }, [
            dom.el('span', {
              class:
                'dash__summary-value' +
                (entry.label === 'Overdue tasks' && entry.value > 0 ? ' is-alert' : ''),
              text: String(entry.value),
            }),
            dom.el('span', { class: 'dash__summary-label', text: entry.label }),
          ])
        )
      ),
    ]);
  }

  /**
   * Stat tiles. Each is a button that navigates to the Projects list — the
   * numbers are a way in, not just a readout.
   */
  function buildStats(stats) {
    const tiles = [
      { label: 'Active', value: stats.active, hint: 'projects on the books' },
      { label: 'This week', value: stats.thisWeek, hint: 'shoots in the next 7 days' },
      { label: 'Overdue', value: stats.overdue, hint: 'deliveries past their date', danger: true },
      { label: 'Completed', value: stats.completed, hint: 'delivered and closed' },
    ];

    return dom.el(
      'div',
      { class: 'dash__stats' },
      tiles.map((tile) => {
        const classes = ['stat-tile'];
        if (tile.danger && tile.value > 0) classes.push('stat-tile--alert');
        return dom.el(
          'button',
          {
            class: classes.join(' '),
            type: 'button',
            attrs: { 'aria-label': `${tile.value} ${tile.label}: ${tile.hint}` },
            on: { click: () => StudioOS.router.navigate('projects') },
          },
          [
            dom.el('span', { class: 'stat-tile__value', text: String(tile.value) }),
            dom.el('span', { class: 'stat-tile__label', text: tile.label }),
            dom.el('span', { class: 'stat-tile__hint', text: tile.hint }),
          ]
        );
      })
    );
  }

  /** One "needs attention" row: a real button that deep-links into the project. */
  function attentionRow(row) {
    const classes = ['attention-row'];
    if (row.overdue) classes.push('attention-row--overdue');

    // A task row says what the task is and when it was due; the other kinds keep
    // the wording they always had.
    const label =
      row.kind === 'task'
        ? `${row.project.title}: task “${row.what}” was due ${whenText(row.days)}. ` +
          "Open the project's workflow."
        : `${row.project.title}: ${row.what} ${whenText(row.days)}. Open the project's workflow.`;

    return dom.el(
      'button',
      {
        class: classes.join(' '),
        type: 'button',
        attrs: { 'aria-label': label },
        on: {
          click: () =>
            StudioOS.router.navigate('projects', { projectId: row.project.id, tab: row.tab }),
        },
      },
      [
        dom.el('span', {
          class: 'attention-row__icon',
          html: icons.get(row.icon, { size: 16 }),
          attrs: { 'aria-hidden': 'true' },
        }),
        dom.el(
          'span',
          { class: 'attention-row__body' },
          [
            dom.el('span', { class: 'attention-row__title', text: row.project.title }),
            dom.el('span', { class: 'attention-row__what', text: row.what }),
            row.detail
              ? dom.el('span', { class: 'attention-row__detail', text: row.detail })
              : null,
          ].filter(Boolean)
        ),
        dom.el('span', { class: 'attention-row__when', text: whenText(row.days) }),
      ]
    );
  }

  /**
   * @param {{rows:Array, total:number}} attention — from computeAttention
   * @param {boolean} hasProjects
   */
  function buildAttention(attention, hasProjects) {
    const rows = attention.rows;
    if (!rows.length) {
      return sectionCard('Needs attention', [
        C.EmptyState.create({
          icon: 'check',
          title: hasProjects ? 'Nothing needs you today' : 'Nothing scheduled yet',
          description: hasProjects
            ? 'No overdue tasks, and no shoots or deliveries due in the next week. A good ' +
              'day to edit, or to chase the inquiries sitting in Discovery.'
            : 'Once your projects have shoot dates, delivery deadlines or task due dates, ' +
              'whatever is closest will appear here.',
          compact: true,
        }),
      ]);
    }

    const children = [dom.el('div', { class: 'attention-list' }, rows.map(attentionRow))];
    // Overdue tasks can outnumber the list, so say when items are being held
    // back rather than letting a shoot date vanish without explanation.
    if (attention.total > rows.length) {
      children.push(
        dom.el('p', {
          class: 'section-card__note',
          text: `Showing the ${rows.length} most urgent of ${attention.total} items.`,
        })
      );
    }
    return sectionCard('Needs attention', children);
  }

  function buildPipeline(pipeline, hasActive) {
    if (!hasActive) {
      return sectionCard('Pipeline at a glance', [
        C.EmptyState.create({
          icon: 'workflow',
          title: 'No active projects',
          description:
            'Your eight stages are ready. As soon as a project is active it will show up ' +
            'against the stage it has reached.',
          action: C.Button.create({
            label: 'Open Workflow',
            variant: 'secondary',
            onClick: () => StudioOS.router.navigate('workflow'),
          }),
          compact: true,
        }),
      ]);
    }

    const rows = pipeline.map((entry) =>
      dom.el(
        'button',
        {
          class: 'pipeline-row',
          type: 'button',
          attrs: {
            'aria-label': `${entry.stage.name}: ${entry.count} ${
              entry.count === 1 ? 'project' : 'projects'
            }. Open the Workflow pipeline.`,
          },
          on: { click: () => StudioOS.router.navigate('workflow', { tab: 'pipeline' }) },
        },
        [
          dom.el('span', { class: 'pipeline-row__name', text: entry.stage.name }),
          dom.el('span', { class: 'pipeline-row__meter' }, [
            dom.el('span', {
              class: 'pipeline-row__fill',
              // Presentational only; the accessible name above carries the count.
              attrs: { style: `width:${entry.percent}%`, 'aria-hidden': 'true' },
            }),
          ]),
          dom.el('span', { class: 'pipeline-row__count', text: String(entry.count) }),
        ]
      )
    );

    return sectionCard('Pipeline at a glance', [
      dom.el('div', { class: 'pipeline-list' }, rows),
    ]);
  }

  function buildActiveProjects(projects, stages) {
    const body = projects.length
      ? dom.el(
          'ul',
          {
            class: 'active-project-list',
            attrs: {
              role: 'list',
              'aria-label': `${projects.length} active ${
                projects.length === 1 ? 'project' : 'projects'
              }`,
            },
          },
          projects.map((project) => {
            const next = nextKeyDate(project);
            const stage = shared.stageFor(project.currentStage, stages);
            const identity = [project.clientName, shared.typeLabel(project)]
              .filter(Boolean)
              .join(' · ');
            const dateText = next
              ? `${next.label} ${whenText(next.days)} · ${utils.formatDate(next.value, {
                  day: 'numeric',
                  month: 'short',
                  year: 'numeric',
                })}`
              : 'No session or delivery date set';
            // The shared derivation the project card already uses — one pass
            // over this project's tasks, no second source of truth.
            const progress = shared.progressOf(project, stages);
            const progressText = `${progress.done} of ${progress.total} tasks`;
            const updatedText = `Updated ${utils.formatAgo(project.updatedAt)}`;

            return dom.el(
              'li',
              { class: 'active-project-list__item' },
              dom.el(
                'button',
                {
                  class: 'active-project-row',
                  type: 'button',
                  attrs: {
                    // Everything the row shows, in the order it reads.
                    'aria-label':
                      `${project.title}, ${identity || 'no client details'}, ` +
                      `${shared.isSample(project) ? 'sample project, ' : ''}` +
                      `${stage.name}, ${progressText}, ${dateText}, ${updatedText}. ` +
                      'Open project.',
                  },
                  on: {
                    click: () =>
                      StudioOS.router.navigate('projects', { projectId: project.id }),
                  },
                },
                [
                  dom.el('span', { class: 'active-project-row__identity' }, [
                    dom.el('span', {
                      class: 'active-project-row__title',
                      text: project.title,
                    }),
                    dom.el('span', {
                      class: 'active-project-row__client',
                      text: identity || 'No client details',
                    }),
                  ]),
                  // One grid cell holds every badge, so the row keeps its
                  // columns whether or not a Sample marker is present.
                  dom.el(
                    'span',
                    { class: 'active-project-row__badges' },
                    [
                      shared.sampleBadge(project),
                      shared.stageBadge(project, stages),
                      shared.statusBadge(project),
                    ].filter(Boolean)
                  ),
                  // Presentational only: the accessible name above already
                  // states the count, so this adds no second announcement.
                  dom.el('span', { class: 'active-project-row__progress' }, [
                    dom.el(
                      'span',
                      {
                        class: 'active-project-row__meter',
                        attrs: { 'aria-hidden': 'true' },
                      },
                      [
                        dom.el('span', {
                          class: 'active-project-row__fill',
                          attrs: { style: `width:${progress.percent}%` },
                        }),
                      ]
                    ),
                    dom.el('span', {
                      class: 'active-project-row__count',
                      text: `${progress.done}/${progress.total}`,
                      attrs: { 'aria-hidden': 'true' },
                    }),
                  ]),
                  dom.el('span', { class: 'active-project-row__dates' }, [
                    dom.el('span', {
                      class:
                        'active-project-row__date' +
                        (next && next.label === 'Delivery overdue' ? ' is-overdue' : ''),
                      text: dateText,
                    }),
                    dom.el('span', {
                      class: 'active-project-row__updated',
                      text: updatedText,
                    }),
                  ]),
                  dom.el('span', {
                    class: 'active-project-row__arrow',
                    html: icons.get('arrowRight', { size: 16 }),
                    attrs: { 'aria-hidden': 'true' },
                  }),
                ]
              )
            );
          })
        )
      : C.EmptyState.create({
          icon: 'projects',
          title: 'No active projects',
          description:
            'Completed, archived, and cancelled projects stay available in Projects.',
          compact: true,
        });

    return sectionCard(
      'Active projects',
      [body],
      C.Button.create({
        label: 'All projects',
        variant: 'ghost',
        onClick: () => StudioOS.router.navigate('projects'),
      })
    );
  }

  /** Two or three things worth doing from here, without hunting for them. */
  function buildQuickActions() {
    const actions = [
      {
        icon: 'plus',
        label: 'New project',
        hint: 'Start from an inquiry',
        onClick: () =>
          shared.openForm(null, {
            onSaved: (project) =>
              StudioOS.router.navigate('projects', { projectId: project.id }),
          }),
      },
      {
        icon: 'copy',
        label: 'Prompt library',
        hint: 'Reuse your writing',
        onClick: () => StudioOS.router.navigate('workflow', { tab: 'prompts' }),
      },
      {
        icon: 'book',
        label: 'Resources',
        hint: 'Checklists and references',
        onClick: () => StudioOS.router.navigate('resources'),
      },
      {
        icon: 'download',
        label: 'Back up data',
        hint: 'Export a copy',
        onClick: () => StudioOS.router.navigate('settings', { section: 'data' }),
      },
    ];

    return sectionCard('Quick actions', [
      dom.el(
        'div',
        { class: 'quick-actions' },
        actions.map((action) =>
          dom.el(
            'button',
            {
              class: 'quick-action',
              type: 'button',
              attrs: { 'aria-label': `${action.label} — ${action.hint}` },
              on: { click: action.onClick },
            },
            [
              dom.el('span', {
                class: 'quick-action__icon',
                html: icons.get(action.icon, { size: 18 }),
                attrs: { 'aria-hidden': 'true' },
              }),
              dom.el('span', { class: 'quick-action__body' }, [
                dom.el('span', { class: 'quick-action__label', text: action.label }),
                dom.el('span', { class: 'quick-action__hint', text: action.hint }),
              ]),
            ]
          )
        )
      ),
    ]);
  }

  /* ======================================================================= */
  /* Sample-data notice                                                      */
  /* ======================================================================= */

  function plural(count, singular, pluralWord) {
    return `${count} ${count === 1 ? singular : pluralWord}`;
  }

  /**
   * Say out loud what the numbers on this page describe, whenever sample content
   * is in the workspace. Two situations, two different things to say:
   *
   *   sample only  — every figure below is an example. This is the one that
   *                  matters most: without it, ten fictional bookings read as a
   *                  busy studio.
   *   mixed        — the figures are the studio's own, and the samples are
   *                  labelled and left out, so a count that "looks short"
   *                  is explained rather than surprising.
   *
   * @returns {HTMLElement|null} null when there is no sample content at all
   */
  function buildSampleNotice(split) {
    if (!split.samples.length) return null;

    const manageButton = C.Button.create({
      label: 'Manage sample data',
      variant: 'ghost',
      size: 'sm',
      onClick: () => StudioOS.router.navigate('settings', { section: 'data' }),
    });

    if (split.sampleOnly) {
      return dom.el(
        'div',
        { class: 'dash__notice dash__notice--sample', attrs: { role: 'note' } },
        [
          dom.el('span', {
            class: 'dash__notice-icon',
            html: icons.get('info', { size: 18 }),
            attrs: { 'aria-hidden': 'true' },
          }),
          dom.el('div', { class: 'dash__notice-body' }, [
            dom.el('p', { class: 'dash__notice-title', text: 'This is sample data, not your studio' }),
            dom.el('p', {
              class: 'dash__notice-text',
              text:
                `Every figure and reminder on this page comes from the ${plural(
                  split.samples.length,
                  'example project',
                  'example projects'
                )} ` +
                'StudioOS starts with, so the app is not empty while you look around. None of ' +
                'it is real work. Create your first project and this page switches to it.',
            }),
          ]),
          dom.el('div', { class: 'dash__notice-actions' }, [
            C.Button.create({
              label: 'New project',
              variant: 'primary',
              size: 'sm',
              icon: 'plus',
              onClick: () =>
                shared.openForm(null, {
                  onSaved: (project) =>
                    StudioOS.router.navigate('projects', { projectId: project.id }),
                }),
            }),
            manageButton,
          ]),
        ]
      );
    }

    return dom.el(
      'div',
      { class: 'dash__notice', attrs: { role: 'note' } },
      [
        dom.el('span', {
          class: 'dash__notice-icon',
          html: icons.get('info', { size: 18 }),
          attrs: { 'aria-hidden': 'true' },
        }),
        dom.el('div', { class: 'dash__notice-body' }, [
          dom.el('p', {
            class: 'dash__notice-text',
            text:
              `These figures cover your ${plural(split.real.length, 'project', 'projects')}. ` +
              `The ${plural(
                split.samples.length,
                'sample project',
                'sample projects'
              )} StudioOS came with ` +
              'are left out of them, and stay labelled Sample in Projects.',
          }),
        ]),
        dom.el('div', { class: 'dash__notice-actions' }, [manageButton]),
      ]
    );
  }

  /* ======================================================================= */
  /* Empty state (no projects at all)                                        */
  /* ======================================================================= */

  function buildFirstRun() {
    return C.EmptyState.create({
      icon: 'projects',
      title: 'No projects yet',
      description:
        'Create your first client project to start your workflow. StudioOS will track it ' +
        'through all eight stages, from the first inquiry to final delivery.',
      action: C.Button.create({
        label: 'New project',
        variant: 'primary',
        icon: 'plus',
        onClick: () =>
          shared.openForm(null, {
            onSaved: (project) =>
              StudioOS.router.navigate('projects', { projectId: project.id }),
          }),
      }),
    });
  }

  /* ======================================================================= */
  /* Render                                                                  */
  /* ======================================================================= */

  function render() {
    if (!container) return;
    const projects = liveProjects();
    const stages = storage.getStages();

    dom.clear(container);

    if (!projects.length) {
      container.append(
        dom.el('div', { class: 'dash dash--empty' }, [
          dom.el('div', { class: 'dash__first-run' }, [buildFirstRun()]),
          buildQuickActions(),
        ])
      );
      return;
    }

    // Real work, once it exists, is the only thing these figures describe.
    const split = partitionProjects(projects);
    const summarized = split.operational;

    const stats = computeStats(summarized);
    const attention = computeAttention(summarized);
    const pipeline = computePipeline(summarized, stages);

    container.append(
      dom.el(
        'div',
        { class: 'dash' },
        [
          buildHero(stats, attention),
          buildSampleNotice(split),
          buildStats(stats),
          dom.el('div', { class: 'dash__columns' }, [
            buildAttention(attention, summarized.length > 0),
            buildPipeline(pipeline, stats.active > 0),
          ]),
          buildActiveProjects(dashboardProjects(summarized), stages),
          buildQuickActions(),
        ].filter(Boolean)
      )
    );
  }

  function mount(host) {
    if (!host) return;
    container = host;
    render();
  }

  StudioOS.modules = StudioOS.modules || {};
  StudioOS.modules.dashboard = { mount, render };
})((window.StudioOS = window.StudioOS || {}));
