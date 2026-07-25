/**
 * StudioOS — Badge component
 * ============================================================================
 * A small status pill.
 *
 *   Variants : neutral | success | warning | error | info
 *
 * Public API: StudioOS.components.Badge.create(options) → HTMLSpanElement
 *   options: { label, variant='neutral', dot=false, icon?, className? }
 *
 * @see docs/UX-Spec.md §4.9
 */
(function (StudioOS) {
  'use strict';

  const { dom, icons } = StudioOS;
  const C = StudioOS.components;

  function create(options) {
    const o = options || {};
    const variant = o.variant || 'neutral';

    const classes = ['badge', `badge--${variant}`];
    if (o.className) classes.push(o.className);

    const children = [];
    if (o.dot) {
      children.push(dom.el('span', { class: 'badge__dot', attrs: { 'aria-hidden': 'true' } }));
    }
    if (o.icon) {
      children.push(
        dom.el('span', { class: 'badge__icon', html: icons.get(o.icon, { size: 12 }) })
      );
    }
    children.push(dom.el('span', { class: 'badge__label', text: o.label != null ? o.label : '' }));

    return dom.el('span', { class: classes.join(' ') }, children);
  }

  C.Badge = { create };
})((window.StudioOS = window.StudioOS || {}));
