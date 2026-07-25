/**
 * StudioOS — Input component (field)
 * ============================================================================
 * A labelled text field with helper text, error message, disabled and required
 * support. Fully wired for accessibility (label association, aria-describedby,
 * aria-invalid, aria-required).
 *
 * No validation logic — the field only *presents* an error passed to it. Call
 * `setError(message | null)` to toggle the error state at runtime.
 *
 * Public API: StudioOS.components.Input.create(options) → HTMLElement (field)
 *   options: { label?, placeholder?, helperText?, errorMessage?, value?,
 *              type='text', name?, disabled=false, required=false, className?,
 *              onInput?, onChange? }
 *   Returned element also exposes: .input (the <input>), .setError(msg), .getValue()
 *
 * @see docs/UX-Spec.md §4.5
 */
(function (StudioOS) {
  'use strict';

  const { dom, utils } = StudioOS;
  const C = StudioOS.components;

  function create(options) {
    const o = options || {};
    const id = o.id || utils.generateId('input');
    const helpId = `${id}-help`;
    const errId = `${id}-error`;

    const describedBy = [];
    if (o.helperText) describedBy.push(helpId);

    const input = dom.el('input', {
      class: 'input',
      id,
      type: o.type || 'text',
      value: o.value != null ? o.value : '',
      attrs: {
        name: o.name || null,
        placeholder: o.placeholder || null,
        'aria-describedby': describedBy.length ? describedBy.join(' ') : null,
        'aria-required': o.required ? 'true' : null,
      },
      on: {
        ...(o.onInput ? { input: o.onInput } : {}),
        ...(o.onChange ? { change: o.onChange } : {}),
      },
    });
    if (o.disabled) input.disabled = true;
    if (o.required) input.required = true;

    const children = [];
    if (o.label) {
      children.push(
        dom.el('label', { class: 'field__label', attrs: { for: id } }, [
          o.label,
          o.required
            ? dom.el('span', { class: 'field__required', attrs: { 'aria-hidden': 'true' }, text: ' *' })
            : null,
        ])
      );
    }
    children.push(input);

    if (o.helperText) {
      children.push(dom.el('p', { class: 'field__help', id: helpId, text: o.helperText }));
    }
    // Error node always present (empty/hidden) so it can be toggled at runtime.
    const errorEl = dom.el('p', {
      class: 'field__error',
      id: errId,
      attrs: { role: 'alert', hidden: 'hidden' },
    });
    children.push(errorEl);

    const field = dom.el('div', { class: 'field' }, children);

    /** Show (message) or clear (null/'') the error state. */
    field.setError = function setError(message) {
      const hasError = !!message;
      field.classList.toggle('is-error', hasError);
      input.setAttribute('aria-invalid', hasError ? 'true' : 'false');
      if (hasError) {
        errorEl.textContent = message;
        errorEl.hidden = false;
        const ids = (describedBy.slice()).concat(errId);
        input.setAttribute('aria-describedby', ids.join(' '));
      } else {
        errorEl.textContent = '';
        errorEl.hidden = true;
        input.setAttribute(
          'aria-describedby',
          describedBy.length ? describedBy.join(' ') : ''
        );
        if (!describedBy.length) input.removeAttribute('aria-describedby');
      }
      return field;
    };

    field.getValue = () => input.value;
    field.input = input;

    if (o.errorMessage) field.setError(o.errorMessage);
    return field;
  }

  C.Input = { create };
})((window.StudioOS = window.StudioOS || {}));
