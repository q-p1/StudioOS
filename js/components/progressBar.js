/**
 * StudioOS — Progress Bar component
 * ============================================================================
 * A determinate progress indicator (0–100%) with an animated width transition.
 * Exposed as a proper `progressbar` for assistive technology.
 *
 * Public API: StudioOS.components.ProgressBar.create(options) → HTMLElement
 *   options: { value=0, max=100, label?, showValue=false, className? }
 *   Returned element also exposes: .setValue(n) → updates fill + aria-valuenow
 *
 * @see docs/UX-Spec.md §4.8
 */
(function (StudioOS) {
  'use strict';

  const { dom, utils } = StudioOS;
  const C = StudioOS.components;

  function pct(value, max) {
    return utils.clamp((value / max) * 100, 0, 100);
  }

  function create(options) {
    const o = options || {};
    const max = o.max || 100;
    let value = o.value || 0;

    const classes = ['progress'];
    if (o.className) classes.push(o.className);

    const fill = dom.el('span', { class: 'progress__fill', attrs: { 'aria-hidden': 'true' } });
    fill.style.width = pct(value, max) + '%';

    const valueText = o.showValue
      ? dom.el('span', { class: 'progress__value', text: Math.round(pct(value, max)) + '%' })
      : null;

    const track = dom.el(
      'span',
      {
        class: 'progress__track',
        attrs: {
          role: 'progressbar',
          'aria-valuemin': '0',
          'aria-valuemax': String(max),
          'aria-valuenow': String(value),
          'aria-label': o.label || 'Progress',
        },
      },
      fill
    );

    const root = dom.el('div', { class: classes.join(' ') }, [track, valueText]);

    root.setValue = function setValue(next) {
      value = utils.clamp(next, 0, max);
      fill.style.width = pct(value, max) + '%';
      track.setAttribute('aria-valuenow', String(value));
      if (valueText) valueText.textContent = Math.round(pct(value, max)) + '%';
      return root;
    };

    return root;
  }

  C.ProgressBar = { create };
})((window.StudioOS = window.StudioOS || {}));
