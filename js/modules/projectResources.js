/**
 * StudioOS — Project ▸ Resources
 * ============================================================================
 * The reference material linked to one project.
 *
 * LINKS, NOT COPIES
 *   A project stores only `resourceIds`. The resources themselves live in the one
 *   shared collection, so editing a resource in the Resources module updates it
 *   here too, and removing it from a project only drops the link — the resource
 *   stays in the library. That is why the action here is "Remove from project"
 *   rather than "Delete".
 *
 * Cards and previews come from StudioOS.resourceShared, the same code the global
 * library uses.
 *
 * Public API: StudioOS.modules.projectResources
 *   - build(project, { onChanged }) → HTMLElement
 *
 * @see docs/UX-Spec.md §5.11, §4.12
 */
(function (StudioOS) {
  'use strict';

  const { dom, storage, constants } = StudioOS;
  const C = StudioOS.components;
  const shared = StudioOS.resourceShared;
  const { RESOURCE_CATEGORIES } = constants;

  /** Resolve project links to the shared resource records they reference. */
  function linkedResourcesFor(project) {
    const record = storage.get('projects', project.id) || project;
    const ids = Array.isArray(record.resourceIds) ? record.resourceIds : [];
    return storage
      .getResources()
      .filter((resource) => ids.indexOf(resource.id) !== -1)
      .sort((a, b) => a.title.localeCompare(b.title));
  }

  /**
   * @param {Object} project
   * @param {Object} [callbacks] { onChanged() }
   * @returns {HTMLElement}
   */
  function build(project, callbacks) {
    const cb = callbacks || {};
    const view = { query: '', category: 'all' };
    const controls = { search: null, category: null };

    let summaryEl = null;
    let resultsEl = null;

    function record() {
      return storage.get('projects', project.id) || project;
    }

    function persist() {
      if (typeof cb.onChanged === 'function') cb.onChanged();
    }

    /** The linked resources, in library order, skipping any that were deleted. */
    function linkedResources() {
      return linkedResourcesFor(record());
    }

    function selectResources() {
      const needle = view.query.trim().toLowerCase();
      return linkedResources().filter((resource) => {
        if (view.category !== 'all' && resource.category !== view.category) return false;
        if (!needle) return true;
        const haystack = [
          resource.title,
          resource.description,
          resource.note || '',
          resource.link || '',
          resource.items.map((item) => item.label).join(' '),
        ]
          .join(' ')
          .toLowerCase();
        return haystack.indexOf(needle) !== -1;
      });
    }

    /* --------------------------------------------------------------------- */
    /* Linking                                                              */
    /* --------------------------------------------------------------------- */

    function attach(resource) {
      const target = record();
      if (target.resourceIds.indexOf(resource.id) !== -1) return;
      target.resourceIds.push(resource.id);
      storage.put('projects', target);
      persist();
      renderResults();
      C.Toast.show({
        variant: 'success',
        title: 'Resource linked',
        message: `${resource.title} → ${target.title}`,
      });
    }

    /** Unlink only. The resource itself is untouched. */
    function removeLink(resource) {
      const target = record();
      const index = target.resourceIds.indexOf(resource.id);
      if (index === -1) return;
      target.resourceIds.splice(index, 1);
      storage.put('projects', target);
      persist();
      renderResults();
      C.Toast.show({
        variant: 'info',
        title: 'Removed from project',
        message: `${resource.title} is still in your Resources library.`,
        action: { label: 'Undo', onClick: () => attach(resource) },
      });
    }

    /**
     * Pick from the library. Only resources that are not already linked and not
     * archived are offered; the list filters as you type.
     */
    function openPicker() {
      const linkedIds = record().resourceIds;
      const available = storage
        .getResources()
        .filter((resource) => !resource.archived && linkedIds.indexOf(resource.id) === -1)
        .sort((a, b) => a.title.localeCompare(b.title));

      const listEl = dom.el('div', { class: 'picker__list' });
      const search = C.SearchInput.create({
        placeholder: 'Search your resources',
        ariaLabel: 'Search resources to link',
        onInput: () => renderList(),
      });

      function renderList() {
        const needle = search.input.value.trim().toLowerCase();
        const matches = available.filter((resource) =>
          !needle ||
          `${resource.title} ${resource.description}`.toLowerCase().indexOf(needle) !== -1
        );

        dom.clear(listEl);
        if (!matches.length) {
          listEl.append(
            dom.el('p', {
              class: 'section-card__empty',
              text: available.length
                ? 'Nothing matches that search.'
                : 'Every resource in your library is already linked to this project.',
            })
          );
          return;
        }

        matches.forEach((resource) => {
          const row = dom.el(
            'button',
            {
              class: 'picker__row',
              type: 'button',
              on: {
                click: () => {
                  modal.close();
                  attach(resource);
                },
              },
            },
            [
              dom.el('span', { class: 'picker__title', text: resource.title }),
              dom.el('span', {
                class: 'picker__meta',
                text: `${shared.categoryName(resource.category)} · ${shared.kindLabel(resource.kind)}`,
              }),
            ]
          );
          listEl.append(row);
        });
      }

      const close = C.Button.create({
        label: 'Done',
        variant: 'ghost',
        onClick: () => modal.close(),
      });

      const modal = C.Modal.create({
        title: 'Link a resource',
        size: 'md',
        body: dom.el('div', { class: 'picker' }, [
          dom.el('p', {
            class: 'picker__note',
            text:
              'Linking points this project at a resource in your library. The resource ' +
              'is shared, so it stays available everywhere.',
          }),
          search,
          listEl,
        ]),
        footer: [close],
      });

      renderList();
      modal.open();
      search.input.focus();
    }

    /* --------------------------------------------------------------------- */
    /* Render                                                               */
    /* --------------------------------------------------------------------- */

    function clearFilters() {
      view.query = '';
      view.category = 'all';
      if (controls.search) controls.search.input.value = '';
      if (controls.category) controls.category.input.value = 'all';
      renderResults();
    }

    function buildEmptyState(linkedCount) {
      if (linkedCount === 0) {
        const libraryCount = storage.getResources().filter((r) => !r.archived).length;
        return C.EmptyState.create({
          icon: 'book',
          title: 'No resources linked yet',
          description: libraryCount
            ? 'Link the checklists, contract terms or notes you want beside this project. ' +
              'They stay shared, so linking never copies anything.'
            : 'Your Resources library is empty. Add reference material there first, then ' +
              'link it to this project.',
          action: libraryCount
            ? C.Button.create({
                label: 'Link a resource',
                variant: 'primary',
                icon: 'attach',
                onClick: openPicker,
              })
            : null,
        });
      }

      return C.EmptyState.create({
        icon: 'search',
        title: 'No linked resources match',
        description: view.query.trim()
          ? `Nothing linked to this project matches “${view.query.trim()}”.`
          : 'No linked resources are in that category.',
        action: C.Button.create({
          label: 'Clear filters',
          variant: 'secondary',
          onClick: clearFilters,
        }),
      });
    }

    function renderResults() {
      if (!resultsEl) return;
      const linked = linkedResources();
      const list = selectResources();

      summaryEl.textContent = linked.length
        ? list.length === linked.length
          ? `${linked.length} linked ${linked.length === 1 ? 'resource' : 'resources'}`
          : `${list.length} of ${linked.length} linked resources`
        : '';

      dom.clear(resultsEl);
      if (!list.length) {
        resultsEl.append(buildEmptyState(linked.length));
        return;
      }
      resultsEl.append(
        dom.el(
          'div',
          { class: 'prompt-grid' },
          list.map((resource) =>
            shared.buildCard(resource, {
              mode: 'linked',
              onChanged: renderResults,
              onRemove: removeLink,
            })
          )
        )
      );
    }

    function buildToolbar() {
      controls.search = C.SearchInput.create({
        placeholder: 'Search linked resources',
        ariaLabel: 'Search linked resources',
        className: 'projects__search',
        onInput: (event) => {
          view.query = event.target.value;
          renderResults();
        },
      });

      controls.category = C.Input.create({
        type: 'select',
        value: view.category,
        className: 'projects__filter',
        options: [{ value: 'all', label: 'All categories' }].concat(
          RESOURCE_CATEGORIES.map((entry) => ({ value: entry.key, label: entry.name }))
        ),
        onChange: (event) => {
          view.category = event.target.value;
          renderResults();
        },
      });
      controls.category.input.setAttribute('aria-label', 'Filter linked resources by category');

      return dom.el('div', { class: 'projects__toolbar' }, [
        controls.search,
        controls.category,
        dom.el('div', { class: 'projects__toolbar-spacer' }),
        C.Button.create({
          label: 'Link a resource',
          variant: 'primary',
          icon: 'attach',
          onClick: openPicker,
        }),
      ]);
    }

    summaryEl = dom.el('p', { class: 'projects__summary', attrs: { 'aria-live': 'polite' } });
    resultsEl = dom.el('div', { class: 'library__results' });

    const root = dom.el('div', { class: 'library' }, [buildToolbar(), summaryEl, resultsEl]);
    renderResults();
    return root;
  }

  /**
   * Compact reference surface for Project → Workflow. It reads the same shared
   * records as the Resources tab and never copies or mutates them.
   */
  function buildContextual(project) {
    const record = storage.get('projects', project.id) || project;
    const resources = linkedResourcesFor(record);
    const manage = C.Button.create({
      label: 'Manage links',
      variant: 'ghost',
      size: 'sm',
      onClick: () =>
        StudioOS.router.navigate('projects', {
          projectId: record.id,
          tab: 'resources',
        }),
    });
    const head = dom.el('div', { class: 'workflow-context__head' }, [
      dom.el('div', {}, [
        dom.el('h3', { class: 'workflow-context__title', text: 'Linked resources' }),
        dom.el('p', {
          class: 'workflow-context__summary',
          text: `${resources.length} linked ${
            resources.length === 1 ? 'resource' : 'resources'
          }`,
        }),
      ]),
      manage,
    ]);

    const body = resources.length
      ? dom.el(
          'div',
          { class: 'workflow-context__list' },
          resources.map((resource) => {
            const openable = resource.kind === 'link' && !!resource.link;
            const primary = C.Button.create({
              label: openable ? 'Open' : 'View',
              variant: 'secondary',
              size: 'sm',
              icon: openable ? null : 'eye',
              iconRight: openable ? 'externalLink' : null,
              onClick: () =>
                openable ? shared.openLink(resource) : shared.openPreview(resource),
            });
            const copy = C.IconButton.create({
              icon: 'copy',
              ariaLabel: `Copy “${resource.title}”`,
              size: 'sm',
              onClick: () => shared.copyResource(resource),
            });
            copy.setAttribute('title', copy.getAttribute('aria-label'));

            return dom.el('article', { class: 'workflow-context__item' }, [
              dom.el('div', { class: 'workflow-context__item-body' }, [
                dom.el('h4', { class: 'workflow-context__item-title', text: resource.title }),
                dom.el('p', {
                  class: 'workflow-context__item-copy',
                  text:
                    resource.description ||
                    `${shared.categoryName(resource.category)} · ${shared.kindLabel(resource.kind)}`,
                }),
              ]),
              dom.el('div', { class: 'workflow-context__item-actions' }, [primary, copy]),
            ]);
          })
        )
      : dom.el('p', {
          class: 'section-card__empty',
          text: 'No resources are linked to this project yet.',
        });

    return C.Card.create({
      className: 'workflow-context__section',
      children: [head, body],
    });
  }

  StudioOS.modules = StudioOS.modules || {};
  StudioOS.modules.projectResources = { build, buildContextual, linkedResourcesFor };
})((window.StudioOS = window.StudioOS || {}));
