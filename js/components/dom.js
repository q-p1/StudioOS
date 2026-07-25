/**
 * StudioOS — DOM helper (component framework)
 * ============================================================================
 * A tiny, dependency-free element builder shared by every component in the
 * library. It keeps component code declarative and XSS-safe: user-provided
 * strings go through `text` (textContent), while trusted markup (icon SVG from
 * StudioOS.icons) goes through `html`.
 *
 * Loaded before the component modules. Creates the `StudioOS.components`
 * namespace and exposes `StudioOS.dom`.
 *
 * Public API (exports): StudioOS.dom
 *   - el(tag, props?, children?) → HTMLElement
 *   - clear(node) → node
 *   - focusables(root) → HTMLElement[]   (tab-focusable descendants)
 *
 * `props` keys:
 *   class  → className (string)
 *   text   → textContent (safe for user input)
 *   html   → innerHTML (TRUSTED markup only, e.g. icon SVG)
 *   attrs  → { name: value } setAttribute (null/false skips)
 *   dataset→ { key: value } data-* attributes
 *   on     → { event: handler } addEventListener
 *   any other key is set as a property when it exists on the node, else attr.
 */
(function (StudioOS) {
  'use strict';

  // Ensure the components namespace exists for every component module.
  StudioOS.components = StudioOS.components || {};

  const FOCUSABLE =
    'a[href], button:not([disabled]), input:not([disabled]), textarea:not([disabled]), ' +
    'select:not([disabled]), [tabindex]:not([tabindex="-1"])';

  /**
   * Create an element.
   * @param {string} tag
   * @param {Object} [props]
   * @param {(Node|string|Array)} [children]
   * @returns {HTMLElement}
   */
  function el(tag, props, children) {
    const node = document.createElement(tag);
    const p = props || {};

    Object.keys(p).forEach((key) => {
      const value = p[key];
      if (value == null) return;
      if (key === 'class') node.className = value;
      else if (key === 'text') node.textContent = value;
      else if (key === 'html') node.innerHTML = value;
      else if (key === 'dataset') Object.assign(node.dataset, value);
      else if (key === 'attrs') {
        Object.keys(value).forEach((a) => {
          if (value[a] != null && value[a] !== false) node.setAttribute(a, value[a]);
        });
      } else if (key === 'on') {
        Object.keys(value).forEach((ev) => node.addEventListener(ev, value[ev]));
      } else if (key in node) {
        try {
          node[key] = value;
        } catch (_e) {
          node.setAttribute(key, value);
        }
      } else {
        node.setAttribute(key, value);
      }
    });

    appendChildren(node, children);
    return node;
  }

  function appendChildren(node, children) {
    if (children == null) return;
    const list = Array.isArray(children) ? children : [children];
    list.forEach((child) => {
      if (child == null || child === false) return;
      node.append(child.nodeType ? child : document.createTextNode(String(child)));
    });
  }

  /** Remove all children of a node and return it. */
  function clear(node) {
    while (node.firstChild) node.removeChild(node.firstChild);
    return node;
  }

  /** All tab-focusable descendants of a root, in DOM order. */
  function focusables(root) {
    return Array.prototype.slice.call(root.querySelectorAll(FOCUSABLE));
  }

  StudioOS.dom = { el, clear, focusables };
})((window.StudioOS = window.StudioOS || {}));
