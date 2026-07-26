/**
 * StudioOS — Workflow module (global)
 * ============================================================================
 * The Workflow page in the sidebar. A thin host that presents two tabs:
 *
 *   Pipeline       — the eight stages and the default task templates that new
 *                    projects inherit (js/modules/workflowPipeline.js)
 *   Prompt Library — the reusable written templates (js/modules/promptLibrary.js)
 *
 * The Prompt Library lives here, rather than as its own sidebar item, so prompts
 * sit beside the pipeline they belong to (UX-Spec §0.1 / §2).
 *
 * This file only wires the tabs together; each tab owns its own behaviour. Both
 * panels read live data, so they are marked `cache: false` and rebuild whenever
 * they are shown — a template edited in Pipeline is reflected in the Prompt
 * Library's per-stage counts without any cross-module wiring.
 *
 * Public API: StudioOS.modules.workflow
 *   - mount(container) — build into the page body (called once by the UI layer)
 *   - render()         — refresh the active tab (called when the page is shown)
 *
 * @see docs/UX-Spec.md §5.8, §5.9
 */
(function (StudioOS) {
  'use strict';

  const { dom } = StudioOS;
  const C = StudioOS.components;

  /** Tab ids, which double as the `#/workflow/<tab>` URL segment. */
  const TAB_IDS = ['pipeline', 'prompts'];

  let tabsEl = null;
  let activeTabId = 'pipeline';
  /** Suppresses the URL echo while a tab is activated programmatically. */
  let syncingTab = false;

  function buildTabs() {
    return C.Tabs.create({
      ariaLabel: 'Workflow sections',
      activeId: activeTabId,
      onChange: (id) => {
        activeTabId = id;
        if (syncingTab) return;
        // Keep the URL honest so a tab can be deep-linked and survives refresh.
        // `replace`, so flipping tabs does not fill up the Back button.
        StudioOS.router.replace('workflow', { tab: id });
      },
      tabs: [
        {
          id: 'pipeline',
          label: 'Pipeline',
          icon: 'workflow',
          cache: false,
          panel: () =>
            StudioOS.modules.workflowPipeline.build({
              // Stage and template counts appear in both tabs, so a change in one
              // simply invalidates the other by rebuilding it on next view.
              onChanged: refreshOtherPanels,
            }),
        },
        {
          id: 'prompts',
          label: 'Prompt Library',
          icon: 'copy',
          cache: false,
          panel: () =>
            StudioOS.modules.promptLibrary.build({
              onChanged: refreshOtherPanels,
            }),
        },
      ],
    });
  }

  /**
   * Nothing to do beyond letting the tabs rebuild on next activation — both
   * panels read from storage when they are built. Kept as a named no-op so the
   * intent is explicit rather than an empty callback.
   */
  function refreshOtherPanels() {}

  /**
   * Build the module into a container (the Workflow page body).
   * @param {HTMLElement} container
   */
  function mount(container) {
    if (!container) return;
    dom.clear(container);
    syncingTab = true;
    tabsEl = buildTabs();
    syncingTab = false;
    container.append(dom.el('div', { class: 'workflow-page' }, [tabsEl]));
  }

  /**
   * Show the tab the URL asks for and rebuild it, so it reflects any change made
   * elsewhere. Both panels are `cache: false`, so re-activating is the refresh.
   * @param {Object} [params] { tab? }
   */
  function render(params) {
    if (!tabsEl) return;
    const requested = params && params.tab;
    const id = TAB_IDS.indexOf(requested) === -1 ? tabsEl.getActive() : requested;
    syncingTab = true;
    tabsEl.setActive(id);
    syncingTab = false;
  }

  StudioOS.modules = StudioOS.modules || {};
  StudioOS.modules.workflow = { mount, render };
})((window.StudioOS = window.StudioOS || {}));
