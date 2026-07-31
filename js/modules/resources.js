/**
 * StudioOS — Resources module (global)
 * ============================================================================
 * The reference library: guides, checklists, contracts, pricing notes, links and
 * file references. One shared collection — projects link to these by id, so an
 * edit here reaches every project using the resource.
 *
 * All rendering, editing and destructive actions come from
 * StudioOS.resourceShared, which this page and a project's Resources tab both
 * use. This file is only the page: toolbar, filters, results and empty states.
 *
 * Public API: StudioOS.modules.resources
 *   - mount(container) — build into the page body (called once by the UI layer)
 *   - render()         — redraw the results (called when the page is shown)
 *
 * @see docs/PRD.md FR-32…FR-34
 * @see docs/UX-Spec.md §5.11 (Resources)
 */
(function (StudioOS) {
  'use strict';

  const { dom, storage, constants } = StudioOS;
  const C = StudioOS.components;
  const shared = StudioOS.resourceShared;
  const { RESOURCE_CATEGORIES, RESOURCE_KINDS } = constants;

  /** Which resources the library is showing. */
  const SCOPES = [
    { value: 'active', label: 'Active' },
    { value: 'favourites', label: 'Favourites' },
    { value: 'archived', label: 'Archived' },
    { value: 'all', label: 'All resources' },
  ];

  /** Ephemeral view state, like every other module's filters. */
  const view = { query: '', category: 'all', kind: 'all', scope: 'active' };

  const controls = { search: null, category: null, kind: null, scope: null };
  let container = null;
  let summaryEl = null;
  let resultsEl = null;

  /* ======================================================================= */
  /* Selecting                                                               */
  /* ======================================================================= */

  function matchesScope(resource) {
    switch (view.scope) {
      case 'favourites':
        return resource.favorite && !resource.archived;
      case 'archived':
        return resource.archived;
      case 'all':
        return true;
      default:
        return !resource.archived;
    }
  }

  function selectResources() {
    const needle = view.query.trim().toLowerCase();
    return storage
      .getResources()
      .filter((resource) => {
        if (!matchesScope(resource)) return false;
        if (view.category !== 'all' && resource.category !== view.category) return false;
        if (view.kind !== 'all' && resource.kind !== view.kind) return false;
        if (needle) {
          const haystack = [
            resource.title,
            resource.description,
            resource.note || '',
            resource.link || '',
            resource.items.map((item) => item.label).join(' '),
          ]
            .join(' ')
            .toLowerCase();
          if (haystack.indexOf(needle) === -1) return false;
        }
        return true;
      })
      .sort((a, b) => a.title.localeCompare(b.title));
  }

  /* ======================================================================= */
  /* Empty states                                                            */
  /* ======================================================================= */

  function clearFilters() {
    view.query = '';
    view.category = 'all';
    view.kind = 'all';
    view.scope = 'active';
    if (controls.search) controls.search.input.value = '';
    if (controls.category) controls.category.input.value = 'all';
    if (controls.kind) controls.kind.input.value = 'all';
    if (controls.scope) controls.scope.input.value = 'active';
    renderResults();
  }

  function buildEmptyState(total) {
    if (total === 0) {
      return C.EmptyState.create({
        icon: 'book',
        title: 'No resources yet',
        description:
          'Keep the material you reach for again and again — shoot-day checklists, ' +
          'contract terms, pricing notes, useful links. Link them to projects so ' +
          'they are there when you need them.',
        action: C.Button.create({
          label: 'New resource',
          variant: 'primary',
          icon: 'plus',
          onClick: () => shared.openEditor(null, { onSaved: renderResults }),
        }),
      });
    }

    if (view.scope === 'archived') {
      return C.EmptyState.create({
        icon: 'archive',
        title: 'No archived resources',
        description:
          'Archiving keeps a resource without it cluttering your library. Anything ' +
          'you archive will show up here.',
        action: C.Button.create({
          label: 'View active resources',
          variant: 'secondary',
          onClick: clearFilters,
        }),
      });
    }

    if (view.scope === 'favourites') {
      return C.EmptyState.create({
        icon: 'star',
        title: 'No favourites yet',
        description: 'Star the resources you use most and they will collect here.',
        action: C.Button.create({
          label: 'View all resources',
          variant: 'secondary',
          onClick: clearFilters,
        }),
      });
    }

    return C.EmptyState.create({
      icon: 'search',
      title: 'No resources match',
      description: view.query.trim()
        ? `Nothing matches “${view.query.trim()}”. Try a different word, or clear your filters.`
        : 'No resources match the filters you have selected.',
      action: C.Button.create({
        label: 'Clear filters',
        variant: 'secondary',
        onClick: clearFilters,
      }),
    });
  }

  /* ======================================================================= */
  /* Toolbar                                                                 */
  /* ======================================================================= */

  function toolbarSelect(ariaLabel, options, value, onChange) {
    const field = C.Input.create({
      type: 'select',
      value,
      options,
      className: 'projects__filter',
      onChange: (event) => onChange(event.target.value),
    });
    field.input.setAttribute('aria-label', ariaLabel);
    return field;
  }

  function buildToolbar() {
    controls.search = C.SearchInput.create({
      placeholder: 'Search resources',
      ariaLabel: 'Search resources',
      className: 'projects__search',
      onInput: (event) => {
        view.query = event.target.value;
        renderResults();
      },
    });

    controls.scope = toolbarSelect('Show resources', SCOPES, view.scope, (value) => {
      view.scope = value;
      renderResults();
    });

    controls.category = toolbarSelect(
      'Filter by category',
      [{ value: 'all', label: 'All categories' }].concat(
        RESOURCE_CATEGORIES.map((entry) => ({ value: entry.key, label: entry.name }))
      ),
      view.category,
      (value) => {
        view.category = value;
        renderResults();
      }
    );

    controls.kind = toolbarSelect(
      'Filter by type',
      [{ value: 'all', label: 'All types' }].concat(
        RESOURCE_KINDS.map((entry) => ({ value: entry.key, label: entry.name }))
      ),
      view.kind,
      (value) => {
        view.kind = value;
        renderResults();
      }
    );

    // The same two-group toolbar the Projects page uses: find on the left, act
    // on the right, each group wrapping as a unit. Layout only — the same
    // controls, the same handlers, the same `controls` references that the
    // filter reset writes back to.
    return dom.el('div', { class: 'projects__toolbar' }, [
      dom.el('div', { class: 'projects__toolbar-find' }, [
        controls.search,
        dom.el('div', { class: 'projects__filters' }, [
          controls.scope,
          controls.category,
          controls.kind,
        ]),
      ]),
      dom.el('div', { class: 'projects__toolbar-actions' }, [
        C.Button.create({
          label: 'New resource',
          variant: 'primary',
          icon: 'plus',
          onClick: () => shared.openEditor(null, { onSaved: renderResults }),
        }),
      ]),
    ]);
  }

  /* ======================================================================= */
  /* Render                                                                  */
  /* ======================================================================= */

  function renderResults() {
    if (!resultsEl) return;
    const all = storage.getResources();
    const list = selectResources();

    summaryEl.textContent = all.length
      ? list.length === all.length
        ? `${all.length} ${all.length === 1 ? 'resource' : 'resources'}`
        : `${list.length} of ${all.length} resources`
      : '';

    dom.clear(resultsEl);
    if (!list.length) {
      resultsEl.append(buildEmptyState(all.length));
      return;
    }
    resultsEl.append(
      dom.el(
        'div',
        // The grid and the card body are shared with the Prompt Library. The
        // extra class is a scoping hook only: it lets a resource-specific rule
        // exist without any chance of it reaching a prompt card.
        { class: 'prompt-grid resource-grid' },
        list.map((resource) => shared.buildCard(resource, { onChanged: renderResults }))
      )
    );
  }

  function mount(host) {
    if (!host) return;
    container = host;
    dom.clear(container);
    summaryEl = dom.el('p', { class: 'projects__summary', attrs: { 'aria-live': 'polite' } });
    resultsEl = dom.el('div', { class: 'library__results' });
    container.append(
      dom.el('div', { class: 'library' }, [buildToolbar(), summaryEl, resultsEl])
    );
    renderResults();
  }

  StudioOS.modules = StudioOS.modules || {};
  StudioOS.modules.resources = { mount, render: renderResults };
})((window.StudioOS = window.StudioOS || {}));
