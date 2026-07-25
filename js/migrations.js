/**
 * StudioOS — Schema Migrations
 * ============================================================================
 * Upgrades a stored/imported envelope from an older schema version to the
 * current one, one step at a time (v1 → v2 → v3 → …). This exists from day one
 * so that a future schema change can never break a customer's saved data.
 *
 * Today only v1 exists, so `STEPS` is empty and `run()` is a no-op pass-through.
 * The chain runner, ordering, and error handling are already in place.
 *
 * HOW TO ADD A MIGRATION
 * ----------------------
 * 1. Bump `schemaVersion` in js/config.js (1 → 2).
 * 2. Append a step below. Keep it small, pure, and defensive:
 *
 *      { from: 1, to: 2, description: 'Add Project.tags', migrate(data) {
 *          data.projects.forEach(function (p) {
 *            if (!Array.isArray(p.tags)) p.tags = [];
 *          });
 *          return data;   // always return the migrated object
 *      } }
 *
 * 3. Update the record factories/validation in js/schema.js to match.
 * 4. Never edit an existing step after release — customers have already run it.
 *
 * Rules for a step:
 *   - Operate on a deep copy (the runner clones before calling you).
 *   - Never throw for missing data; repair it. A thrown error aborts the
 *     migration and the caller keeps the untouched original.
 *   - Additive changes are strongly preferred over destructive ones.
 *
 * Public API (exports): StudioOS.migrations
 *   - CURRENT_VERSION
 *   - STEPS
 *   - needsMigration(version) → boolean
 *   - run(data)               → { ok, data, applied, fromVersion, toVersion, error? }
 *
 * @see docs/UX-Spec.md §7.3 (Data lifecycle)
 */
(function (StudioOS) {
  'use strict';

  const { utils, schema } = StudioOS;
  const CURRENT_VERSION = schema.CURRENT_VERSION;

  /**
   * Ordered migration steps. Each step upgrades exactly one version.
   * @type {Array<{from:number,to:number,description:string,migrate:Function}>}
   */
  const STEPS = [
    // v1 is the initial schema — there is nothing to migrate from yet.
    // Future steps go here, in ascending order.
  ];

  /** @returns {boolean} whether a stored version is older than the current one. */
  function needsMigration(version) {
    return Number.isInteger(version) && version < CURRENT_VERSION;
  }

  /** Find the step that upgrades `from` to the next version, if any. */
  function stepFrom(from) {
    for (let i = 0; i < STEPS.length; i += 1) {
      if (STEPS[i].from === from) return STEPS[i];
    }
    return null;
  }

  /**
   * Migrate an envelope to the current schema version.
   *
   * Failure modes (all non-destructive — the input is never mutated):
   *   - version newer than this build  → ok:false, error explains to update
   *   - a gap in the migration chain   → ok:false, error names the missing step
   *   - a step throws                  → ok:false, error includes the step
   *
   * @param {Object} envelope — a parsed envelope (already structurally valid)
   * @returns {{ ok:boolean, data:Object, applied:string[],
   *             fromVersion:number, toVersion:number, error?:string }}
   */
  function run(envelope) {
    const fromVersion = Number.isInteger(envelope && envelope.version)
      ? envelope.version
      : CURRENT_VERSION;
    const applied = [];

    if (fromVersion > CURRENT_VERSION) {
      return {
        ok: false,
        data: envelope,
        applied,
        fromVersion,
        toVersion: fromVersion,
        error:
          `Data uses schema v${fromVersion} but this build of StudioOS supports ` +
          `up to v${CURRENT_VERSION}. Please update StudioOS.`,
      };
    }

    if (fromVersion === CURRENT_VERSION) {
      return { ok: true, data: envelope, applied, fromVersion, toVersion: fromVersion };
    }

    // Work on a copy so a failed migration leaves the original untouched.
    let data = utils.deepClone(envelope);
    let version = fromVersion;

    while (version < CURRENT_VERSION) {
      const step = stepFrom(version);
      if (!step) {
        return {
          ok: false,
          data: envelope,
          applied,
          fromVersion,
          toVersion: version,
          error:
            `No migration available from schema v${version} to v${version + 1}. ` +
            'This backup cannot be upgraded automatically.',
        };
      }
      try {
        data = step.migrate(data) || data;
      } catch (err) {
        return {
          ok: false,
          data: envelope,
          applied,
          fromVersion,
          toVersion: version,
          error:
            `Migration v${step.from} → v${step.to} failed: ` +
            `${err && err.message ? err.message : String(err)}`,
        };
      }
      version = step.to;
      data.version = version;
      applied.push(`v${step.from}→v${step.to}${step.description ? ` (${step.description})` : ''}`);
    }

    return { ok: true, data, applied, fromVersion, toVersion: version };
  }

  StudioOS.migrations = { CURRENT_VERSION, STEPS, needsMigration, run };
})((window.StudioOS = window.StudioOS || {}));
