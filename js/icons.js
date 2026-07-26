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

    // Record actions
    edit:
      '<path d="M4 20h4l10-10a2.5 2.5 0 0 0-3.5-3.5L4.5 16.5z"/>' +
      '<line x1="13.5" y1="6.5" x2="17.5" y2="10.5"/>',
    copy:
      '<rect x="9" y="9" width="11" height="11" rx="2"/>' +
      '<path d="M5 15H4.5A1.5 1.5 0 0 1 3 13.5V4.5A1.5 1.5 0 0 1 4.5 3h9A1.5 1.5 0 0 1 15 4.5V5"/>',
    archive:
      '<rect x="3" y="4" width="18" height="4" rx="1"/>' +
      '<path d="M5 8v11a1.5 1.5 0 0 0 1.5 1.5h11A1.5 1.5 0 0 0 19 19V8"/>' +
      '<line x1="10" y1="12.5" x2="14" y2="12.5"/>',
    restore:
      '<path d="M3.5 12a8.5 8.5 0 1 0 2.6-6.1"/>' +
      '<polyline points="3 4 3 9.5 8.5 9.5"/>',
    trash:
      '<polyline points="4 7 20 7"/>' +
      '<path d="M6.5 7l.8 12A1.5 1.5 0 0 0 8.8 20.5h6.4a1.5 1.5 0 0 0 1.5-1.5l.8-12"/>' +
      '<path d="M9.5 7V4.5A1 1 0 0 1 10.5 3.5h3a1 1 0 0 1 1 1V7"/>',

    // Navigation
    arrowLeft: '<line x1="20" y1="12" x2="4" y2="12"/><polyline points="10 6 4 12 10 18"/>',
    arrowRight: '<line x1="4" y1="12" x2="20" y2="12"/><polyline points="14 6 20 12 14 18"/>',

    // Meta
    clock: '<circle cx="12" cy="12" r="9"/><polyline points="12 7 12 12 15.5 14"/>',
    book:
      '<path d="M4 5.5A1.5 1.5 0 0 1 5.5 4H10a2 2 0 0 1 2 2v14a1.5 1.5 0 0 0-1.5-1.5H5.5A1.5 1.5 0 0 1 4 17z"/>' +
      '<path d="M20 5.5A1.5 1.5 0 0 0 18.5 4H14a2 2 0 0 0-2 2v14a1.5 1.5 0 0 1 1.5-1.5h5A1.5 1.5 0 0 0 20 17z"/>',
    note:
      '<path d="M6 3.5h8.5L19 8v12.5H6z"/><polyline points="14 3.5 14 8.5 19 8.5"/>' +
      '<line x1="9" y1="13" x2="15.5" y2="13"/><line x1="9" y1="16.5" x2="14" y2="16.5"/>',
    calendar:
      '<rect x="3.5" y="5" width="17" height="15.5" rx="2"/>' +
      '<line x1="3.5" y1="10" x2="20.5" y2="10"/>' +
      '<line x1="8" y1="3" x2="8" y2="6"/><line x1="16" y1="3" x2="16" y2="6"/>',
    grid:
      '<rect x="3.5" y="3.5" width="7" height="7" rx="1.5"/>' +
      '<rect x="13.5" y="3.5" width="7" height="7" rx="1.5"/>' +
      '<rect x="3.5" y="13.5" width="7" height="7" rx="1.5"/>' +
      '<rect x="13.5" y="13.5" width="7" height="7" rx="1.5"/>',
    list:
      '<line x1="4" y1="6.5" x2="20" y2="6.5"/><line x1="4" y1="12" x2="20" y2="12"/>' +
      '<line x1="4" y1="17.5" x2="20" y2="17.5"/>',

    // Ordering / disclosure
    chevronUp: '<polyline points="6 14.5 12 8.5 18 14.5"/>',
    chevronDown: '<polyline points="6 9.5 12 15.5 18 9.5"/>',

    // Content
    eye:
      '<path d="M2.5 12S6 5.5 12 5.5 21.5 12 21.5 12 18 18.5 12 18.5 2.5 12 2.5 12z"/>' +
      '<circle cx="12" cy="12" r="3"/>',
    externalLink:
      '<path d="M13.5 5.5H19V11"/><line x1="19" y1="5.5" x2="11.5" y2="13"/>' +
      '<path d="M18 14.5V18a1.5 1.5 0 0 1-1.5 1.5H6A1.5 1.5 0 0 1 4.5 18V7.5A1.5 1.5 0 0 1 6 6h3.5"/>',
    link:
      '<path d="M9.5 14.5a3.5 3.5 0 0 1 0-5l2-2a3.5 3.5 0 0 1 5 5l-1 1"/>' +
      '<path d="M14.5 9.5a3.5 3.5 0 0 1 0 5l-2 2a3.5 3.5 0 0 1-5-5l1-1"/>',
    attach:
      '<path d="M15.5 8.5l-6.2 6.2a2.5 2.5 0 0 0 3.5 3.5l6.4-6.4a4.5 4.5 0 0 0-6.4-6.4l-6.4 6.4a6.5 6.5 0 0 0 9.2 9.2l3-3"/>',

    // Favourites
    star:
      '<path d="M12 4.2l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.5-4.8 2.5.9-5.4L4.2 9.9l5.4-.8z"/>',
    starFilled:
      '<path d="M12 4.2l2.4 4.9 5.4.8-3.9 3.8.9 5.4-4.8-2.5-4.8 2.5.9-5.4L4.2 9.9l5.4-.8z" ' +
      'fill="currentColor"/>',

    // Settings sections / data management
    user:
      '<circle cx="12" cy="8" r="3.5"/>' +
      '<path d="M5 20a7 7 0 0 1 14 0"/>',
    palette:
      '<circle cx="12" cy="12" r="9"/><circle cx="8.5" cy="10" r="1.2"/>' +
      '<circle cx="12" cy="7.5" r="1.2"/><circle cx="15.5" cy="10" r="1.2"/>' +
      '<path d="M12 21a3.5 3.5 0 0 1 0-7 2.5 2.5 0 0 0 2.5-2.5"/>',
    sliders:
      '<line x1="4" y1="7" x2="20" y2="7"/><line x1="4" y1="17" x2="20" y2="17"/>' +
      '<circle cx="14" cy="7" r="2.5"/><circle cx="8" cy="17" r="2.5"/>',
    database:
      '<ellipse cx="12" cy="6" rx="7.5" ry="3"/>' +
      '<path d="M4.5 6v12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3V6"/>' +
      '<path d="M4.5 12c0 1.7 3.4 3 7.5 3s7.5-1.3 7.5-3"/>',
    download:
      '<line x1="12" y1="4" x2="12" y2="15"/><polyline points="7.5 10.5 12 15 16.5 10.5"/>' +
      '<path d="M4.5 18.5h15"/>',
    upload:
      '<line x1="12" y1="20" x2="12" y2="9"/><polyline points="7.5 13.5 12 9 16.5 13.5"/>' +
      '<path d="M4.5 5.5h15"/>',
    refresh:
      '<path d="M20 12a8 8 0 1 1-2.6-5.9"/><polyline points="20 4 20 9 15 9"/>',
    monitor:
      '<rect x="3" y="4.5" width="18" height="12" rx="2"/>' +
      '<line x1="9" y1="20" x2="15" y2="20"/><line x1="12" y1="16.5" x2="12" y2="20"/>',
    command:
      '<path d="M9 9V7.5a2.5 2.5 0 1 0-2.5 2.5H9zm0 0v6H7.5A2.5 2.5 0 1 0 10 18v-3zm6-6v1.5A2.5 2.5 0 1 0 17.5 9H15zm0 6h2.5A2.5 2.5 0 1 1 15 18v-3z"/>' +
      '<rect x="9" y="9" width="6" height="6" rx="0.5"/>',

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
