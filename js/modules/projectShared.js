/**
 * StudioOS — Shared project helpers and actions
 * ============================================================================
 * The pieces that BOTH project views need: the list (js/modules/projects.js) and
 * the workspace (js/modules/projectWorkspace.js).
 *
 * WHY THIS FILE EXISTS
 *   Phase 5A put the create/edit form and the duplicate/archive/delete actions
 *   inside the list module, because only the list needed them. The workspace now
 *   needs exactly the same behaviour, so they live here instead of being copied.
 *   Nothing was made generic "just in case" — every export below is used by two
 *   callers today.
 *
 * Each action performs its storage write, shows its toast, and then calls the
 * caller's callback so the caller can re-render whatever view it owns. The
 * actions know nothing about how either view is drawn.
 *
 * Public API: StudioOS.projectShared
 *   Display helpers : stageFor · typeLabel · stageBadge · statusBadge · progressOf
 *   Rendering       : buildCard (list, workspace-adjacent views, Dashboard)
 *   Tokens          : tokensFor
 *   Data helper     : tasksFromTemplates
 *   Actions         : openForm · duplicate · setArchived · confirmDelete
 *
 * @see docs/UX-Spec.md §5.3, §5.4
 * @see docs/PRD.md FR-11…FR-18
 */
(function (StudioOS) {
  'use strict';

  const { dom, storage, schema, constants, utils } = StudioOS;
  const C = StudioOS.components;
  const { PROJECT_STATUS, PROJECT_TYPES } = constants;

  /** A shoot or deadline within this many days counts as "soon". */
  const SOON_DAYS = 7;

  /* ======================================================================= */
  /* Display helpers                                                         */
  /* ======================================================================= */

  /** The stage record for a key, with a safe fallback for unknown keys. */
  function stageFor(stageKey, stages) {
    const match = (stages || []).filter((stage) => stage.key === stageKey);
    return match.length ? match[0] : { key: stageKey, name: stageKey, order: 0 };
  }

  /** Human label for a project's shoot type (honouring the "other" escape hatch). */
  function typeLabel(project) {
    if (project.type === 'other' && project.typeLabel) return project.typeLabel;
    const match = PROJECT_TYPES.filter((type) => type.key === project.type);
    return match.length ? match[0].name : project.type;
  }

  /** Task completion for a project. Pure read — no workflow rules applied. */
  function progressOf(project, stages) {
    return schema.computeProgress(project, stages);
  }

  /** Stage badge whose dot carries the stage's identity colour. */
  function stageBadge(project, stages) {
    const stage = stageFor(project.currentStage, stages);
    const badge = C.Badge.create({ label: stage.name, variant: 'neutral', dot: true });
    badge.classList.add('stage-badge');
    badge.setAttribute('data-stage-order', String(stage.order));
    return badge;
  }

  /**
   * The single most important status signal, so a card or header stays calm.
   * Priority: lifecycle status → overdue delivery → imminent shoot → due soon.
   * @returns {HTMLElement|null}
   */
  function statusBadge(project) {
    if (project.status === PROJECT_STATUS.COMPLETED) {
      return C.Badge.create({ label: 'Completed', variant: 'success', icon: 'check' });
    }
    if (project.status === PROJECT_STATUS.ARCHIVED) {
      return C.Badge.create({ label: 'Archived', variant: 'neutral', icon: 'archive' });
    }
    if (project.status === PROJECT_STATUS.CANCELLED) {
      return C.Badge.create({ label: 'Cancelled', variant: 'neutral' });
    }

    const deliveryDays = utils.daysUntil(project.deliveryDeadline);
    if (deliveryDays != null && deliveryDays < 0) {
      return C.Badge.create({ label: 'Delivery overdue', variant: 'error' });
    }

    const shootDays = utils.daysUntil(project.sessionDate);
    if (shootDays === 0) return C.Badge.create({ label: 'Shoot today', variant: 'warning' });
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

  /* ======================================================================= */
  /* Prompt tokens                                                           */
  /* ======================================================================= */

  /**
   * Values for the placeholders a prompt may contain, for one project.
   *
   * Several spellings map to the same value on purpose: the bundled prompts use
   * camelCase (`{{clientName}}`) while people naturally write snake_case
   * (`{{client_name}}`). Both resolve, so neither the shipped library nor a
   * user's own wording has to change. Matching is case-insensitive
   * (see utils.applyTokens), and anything unrecognised is left untouched.
   *
   * @param {Object} project
   * @param {Array} [stages]
   * @returns {Object} token name → value
   */
  function tokensFor(project, stages) {
    const profile = storage.getStudioProfile();
    const stage = stageFor(project.currentStage, stages || storage.getStages());
    const shootDate = project.sessionDate
      ? utils.formatDate(project.sessionDate, { day: 'numeric', month: 'long', year: 'numeric' })
      : '';
    const deliveryDate = project.deliveryDeadline
      ? utils.formatDate(project.deliveryDeadline, { day: 'numeric', month: 'long', year: 'numeric' })
      : '';

    const values = {
      clientName: project.clientName,
      projectTitle: project.title,
      projectName: project.title,
      sessionDate: shootDate,
      shootDate: shootDate,
      deliveryDate: deliveryDate,
      projectType: typeLabel(project),
      location: project.location,
      studioName: profile.studioName,
      ownerName: profile.ownerName,
      stageName: stage.name,
    };

    // snake_case aliases for the same values.
    values.client_name = values.clientName;
    values.project_title = values.projectTitle;
    values.project_name = values.projectName;
    values.session_date = values.sessionDate;
    values.shoot_date = values.shootDate;
    values.delivery_date = values.deliveryDate;
    values.project_type = values.projectType;
    values.studio_name = values.studioName;
    values.owner_name = values.ownerName;
    values.stage_name = values.stageName;

    return values;
  }

  /* ======================================================================= */
  /* Project card                                                            */
  /* ======================================================================= */

  /*
   * The card moved here in Phase 9, when the Dashboard became a third view
   * needing it (the list and the Dashboard's "recent projects" row). Opening is
   * always a router.navigate, so every card in the app produces a real URL and
   * a real history entry — no view calls a renderer directly.
   */

  const CARD_DATE_OPTS = { weekday: 'short', day: 'numeric', month: 'short', year: 'numeric' };

  function cardDate(value) {
    return utils.formatDate(value, CARD_DATE_OPTS) || '—';
  }

  function metaItem(iconName, text, title) {
    return dom.el(
      'span',
      { class: 'project-card__meta-item', attrs: { title: title || null } },
      [
        dom.el('span', { html: StudioOS.icons.get(iconName, { size: 14 }) }),
        dom.el('span', { text }),
      ]
    );
  }

  /**
   * Quick actions. Each stops propagation so acting on a card never also opens
   * it. Icon-only buttons carry both aria-label and title.
   * @param {Object} project
   * @param {Object} cb { onChanged(), onFlag(id) }
   */
  function buildCardActions(project, cb) {
    const isArchived = project.status === PROJECT_STATUS.ARCHIVED;
    const changed = typeof cb.onChanged === 'function' ? cb.onChanged : utils.noop;
    const flag = typeof cb.onFlag === 'function' ? cb.onFlag : changed;

    const buttons = [
      C.IconButton.create({
        icon: 'edit',
        ariaLabel: `Edit ${project.title}`,
        size: 'sm',
        onClick: (event) => {
          event.stopPropagation();
          openForm(project, { onSaved: (saved) => flag(saved.id) });
        },
      }),
      C.IconButton.create({
        icon: 'copy',
        ariaLabel: `Duplicate ${project.title}`,
        size: 'sm',
        onClick: (event) => {
          event.stopPropagation();
          duplicate(project, { onDone: (copy) => flag(copy.id) });
        },
      }),
      C.IconButton.create({
        icon: isArchived ? 'restore' : 'archive',
        ariaLabel: `${isArchived ? 'Restore' : 'Archive'} ${project.title}`,
        size: 'sm',
        onClick: (event) => {
          event.stopPropagation();
          setArchived(project, !isArchived, { onDone: changed });
        },
      }),
      C.IconButton.create({
        icon: 'trash',
        ariaLabel: `Delete ${project.title}`,
        size: 'sm',
        className: 'icon-btn--danger',
        onClick: (event) => {
          event.stopPropagation();
          confirmDelete(project, {
            onDeleted: changed,
            onRestored: (record) => flag(record.id),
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
  function buildCardParts(project, stages, options) {
    const progress = progressOf(project, stages);

    const heading = dom.el('div', { class: 'project-card__heading' }, [
      dom.el('h3', { class: 'project-card__title', text: project.title }),
      dom.el('p', {
        class: 'project-card__client',
        text: project.clientName
          ? `${project.clientName} · ${typeLabel(project)}`
          : typeLabel(project),
      }),
    ]);

    const badges = dom.el(
      'div',
      { class: 'project-card__badges' },
      [stageBadge(project, stages), statusBadge(project)].filter(Boolean)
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

    return {
      heading,
      badges,
      progressBlock,
      meta,
      actions: options.actions === false ? null : buildCardActions(project, options),
    };
  }

  /**
   * One project card.
   * @param {Object} project
   * @param {Array} stages
   * @param {Object} [options]
   *   layout='grid'|'list' · flagged=false · actions=true (false on the
   *   Dashboard, which is a read-only overview) · onChanged() · onFlag(id)
   */
  function buildCard(project, stages, options) {
    const o = options || {};
    const parts = buildCardParts(project, stages, o);
    const classes = ['project-card'];
    if (o.layout === 'list') classes.push('project-card--list');
    if (project.status !== PROJECT_STATUS.ACTIVE) classes.push('is-inactive');
    if (o.flagged) classes.push('is-flagged');

    const open = () => StudioOS.router.navigate('projects', { projectId: project.id });

    const children =
      o.layout === 'list'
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
            open();
          },
          keydown: (event) => {
            if (event.key !== 'Enter' && event.key !== ' ') return;
            // Let the action buttons handle their own keys.
            if (event.target !== card) return;
            event.preventDefault();
            open();
          },
        },
      },
      children.filter(Boolean)
    );

    return card;
  }

  /* ======================================================================= */
  /* Data helper                                                             */
  /* ======================================================================= */

  /**
   * Instantiate a project's checklist from the stage templates, so its progress
   * is meaningful from creation (PRD FR-20). Copies template labels only; it
   * applies no workflow rules.
   *
   * Templates are read live from storage every time a project is created, so a
   * new project always inherits the CURRENT templates. Templates switched off in
   * the Workflow module are skipped. Existing projects are never touched.
   */
  function tasksFromTemplates(stages) {
    const tasks = [];
    (stages || []).forEach((stage) => {
      (stage.defaultTasks || [])
        .filter((template) => template.enabled !== false)
        .forEach((template, index) => {
          tasks.push(
            schema.createTask({ stage: stage.key, label: template.label, order: index, done: false })
          );
        });
    });
    return tasks;
  }

  /* ======================================================================= */
  /* Actions                                                                 */
  /* ======================================================================= */

  /**
   * Open the create/edit form. Passing a project edits it; passing null creates
   * one. One modal serves both so the fields can never drift apart.
   *
   * @param {Object|null} project
   * @param {Object} [callbacks] { onSaved(project, isNew) }
   */
  function openForm(project, callbacks) {
    const cb = callbacks || {};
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
      submitButton.setDisabled(!nameField.getValue().trim());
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
      const saved = isEdit ? applyEdit(project, values) : applyCreate(values);
      if (saved && typeof cb.onSaved === 'function') cb.onSaved(saved, !isEdit);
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
    C.Toast.show({ variant: 'success', title: 'Project created', message: project.title });
    return project;
  }

  function applyEdit(project, values) {
    const record = storage.get('projects', project.id);
    if (!record) return null;
    record.title = values.title;
    record.clientName = values.clientName;
    record.type = values.type;
    record.sessionDate = values.sessionDate;
    record.notes = values.notes;
    storage.put('projects', record);
    C.Toast.show({ variant: 'success', title: 'Changes saved', message: record.title });
    return record;
  }

  /**
   * Duplicate a project as a starting point for a similar job: details and the
   * checklist come across, dates and progress are reset.
   * @param {Object} project
   * @param {Object} [callbacks] { onDone(copy) }
   */
  function duplicate(project, callbacks) {
    const cb = callbacks || {};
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
      // A duplicate is a fresh job: first stage, no dates, no progress.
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
    C.Toast.show({
      variant: 'success',
      title: 'Project duplicated',
      message: `${copy.title} — dates and progress were reset.`,
    });
    if (typeof cb.onDone === 'function') cb.onDone(copy);
    return copy;
  }

  /**
   * Archive or restore a project.
   * @param {Object} project
   * @param {boolean} archived
   * @param {Object} [callbacks] { onDone(record) }
   */
  function setArchived(project, archived, callbacks) {
    const cb = callbacks || {};
    const record = storage.get('projects', project.id);
    if (!record) return null;
    record.status = archived ? PROJECT_STATUS.ARCHIVED : PROJECT_STATUS.ACTIVE;
    storage.put('projects', record);
    if (typeof cb.onDone === 'function') cb.onDone(record);
    C.Toast.show({
      variant: 'info',
      title: archived ? 'Project archived' : 'Project restored',
      message: record.title,
      action: { label: 'Undo', onClick: () => setArchived(record, !archived, callbacks) },
    });
    return record;
  }

  /**
   * Soft delete: stamp `deletedAt` so the record survives in storage and in
   * backups while disappearing from every view.
   */
  function applyDelete(project, callbacks) {
    const cb = callbacks || {};
    const record = storage.get('projects', project.id);
    if (!record) return;
    record.deletedAt = new Date().toISOString();
    storage.put('projects', record);
    if (typeof cb.onDeleted === 'function') cb.onDeleted(record);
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
          C.Toast.show({ variant: 'success', title: 'Project restored', message: record.title });
          if (typeof cb.onRestored === 'function') cb.onRestored(record);
        },
      },
    });
  }

  /**
   * Ask before deleting (PRD FR-41), then soft delete.
   * @param {Object} project
   * @param {Object} [callbacks] { onDeleted(record), onRestored(record) }
   */
  function confirmDelete(project, callbacks) {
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
        applyDelete(project, callbacks);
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
    // Put the keyboard on the safe action, so Enter cancels rather than deletes.
    cancelButton.focus();
  }

  StudioOS.projectShared = {
    SOON_DAYS,
    stageFor,
    typeLabel,
    progressOf,
    buildCard,
    stageBadge,
    statusBadge,
    tokensFor,
    tasksFromTemplates,
    openForm,
    duplicate,
    setArchived,
    confirmDelete,
  };
})((window.StudioOS = window.StudioOS || {}));
