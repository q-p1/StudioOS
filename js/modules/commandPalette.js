/**
 * StudioOS — Command Palette
 * ============================================================================
 * Cmd/Ctrl-K: go anywhere, do anything, without the mouse. Also what the header
 * search box opens, so there is one search surface rather than two.
 *
 * WHAT IT SEARCHES
 *   Projects (by title, client and stage), the five destinations, and the
 *   actions worth reaching from the keyboard. Results are built fresh each time
 *   it opens — there is no index to maintain and no way for it to go stale.
 *
 * WHY NOT A MODAL
 *   It has its own overlay because its behaviour differs from a dialog in ways
 *   that matter: the input keeps focus while ↑/↓ move a highlighted row (via
 *   aria-activedescendant, so the field is never actually left), and Enter
 *   executes the row rather than submitting a form. It follows the same
 *   accessibility contract as Modal — focus is restored on close, Escape closes,
 *   the page behind is inert — and it sets `has-palette` on <body> so the
 *   keyboard service knows an overlay owns the keys.
 *
 * MATCHING is a simple case-insensitive substring test on a prepared haystack.
 * Fuzzy matching was considered and rejected: with a few dozen projects it adds
 * ranking surprises and code to maintain for no practical gain.
 *
 * Public API: StudioOS.modules.commandPalette
 *   - open() · close() · toggle() · isOpen()
 *
 * @see docs/UX-Spec.md §5.14 (Command Palette / Global Search)
 */
(function (StudioOS) {
  'use strict';

  const { dom, icons, storage, utils } = StudioOS;
  const C = StudioOS.components;
  const shared = StudioOS.projectShared;

  /** Cap per group, so the list stays scannable. */
  const GROUP_LIMIT = 6;

  let overlay = null;
  let input = null;
  let listEl = null;
  let emptyEl = null;
  let open = false;
  let lastFocused = null;

  /** Flat list of the rows currently shown, in visual order. */
  let rows = [];
  let activeIndex = 0;

  /* ======================================================================= */
  /* Candidate commands                                                      */
  /* ======================================================================= */

  function navigateCommands() {
    return [
      { id: 'nav-dashboard', label: 'Dashboard', icon: 'dashboard', route: 'dashboard' },
      { id: 'nav-projects', label: 'Projects', icon: 'projects', route: 'projects' },
      { id: 'nav-workflow', label: 'Workflow', icon: 'workflow', route: 'workflow' },
      { id: 'nav-resources', label: 'Resources', icon: 'book', route: 'resources' },
      { id: 'nav-settings', label: 'Settings', icon: 'settings', route: 'settings' },
    ].map((entry) => ({
      id: entry.id,
      group: 'Go to',
      title: entry.label,
      hint: null,
      icon: entry.icon,
      haystack: `${entry.label} go to ${entry.route}`,
      run: () => StudioOS.router.navigate(entry.route),
    }));
  }

  function actionCommands() {
    return [
      {
        id: 'action-new-project',
        title: 'New project',
        hint: 'Start from an inquiry',
        icon: 'plus',
        haystack: 'new project create add client',
        run: () =>
          shared.openForm(null, {
            onSaved: (project) => StudioOS.router.navigate('projects', { projectId: project.id }),
          }),
      },
      {
        id: 'action-new-prompt',
        title: 'New prompt',
        hint: 'Add to the prompt library',
        icon: 'copy',
        haystack: 'new prompt template email create',
        run: () => StudioOS.router.navigate('workflow', { tab: 'prompts' }),
      },
      {
        id: 'action-new-resource',
        title: 'New resource',
        hint: 'Checklist, link or reference',
        icon: 'book',
        haystack: 'new resource checklist link reference create',
        run: () => StudioOS.router.navigate('resources'),
      },
      {
        id: 'action-export',
        title: 'Export backup',
        hint: 'Download a copy of everything',
        icon: 'download',
        haystack: 'export backup download save data',
        run: () => StudioOS.modules.settingsData.exportBackup(),
      },
      {
        id: 'action-import',
        title: 'Import data',
        hint: 'Restore from a backup file',
        icon: 'upload',
        haystack: 'import restore data merge replace',
        run: () => StudioOS.modules.settingsData.openImport({
          onDone: () => StudioOS.router.navigate('dashboard'),
        }),
      },
      {
        id: 'action-theme',
        title: 'Switch theme',
        hint: 'Light, dark or follow system',
        icon: 'moon',
        haystack: 'theme dark light appearance system colour color',
        run: () => {
          const mode = StudioOS.theme.cycle();
          C.Toast.show({
            variant: 'info',
            title: `Theme: ${StudioOS.theme.label(mode)}`,
            duration: 2000,
          });
        },
      },
      {
        id: 'action-shortcuts',
        title: 'Keyboard shortcuts',
        hint: 'Show the full list',
        icon: 'help',
        haystack: 'keyboard shortcuts keys help',
        run: () => StudioOS.keyboard.openHelp(),
      },
    ].map((entry) => Object.assign({ group: 'Actions' }, entry));
  }

  function projectCommands() {
    const stages = storage.getStages();
    return storage
      .getProjects()
      .filter((project) => !project.deletedAt)
      .sort((a, b) => (utils.parseDate(b.updatedAt) || 0) - (utils.parseDate(a.updatedAt) || 0))
      .map((project) => {
        const stage = shared.stageFor(project.currentStage, stages);
        // Search results name projects with nothing else around them, so sample
        // content is marked here too — and made findable by the word "sample".
        const sample = shared.isSample(project);
        const hint = [project.clientName, stage.name, sample ? 'Sample' : null]
          .filter(Boolean)
          .join(' · ');
        return {
          id: `project-${project.id}`,
          group: 'Projects',
          title: project.title,
          hint,
          icon: 'projects',
          haystack:
            `${project.title} ${project.clientName || ''} ${stage.name} ` +
            `${shared.typeLabel(project)}${sample ? ' sample' : ''}`,
          run: () => StudioOS.router.navigate('projects', { projectId: project.id }),
        };
      });
  }

  /**
   * The rows to show for a query. With no query this is a useful default —
   * recent projects and the top actions — rather than an empty list.
   */
  function selectRows(query) {
    const needle = query.trim().toLowerCase();
    const groups = [
      { name: 'Projects', items: projectCommands() },
      { name: 'Go to', items: navigateCommands() },
      { name: 'Actions', items: actionCommands() },
    ];

    const out = [];
    groups.forEach((group) => {
      const matched = needle
        ? group.items.filter((item) => item.haystack.toLowerCase().indexOf(needle) !== -1)
        : group.items;
      matched.slice(0, GROUP_LIMIT).forEach((item, index) => {
        out.push(Object.assign({}, item, { isFirstInGroup: index === 0, groupName: group.name }));
      });
    });
    return out;
  }

  /* ======================================================================= */
  /* Rendering                                                               */
  /* ======================================================================= */

  function rowId(index) {
    return `palette-row-${index}`;
  }

  function markActive(index) {
    if (!rows.length) return;
    activeIndex = Math.max(0, Math.min(index, rows.length - 1));
    rows.forEach((row, i) => {
      const isActive = i === activeIndex;
      row.el.classList.toggle('is-active', isActive);
      row.el.setAttribute('aria-selected', isActive ? 'true' : 'false');
    });
    // Focus never leaves the input; the listbox reports the highlighted row.
    input.setAttribute('aria-activedescendant', rowId(activeIndex));
    const el = rows[activeIndex].el;
    if (el.scrollIntoView) el.scrollIntoView({ block: 'nearest' });
  }

  function execute(index) {
    const row = rows[index];
    if (!row) return;
    close();
    row.command.run();
  }

  function renderRows(query) {
    const commands = selectRows(query);
    dom.clear(listEl);
    rows = [];

    if (!commands.length) {
      emptyEl.hidden = false;
      emptyEl.textContent = `No matches for “${query.trim()}”.`;
      input.removeAttribute('aria-activedescendant');
      return;
    }
    emptyEl.hidden = true;

    commands.forEach((command) => {
      if (command.isFirstInGroup) {
        listEl.append(
          dom.el('li', {
            class: 'palette__group',
            attrs: { role: 'presentation' },
            text: command.groupName,
          })
        );
      }

      const index = rows.length;
      const el = dom.el(
        'li',
        {
          class: 'palette__row',
          id: rowId(index),
          attrs: { role: 'option', 'aria-selected': 'false' },
          on: {
            // mousedown, not click: the input must not lose focus first.
            mousedown: (event) => {
              event.preventDefault();
              execute(index);
            },
            mousemove: () => markActive(index),
          },
        },
        [
          dom.el('span', {
            class: 'palette__row-icon',
            html: icons.get(command.icon, { size: 16 }),
            attrs: { 'aria-hidden': 'true' },
          }),
          dom.el('span', { class: 'palette__row-title', text: command.title }),
          command.hint
            ? dom.el('span', { class: 'palette__row-hint', text: command.hint })
            : null,
        ].filter(Boolean)
      );

      rows.push({ el, command });
      listEl.append(el);
    });

    markActive(0);
  }

  /* ======================================================================= */
  /* Open / close                                                            */
  /* ======================================================================= */

  function build() {
    input = dom.el('input', {
      class: 'palette__input',
      type: 'text',
      attrs: {
        role: 'combobox',
        'aria-expanded': 'true',
        'aria-controls': 'palette-list',
        'aria-autocomplete': 'list',
        'aria-label': 'Search projects, pages and actions',
        placeholder: 'Search projects, pages and actions…',
        autocomplete: 'off',
        spellcheck: 'false',
      },
      on: {
        input: () => renderRows(input.value),
        keydown: onInputKeydown,
      },
    });

    listEl = dom.el('ul', {
      class: 'palette__list',
      id: 'palette-list',
      attrs: { role: 'listbox', 'aria-label': 'Results' },
    });

    emptyEl = dom.el('p', { class: 'palette__empty', hidden: true, attrs: { role: 'status' } });

    const panel = dom.el(
      'div',
      {
        class: 'palette',
        attrs: { role: 'dialog', 'aria-modal': 'true', 'aria-label': 'Command palette' },
      },
      [
        dom.el('div', { class: 'palette__field' }, [
          dom.el('span', {
            class: 'palette__field-icon',
            html: icons.get('search', { size: 18 }),
            attrs: { 'aria-hidden': 'true' },
          }),
          input,
        ]),
        listEl,
        emptyEl,
        dom.el('div', { class: 'palette__footer' }, [
          hintNode(['↑', '↓'], 'move'),
          hintNode(['Enter'], 'open'),
          hintNode(['Esc'], 'close'),
        ]),
      ]
    );

    overlay = dom.el(
      'div',
      {
        class: 'palette-overlay',
        on: {
          mousedown: (event) => {
            if (event.target === overlay) close();
          },
        },
      },
      [panel]
    );

    return overlay;
  }

  function hintNode(keys, label) {
    return dom.el('span', { class: 'palette__hint' }, [
      dom.el('span', {}, keys.map((key) => dom.el('kbd', { class: 'kbd', text: key }))),
      dom.el('span', { text: label }),
    ]);
  }

  function onInputKeydown(event) {
    if (event.key === 'ArrowDown') {
      event.preventDefault();
      markActive(activeIndex + 1);
      return;
    }
    if (event.key === 'ArrowUp') {
      event.preventDefault();
      markActive(activeIndex - 1);
      return;
    }
    if (event.key === 'Home') {
      event.preventDefault();
      markActive(0);
      return;
    }
    if (event.key === 'End') {
      event.preventDefault();
      markActive(rows.length - 1);
      return;
    }
    if (event.key === 'Enter') {
      event.preventDefault();
      execute(activeIndex);
      return;
    }
    if (event.key === 'Escape') {
      event.preventDefault();
      close();
      return;
    }
    if (event.key === 'Tab') {
      // Nothing else in the palette is tabbable, so keep focus in the field
      // rather than letting Tab escape to the inert page behind.
      event.preventDefault();
    }
  }

  function isOpen() {
    return open;
  }

  function openPalette() {
    if (open) return;
    if (!overlay) build();

    lastFocused = document.activeElement;
    document.body.appendChild(overlay);
    document.body.classList.add('has-palette');
    open = true;

    input.value = '';
    renderRows('');
    input.focus();
  }

  function close() {
    if (!open) return;
    open = false;
    document.body.classList.remove('has-palette');
    if (overlay && overlay.parentNode) overlay.parentNode.removeChild(overlay);
    // Return the keyboard where it was, as every overlay in the app does.
    if (lastFocused && typeof lastFocused.focus === 'function') {
      lastFocused.focus({ preventScroll: true });
    }
    lastFocused = null;
  }

  function toggle() {
    if (open) {
      close();
      return;
    }
    openPalette();
  }

  StudioOS.modules = StudioOS.modules || {};
  StudioOS.modules.commandPalette = { open: openPalette, close, toggle, isOpen };
})((window.StudioOS = window.StudioOS || {}));
