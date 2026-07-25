/**
 * StudioOS — Divider component
 * ============================================================================
 * A separator line.
 *
 *   Orientation : horizontal | vertical
 *   Optional label (horizontal only) renders a centered label between rules.
 *
 * Public API: StudioOS.components.Divider.create(options) → HTMLElement
 *   options: { orientation='horizontal', label?, className? }
 *
 * @see docs/UX-Spec.md §4.16
 */
(function (StudioOS) {
  'use strict';

  const { dom } = StudioOS;
  const C = StudioOS.components;

  function create(options) {
    const o = options || {};
    const orientation = o.orientation || 'horizontal';

    if (orientation === 'vertical') {
      const classes = ['divider', 'divider--vertical'];
      if (o.className) classes.push(o.className);
      return dom.el('span', {
        class: classes.join(' '),
        attrs: { role: 'separator', 'aria-orientation': 'vertical' },
      });
    }

    // Horizontal with a label → a labelled separator; without → a plain <hr>.
    if (o.label) {
      const classes = ['divider', 'divider--labeled'];
      if (o.className) classes.push(o.className);
      return dom.el(
        'div',
        { class: classes.join(' '), attrs: { role: 'separator', 'aria-orientation': 'horizontal' } },
        dom.el('span', { class: 'divider__label', text: o.label })
      );
    }

    const classes = ['divider', 'divider--horizontal'];
    if (o.className) classes.push(o.className);
    return dom.el('hr', { class: classes.join(' ') });
  }

  C.Divider = { create };
})((window.StudioOS = window.StudioOS || {}));
