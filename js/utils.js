/**
 * StudioOS — Generic Utilities
 * ============================================================================
 * Small, pure, dependency-free helpers used across the app. This module holds
 * ONLY generic infrastructure (ids, timing, cloning, escaping, DOM selection).
 * It contains NO business logic and NO UI rendering — those belong to feature
 * modules and the UI layer respectively.
 *
 * Every helper is side-effect free unless explicitly documented otherwise.
 *
 * Public API (exports): StudioOS.utils
 *   - generateId(prefix?)         → string
 *   - debounce(fn, wait)          → function
 *   - deepClone(value)            → deep copy
 *   - escapeHtml(str)             → string
 *   - clamp(n, min, max)          → number
 *   - isPlainObject(value)        → boolean
 *   - parseDate(value)            → Date | null   (date-only strings are local)
 *   - daysUntil(value)            → number | null (whole days from today)
 *   - formatAgo(value)            → string        ("3d ago")
 *   - formatDate(value, options?) → string
 *   - noop()                      → void
 *   - qs(selector, root?)         → Element | null      (DOM helper)
 *   - qsa(selector, root?)        → Element[]           (DOM helper)
 *   - applyTokens(text, data)     → string   [TODO — Phase 6]
 *
 * @see docs/UX-Spec.md §4 (components consume these), §5.9/§5.6 (tokens)
 */
(function (StudioOS) {
  'use strict';

  /**
   * Generate a reasonably unique identifier, optionally namespaced by a prefix
   * (e.g. `generateId('project')` → "project_a1b2c3d4"). Prefers the native
   * crypto UUID; falls back to timestamp + randomness where unavailable.
   * @param {string} [prefix]
   * @returns {string}
   */
  function generateId(prefix) {
    let core;
    if (typeof crypto !== 'undefined' && typeof crypto.randomUUID === 'function') {
      core = crypto.randomUUID();
    } else {
      core =
        Date.now().toString(36) + Math.random().toString(36).slice(2, 10);
    }
    return prefix ? `${prefix}_${core}` : core;
  }

  /**
   * Return a debounced version of `fn` that delays invocation until `wait` ms
   * have elapsed since the last call. Used for write-through autosave and live
   * search filtering.
   * @param {Function} fn
   * @param {number} wait — milliseconds
   * @returns {Function}
   */
  function debounce(fn, wait) {
    let timer = null;
    return function debounced(...args) {
      if (timer) clearTimeout(timer);
      timer = setTimeout(() => {
        timer = null;
        fn.apply(this, args);
      }, wait);
    };
  }

  /**
   * Deep-clone a JSON-serializable value. Prefers the native structuredClone;
   * falls back to a JSON round-trip. Intended for cloning plain data (seed data,
   * records) before mutation — not for functions, DOM nodes, or class instances.
   * @template T
   * @param {T} value
   * @returns {T}
   */
  function deepClone(value) {
    if (typeof structuredClone === 'function') {
      return structuredClone(value);
    }
    return JSON.parse(JSON.stringify(value));
  }

  /**
   * Escape a string for safe insertion as HTML text content. All user-authored
   * strings MUST be escaped before rendering to avoid injection.
   * @param {string} str
   * @returns {string}
   */
  function escapeHtml(str) {
    if (str == null) return '';
    return String(str)
      .replace(/&/g, '&amp;')
      .replace(/</g, '&lt;')
      .replace(/>/g, '&gt;')
      .replace(/"/g, '&quot;')
      .replace(/'/g, '&#39;');
  }

  /**
   * Clamp a number into the inclusive range [min, max].
   * @param {number} n
   * @param {number} min
   * @param {number} max
   * @returns {number}
   */
  function clamp(n, min, max) {
    return Math.min(Math.max(n, min), max);
  }

  /**
   * Narrow test for a plain object (object literal / record), excluding arrays
   * and null. Useful when validating imported data.
   * @param {*} value
   * @returns {boolean}
   */
  function isPlainObject(value) {
    return (
      typeof value === 'object' &&
      value !== null &&
      Object.prototype.toString.call(value) === '[object Object]'
    );
  }

  /**
   * Parse a stored date value into a Date.
   *
   * Date-only strings (YYYY-MM-DD, how shoot dates and deadlines are stored) are
   * read as LOCAL dates. Parsing them with `new Date(string)` would treat them as
   * UTC midnight and display the day before in western timezones.
   *
   * @param {Date|string|number} value
   * @returns {Date|null} null for empty or unparseable input
   */
  function parseDate(value) {
    if (value == null || value === '') return null;
    if (value instanceof Date) return Number.isNaN(value.getTime()) ? null : value;
    if (typeof value === 'string') {
      const dateOnly = /^(\d{4})-(\d{2})-(\d{2})$/.exec(value);
      if (dateOnly) {
        return new Date(Number(dateOnly[1]), Number(dateOnly[2]) - 1, Number(dateOnly[3]));
      }
    }
    const parsed = new Date(value);
    return Number.isNaN(parsed.getTime()) ? null : parsed;
  }

  /**
   * Whole calendar days from today until `value`. Negative means in the past,
   * 0 means today.
   * @param {Date|string|number} value
   * @returns {number|null} null when there is no usable date
   */
  function daysUntil(value) {
    const date = parseDate(value);
    if (!date) return null;
    const startOf = (d) => {
      const copy = new Date(d);
      copy.setHours(0, 0, 0, 0);
      return copy;
    };
    return Math.round((startOf(date) - startOf(new Date())) / 86400000);
  }

  /**
   * Compact relative time in the past, for "last updated" style labels.
   * @param {Date|string|number} value
   * @returns {string} e.g. "just now", "12m ago", "3d ago", "2mo ago"
   */
  function formatAgo(value) {
    const date = parseDate(value);
    if (!date) return 'unknown';
    const minutes = Math.round((Date.now() - date.getTime()) / 60000);
    if (minutes < 1) return 'just now';
    if (minutes < 60) return `${minutes}m ago`;
    const hours = Math.round(minutes / 60);
    if (hours < 24) return `${hours}h ago`;
    const days = Math.round(hours / 24);
    if (days < 30) return `${days}d ago`;
    const months = Math.round(days / 30);
    if (months < 12) return `${months}mo ago`;
    return `${Math.round(months / 12)}y ago`;
  }

  /**
   * Format a date value for display using the browser's locale. Accepts a Date,
   * an ISO string, or a timestamp. Returns an empty string for invalid input.
   * @param {Date|string|number} value
   * @param {Intl.DateTimeFormatOptions} [options]
   * @returns {string}
   */
  function formatDate(value, options) {
    const date = parseDate(value);
    if (!date) return '';
    const opts = options || { year: 'numeric', month: 'short', day: 'numeric' };
    return new Intl.DateTimeFormat(undefined, opts).format(date);
  }

  /** No-operation. Handy as a safe default callback. */
  function noop() {}

  /**
   * Query a single element (thin, safe wrapper around querySelector).
   * @param {string} selector
   * @param {ParentNode} [root=document]
   * @returns {Element|null}
   */
  function qs(selector, root) {
    return (root || document).querySelector(selector);
  }

  /**
   * Query all matching elements as a real array.
   * @param {string} selector
   * @param {ParentNode} [root=document]
   * @returns {Element[]}
   */
  function qsa(selector, root) {
    return Array.from((root || document).querySelectorAll(selector));
  }

  /**
   * Substitute template tokens (e.g. "{{clientName}}") in prompt bodies with
   * values from a data object (project + studio profile). This is DOMAIN logic
   * tied to the Prompt feature and is intentionally NOT implemented in Phase 1.
   *
   * @param {string} _text — template containing {{tokens}}
   * @param {Object} _data — token → value map
   * @returns {string}
   * @todo Phase 6 (Workflow / Prompts): implement token substitution per
   *       UX-Spec §5.6 (FR-31). Unknown tokens should be left intact.
   */
  function applyTokens(_text, _data) {
    // TODO(phase-6): replace {{token}} occurrences using `_data`; leave unknown
    // tokens untouched. Kept as a documented stub to lock the public signature.
    throw new Error('StudioOS.utils.applyTokens() is not implemented yet (Phase 6).');
  }

  StudioOS.utils = {
    generateId,
    debounce,
    deepClone,
    escapeHtml,
    clamp,
    isPlainObject,
    parseDate,
    daysUntil,
    formatAgo,
    formatDate,
    noop,
    qs,
    qsa,
    applyTokens,
  };
})((window.StudioOS = window.StudioOS || {}));
