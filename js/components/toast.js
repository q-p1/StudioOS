/**
 * StudioOS — Toast component
 * ============================================================================
 * Transient notifications shown bottom-right, with a fade + slight upward
 * motion. Toasts auto-dismiss (pausing while hovered) and can be dismissed
 * manually. A single live region hosts the stack.
 *
 *   Variants : success | error | warning | info
 *
 * Public API: StudioOS.components.Toast
 *   - show(options) → { dismiss() }
 *       options: { variant='info', title?, message?, duration=4000,
 *                  action?: { label, onClick }, announce=true }
 *                 duration=0 keeps the toast until dismissed.
 *                 `action` renders one inline button (e.g. Undo) that dismisses
 *                 the toast after its handler runs.
 *                 `announce: false` opts THIS toast out of automatic screen
 *                 reader announcement — see below. Everything else about it is
 *                 unchanged, including its buttons.
 *
 * ANNOUNCING ONCE
 *   A latched storage problem is shown twice on purpose: as an inline notice in
 *   the content region (where it cannot be missed) and as a toast (where the
 *   user is already looking). Announcing the same sentence twice is noise, so
 *   the inline notice owns the announcement and its toast passes
 *   `announce: false`.
 *
 *   That is done with `aria-live="off"` on the toast plus dropping the
 *   alert/status role — NOT `aria-hidden`. The toast keeps a dismiss button and
 *   sometimes an action button; hiding it would strip two real controls from
 *   assistive technology. `aria-live="off"` overrides the region's polite
 *   setting for this subtree and stops the automatic announcement while leaving
 *   everything reachable.
 *
 * @see docs/UX-Spec.md §4.13
 */
(function (StudioOS) {
  'use strict';

  const { dom, icons } = StudioOS;
  const C = StudioOS.components;

  const ICON = { success: 'check', error: 'warning', warning: 'warning', info: 'info' };
  const DEFAULT_DURATION = 4000;
  let region = null;

  function ensureRegion() {
    if (region) return region;
    region = dom.el('div', {
      class: 'toast-region',
      attrs: { role: 'region', 'aria-label': 'Notifications', 'aria-live': 'polite' },
    });
    document.body.appendChild(region);
    return region;
  }

  function show(options) {
    const o = options || {};
    const variant = o.variant || 'info';
    const duration = o.duration == null ? DEFAULT_DURATION : o.duration;
    ensureRegion();

    const content = [];
    if (o.title) content.push(dom.el('p', { class: 'toast__title', text: o.title }));
    if (o.message) content.push(dom.el('p', { class: 'toast__message', text: o.message }));
    if (o.action && o.action.label) {
      content.push(
        dom.el('button', {
          class: 'toast__action',
          type: 'button',
          text: o.action.label,
          on: {
            click: () => {
              if (typeof o.action.onClick === 'function') o.action.onClick();
              dismiss();
            },
          },
        })
      );
    }

    let timer = null;
    function dismiss() {
      if (timer) clearTimeout(timer);
      toast.classList.add('is-leaving');
      toast.addEventListener(
        'animationend',
        () => {
          if (toast.parentNode) toast.parentNode.removeChild(toast);
        },
        { once: true }
      );
      // Fallback removal if animations are disabled (reduced motion).
      setTimeout(() => {
        if (toast.parentNode) toast.parentNode.removeChild(toast);
      }, 300);
    }

    const closeBtn = dom.el('button', {
      class: 'toast__close',
      type: 'button',
      attrs: { 'aria-label': 'Dismiss notification' },
      html: icons.get('close', { size: 16 }),
      on: { click: dismiss },
    });

    // Default: errors are assertive, everything else is polite (via the region).
    // When the caller has already announced the same words elsewhere, the toast
    // stays visible and operable but announces nothing (see the header note).
    const announce = o.announce !== false;

    const toast = dom.el(
      'div',
      {
        class: `toast toast--${variant}`,
        attrs: announce
          ? { role: variant === 'error' ? 'alert' : 'status' }
          : { 'aria-live': 'off' },
      },
      [
        dom.el('span', { class: 'toast__icon', html: icons.get(ICON[variant] || 'info', { size: 18 }) }),
        dom.el('div', { class: 'toast__content' }, content),
        closeBtn,
      ]
    );

    // Pause auto-dismiss while hovered/focused.
    function startTimer() {
      if (duration > 0) timer = setTimeout(dismiss, duration);
    }
    function pauseTimer() {
      if (timer) {
        clearTimeout(timer);
        timer = null;
      }
    }
    toast.addEventListener('mouseenter', pauseTimer);
    toast.addEventListener('mouseleave', startTimer);
    toast.addEventListener('focusin', pauseTimer);
    toast.addEventListener('focusout', startTimer);

    region.appendChild(toast);
    startTimer();

    return { dismiss };
  }

  C.Toast = { show };
})((window.StudioOS = window.StudioOS || {}));
