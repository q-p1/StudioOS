/**
 * StudioOS — Backup Engine (export / import)
 * ============================================================================
 * Serializes the App Data envelope to a portable JSON file and reads one back
 * in, with validation, migration and conflict detection. This is the ENGINE
 * only — it builds no UI. The storage service exposes it as
 * `StudioOS.storage.export()` / `.import()`; a later phase wires the Settings
 * screen to those.
 *
 * Export/import is the supported portability mechanism because browser storage
 * is path-scoped: copying the app folder elsewhere does not carry the data with
 * it (PRD Risk R2). Everything here is local — no network, no APIs.
 *
 * BACKUP FILE FORMAT (pretty-printed, 2-space indent, versioned)
 * --------------------------------------------------------------
 *   {
 *     "kind": "studioos.backup",
 *     "version": 1,                       // SCHEMA version → drives migration
 *     "exportedAt": "2026-07-25T09:00:00.000Z",
 *     "meta": {
 *       "appName": "StudioOS", "appVersion": "0.1.0",
 *       "createdAt": "…", "updatedAt": "…",
 *       "counts": { "projects": 6, "prompts": 18, "resources": 8, "tasks": 142 }
 *     },
 *     "studioProfile": { … }, "settings": { … },
 *     "stages": [ … ], "projects": [ … ], "prompts": [ … ], "resources": [ … ]
 *   }
 *
 * Public API (exports): StudioOS.backup
 *   - FILE_EXTENSION, MIME_TYPE
 *   - buildFilename(date?)               → "studioos-backup-YYYY-MM-DD.json"
 *   - serialize(envelope)                → { json, filename, payload }
 *   - parse(text)                        → { ok, data?, error? }
 *   - inspect(text)                      → { ok, data?, version, errors, warnings, migration? }
 *   - detectConflicts(current, incoming) → conflict[]
 *   - merge(current, incoming)           → { data, conflicts, stats }
 *   - readFile(file)                     → Promise<string>            (File API)
 *   - fileFromDataTransfer(dt)           → File|null                  (drag & drop)
 *   - triggerDownload(filename, json)    → boolean                    (Blob + object URL)
 *
 * @see docs/PRD.md §13.2, FR-35/FR-36
 * @see docs/UX-Spec.md §7.4 (Backup strategy), §6.6–6.7 (export/import flows)
 */
(function (StudioOS) {
  'use strict';

  const { config, schema, migrations, utils } = StudioOS;

  const FILE_EXTENSION = '.json';
  const MIME_TYPE = 'application/json';
  /** Collections merged by record id (stages are keyed and replaced wholesale). */
  const MERGE_COLLECTIONS = ['projects', 'prompts', 'resources'];

  /* ----------------------------------------------------------------------- */
  /* Export                                                                  */
  /* ----------------------------------------------------------------------- */

  /** @returns {string} e.g. "studioos-backup-2026-07-25.json" */
  function buildFilename(date) {
    const d = date instanceof Date ? date : new Date();
    const iso = d.toISOString().slice(0, 10); // YYYY-MM-DD
    return `studioos-backup-${iso}${FILE_EXTENSION}`;
  }

  /**
   * Build the export payload and its pretty-printed JSON.
   * @param {Object} envelope — the current in-memory envelope
   * @returns {{ json:string, filename:string, payload:Object }}
   */
  function serialize(envelope) {
    const exportedAt = new Date();
    const payload = utils.deepClone(envelope);

    payload.kind = 'studioos.backup';
    payload.version = schema.CURRENT_VERSION;
    payload.exportedAt = exportedAt.toISOString();
    payload.meta = Object.assign({}, payload.meta, {
      appName: config.appName,
      appVersion: config.version,
      counts: schema.countRecords(payload),
    });

    // Stable key order keeps diffs readable for anyone inspecting a backup.
    const ordered = {
      kind: payload.kind,
      version: payload.version,
      exportedAt: payload.exportedAt,
      meta: payload.meta,
      studioProfile: payload.studioProfile,
      settings: payload.settings,
      stages: payload.stages,
      projects: payload.projects,
      prompts: payload.prompts,
      resources: payload.resources,
    };

    return {
      json: JSON.stringify(ordered, null, 2),
      filename: buildFilename(exportedAt),
      payload: ordered,
    };
  }

  /**
   * Programmatically download a JSON string as a file (Blob + object URL).
   * Permitted under file:// — no network involved. Not UI: no markup is added
   * beyond a transient, immediately-revoked anchor.
   * @returns {boolean} false when the browser blocks the download
   */
  function triggerDownload(filename, json) {
    try {
      const blob = new Blob([json], { type: MIME_TYPE });
      const url = URL.createObjectURL(blob);
      const anchor = document.createElement('a');
      anchor.href = url;
      anchor.download = filename;
      anchor.rel = 'noopener';
      document.body.appendChild(anchor);
      anchor.click();
      document.body.removeChild(anchor);
      // Revoke on the next tick so the download has a chance to start.
      setTimeout(() => URL.revokeObjectURL(url), 0);
      return true;
    } catch (err) {
      if (config.debug) {
        // eslint-disable-next-line no-console
        console.error('[StudioOS] Download failed:', err);
      }
      return false;
    }
  }

  /* ----------------------------------------------------------------------- */
  /* Import — parse → validate → migrate                                     */
  /* ----------------------------------------------------------------------- */

  /**
   * Parse JSON text with a friendly error instead of a raw SyntaxError.
   * @returns {{ ok:boolean, data?:*, error?:string }}
   */
  function parse(text) {
    if (typeof text !== 'string' || text.trim() === '') {
      return { ok: false, error: 'The file is empty.' };
    }
    try {
      return { ok: true, data: JSON.parse(text) };
    } catch (err) {
      return {
        ok: false,
        error:
          "The file isn't valid JSON, so it may be corrupted or incomplete. " +
          `(${err && err.message ? err.message : 'parse error'})`,
      };
    }
  }

  /**
   * Full read-only pipeline for candidate backup text: parse → validate →
   * migrate → normalize. Makes no changes to stored data.
   *
   * @param {string} text
   * @returns {{ ok:boolean, data?:Object, version:number|null,
   *             errors:string[], warnings:string[], migration?:Object }}
   */
  function inspect(text) {
    const parsed = parse(text);
    if (!parsed.ok) {
      return { ok: false, version: null, errors: [parsed.error], warnings: [] };
    }

    const validation = schema.validateEnvelope(parsed.data);
    if (!validation.valid) {
      return {
        ok: false,
        version: validation.version,
        errors: validation.errors,
        warnings: validation.warnings,
      };
    }

    const migrated = migrations.run(parsed.data);
    if (!migrated.ok) {
      return {
        ok: false,
        version: validation.version,
        errors: [migrated.error],
        warnings: validation.warnings,
      };
    }

    const normalized = schema.normalizeEnvelope(migrated.data);
    return {
      ok: true,
      data: normalized.data,
      version: validation.version,
      errors: [],
      warnings: validation.warnings.concat(normalized.warnings),
      migration: {
        applied: migrated.applied,
        fromVersion: migrated.fromVersion,
        toVersion: migrated.toVersion,
      },
    };
  }

  /* ----------------------------------------------------------------------- */
  /* Conflict detection & merge                                              */
  /* ----------------------------------------------------------------------- */

  function indexById(records) {
    const map = Object.create(null);
    (records || []).forEach((r) => {
      if (r && r.id) map[r.id] = r;
    });
    return map;
  }

  /**
   * Report records that exist in BOTH workspaces with differing content. Used to
   * tell the user what a merge would touch (and which side is newer).
   *
   * @returns {Array<{collection:string,id:string,title:string,
   *                  existingUpdatedAt:string,incomingUpdatedAt:string,
   *                  resolution:'incoming-newer'|'existing-newer'|'identical'}>}
   */
  function detectConflicts(current, incoming) {
    const conflicts = [];
    MERGE_COLLECTIONS.forEach((collection) => {
      const mine = indexById(current && current[collection]);
      (incoming && incoming[collection] ? incoming[collection] : []).forEach((theirs) => {
        const existing = mine[theirs.id];
        if (!existing) return;
        const same = JSON.stringify(existing) === JSON.stringify(theirs);
        const a = Date.parse(existing.updatedAt || '') || 0;
        const b = Date.parse(theirs.updatedAt || '') || 0;
        conflicts.push({
          collection,
          id: theirs.id,
          title: theirs.title || existing.title || theirs.id,
          existingUpdatedAt: existing.updatedAt || null,
          incomingUpdatedAt: theirs.updatedAt || null,
          resolution: same ? 'identical' : b >= a ? 'incoming-newer' : 'existing-newer',
        });
      });
    });
    return conflicts;
  }

  /**
   * Merge an incoming workspace into the current one.
   *
   * Policy (deliberately simple and predictable):
   *   - Records only in one side are kept.
   *   - Records in both are resolved by `updatedAt` — newest wins.
   *   - Singletons (studioProfile, settings) and `stages` come from the
   *     incoming file, since they describe one workspace rather than a set of
   *     records. `settings.preferences` is shallow-merged so unknown future
   *     preferences survive.
   *
   * @returns {{ data:Object, conflicts:Array, stats:{added:number,updated:number,kept:number} }}
   */
  function merge(current, incoming) {
    const conflicts = detectConflicts(current, incoming);
    const result = utils.deepClone(current);
    const stats = { added: 0, updated: 0, kept: 0 };

    MERGE_COLLECTIONS.forEach((collection) => {
      const mine = indexById(result[collection]);
      (incoming[collection] || []).forEach((theirs) => {
        const existing = mine[theirs.id];
        if (!existing) {
          result[collection].push(utils.deepClone(theirs));
          stats.added += 1;
          return;
        }
        const a = Date.parse(existing.updatedAt || '') || 0;
        const b = Date.parse(theirs.updatedAt || '') || 0;
        if (b >= a) {
          const index = result[collection].indexOf(existing);
          result[collection][index] = utils.deepClone(theirs);
          stats.updated += 1;
        } else {
          stats.kept += 1;
        }
      });
    });

    result.stages = utils.deepClone(incoming.stages);
    result.studioProfile = utils.deepClone(incoming.studioProfile);
    result.settings = Object.assign({}, incoming.settings, {
      preferences: Object.assign(
        {},
        (result.settings && result.settings.preferences) || {},
        (incoming.settings && incoming.settings.preferences) || {}
      ),
    });

    return { data: result, conflicts, stats };
  }

  /* ----------------------------------------------------------------------- */
  /* Input plumbing (architecture for a later UI phase)                      */
  /* ----------------------------------------------------------------------- */

  /**
   * Read a user-selected File as text via the File API. Works under file://
   * (unlike fetch of a local path).
   * @param {File} file
   * @returns {Promise<string>}
   */
  function readFile(file) {
    return new Promise((resolve, reject) => {
      if (!file) {
        reject(new Error('No file was provided.'));
        return;
      }
      const reader = new FileReader();
      reader.onload = () => resolve(String(reader.result));
      reader.onerror = () =>
        reject(new Error('The file could not be read. It may be unreadable or in use.'));
      reader.onabort = () => reject(new Error('Reading the file was cancelled.'));
      try {
        reader.readAsText(file);
      } catch (err) {
        reject(new Error('The file could not be read.'));
      }
    });
  }

  /**
   * Extract the first JSON file from a drag-and-drop DataTransfer. Returns null
   * when the drop contains no usable file, so the caller can show its own
   * message. (Drop-zone markup and styling belong to a later UI phase.)
   * @param {DataTransfer} dataTransfer
   * @returns {File|null}
   */
  function fileFromDataTransfer(dataTransfer) {
    if (!dataTransfer) return null;
    const files = dataTransfer.files ? Array.prototype.slice.call(dataTransfer.files) : [];
    for (let i = 0; i < files.length; i += 1) {
      const file = files[i];
      const name = (file.name || '').toLowerCase();
      if (file.type === MIME_TYPE || name.slice(-FILE_EXTENSION.length) === FILE_EXTENSION) {
        return file;
      }
    }
    return null;
  }

  StudioOS.backup = {
    FILE_EXTENSION,
    MIME_TYPE,
    buildFilename,
    serialize,
    parse,
    inspect,
    detectConflicts,
    merge,
    readFile,
    fileFromDataTransfer,
    triggerDownload,
  };
})((window.StudioOS = window.StudioOS || {}));
