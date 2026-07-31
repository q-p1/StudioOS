/**
 * StudioOS — Modal component
 * ============================================================================
 * A generic modal shell: overlay + panel with header (title + close), body, and
 * footer. Implements the accessibility architecture — role=dialog/aria-modal,
 * focus trap, focus restoration, Escape to close, and optional overlay-click to
 * close. No business logic; body/footer accept arbitrary content.
 *
 *   Sizes : sm | md | lg
 *
 * Public API: StudioOS.components.Modal.create(options) → controller
 *   options: {
 *     title?, subtitle?, body?, footer?, footerHint?,  // string | Node | Node[]
 *     size='md', closeOnOverlay=true, closeOnEsc=true, showClose=true,
 *     keepMounted=false, onOpen?, onClose?
 *   }
 *
 *   `subtitle` adds one quiet line under the title — for stating a form's
 *   contract ("Only a project name is required"). `footerHint` puts a hint on
 *   the left of the footer, opposite the buttons — for surfacing a shortcut.
 *   Both are optional and additive: omit them and the rendered markup is
 *   exactly what it was before, so every existing caller is untouched. Neither
 *   participates in the accessible name, which stays the title alone.
 *   controller: { el, open(), close(), setBody(content), destroy(), isOpen() }
 *
 * On close the overlay is detached from the DOM (and re-attached by the next
 * `open()`), so transient dialogs never pile up as hidden nodes. Pass
 * `keepMounted: true` to leave a long-lived modal in place.
 *
 * @see docs/UX-Spec.md §4.14
 */
(function (StudioOS) {
  'use strict';

  const { dom, icons, utils } = StudioOS;
  const C = StudioOS.components;

  function fill(node, content) {
    dom.clear(node);
    if (content == null) return;
    const list = Array.isArray(content) ? content : [content];
    list.forEach((c) => {
      if (c == null) return;
      node.append(c.nodeType ? c : document.createTextNode(String(c)));
    });
  }

  function create(options) {
    const o = options || {};
    const size = o.size || 'md';
    const titleId = utils.generateId('modal-title');
    const closeOnOverlay = o.closeOnOverlay !== false;
    const closeOnEsc = o.closeOnEsc !== false;
    const showClose = o.showClose !== false;

    let open = false;
    let lastFocused = null;

    const titleEl = dom.el('h2', { class: 'modal__title', id: titleId, text: o.title || '' });
    // Only wrap the title when there is a sub-line to sit beneath it, so the
    // header's DOM is unchanged for every caller that passes no subtitle.
    const headingEl = o.subtitle
      ? dom.el('div', { class: 'modal__heading' }, [
          titleEl,
          dom.el('div', { class: 'modal__subtitle' }, [
            o.subtitle.nodeType ? o.subtitle : document.createTextNode(String(o.subtitle)),
          ]),
        ])
      : titleEl;
    const closeBtn = showClose
      ? dom.el('button', {
          class: 'modal__close icon-btn icon-btn--ghost',
          type: 'button',
          attrs: { 'aria-label': 'Close dialog' },
          html: icons.get('close', { size: 18 }),
          on: { click: () => controller.close() },
        })
      : null;

    const header = dom.el('header', { class: 'modal__header' }, [headingEl, closeBtn]);
    const body = dom.el('div', { class: 'modal__body' });
    fill(body, o.body);
    const footer = dom.el('footer', { class: 'modal__footer' });
    if (o.footerHint) {
      // With a hint present the footer splits: hint left, actions right. The
      // action nodes and their order are untouched — they are simply grouped.
      const hint = dom.el('div', { class: 'modal__hint' });
      fill(hint, o.footerHint);
      const actions = dom.el('div', { class: 'modal__actions' });
      fill(actions, o.footer);
      footer.append(hint, actions);
    } else {
      fill(footer, o.footer);
    }
    if (!o.footer && !o.footerHint) footer.hidden = true;

    const panel = dom.el(
      'div',
      {
        class: `modal modal--${size}`,
        attrs: {
          role: 'dialog',
          'aria-modal': 'true',
          'aria-labelledby': o.title ? titleId : null,
        },
      },
      [header, body, footer]
    );

    const overlay = dom.el(
      'div',
      {
        class: 'modal-overlay',
        attrs: { hidden: 'hidden' },
        on: {
          mousedown: (e) => {
            // Close only when the press starts on the overlay itself.
            if (closeOnOverlay && e.target === overlay) controller.close();
          },
        },
      },
      panel
    );

    function onKeydown(e) {
      if (e.key === 'Escape' && closeOnEsc) {
        e.stopPropagation();
        controller.close();
        return;
      }
      if (e.key === 'Tab') trapTab(e);
    }

    function trapTab(e) {
      const f = dom.focusables(panel);
      if (!f.length) {
        e.preventDefault();
        panel.focus();
        return;
      }
      const first = f[0];
      const last = f[f.length - 1];
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first.focus();
      }
    }

    const controller = {
      el: overlay,
      isOpen: () => open,
      setBody(content) {
        fill(body, content);
        return controller;
      },
      open() {
        if (open) return controller;
        open = true;
        lastFocused = document.activeElement;
        if (!overlay.parentNode) document.body.appendChild(overlay);
        overlay.hidden = false;
        document.body.classList.add('has-modal');
        document.addEventListener('keydown', onKeydown, true);
        // Move focus into the dialog.
        const f = dom.focusables(panel);
        (f[0] || panel).focus();
        if (typeof o.onOpen === 'function') o.onOpen();
        return controller;
      },
      close() {
        if (!open) return controller;
        open = false;
        overlay.hidden = true;
        document.body.classList.remove('has-modal');
        document.removeEventListener('keydown', onKeydown, true);
        if (lastFocused && typeof lastFocused.focus === 'function') lastFocused.focus();
        if (typeof o.onClose === 'function') o.onClose();
        // Detach so repeated one-shot dialogs cannot accumulate in the DOM.
        // `open()` re-appends, so a reused instance still works.
        if (!o.keepMounted && overlay.parentNode) overlay.parentNode.removeChild(overlay);
        return controller;
      },
      destroy() {
        controller.close();
        if (overlay.parentNode) overlay.parentNode.removeChild(overlay);
      },
    };

    // The panel is programmatically focusable as a trap fallback.
    panel.setAttribute('tabindex', '-1');

    return controller;
  }

  C.Modal = { create };
})((window.StudioOS = window.StudioOS || {}));
