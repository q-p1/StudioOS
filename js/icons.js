/**
 * StudioOS — Icon Set
 * ============================================================================
 * The single runtime source of UI icons. Each icon is authored as the inner
 * markup of a 24×24, single-weight line glyph and rendered as an INLINE <svg>
 * string by `get()`.
 *
 * WHY INLINE (and not an external SVG sprite):
 *   Referencing an external sprite via <use href="file.svg#id"> is blocked by
 *   Chrome/Safari under the file:// protocol (the same CORS class that blocks
 *   fetch() and ES modules). StudioOS must run by opening index.html directly,
 *   so icons are emitted inline — no network request, works offline. This is
 *   the single source of truth; there is no external icon file at runtime.
 *
 * Conventions (docs/UX-Spec.md §3.6):
 *   - 24×24 viewBox, 1.5px stroke, round caps/joins, `currentColor`.
 *   - Icons are decorative by default (`aria-hidden`); the surrounding control
 *     supplies the accessible name.
 *
 * Public API (exports): StudioOS.icons
 *   - get(name, { size?, className? }) → string  (inline <svg> markup, or '' )
 *   - has(name) → boolean
 *
 * @see docs/UX-Spec.md §3.6 (Icons), §4 (components consume these)
 */
(function (StudioOS) {
  'use strict';

  /**
   * Inner markup for each icon (everything inside the <svg> wrapper). Add new
   * glyphs here as later phases need them (buttons, cards, badges, etc.).
   * @type {Object<string,string>}
   */
  const ICONS = {
    // Brand lens mark (logo placeholder).
    aperture: '<circle cx="12" cy="12" r="9"/><circle cx="12" cy="12" r="3"/>',

    // Navigation
    dashboard:
      '<rect x="3" y="3" width="7" height="7" rx="1.5"/>' +
      '<rect x="14" y="3" width="7" height="7" rx="1.5"/>' +
      '<rect x="3" y="14" width="7" height="7" rx="1.5"/>' +
      '<rect x="14" y="14" width="7" height="7" rx="1.5"/>',
    projects:
      '<path d="M3.5 7a1.5 1.5 0 0 1 1.5-1.5h3.8a1.5 1.5 0 0 1 1.2.6l.9 1.2h7.1' +
      'A1.5 1.5 0 0 1 20.5 9v8.5A1.5 1.5 0 0 1 19 19H5a1.5 1.5 0 0 1-1.5-1.5z"/>',
    workflow:
      '<circle cx="5" cy="12" r="2.5"/><circle cx="12" cy="12" r="2.5"/>' +
      '<circle cx="19" cy="12" r="2.5"/><path d="M7.5 12h2"/><path d="M14.5 12h2"/>',
    settings:
      '<line x1="4" y1="8" x2="20" y2="8"/><line x1="4" y1="16" x2="20" y2="16"/>' +
      '<circle cx="9" cy="8" r="2.5"/><circle cx="15" cy="16" r="2.5"/>',

    // Header / controls
    search: '<circle cx="11" cy="11" r="7"/><line x1="21" y1="21" x2="16.65" y2="16.65"/>',
    help:
      '<circle cx="12" cy="12" r="9"/>' +
      '<path d="M9.6 9.5a2.4 2.4 0 0 1 4.4 1.3c0 1.6-2.2 1.9-2.2 3.4"/>' +
      '<circle cx="12" cy="17" r="0.7" fill="currentColor" stroke="none"/>',
    sun:
      '<circle cx="12" cy="12" r="4"/>' +
      '<line x1="12" y1="3" x2="12" y2="5"/><line x1="12" y1="19" x2="12" y2="21"/>' +
      '<line x1="3" y1="12" x2="5" y2="12"/><line x1="19" y1="12" x2="21" y2="12"/>' +
      '<line x1="5.6" y1="5.6" x2="7" y2="7"/><line x1="17" y1="17" x2="18.4" y2="18.4"/>' +
      '<line x1="5.6" y1="18.4" x2="7" y2="17"/><line x1="17" y1="7" x2="18.4" y2="5.6"/>',
    moon: '<path d="M20 14.5A8 8 0 0 1 9.5 4 8 8 0 1 0 20 14.5z"/>',

    // Generic
    plus: '<line x1="12" y1="5" x2="12" y2="19"/><line x1="5" y1="12" x2="19" y2="12"/>',
    check: '<polyline points="20 6 9 17 4 12"/>',
    close: '<line x1="18" y1="6" x2="6" y2="18"/><line x1="6" y1="6" x2="18" y2="18"/>',
    info:
      '<circle cx="12" cy="12" r="9"/><line x1="12" y1="11" x2="12" y2="16"/>' +
      '<circle cx="12" cy="8" r="0.6" fill="currentColor" stroke="none"/>',
    warning:
      '<path d="M12 3.6 22.2 20.4H1.8z"/><line x1="12" y1="10" x2="12" y2="14"/>' +
      '<circle cx="12" cy="17.2" r="0.6" fill="currentColor" stroke="none"/>',
  };

  /**
   * Whether an icon exists.
   * @param {string} name
   * @returns {boolean}
   */
  function has(name) {
    return Object.prototype.hasOwnProperty.call(ICONS, name);
  }

  /**
   * Return inline <svg> markup for an icon.
   * @param {string} name — key in ICONS
   * @param {Object} [options]
   * @param {number} [options.size=20] — width/height in px
   * @param {string} [options.className] — extra class(es) on the <svg>
   * @returns {string} inline SVG, or '' for an unknown name.
   */
  function get(name, options) {
    const inner = ICONS[name];
    if (!inner) {
      if (StudioOS.config && StudioOS.config.debug) {
        // eslint-disable-next-line no-console
        console.warn('[StudioOS] Unknown icon requested:', name);
      }
      return '';
    }
    const opts = options || {};
    const size = opts.size || 20;
    const cls = opts.className ? ` ${opts.className}` : '';
    return (
      `<svg class="icon${cls}" width="${size}" height="${size}" viewBox="0 0 24 24" ` +
      'fill="none" stroke="currentColor" stroke-width="1.5" stroke-linecap="round" ' +
      `stroke-linejoin="round" aria-hidden="true" focusable="false">${inner}</svg>`
    );
  }

  StudioOS.icons = { get, has };
})((window.StudioOS = window.StudioOS || {}));
