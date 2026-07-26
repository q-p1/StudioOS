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
 *     className?
 *   }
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

  function create(options) {
    const o = options || {};
    const classes = ['empty-state'];
    if (o.compact) classes.push('empty-state--compact');
    if (o.className) classes.push(o.className);

    const children = [];
    const ic = iconNode(o.icon);
    if (ic) children.push(ic);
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
