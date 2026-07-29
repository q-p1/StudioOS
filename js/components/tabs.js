/**
 * StudioOS — Tabs component
 * ============================================================================
 * An accessible tab set: a tablist of buttons above the panel they control.
 * Implements the ARIA tabs pattern — roles, aria-selected/controls, a roving
 * tabindex, and arrow/Home/End key navigation with automatic activation.
 *
 * Panels can be a Node or a function returning one. Functions are called the
 * first time their tab is shown and the result is cached, so a screen with
 * several heavy panels only builds what the user actually looks at.
 *
 * Public API: StudioOS.components.Tabs.create(options) → HTMLElement
 *   options: {
 *     tabs: [{ id, label, icon?, panel: Node|Function, cache? }],
 *     activeId?,          // defaults to the first tab
 *     beforeChange?(id),  // return false to keep the current tab
 *     onChange?(id),
 *     className?
 *   }
 *   Set `cache: false` on a tab whose panel reads live data, so it is rebuilt
 *   each time it is shown instead of served from the first build.
 *   Returned element also exposes: .setActive(id), .getActive()
 *
 * @see docs/UX-Spec.md §4.10
 */
(function (StudioOS) {
  'use strict';

  const { dom, icons, utils } = StudioOS;
  const C = StudioOS.components;

  function create(options) {
    const o = options || {};
    const tabs = (o.tabs || []).filter((tab) => tab && tab.id);
    if (!tabs.length) return dom.el('div');

    const uid = utils.generateId('tabs');
    let activeId = o.activeId && tabs.some((t) => t.id === o.activeId) ? o.activeId : tabs[0].id;

    /** Built panel nodes, keyed by tab id (lazily populated). */
    const panelCache = Object.create(null);

    const tabButtons = {};
    const panelHosts = {};

    const list = dom.el('div', {
      class: 'tabs__list',
      attrs: { role: 'tablist', 'aria-label': o.ariaLabel || 'Sections' },
    });
    const panels = dom.el('div', { class: 'tabs__panels' });

    tabs.forEach((tab) => {
      const tabId = `${uid}-tab-${tab.id}`;
      const panelId = `${uid}-panel-${tab.id}`;

      const button = dom.el(
        'button',
        {
          class: 'tabs__tab',
          id: tabId,
          type: 'button',
          attrs: { role: 'tab', 'aria-controls': panelId },
          on: {
            click: () => setActive(tab.id),
            keydown: (event) => onTabKeydown(event, tab.id),
          },
        },
        [
          tab.icon ? dom.el('span', { class: 'tabs__icon', html: icons.get(tab.icon, { size: 16 }) }) : null,
          dom.el('span', { text: tab.label }),
        ]
      );

      const host = dom.el('div', {
        class: 'tabs__panel',
        id: panelId,
        attrs: { role: 'tabpanel', 'aria-labelledby': tabId, tabindex: '0' },
      });

      tabButtons[tab.id] = button;
      panelHosts[tab.id] = host;
      list.append(button);
      panels.append(host);
    });

    function onTabKeydown(event, id) {
      const index = tabs.findIndex((tab) => tab.id === id);
      let nextIndex = null;
      if (event.key === 'ArrowRight') nextIndex = (index + 1) % tabs.length;
      else if (event.key === 'ArrowLeft') nextIndex = (index - 1 + tabs.length) % tabs.length;
      else if (event.key === 'Home') nextIndex = 0;
      else if (event.key === 'End') nextIndex = tabs.length - 1;
      if (nextIndex == null) return;
      event.preventDefault();
      const nextId = tabs[nextIndex].id;
      setActive(nextId);
      tabButtons[activeId].focus();
    }

    /** Build (once) and reveal the requested tab's panel. */
    function setActive(id) {
      if (!tabButtons[id]) return root;
      if (
        id !== activeId &&
        typeof o.beforeChange === 'function' &&
        o.beforeChange(id) === false
      ) {
        return root;
      }
      activeId = id;

      tabs.forEach((tab) => {
        const isActive = tab.id === id;
        const button = tabButtons[tab.id];
        button.classList.toggle('is-active', isActive);
        button.setAttribute('aria-selected', isActive ? 'true' : 'false');
        // Roving tabindex: only the selected tab is in the tab order.
        button.setAttribute('tabindex', isActive ? '0' : '-1');
        panelHosts[tab.id].hidden = !isActive;
      });

      // Panels are built on first view and cached. A tab with `cache: false`
      // rebuilds every time it is shown, so a panel that reads live data cannot
      // go stale while the user works in a sibling tab.
      const tab = tabs.filter((t) => t.id === id)[0];
      if (!panelCache[id] || tab.cache === false) {
        dom.clear(panelHosts[id]);
        const content = typeof tab.panel === 'function' ? tab.panel() : tab.panel;
        panelCache[id] = true;
        if (content) panelHosts[id].append(content);
      }

      if (typeof o.onChange === 'function') o.onChange(id);
      return root;
    }

    const classes = ['tabs'];
    if (o.className) classes.push(o.className);
    const root = dom.el('div', { class: classes.join(' ') }, [list, panels]);

    root.setActive = setActive;
    root.getActive = () => activeId;

    setActive(activeId);
    return root;
  }

  C.Tabs = { create };
})((window.StudioOS = window.StudioOS || {}));
