/**
 * StudioOS — Storage Layer (interface / architecture)
 * ============================================================================
 * The persistence abstraction that every other module reads and writes through.
 * NO module may touch localStorage / IndexedDB directly — they go through this
 * adapter so the underlying engine can be swapped without touching callers
 * (UX-Spec §7.2, PRD OQ-1).
 *
 * Phase 1 defines the CONTRACT only. Persistence itself (localStorage reads/
 * writes, availability detection, migration) is implemented in Phase 3. Methods
 * that require persistence throw a clear "not implemented" error so accidental
 * early use fails loudly rather than silently corrupting data.
 *
 * Storage engine plan:
 *   - v1.0: localStorage (simple, synchronous, ~5MB) behind this interface.
 *   - Fallback/scale: IndexedDB, swappable without changing the public API.
 *
 * Public API (exports): StudioOS.storage — a StorageAdapter instance.
 *   - isAvailable()          → boolean
 *   - read()                 → data envelope | null
 *   - write(data)            → void            [throws until Phase 3]
 *   - clear()                → void            [throws until Phase 3]
 *   - getSchemaVersion()     → number | null
 *
 * @see docs/PRD.md §13.2 (persistence architecture), Appendix A (envelope)
 * @see docs/UX-Spec.md §7 (Local Storage Architecture)
 */
(function (StudioOS) {
  'use strict';

  const NOT_IMPLEMENTED = (method) =>
    new Error(`StudioOS.storage.${method}() is not implemented yet (Phase 3).`);

  /**
   * Base contract for a storage adapter. Concrete adapters (LocalStorageAdapter,
   * a future IndexedDbAdapter) extend this and implement each method against
   * their engine while preserving the exact signatures below.
   * @abstract
   */
  class StorageAdapter {
    /**
     * @param {Object} [options]
     * @param {string} [options.key]           — storage key for the envelope
     * @param {number} [options.schemaVersion] — expected schema version
     */
    constructor(options = {}) {
      this.key = options.key || StudioOS.config.storageKey;
      this.schemaVersion = options.schemaVersion || StudioOS.config.schemaVersion;
    }

    /**
     * Whether persistence is usable in the current environment. Returns false in
     * private-browsing / disabled-storage contexts so the app can warn the user
     * and recommend frequent exports (PRD FR-46, UX-Spec §5.1).
     * @returns {boolean}
     */
    isAvailable() {
      // TODO(phase-3): feature-detect the engine (try a probe write/remove).
      return false;
    }

    /**
     * Read and parse the persisted data envelope.
     * @returns {Object|null} the envelope, or null if none exists.
     */
    read() {
      // TODO(phase-3): read raw value, JSON.parse, validate shape, migrate by
      // version if older, and fail gracefully (never throw) on corrupt data
      // (NFR-14 / AC-18).
      throw NOT_IMPLEMENTED('read');
    }

    /**
     * Serialize and persist the data envelope (write-through). Callers debounce
     * via config.autosaveDebounceMs.
     * @param {Object} _data — the full data envelope to persist.
     * @returns {void}
     */
    write(_data) {
      // TODO(phase-3): stamp version, JSON.stringify, and persist. Handle quota
      // errors by surfacing a warning (FR-46) without losing in-memory state.
      throw NOT_IMPLEMENTED('write');
    }

    /**
     * Remove all persisted data (used by Reset — always behind confirmation).
     * @returns {void}
     */
    clear() {
      // TODO(phase-3): delete the stored key(s).
      throw NOT_IMPLEMENTED('clear');
    }

    /**
     * Read just the schema version from the persisted envelope, if present.
     * @returns {number|null}
     */
    getSchemaVersion() {
      // TODO(phase-3): parse and return the stored `version`, or null.
      throw NOT_IMPLEMENTED('getSchemaVersion');
    }
  }

  /**
   * Default adapter for v1.0, backed by localStorage. Method bodies are added in
   * Phase 3; the class exists now so the rest of the app can depend on the type.
   * @extends StorageAdapter
   */
  class LocalStorageAdapter extends StorageAdapter {
    // TODO(phase-3): override isAvailable/read/write/clear/getSchemaVersion to
    // use window.localStorage, guarded by try/catch for private-mode + quota.
  }

  StudioOS.storage = new LocalStorageAdapter();

  // Expose the classes for testing and for constructing alternative adapters.
  StudioOS.storage.StorageAdapter = StorageAdapter;
  StudioOS.storage.LocalStorageAdapter = LocalStorageAdapter;
})((window.StudioOS = window.StudioOS || {}));
