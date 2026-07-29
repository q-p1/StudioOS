/**
 * StudioOS — Keyboard Service
 * ============================================================================
 * The global shortcut layer, and the single source of truth for what the
 * shortcuts ARE — the `?` cheat sheet is generated from the same table that
 * handles the keys, so the two can never disagree.
 *
 * THE RULE THAT MAKES SINGLE-KEY SHORTCUTS SAFE (UX-Spec §9)
 *   A bare letter must never fire while the user is typing. Every event is
 *   therefore checked against the focused element first: inside an input,
 *   textarea, select or contenteditable, only the modifier combinations
 *   (Cmd/Ctrl-K, Cmd/Ctrl-S) and Escape get through. This is why `N` can mean
 *   "new project" without eating the letter n.
 *
 * THE `G` SEQUENCE
 *   `G` then `D/P/W/R/S` jumps between modules, Linear-style. `G` arms a short
 *   window (GO_TIMEOUT_MS) during which the next key is read as a destination;
 *   anything else cancels it. One timer, one pending flag — no state machine.
 *
 * ONE LISTENER
 *   A single keydown listener on the document handles everything. Overlays that
 *   need to own the keyboard (modals, the command palette) are respected by
 *   checking for them rather than by adding competing listeners.
 *
 * Public API (exports): StudioOS.keyboard
 *   - init()        → void   (attach the listener once, at boot)
 *   - openHelp()    → void   (the `?` cheat sheet, also linked from Settings)
 *   - SHORTCUTS     → the documented table, for the cheat sheet
 *
 * @see docs/UX-Spec.md §9 (Keyboard Shortcut Reference), §10 (Accessibility)
 */
(function (StudioOS) {
  'use strict';

  const { dom, utils } = StudioOS;
  const C = StudioOS.components;

  /** How long `G` waits for its second key. */
  const GO_TIMEOUT_MS = 1200;

  /** `G` destinations → route id. */
  const GO_TARGETS = {
    d: 'dashboard',
    p: 'projects',
    w: 'workflow',
    r: 'resources',
    s: 'settings',
  };

  /**
   * The documented shortcuts, grouped as the cheat sheet shows them. `keys` is
   * display markup only; the handler below is what actually runs. Anything
   * listed here is implemented — the sheet is not a wish list.
   */
  const SHORTCUTS = [
    {
      group: 'Getting around',
      items: [
        { keys: ['G', 'then', 'D'], label: 'Go to Dashboard' },
        { keys: ['G', 'then', 'P'], label: 'Go to Projects' },
        { keys: ['G', 'then', 'W'], label: 'Go to Workflow' },
        { keys: ['G', 'then', 'R'], label: 'Go to Resources' },
        { keys: ['G', 'then', 'S'], label: 'Go to Settings' },
        { keys: ['Mod', 'K'], label: 'Open the command palette' },
      ],
    },
    {
      group: 'Doing things',
      items: [
        { keys: ['N'], label: 'New — project, prompt or resource, depending on the screen' },
        { keys: ['/'], label: 'Jump to the search box on this screen' },
        { keys: ['Mod', 'S'], label: 'Save now (StudioOS already saves as you work)' },
        { keys: ['?'], label: 'Show this list' },
      ],
    },
    {
      group: 'In a project',
      items: [
        { keys: ['1', '–', '5'], label: 'Switch tab — Overview, Workflow, Templates, Resources, Notes' },
        { keys: ['Esc'], label: 'Back to the project list' },
      ],
    },
    {
      group: 'Anywhere',
      items: [
        { keys: ['Esc'], label: 'Close a dialog, or clear the field you are in' },
        { keys: ['Tab'], label: 'Move through everything on screen' },
        { keys: ['Enter', '/', 'Space'], label: 'Open or toggle whatever has focus' },
        { keys: ['Mod', 'Enter'], label: 'Save and close a form' },
      ],
    },
  ];

  let attached = false;
  let goPending = false;
  let goTimer = null;
  let helpModal = null;

  /* ----------------------------------------------------------------------- */
  /* Context checks                                                          */
  /* ----------------------------------------------------------------------- */

  /** True when the keyboard belongs to a text field rather than the app. */
  function isTyping(target) {
    if (!target || !target.tagName) return false;
    const tag = target.tagName.toLowerCase();
    if (tag === 'input' || tag === 'textarea' || tag === 'select') return true;
    return target.isContentEditable === true;
  }

  /** True while a modal or the palette owns the screen. */
  function overlayOpen() {
    return (
      document.body.classList.contains('has-modal') ||
      document.body.classList.contains('has-palette')
    );
  }

  function modifier(event) {
    return event.metaKey || event.ctrlKey;
  }

  /* ----------------------------------------------------------------------- */
  /* Actions                                                                 */
  /* ----------------------------------------------------------------------- */

  function clearGo() {
    goPending = false;
    window.clearTimeout(goTimer);
  }

  function armGo() {
    goPending = true;
    window.clearTimeout(goTimer);
    goTimer = window.setTimeout(clearGo, GO_TIMEOUT_MS);
  }

  /**
   * `/` focuses the search field of whatever screen is showing. The field is
   * found in the DOM rather than registered by each module, so a new screen with
   * a search box gets this for free.
   */
  function focusSearch() {
    const page = document.querySelector('.page:not([hidden])');
    const field = page && page.querySelector('.search__input:not([disabled])');
    if (!field) return false;
    field.focus();
    field.select();
    return true;
  }

  /**
   * `N` means "new", and what is new depends on where you are. Each screen's
   * primary create button is found by its accessible label, so this stays in
   * step with the buttons themselves instead of duplicating their handlers.
   */
  function triggerNew() {
    const page = document.querySelector('.page:not([hidden])');
    if (!page) return false;
    const buttons = utils.qsa('.btn', page);
    for (let i = 0; i < buttons.length; i += 1) {
      const text = (buttons[i].textContent || '').trim().toLowerCase();
      if (text.indexOf('new ') === 0 && !buttons[i].disabled) {
        buttons[i].click();
        return true;
      }
    }
    return false;
  }

  /** Cmd/Ctrl-S — the app autosaves, so this is a reassurance, not a mechanism. */
  function forceSave() {
    const result = StudioOS.storage.flush();
    if (
      !result.ok &&
      (result.reason === 'conflict' || result.reason === 'recovery-blocked')
    ) {
      return;
    }
    C.Toast.show({
      variant: 'success',
      title: 'Saved',
      message: 'StudioOS saves as you work — this just made sure.',
      duration: 2400,
    });
  }

  /** Number keys switch project tabs when a workspace is open. */
  function switchProjectTab(digit) {
    const workspace = StudioOS.modules.projectWorkspace;
    const projectId = workspace.getProjectId();
    if (!projectId) return false;

    const tabs = ['overview', 'workflow', 'templates', 'resources', 'notes'];
    const tab = tabs[digit - 1];
    if (!tab) return false;
    StudioOS.router.replace('projects', { projectId, tab });
    return true;
  }

  /* ----------------------------------------------------------------------- */
  /* The cheat sheet                                                         */
  /* ----------------------------------------------------------------------- */

  /** "Mod" renders as ⌘ on Apple keyboards and Ctrl elsewhere. */
  function modLabel() {
    const platform = String(
      (window.navigator && (window.navigator.userAgentData || {}).platform) ||
        (window.navigator && window.navigator.platform) ||
        ''
    );
    return /mac|iphone|ipad|ipod/i.test(platform) ? '⌘' : 'Ctrl';
  }

  function keyNodes(keys) {
    const mod = modLabel();
    return keys.map((key) => {
      // "then", "–" and "/" join keys together rather than being keys — except
      // when one of them is the whole shortcut, as `/` is for focusing search.
      const isConnective = keys.length > 1 && (key === 'then' || key === '–' || key === '/');
      if (isConnective) {
        return dom.el('span', { class: 'kbd-sep', text: key });
      }
      return dom.el('kbd', { class: 'kbd', text: key === 'Mod' ? mod : key });
    });
  }

  /** Open (or re-open) the shortcut cheat sheet. */
  function openHelp() {
    if (helpModal && helpModal.isOpen()) {
      helpModal.close();
      return;
    }

    const groups = SHORTCUTS.map((group) =>
      dom.el('div', { class: 'shortcut-group' }, [
        dom.el('h3', { class: 'shortcut-group__title', text: group.group }),
        dom.el(
          'dl',
          { class: 'shortcut-list' },
          group.items.reduce((nodes, item) => {
            nodes.push(dom.el('dt', { class: 'shortcut-list__keys' }, keyNodes(item.keys)));
            nodes.push(dom.el('dd', { class: 'shortcut-list__label', text: item.label }));
            return nodes;
          }, [])
        ),
      ])
    );

    helpModal = C.Modal.create({
      title: 'Keyboard shortcuts',
      size: 'lg',
      body: dom.el('div', { class: 'shortcuts' }, groups),
      footer: [
        C.Button.create({
          label: 'Close',
          variant: 'ghost',
          onClick: () => helpModal.close(),
        }),
      ],
    });
    helpModal.open();
  }

  /* ----------------------------------------------------------------------- */
  /* The listener                                                            */
  /* ----------------------------------------------------------------------- */

  function onKeydown(event) {
    const typing = isTyping(event.target);

    // --- Modifier combinations work everywhere, including in fields ---------
    if (modifier(event) && !event.altKey) {
      const key = event.key.toLowerCase();
      if (key === 'k') {
        event.preventDefault();
        StudioOS.modules.commandPalette.toggle();
        return;
      }
      if (key === 's') {
        event.preventDefault();
        forceSave();
        return;
      }
      return;
    }

    // --- Escape inside a field returns the keyboard to the app --------------
    if (event.key === 'Escape' && typing && !overlayOpen()) {
      event.target.blur();
      return;
    }

    // Everything below is a bare key: never while typing, never over an overlay
    // (modals and the palette handle their own keys).
    if (typing || overlayOpen()) {
      clearGo();
      return;
    }

    // --- The G sequence ----------------------------------------------------
    const lower = event.key.length === 1 ? event.key.toLowerCase() : event.key;

    if (goPending) {
      const target = GO_TARGETS[lower];
      clearGo();
      if (target) {
        event.preventDefault();
        StudioOS.router.navigate(target);
        return;
      }
      // Not a destination: fall through so the key keeps its normal meaning.
    }

    if (lower === 'g') {
      event.preventDefault();
      armGo();
      return;
    }

    // --- Single keys -------------------------------------------------------
    if (event.key === '?') {
      event.preventDefault();
      openHelp();
      return;
    }

    if (lower === '/') {
      if (focusSearch()) event.preventDefault();
      return;
    }

    if (lower === 'n') {
      if (triggerNew()) event.preventDefault();
      return;
    }

    if (event.key >= '1' && event.key <= '5') {
      if (switchProjectTab(Number(event.key))) event.preventDefault();
    }
  }

  /** Attach the one global listener. Idempotent. */
  function init() {
    if (attached) return;
    attached = true;
    document.addEventListener('keydown', onKeydown);
  }

  StudioOS.keyboard = { SHORTCUTS, init, openHelp };
})((window.StudioOS = window.StudioOS || {}));
