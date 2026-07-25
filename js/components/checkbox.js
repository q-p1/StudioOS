/**
 * StudioOS — Checkbox component
 * ============================================================================
 * A native checkbox with a custom, token-driven visual box. Uses a real
 * <input type="checkbox"> wrapped in a <label>, so keyboard operation and label
 * association come for free.
 *
 *   States : checked | unchecked | disabled
 *
 * Public API: StudioOS.components.Checkbox.create(options) → HTMLLabelElement
 *   options: { label?, checked=false, disabled=false, name?, value?,
 *              className?, onChange? }
 *   Returned element also exposes: .input, .isChecked(), .setChecked(bool)
 *
 * @see docs/UX-Spec.md §4.7
 */
(function (StudioOS) {
  'use strict';

  const { dom, icons } = StudioOS;
  const C = StudioOS.components;

  function create(options) {
    const o = options || {};

    const input = dom.el('input', {
      class: 'checkbox__input',
      type: 'checkbox',
      checked: !!o.checked,
      attrs: { name: o.name || null, value: o.value != null ? o.value : null },
      on: o.onChange ? { change: (e) => o.onChange(e.target.checked, e) } : null,
    });
    if (o.disabled) input.disabled = true;

    const box = dom.el('span', { class: 'checkbox__box', attrs: { 'aria-hidden': 'true' } }, [
      dom.el('span', { class: 'checkbox__check', html: icons.get('check', { size: 14 }) }),
    ]);

    const classes = ['checkbox'];
    if (o.disabled) classes.push('is-disabled');
    if (o.className) classes.push(o.className);

    const children = [input, box];
    if (o.label) children.push(dom.el('span', { class: 'checkbox__label', text: o.label }));

    const root = dom.el('label', { class: classes.join(' ') }, children);
    root.input = input;
    root.isChecked = () => input.checked;
    root.setChecked = function setChecked(checked) {
      input.checked = !!checked;
      return root;
    };
    return root;
  }

  C.Checkbox = { create };
})((window.StudioOS = window.StudioOS || {}));
