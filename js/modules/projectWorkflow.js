/**
 * StudioOS — Workflow engine (the Workflow tab of a project)
 * ============================================================================
 * Moves one project through the eight fixed stages: see where it stands, tick
 * off the stage's tasks, use current-stage prompts and linked resources, keep
 * notes for that stage, and move on when ready.
 *
 * The eight stages come from the persistence layer (`storage.getStages()`), which
 * is seeded from the frozen PRD pipeline: Inquiry → Discovery → Booking →
 * Planning → Session → Editing → Delivery → Follow-up. Stages are fixed — there
 * is no way to add, rename or reorder one here.
 *
 * DESIGN INTENT
 *   Calm, fast, obvious. One primary action at the bottom, a read-only progress
 *   track at the top, and a plain checklist in between. No board, no drag and
 *   drop, no columns.
 *
 * ARCHITECTURE
 *   - Everything is built inside `build()`, so the panel's element references and
 *     update functions live in one closure. There is no module-level mutable
 *     state, no event bus and no observers: a change writes through
 *     StudioOS.storage and then updates exactly the elements affected.
 *   - Ticking a task updates in place (progress bars, counts, the next-action
 *     hint) so keyboard focus and scroll position survive. Changing stage is a
 *     bigger change, so it asks the workspace to re-render.
 *   - Saving is automatic. Tasks save immediately; notes save on a short debounce
 *     and again on blur.
 *
 * Public API: StudioOS.modules.projectWorkflow
 *   - build(project, stages, { onChanged, onStageChanged }) → HTMLElement
 *
 * @see docs/PRD.md §7.3 (stages), FR-19…FR-25
 * @see docs/UX-Spec.md §5.6 (Project → Workflow)
 */
(function (StudioOS) {
  'use strict';

  const { dom, icons, storage, constants, utils } = StudioOS;
  const C = StudioOS.components;
  const shared = StudioOS.projectShared;
  const { PROJECT_STATUS } = constants;

  /** How long to wait after typing before writing stage notes. */
  const NOTES_SAVE_DELAY = 500;
  /** How long the "Saved" confirmation stays visible. */
  const SAVED_VISIBLE_MS = 2000;

  const TASK_DATE_OPTS = { day: 'numeric', month: 'short' };

  /**
   * Build the workflow panel for a project.
   *
   * @param {Object} project — the live storage record
   * @param {Array} stages — the eight stage definitions
   * @param {Object} [callbacks]
   *   onChanged()      — data changed; refresh surrounding progress displays
   *   onStageChanged() — the stage or status changed; re-render the workspace
   * @returns {HTMLElement}
   */
  function build(project, stages, callbacks) {
    const cb = callbacks || {};
    const record = project;

    const stageIndex = Math.max(
      0,
      stages.findIndex((stage) => stage.key === record.currentStage)
    );
    const stage = stages[stageIndex] || stages[0];
    const previousStage = stageIndex > 0 ? stages[stageIndex - 1] : null;
    const nextStage = stageIndex < stages.length - 1 ? stages[stageIndex + 1] : null;

    /* --------------------------------------------------------------------- */
    /* Persistence                                                           */
    /* --------------------------------------------------------------------- */

    function persist() {
      storage.put('projects', record);
      if (typeof cb.onChanged === 'function') cb.onChanged();
    }

    function tasksInStage() {
      return record.tasks.filter((task) => task.stage === stage.key);
    }

    function openInStage() {
      return tasksInStage().filter((task) => !task.done).length;
    }

    /* --------------------------------------------------------------------- */
    /* Stage track (read-only progress indicator)                            */
    /* --------------------------------------------------------------------- */

    function buildTrack() {
      const steps = stages.map((entry, index) => {
        const isDone = index < stageIndex;
        const isCurrent = index === stageIndex;
        const marker = dom.el('span', {
          class: 'stage-track__marker',
          dataset: isCurrent ? { stageOrder: String(entry.order) } : {},
          html: isDone ? icons.get('check', { size: 12 }) : null,
          text: isDone ? null : String(entry.order),
        });
        return dom.el(
          'li',
          {
            class:
              'stage-track__step' +
              (isDone ? ' is-done' : '') +
              (isCurrent ? ' is-current' : ''),
            attrs: isCurrent ? { 'aria-current': 'step' } : {},
          },
          [marker, dom.el('span', { class: 'stage-track__label', text: entry.name })]
        );
      });

      return dom.el('ol', { class: 'stage-track', attrs: { role: 'list' } }, steps);
    }

    /* --------------------------------------------------------------------- */
    /* Progress displays (updated in place)                                  */
    /* --------------------------------------------------------------------- */

    const overallBar = C.ProgressBar.create({
      value: 0,
      label: `${record.title}: overall task progress`,
    });
    const overallText = dom.el('span', { class: 'workflow__progress-text' });

    const stageBar = C.ProgressBar.create({
      value: 0,
      label: `${stage.name}: stage task progress`,
    });
    const stageText = dom.el('span', { class: 'workflow__progress-text' });
    /* The compact done/total for the stage-card head. Same numbers as the meter
       and the text beside it — nothing here is derived a second way. */
    const stageCount = dom.el('span', { class: 'stage-card__count' });

    const actionHint = dom.el('p', { class: 'workflow__hint' });

    function refreshProgress() {
      const progress = shared.progressOf(record, stages);
      const inStage = progress.byStage[stage.key] || { total: 0, done: 0, percent: 0 };
      const remaining = inStage.total - inStage.done;

      stageCount.textContent = `${inStage.done}/${inStage.total}`;

      overallBar.setValue(progress.percent);
      overallText.textContent =
        `${progress.percent}% overall · ${progress.done} of ${progress.total} tasks done`;

      stageBar.setValue(inStage.percent);
      stageText.textContent = inStage.total
        ? `${inStage.percent}% · ${inStage.done} of ${inStage.total} done · ${remaining} remaining`
        : 'No tasks in this stage';

      if (!inStage.total) {
        actionHint.textContent = 'This stage has no tasks.';
      } else if (remaining === 0) {
        actionHint.textContent = `Everything in ${stage.name} is done.`;
      } else {
        actionHint.textContent =
          `${remaining} ${remaining === 1 ? 'task is' : 'tasks are'} still open in ${stage.name}.`;
      }
    }

    /* --------------------------------------------------------------------- */
    /* Task checklist                                                        */
    /* --------------------------------------------------------------------- */

    const taskListHost = dom.el('div', { class: 'task-list' });

    function orderedStageTasks() {
      return tasksInStage()
        .map((task, index) => ({ task, index }))
        .sort((a, b) => {
          const order = (a.task.order || 0) - (b.task.order || 0);
          return order || a.index - b.index;
        })
        .map((entry) => entry.task);
    }

    function reindexStageTasks(tasks) {
      (tasks || orderedStageTasks()).forEach((task, index) => {
        task.order = index;
      });
    }

    function focusTaskAction(taskId, action) {
      const target = Array.from(
        taskListHost.querySelectorAll('[data-task-id][data-action]')
      ).find(
        (button) =>
          button.dataset.taskId === String(taskId) &&
          button.dataset.action === action
      );
      if (target) target.focus();
    }

    function moveCustomTask(task, offset) {
      const tasks = orderedStageTasks();
      const index = tasks.indexOf(task);
      const nextIndex = index + offset;
      if (!task.custom || index === -1 || nextIndex < 0 || nextIndex >= tasks.length) return;
      tasks.splice(index, 1);
      tasks.splice(nextIndex, 0, task);
      reindexStageTasks(tasks);
      persist();
      renderTaskList();
      focusTaskAction(task.id, offset < 0 ? 'up' : 'down');
    }

    function openTaskEditor(task) {
      const isEdit = !!task;
      const field = C.Input.create({
        label: 'Task',
        required: true,
        value: isEdit ? task.label : '',
        placeholder: 'Add a one-off task for this project',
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
        const valid = !!field.getValue().trim();
        save.setDisabled(!valid);
        return valid;
      }

      function submit() {
        const label = field.getValue().trim();
        if (!label) {
          field.setError('Give the task a label.');
          field.focus();
          return;
        }

        let savedTask = task;
        if (isEdit) {
          savedTask.label = label;
        } else {
          const tasks = orderedStageTasks();
          savedTask = StudioOS.schema.createTask({
            stage: stage.key,
            label,
            custom: true,
            order: tasks.length,
          });
          record.tasks.push(savedTask);
        }

        reindexStageTasks();
        persist();
        renderTaskList();
        refreshProgress();
        modal.close();
        C.Toast.show({
          variant: 'success',
          title: isEdit ? 'Task updated' : 'Task added',
          message: savedTask.label,
        });
        focusTaskAction(savedTask.id, isEdit ? 'edit' : 'delete');
      }

      field.input.addEventListener('input', () => {
        if (field.getValue().trim()) field.setError(null);
        validate();
      });

      const form = dom.el(
        'form',
        {
          on: {
            submit: (event) => {
              event.preventDefault();
              submit();
            },
          },
        },
        field
      );
      const modal = C.Modal.create({
        title: isEdit ? 'Edit custom task' : `Add a task to ${stage.name}`,
        size: 'sm',
        body: form,
        footer: [cancel, save],
      });
      modal.open();
      validate();
      field.focus();
    }

    /* --------------------------------------------------------------------- */
    /* Task due dates                                                        */
    /* --------------------------------------------------------------------- */

    /**
     * A task's due date is optional and belongs to THIS project's task alone —
     * the stage templates carry no dates, so nothing here can change the
     * workflow definition or another project. Available on template-derived and
     * custom tasks alike.
     */

    /** `yyyy-mm-dd` for a native date input, in local time. Empty when unset. */
    function dateInputValue(value) {
      const date = utils.parseDate(value);
      if (!date) return '';
      const pad = (n) => String(n).padStart(2, '0');
      return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
    }

    /**
     * What to show beside a task for its due date.
     * An unparseable stored value yields no text rather than "Invalid Date".
     *
     * `state` names the same branch the wording already took, so the row can be
     * styled without anyone computing the date a second way. The strings are
     * untouched: they remain the meaning, and the colour only reinforces them.
     *
     * @returns {{text:string, overdue:boolean, state:string}}
     */
    function dueInfo(task) {
      if (!task.dueDate) return { text: '', overdue: false, state: 'none' };
      const days = utils.daysUntil(task.dueDate);
      if (days == null) return { text: '', overdue: false, state: 'none' };
      const date = utils.formatDate(task.dueDate, TASK_DATE_OPTS);
      // A finished task is never overdue, however late it was completed.
      if (task.done) return { text: `Due ${date}`, overdue: false, state: 'done' };
      if (days < 0) return { text: `Overdue · was due ${date}`, overdue: true, state: 'overdue' };
      if (days === 0) return { text: 'Due today', overdue: false, state: 'today' };
      if (days === 1) return { text: 'Due tomorrow', overdue: false, state: 'tomorrow' };
      return { text: `Due ${date}`, overdue: false, state: 'future' };
    }

    function openDueDateEditor(task) {
      const had = !!task.dueDate;

      const field = C.Input.create({
        label: 'Due date',
        type: 'date',
        value: dateInputValue(task.dueDate),
        helperText: 'Optional. Incomplete tasks past their date appear on your Dashboard.',
      });

      function apply(value) {
        task.dueDate = value || null;
        persist();
        renderTaskList();
        modal.close();
        C.Toast.show({
          variant: 'success',
          title: value ? 'Due date set' : 'Due date cleared',
          message: task.label,
        });
        focusTaskAction(task.id, 'due');
      }

      const cancel = C.Button.create({
        label: 'Cancel',
        variant: 'ghost',
        onClick: () => modal.close(),
      });
      const clear = had
        ? C.Button.create({
            label: 'Clear due date',
            variant: 'secondary',
            onClick: () => apply(null),
          })
        : null;
      const save = C.Button.create({
        label: 'Save',
        variant: 'primary',
        onClick: () => apply(field.getValue()),
      });

      const form = dom.el(
        'form',
        {
          on: {
            submit: (event) => {
              event.preventDefault();
              apply(field.getValue());
            },
          },
        },
        field
      );

      const modal = C.Modal.create({
        title: had ? 'Edit due date' : 'Add a due date',
        size: 'sm',
        body: dom.el('div', { class: 'confirm-body' }, [
          dom.el('p', { class: 'confirm-body__note', text: `“${task.label}”` }),
          form,
        ]),
        footer: [cancel, clear, save].filter(Boolean),
      });
      modal.open();
      field.focus();
    }

    function deleteCustomTask(task) {
      if (!task.custom) return;
      const tasks = orderedStageTasks();
      const stageIndex = tasks.indexOf(task);
      const recordIndex = record.tasks.indexOf(task);
      if (stageIndex === -1 || recordIndex === -1) return;

      const removed = record.tasks.splice(recordIndex, 1)[0];
      reindexStageTasks();
      persist();
      renderTaskList();
      refreshProgress();

      C.Toast.show({
        variant: 'info',
        title: 'Custom task deleted',
        message: removed.label,
        duration: 8000,
        action: {
          label: 'Undo',
          onClick: () => {
            const current = orderedStageTasks();
            current.splice(Math.min(stageIndex, current.length), 0, removed);
            if (record.tasks.indexOf(removed) === -1) record.tasks.push(removed);
            reindexStageTasks(current);
            persist();
            renderTaskList();
            refreshProgress();
            C.Toast.show({
              variant: 'success',
              title: 'Task restored',
              message: removed.label,
            });
            focusTaskAction(removed.id, 'delete');
          },
        },
      });
    }

    function buildTaskRow(task, index, tasks) {
      const meta = dom.el('span', { class: 'task-row__meta' });
      const dueEl = dom.el('span', { class: 'task-row__due', hidden: true });

      function syncMeta() {
        meta.textContent =
          task.done && task.doneAt
            ? `Completed ${utils.formatDate(task.doneAt, TASK_DATE_OPTS)}`
            : '';

        // Overdue is carried by the wording as well as the colour, so it does not
        // depend on colour alone. Completing a task clears it immediately.
        const due = dueInfo(task);
        dueEl.textContent = due.text;
        dueEl.hidden = !due.text;
        dueEl.classList.toggle('is-overdue', due.overdue);
        // One attribute drives the row treatment, so ticking a task drops the
        // danger tint and rail in the same update that clears the wording.
        dueEl.dataset.due = due.state;
        row.dataset.due = due.state;
      }

      const checkbox = C.Checkbox.create({
        label: task.label,
        checked: task.done,
        onChange: (checked) => {
          task.done = checked;
          task.doneAt = checked ? new Date().toISOString() : null;
          row.classList.toggle('is-done', checked);
          syncMeta();
          persist();
          // Update in place so the checkbox keeps keyboard focus.
          refreshProgress();
        },
      });

      // Custom tasks only — a template-derived task never carries this badge.
      const badges = task.custom
        ? C.Badge.create({ label: 'Custom', variant: 'neutral', className: 'task-row__badge' })
        : null;

      // Every task can carry a due date — template-derived ones included.
      const dueLabel = task.dueDate
        ? `Change the due date for “${task.label}”`
        : `Set a due date for “${task.label}”`;
      const dueButton = C.IconButton.create({
        icon: 'calendar',
        ariaLabel: dueLabel,
        size: 'sm',
        onClick: () => openDueDateEditor(task),
      });
      dueButton.dataset.taskId = task.id;
      dueButton.dataset.action = 'due';
      dueButton.setAttribute('title', dueLabel);

      // Reordering, renaming and deleting stay limited to custom tasks: a
      // template-derived task's label and position come from the workflow.
      const customActions = task.custom
        ? [
            {
              icon: 'chevronUp',
              action: 'up',
              label: `Move “${task.label}” up`,
              disabled: index === 0,
              run: () => moveCustomTask(task, -1),
            },
            {
              icon: 'chevronDown',
              action: 'down',
              label: `Move “${task.label}” down`,
              disabled: index === tasks.length - 1,
              run: () => moveCustomTask(task, 1),
            },
            {
              icon: 'edit',
              action: 'edit',
              label: `Edit “${task.label}”`,
              run: () => openTaskEditor(task),
            },
            {
              icon: 'trash',
              action: 'delete',
              label: `Delete “${task.label}”`,
              danger: true,
              run: () => deleteCustomTask(task),
            },
          ].map((spec) => {
            const button = C.IconButton.create({
              icon: spec.icon,
              ariaLabel: spec.label,
              size: 'sm',
              disabled: !!spec.disabled,
              className: spec.danger ? 'icon-btn--danger' : '',
              onClick: spec.run,
            });
            button.dataset.taskId = task.id;
            button.dataset.action = spec.action;
            button.setAttribute('title', spec.label);
            return button;
          })
        : [];

      // Four regions: checkbox, label (+ badge), due date, metadata/actions.
      // The metadata and the action cluster share the last region so the grid
      // stays at four tracks; both stay separate focusable structures.
      const row = dom.el(
        'div',
        { class: `task-row${task.done ? ' is-done' : ''}` },
        [
          checkbox,
          badges,
          dueEl,
          dom.el('div', { class: 'task-row__end' }, [
            meta,
            dom.el('div', { class: 'task-row__actions' }, [dueButton].concat(customActions)),
          ]),
        ].filter(Boolean)
      );
      syncMeta();
      return row;
    }

    function renderTaskList() {
      const tasks = orderedStageTasks();
      dom.clear(taskListHost);
      if (!tasks.length) {
        taskListHost.append(
          dom.el('p', {
            class: 'section-card__empty',
            text: 'This stage has no tasks yet.',
          })
        );
        return;
      }
      tasks.forEach((task, index) => {
        taskListHost.append(buildTaskRow(task, index, tasks));
      });
    }

    function buildTaskSection() {
      renderTaskList();
      return sectionCard(
        `${stage.name} tasks`,
        [
          taskListHost,
          C.Button.create({
            label: 'Add task',
            variant: 'ghost',
            size: 'sm',
            icon: 'plus',
            onClick: () => openTaskEditor(null),
          }),
        ]
      );
    }

    /* --------------------------------------------------------------------- */
    /* Stage notes (auto-saved)                                              */
    /* --------------------------------------------------------------------- */

    /**
     * The four states of the stage-notes indicator, on the shared Step 2 CSS.
     * The WORD is the meaning; the tint and the dot only reinforce it.
     */
    const SAVE_STATES = {
      unsaved: { className: 'save-state--unsaved', text: 'Unsaved changes' },
      saving: { className: 'save-state--saving', text: 'Saving…' },
      saved: { className: 'save-state--saved', text: 'Saved' },
      failed: { className: 'save-state--failed', text: 'Not saved' },
    };

    function buildNotes() {
      const saveDot = dom.el('span', {
        class: 'save-state__dot',
        attrs: { 'aria-hidden': 'true' },
      });
      const saveText = dom.el('span', { class: 'save-state__text' });
      // Polite, exactly as the shipped "Saved" indicator was: a save state is
      // never worth interrupting for, and the text changes once per edit burst
      // rather than once per keystroke.
      const savedIndicator = dom.el(
        'span',
        { class: 'save-state workflow__save-state', attrs: { 'aria-live': 'polite' } },
        [saveDot, saveText]
      );

      /** null = idle: this editor has neither been touched nor saved yet. */
      let saveState = null;
      /** Bumped on every transition. Timers carry the value they were born with. */
      let generation = 0;
      let clearTimer = null;

      function setSaveState(next) {
        // Re-entering the same state is not a transition, so nothing is
        // rewritten and the live region does not announce again.
        if (next === saveState) return;
        saveState = next;
        generation += 1;
        if (clearTimer) {
          clearTimeout(clearTimer);
          clearTimer = null;
        }

        Object.keys(SAVE_STATES).forEach((key) => {
          savedIndicator.classList.remove(SAVE_STATES[key].className);
        });
        savedIndicator.classList.toggle('is-visible', !!next);
        saveText.textContent = next ? SAVE_STATES[next].text : '';
        if (!next) return;
        savedIndicator.classList.add(SAVE_STATES[next].className);

        // "Saved" is a confirmation, not a standing label, so it fades on the
        // shipped 2s lifecycle. The generation check is what stops this timer
        // from erasing a newer Unsaved, Saving or Not-saved state.
        if (next === 'saved') {
          const mine = generation;
          clearTimer = setTimeout(() => {
            clearTimer = null;
            if (generation === mine) setSaveState(null);
          }, SAVED_VISIBLE_MS);
        }
      }

      const field = C.Input.create({
        type: 'textarea',
        rows: 4,
        value: (record.stageNotes && record.stageNotes[stage.key]) || '',
        placeholder: `Notes for ${stage.name} — anything you want to remember at this step…`,
      });
      field.input.setAttribute('aria-label', `Notes for the ${stage.name} stage`);

      function saveNow() {
        const value = field.getValue();
        if (!record.stageNotes) record.stageNotes = {};
        if (record.stageNotes[stage.key] === value) {
          // Nothing to write. Typing and reverting resolves back to Saved, but
          // a latched failure stays latched: the value we are comparing against
          // is the one that never reached the disk.
          if (saveState === 'unsaved') setSaveState('saved');
          return;
        }
        record.stageNotes[stage.key] = value;
        // Saving is announced before the attempt, never after it: the storage
        // layer is synchronous, so this is the only honest place for it.
        setSaveState('saving');
        try {
          persist();
        } catch (error) {
          // storage has already raised its own failure notice and toast. Latch
          // the indicator and rethrow, so the debounce keeps the edit pending
          // for a retry and flushEditors() still reports the failure upward.
          setSaveState('failed');
          throw error;
        }
        setSaveState('saved');
      }

      const saveSoon = utils.debounce(saveNow, NOTES_SAVE_DELAY);
      let unregisterEditorFlush = utils.noop;
      unregisterEditorFlush = storage.registerEditorFlush(() => {
        if (field.input.isConnected === false) {
          saveSoon.cancel();
          unregisterEditorFlush();
          return false;
        }
        if (!saveSoon.pending()) return false;
        saveSoon.flush();
        return true;
      });

      // The value changed but nothing has been written yet — say exactly that,
      // before the debounce fires.
      field.input.addEventListener('input', () => {
        setSaveState('unsaved');
        saveSoon();
      });
      // Leaving the field commits immediately, so nothing is lost on navigation.
      field.input.addEventListener('blur', () => {
        if (saveSoon.pending()) saveSoon.flush();
        else saveNow();
      });

      return sectionCard(`${stage.name} notes`, field, { aside: savedIndicator });
    }

    /* --------------------------------------------------------------------- */
    /* Stage transitions                                                     */
    /* --------------------------------------------------------------------- */

    function applyStageChange(stageKey) {
      if (!storage.flushEditors().ok) return false;
      record.currentStage = stageKey;
      storage.put('projects', record);
      // A stage change reshapes the whole panel, so let the workspace re-render.
      if (typeof cb.onStageChanged === 'function') cb.onStageChanged();
      return true;
    }

    function moveForward(target) {
      if (!applyStageChange(target.key)) return;
      C.Toast.show({
        variant: 'success',
        title: `Moved to ${target.name}`,
        message: record.title,
      });
    }

    /**
     * Moving on with open tasks is allowed — the user is warned, never blocked.
     */
    function attemptForward(target) {
      const open = openInStage();
      if (open === 0) {
        moveForward(target);
        return;
      }

      const cancelButton = C.Button.create({
        label: 'Stay here',
        variant: 'ghost',
        onClick: () => modal.close(),
      });
      const confirmButton = C.Button.create({
        label: `Move to ${target.name}`,
        variant: 'primary',
        onClick: () => {
          modal.close();
          moveForward(target);
        },
      });

      const modal = C.Modal.create({
        title: 'Move on with open tasks?',
        size: 'sm',
        body: dom.el('div', { class: 'confirm-body' }, [
          dom.el('p', {
            text:
              `${open} ${open === 1 ? 'task is' : 'tasks are'} still open in ` +
              `${stage.name}.`,
          }),
          dom.el('p', {
            class: 'confirm-body__note',
            text:
              `You can move to ${target.name} now and come back to them whenever ` +
              'you like — nothing is lost.',
          }),
        ]),
        footer: [cancelButton, confirmButton],
      });

      modal.open();
      confirmButton.focus();
    }

    function moveBackward(target) {
      if (!applyStageChange(target.key)) return;
      C.Toast.show({ variant: 'info', title: `Back to ${target.name}`, message: record.title });
    }

    function setStatus(status, toastTitle) {
      if (!storage.flushEditors().ok) return;
      record.status = status;
      storage.put('projects', record);
      if (typeof cb.onStageChanged === 'function') cb.onStageChanged();
      C.Toast.show({ variant: 'success', title: toastTitle, message: record.title });
    }

    /* --------------------------------------------------------------------- */
    /* Next action                                                           */
    /* --------------------------------------------------------------------- */

    function buildActions() {
      const isCompleted = record.status === PROJECT_STATUS.COMPLETED;

      let primary;
      if (nextStage) {
        primary = C.Button.create({
          label: `Move to ${nextStage.name}`,
          variant: 'primary',
          size: 'lg',
          iconRight: 'arrowRight',
          onClick: () => attemptForward(nextStage),
        });
      } else if (!isCompleted) {
        // The end of the pipeline: finishing Follow-up completes the project.
        primary = C.Button.create({
          label: 'Mark project complete',
          variant: 'primary',
          size: 'lg',
          icon: 'check',
          onClick: () => setStatus(PROJECT_STATUS.COMPLETED, 'Project completed'),
        });
      } else {
        // Completed projects keep a way back, so this is never a one-way door.
        primary = C.Button.create({
          label: 'Reopen project',
          variant: 'secondary',
          size: 'lg',
          icon: 'restore',
          onClick: () => setStatus(PROJECT_STATUS.ACTIVE, 'Project reopened'),
        });
      }

      const back = previousStage
        ? C.Button.create({
            label: `Back to ${previousStage.name}`,
            variant: 'ghost',
            icon: 'arrowLeft',
            onClick: () => moveBackward(previousStage),
          })
        : null;

      return dom.el('div', { class: 'workflow__actions' }, [
        dom.el('div', { class: 'workflow__actions-left' }, [back].filter(Boolean)),
        dom.el('div', { class: 'workflow__actions-right' }, [actionHint, primary]),
      ]);
    }

    /* --------------------------------------------------------------------- */
    /* Assembly                                                              */
    /* --------------------------------------------------------------------- */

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

    const overview = dom.el('div', { class: 'workflow__overview' }, [
      buildTrack(),
      dom.el('div', { class: 'workflow__progress' }, [overallBar, overallText]),
    ]);

    /* The head reads left to right: what this section is, which stage you are
       in, what the stage is for — then, on the right, the same numbers the
       meter and its caption already carry. Nothing here is a new derivation and
       nothing is interactive. */
    const currentCard = C.Card.create({
      className: 'stage-card',
      children: [
        dom.el('div', { class: 'stage-card__head' }, [
          dom.el('div', { class: 'stage-card__identity' }, [
            dom.el('p', { class: 'stage-card__eyebrow', text: 'Current stage' }),
            dom.el('div', { class: 'stage-card__name' }, [
              dom.el('span', {
                class: 'stage-card__dot',
                dataset: { stageOrder: String(stage.order) },
              }),
              // The name is text, so the stage colour is never the only signal.
              dom.el('h3', { class: 'stage-card__title', text: stage.name }),
            ]),
            stage.description
              ? dom.el('p', { class: 'stage-card__description', text: stage.description })
              : null,
          ].filter(Boolean)),
          dom.el('div', { class: 'stage-card__metrics' }, [
            dom.el('div', { class: 'stage-card__numeral-row' }, [
              dom.el('span', {
                class: 'stage-card__numeral',
                dataset: { stageOrder: String(stage.order) },
                text: String(stage.order),
                attrs: { 'aria-hidden': 'true' },
              }),
              dom.el('span', {
                class: 'stage-card__position',
                text: `Stage ${stage.order} of ${stages.length}`,
              }),
              stageCount,
            ]),
            // The existing accessible meter, tinted with the stage colour. No
            // second progressbar is introduced, so nothing is announced twice.
            dom.el(
              'div',
              {
                class: 'workflow__progress workflow__progress--mini',
                dataset: { stageOrder: String(stage.order) },
              },
              [stageBar, stageText]
            ),
          ]),
        ]),
      ],
    });

    /* Two columns on desktop: the stage and its checklist lead, notes and the
       contextual panels sit in a narrower rail. DOM order is the reading order
       — main column first — so focus never disagrees with what is on screen,
       and the same order survives the single-column collapse. */
    const root = dom.el('div', { class: 'workflow' }, [
      overview,
      dom.el('div', { class: 'workflow__columns' }, [
        dom.el('div', { class: 'workflow__main' }, [currentCard, buildTaskSection()]),
        dom.el('div', { class: 'workflow__rail' }, [
          buildNotes(),
          dom.el('div', { class: 'workflow-context' }, [
            StudioOS.modules.promptLibrary.buildContextual(record),
            StudioOS.modules.projectResources.buildContextual(record),
          ]),
        ]),
      ]),
      buildActions(),
    ]);

    refreshProgress();
    return root;
  }

  StudioOS.modules = StudioOS.modules || {};
  StudioOS.modules.projectWorkflow = { build };
})((window.StudioOS = window.StudioOS || {}));
