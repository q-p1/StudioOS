/**
 * StudioOS — Project ▸ Notes
 * ============================================================================
 * A calm place for everything about a project that is not a task: client
 * preferences, ideas, reminders.
 *
 * Plain text, deliberately. No markdown, no formatting toolbar, no rich-text
 * model — a photographer writing between shoots should not have to think about
 * syntax, and plain text stays readable in a backup years from now.
 *
 * Saving follows the same pattern as the workflow's stage notes: a short debounce
 * while typing, an immediate commit on blur, and a quiet "Saved" confirmation.
 * These notes are the project's own `notes` field; per-stage notes live in the
 * Workflow tab.
 *
 * Public API: StudioOS.modules.projectNotes
 *   - build(project, { onChanged }) → HTMLElement
 *
 * @see docs/UX-Spec.md §5.7 (Project → Notes)
 */
(function (StudioOS) {
  'use strict';

  const { dom, storage, utils } = StudioOS;
  const C = StudioOS.components;

  /** How long to wait after typing before writing. */
  const SAVE_DELAY = 500;
  /** How long the "Saved" confirmation stays visible. */
  const SAVED_VISIBLE_MS = 2000;

  /**
   * @param {Object} project
   * @param {Object} [callbacks] { onChanged() }
   * @returns {HTMLElement}
   */
  function build(project, callbacks) {
    const cb = callbacks || {};
    const record = storage.get('projects', project.id) || project;

    const savedIndicator = dom.el('span', {
      class: 'workflow__saved',
      attrs: { 'aria-live': 'polite' },
    });
    let hideTimer = null;

    const field = C.Input.create({
      type: 'textarea',
      rows: 18,
      value: record.notes || '',
      placeholder:
        'Anything worth remembering about this project — what the client asked for, ' +
        'ideas for the shoot, things to follow up…',
      className: 'notes__field',
    });
    field.input.setAttribute('aria-label', `Notes for ${record.title}`);
    // Spelling help is welcome in a free-text field; autocorrect is not.
    field.input.setAttribute('spellcheck', 'true');

    const counter = dom.el('span', { class: 'notes__count' });

    function syncCounter() {
      const text = field.getValue();
      const words = text.trim() ? text.trim().split(/\s+/).length : 0;
      counter.textContent = words
        ? `${words} ${words === 1 ? 'word' : 'words'}`
        : 'Empty';
    }

    function showSaved() {
      savedIndicator.textContent = 'Saved';
      savedIndicator.classList.add('is-visible');
      if (hideTimer) clearTimeout(hideTimer);
      hideTimer = setTimeout(() => savedIndicator.classList.remove('is-visible'), SAVED_VISIBLE_MS);
    }

    function saveNow() {
      const target = storage.get('projects', project.id);
      if (!target) return;
      const value = field.getValue();
      if (target.notes === value) return;
      target.notes = value;
      storage.put('projects', target);
      if (typeof cb.onChanged === 'function') cb.onChanged();
      showSaved();
    }

    const saveSoon = utils.debounce(saveNow, SAVE_DELAY);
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

    field.input.addEventListener('input', () => {
      syncCounter();
      saveSoon();
    });
    // Leaving the field commits immediately, so nothing is lost on navigation.
    field.input.addEventListener('blur', () => {
      if (saveSoon.pending()) saveSoon.flush();
      else saveNow();
    });

    syncCounter();

    const head = dom.el('div', { class: 'section-card__head' }, [
      dom.el('h3', { class: 'section-card__title', text: 'Project notes' }),
      dom.el('span', { class: 'notes__status' }, [counter, savedIndicator]),
    ]);

    const card = C.Card.create({
      className: 'section-card notes',
      children: [
        head,
        dom.el('p', {
          class: 'section-card__note',
          text:
            'Saved as you type, on this device only. Notes for a particular stage live ' +
            'in the Workflow tab.',
        }),
        field,
      ],
    });

    return dom.el('div', { class: 'notes-panel' }, [card]);
  }

  StudioOS.modules = StudioOS.modules || {};
  StudioOS.modules.projectNotes = { build };
})((window.StudioOS = window.StudioOS || {}));
