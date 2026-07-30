/**
 * StudioOS — Empty State component
 * ============================================================================
 * A calm, centered placeholder: icon, title, description, and an optional
 * action slot. Formalizes the pattern the shell already uses (`.empty-state`).
 *
 * Public API: StudioOS.components.EmptyState.create(options) → HTMLElement
 *   options: {
 *     icon?,          // icon name (string) OR an HTMLElement
 *     title,
 *     description?,
 *     action?,        // HTMLElement | HTMLElement[] placed in the action slot
 *     compact?,       // tighter spacing + title as a <p>, for nesting inside a
 *                     // section card that already carries the heading
 *     variant?,       // 'no-results' — see below
 *     query?,         // the search text, named in the no-results title
 *     filters?,       // [{ label, value }] active filters, named in the body
 *     className?
 *   }
 *
 * EMPTY vs NO RESULTS
 *   "You have no projects" and "your filters match nothing" are different
 *   situations that have always looked identical. `variant: 'no-results'` is the
 *   second one: it names the query, names every active filter, and offers one
 *   way out. It deliberately does not offer a create action — the user is
 *   searching, not creating.
 *
 *   Additive only. Omit `variant` and the rendered markup is exactly what it was
 *   before, so every existing caller is unchanged.
 *
 * @see docs/UX-Spec.md §4.16
 */
(function (StudioOS) {
  'use strict';

  const { dom, icons } = StudioOS;
  const C = StudioOS.components;

  function iconNode(icon) {
    if (icon == null) return null;
    if (typeof icon === 'string') {
      return dom.el('span', { class: 'empty-state__icon', html: icons.get(icon, { size: 24 }) });
    }
    // Assume an element/icon markup host.
    const host = dom.el('span', { class: 'empty-state__icon' });
    host.append(icon);
    return host;
  }

  /** The filters line: "Stage: Booking · Type: Wedding", each value emphasised. */
  function filterLine(filters) {
    const list = (Array.isArray(filters) ? filters : []).filter(Boolean);
    if (!list.length) return null;
    const nodes = [];
    list.forEach((entry, index) => {
      if (index) nodes.push(dom.el('span', { text: '·' }));
      nodes.push(
        dom.el('span', {}, [
          dom.el('span', { text: `${entry.label}: ` }),
          dom.el('span', { class: 'no-results__filter', text: String(entry.value) }),
        ])
      );
    });
    return dom.el('div', { class: 'no-results__filters' }, nodes);
  }

  function create(options) {
    const o = options || {};
    const isNoResults = o.variant === 'no-results';
    const classes = ['empty-state'];
    if (o.compact) classes.push('empty-state--compact');
    if (isNoResults) classes.push('empty-state--no-results');
    if (o.className) classes.push(o.className);

    const children = [];
    const ic = iconNode(o.icon);
    if (ic) children.push(ic);

    if (isNoResults) {
      // The title names the query so the user can see what was actually
      // searched for, rather than a generic "nothing found".
      const heading = o.query
        ? dom.el(o.compact ? 'p' : 'h2', { class: 'empty-state__title' }, [
            dom.el('span', { text: o.title || 'Nothing matches ' }),
            dom.el('span', { class: 'no-results__query', text: `“${o.query}”` }),
          ])
        : dom.el(o.compact ? 'p' : 'h2', {
            class: 'empty-state__title',
            text: o.title || 'Nothing matches your filters',
          });
      children.push(heading);

      if (o.description) {
        children.push(dom.el('p', { class: 'empty-state__text', text: o.description }));
      }
      const filters = filterLine(o.filters);
      if (filters) children.push(filters);

      if (o.action) {
        const slot = dom.el('div', { class: 'empty-state__action' });
        (Array.isArray(o.action) ? o.action : [o.action]).forEach((a) => a && slot.append(a));
        children.push(slot);
      }
      return dom.el('div', { class: classes.join(' ') }, children);
    }

    if (o.title) {
      // A compact empty state sits INSIDE a titled section card, so its title is
      // a paragraph rather than a second heading at the same level — otherwise
      // the document grows a duplicate <h2> that screen readers announce as a
      // new section.
      children.push(
        dom.el(o.compact ? 'p' : 'h2', { class: 'empty-state__title', text: o.title })
      );
    }
    if (o.description) {
      children.push(dom.el('p', { class: 'empty-state__text', text: o.description }));
    }
    if (o.action) {
      const slot = dom.el('div', { class: 'empty-state__action' });
      const actions = Array.isArray(o.action) ? o.action : [o.action];
      actions.forEach((a) => a && slot.append(a));
      children.push(slot);
    }

    return dom.el('div', { class: classes.join(' ') }, children);
  }

  C.EmptyState = { create };
})((window.StudioOS = window.StudioOS || {}));
