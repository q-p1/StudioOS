/**
 * StudioOS — Workflow ▸ Pipeline
 * ============================================================================
 * The stage manager: the eight fixed stages, and the default task templates that
 * every NEW project inherits.
 *
 * WHAT CAN AND CANNOT CHANGE
 *   - A stage's `key` is its permanent identifier. Projects, tasks and prompts
 *     all reference it, so it is shown read-only and can never be edited.
 *   - A stage's NAME and DESCRIPTION can be edited (PRD FR-25, rename half).
 *   - Stage ORDER is fixed. The frozen PRD makes reordering a "Could" deferred to
 *     a later release (FR-25 / OQ-2: fixed stages in v1.0), so no reorder control
 *     is offered here.
 *   - A stage's COLOUR comes from the design system, keyed to its position. It is
 *     part of the visual language rather than user data.
 *
 * TEMPLATES vs LIVE PROJECTS — the distinction this screen must never blur:
 *   editing a template changes what FUTURE projects start with. Projects that
 *   already exist keep the tasks they were created with, always. Every write here
 *   touches `stages` only; `projects` is never modified.
 *
 * Public API: StudioOS.modules.workflowPipeline
 *   - build({ onChanged }) → HTMLElement
 *
 * @see docs/PRD.md FR-19, FR-23, FR-25, OQ-2
 * @see docs/UX-Spec.md §5.8 (Workflow — Pipeline)
 */
(function (StudioOS) {
  'use strict';

  const { dom, icons, storage, utils } = StudioOS;
  const C = StudioOS.components;

  /**
   * Build the pipeline panel.
   * @param {Object} [callbacks] { onChanged() } — fired after any write
   * @returns {HTMLElement}
   */
  function build(callbacks) {
    const cb = callbacks || {};
    const root = dom.el('div', { class: 'pipeline' });
    /** stage keys whose accordion is open, so a redraw keeps the user in place. */
    const openStages = Object.create(null);
    /** stage key → the summary's counts element, for in-place count updates. */
    const countEls = Object.create(null);

    /**
     * Write stages and redraw.
     *
     * Structural changes (add / edit / delete / reorder) rebuild the panel, so
     * they pass a selector for the control that should regain focus — otherwise
     * a keyboard user would be dropped back at the top of the page.
     *
     * @param {Array} stages
     * @param {string} [focusSelector]
     */
    function persist(stages, focusSelector) {
      storage.setStages(stages);
      if (typeof cb.onChanged === 'function') cb.onChanged();
      redraw();
      restoreFocus(focusSelector);
    }

    function restoreFocus(selector) {
      if (!selector) return;
      const target = root.querySelector(selector);
      if (!target) return;
      if (target.disabled) {
        // e.g. a task moved to the top: its "up" button is now disabled, so land
        // on something useful instead of nowhere.
        const fallback = target.closest('.template-row');
        const edit = fallback && fallback.querySelector('[data-action="edit"]');
        if (edit) edit.focus();
        return;
      }
      target.focus();
    }

    /** Selector helpers keep focus restoration readable at the call sites. */
    const sel = {
      templateAction: (templateId, action) =>
        `[data-template-id="${templateId}"][data-action="${action}"]`,
      stageAdd: (stageKey) => `[data-stage-add="${stageKey}"]`,
      stageEdit: (stageKey) => `[data-stage-edit="${stageKey}"]`,
    };

    /* --------------------------------------------------------------------- */
    /* Stage editing (name + description only)                               */
    /* --------------------------------------------------------------------- */

    function openStageEditor(stage) {
      const nameField = C.Input.create({
        label: 'Stage name',
        required: true,
        value: stage.name,
      });
      const descriptionField = C.Input.create({
        label: 'Description',
        type: 'textarea',
        rows: 3,
        value: stage.description,
        placeholder: 'What happens during this stage?',
        helperText: 'Shown on the stage card inside a project.',
      });
      const keyField = C.Input.create({
        label: 'Identifier',
        value: stage.key,
        disabled: true,
        helperText:
          'Permanent. Your projects, tasks and prompts all refer to this stage by ' +
          'its identifier, so it cannot be changed.',
      });

      const save = C.Button.create({
        label: 'Save stage',
        variant: 'primary',
        onClick: () => submit(),
      });
      const cancel = C.Button.create({
        label: 'Cancel',
        variant: 'ghost',
        onClick: () => modal.close(),
      });

      function validate() {
        save.setDisabled(!nameField.getValue().trim());
      }

      function submit() {
        const name = nameField.getValue().trim();
        if (!name) {
          nameField.setError('Give the stage a name.');
          nameField.focus();
          return;
        }
        const stages = storage.getStages();
        const target = stages.filter((entry) => entry.key === stage.key)[0];
        if (!target) return;
        target.name = name;
        target.description = descriptionField.getValue().trim();
        modal.close();
        persist(stages, sel.stageEdit(stage.key));
        C.Toast.show({ variant: 'success', title: 'Stage updated', message: target.name });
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
            keydown: (event) => {
              if ((event.metaKey || event.ctrlKey) && event.key === 'Enter') {
                event.preventDefault();
                submit();
              }
            },
          },
        },
        [nameField, descriptionField, keyField]
      );

      const modal = C.Modal.create({
        title: `Edit ${stage.name}`,
        body: form,
        footer: [cancel, save],
      });
      modal.open();
      validate();
      nameField.focus();
    }

    /* --------------------------------------------------------------------- */
    /* Task template editing                                                */
    /* --------------------------------------------------------------------- */

    function openTemplateEditor(stage, template) {
      const isEdit = !!template;
      const labelField = C.Input.create({
        label: 'Task',
        required: true,
        value: isEdit ? template.label : '',
        placeholder: 'Send the client prep guide',
        helperText: `Added to new projects in the ${stage.name} stage.`,
      });

      const save = C.Button.create({
        label: isEdit ? 'Save task' : 'Add task',
        variant: 'primary',
        onClick: () => submit(),
      });
      const cancel = C.Button.create({
        label: 'Cancel',
        variant: 'ghost',
        onClick: () => modal.close(),
      });

      function validate() {
        save.setDisabled(!labelField.getValue().trim());
      }

      function submit() {
        const label = labelField.getValue().trim();
        if (!label) {
          labelField.setError('Describe the task.');
          labelField.focus();
          return;
        }
        const stages = storage.getStages();
        const target = stages.filter((entry) => entry.key === stage.key)[0];
        if (!target) return;

        let focusSelector;
        if (isEdit) {
          const existing = target.defaultTasks.filter((t) => t.id === template.id)[0];
          if (existing) existing.label = label;
          focusSelector = sel.templateAction(template.id, 'edit');
        } else {
          target.defaultTasks.push({
            id: utils.generateId('tpl'),
            label,
            order: target.defaultTasks.length,
            enabled: true,
          });
          // Back to "Add default task" so several can be added in a row.
          focusSelector = sel.stageAdd(stage.key);
        }
        reindex(target);
        modal.close();
        openStages[stage.key] = true;
        persist(stages, focusSelector);
        C.Toast.show({
          variant: 'success',
          title: isEdit ? 'Task updated' : 'Task added',
          message: `${target.name} · applies to new projects`,
        });
      }

      labelField.input.addEventListener('input', () => {
        if (labelField.getValue().trim()) labelField.setError(null);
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
          },
        },
        [labelField]
      );

      const modal = C.Modal.create({
        title: isEdit ? 'Edit default task' : `Add a task to ${stage.name}`,
        size: 'sm',
        body: form,
        footer: [cancel, save],
      });
      modal.open();
      validate();
      labelField.focus();
    }

    /** Keep `order` matching array position after any structural change. */
    function reindex(stage) {
      stage.defaultTasks.forEach((task, index) => {
        task.order = index;
      });
    }

    function confirmTemplateDelete(stage, template) {
      const cancel = C.Button.create({
        label: 'Cancel',
        variant: 'ghost',
        onClick: () => modal.close(),
      });
      const remove = C.Button.create({
        label: 'Delete task',
        variant: 'destructive',
        icon: 'trash',
        onClick: () => {
          modal.close();
          deleteTemplate(stage, template);
        },
      });

      const modal = C.Modal.create({
        title: 'Delete this default task?',
        size: 'sm',
        body: dom.el('div', { class: 'confirm-body' }, [
          dom.el('p', { text: `“${template.label}” will be removed from ${stage.name}.` }),
          dom.el('p', {
            class: 'confirm-body__note',
            text:
              'Only new projects are affected. Projects you already have keep this ' +
              'task exactly as it is.',
          }),
        ]),
        footer: [cancel, remove],
      });
      modal.open();
      cancel.focus();
    }

    function deleteTemplate(stage, template) {
      const stages = storage.getStages();
      const target = stages.filter((entry) => entry.key === stage.key)[0];
      if (!target) return;
      const index = target.defaultTasks.map((t) => t.id).indexOf(template.id);
      if (index === -1) return;
      const removed = target.defaultTasks.splice(index, 1)[0];
      reindex(target);
      openStages[stage.key] = true;
      // The deleted row is gone, so land on "Add default task" for that stage.
      persist(stages, sel.stageAdd(stage.key));

      C.Toast.show({
        variant: 'info',
        title: 'Default task deleted',
        message: removed.label,
        action: {
          label: 'Undo',
          onClick: () => {
            const undoStages = storage.getStages();
            const undoTarget = undoStages.filter((entry) => entry.key === stage.key)[0];
            if (!undoTarget) return;
            undoTarget.defaultTasks.splice(index, 0, removed);
            reindex(undoTarget);
            persist(undoStages, sel.templateAction(removed.id, 'edit'));
            C.Toast.show({ variant: 'success', title: 'Task restored', message: removed.label });
          },
        },
      });
    }

    function moveTemplate(stage, template, offset) {
      const stages = storage.getStages();
      const target = stages.filter((entry) => entry.key === stage.key)[0];
      if (!target) return;
      const index = target.defaultTasks.map((t) => t.id).indexOf(template.id);
      const nextIndex = index + offset;
      if (index === -1 || nextIndex < 0 || nextIndex >= target.defaultTasks.length) return;
      const [moved] = target.defaultTasks.splice(index, 1);
      target.defaultTasks.splice(nextIndex, 0, moved);
      reindex(target);
      openStages[stage.key] = true;
      // Keep the pressed button under the cursor/keyboard so a task can be moved
      // several positions without hunting for the control again.
      persist(stages, sel.templateAction(template.id, offset < 0 ? 'up' : 'down'));
    }

    /**
     * Turn a template on or off. Updated IN PLACE rather than redrawing, so the
     * checkbox keeps keyboard focus — the same treatment project tasks get.
     */
    function setTemplateEnabled(stage, template, enabled, row) {
      const stages = storage.getStages();
      const target = stages.filter((entry) => entry.key === stage.key)[0];
      if (!target) return;
      const existing = target.defaultTasks.filter((t) => t.id === template.id)[0];
      if (!existing) return;

      existing.enabled = enabled;
      template.enabled = enabled;
      storage.setStages(stages);
      if (typeof cb.onChanged === 'function') cb.onChanged();

      row.classList.toggle('is-off', !enabled);
      const badge = row.querySelector('.template-row__off');
      if (badge) badge.hidden = enabled;
      syncStageCounts(stage.key);
    }

    /** Refresh one stage summary's counts without rebuilding anything. */
    function syncStageCounts(stageKey) {
      const host = countEls[stageKey];
      if (!host) return;
      const stage = storage.getStages().filter((entry) => entry.key === stageKey)[0];
      if (!stage) return;
      const total = stage.defaultTasks.length;
      const active = stage.defaultTasks.filter((t) => t.enabled !== false).length;
      const prompts = storage.getPrompts().filter((p) => p.stageKey === stageKey).length;
      dom.clear(host);
      host.append(
        dom.el('span', { text: `Stage ${stage.order}` }),
        dom.el('span', { text: `${active} of ${total} ${total === 1 ? 'task' : 'tasks'}` }),
        dom.el('span', { text: `${prompts} ${prompts === 1 ? 'prompt' : 'prompts'}` })
      );
    }

    /* --------------------------------------------------------------------- */
    /* Rendering                                                            */
    /* --------------------------------------------------------------------- */

    function buildTemplateRow(stage, template, index, total) {
      const isOff = template.enabled === false;

      const toggle = C.Checkbox.create({
        checked: !isOff,
        onChange: (checked) => setTemplateEnabled(stage, template, checked, row),
      });
      toggle.input.setAttribute(
        'aria-label',
        `Include “${template.label}” in new projects`
      );

      const actions = [
        { icon: 'chevronUp', action: 'up', label: `Move “${template.label}” up`, disabled: index === 0, run: () => moveTemplate(stage, template, -1) },
        { icon: 'chevronDown', action: 'down', label: `Move “${template.label}” down`, disabled: index === total - 1, run: () => moveTemplate(stage, template, 1) },
        { icon: 'edit', action: 'edit', label: `Edit “${template.label}”`, run: () => openTemplateEditor(stage, template) },
        { icon: 'trash', action: 'delete', label: `Delete “${template.label}”`, danger: true, run: () => confirmTemplateDelete(stage, template) },
      ].map((spec) => {
        const button = C.IconButton.create({
          icon: spec.icon,
          ariaLabel: spec.label,
          size: 'sm',
          disabled: !!spec.disabled,
          className: spec.danger ? 'icon-btn--danger' : '',
          onClick: spec.run,
        });
        button.setAttribute('title', spec.label);
        // Stable hooks so focus can be restored after a redraw.
        button.dataset.templateId = template.id;
        button.dataset.action = spec.action;
        return button;
      });

      // The "Off" badge is always present and simply hidden, so toggling can
      // update it without rebuilding the row.
      const offBadge = C.Badge.create({ label: 'Off', variant: 'neutral' });
      offBadge.classList.add('template-row__off');
      offBadge.hidden = !isOff;

      const row = dom.el('div', { class: `template-row${isOff ? ' is-off' : ''}` }, [
        toggle,
        dom.el('span', { class: 'template-row__label', text: template.label }),
        offBadge,
        dom.el('div', { class: 'template-row__actions' }, actions),
      ]);
      return row;
    }

    function buildStage(stage, promptCount) {
      const templates = stage.defaultTasks.slice().sort((a, b) => (a.order || 0) - (b.order || 0));
      const activeCount = templates.filter((t) => t.enabled !== false).length;

      const countsEl = dom.el('span', { class: 'stage-panel__counts' }, [
        dom.el('span', { text: `Stage ${stage.order}` }),
        dom.el('span', {
          text: `${activeCount} of ${templates.length} ${templates.length === 1 ? 'task' : 'tasks'}`,
        }),
        dom.el('span', { text: `${promptCount} ${promptCount === 1 ? 'prompt' : 'prompts'}` }),
      ]);
      countEls[stage.key] = countsEl;

      const summary = dom.el('summary', { class: 'stage-panel__summary' }, [
        dom.el('span', {
          class: 'stage-panel__dot',
          dataset: { stageOrder: String(stage.order) },
        }),
        dom.el('span', { class: 'stage-panel__heading' }, [
          dom.el('span', { class: 'stage-panel__name', text: stage.name }),
          dom.el('span', {
            class: 'stage-panel__description',
            text: stage.description || 'No description yet.',
          }),
        ]),
        countsEl,
        dom.el('span', {
          class: 'stage-panel__chevron',
          html: icons.get('chevronDown', { size: 18 }),
          attrs: { 'aria-hidden': 'true' },
        }),
      ]);

      const editStageButton = C.Button.create({
        label: 'Edit stage',
        variant: 'secondary',
        size: 'sm',
        icon: 'edit',
        onClick: () => openStageEditor(stage),
      });
      editStageButton.dataset.stageEdit = stage.key;

      const addTaskButton = C.Button.create({
        label: 'Add default task',
        variant: 'ghost',
        size: 'sm',
        icon: 'plus',
        onClick: () => openTemplateEditor(stage, null),
      });
      addTaskButton.dataset.stageAdd = stage.key;

      const body = dom.el('div', { class: 'stage-panel__body' }, [
        dom.el('div', { class: 'stage-panel__toolbar' }, [
          dom.el('p', {
            class: 'stage-panel__note',
            text:
              'Unticked tasks stay in the template but are skipped when a new project ' +
              'is created.',
          }),
          editStageButton,
        ]),
        templates.length
          ? dom.el(
              'div',
              { class: 'template-list' },
              templates.map((template, index) =>
                buildTemplateRow(stage, template, index, templates.length)
              )
            )
          : dom.el('p', {
              class: 'section-card__empty',
              text: 'No default tasks yet. Add the first one below.',
            }),
        addTaskButton,
      ]);

      const panel = dom.el(
        'details',
        { class: 'stage-panel', attrs: openStages[stage.key] ? { open: 'open' } : {} },
        [summary, body]
      );
      // Remember which stages the user has open so a redraw keeps them open.
      panel.addEventListener('toggle', () => {
        openStages[stage.key] = panel.open;
      });
      return panel;
    }

    function redraw() {
      const stages = storage.getStages();
      const prompts = storage.getPrompts();
      const promptCounts = Object.create(null);
      prompts.forEach((prompt) => {
        if (!prompt.stageKey) return;
        promptCounts[prompt.stageKey] = (promptCounts[prompt.stageKey] || 0) + 1;
      });

      dom.clear(root);
      root.append(
        dom.el('p', { class: 'pipeline__intro' }, [
          dom.el('span', {
            text:
              'The eight stages every project moves through. Editing a stage’s default ' +
              'tasks changes what new projects start with — ',
          }),
          dom.el('strong', { text: 'projects you already have are never changed' }),
          dom.el('span', { text: '.' }),
        ])
      );
      root.append(
        dom.el(
          'div',
          { class: 'stage-panels' },
          stages.map((stage) => buildStage(stage, promptCounts[stage.key] || 0))
        )
      );
    }

    redraw();
    return root;
  }

  StudioOS.modules = StudioOS.modules || {};
  StudioOS.modules.workflowPipeline = { build };
})((window.StudioOS = window.StudioOS || {}));
