/**
 * StudioOS — Tooltip component
 * ============================================================================
 * Attaches an accessible tooltip to an existing trigger element. Shows on hover
 * AND keyboard focus; hides on blur, mouse-leave, or Escape. The trigger is
 * linked to the tooltip via `aria-describedby`.
 *
 * A single reusable tooltip node is shared and repositioned per trigger (kept
 * appended to <body> so it is never clipped by overflow).
 *
 * Public API: StudioOS.components.Tooltip
 *   - attach(target, options) → { destroy() }
 *       options: { text (required), placement='top' }  // top|bottom|left|right
 *
 * @see docs/UX-Spec.md §4.16
 */
(function (StudioOS) {
  'use strict';

  const { dom, utils } = StudioOS;
  const C = StudioOS.components;

  const OFFSET = 8;
  let tip = null;
  const tipId = 'studioos-tooltip';

  function ensureTip() {
    if (tip) return tip;
    tip = dom.el('div', {
      class: 'tooltip',
      id: tipId,
      attrs: { role: 'tooltip', hidden: 'hidden' },
    });
    document.body.appendChild(tip);
    return tip;
  }

  function position(target, placement) {
    const r = target.getBoundingClientRect();
    const t = tip.getBoundingClientRect();
    let top;
    let left;
    switch (placement) {
      case 'bottom':
        top = r.bottom + OFFSET;
        left = r.left + r.width / 2 - t.width / 2;
        break;
      case 'left':
        top = r.top + r.height / 2 - t.height / 2;
        left = r.left - t.width - OFFSET;
        break;
      case 'right':
        top = r.top + r.height / 2 - t.height / 2;
        left = r.right + OFFSET;
        break;
      case 'top':
      default:
        top = r.top - t.height - OFFSET;
        left = r.left + r.width / 2 - t.width / 2;
    }
    // Keep within the viewport horizontally.
    left = utils.clamp(left, 8, window.innerWidth - t.width - 8);
    tip.style.top = Math.round(top) + 'px';
    tip.style.left = Math.round(left) + 'px';
  }

  function attach(target, options) {
    const o = options || {};
    const text = o.text || '';
    const placement = o.placement || 'top';
    ensureTip();
    target.setAttribute('aria-describedby', tipId);

    function show() {
      tip.textContent = text;
      tip.hidden = false;
      position(target, placement);
      tip.classList.add('is-visible');
      window.addEventListener('scroll', reposition, true);
      window.addEventListener('resize', reposition);
    }
    function reposition() {
      position(target, placement);
    }
    function hide() {
      tip.classList.remove('is-visible');
      tip.hidden = true;
      window.removeEventListener('scroll', reposition, true);
      window.removeEventListener('resize', reposition);
    }
    function onKeydown(e) {
      if (e.key === 'Escape') hide();
    }

    target.addEventListener('mouseenter', show);
    target.addEventListener('mouseleave', hide);
    target.addEventListener('focus', show);
    target.addEventListener('blur', hide);
    target.addEventListener('keydown', onKeydown);

    return {
      destroy() {
        hide();
        target.removeAttribute('aria-describedby');
        target.removeEventListener('mouseenter', show);
        target.removeEventListener('mouseleave', hide);
        target.removeEventListener('focus', show);
        target.removeEventListener('blur', hide);
        target.removeEventListener('keydown', onKeydown);
      },
    };
  }

  C.Tooltip = { attach };
})((window.StudioOS = window.StudioOS || {}));
