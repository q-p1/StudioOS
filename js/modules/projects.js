/**
 * StudioOS — Projects module
 * ============================================================================
 * The Projects experience: list every client project, find one fast, and manage
 * its lifecycle (create, edit, duplicate, archive, restore, delete).
 *
 * SCOPE
 *   This module owns the project LIST only. There is no detail page yet, so
 *   cards are deliberately not clickable — nothing here pretends to navigate.
 *   Workflow stages are displayed and progress is derived, but no workflow rules
 *   are implemented (advancing a stage belongs to the workflow phase).
 *
 * ARCHITECTURE
 *   - All reads and writes go through StudioOS.storage. No localStorage here.
 *   - All UI is composed from StudioOS.components. No bespoke widgets.
 *   - View state (search text, filters, sort, layout) is deliberately EPHEMERAL
 *     module state: it resets when the app restarts. Persisting it would mean
 *     writing user preferences, which belongs to Settings.
 *   - Rendering is explicit: a mutation writes through storage and then calls
 *     `renderResults()`. There is no reactive layer — this module is the only
 *     writer, so a direct re-render is the clearest thing that works.
 *   - The toolbar is built once and never re-rendered, so typing in the search
 *     field cannot lose focus; only the results list is redrawn.
 *
 * Public API: StudioOS.modules.projects
 *   - mount(container) — build the module into a page body (called once)
 *   - render()         — redraw the results (called when the view is shown)
 *
 * @see docs/UX-Spec.md §5.3 (Projects list), §5.4 (New project modal)
 * @see docs/PRD.md FR-11…FR-18
 */
(function (StudioOS) {
  'use strict';

  const { dom, icons, storage, schema, constants, utils } = StudioOS;
  const C = StudioOS.components;
  const { PROJECT_STATUS, PROJECT_TYPES } = constants;

  const DAY_MS = 86400000;
  /** A shoot or deadline within this many days counts as "soon". */
  const SOON_DAYS = 7;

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
    scope: 'active',
    sort: 'updated',
  };

  let summaryEl = null;
  let resultsEl = null;
  let layoutButtons = [];
  /** id of a project to highlight briefly after it changes. */
  let flaggedId = null;

  /* ======================================================================= */
  /* Dates & formatting                                                      */
  /* ======================================================================= */

  /**
   * Parse a stored date. Date-only strings (YYYY-MM-DD) are read as LOCAL dates
   * so a shoot date never displays a day early in western timezones.
   * @returns {Date|null}
   */
  function parseDate(value) {
    if (!value) return null;
    const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
    if (dateOnly) {
      return new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]));
    }
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  function startOfDay(date) {
    const d = new Date(date);
    d.setHours(0, 0, 0, 0);
    return d;
  }

  /** Whole days from today until `value` (negative = in the past). */
  function daysUntil(value) {
    const date = parseDate(value);
    if (!date) return null;
    return Math.round((startOfDay(date) - startOfDay(new Date())) / DAY_MS);
  }

  /** "Sat, 9 Aug 2026" — or an em dash when there is no date. */
  function formatDate(value) {
    const date = parseDate(value);
    if (!date) return '—';
    return utils.formatDate(date, {
      weekday: 'short',
      day: 'numeric',
      month: 'short',
      year: 'numeric',
    });
  }

  /** Compact relative time for "last updated": "3d ago". */
  function formatAgo(value) {
    const date = parseDate(value);
    if (!date) return 'unknown';
    const minutes = Math.round((Date.now() - date.getTime()) / 60000);
    if (minutes < 1) return 'just now';
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.round(hours / 24);
    if (days < 30) return `${days}d ago`;
    const months = Math.round(days / 30);
    if (months < 12) return `${months}mo ago`;
    return `${Math.round(months / 12)}y ago`;
  }

  /** Today's date as YYYY-MM-DD, for date inputs. */
  function todayValue() {
    const d = new Date();
    const pad = (n) => String(n).padStart(2, '0');
    return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  }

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
        const days = daysUntil(project.sessionDate);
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
        const av = parseDate(a.sessionDate);
        const bv = parseDate(b.sessionDate);
        if (!av && !bv) return 0;
        if (!av) return 1;
        if (!bv) return -1;
        return av - bv;
      });
    } else if (view.sort === 'created') {
      sorted.sort((a, b) => (parseDate(b.createdAt) || 0) - (parseDate(a.createdAt) || 0));
    } else {
      sorted.sort((a, b) => (parseDate(b.updatedAt) || 0) - (parseDate(a.updatedAt) || 0));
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

  function stageFor(stageKey, stages) {
    const match = stages.filter((stage) => stage.key === stageKey);
    return match.length ? match[0] : { key: stageKey, name: stageKey, order: 0 };
  }

  function typeLabel(project) {
    const match = PROJECT_TYPES.filter((type) => type.key === project.type);
    if (project.type === 'other' && project.typeLabel) return project.typeLabel;
    return match.length ? match[0].name : project.type;
  }

  /**
   * The single most important status signal for a card, so cards stay calm.
   * Priority: lifecycle status → overdue delivery → imminent shoot → due soon.
   * @returns {HTMLElement|null}
   */
  function buildStatusBadge(project) {
    if (project.status === PROJECT_STATUS.COMPLETED) {
      return C.Badge.create({ label: 'Completed', variant: 'success', icon: 'check' });
    }
    if (project.status === PROJECT_STATUS.ARCHIVED) {
      return C.Badge.create({ label: 'Archived', variant: 'neutral', icon: 'archive' });
    }
    if (project.status === PROJECT_STATUS.CANCELLED) {
      return C.Badge.create({ label: 'Cancelled', variant: 'neutral' });
    }

    const deliveryDays = daysUntil(project.deliveryDeadline);
    if (deliveryDays != null && deliveryDays < 0) {
      return C.Badge.create({ label: 'Delivery overdue', variant: 'error' });
    }

    const shootDays = daysUntil(project.sessionDate);
    if (shootDays === 0) {
      return C.Badge.create({ label: 'Shoot today', variant: 'warning' });
    }
    if (shootDays != null && shootDays > 0 && shootDays <= SOON_DAYS) {
      return C.Badge.create({
        label: shootDays === 1 ? 'Shoot tomorrow' : `Shoot in ${shootDays} days`,
        variant: 'warning',
      });
    }
    if (deliveryDays != null && deliveryDays >= 0 && deliveryDays <= SOON_DAYS) {
      let label;
      if (deliveryDays === 0) label = 'Delivery due today';
      else if (deliveryDays === 1) label = 'Delivery due tomorrow';
      else label = `Delivery in ${deliveryDays} days`;
      return C.Badge.create({ label, variant: 'warning' });
    }
    return null;
  }

  function metaItem(iconName, text, title) {
    return dom.el(
      'span',
      { class: 'project-card__meta-item', attrs: { title: title || null } },
      [dom.el('span', { html: icons.get(iconName, { size: 14 }) }), dom.el('span', { text })]
    );
  }

  /** Quick actions. Icon-only buttons carry both aria-label and title. */
  function buildActions(project) {
    const isArchived = project.status === PROJECT_STATUS.ARCHIVED;

    const buttons = [
      C.IconButton.create({
        icon: 'edit',
        ariaLabel: `Edit ${project.title}`,
        size: 'sm',
        onClick: () => openProjectModal(project),
      }),
      C.IconButton.create({
        icon: 'copy',
        ariaLabel: `Duplicate ${project.title}`,
        size: 'sm',
        onClick: () => duplicateProject(project),
      }),
      isArchived
        ? C.IconButton.create({
            icon: 'restore',
            ariaLabel: `Restore ${project.title}`,
            size: 'sm',
            onClick: () => setArchived(project, false),
          })
        : C.IconButton.create({
            icon: 'archive',
            ariaLabel: `Archive ${project.title}`,
            size: 'sm',
            onClick: () => setArchived(project, true),
          }),
      C.IconButton.create({
        icon: 'trash',
        ariaLabel: `Delete ${project.title}`,
        size: 'sm',
        className: 'icon-btn--danger',
        onClick: () => confirmDelete(project),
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
    const stage = stageFor(project.currentStage, stages);
    const progress = schema.computeProgress(project, stages);

    const heading = dom.el('div', { class: 'project-card__heading' }, [
      dom.el('h3', { class: 'project-card__title', text: project.title }),
      dom.el('p', {
        class: 'project-card__client',
        text: project.clientName
          ? `${project.clientName} · ${typeLabel(project)}`
          : typeLabel(project),
      }),
    ]);

    const stageBadge = C.Badge.create({ label: stage.name, variant: 'neutral', dot: true });
    stageBadge.classList.add('stage-badge');
    stageBadge.setAttribute('data-stage-order', String(stage.order));

    const statusBadge = buildStatusBadge(project);
    const badges = dom.el(
      'div',
      { class: 'project-card__badges' },
      [stageBadge, statusBadge].filter(Boolean)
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
      metaItem('calendar', formatDate(project.sessionDate), 'Shoot date'),
      metaItem('restore', `Updated ${formatAgo(project.updatedAt)}`, 'Last updated'),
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

    return dom.el(
      'article',
      { class: classes.join(' '), dataset: { projectId: project.id } },
      children
    );
  }

  /* ======================================================================= */
  /* Empty states                                                            */
  /* ======================================================================= */

  function hasActiveFilters() {
    return !!view.query.trim() || view.stage !== 'all' || view.scope !== 'active';
  }

  function clearFilters() {
    view.query = '';
    view.stage = 'all';
    view.scope = 'active';
    // The toolbar controls are long-lived, so reset their values in place.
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
          onClick: () => openProjectModal(null),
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
  /* Create / edit modal                                                     */
  /* ======================================================================= */

  /**
   * Open the project form. Passing a project edits it; passing null creates one.
   * The same modal serves both, so the fields can never drift apart.
   */
  function openProjectModal(project) {
    const isEdit = !!project;

    const nameField = C.Input.create({
      label: 'Project name',
      required: true,
      value: isEdit ? project.title : '',
      placeholder: 'Ava & Liam — Wedding',
    });
    const clientField = C.Input.create({
      label: 'Client name',
      value: isEdit ? project.clientName : '',
      placeholder: 'Ava Bennett',
    });
    const typeField = C.Input.create({
      label: 'Shoot type',
      type: 'select',
      value: isEdit ? project.type : storage.getSettings().defaultProjectType,
      options: PROJECT_TYPES.map((type) => ({ value: type.key, label: type.name })),
    });
    const dateField = C.Input.create({
      label: 'Shoot date',
      type: 'date',
      value: isEdit && project.sessionDate ? project.sessionDate : '',
      helperText: 'Optional.',
    });
    const notesField = C.Input.create({
      label: 'Notes',
      type: 'textarea',
      rows: 4,
      value: isEdit ? project.notes : '',
      placeholder: 'Anything you want to remember about this job…',
    });

    const submitButton = C.Button.create({
      label: isEdit ? 'Save changes' : 'Create project',
      variant: 'primary',
      onClick: () => submit(),
    });
    const cancelButton = C.Button.create({
      label: 'Cancel',
      variant: 'ghost',
      onClick: () => modal.close(),
    });

    /** The name is the only required field (PRD FR-11). */
    function validate() {
      const name = nameField.getValue().trim();
      submitButton.setDisabled(!name);
      return name;
    }

    function submit() {
      const name = nameField.getValue().trim();
      if (!name) {
        nameField.setError('Give the project a name.');
        nameField.focus();
        return;
      }
      const values = {
        title: name,
        clientName: clientField.getValue().trim(),
        type: typeField.getValue(),
        sessionDate: dateField.getValue() || null,
        notes: notesField.getValue(),
      };
      modal.close();
      if (isEdit) {
        applyEdit(project, values);
      } else {
        applyCreate(values);
      }
    }

    nameField.input.addEventListener('input', () => {
      if (nameField.getValue().trim()) nameField.setError(null);
      validate();
    });

    const form = dom.el(
      'form',
      {
        class: 'project-form',
        attrs: { novalidate: 'novalidate' },
        on: {
          submit: (event) => {
            event.preventDefault();
            submit();
          },
          // Cmd/Ctrl-Enter submits from anywhere in the form (UX-Spec §9).
          keydown: (event) => {
            if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
              event.preventDefault();
              submit();
            }
          },
        },
      },
      [
        nameField,
        clientField,
        dom.el('div', { class: 'project-form__row' }, [typeField, dateField]),
        notesField,
      ]
    );

    const modal = C.Modal.create({
      title: isEdit ? 'Edit project' : 'New project',
      body: form,
      footer: [cancelButton, submitButton],
    });

    modal.open();
    validate();
    nameField.focus();
  }

  /* ======================================================================= */
  /* Actions — every write goes through storage                              */
  /* ======================================================================= */

  /**
   * Instantiate a new project's checklist from the stage templates, so its
   * progress is meaningful from day one (PRD FR-20). This copies template task
   * labels; it applies no workflow rules.
   */
  function tasksFromTemplates(stages) {
    const tasks = [];
    stages.forEach((stage) => {
      (stage.defaultTasks || []).forEach((template, index) => {
        tasks.push(
          schema.createTask({ stage: stage.key, label: template.label, order: index, done: false })
        );
      });
    });
    return tasks;
  }

  function flagAndRender(id) {
    flaggedId = id || null;
    renderResults();
    flaggedId = null;
  }

  function applyCreate(values) {
    const stages = storage.getStages();
    const project = schema.createProject({
      title: values.title,
      clientName: values.clientName,
      type: values.type,
      sessionDate: values.sessionDate,
      notes: values.notes,
      currentStage: stages.length ? stages[0].key : undefined,
      status: PROJECT_STATUS.ACTIVE,
      tasks: tasksFromTemplates(stages),
    });
    storage.put('projects', project);

    // A brand-new project is active with no shoot date, so make sure the user
    // can actually see it after creating it.
    if (view.scope !== 'active' && view.scope !== 'all') view.scope = 'active';
    if (controls.scope) controls.scope.input.value = view.scope;
    if (view.stage !== 'all' && view.stage !== project.currentStage) {
      view.stage = 'all';
      if (controls.stage) controls.stage.input.value = 'all';
    }

    flagAndRender(project.id);
    C.Toast.show({ variant: 'success', title: 'Project created', message: project.title });
  }

  function applyEdit(project, values) {
    const record = storage.get('projects', project.id);
    if (!record) return;
    record.title = values.title;
    record.clientName = values.clientName;
    record.type = values.type;
    record.sessionDate = values.sessionDate;
    record.notes = values.notes;
    storage.put('projects', record);
    flagAndRender(record.id);
    C.Toast.show({ variant: 'success', title: 'Changes saved', message: record.title });
  }

  /**
   * Duplicate a project as a starting point for a similar job: details and the
   * checklist come across, progress and dates are reset. (UX-Spec roadmap calls
   * this "duplicate as template".)
   */
  function duplicateProject(project) {
    const stages = storage.getStages();
    const copy = schema.createProject({
      title: `${project.title} (copy)`,
      clientName: project.clientName,
      clientEmail: project.clientEmail,
      clientPhone: project.clientPhone,
      type: project.type,
      typeLabel: project.typeLabel,
      location: project.location,
      amount: project.amount,
      currency: project.currency,
      deliverables: project.deliverables,
      notes: project.notes,
      // A duplicate is a fresh job: back to the first stage, no dates, no progress.
      currentStage: stages.length ? stages[0].key : undefined,
      status: PROJECT_STATUS.ACTIVE,
      sessionDate: null,
      deliveryDeadline: null,
      tasks: project.tasks.map((task, index) =>
        schema.createTask({
          stage: task.stage,
          label: task.label,
          custom: task.custom,
          order: task.order != null ? task.order : index,
          done: false,
        })
      ),
      isSample: false,
    });
    storage.put('projects', copy);
    flagAndRender(copy.id);
    C.Toast.show({
      variant: 'success',
      title: 'Project duplicated',
      message: `${copy.title} — dates and progress were reset.`,
    });
  }

  function setArchived(project, archived) {
    const record = storage.get('projects', project.id);
    if (!record) return;
    record.status = archived ? PROJECT_STATUS.ARCHIVED : PROJECT_STATUS.ACTIVE;
    storage.put('projects', record);
    renderResults();
    C.Toast.show({
      variant: 'info',
      title: archived ? 'Project archived' : 'Project restored',
      message: record.title,
      action: {
        label: 'Undo',
        onClick: () => setArchived(record, !archived),
      },
    });
  }

  /** Soft delete: stamp `deletedAt` so the record survives in storage/backups. */
  function applyDelete(project) {
    const record = storage.get('projects', project.id);
    if (!record) return;
    record.deletedAt = new Date().toISOString();
    storage.put('projects', record);
    renderResults();
    C.Toast.show({
      variant: 'info',
      title: 'Project deleted',
      message: record.title,
      duration: 8000,
      action: {
        label: 'Undo',
        onClick: () => {
          record.deletedAt = null;
          storage.put('projects', record);
          flagAndRender(record.id);
          C.Toast.show({ variant: 'success', title: 'Project restored', message: record.title });
        },
      },
    });
  }

  function confirmDelete(project) {
    const cancelButton = C.Button.create({
      label: 'Cancel',
      variant: 'ghost',
      onClick: () => modal.close(),
    });
    const deleteButton = C.Button.create({
      label: 'Delete project',
      variant: 'destructive',
      icon: 'trash',
      onClick: () => {
        modal.close();
        applyDelete(project);
      },
    });

    const modal = C.Modal.create({
      title: 'Delete this project?',
      size: 'sm',
      body: dom.el('div', { class: 'confirm-body' }, [
        dom.el('p', { text: `“${project.title}” will be removed from your project list.` }),
        dom.el('p', {
          class: 'confirm-body__note',
          text:
            'Nothing is erased: the project stays in your data and in any backup, so it ' +
            'can be brought back. To hide a project you may want again, archive it instead.',
        }),
      ]),
      footer: [cancelButton, deleteButton],
    });

    modal.open();
    // Put the keyboard on the safe action, so Enter cancels rather than deletes
    // (UX-Spec §4.15).
    cancelButton.focus();
  }

  /* ======================================================================= */
  /* Toolbar (built once)                                                    */
  /* ======================================================================= */

  /** Long-lived toolbar controls, so filters can be reset without a rebuild. */
  const controls = { search: null, stage: null, scope: null, sort: null };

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
    return dom.el('div', { class: 'view-toggle', attrs: { role: 'group', 'aria-label': 'Layout' } }, [
      gridButton,
      listButton,
    ]);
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

  function buildToolbar() {
    const stages = storage.getStages();

    controls.search = C.SearchInput.create({
      placeholder: 'Search projects, clients, notes',
      ariaLabel: 'Search projects',
      className: 'projects__search',
      onInput: (event) => {
        view.query = event.target.value;
        renderResults();
      },
    });

    controls.scope = toolbarSelect(
      'Show projects',
      SCOPES,
      view.scope,
      (value) => {
        view.scope = value;
        renderResults();
      }
    );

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
        onClick: () => openProjectModal(null),
      }),
    ]);
  }

  /* ======================================================================= */
  /* Render & mount                                                          */
  /* ======================================================================= */

  function summaryText(shown, total) {
    if (!total) return '';
    const scope = SCOPES.filter((entry) => entry.value === view.scope)[0];
    const scopeLabel = scope ? scope.label.toLowerCase() : 'projects';
    if (shown === total) {
      return `${shown} ${shown === 1 ? 'project' : 'projects'}`;
    }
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

  /**
   * Build the module into a container (the Projects page body).
   * @param {HTMLElement} container
   */
  function mount(container) {
    if (!container) return;
    dom.clear(container);

    summaryEl = dom.el('p', { class: 'projects__summary', attrs: { 'aria-live': 'polite' } });
    resultsEl = dom.el('div', { class: 'projects__results' });

    container.append(
      dom.el('div', { class: 'projects' }, [buildToolbar(), summaryEl, resultsEl])
    );
    renderResults();
  }

  StudioOS.modules = StudioOS.modules || {};
  StudioOS.modules.projects = { mount, render: renderResults };
})((window.StudioOS = window.StudioOS || {}));
