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
   * Format a date value for display using the browser's locale. Accepts a Date,
   * an ISO string, or a timestamp. Returns an empty string for invalid input.
   * @param {Date|string|number} value
   * @param {Intl.DateTimeFormatOptions} [options]
   * @returns {string}
   */
  function formatDate(value, options) {
    if (value == null || value === '') return '';
    const date = value instanceof Date ? value : new Date(value);
    if (Number.isNaN(date.getTime())) return '';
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
    formatDate,
    noop,
    qs,
    qsa,
    applyTokens,
  };
})((window.StudioOS = window.StudioOS || {}));
