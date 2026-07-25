/**
 * StudioOS — Search Input component (visual only)
 * ============================================================================
 * The search field's PRESENTATION only — a leading search icon plus an input.
 * It deliberately implements NO search behavior (no filtering, no results); it
 * simply renders the control that a later phase will wire up.
 *
 * Public API: StudioOS.components.SearchInput.create(options) → HTMLElement
 *   options: { placeholder='Search', value?, disabled=false, ariaLabel='Search',
 *              name?, className?, onInput? }
 *   Returned element also exposes: .input (the <input>)
 *
 * @see docs/UX-Spec.md §4.6
 */
(function (StudioOS) {
  'use strict';

  const { dom, icons } = StudioOS;
  const C = StudioOS.components;

  function create(options) {
    const o = options || {};

    const input = dom.el('input', {
      class: 'search__input',
      type: 'text',
      value: o.value != null ? o.value : '',
      attrs: {
        placeholder: o.placeholder || 'Search',
        name: o.name || null,
        'aria-label': o.ariaLabel || 'Search',
      },
      on: o.onInput ? { input: o.onInput } : null,
    });
    if (o.disabled) input.disabled = true;

    const classes = ['search'];
    if (o.disabled) classes.push('is-disabled');
    if (o.className) classes.push(o.className);

    const wrap = dom.el('div', { class: classes.join(' ') }, [
      dom.el('span', { class: 'search__icon', html: icons.get('search', { size: 16 }) }),
      input,
    ]);
    wrap.input = input;
    return wrap;
  }

  C.SearchInput = { create };
})((window.StudioOS = window.StudioOS || {}));
