/**
 * StudioOS — First-run onboarding
 * ============================================================================
 * One panel, shown once, that tells a brand-new user the four things they need
 * to trust the app before they start typing into it:
 *
 *   1. what StudioOS is for,
 *   2. that a project moves through eight photography stages,
 *   3. that their workspace lives in this browser and nowhere else,
 *   4. that exporting a backup is therefore the only copy that survives, and
 *   5. that the workspace they are looking at starts out as sample data.
 *
 * ONE SCREEN, ONE DECISION (UX-Spec §5.1). This is deliberately NOT a wizard:
 * there are no steps, no progress dots, and nothing to fill in. Both buttons
 * lead to the same place — the app — and both record that the panel is done.
 *
 * WHY IT IS A MODAL
 *   `StudioOS.components.Modal` already owns the accessibility contract the
 *   panel needs: role=dialog + aria-modal, a focus trap, Escape to close, and
 *   focus restoration to whatever was focused before. Building a bespoke overlay
 *   would mean reimplementing all four, so the panel is a Modal with its own
 *   body — and Escape behaves exactly like Skip, as the spec asks.
 *
 * WHY DISMISSAL LIVES IN onClose
 *   Every exit — "Start using StudioOS", "Skip", Escape — goes through the
 *   modal's close path, so recording the dismissal there means no route out of
 *   the panel can leave it set to reappear.
 *
 * Public API: StudioOS.modules.onboarding
 *   - shouldShow() — whether settings say the intro is still owed
 *   - maybeShow()  — show it if it is owed and not already open
 *   - isOpen()
 *
 * @see docs/UX-Spec.md §5.1 (First-Run Onboarding), §6.1 (First launch)
 * @see docs/PRD.md FR-3 (dismissible first-run explanation of the eight stages)
 */
(function (StudioOS) {
  'use strict';

  const { dom, icons, storage, constants } = StudioOS;
  const C = StudioOS.components;

  /** The open modal controller, or null. Also the "already showing" guard. */
  let panel = null;

  /* ======================================================================= */
  /* State                                                                   */
  /* ======================================================================= */

  /**
   * The panel is owed only while settings say so, and the check is strict: any
   * value other than an explicit `false` means the user has already been through
   * this (or has chosen to skip it), and the intro must stay closed.
   * @returns {boolean}
   */
  function shouldShow() {
    const settings = storage.getSettings();
    return !!settings && settings.onboardingDismissed === false;
  }

  /**
   * Record that the intro is finished. `updateSettings` writes the value into
   * the live envelope before it confirms the durable write, so a storage problem
   * still keeps the panel closed for this session — and the storage layer's own
   * persistent warning (see js/app.js) is what tells the user saving is broken.
   * Only known storage failures are absorbed; anything else is a real bug.
   */
  function persistDismissal() {
    try {
      storage.updateSettings({ onboardingDismissed: true });
      return true;
    } catch (error) {
      if (!storage.isConflictError(error) && !storage.isPersistenceError(error)) throw error;
      return false;
    }
  }

  /* ======================================================================= */
  /* Content                                                                 */
  /* ======================================================================= */

  /** The eight stages, in order, from the workflow the workspace actually holds. */
  function stageNames() {
    const stored = storage.getStages();
    const stages = stored && stored.length ? stored : constants.WORKFLOW_STAGES;
    return stages
      .slice()
      .sort((a, b) => (a.order || 0) - (b.order || 0))
      .map((stage) => stage.name);
  }

  /**
   * The stage track. A real ordered list, so a screen reader announces "1 of 8,
   * Inquiry" rather than a run-on line; the arrows between them are decoration.
   */
  function buildStageTrack() {
    const names = stageNames();

    return dom.el(
      'ol',
      {
        class: 'onboarding__stages',
        attrs: { 'aria-label': `The ${names.length} stages every project moves through` },
      },
      names.map((name, index) =>
        dom.el('li', { class: 'onboarding__stage' }, [
          dom.el('span', { class: 'onboarding__stage-index', text: String(index + 1) }),
          dom.el('span', { class: 'onboarding__stage-name', text: name }),
        ])
      )
    );
  }

  /** One "here is how this works" line: icon, bold claim, plain explanation. */
  function factItem(iconName, title, text) {
    return dom.el('li', { class: 'onboarding__fact' }, [
      dom.el('span', {
        class: 'onboarding__fact-icon',
        html: icons.get(iconName, { size: 16 }),
        attrs: { 'aria-hidden': 'true' },
      }),
      dom.el('span', { class: 'onboarding__fact-body' }, [
        dom.el('strong', { class: 'onboarding__fact-title', text: title }),
        dom.el('span', { class: 'onboarding__fact-text', text }),
      ]),
    ]);
  }

  /**
   * Shown only when this browser cannot persist anything (private browsing, or
   * site data is blocked). The user may still continue — but they should know
   * before they start that the work will not survive the tab (UX-Spec §5.1).
   */
  function buildStorageWarning() {
    if (storage.isAvailable()) return null;

    return dom.el(
      'p',
      { class: 'onboarding__warning', attrs: { role: 'note' } },
      [
        dom.el('span', {
          html: icons.get('warning', { size: 16 }),
          attrs: { 'aria-hidden': 'true' },
        }),
        dom.el('span', {
          text:
            'This browser is not letting StudioOS save. Anything you do now lives in this ' +
            'tab only — usually that means private browsing or blocked site data. You can ' +
            'carry on, but export a backup before you close the tab.',
        }),
      ]
    );
  }

  function buildBody() {
    return dom.el(
      'div',
      { class: 'onboarding' },
      [
        dom.el('p', {
          class: 'onboarding__lead',
          text:
            'StudioOS helps photographers manage client projects and the work around ' +
            'them — every shoot in one place, from the first inquiry through to delivery ' +
            'and follow-up.',
        }),

        dom.el('div', { class: 'onboarding__block' }, [
          dom.el('h3', {
            class: 'onboarding__block-title',
            text: 'Every project moves through eight stages',
          }),
          buildStageTrack(),
          dom.el('p', {
            class: 'onboarding__block-note',
            text:
              'A new project starts at Inquiry with a checklist for each stage. You move it ' +
              'forward when you are ready — StudioOS never moves it for you.',
          }),
        ]),

        dom.el('div', { class: 'onboarding__block' }, [
          dom.el('h3', { class: 'onboarding__block-title', text: 'How your data works' }),
          dom.el('ul', { class: 'onboarding__facts' }, [
            factItem(
              'database',
              'Your workspace is stored locally, in this browser.',
              ' It stays on this device. There is no account and no server, and StudioOS ' +
                'does not send your workspace anywhere.'
            ),
            factItem(
              'download',
              'Export a backup regularly.',
              ' Browser storage is easy to lose — clearing site data, a new machine or a new ' +
                'browser all start you over. An exported backup file is the only copy that ' +
                'travels, so make one from Settings → Data management and keep it somewhere safe.'
            ),
            factItem(
              'info',
              'You are starting with sample data.',
              ' The projects, prompts and resources already here are examples, labelled ' +
                'Sample, so nothing is empty while you look around. Remove them whenever you ' +
                'like from Settings → Data management.'
            ),
          ]),
        ]),

        buildStorageWarning(),
      ].filter(Boolean)
    );
  }

  /* ======================================================================= */
  /* Panel                                                                   */
  /* ======================================================================= */

  function open() {
    const skipButton = C.Button.create({
      label: 'Skip',
      variant: 'ghost',
      onClick: () => panel && panel.close(),
    });
    // The expected outcome, so it carries the weight: Skip stays a ghost button
    // at its default size beside it. Both still lead to the same place.
    const startButton = C.Button.create({
      label: 'Start using StudioOS',
      variant: 'primary',
      size: 'lg',
      onClick: () => panel && panel.close(),
    });

    const modal = C.Modal.create({
      title: 'Welcome to StudioOS',
      size: 'lg',
      // The intro is a one-time decision, so a stray click on the backdrop must
      // not spend it. Escape still closes, and behaves exactly like Skip.
      closeOnOverlay: false,
      closeOnEsc: true,
      // The two footer buttons ARE the decision; a third way out would only
      // duplicate Skip.
      showClose: false,
      body: buildBody(),
      footer: [skipButton, startButton],
      onClose: () => {
        panel = null;
        // Both buttons and Escape arrive here, so the panel can never be
        // dismissed without the dismissal being recorded.
        persistDismissal();
      },
    });

    panel = modal;
    modal.open();
    // Modal focuses its first focusable, which is Skip. Start is the expected
    // outcome, so the keyboard begins there and Enter gets on with the app.
    startButton.focus();
    return modal;
  }

  /**
   * Show the intro if it is still owed. Safe to call more than once and at any
   * point after storage has initialized — it is a no-op when the panel is
   * already open or has been dismissed.
   * @returns {boolean} whether the panel was opened by this call
   */
  function maybeShow() {
    if (panel) return false;
    if (!shouldShow()) return false;
    open();
    return true;
  }

  StudioOS.modules = StudioOS.modules || {};
  StudioOS.modules.onboarding = {
    shouldShow,
    maybeShow,
    isOpen: () => !!panel,
  };
})((window.StudioOS = window.StudioOS || {}));
