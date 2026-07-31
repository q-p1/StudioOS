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
 *                     isSample · sampleBadge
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
   * True only for the demo content StudioOS ships with. The check is strict on
   * purpose: `isSample` is a boolean in the schema, so anything else — missing,
   * null, a stray truthy value from a hand-edited file — is treated as the
   * customer's own work. A real project must never be labelled Sample.
   * @param {Object} project
   * @returns {boolean}
   */
  function isSample(project) {
    return !!project && project.isSample === true;
  }

  /**
   * The "Sample" marker, or null for a real project. Shown wherever a project
   * is named — the list, the Dashboard and the workspace header — so bundled
   * example content can never be mistaken for a real booking.
   * @param {Object} project
   * @returns {HTMLElement|null}
   */
  function sampleBadge(project) {
    if (!isSample(project)) return null;
    const badge = C.Badge.create({ label: 'Sample', variant: 'info', icon: 'info' });
    badge.classList.add('sample-badge');
    badge.setAttribute('title', 'Example project included with StudioOS — not one of your own');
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
      clientEmail: project.clientEmail,
      clientPhone: project.clientPhone,
      projectTitle: project.title,
      projectName: project.title,
      sessionDate: shootDate,
      shootDate: shootDate,
      deliveryDate: deliveryDate,
      deliveryDeadline: deliveryDate,
      projectType: typeLabel(project),
      typeLabel: project.typeLabel,
      location: project.location,
      amount: project.amount == null ? '' : String(project.amount),
      projectAmount: project.amount == null ? '' : String(project.amount),
      currency: project.currency,
      deliverables: project.deliverables,
      notes: project.notes,
      projectNotes: project.notes,
      studioName: profile.studioName,
      ownerName: profile.ownerName,
      stageName: stage.name,
    };

    // snake_case aliases for the same values.
    values.client_name = values.clientName;
    values.client_email = values.clientEmail;
    values.client_phone = values.clientPhone;
    values.project_title = values.projectTitle;
    values.project_name = values.projectName;
    values.session_date = values.sessionDate;
    values.shoot_date = values.shootDate;
    values.delivery_date = values.deliveryDate;
    values.delivery_deadline = values.deliveryDeadline;
    values.project_type = values.projectType;
    values.type_label = values.typeLabel;
    values.project_amount = values.projectAmount;
    values.project_notes = values.projectNotes;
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

  /**
   * The card's ONE primary control: a real button carrying the project title.
   *
   * WHY THE TITLE AND NOT THE CARD (AUD-P1-10). The card used to be
   * `role="button"` while containing the Edit/Duplicate/Archive/Delete buttons —
   * an interactive element inside an interactive element, which is invalid and
   * leaves a screen reader unable to reach the actions from the card. The card is
   * now an inert container, and this is the only thing that opens the project.
   *
   * The accessible name starts with the visible title, so it satisfies "label in
   * name" while still saying what activating it does.
   */
  function buildOpenControl(project) {
    const button = dom.el('button', {
      class: 'project-card__open',
      type: 'button',
      text: project.title,
      attrs: {
        // The title is the visible label; the badges are not part of this
        // control's content, so "sample" is said here or it is never announced.
        'aria-label': isSample(project)
          ? `${project.title}, sample project — open project`
          : `${project.title} — open project`,
      },
      on: {
        click: () => StudioOS.router.navigate('projects', { projectId: project.id }),
      },
    });
    return button;
  }

  /** The reusable pieces of a card, arranged differently per layout. */
  function buildCardParts(project, stages, options) {
    const progress = progressOf(project, stages);

    const heading = dom.el('div', { class: 'project-card__heading' }, [
      // h2, not h3: project cards render only in the Projects list, whose one
      // heading above them is the page h1. An h3 there skipped a level for
      // screen-reader users navigating by heading. The tag carries no styling
      // — reset.css makes every heading inherit its size and weight — so the
      // card looks and behaves exactly as before.
      dom.el('h2', { class: 'project-card__title' }, [buildOpenControl(project)]),
      dom.el('p', {
        class: 'project-card__client',
        text: project.clientName
          ? `${project.clientName} · ${typeLabel(project)}`
          : typeLabel(project),
      }),
    ]);

    // Sample comes first: what a card IS matters before where it has reached.
    const badges = dom.el(
      'div',
      { class: 'project-card__badges' },
      [sampleBadge(project), stageBadge(project, stages), statusBadge(project)].filter(Boolean)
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
        // No role and no tabindex: the card is a plain container, so the title
        // button and the four action buttons are five independent siblings in the
        // accessibility tree rather than buttons nested inside a button.
        //
        // Clicking the card surface still opens the project. That is a
        // convenience for the mouse only — it adds no semantics and no tab stop,
        // and the keyboard path is the real button in the heading, so nothing
        // here is reachable only by pointer.
        on: {
          click: (event) => {
            if (event.target.closest('.project-card__actions')) return;
            // The title button fires its own handler; don't open twice.
            if (event.target.closest('.project-card__open')) return;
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
    const settings = storage.getSettings();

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
    const emailField = C.Input.create({
      label: 'Client email',
      type: 'email',
      value: isEdit ? project.clientEmail : '',
      placeholder: 'ava@example.com',
    });
    const phoneField = C.Input.create({
      label: 'Client phone',
      type: 'tel',
      value: isEdit ? project.clientPhone : '',
      placeholder: '+1 555 010 2040',
    });
    const typeField = C.Input.create({
      label: 'Shoot type',
      type: 'select',
      value: isEdit ? project.type : settings.defaultProjectType,
      options: PROJECT_TYPES.map((type) => ({ value: type.key, label: type.name })),
    });
    const typeLabelField = C.Input.create({
      label: 'Custom type label',
      value: isEdit ? project.typeLabel : '',
      placeholder: 'Editorial, newborn, interiors…',
      helperText: 'Used in place of “Other” throughout StudioOS.',
    });
    const sessionDateField = C.Input.create({
      label: 'Session date',
      type: 'date',
      value: isEdit && project.sessionDate ? project.sessionDate : '',
      helperText: 'Optional.',
    });
    const deliveryField = C.Input.create({
      label: 'Delivery deadline',
      type: 'date',
      value: isEdit && project.deliveryDeadline ? project.deliveryDeadline : '',
      helperText: 'Feeds the Dashboard attention area.',
    });
    const locationField = C.Input.create({
      label: 'Location',
      value: isEdit ? project.location : '',
      placeholder: 'Napa, CA',
    });
    const amountField = C.Input.create({
      label: 'Amount',
      type: 'number',
      value: isEdit && project.amount != null ? String(project.amount) : '',
      placeholder: '4200',
      helperText: 'Tracking only; no invoicing or calculations.',
    });
    amountField.input.setAttribute('step', '0.01');

    const currencyField = C.Input.create({
      label: 'Currency',
      value:
        (isEdit && project.currency) ||
        settings.currency ||
        'USD',
      placeholder: 'USD',
      helperText: 'Three-letter currency code.',
    });
    currencyField.input.setAttribute('maxlength', '3');
    currencyField.input.setAttribute('autocapitalize', 'characters');

    const deliverablesField = C.Input.create({
      label: 'Deliverables',
      type: 'textarea',
      rows: 3,
      value: isEdit ? project.deliverables : '',
      placeholder: '500 edited images, online gallery, 1 album…',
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

    function syncTypeLabel() {
      const isOther = typeField.getValue() === 'other';
      typeLabelField.hidden = !isOther;
      typeLabelField.input.disabled = !isOther;
    }

    /**
     * Title is the only required business field. Typed optional values are
     * checked before they can reach the schema so NaN or malformed currency
     * values never enter a customer workspace.
     */
    function validate(showErrors) {
      const title = nameField.getValue().trim();
      const email = emailField.getValue().trim();
      const amount = amountField.getValue().trim();
      const currency = currencyField.getValue().trim();
      const emailInvalid =
        !!email &&
        typeof emailField.input.checkValidity === 'function' &&
        !emailField.input.checkValidity();
      const amountNumber = amount === '' ? null : Number(amount);
      const amountInvalid =
        (amount !== '' && !Number.isFinite(amountNumber)) ||
        !!(amountField.input.validity && amountField.input.validity.badInput);
      const currencyInvalid = !/^[A-Za-z]{3}$/.test(currency);

      if (showErrors || title) nameField.setError(title ? null : 'Give the project a name.');
      if (showErrors || email) {
        emailField.setError(emailInvalid ? 'Enter a valid email address.' : null);
      }
      if (showErrors || amount) {
        amountField.setError(amountInvalid ? 'Enter a valid amount.' : null);
      }
      if (showErrors || currency) {
        currencyField.setError(
          currencyInvalid ? 'Use a three-letter currency code, such as USD.' : null
        );
      }

      const valid = !!title && !emailInvalid && !amountInvalid && !currencyInvalid;
      submitButton.setDisabled(!valid);
      return valid;
    }

    function submit() {
      if (!validate(true)) {
        if (!nameField.getValue().trim()) {
          nameField.focus();
        } else if (
          emailField.getValue().trim() &&
          !emailField.input.checkValidity()
        ) {
          emailField.focus();
        } else if (
          amountField.getValue().trim() &&
          !Number.isFinite(Number(amountField.getValue()))
        ) {
          amountField.focus();
        } else {
          currencyField.focus();
        }
        return;
      }

      const amount = amountField.getValue().trim();
      const values = {
        title: nameField.getValue().trim(),
        clientName: clientField.getValue().trim(),
        clientEmail: emailField.getValue().trim(),
        clientPhone: phoneField.getValue().trim(),
        type: typeField.getValue(),
        typeLabel:
          typeField.getValue() === 'other' ? typeLabelField.getValue().trim() : '',
        sessionDate: sessionDateField.getValue() || null,
        deliveryDeadline: deliveryField.getValue() || null,
        location: locationField.getValue().trim(),
        amount: amount === '' ? null : Number(amount),
        currency: currencyField.getValue().trim().toUpperCase(),
        deliverables: deliverablesField.getValue(),
        notes: notesField.getValue(),
      };
      modal.close();
      const saved = isEdit ? applyEdit(project, values) : applyCreate(values);
      if (saved && typeof cb.onSaved === 'function') cb.onSaved(saved, !isEdit);
    }

    [
      nameField,
      emailField,
      amountField,
      currencyField,
    ].forEach((field) => {
      field.input.addEventListener('input', () => validate(false));
    });
    typeField.input.addEventListener('change', () => {
      syncTypeLabel();
      validate(false);
    });

    nameField.input.addEventListener('input', () => {
      if (!nameField.getValue().trim()) {
        nameField.setError(null);
      }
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
        dom.el('div', { class: 'project-form__row' }, [clientField, typeField]),
        typeLabelField,
        dom.el('div', { class: 'project-form__row' }, [emailField, phoneField]),
        dom.el('div', { class: 'project-form__row' }, [
          sessionDateField,
          deliveryField,
        ]),
        locationField,
        dom.el('div', { class: 'project-form__row' }, [amountField, currencyField]),
        deliverablesField,
        notesField,
      ]
    );

    const modal = C.Modal.create({
      title: isEdit ? 'Edit project' : 'New project',
      size: 'lg',
      body: form,
      footer: [cancelButton, submitButton],
    });

    syncTypeLabel();
    modal.open();
    validate(false);
    nameField.focus();
  }

  function applyCreate(values) {
    const stages = storage.getStages();
    const project = schema.createProject({
      title: values.title,
      clientName: values.clientName,
      clientEmail: values.clientEmail,
      clientPhone: values.clientPhone,
      type: values.type,
      typeLabel: values.typeLabel,
      sessionDate: values.sessionDate,
      deliveryDeadline: values.deliveryDeadline,
      location: values.location,
      amount: values.amount,
      currency: values.currency,
      deliverables: values.deliverables,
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
    record.clientEmail = values.clientEmail;
    record.clientPhone = values.clientPhone;
    record.type = values.type;
    record.typeLabel = values.typeLabel;
    record.sessionDate = values.sessionDate;
    record.deliveryDeadline = values.deliveryDeadline;
    record.location = values.location;
    record.amount = values.amount;
    record.currency = values.currency;
    record.deliverables = values.deliverables;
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
    isSample,
    sampleBadge,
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
