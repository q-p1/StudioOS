/**
 * StudioOS — Input component (form field)
 * ============================================================================
 * A labelled form field with helper text, error message, disabled and required
 * support. Fully wired for accessibility (label association, aria-describedby,
 * aria-invalid, aria-required).
 *
 * Renders one of three controls so every field in the app shares the same label,
 * helper, error and focus treatment:
 *   type: 'text' (default) | 'email' | 'tel' | 'date' | 'number' | …  → <input>
 *   type: 'textarea'                                                 → <textarea>
 *   type: 'select'  (+ options)                                      → <select>
 *
 * No validation logic lives here — the field only *presents* an error given to
 * it. Call `setError(message | null)` to toggle the error state at runtime.
 *
 * Public API: StudioOS.components.Input.create(options) → HTMLElement (field)
 *   options: { label?, type='text', placeholder?, helperText?, errorMessage?,
 *              value?, name?, disabled=false, required=false, rows=4,
 *              options=[{value,label}], className?, onInput?, onChange? }
 *   Returned element also exposes: .input (the control), .setError(msg),
 *                                 .getValue(), .focus()
 *
 * @see docs/UX-Spec.md §4.5
 */
(function (StudioOS) {
  'use strict';

  const { dom, icons, utils } = StudioOS;
  const C = StudioOS.components;

  /** Build the control element for the requested type. */
  function buildControl(o, id, describedBy) {
    const shared = {
      id,
      attrs: {
        name: o.name || null,
        'aria-describedby': describedBy.length ? describedBy.join(' ') : null,
        'aria-required': o.required ? 'true' : null,
      },
      on: Object.assign(
        {},
        o.onInput ? { input: o.onInput } : {},
        o.onChange ? { change: o.onChange } : {}
      ),
    };

    if (o.type === 'textarea') {
      return dom.el(
        'textarea',
        Object.assign({}, shared, {
          class: 'input input--textarea',
          rows: o.rows || 4,
          value: o.value != null ? o.value : '',
          attrs: Object.assign({}, shared.attrs, { placeholder: o.placeholder || null }),
        })
      );
    }

    if (o.type === 'select') {
      const select = dom.el('select', Object.assign({}, shared, { class: 'input input--select' }));
      (o.options || []).forEach((option) => {
        select.append(
          dom.el('option', {
            value: option.value,
            text: option.label != null ? option.label : option.value,
          })
        );
      });
      if (o.value != null) select.value = o.value;
      return select;
    }

    return dom.el(
      'input',
      Object.assign({}, shared, {
        class: 'input',
        type: o.type || 'text',
        value: o.value != null ? o.value : '',
        attrs: Object.assign({}, shared.attrs, { placeholder: o.placeholder || null }),
      })
    );
  }

  function create(options) {
    const o = options || {};
    const id = o.id || utils.generateId('input');
    const helpId = `${id}-help`;
    const errId = `${id}-error`;

    const describedBy = [];
    if (o.helperText) describedBy.push(helpId);

    const control = buildControl(o, id, describedBy);
    if (o.disabled) control.disabled = true;
    if (o.required) control.required = true;

    const children = [];
    if (o.label) {
      children.push(
        dom.el('label', { class: 'field__label', attrs: { for: id } }, [
          o.label,
          o.required
            ? dom.el('span', {
                class: 'field__required',
                attrs: { 'aria-hidden': 'true' },
                text: ' *',
              })
            : null,
        ])
      );
    }
    children.push(control);

    if (o.helperText) {
      children.push(dom.el('p', { class: 'field__help', id: helpId, text: o.helperText }));
    }
    // Error node always present (hidden) so it can be toggled at runtime.
    // The glyph is decoration: it is aria-hidden, so the alert still announces
    // exactly the message and nothing else. The message lives in its own span
    // so setError can rewrite the words without destroying the icon.
    const errorText = dom.el('span', { class: 'field__error-text' });
    const errorEl = dom.el(
      'p',
      {
        class: 'field__error',
        id: errId,
        attrs: { role: 'alert', hidden: 'hidden' },
      },
      [
        dom.el('span', {
          class: 'field__error-icon',
          html: icons.get('warning', { size: 12 }),
          attrs: { 'aria-hidden': 'true' },
        }),
        errorText,
      ]
    );
    children.push(errorEl);

    const classes = ['field'];
    if (o.className) classes.push(o.className);
    const field = dom.el('div', { class: classes.join(' ') }, children);

    /** Show (message) or clear (null/'') the error state. */
    field.setError = function setError(message) {
      const hasError = !!message;
      field.classList.toggle('is-error', hasError);
      control.setAttribute('aria-invalid', hasError ? 'true' : 'false');
      if (hasError) {
        errorText.textContent = message;
        errorEl.hidden = false;
        control.setAttribute('aria-describedby', describedBy.concat(errId).join(' '));
      } else {
        errorText.textContent = '';
        errorEl.hidden = true;
        if (describedBy.length) {
          control.setAttribute('aria-describedby', describedBy.join(' '));
        } else {
          control.removeAttribute('aria-describedby');
        }
      }
      return field;
    };

    field.getValue = () => control.value;
    field.focus = () => {
      control.focus();
      return field;
    };
    field.input = control;

    if (o.errorMessage) field.setError(o.errorMessage);
    return field;
  }

  C.Input = { create };
})((window.StudioOS = window.StudioOS || {}));
