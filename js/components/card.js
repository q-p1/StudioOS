/**
 * StudioOS — Card component
 * ============================================================================
 * A surface container.
 *
 *   Variants : default | elevated | interactive
 *
 * The `interactive` variant is keyboard-operable (role=button, tabindex=0,
 * Enter/Space activate) when an `onClick` is provided.
 *
 * Public API: StudioOS.components.Card.create(options) → HTMLElement
 *   options: { variant='default', children?, onClick?, ariaLabel?, className? }
 *
 * @see docs/UX-Spec.md §4.3
 */
(function (StudioOS) {
  'use strict';

  const { dom } = StudioOS;
  const C = StudioOS.components;

  function create(options) {
    const o = options || {};
    const variant = o.variant || 'default';
    const interactive = variant === 'interactive';

    const classes = ['card', `card--${variant}`];
    if (o.className) classes.push(o.className);

    const props = { class: classes.join(' ') };

    if (interactive) {
      props.attrs = {
        role: 'button',
        tabindex: '0',
        'aria-label': o.ariaLabel || null,
      };
      if (o.onClick) {
        props.on = {
          click: o.onClick,
          keydown: (e) => {
            if (e.key === 'Enter' || e.key === ' ') {
              e.preventDefault();
              o.onClick(e);
            }
          },
        };
      }
    }

    return dom.el('div', props, o.children || null);
  }

  C.Card = { create };
})((window.StudioOS = window.StudioOS || {}));
