/**
 * StudioOS — Storage Service
 * ============================================================================
 * THE one and only persistence service. Every read and write of application
 * data goes through here; no other module may touch `localStorage` directly.
 * That single boundary is what lets the storage engine change later (e.g. to
 * IndexedDB) without touching a single feature.
 *
 * It is deliberately boring: a plain object with plain functions, an in-memory
 * copy of the envelope, and a debounced write-through to localStorage. No
 * framework, no reactive layer, no dependency injection, no class hierarchy.
 *
 * RESPONSIBILITIES
 *   - initialize / load / save / update / reset
 *   - collection CRUD (list, get, put, remove)
 *   - export / import (delegated to js/backup.js)
 *   - versioning + migration (delegated to js/migrations.js)
 *   - validation + normalization (delegated to js/schema.js)
 *   - graceful failure: missing storage, private browsing, quota, corruption
 *
 * PERFORMANCE
 *   Reads come from the in-memory envelope (no parsing per read). Feature input
 *   buffers debounce before calling storage; each storage mutation confirms its
 *   write before returning. Byte-identical payloads are skipped entirely.
 *
 * FAILURE POLICY — never lose data silently
 *   - Storage unavailable → memory-only mode; every API still works, `save()`
 *     reports `{ ok:false, reason:'unavailable' }`, and `getStatus().available`
 *     is false so the UI can advise frequent exports (PRD FR-46).
 *   - Corrupt stored JSON → the raw value is copied aside to a
 *     `studioos:v1:corrupt:<timestamp>` key before anything else happens, so the
 *     original bytes are always recoverable. Nothing is ever silently wiped.
 *   - Quota exceeded → `{ ok:false, reason:'quota' }`; the in-memory data is
 *     kept intact so the user can export instead.
 *
 * Public API (exports): StudioOS.storage
 *   Lifecycle : initialize(opts) · isAvailable() · getStatus() · subscribe(fn)
 *   Data      : getData() · load() · save(opts) · flush() · update(fn) · reset(opts)
 *   Records   : list(c) · get(c,id) · put(c,record) · remove(c,id)
 *   Named     : getProjects/setProjects · getPrompts/setPrompts ·
 *               getResources/setResources · getStages/setStages ·
 *               getSettings/updateSettings · getStudioProfile/updateStudioProfile
 *   Portable  : export(opts) · import(text, opts)
 *
 * @see docs/PRD.md §13.2 (persistence architecture), Appendix A (envelope)
 * @see docs/UX-Spec.md §7 (Local Storage Architecture)
 */
(function (StudioOS) {
  'use strict';

  const { config, constants, schema, backup, migrations, utils, seedData } = StudioOS;

  /** Collections addressable through the record API. */
  const RECORD_COLLECTIONS = { projects: 'id', prompts: 'id', resources: 'id', stages: 'key' };

  /* ----------------------------------------------------------------------- */
  /* Internal state                                                          */
  /* ----------------------------------------------------------------------- */

  const state = {
    /** @type {Object|null} the in-memory envelope (source of truth at runtime) */
    data: null,
    /** whether localStorage is usable in this browser/context */
    available: false,
    /** result of initialize(): created|loaded|migrated|recovered|recovery-blocked|unavailable */
    status: 'uninitialized',
    /** unsaved changes pending a write */
    dirty: false,
    /** pending debounce timer id */
    timer: null,
    /** exact last loaded/written string — no-op check and concurrency token */
    lastWritten: null,
    /** latched when this tab's storage baseline no longer matches the browser */
    conflict: null,
    /** true while corrupt primary data is protected because no verified copy exists */
    recoveryBlocked: false,
    /** verified timestamped recovery key, or null when no copy was created */
    recoveryKey: null,
    /** last durable-write failure; cleared only after a confirmed write */
    persistenceFailure: null,
    /** last error surfaced by a storage operation, for diagnostics */
    lastError: null,
    /** notes about recovery/migration from initialize(), for the UI to surface */
    messages: [],
    /** change listeners (one tiny hook, not an event system) */
    listeners: [],
  };

  /**
   * Editor modules may hold the newest field value above the storage layer
   * during their short typing debounce. Each registered callback synchronously
   * hands that value to storage before an explicit flush or navigation.
   */
  const editorFlushers = [];

  /* ----------------------------------------------------------------------- */
  /* Raw localStorage access — the ONLY place window.localStorage is touched */
  /* ----------------------------------------------------------------------- */

  /** Probe for a usable localStorage (false in private mode / disabled storage). */
  function probeAvailable() {
    try {
      const probe = '__studioos_probe__';
      window.localStorage.setItem(probe, '1');
      window.localStorage.removeItem(probe);
      return true;
    } catch (err) {
      state.lastError = err;
      return false;
    }
  }

  function readRaw(key) {
    try {
      return window.localStorage.getItem(key);
    } catch (err) {
      state.lastError = err;
      return null;
    }
  }

  function isQuotaError(err) {
    if (!err) return false;
    return (
      err.name === 'QuotaExceededError' ||
      err.name === 'NS_ERROR_DOM_QUOTA_REACHED' ||
      err.code === 22 ||
      err.code === 1014
    );
  }

  /** @returns {{ok:boolean, reason?:string, error?:Error}} */
  function writeRaw(key, value) {
    try {
      window.localStorage.setItem(key, value);
      return { ok: true };
    } catch (err) {
      state.lastError = err;
      return { ok: false, reason: isQuotaError(err) ? 'quota' : 'write-failed', error: err };
    }
  }

  function removeRaw(key) {
    try {
      window.localStorage.removeItem(key);
      return true;
    } catch (err) {
      state.lastError = err;
      return false;
    }
  }

  /* ----------------------------------------------------------------------- */
  /* Helpers                                                                 */
  /* ----------------------------------------------------------------------- */

  function nowIso() {
    return new Date().toISOString();
  }

  function notify(reason) {
    state.listeners.forEach((fn) => {
      try {
        fn(state.data, reason);
      } catch (err) {
        if (config.debug) {
          // eslint-disable-next-line no-console
          console.error('[StudioOS] storage listener failed:', err);
        }
      }
    });
  }

  function conflictError() {
    const error = new Error(
      'Newer StudioOS data exists in another tab. This tab was blocked from saving.'
    );
    error.name = 'StudioOSStorageConflictError';
    error.code = 'STUDIOOS_STORAGE_CONFLICT';
    return error;
  }

  function isConflictError(error) {
    return Boolean(error && error.code === 'STUDIOOS_STORAGE_CONFLICT');
  }

  function persistenceError(reason) {
    const error = new Error(
      'StudioOS could not save the latest changes to browser storage.'
    );
    error.name = 'StudioOSPersistenceError';
    error.code = 'STUDIOOS_PERSISTENCE_FAILURE';
    error.reason = reason || 'write-failed';
    return error;
  }

  function isPersistenceError(error) {
    return Boolean(error && error.code === 'STUDIOOS_PERSISTENCE_FAILURE');
  }

  function recordPersistenceFailure(reason, error) {
    const firstFailure = !state.persistenceFailure;
    state.persistenceFailure = {
      reason: reason || 'write-failed',
      detectedAt: firstFailure ? nowIso() : state.persistenceFailure.detectedAt,
    };
    if (error) state.lastError = error;
    state.dirty = true;
    if (firstFailure) notify('save-failed');
    return { ok: false, reason: state.persistenceFailure.reason, error };
  }

  function clearPersistenceFailure() {
    if (!state.persistenceFailure) return;
    state.persistenceFailure = null;
    notify('save-recovered');
  }

  function registerEditorFlush(flusher) {
    if (typeof flusher !== 'function') return utils.noop;
    editorFlushers.push(flusher);
    return function unregisterEditorFlush() {
      const index = editorFlushers.indexOf(flusher);
      if (index !== -1) editorFlushers.splice(index, 1);
    };
  }

  /**
   * Commit every pending editor buffer, then confirm the resulting envelope is
   * durable. A failed callback remains owned by its editor for a later retry.
   *
   * @returns {{ok:boolean, flushed:number, reason?:string, error?:Error}}
   */
  function flushEditors() {
    let flushed = 0;
    let firstError = null;

    editorFlushers.slice().forEach((flusher) => {
      try {
        if (flusher() !== false) flushed += 1;
      } catch (error) {
        if (!firstError) firstError = error;
      }
    });

    if (firstError) {
      return {
        ok: false,
        flushed,
        reason: isConflictError(firstError)
          ? 'conflict'
          : isPersistenceError(firstError)
            ? firstError.reason
            : 'editor-flush-failed',
        error: firstError,
      };
    }

    if (flushed) {
      const saved = save({ immediate: true });
      if (!saved.ok) return Object.assign({ flushed }, saved);
    }

    return { ok: true, flushed };
  }

  /**
   * Latch a conflict until the page reloads. The external bytes are deliberately
   * not parsed into this tab: replacing the live envelope could discard edits
   * that have not reached the storage service yet.
   */
  function markConflict(externalRaw, localChangeAttempted) {
    const firstConflict = !state.conflict;
    const newlyDirty = Boolean(localChangeAttempted && !state.dirty);

    if (firstConflict) {
      state.conflict = {
        detectedAt: nowIso(),
        externalValuePresent: externalRaw != null,
        hadUnsavedChanges: Boolean(state.dirty || localChangeAttempted),
      };
    } else if (localChangeAttempted) {
      state.conflict.hadUnsavedChanges = true;
    }

    if (localChangeAttempted) state.dirty = true;
    if (state.timer) {
      clearTimeout(state.timer);
      state.timer = null;
    }
    if (firstConflict || newlyDirty) notify('conflict');

    return { ok: false, reason: 'conflict' };
  }

  /**
   * Compare this tab's exact loaded/written bytes with the current stored bytes.
   * This check is authoritative even when a browser delays a `storage` event.
   */
  function checkForConflict(localChangeAttempted) {
    if (!state.data || !state.available) return null;
    if (state.conflict) {
      return markConflict(null, localChangeAttempted);
    }

    const currentRaw = readRaw(config.storageKey);
    if (currentRaw !== state.lastWritten) {
      return markConflict(currentRaw, localChangeAttempted);
    }
    return null;
  }

  function assertFreshForMutation() {
    if (!state.data) initialize();
    if (checkForConflict(true)) throw conflictError();
  }

  /**
   * Mark data changed and synchronously confirm its durable write. Callers show
   * success only after this function returns, so a handled exception prevents
   * false success UI while leaving the latest value available in memory.
   */
  function markChanged(reason) {
    if (state.data && state.data.meta) state.data.meta.updatedAt = nowIso();
    state.dirty = true;
    scheduleSave();
    notify(reason || 'change');

    const result = save({ immediate: true });
    if (!result.ok) {
      if (result.reason === 'conflict') throw conflictError();
      throw persistenceError(result.reason);
    }
  }

  function scheduleSave() {
    if (state.timer) clearTimeout(state.timer);
    state.timer = setTimeout(() => {
      state.timer = null;
      save();
    }, config.autosaveDebounceMs);
  }

  /** Build a fresh workspace (demo by default, or empty). */
  function buildSeed(seedMode) {
    if (seedMode === 'empty') {
      const empty = schema.createEnvelope({});
      // An empty workspace still needs the workflow definition to be usable.
      empty.stages = seedData.createStages();
      return empty;
    }
    return schema.normalizeEnvelope(seedData.create()).data;
  }

  /** Preserve and verify an unparseable/invalid raw value so it is never lost. */
  function preserveCorrupt(raw) {
    const key = `${config.storageKey}:corrupt:${Date.now()}`;
    const result = writeRaw(key, raw);
    if (result.ok && readRaw(key) === raw) {
      state.recoveryKey = key;
      state.messages.push(
        `The saved data could not be read. A copy of it was kept at "${key}" ` +
          'so nothing is lost.'
      );
      return { ok: true, key };
    }

    // A write that cannot be verified is not a recovery copy. Remove that
    // untrusted value best-effort and never claim that it protects the primary.
    if (result.ok) removeRaw(key);
    state.recoveryKey = null;
    state.messages.push(
      `The saved data could not be read, and StudioOS could not create and verify a ` +
        `recovery copy (storage may be full). The original "${config.storageKey}" value ` +
        'remains untouched. Saving is disabled to protect it.'
    );
    return { ok: false, key: null, reason: result.reason || 'verification-failed' };
  }

  /**
   * Use a safe workspace in memory without ever writing over the protected raw
   * primary value. Only an explicitly confirmed reset may leave this state.
   */
  function startProtectedRecovery(seedMode) {
    state.data = buildSeed(seedMode);
    state.status = 'recovery-blocked';
    state.recoveryBlocked = true;
    state.dirty = false;
    state.migration = null;
    notify('initialize');
    return getStatus();
  }

  /* ----------------------------------------------------------------------- */
  /* Lifecycle                                                               */
  /* ----------------------------------------------------------------------- */

  /**
   * Load existing data, or seed a fresh workspace on first run. Safe to call
   * more than once (subsequent calls are no-ops that report the same status).
   *
   * @param {Object} [options]
   * @param {'demo'|'empty'} [options.seed='demo'] — content for a fresh install
   * @returns {{ status:string, available:boolean, data:Object,
   *             messages:string[], migration?:Object }}
   */
  function initialize(options) {
    if (state.data) return getStatus();

    const opts = options || {};
    const seedMode = opts.seed || 'demo';
    state.messages = [];
    state.available = probeAvailable();

    if (!state.available) {
      state.data = buildSeed(seedMode);
      state.status = 'unavailable';
      state.messages.push(
        "StudioOS can't save to this browser (private browsing or storage is " +
          'disabled). Your work will stay in this tab only — export a backup to keep it.'
      );
      notify('initialize');
      return getStatus();
    }

    const raw = readRaw(config.storageKey);
    // The exact loaded bytes are this tab's optimistic concurrency token.
    // Repair/migration writes must compare against the original value too.
    state.lastWritten = raw;

    // --- First run -------------------------------------------------------
    if (raw == null) {
      state.data = buildSeed(seedMode);
      state.status = 'created';
      saveNow();
      notify('initialize');
      return getStatus();
    }

    // --- Existing install ------------------------------------------------
    const parsed = backup.parse(raw);
    if (!parsed.ok) {
      const preservation = preserveCorrupt(raw);
      if (!preservation.ok) return startProtectedRecovery(seedMode);

      state.data = buildSeed(seedMode);
      state.status = 'recovered';
      saveNow();
      notify('initialize');
      return getStatus();
    }

    const validation = schema.validateEnvelope(parsed.data);
    let candidate = parsed.data;
    let recovered = false;
    let preservation = null;

    if (!validation.valid) {
      // Best-effort recovery: keep a copy of the original, then repair in place
      // rather than discarding the user's data.
      preservation = preserveCorrupt(raw);
      if (!preservation.ok) return startProtectedRecovery(seedMode);

      recovered = true;
      validation.errors.forEach((message) => state.messages.push(message));
    }

    const migrated = migrations.run(candidate);
    if (!migrated.ok) {
      preservation = preservation || preserveCorrupt(raw);
      if (!preservation.ok) return startProtectedRecovery(seedMode);

      state.data = buildSeed(seedMode);
      state.status = 'recovered';
      state.messages.push(migrated.error);
      saveNow();
      notify('initialize');
      return getStatus();
    }
    candidate = migrated.data;

    const normalized = schema.normalizeEnvelope(candidate);
    normalized.warnings.forEach((message) => state.messages.push(message));

    state.data = normalized.data;
    state.migration = migrated.applied.length
      ? { applied: migrated.applied, fromVersion: migrated.fromVersion, toVersion: migrated.toVersion }
      : null;
    state.status = recovered ? 'recovered' : migrated.applied.length ? 'migrated' : 'loaded';

    // Persist immediately when the shape changed on load (migration/repair), so
    // the stored copy matches what the app is now using.
    if (recovered || migrated.applied.length || normalized.warnings.length) {
      saveNow();
    }

    notify('initialize');
    return getStatus();
  }

  /** @returns {boolean} whether persistent storage is usable. */
  function isAvailable() {
    return state.available && !state.recoveryBlocked;
  }

  /** Diagnostics snapshot for the UI (storage warnings, recovery notices). */
  function getStatus() {
    let serialized = '';
    try {
      serialized = state.data ? JSON.stringify(state.data) : '';
    } catch (error) {
      state.lastError = error;
    }
    return {
      status: state.status,
      available: isAvailable(),
      dirty: state.dirty,
      schemaVersion: state.data ? state.data.version : null,
      bytes: serialized.length,
      counts: state.data ? schema.countRecords(state.data) : null,
      messages: state.messages.slice(),
      migration: state.migration || null,
      conflict: state.conflict ? Object.assign({}, state.conflict) : null,
      recoveryBlocked: state.recoveryBlocked,
      recoveryKey: state.recoveryKey,
      persistenceFailure: state.persistenceFailure
        ? Object.assign({}, state.persistenceFailure)
        : null,
      lastError: state.lastError ? String(state.lastError.message || state.lastError) : null,
      data: state.data,
    };
  }

  /**
   * Register a change listener. One deliberately tiny hook so future screens can
   * re-render after data changes.
   * @param {Function} listener — (data, reason) => void
   * @returns {Function} unsubscribe
   */
  function subscribe(listener) {
    if (typeof listener !== 'function') return utils.noop;
    state.listeners.push(listener);
    return function unsubscribe() {
      const index = state.listeners.indexOf(listener);
      if (index !== -1) state.listeners.splice(index, 1);
    };
  }

  /* ----------------------------------------------------------------------- */
  /* Read / write                                                            */
  /* ----------------------------------------------------------------------- */

  /** @returns {Object} the live in-memory envelope (initializes on first use). */
  function getData() {
    if (!state.data) initialize();
    return state.data;
  }

  /** Alias of getData() — the envelope is already in memory after initialize(). */
  function load() {
    return getData();
  }

  /** Write now, bypassing the debounce. @returns {{ok:boolean, reason?:string}} */
  function saveNow(options) {
    const opts = options || {};
    if (!state.data) return { ok: false, reason: 'not-initialized' };
    if (state.recoveryBlocked && opts.allowProtectedReset !== true) {
      state.dirty = true;
      return { ok: false, reason: 'recovery-blocked' };
    }
    if (!state.available) {
      state.dirty = true;
      return { ok: false, reason: 'unavailable' };
    }

    let serialized;
    try {
      serialized = JSON.stringify(state.data);
    } catch (error) {
      return recordPersistenceFailure('serialize-failed', error);
    }

    const conflict = checkForConflict(false);
    if (conflict) return conflict;

    if (serialized === state.lastWritten) {
      state.dirty = false;
      clearPersistenceFailure();
      return { ok: true, skipped: true };
    }

    const result = writeRaw(config.storageKey, serialized);
    if (result.ok) {
      state.lastWritten = serialized;
      state.dirty = false;
      clearPersistenceFailure();
      return { ok: true };
    }

    // Keep `dirty` set so a later save can retry; in-memory data is untouched.
    return recordPersistenceFailure(result.reason, result.error);
  }

  /**
   * Persist pending changes.
   * @param {Object} [options]
   * @param {boolean} [options.immediate=false] — skip the debounce
   */
  function save(options) {
    const opts = options || {};
    if (opts.immediate && state.timer) {
      clearTimeout(state.timer);
      state.timer = null;
    }
    return saveNow();
  }

  /** Flush any pending debounced write (e.g. before export). */
  function flush() {
    const editors = flushEditors();
    if (!editors.ok) return editors;
    return save({ immediate: true });
  }

  /**
   * Mutate the envelope through a callback, then mark it changed. The single
   * write path for anything that is not a plain record CRUD call.
   *
   * @param {Function} mutator — receives the live envelope
   * @returns {Object} the envelope
   */
  function update(mutator) {
    assertFreshForMutation();
    const data = getData();
    if (typeof mutator === 'function') mutator(data);
    markChanged('update');
    return data;
  }

  /**
   * Discard everything and start over from a fresh workspace. Destructive — the
   * caller is responsible for confirming first (PRD FR-41).
   * @param {Object} [options]
   *   { seed:'demo'|'empty', allowProtectedOverwrite:boolean,
   *     studioProfile?:Object, settings?:Object }
   */
  function reset(options) {
    const opts = options || {};
    const protectedReset = state.recoveryBlocked && opts.allowProtectedOverwrite === true;
    if (state.recoveryBlocked && !protectedReset) {
      return { ok: false, reason: 'recovery-blocked', data: state.data };
    }

    const conflict = checkForConflict(false);
    if (conflict) return { ok: false, reason: conflict.reason, data: state.data };

    const previous = {
      data: state.data,
      messages: state.messages,
      migration: state.migration,
      status: state.status,
      dirty: state.dirty,
      recoveryBlocked: state.recoveryBlocked,
      recoveryKey: state.recoveryKey,
    };

    state.data = buildSeed(opts.seed || 'demo');
    if (opts.studioProfile) {
      state.data.studioProfile = Object.assign({}, state.data.studioProfile, opts.studioProfile);
    }
    if (opts.settings) {
      state.data.settings = Object.assign({}, state.data.settings, opts.settings);
    }
    state.messages = [];
    state.migration = null;
    state.status = 'created';
    state.dirty = true;
    const result = saveNow({ allowProtectedReset: protectedReset });

    if (!result.ok) {
      state.data = previous.data;
      state.messages = previous.messages;
      state.migration = previous.migration;
      state.status = previous.status;
      state.dirty = previous.dirty;
      state.recoveryBlocked = previous.recoveryBlocked;
      state.recoveryKey = previous.recoveryKey;

      return {
        ok: false,
        reason:
          protectedReset && result.reason !== 'conflict'
            ? 'recovery-blocked'
            : result.reason,
        data: state.data,
      };
    }

    if (protectedReset) {
      state.recoveryBlocked = false;
      state.recoveryKey = null;
      notify('recovery-reset');
    } else {
      notify('reset');
    }
    return { ok: true, data: state.data };
  }

  /* ----------------------------------------------------------------------- */
  /* Record API (generic CRUD for every collection)                          */
  /* ----------------------------------------------------------------------- */

  function idFieldFor(collection) {
    const field = RECORD_COLLECTIONS[collection];
    if (!field) {
      throw new Error(
        `Unknown collection "${collection}". Expected one of: ` +
          `${Object.keys(RECORD_COLLECTIONS).join(', ')}.`
      );
    }
    return field;
  }

  /** @returns {Array} the records in a collection (live array reference). */
  function list(collection) {
    idFieldFor(collection);
    return getData()[collection];
  }

  /** @returns {Object|null} one record by id (or stage key). */
  function get(collection, id) {
    const field = idFieldFor(collection);
    const found = list(collection).filter((record) => record[field] === id);
    return found.length ? found[0] : null;
  }

  /**
   * Insert or update a record (upsert). Stamps `updatedAt` on record
   * collections; new records are appended.
   * @returns {Object} the stored record
   */
  function put(collection, record) {
    assertFreshForMutation();
    const field = idFieldFor(collection);
    if (!utils.isPlainObject(record)) {
      throw new Error(`put("${collection}") expects an object record.`);
    }
    const records = list(collection);
    const id = record[field];
    const existing = id ? get(collection, id) : null;

    if (collection !== 'stages') record.updatedAt = nowIso();

    if (existing) {
      records[records.indexOf(existing)] = record;
    } else {
      records.push(record);
    }
    markChanged(`put:${collection}`);
    return record;
  }

  /** Delete a record. @returns {boolean} whether something was removed. */
  function remove(collection, id) {
    assertFreshForMutation();
    const field = idFieldFor(collection);
    const records = list(collection);
    const index = records.map((r) => r[field]).indexOf(id);
    if (index === -1) return false;
    records.splice(index, 1);
    markChanged(`remove:${collection}`);
    return true;
  }

  /* ----------------------------------------------------------------------- */
  /* Named convenience accessors (thin wrappers — no extra logic)             */
  /* ----------------------------------------------------------------------- */

  function setCollection(collection, records) {
    assertFreshForMutation();
    idFieldFor(collection);
    if (!Array.isArray(records)) {
      throw new Error(`set for "${collection}" expects an array.`);
    }
    getData()[collection] = records;
    markChanged(`set:${collection}`);
    return records;
  }

  const getProjects = () => list('projects');
  const setProjects = (records) => setCollection('projects', records);
  const getPrompts = () => list('prompts');
  const setPrompts = (records) => setCollection('prompts', records);
  const getResources = () => list('resources');
  const setResources = (records) => setCollection('resources', records);
  const getStages = () => list('stages');
  const setStages = (records) => setCollection('stages', records);

  const getSettings = () => getData().settings;
  const getStudioProfile = () => getData().studioProfile;

  /** Shallow-merge partial settings. */
  function updateSettings(partial) {
    const data = getData();
    data.settings = Object.assign({}, data.settings, partial || {});
    // Preserve the attempted value in memory/export even if a newer tab is
    // detected. The freshness guard still blocks the durable stale write.
    assertFreshForMutation();
    markChanged('settings');
    return data.settings;
  }

  /** Shallow-merge partial studio profile. */
  function updateStudioProfile(partial) {
    const data = getData();
    data.studioProfile = Object.assign({}, data.studioProfile, partial || {});
    assertFreshForMutation();
    markChanged('studioProfile');
    return data.studioProfile;
  }

  /* ----------------------------------------------------------------------- */
  /* Export / import                                                         */
  /* ----------------------------------------------------------------------- */

  /**
   * Build a backup of the current workspace.
   * @param {Object} [options]
   * @param {boolean} [options.download=false] — also trigger a file download
   * @returns {{ ok:boolean, json:string, filename:string, payload:Object, downloaded:boolean }}
   */
  function exportBackup(options) {
    const opts = options || {};
    const flushed = flush();
    const result = backup.serialize(getData());

    let downloaded = false;
    if (opts.download) {
      downloaded = backup.triggerDownload(result.filename, result.json);
    }
    // Record the export so backup nudges can reference it (UX-Spec §7.4).
    if (flushed.ok) {
      try {
        updateSettings({ lastExportAt: nowIso() });
      } catch (error) {
        // The backup itself is already complete. A failed metadata write must
        // not trap the customer's export or turn a real download into failure.
        if (!isConflictError(error) && !isPersistenceError(error)) throw error;
      }
    }

    return {
      ok: true,
      json: result.json,
      filename: result.filename,
      payload: result.payload,
      downloaded,
    };
  }

  /**
   * Import a backup file's text.
   *
   * Nothing is written unless the file passes validation and migration, so a bad
   * file always leaves the current workspace untouched (PRD AC-16).
   *
   * @param {string} text — the raw file contents
   * @param {Object} [options]
   * @param {'replace'|'merge'} [options.mode='replace']
   * @param {boolean} [options.dryRun=false] — validate/report without applying
   * @returns {{ ok:boolean, errors:string[], warnings:string[],
   *             conflicts:Array, stats?:Object, counts?:Object,
   *             migration?:Object, applied:boolean }}
   */
  function importBackup(text, options) {
    const opts = options || {};
    const mode = opts.mode === 'merge' ? 'merge' : 'replace';

    const inspected = backup.inspect(text);
    if (!inspected.ok) {
      return {
        ok: false,
        errors: inspected.errors,
        warnings: inspected.warnings,
        conflicts: [],
        applied: false,
      };
    }

    const current = getData();
    const conflicts = backup.detectConflicts(current, inspected.data);

    if (opts.dryRun) {
      return {
        ok: true,
        errors: [],
        warnings: inspected.warnings,
        conflicts,
        counts: schema.countRecords(inspected.data),
        migration: inspected.migration,
        applied: false,
      };
    }

    const conflict = checkForConflict(false);
    if (conflict) {
      return {
        ok: false,
        errors: ['Newer StudioOS data exists in another tab. Reload before importing.'],
        warnings: inspected.warnings,
        conflicts,
        applied: false,
      };
    }

    let next;
    let stats;
    if (mode === 'merge') {
      const merged = backup.merge(current, inspected.data);
      next = merged.data;
      stats = merged.stats;
    } else {
      next = inspected.data;
      stats = { added: 0, updated: 0, kept: 0, replaced: true };
    }

    // Preserve the workspace's original creation date across a restore.
    next.meta = Object.assign({}, next.meta, {
      createdAt: (current.meta && current.meta.createdAt) || nowIso(),
      updatedAt: nowIso(),
    });
    next.version = schema.CURRENT_VERSION;
    next.exportedAt = null;

    // Merge combines retained and incoming records, so validate that complete
    // result—not only the uploaded file—before it can become live or durable.
    const completeValidation = schema.validateEnvelope(next);
    if (!completeValidation.valid) {
      return {
        ok: false,
        errors: completeValidation.errors,
        warnings: inspected.warnings.concat(completeValidation.warnings),
        conflicts,
        applied: false,
        saved: false,
      };
    }

    const previousDirty = state.dirty;
    state.data = next;
    state.dirty = true;
    const saved = saveNow();
    if (!saved.ok) {
      state.data = current;
      state.dirty = previousDirty;
      return {
        ok: false,
        errors: [
          saved.reason === 'conflict'
            ? 'Newer StudioOS data exists in another tab. Reload before importing.'
            : 'The imported data was not saved. Your previous workspace remains active.',
        ],
        warnings: inspected.warnings,
        conflicts,
        applied: false,
        saved: false,
      };
    }
    notify('import');

    return {
      ok: true,
      errors: saved.ok ? [] : ['Imported, but the data could not be saved to this browser.'],
      warnings: inspected.warnings,
      conflicts,
      stats,
      counts: schema.countRecords(next),
      migration: inspected.migration,
      applied: true,
      saved: saved.ok,
    };
  }

  /* ----------------------------------------------------------------------- */
  /* Public service                                                          */
  /* ----------------------------------------------------------------------- */

  StudioOS.storage = {
    // Lifecycle
    initialize,
    isAvailable,
    getStatus,
    subscribe,
    isConflictError,
    isPersistenceError,
    registerEditorFlush,
    flushEditors,

    // Data
    getData,
    load,
    save,
    flush,
    update,
    reset,

    // Records
    list,
    get,
    put,
    remove,

    // Named accessors
    getProjects,
    setProjects,
    getPrompts,
    setPrompts,
    getResources,
    setResources,
    getStages,
    setStages,
    getSettings,
    updateSettings,
    getStudioProfile,
    updateStudioProfile,

    // Portability
    export: exportBackup,
    import: importBackup,
  };

  // Best-effort flush if the page is closed while a debounced write is pending.
  window.addEventListener('beforeunload', flush);

  // Other documents receive this after a successful localStorage change. The
  // compare-before-write guard above remains the fallback for delayed/missing
  // delivery, including browser-specific file:// behaviour.
  window.addEventListener('storage', (event) => {
    if (!state.data || !state.available) return;
    if (event.key !== config.storageKey && event.key !== null) return;
    if (event.newValue === state.lastWritten) return;
    markConflict(event.newValue, state.dirty);
  });

  // Keep the domain vocabulary reachable from the service for convenience.
  StudioOS.storage.constants = constants;
})((window.StudioOS = window.StudioOS || {}));
