/**
 * StudioOS — Application Configuration
 * ============================================================================
 * Central, immutable runtime configuration for the application. Values here are
 * app-wide settings that engineers may tune (versioning, storage keys, timings,
 * feature flags). Domain enums (stages, statuses, categories) live in
 * `constants.js`, not here.
 *
 * ARCHITECTURE NOTE — module pattern:
 *   StudioOS is loaded from the local filesystem (file://), where native ES
 *   modules (`<script type="module">` / import / export) are blocked by the
 *   browser. Every JS file is therefore a classic script wrapped in an IIFE
 *   that registers its public API on the global `StudioOS` namespace. This file
 *   creates that namespace (it is loaded first). See README → Architecture.
 *
 * Public API (exports):
 *   StudioOS.config — frozen configuration object.
 *
 * @see docs/PRD.md §13 (Technical Constraints)
 * @see docs/UX-Spec.md §7 (Local Storage Architecture)
 */
(function (StudioOS) {
  'use strict';

  /** @typedef {Object} StudioOSConfig */
  const config = {
    /** Human-readable product name. */
    appName: 'StudioOS',

    /** Application version (semver). */
    version: '1.0.0',

    /**
     * Schema version of the persisted data envelope. Incremented only when the
     * stored data shape changes; drives import/migration logic (UX-Spec §7.3).
     */
    schemaVersion: 1,

    /** localStorage key for the primary data envelope (UX-Spec §7.1). */
    storageKey: 'studioos:v1',

    /**
     * Separate key mirroring the chosen theme so it can be applied before the
     * main store hydrates (prevents a flash of the wrong theme).
     */
    themeStorageKey: 'studioos:theme',

    /** Default theme when the user has not chosen one ('system' | 'light' | 'dark'). */
    defaultTheme: 'system',

    /** Debounce window (ms) for write-through autosave (UX-Spec §7.3). */
    autosaveDebounceMs: 300,

    /**
     * Diagnostics switch, OFF for release. When true, layers that catch an error
     * they deliberately swallow will also log it, which is useful while
     * developing and noise for a customer. There is no build step to strip
     * logging, so this flag is the mechanism: flip it to true locally, never in
     * a shipped copy. Nothing about the app's behaviour depends on it.
     */
    debug: false,

    /**
     * Feature flags. Intentionally empty: every feature in the frozen PRD is
     * shipped and unconditional, so there is nothing to gate. Kept as the seam
     * for anything added after 1.0.
     */
    featureFlags: Object.freeze({}),

    /**
     * Responsive breakpoints (px), mirrored from the CSS tokens so JavaScript
     * (e.g. matchMedia) and CSS agree on the same values (UX-Spec §3.8).
     */
    breakpoints: Object.freeze({
      tablet: 768,
      desktop: 1024,
    }),
  };

  // Freeze to prevent accidental mutation of global configuration at runtime.
  StudioOS.config = Object.freeze(config);
})((window.StudioOS = window.StudioOS || {}));
