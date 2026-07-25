/**
 * StudioOS — Icon Button component
 * ============================================================================
 * An icon-only button. Because it has no visible text, an `ariaLabel` is
 * REQUIRED for accessibility (a warning is logged in debug if omitted).
 *
 *   Variants : default | ghost | circular
 *   Sizes    : sm | md | lg
 *
 * Public API: StudioOS.components.IconButton.create(options) → HTMLButtonElement
 *   options: { icon (required), ariaLabel (required), variant='default',
 *              size='md', disabled=false, type='button', className?, onClick? }
 *
 * @see docs/UX-Spec.md §4.4
 */
(function (StudioOS) {
  'use strict';

  const { dom, icons, config } = StudioOS;
  const C = StudioOS.components;

  const ICON_SIZE = { sm: 16, md: 20, lg: 22 };

  function create(options) {
    const o = options || {};
    const variant = o.variant || 'default';
    const size = o.size || 'md';

    if (!o.ariaLabel && config && config.debug) {
      // eslint-disable-next-line no-console
      console.warn('[StudioOS] IconButton requires an ariaLabel for accessibility.');
    }

    const classes = ['icon-btn', `icon-btn--${variant}`];
    if (size !== 'md') classes.push(`icon-btn--${size}`);
    if (o.className) classes.push(o.className);

    const btn = dom.el(
      'button',
      {
        class: classes.join(' '),
        type: o.type || 'button',
        attrs: { 'aria-label': o.ariaLabel || null },
        on: o.onClick ? { click: o.onClick } : null,
      },
      dom.el('span', {
        class: 'icon-btn__icon',
        html: icons.get(o.icon, { size: ICON_SIZE[size] || ICON_SIZE.md }),
      })
    );

    if (o.disabled) btn.disabled = true;

    btn.setDisabled = function setDisabled(disabled) {
      btn.disabled = !!disabled;
      return btn;
    };

    return btn;
  }

  C.IconButton = { create };
})((window.StudioOS = window.StudioOS || {}));
