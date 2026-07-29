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
 *   - applyTokens(text, data)     → string
 *   - prefersReducedMotion()      → boolean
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
    let pendingArgs = null;
    let pendingThis = null;

    function invoke() {
      if (!pendingArgs) return undefined;
      const args = pendingArgs;
      const context = pendingThis;
      pendingArgs = null;
      pendingThis = null;
      timer = null;

      try {
        return fn.apply(context, args);
      } catch (error) {
        // A failed durable write must remain retryable through the app-wide
        // editor flush (Ctrl/Cmd-S, export, navigation, or unload).
        pendingArgs = args;
        pendingThis = context;
        throw error;
      }
    }

    function debounced(...args) {
      if (timer) clearTimeout(timer);
      pendingArgs = args;
      pendingThis = this;
      timer = setTimeout(invoke, wait);
    }

    debounced.flush = function flush() {
      if (timer) clearTimeout(timer);
      return invoke();
    };
    debounced.cancel = function cancel() {
      if (timer) clearTimeout(timer);
      timer = null;
      pendingArgs = null;
      pendingThis = null;
    };
    debounced.pending = function pending() {
      return pendingArgs !== null;
    };

    return debounced;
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
   * Substitute template tokens in a string (PRD FR-31).
   *
   * A token is `{{name}}`, tolerant of inner spacing (`{{ name }}`). Names are
   * matched case-insensitively, and a name present in `values` is replaced with
   * its value. Anything NOT in `values` is left exactly as written, so an unknown
   * or mistyped token is never silently blanked — the user can see what happened.
   *
   * This function is deliberately generic: it knows nothing about projects. The
   * caller supplies the value map (see StudioOS.projectShared.tokensFor).
   *
   * @param {string} text
   * @param {Object} values — token name → replacement
   * @returns {string}
   */
  function applyTokens(text, values) {
    if (typeof text !== 'string' || text === '') return text || '';
    const map = Object.create(null);
    Object.keys(values || {}).forEach((key) => {
      const value = values[key];
      if (value == null || value === '') return;
      map[key.toLowerCase()] = String(value);
    });
    return text.replace(/\{\{\s*([\w.-]+)\s*\}\}/g, (whole, name) => {
      const replacement = map[String(name).toLowerCase()];
      return replacement == null ? whole : replacement;
    });
  }

  /**
   * Whether the user has asked the system to reduce motion. CSS honours this on
   * its own (see css/reset.css); this is for the few places JavaScript chooses a
   * behaviour, such as smooth vs instant scrolling.
   * @returns {boolean}
   */
  function prefersReducedMotion() {
    return !!(
      window.matchMedia && window.matchMedia('(prefers-reduced-motion: reduce)').matches
    );
  }

  StudioOS.utils = {
    generateId,
    prefersReducedMotion,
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
