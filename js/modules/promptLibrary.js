/**
 * StudioOS — Workflow ▸ Prompt Library
 * ============================================================================
 * The library of reusable written templates: browse, search, filter by category
 * and stage, favourite, copy to the clipboard, and manage your own.
 *
 * A "prompt" is a piece of text you reuse — an inquiry reply, a discovery
 * questionnaire, a posing cue. There is no AI here and no network access; copying
 * puts the text on your clipboard and you send it from your own tools.
 *
 * BUNDLED vs YOUR OWN
 *   Prompts shipped with StudioOS are marked `bundled` and are offered
 *   Duplicate rather than Edit, so the originals stay intact as a reference
 *   (UX-Spec §5.9). Duplicating gives you an editable copy. Anything you create
 *   or duplicate is yours to edit freely. If the bundled set is deleted, the
 *   empty state offers to restore it.
 *
 * ONE IMPLEMENTATION, TWO PLACES
 *   This module renders both the global library (Workflow ▸ Prompt Library) and
 *   the Templates tab inside a project. Pass a `project` and it switches to
 *   browse mode: authoring actions are hidden, the stage filter starts on the
 *   project's current stage, and copying fills the placeholders in from that
 *   project's details. Without a `project` it is the full manager.
 *
 * Tokens such as {{clientName}} are copied literally in the global library,
 * because there is no project to fill them from; inside a project they are
 * substituted (PRD FR-31).
 *
 * Public API: StudioOS.modules.promptLibrary
 *   - build({ onChanged, project }) → HTMLElement
 *
 * @see docs/PRD.md FR-26…FR-31
 * @see docs/UX-Spec.md §5.9 (Workflow — Prompt Library), §4.11 (Prompt card)
 */
(function (StudioOS) {
  'use strict';

  const { dom, storage, schema, constants, utils } = StudioOS;
  const C = StudioOS.components;
  const { PROMPT_CATEGORIES, CONTENT_SOURCE } = constants;

  const TOKEN_PATTERN = /\{\{\s*\w+\s*\}\}/;

  /**
   * Copy text to the clipboard. Uses the async Clipboard API where available and
   * falls back to a hidden textarea, which keeps copying working under file://
   * in every supported browser.
   * @returns {Promise<boolean>}
   */
  function copyText(text) {
    if (navigator.clipboard && navigator.clipboard.writeText) {
      return navigator.clipboard.writeText(text).then(
        () => true,
        () => legacyCopy(text)
      );
    }
    return Promise.resolve(legacyCopy(text));
  }

  function legacyCopy(text) {
    try {
      const area = dom.el('textarea', { value: text, class: 'u-visually-hidden' });
      area.setAttribute('readonly', 'readonly');
      document.body.appendChild(area);
      area.select();
      const ok = document.execCommand('copy');
      document.body.removeChild(area);
      return ok;
    } catch (err) {
      return false;
    }
  }

  /** Resolve a prompt exactly as it will be copied for one project. */
  function resolveProjectBody(prompt, project) {
    if (!project) return prompt.body;
    const record = storage.get('projects', project.id) || project;
    return utils.applyTokens(
      prompt.body,
      StudioOS.projectShared.tokensFor(record, storage.getStages())
    );
  }

  /**
   * Shared copy path for both the Templates tab and the compact Workflow
   * context. Keeping substitution and fallback messaging here prevents the two
   * project surfaces from drifting.
   */
  function copyResolvedPrompt(prompt, project, button) {
    const text = resolveProjectBody(prompt, project);
    const record = project ? storage.get('projects', project.id) || project : null;
    return copyText(text).then((ok) => {
      if (!ok) {
        C.Toast.show({
          variant: 'error',
          title: "Couldn't copy",
          message: 'Select the text in the prompt and copy it manually.',
        });
        return false;
      }

      if (button) {
        const label = button.querySelector('.btn__label');
        if (label) {
          const previous = label.textContent;
          label.textContent = 'Copied';
          setTimeout(() => {
            label.textContent = previous;
          }, 1600);
        }
      }

      let message = prompt.title;
      if (record) {
        message = TOKEN_PATTERN.test(text)
          ? 'Filled in from this project. Some placeholders had no value yet.'
          : `Filled in with ${record.title}’s details.`;
      } else if (TOKEN_PATTERN.test(text)) {
        message = 'Placeholders like {{clientName}} were copied as-is.';
      }
      C.Toast.show({ variant: 'success', title: 'Copied to clipboard', message });
      return true;
    });
  }

  /**
   * Build the prompt library panel.
   * @param {Object} [callbacks] { onChanged() }
   * @returns {HTMLElement}
   */
  function build(options) {
    const cb = options || {};
    /** When set, this is the Templates tab of a project rather than the library. */
    const project = cb.project || null;
    const inProject = !!project;

    /** Ephemeral view state — resets with the app, like the Projects filters. */
    const view = {
      query: '',
      category: 'all',
      // Inside a project, open on the stage the project is actually in.
      stageKey: inProject ? project.currentStage : 'all',
      favouritesOnly: false,
    };

    /** The text to copy or preview: substituted in a project, literal outside. */
    function resolveBody(prompt) {
      return resolveProjectBody(prompt, inProject ? project : null);
    }

    const controls = { search: null, stage: null, chips: [], favourites: null };
    let summaryEl = null;
    let resultsEl = null;

    function persist() {
      if (typeof cb.onChanged === 'function') cb.onChanged();
    }

    /* --------------------------------------------------------------------- */
    /* Selecting                                                            */
    /* --------------------------------------------------------------------- */

    function categoryName(key) {
      const match = PROMPT_CATEGORIES.filter((entry) => entry.key === key);
      return match.length ? match[0].name : key;
    }

    function selectPrompts() {
      const needle = view.query.trim().toLowerCase();
      return storage
        .getPrompts()
        .filter((prompt) => {
          if (view.category !== 'all' && prompt.category !== view.category) return false;
          if (view.stageKey === 'none' && prompt.stageKey) return false;
          if (view.stageKey !== 'all' && view.stageKey !== 'none' && prompt.stageKey !== view.stageKey) {
            return false;
          }
          if (view.favouritesOnly && !prompt.favorite) return false;
          if (needle && `${prompt.title} ${prompt.body}`.toLowerCase().indexOf(needle) === -1) {
            return false;
          }
          return true;
        })
        .sort((a, b) => a.title.localeCompare(b.title));
    }

    /* --------------------------------------------------------------------- */
    /* Actions                                                              */
    /* --------------------------------------------------------------------- */

    function openEditor(prompt) {
      const isEdit = !!prompt;
      const stages = storage.getStages();

      const titleField = C.Input.create({
        label: 'Title',
        required: true,
        value: isEdit ? prompt.title : '',
        placeholder: 'Inquiry reply — first response',
      });
      const categoryField = C.Input.create({
        label: 'Category',
        type: 'select',
        value: isEdit ? prompt.category : PROMPT_CATEGORIES[0].key,
        options: PROMPT_CATEGORIES.map((entry) => ({ value: entry.key, label: entry.name })),
      });
      const stageField = C.Input.create({
        label: 'Workflow stage',
        type: 'select',
        value: isEdit && prompt.stageKey ? prompt.stageKey : '',
        options: [{ value: '', label: 'Any stage' }].concat(
          stages.map((stage) => ({ value: stage.key, label: stage.name }))
        ),
        helperText: 'Used to surface this prompt at the right point in a project.',
      });
      const bodyField = C.Input.create({
        label: 'Prompt',
        type: 'textarea',
        rows: 10,
        required: true,
        value: isEdit ? prompt.body : '',
        placeholder: 'Hi {{clientName}},\n\n…',
        helperText:
          'Use {{clientName}}, {{projectTitle}}, {{sessionDate}}, {{location}} or ' +
          '{{studioName}} and they will be filled in when you copy from a project.',
      });

      const save = C.Button.create({
        label: isEdit ? 'Save prompt' : 'Create prompt',
        variant: 'primary',
        onClick: () => submit(),
      });
      const cancel = C.Button.create({
        label: 'Cancel',
        variant: 'ghost',
        onClick: () => modal.close(),
      });

      function validate() {
        save.setDisabled(!titleField.getValue().trim() || !bodyField.getValue().trim());
      }

      function submit() {
        const title = titleField.getValue().trim();
        const body = bodyField.getValue().trim();
        if (!title) {
          titleField.setError('Give the prompt a title.');
          titleField.focus();
          return;
        }
        if (!body) {
          bodyField.setError('Write the prompt text.');
          bodyField.focus();
          return;
        }

        if (isEdit) {
          const record = storage.get('prompts', prompt.id);
          if (!record) return;
          record.title = title;
          record.body = body;
          record.category = categoryField.getValue();
          record.stageKey = stageField.getValue() || null;
          storage.put('prompts', record);
        } else {
          storage.put(
            'prompts',
            schema.createPrompt({
              title,
              body,
              category: categoryField.getValue(),
              stageKey: stageField.getValue() || null,
              source: CONTENT_SOURCE.USER,
            })
          );
        }

        modal.close();
        persist();
        renderResults();
        C.Toast.show({
          variant: 'success',
          title: isEdit ? 'Prompt saved' : 'Prompt created',
          message: title,
        });
      }

      [titleField, bodyField].forEach((field) => {
        field.input.addEventListener('input', () => {
          if (field.getValue().trim()) field.setError(null);
          validate();
        });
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
        [titleField, dom.el('div', { class: 'project-form__row' }, [categoryField, stageField]), bodyField]
      );

      const modal = C.Modal.create({
        title: isEdit ? 'Edit prompt' : 'New prompt',
        size: 'lg',
        body: form,
        footer: [cancel, save],
      });
      modal.open();
      validate();
      titleField.focus();
    }

    function duplicatePrompt(prompt) {
      const copy = schema.createPrompt({
        title: `${prompt.title} (copy)`,
        body: prompt.body,
        category: prompt.category,
        stageKey: prompt.stageKey,
        favorite: false,
        // A duplicate is yours, so it becomes fully editable.
        source: CONTENT_SOURCE.USER,
      });
      storage.put('prompts', copy);
      persist();
      renderResults();
      C.Toast.show({
        variant: 'success',
        title: 'Prompt duplicated',
        message: `${copy.title} — yours to edit.`,
      });
    }

    function toggleFavourite(prompt) {
      const record = storage.get('prompts', prompt.id);
      if (!record) return;
      record.favorite = !record.favorite;
      storage.put('prompts', record);
      persist();
      renderResults();
    }

    function confirmDelete(prompt) {
      const cancel = C.Button.create({
        label: 'Cancel',
        variant: 'ghost',
        onClick: () => modal.close(),
      });
      const remove = C.Button.create({
        label: 'Delete prompt',
        variant: 'destructive',
        icon: 'trash',
        onClick: () => {
          modal.close();
          deletePrompt(prompt);
        },
      });

      const note =
        prompt.source === CONTENT_SOURCE.BUNDLED
          ? 'This is one of the prompts included with StudioOS. You can bring the ' +
            'whole starter set back later from the empty library screen.'
          : 'This prompt is only stored in StudioOS, so deleting it removes the text.';

      const modal = C.Modal.create({
        title: 'Delete this prompt?',
        size: 'sm',
        body: dom.el('div', { class: 'confirm-body' }, [
          dom.el('p', { text: `“${prompt.title}” will be removed from your library.` }),
          dom.el('p', { class: 'confirm-body__note', text: note }),
        ]),
        footer: [cancel, remove],
      });
      modal.open();
      cancel.focus();
    }

    function deletePrompt(prompt) {
      const removed = utils.deepClone(storage.get('prompts', prompt.id));
      storage.remove('prompts', prompt.id);
      persist();
      renderResults();
      C.Toast.show({
        variant: 'info',
        title: 'Prompt deleted',
        message: removed.title,
        duration: 8000,
        action: {
          label: 'Undo',
          onClick: () => {
            storage.put('prompts', removed);
            persist();
            renderResults();
            C.Toast.show({ variant: 'success', title: 'Prompt restored', message: removed.title });
          },
        },
      });
    }

    function copyPrompt(prompt, button) {
      return copyResolvedPrompt(prompt, inProject ? project : null, button);
    }

    /** Show the whole prompt — substituted when opened inside a project. */
    function openPreview(prompt) {
      const text = resolveBody(prompt);
      const copyButton = C.Button.create({
        label: 'Copy',
        variant: 'primary',
        icon: 'copy',
        onClick: () => copyPrompt(prompt, copyButton),
      });
      const close = C.Button.create({
        label: 'Close',
        variant: 'ghost',
        onClick: () => modal.close(),
      });

      const body = [dom.el('pre', { class: 'prompt-preview', text })];
      if (inProject) {
        body.unshift(
          dom.el('p', {
            class: 'prompt-preview__note',
            text: `Placeholders filled in from ${project.title}.`,
          })
        );
      }

      const modal = C.Modal.create({
        title: prompt.title,
        size: 'lg',
        body: dom.el('div', { class: 'prompt-preview__wrap' }, body),
        footer: [close, copyButton],
      });
      modal.open();
      copyButton.focus();
    }

    function restoreStarterPrompts() {
      const bundled = StudioOS.seedData.createBundledPrompts();
      const existing = storage.getPrompts().map((prompt) => prompt.id);
      let added = 0;
      bundled.forEach((prompt) => {
        if (existing.indexOf(prompt.id) !== -1) return;
        storage.put('prompts', schema.createPrompt(prompt));
        added += 1;
      });
      persist();
      renderResults();
      C.Toast.show({
        variant: 'success',
        title: added ? 'Starter prompts restored' : 'Nothing to restore',
        message: added ? `${added} prompts added back to your library.` : 'They are all here already.',
      });
    }

    /* --------------------------------------------------------------------- */
    /* Prompt card                                                          */
    /* --------------------------------------------------------------------- */

    function buildCard(prompt) {
      const stages = storage.getStages();
      const isBundled = prompt.source === CONTENT_SOURCE.BUNDLED;

      const meta = [C.Badge.create({ label: categoryName(prompt.category), variant: 'neutral' })];
      if (prompt.stageKey) {
        const stage = stages.filter((entry) => entry.key === prompt.stageKey)[0];
        if (stage) {
          const badge = C.Badge.create({ label: stage.name, variant: 'neutral', dot: true });
          badge.classList.add('stage-badge');
          badge.setAttribute('data-stage-order', String(stage.order));
          meta.push(badge);
        }
      }
      // Bundled prompts carry no badge: on a fresh install every prompt is
      // bundled, so a badge on every card would be noise. The action set is the
      // signal — bundled prompts offer Duplicate where yours offer Edit.

      const favourite = C.IconButton.create({
        icon: prompt.favorite ? 'starFilled' : 'star',
        ariaLabel: prompt.favorite
          ? `Remove “${prompt.title}” from favourites`
          : `Add “${prompt.title}” to favourites`,
        size: 'sm',
        className: prompt.favorite ? 'is-favourite' : '',
        onClick: () => toggleFavourite(prompt),
      });
      favourite.setAttribute('aria-pressed', prompt.favorite ? 'true' : 'false');
      favourite.setAttribute('title', favourite.getAttribute('aria-label'));

      const copyButton = C.Button.create({
        label: 'Copy',
        variant: 'secondary',
        size: 'sm',
        icon: 'copy',
        onClick: () => copyPrompt(prompt, copyButton),
      });

      // Preview is available everywhere. Authoring actions belong to the library:
      // inside a project this is a place to use prompts, not to manage them.
      const actions = [
        C.IconButton.create({
          icon: 'eye',
          ariaLabel: `Preview “${prompt.title}”`,
          size: 'sm',
          onClick: () => openPreview(prompt),
        }),
      ];

      if (!inProject) {
        // Bundled prompts offer Duplicate instead of Edit, so the originals stay
        // intact as a reference (UX-Spec §5.9).
        actions.push(
          isBundled
            ? C.IconButton.create({
                icon: 'copy',
                ariaLabel: `Duplicate “${prompt.title}” to edit it`,
                size: 'sm',
                onClick: () => duplicatePrompt(prompt),
              })
            : C.IconButton.create({
                icon: 'edit',
                ariaLabel: `Edit “${prompt.title}”`,
                size: 'sm',
                onClick: () => openEditor(prompt),
              }),
          C.IconButton.create({
            icon: 'trash',
            ariaLabel: `Delete “${prompt.title}”`,
            size: 'sm',
            className: 'icon-btn--danger',
            onClick: () => confirmDelete(prompt),
          })
        );
      }
      actions.forEach((button) => button.setAttribute('title', button.getAttribute('aria-label')));

      return C.Card.create({
        className: 'prompt-card',
        children: [
          dom.el('div', { class: 'prompt-card__head' }, [
            dom.el('div', { class: 'prompt-card__meta' }, meta),
            favourite,
          ]),
          // The level depends on what sits above the card. In the standalone
          // library the only heading above is the page h1, so an h3 skipped a
          // level; inside a project the workspace title is already an h2, so
          // h3 is the correct child of it. Purely semantic: reset.css makes
          // headings inherit size and weight, so nothing moves on screen.
          dom.el(inProject ? 'h3' : 'h2', { class: 'prompt-card__title', text: prompt.title }),
          dom.el('p', { class: 'prompt-card__body', text: prompt.body }),
          dom.el('div', { class: 'prompt-card__footer' }, [
            copyButton,
            dom.el('div', { class: 'prompt-card__actions' }, actions),
          ]),
        ],
      });
    }

    /* --------------------------------------------------------------------- */
    /* Empty states                                                         */
    /* --------------------------------------------------------------------- */

    function clearFilters() {
      view.query = '';
      view.category = 'all';
      view.stageKey = 'all';
      view.favouritesOnly = false;
      if (controls.search) controls.search.input.value = '';
      if (controls.stage) controls.stage.input.value = 'all';
      syncChips();
      syncFavouritesButton();
      renderResults();
    }

    function buildEmptyState(total) {
      // Inside a project the library is read-only, so point at where to add.
      if (total === 0 && inProject) {
        return C.EmptyState.create({
          icon: 'copy',
          title: 'No prompts yet',
          description:
            'Prompts are the messages you reuse — inquiry replies, questionnaires, ' +
            'delivery notes. Add them in Workflow ▸ Prompt Library and they will ' +
            'appear here, ready to copy with this project’s details filled in.',
        });
      }

      if (total === 0) {
        return C.EmptyState.create({
          icon: 'copy',
          title: 'Your prompt library is empty',
          description:
            'Prompts are the messages and questions you reuse — inquiry replies, ' +
            'questionnaires, delivery notes. Write your own, or bring back the set ' +
            'StudioOS ships with.',
          action: [
            C.Button.create({
              label: 'New prompt',
              variant: 'primary',
              icon: 'plus',
              onClick: () => openEditor(null),
            }),
            C.Button.create({
              label: 'Restore starter prompts',
              variant: 'secondary',
              icon: 'restore',
              onClick: restoreStarterPrompts,
            }),
          ],
        });
      }

      if (view.favouritesOnly) {
        return C.EmptyState.create({
          icon: 'star',
          title: 'No favourites yet',
          description: 'Star the prompts you reach for most and they will collect here.',
          action: C.Button.create({
            label: 'Show all prompts',
            variant: 'secondary',
            onClick: clearFilters,
          }),
        });
      }

      return C.EmptyState.create({
        icon: 'search',
        title: 'No prompts match',
        description: view.query.trim()
          ? `Nothing matches “${view.query.trim()}”. Try a different word, or clear your filters.`
          : 'No prompts match the filters you have selected.',
        action: C.Button.create({
          label: 'Clear filters',
          variant: 'secondary',
          onClick: clearFilters,
        }),
      });
    }

    /* --------------------------------------------------------------------- */
    /* Toolbar                                                              */
    /* --------------------------------------------------------------------- */

    function syncChips() {
      controls.chips.forEach((entry) => {
        const isActive = entry.value === view.category;
        entry.el.classList.toggle('is-active', isActive);
        entry.el.setAttribute('aria-pressed', isActive ? 'true' : 'false');
      });
    }

    function syncFavouritesButton() {
      if (!controls.favourites) return;
      controls.favourites.classList.toggle('is-active', view.favouritesOnly);
      controls.favourites.setAttribute('aria-pressed', view.favouritesOnly ? 'true' : 'false');
    }

    function buildChips() {
      const entries = [{ value: 'all', label: 'All' }].concat(
        PROMPT_CATEGORIES.map((entry) => ({ value: entry.key, label: entry.name }))
      );
      controls.chips = entries.map((entry) => {
        const button = dom.el('button', {
          class: 'chip',
          type: 'button',
          text: entry.label,
          on: {
            click: () => {
              view.category = entry.value;
              syncChips();
              renderResults();
            },
          },
        });
        return { value: entry.value, el: button };
      });
      syncChips();
      return dom.el(
        'div',
        { class: 'chip-row', attrs: { role: 'group', 'aria-label': 'Filter by category' } },
        controls.chips.map((entry) => entry.el)
      );
    }

    function buildToolbar() {
      const stages = storage.getStages();

      controls.search = C.SearchInput.create({
        placeholder: 'Search prompts',
        ariaLabel: 'Search prompts',
        className: 'projects__search',
        onInput: (event) => {
          view.query = event.target.value;
          renderResults();
        },
      });

      controls.stage = C.Input.create({
        type: 'select',
        value: view.stageKey,
        className: 'projects__filter',
        options: [{ value: 'all', label: 'Any stage' }, { value: 'none', label: 'No stage' }].concat(
          stages.map((stage) => ({ value: stage.key, label: stage.name }))
        ),
        onChange: (event) => {
          view.stageKey = event.target.value;
          renderResults();
        },
      });
      controls.stage.input.setAttribute('aria-label', 'Filter by workflow stage');

      controls.favourites = C.Button.create({
        label: 'Favourites',
        variant: 'secondary',
        icon: 'star',
        className: 'toggle-btn',
        onClick: () => {
          view.favouritesOnly = !view.favouritesOnly;
          syncFavouritesButton();
          renderResults();
        },
      });
      syncFavouritesButton();

      const row = [
        controls.search,
        controls.stage,
        controls.favourites,
        dom.el('div', { class: 'projects__toolbar-spacer' }),
      ];
      if (!inProject) {
        row.push(
          C.Button.create({
            label: 'New prompt',
            variant: 'primary',
            icon: 'plus',
            onClick: () => openEditor(null),
          })
        );
      }

      const children = [dom.el('div', { class: 'projects__toolbar' }, row), buildChips()];
      if (inProject) {
        children.unshift(
          dom.el('p', {
            class: 'library__note',
            text:
              'Your prompt library, filtered to this project’s stage. Copying fills ' +
              'in the client name, dates and location from this project.',
          })
        );
      }
      return dom.el('div', { class: 'library__toolbar' }, children);
    }

    /* --------------------------------------------------------------------- */
    /* Render                                                               */
    /* --------------------------------------------------------------------- */

    function renderResults() {
      if (!resultsEl) return;
      const total = storage.getPrompts().length;
      const list = selectPrompts();

      summaryEl.textContent = total
        ? list.length === total
          ? `${total} ${total === 1 ? 'prompt' : 'prompts'}`
          : `${list.length} of ${total} prompts`
        : '';

      dom.clear(resultsEl);
      if (!list.length) {
        resultsEl.append(buildEmptyState(total));
        return;
      }
      resultsEl.append(
        dom.el('div', { class: 'prompt-grid' }, list.map(buildCard))
      );
    }

    summaryEl = dom.el('p', { class: 'projects__summary', attrs: { 'aria-live': 'polite' } });
    resultsEl = dom.el('div', { class: 'library__results' });

    const root = dom.el('div', { class: 'library' }, [buildToolbar(), summaryEl, resultsEl]);
    renderResults();
    return root;
  }

  /**
   * Compact, current-stage-only prompt surface for Project → Workflow.
   * Records remain in the global library; this is a filtered read with the same
   * token-aware copy behavior as the full Templates tab.
   */
  function buildContextual(project) {
    const record = storage.get('projects', project.id) || project;
    const stages = storage.getStages();
    const stage = stages.filter((entry) => entry.key === record.currentStage)[0];
    const prompts = storage
      .getPrompts()
      .filter((prompt) => prompt.stageKey === record.currentStage)
      .sort((a, b) => a.title.localeCompare(b.title));

    const manage = C.Button.create({
      label: 'Manage prompts',
      variant: 'ghost',
      size: 'sm',
      onClick: () => StudioOS.router.navigate('workflow', { tab: 'prompts' }),
    });
    const head = dom.el('div', { class: 'workflow-context__head' }, [
      dom.el('div', {}, [
        dom.el('h3', {
          class: 'workflow-context__title',
          text: `Prompts for ${stage ? stage.name : 'this stage'}`,
        }),
        dom.el('p', {
          class: 'workflow-context__summary',
          text: `${prompts.length} ${prompts.length === 1 ? 'prompt' : 'prompts'}`,
        }),
      ]),
      manage,
    ]);

    const body = prompts.length
      ? dom.el(
          'div',
          { class: 'workflow-context__list' },
          prompts.map((prompt) => {
            const copy = C.Button.create({
              label: 'Copy',
              variant: 'secondary',
              size: 'sm',
              icon: 'copy',
              onClick: () => copyResolvedPrompt(prompt, record, copy),
            });
            return dom.el('article', { class: 'workflow-context__item' }, [
              dom.el('div', { class: 'workflow-context__item-body' }, [
                dom.el('h4', { class: 'workflow-context__item-title', text: prompt.title }),
                dom.el('p', {
                  class: 'workflow-context__item-copy',
                  text: resolveProjectBody(prompt, record),
                }),
              ]),
              copy,
            ]);
          })
        )
      : dom.el('p', {
          class: 'section-card__empty',
          text: 'No prompts are tagged to this stage yet.',
        });

    return C.Card.create({
      className: 'workflow-context__section',
      children: [head, body],
    });
  }

  StudioOS.modules = StudioOS.modules || {};
  StudioOS.modules.promptLibrary = {
    build,
    buildContextual,
    copyText,
    resolveProjectBody,
  };
})((window.StudioOS = window.StudioOS || {}));
