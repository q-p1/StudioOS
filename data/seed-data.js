/**
 * StudioOS — Seed Data
 * ============================================================================
 * The default "App Data envelope" applied on first run, when no saved data
 * exists (PRD FR-2, UX-Spec §7.3). This is DATA, not logic.
 *
 * IMPORTANT — why this is a `.js` file and not `.json`:
 *   Under the file:// protocol, browsers block `fetch()`/XHR of local JSON
 *   (CORS), which would break "just open index.html" (PRD Risk R1, §13.2).
 *   Seed content is therefore embedded as a JavaScript object attached to the
 *   global namespace, loaded via a normal <script> tag — no network request.
 *
 * Phase 1 ships the ENVELOPE SHAPE only (matching PRD Appendix A). Collections
 * are intentionally empty here; the starter content (sample project, ~20–30
 * prompts, bundled resources, default stage task templates) is authored in a
 * later content phase. Consumers MUST deep-clone this object before mutating
 * (treat as immutable).
 *
 * Public API (exports):
 *   StudioOS.seedData — the default data envelope (shape only in Phase 1).
 *
 * @see docs/PRD.md — Appendix A (Data Model)
 * @see docs/UX-Spec.md §7 (Local Storage Architecture)
 */
(function (StudioOS) {
  'use strict';

  const config = StudioOS.config;
  const constants = StudioOS.constants;

  /**
   * Stage records for the envelope, derived from the canonical stage list in
   * constants (DRY — a single source of truth for the eight stages). Each stage
   * carries `defaultTasks` — the template checklist new projects inherit.
   * Templates are empty in Phase 1 and populated in the content phase.
   */
  const stages = constants.WORKFLOW_STAGES.map((stage) => ({
    key: stage.key,
    name: stage.name,
    order: stage.order,
    // TODO(content-phase): seed representative default tasks per stage
    // (see PRD §7.3 "representative default tasks").
    defaultTasks: [],
  }));

  /** @type {Object} The default data envelope (PRD Appendix A). */
  const seedData = {
    /** Schema version of this envelope (drives migration on import). */
    version: config.schemaVersion,

    /** Set at export time; null in the seed. */
    exportedAt: null,

    /** Single studio profile record (personalizes UI + template tokens). */
    studioProfile: {
      studioName: '',
      contactEmail: '',
      contactPhone: '',
      logoOrInitials: '',
    },

    /** App-level preferences. */
    settings: {
      theme: config.defaultTheme,
      onboardingDismissed: false,
      preferences: {},
    },

    /** The eight workflow stages + their default task templates. */
    stages: stages,

    /**
     * User projects. Empty in Phase 1.
     * TODO(content-phase): include ONE clearly-labeled sample project so the
     * app is non-empty on first run (PRD FR-2, UX-Spec §5.1 / OQ-10).
     */
    projects: [],

    /**
     * Prompt library. Empty in Phase 1.
     * TODO(content-phase): seed ~20–30 professionally written starter prompts
     * across the five categories, some tagged to stages (PRD OQ-3, FR-26).
     */
    prompts: [],

    /**
     * Resource hub. Empty in Phase 1.
     * TODO(content-phase): seed the bundled guides/checklists (PRD FR-32).
     */
    resources: [],
  };

  StudioOS.seedData = seedData;
})((window.StudioOS = window.StudioOS || {}));
