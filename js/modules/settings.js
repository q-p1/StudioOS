/**
 * StudioOS — Settings module
 * ============================================================================
 * One scrollable screen of focused sections, with a rail to jump between them:
 *
 *   Studio profile   — who the studio is (fills {{tokens}} in prompts)
 *   Appearance       — light / dark / follow system
 *   Preferences      — the defaults new work starts from
 *   Data management  — export, import, reset, sample content, room used
 *   About            — version, privacy, licence status, and the offline promise
 *
 * WHAT PERSISTS AND HOW
 *   Profile and preference fields autosave on a short debounce and again on
 *   blur — the same pattern as project and stage notes, so the whole app saves
 *   the same way. Every write goes through `StudioOS.storage`; nothing here
 *   touches localStorage. The theme is applied through `StudioOS.theme`, which
 *   also records it in settings, so a backup carries the choice with it.
 *
 * The section rail is anchor-style navigation within one page, not routing —
 * but `#/settings/<section>` scrolls to a section, so the Dashboard can link
 * straight to "Data management".
 *
 * Public API: StudioOS.modules.settings
 *   - mount(container) — build into the page body (called once by the UI layer)
 *   - render(params)   — refresh live figures; params.section scrolls to one
 *
 * @see docs/UX-Spec.md §5.13 (Settings), §3.11 (Dark mode policy)
 * @see docs/PRD.md FR-37…FR-40, FR-46
 */
(function (StudioOS) {
  'use strict';

  const { dom, icons, storage, theme, config, constants, utils } = StudioOS;
  const C = StudioOS.components;
  const flows = StudioOS.modules.settingsData;
  const { PROJECT_TYPES } = constants;

  /** Autosave debounce for text fields — matches the notes panels. */
  const SAVE_DEBOUNCE_MS = 500;

  const SECTIONS = [
    { id: 'profile', label: 'Studio profile', icon: 'user' },
    { id: 'appearance', label: 'Appearance', icon: 'palette' },
    { id: 'preferences', label: 'Preferences', icon: 'sliders' },
    { id: 'data', label: 'Data management', icon: 'database' },
    { id: 'about', label: 'About', icon: 'info' },
  ];

  /** Profile fields, in the order they appear. One source for build + save. */
  const PROFILE_FIELDS = [
    { key: 'studioName', label: 'Studio name', placeholder: 'Northlight Studio', autocomplete: 'organization' },
    { key: 'ownerName', label: 'Your name', placeholder: 'Alex Rivera', autocomplete: 'name' },
    { key: 'contactEmail', label: 'Contact email', type: 'email', placeholder: 'hello@example.com', autocomplete: 'email' },
    { key: 'contactPhone', label: 'Contact phone', type: 'tel', placeholder: '+1 (555) 010-0100', autocomplete: 'tel' },
    { key: 'website', label: 'Website', placeholder: 'northlight.example' },
    { key: 'location', label: 'Based in', placeholder: 'Portland, OR' },
    {
      key: 'logoOrInitials',
      label: 'Initials',
      placeholder: 'NS',
      maxlength: 4,
      helperText: 'Up to four characters, shown where a logo would go.',
    },
  ];

  let container = null;
  let sectionsHost = null;
  const railButtons = {};
  /** Live nodes that show computed figures, refreshed by render(). */
  const live = {
    storageText: null,
    storageBar: null,
    storageWarn: null,
    lastExport: null,
    counts: null,
    sampleRow: null,
    sampleNote: null,
  };
  let saveTimer = null;
  const pendingCommits = new Set();
  let editorFlushRegistered = false;

  /* ======================================================================= */
  /* Saving                                                                  */
  /* ======================================================================= */

  /** Quiet "Saved" confirmation, shared by every field on the page. */
  let savedIndicator = null;

  function flashSaved() {
    if (!savedIndicator) return;
    savedIndicator.textContent = 'Saved';
    savedIndicator.classList.add('is-visible');
    window.clearTimeout(flashSaved.timer);
    flashSaved.timer = window.setTimeout(() => {
      savedIndicator.classList.remove('is-visible');
    }, 1800);
  }

  /**
   * Debounced write. Typing should not produce a write per keystroke, but the
   * user must never lose a change — so `commit` also runs on blur.
   */
  function scheduleSave(commit) {
    pendingCommits.add(commit);
    window.clearTimeout(saveTimer);
    saveTimer = window.setTimeout(flushPendingSaves, SAVE_DEBOUNCE_MS);
  }

  function saveNow(commit) {
    pendingCommits.add(commit);
    return flushPendingSaves();
  }

  function flushPendingSaves() {
    window.clearTimeout(saveTimer);
    saveTimer = null;
    if (!pendingCommits.size) return false;

    const commits = Array.from(pendingCommits);
    pendingCommits.clear();
    let firstError = null;
    let committed = false;

    commits.forEach((commit) => {
      try {
        commit();
        committed = true;
      } catch (error) {
        // Keep only failed editors pending so Ctrl/Cmd-S can retry them after
        // the storage problem is resolved.
        pendingCommits.add(commit);
        if (!firstError) firstError = error;
      }
    });

    if (firstError) throw firstError;
    if (committed) flashSaved();
    return committed;
  }

  function discardPendingSaves() {
    window.clearTimeout(saveTimer);
    saveTimer = null;
    pendingCommits.clear();
  }

  /* ======================================================================= */
  /* Section scaffolding                                                     */
  /* ======================================================================= */

  function buildSection(section, children, description) {
    return dom.el(
      'section',
      {
        class: 'settings-section',
        id: `settings-${section.id}`,
        dataset: { section: section.id },
        attrs: { 'aria-labelledby': `settings-${section.id}-title` },
      },
      [
        dom.el('div', { class: 'settings-section__head' }, [
          dom.el('h2', {
            class: 'settings-section__title',
            id: `settings-${section.id}-title`,
            text: section.label,
          }),
          description
            ? dom.el('p', { class: 'settings-section__description', text: description })
            : null,
        ].filter(Boolean)),
        dom.el('div', { class: 'settings-section__body' }, children),
      ]
    );
  }

  /* ======================================================================= */
  /* Studio profile                                                          */
  /* ======================================================================= */

  function buildProfileSection() {
    const profile = storage.getStudioProfile();

    const fields = PROFILE_FIELDS.map((spec) => {
      const field = C.Input.create({
        label: spec.label,
        type: spec.type || 'text',
        value: profile[spec.key] || '',
        placeholder: spec.placeholder,
        helperText: spec.helperText,
        onInput: () => scheduleSave(commit),
      });
      if (spec.maxlength) field.input.setAttribute('maxlength', String(spec.maxlength));
      if (spec.autocomplete) field.input.setAttribute('autocomplete', spec.autocomplete);
      field.input.addEventListener('blur', () => saveNow(commit));
      field.dataset.profileKey = spec.key;
      return field;
    });

    /** Read every field and write the profile in one update. */
    function commit() {
      const patch = {};
      fields.forEach((field) => {
        patch[field.dataset.profileKey] = field.input.value.trim();
      });
      storage.updateStudioProfile(patch);
    }

    return buildSection(
      SECTIONS[0],
      [dom.el('div', { class: 'settings-grid' }, fields)],
      'Used to fill in placeholders like {{studioName}} when you copy a prompt, and to make ' +
        'StudioOS feel like yours. It never leaves your device.'
    );
  }

  /* ======================================================================= */
  /* Appearance                                                              */
  /* ======================================================================= */

  const THEME_CHOICES = [
    { value: 'light', label: 'Light', icon: 'sun' },
    { value: 'dark', label: 'Dark', icon: 'moon' },
    { value: 'system', label: 'Follow system', icon: 'monitor' },
  ];

  let themeButtons = {};

  /** Reflect the active theme in the segmented control. */
  function syncThemeControl() {
    const active = theme.get();
    Object.keys(themeButtons).forEach((value) => {
      const button = themeButtons[value];
      const isActive = value === active;
      button.classList.toggle('is-active', isActive);
      button.setAttribute('aria-checked', isActive ? 'true' : 'false');
      // Roving tabindex: the group is one stop in the tab order.
      button.setAttribute('tabindex', isActive ? '0' : '-1');
    });
  }

  function buildAppearanceSection() {
    themeButtons = {};

    const buttons = THEME_CHOICES.map((choice) =>
      dom.el(
        'button',
        {
          class: 'segmented__option',
          type: 'button',
          attrs: { role: 'radio', 'aria-checked': 'false' },
          dataset: { theme: choice.value },
          on: {
            click: () => {
              theme.set(choice.value);
              flashSaved();
            },
            keydown: onThemeKeydown,
          },
        },
        [
          dom.el('span', {
            class: 'segmented__icon',
            html: icons.get(choice.icon, { size: 16 }),
            attrs: { 'aria-hidden': 'true' },
          }),
          dom.el('span', { text: choice.label }),
        ]
      )
    );

    buttons.forEach((button) => {
      themeButtons[button.dataset.theme] = button;
    });

    /** Arrow keys move within the radio group, as a radiogroup should. */
    function onThemeKeydown(event) {
      const order = THEME_CHOICES.map((choice) => choice.value);
      const index = order.indexOf(theme.get());
      let next = null;
      if (event.key === 'ArrowRight' || event.key === 'ArrowDown') next = (index + 1) % order.length;
      if (event.key === 'ArrowLeft' || event.key === 'ArrowUp') {
        next = (index - 1 + order.length) % order.length;
      }
      if (next == null) return;
      event.preventDefault();
      theme.set(order[next]);
      themeButtons[order[next]].focus();
    }

    const group = dom.el(
      'div',
      {
        class: 'segmented',
        attrs: { role: 'radiogroup', 'aria-label': 'Theme' },
      },
      buttons
    );

    syncThemeControl();

    return buildSection(
      SECTIONS[1],
      [
        group,
        dom.el('p', {
          class: 'settings-hint',
          text:
            'Follow system matches your operating system and changes with it — including when ' +
            'it switches automatically in the evening.',
        }),
      ],
      'Choose how StudioOS looks. The change applies immediately and is remembered.'
    );
  }

  /* ======================================================================= */
  /* Preferences                                                             */
  /* ======================================================================= */

  /**
   * Only preferences that genuinely change behaviour appear here. The default
   * project type is used by the new-project form; the currency is used wherever
   * a project amount is shown and has no currency of its own.
   */
  function buildPreferencesSection() {
    const settings = storage.getSettings();

    const typeField = C.Input.create({
      label: 'Default shoot type',
      type: 'select',
      value: settings.defaultProjectType,
      options: PROJECT_TYPES.map((type) => ({ value: type.key, label: type.name })),
      helperText: 'Pre-selected when you create a project.',
      onChange: (event) => {
        storage.updateSettings({ defaultProjectType: event.target.value });
        flashSaved();
      },
    });

    const currencyField = C.Input.create({
      label: 'Currency',
      value: settings.currency || 'USD',
      placeholder: 'USD',
      helperText: 'Three-letter code (USD, EUR, GBP). Used for project amounts.',
      onInput: () => scheduleSave(commitCurrency),
    });
    currencyField.input.setAttribute('maxlength', '3');
    currencyField.input.setAttribute('autocapitalize', 'characters');
    currencyField.input.addEventListener('blur', () => saveNow(commitCurrency));

    function commitCurrency() {
      const value = currencyField.input.value.trim().toUpperCase();
      currencyField.input.value = value;
      // An empty or partial code would break Intl.NumberFormat, so fall back.
      storage.updateSettings({ currency: value.length === 3 ? value : 'USD' });
    }

    return buildSection(
      SECTIONS[2],
      [dom.el('div', { class: 'settings-grid' }, [typeField, currencyField])],
      'The defaults new work starts from. Changing these never alters existing projects.'
    );
  }

  /* ======================================================================= */
  /* Data management                                                         */
  /* ======================================================================= */

  function buildDataSection() {
    const exportButton = C.Button.create({
      label: 'Export backup',
      variant: 'secondary',
      icon: 'download',
      onClick: () => flows.exportBackup({ onDone: refreshLive }),
    });
    const importButton = C.Button.create({
      label: 'Import data',
      variant: 'secondary',
      icon: 'upload',
      onClick: () => flows.openImport({ onDone: onDataReplaced }),
    });
    const resetButton = C.Button.create({
      label: 'Reset StudioOS…',
      variant: 'destructive',
      icon: 'refresh',
      onClick: () => flows.openReset({ onDone: onDataReplaced }),
    });

    // Sample content is offered for removal only while some is present, so the
    // row is a live element that refreshLive() shows, hides and re-counts.
    live.sampleNote = dom.el('p', { class: 'settings-hint settings-sample__note' });
    live.sampleRow = dom.el('div', { class: 'settings-sample', hidden: true }, [
      live.sampleNote,
      C.Button.create({
        label: 'Remove sample projects…',
        variant: 'secondary',
        icon: 'trash',
        onClick: () => flows.removeSampleProjects({ onDone: onDataReplaced }),
      }),
    ]);

    live.storageBar = dom.el('span', { class: 'meter__fill', attrs: { 'aria-hidden': 'true' } });
    live.storageText = dom.el('span', { class: 'meter__text' });
    live.storageWarn = dom.el('p', { class: 'settings-warning', attrs: { role: 'status' }, hidden: true });
    live.lastExport = dom.el('p', { class: 'settings-hint' });
    live.counts = dom.el('p', { class: 'settings-hint' });

    const availability = storage.isAvailable()
      ? null
      : dom.el('p', { class: 'settings-warning' }, [
          dom.el('span', { html: icons.get('warning', { size: 16 }), attrs: { 'aria-hidden': 'true' } }),
          dom.el('span', {
            text:
              'This browser is not saving data (private browsing, or storage is blocked). ' +
              'Your work exists for this session only — export a backup before you close the tab.',
          }),
        ]);

    return buildSection(
      SECTIONS[3],
      [
        dom.el('div', { class: 'settings-actions' }, [exportButton, importButton, resetButton]),
        availability,
        dom.el('div', { class: 'meter' }, [
          dom.el('span', { class: 'meter__track' }, [live.storageBar]),
          live.storageText,
        ]),
        live.storageWarn,
        live.counts,
        live.lastExport,
        live.sampleRow,
      ].filter(Boolean),
      'Your data lives in this browser, on this device. Export regularly — a backup is the ' +
        'only copy that survives clearing your browser or moving to a new machine.'
    );
  }

  /** After an import or reset, every section may be showing stale values. */
  function onDataReplaced() {
    discardPendingSaves();
    build();
    if (StudioOS.modules.dashboard) StudioOS.modules.dashboard.render();
    // The replacement brought its own settings with it. A factory reset returns
    // `onboardingDismissed` to false, and an imported workspace may carry false
    // too — in either case the intro is owed again, and offering it here means
    // the rule is the same as it is at boot rather than waiting for a reload.
    StudioOS.modules.onboarding.maybeShow();
  }

  /* ======================================================================= */
  /* About                                                                   */
  /* ======================================================================= */

  /**
   * WHAT THIS SECTION MAY AND MAY NOT SAY
   *   It describes what this copy of StudioOS actually does, and nothing more.
   *   The privacy statements below are true of the implementation: the app makes
   *   no network requests, there is no StudioOS server to receive anything, and
   *   an exported backup is a plain file the user owns.
   *
   *   The licence is NOT settled. The LICENSE file in the folder is an explicit
   *   placeholder pending the final agreement, so this section says exactly that
   *   rather than describing terms that do not exist yet. None of this wording is
   *   a legal document, and it does not claim to have been reviewed as one.
   */
  const PRIVACY_POINTS = [
    'Your workspace is stored locally, in this browser, on this device — projects, ' +
      'prompts, resources, your studio profile and your preferences.',
    'StudioOS does not transmit your workspace data to StudioOS servers. The app makes no ' +
      'network requests at all: there is no account, no sync, no analytics, and no server ' +
      'involved in running it.',
    'Backups you export are ordinary JSON files saved to your device, and they stay under ' +
      'your control. StudioOS never uploads one — where a backup goes afterwards is entirely ' +
      'your choice.',
  ];

  function buildAboutSection() {
    const rows = [
      ['Version', `${config.appName} ${config.version}`],
      ['Licence', 'Final terms pending release preparation'],
      ['Data format', `Backup schema v${StudioOS.schema.CURRENT_VERSION}`],
      ['Connectivity', 'Runs fully offline. No account, no server, no tracking.'],
    ];

    return buildSection(
      SECTIONS[4],
      [
        dom.el(
          'dl',
          { class: 'deflist' },
          rows.map((row) =>
            dom.el('div', { class: 'deflist__row' }, [
              dom.el('dt', { class: 'deflist__label', text: row[0] }),
              dom.el('dd', { class: 'deflist__value', text: row[1] }),
            ])
          )
        ),

        dom.el('div', { class: 'settings-about__block' }, [
          dom.el('h3', { class: 'settings-about__title', text: 'Your data and your privacy' }),
          dom.el(
            'ul',
            { class: 'settings-about__list' },
            PRIVACY_POINTS.map((point) => dom.el('li', { text: point }))
          ),
          dom.el('p', {
            class: 'settings-hint',
            text:
              'Because the only copy lives in this browser, it goes when the browser storage ' +
              'for this folder goes — clearing site data, a different browser or a new machine ' +
              'all start you over. Exporting a backup is what protects against that.',
          }),
        ]),

        dom.el('div', { class: 'settings-about__block' }, [
          dom.el('h3', { class: 'settings-about__title', text: 'Licence' }),
          dom.el('p', {
            class: 'settings-hint',
            text:
              'The final licence terms for StudioOS are still being prepared for release. The ' +
              'LICENSE file included in this folder is a placeholder with interim terms, not a ' +
              'finished agreement, and this copy does not ship with a final commercial licence. ' +
              'This wording has not been reviewed by a lawyer and is not legal advice — it ' +
              'describes how the app behaves. The licence that ships with the released version ' +
              'will be the one that applies.',
          }),
        ]),

        dom.el('p', {
          class: 'settings-hint',
          text:
            'StudioOS runs entirely in your browser from a single folder. There is nothing to ' +
            'install, nothing to log in to, and no request ever leaves your machine — so it ' +
            'keeps working on a shoot with no signal, and keeps working years from now.',
        }),
        C.Button.create({
          label: 'Keyboard shortcuts',
          variant: 'ghost',
          onClick: () => StudioOS.keyboard.openHelp(),
        }),
      ],
      'What this copy of StudioOS is, what it does with your data, and where the licence stands.'
    );
  }

  /* ======================================================================= */
  /* Rail                                                                    */
  /* ======================================================================= */

  function buildRail() {
    const items = SECTIONS.map((section) => {
      const button = dom.el(
        'button',
        {
          class: 'settings-rail__item',
          type: 'button',
          dataset: { railSection: section.id },
          on: { click: () => goToSection(section.id, { focus: true }) },
        },
        [
          dom.el('span', {
            class: 'settings-rail__icon',
            html: icons.get(section.icon, { size: 16 }),
            attrs: { 'aria-hidden': 'true' },
          }),
          dom.el('span', { text: section.label }),
        ]
      );
      railButtons[section.id] = button;
      return dom.el('li', {}, [button]);
    });

    return dom.el('nav', { class: 'settings-rail', attrs: { 'aria-label': 'Settings sections' } }, [
      dom.el('ul', { class: 'settings-rail__list', attrs: { role: 'list' } }, items),
    ]);
  }

  function markRail(sectionId) {
    Object.keys(railButtons).forEach((id) => {
      const isActive = id === sectionId;
      railButtons[id].classList.toggle('is-active', isActive);
      if (isActive) {
        railButtons[id].setAttribute('aria-current', 'true');
      } else {
        railButtons[id].removeAttribute('aria-current');
      }
    });
  }

  /**
   * Scroll a section into view and mark the rail. Uses scrollIntoView rather
   * than a real anchor so the URL stays a route rather than gaining a second
   * kind of fragment.
   */
  function goToSection(sectionId, options) {
    const opts = options || {};
    const target = sectionsHost && sectionsHost.querySelector(`[data-section="${sectionId}"]`);
    if (!target) return;

    markRail(sectionId);
    target.scrollIntoView({
      behavior: utils.prefersReducedMotion() ? 'auto' : 'smooth',
      block: 'start',
    });

    if (opts.focus) {
      // Move the keyboard into the section, not just the eye.
      const focusable = target.querySelector(
        'input, select, textarea, button, [tabindex]:not([tabindex="-1"])'
      );
      if (focusable) focusable.focus({ preventScroll: true });
    }
  }

  /* ======================================================================= */
  /* Live figures                                                            */
  /* ======================================================================= */

  function refreshLive() {
    const summary = flows.storageSummary();
    if (live.storageBar) live.storageBar.style.width = `${Math.max(2, summary.percent)}%`;
    if (live.storageText) {
      live.storageText.textContent = `${summary.text} stored · about ${summary.percent}% of a typical browser allowance`;
    }
    if (live.storageWarn) {
      live.storageWarn.hidden = !summary.warn;
      live.storageWarn.textContent = summary.warn
        ? 'Storage is getting full. Export a backup, then archive or delete projects you no longer need.'
        : '';
    }

    if (live.counts) {
      const counts = StudioOS.schema.countRecords(storage.getData());
      live.counts.textContent =
        `${counts.projects} projects · ${counts.tasks} tasks · ` +
        `${counts.prompts} prompts · ${counts.resources} resources`;
    }

    if (live.sampleRow) {
      const samples = flows.sampleProjects().length;
      live.sampleRow.hidden = samples === 0;
      if (live.sampleNote) {
        live.sampleNote.textContent = samples
          ? `${samples} of these ${samples === 1 ? 'is a sample project' : 'are sample projects'} ` +
            'included with StudioOS. They are labelled Sample everywhere and are left out of ' +
            'your Dashboard figures once you have projects of your own.'
          : '';
      }
    }

    if (live.lastExport) {
      const settings = storage.getSettings();
      live.lastExport.textContent = settings.lastExportAt
        ? `Last export: ${utils.formatDate(settings.lastExportAt, {
            day: 'numeric',
            month: 'short',
            year: 'numeric',
          })} (${utils.formatAgo(settings.lastExportAt)})`
        : 'Last export: never. Now is a good time.';
    }
  }

  /* ======================================================================= */
  /* Build & render                                                          */
  /* ======================================================================= */

  function build() {
    if (!container) return;
    dom.clear(container);

    savedIndicator = dom.el('span', {
      class: 'save-indicator',
      attrs: { role: 'status', 'aria-live': 'polite' },
    });

    sectionsHost = dom.el('div', { class: 'settings__sections' }, [
      buildProfileSection(),
      buildAppearanceSection(),
      buildPreferencesSection(),
      buildDataSection(),
      buildAboutSection(),
    ]);

    container.append(
      dom.el('div', { class: 'settings' }, [
        dom.el('div', { class: 'settings__rail-col' }, [buildRail(), savedIndicator]),
        sectionsHost,
      ])
    );

    markRail(SECTIONS[0].id);
    refreshLive();
  }

  function mount(host) {
    if (!host) return;
    container = host;
    if (!editorFlushRegistered) {
      storage.registerEditorFlush(flushPendingSaves);
      editorFlushRegistered = true;
    }
    build();
    // The header toggle and the segmented control must never disagree.
    theme.subscribe(syncThemeControl);
  }

  /**
   * Called whenever Settings is shown. Figures are recomputed (data may have
   * changed elsewhere) and a `section` param scrolls to that section.
   * @param {Object} [params] { section? }
   */
  function render(params) {
    refreshLive();
    syncThemeControl();
    const section = params && params.section;
    if (section && railButtons[section]) goToSection(section);
  }

  StudioOS.modules = StudioOS.modules || {};
  StudioOS.modules.settings = { mount, render };
})((window.StudioOS = window.StudioOS || {}));
