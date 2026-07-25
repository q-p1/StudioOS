/**
 * StudioOS — Button component
 * ============================================================================
 * A token-driven, accessible button.
 *
 *   Variants : primary | secondary | ghost | destructive
 *   Sizes    : sm | md | lg
 *   States   : default, hover, active, disabled, focus, loading
 *
 * No business logic. Returns a native <button> element with a small control
 * API attached (setLoading / setDisabled) so callers can drive it imperatively.
 *
 * Public API: StudioOS.components.Button.create(options) → HTMLButtonElement
 *   options: {
 *     label?, variant='primary', size='md', icon?, iconRight?, type='button',
 *     disabled=false, loading=false, fullWidth=false, ariaLabel?, className?,
 *     onClick?
 *   }
 *
 * @see docs/UX-Spec.md §4.4
 */
(function (StudioOS) {
  'use strict';

  const { dom, icons } = StudioOS;
  const C = StudioOS.components;

  const ICON_SIZE = { sm: 14, md: 16, lg: 18 };

  function iconEl(name, size) {
    return dom.el('span', { class: 'btn__icon', html: icons.get(name, { size }) });
  }

  function create(options) {
    const o = options || {};
    const variant = o.variant || 'primary';
    const size = o.size || 'md';
    const iconSize = ICON_SIZE[size] || ICON_SIZE.md;

    const classes = ['btn', `btn--${variant}`];
    if (size !== 'md') classes.push(`btn--${size}`);
    if (o.fullWidth) classes.push('btn--block');
    if (o.className) classes.push(o.className);

    const children = [];
    if (o.icon) children.push(iconEl(o.icon, iconSize));
    if (o.label) children.push(dom.el('span', { class: 'btn__label', text: o.label }));
    if (o.iconRight) children.push(iconEl(o.iconRight, iconSize));
    // Spinner overlay (shown only while loading).
    children.push(
      dom.el('span', { class: 'btn__spinner spinner', attrs: { 'aria-hidden': 'true' } })
    );

    const btn = dom.el(
      'button',
      {
        class: classes.join(' '),
        type: o.type || 'button',
        attrs: { 'aria-label': o.ariaLabel || null },
        on: o.onClick ? { click: o.onClick } : null,
      },
      children
    );

    if (o.disabled) btn.disabled = true;

    /** Toggle the loading state (spinner + aria-busy, non-interactive). */
    btn.setLoading = function setLoading(loading) {
      btn.classList.toggle('is-loading', !!loading);
      if (loading) btn.setAttribute('aria-busy', 'true');
      else btn.removeAttribute('aria-busy');
      return btn;
    };
    /** Enable/disable the button. */
    btn.setDisabled = function setDisabled(disabled) {
      btn.disabled = !!disabled;
      return btn;
    };

    if (o.loading) btn.setLoading(true);
    return btn;
  }

  C.Button = { create };
})((window.StudioOS = window.StudioOS || {}));
