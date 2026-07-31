/**
 * StudioOS — Data Schema
 * ============================================================================
 * The single definition of StudioOS's data model: record shapes, factories,
 * normalization, validation, and derived reads (progress).
 *
 * This module is PURE DATA LOGIC. It never touches localStorage, the DOM, or
 * the network. The storage service (js/storage.js) is the only consumer that
 * persists what this module describes.
 *
 * THE ENVELOPE
 * ------------
 * All application data lives in one "App Data envelope" — the unit that is
 * persisted, exported, and imported (PRD Appendix A):
 *
 *   {
 *     kind:          "studioos.backup"   // marker (present in exports)
 *     version:       1                   // SCHEMA version, drives migration
 *     exportedAt:    ISO | null          // set at export time only
 *     meta:          { appName, appVersion, createdAt, updatedAt, counts? }
 *     studioProfile: { … }               // single record
 *     settings:      { … }               // single record
 *     stages:        [ Stage ]           // the workflow definition
 *     projects:      [ Project ]         // each owns its Tasks + Notes
 *     prompts:       [ Prompt ]          // the reusable TEMPLATE library
 *     resources:     [ Resource ]
 *   }
 *
 * Terminology: the PRD/UX spec call the reusable written templates "prompts"
 * (the Prompt Library). The `prompts` collection IS the template library; the
 * frozen PRD key name is kept to avoid a docs/schema mismatch.
 *
 * Notes: a project's free-form notes are the `notes` string field on Project
 * (the Notes tab edits exactly this field, per UX-Spec §5.7). There is no
 * separate global notes collection.
 *
 * Public API (exports): StudioOS.schema
 *   Constants:  CURRENT_VERSION, COLLECTIONS, REQUIRED_FIELDS
 *   Factories:  createEnvelope, createProject, createTask, createPrompt,
 *               createResource, createStage, createStudioProfile, createSettings
 *   Integrity:  normalizeEnvelope(raw, opts) → { data, warnings }
 *               validateEnvelope(raw)        → { valid, errors, warnings }
 *   Derived:    computeProgress(project, stages?), countRecords(data)
 *
 * @see docs/PRD.md — Appendix A (Data Model)
 * @see docs/UX-Spec.md §7 (Local Storage Architecture)
 */
(function (StudioOS) {
  'use strict';

  const { config, constants, utils } = StudioOS;
  const { PROJECT_STATUS, CONTENT_SOURCE, THEME } = constants;

  /** Current schema version. Bump ONLY with a matching migration step. */
  const CURRENT_VERSION = config.schemaVersion;

  /** Collection keys in the envelope (arrays of records with ids). */
  const COLLECTIONS = ['stages', 'projects', 'prompts', 'resources'];

  /** Minimum fields a record must have to be considered valid on import. */
  const REQUIRED_FIELDS = {
    stages: ['key', 'name'],
    projects: ['id', 'title'],
    prompts: ['id', 'title', 'body'],
    resources: ['id', 'title'],
  };

  /* Valid enum value sets, derived from constants (single source of truth). */
  const STAGE_KEYS = constants.WORKFLOW_STAGES.map((s) => s.key);
  const PROJECT_TYPE_KEYS = constants.PROJECT_TYPES.map((t) => t.key);
  const PROJECT_STATUS_VALUES = Object.keys(PROJECT_STATUS).map((k) => PROJECT_STATUS[k]);
  const PROMPT_CATEGORY_KEYS = constants.PROMPT_CATEGORIES.map((c) => c.key);
  const RESOURCE_CATEGORY_KEYS = constants.RESOURCE_CATEGORIES.map((c) => c.key);
  const RESOURCE_KIND_KEYS = constants.RESOURCE_KINDS.map((k) => k.key);
  const SOURCE_VALUES = [CONTENT_SOURCE.BUNDLED, CONTENT_SOURCE.USER];
  const THEME_VALUES = [THEME.SYSTEM, THEME.LIGHT, THEME.DARK];

  /* ----------------------------------------------------------------------- */
  /* Small internal coercion helpers                                         */
  /* ----------------------------------------------------------------------- */

  function nowIso() {
    return new Date().toISOString();
  }

  function str(value, fallback) {
    if (value == null) return fallback != null ? fallback : '';
    return typeof value === 'string' ? value : String(value);
  }

  function bool(value, fallback) {
    if (typeof value === 'boolean') return value;
    if (value == null) return !!fallback;
    return !!value;
  }

  function int(value, fallback) {
    const n = parseInt(value, 10);
    return Number.isFinite(n) ? n : fallback;
  }

  /** Keep a finite numeric value, or null for empty/malformed input. */
  function numberOrNull(value) {
    if (value == null || value === '') return null;
    const n = Number(value);
    return Number.isFinite(n) ? n : null;
  }

  /** Keep an ISO/date-like string, or null. Never throws on junk. */
  function dateOrNull(value) {
    if (value == null || value === '') return null;
    const s = typeof value === 'string' ? value : String(value);
    const d = new Date(s);
    return Number.isNaN(d.getTime()) ? null : s;
  }

  /** Return value if it is in `allowed`, otherwise `fallback`. */
  function oneOf(value, allowed, fallback) {
    return allowed.indexOf(value) !== -1 ? value : fallback;
  }

  /* ----------------------------------------------------------------------- */
  /* Factories — every record gets an id and timestamps                      */
  /* ----------------------------------------------------------------------- */

  /** @returns {Object} a Task belonging to a project's stage. */
  function createTask(input) {
    const i = input || {};
    return {
      id: str(i.id) || utils.generateId('task'),
      stage: oneOf(i.stage, STAGE_KEYS, STAGE_KEYS[0]),
      label: str(i.label),
      done: bool(i.done, false),
      doneAt: dateOrNull(i.doneAt),
      /**
       * Optional per-task due date, so the Dashboard can surface overdue work
       * (PRD FR-7). It belongs to THIS project's task only — stage task
       * templates carry no dates, so setting one never touches the workflow
       * definition or any other project.
       *
       * Additive and defaulted: `dateOrNull` turns a missing field into null and
       * discards an unparseable value, so tasks written before this field existed
       * stay valid and a damaged date can never poison a date calculation. No
       * migration and no schema version bump are needed.
       */
      dueDate: dateOrNull(i.dueDate),
      /** true when added ad-hoc to one project (not from the stage template). */
      custom: bool(i.custom, false),
      order: int(i.order, 0),
    };
  }

  /** @returns {Object} a Project — the primary entity. */
  function createProject(input) {
    const i = input || {};
    const created = dateOrNull(i.createdAt) || nowIso();
    return {
      id: str(i.id) || utils.generateId('project'),
      title: str(i.title),

      // Client
      clientName: str(i.clientName),
      clientEmail: str(i.clientEmail),
      clientPhone: str(i.clientPhone),

      // Classification
      type: oneOf(i.type, PROJECT_TYPE_KEYS, 'other'),
      /** free-text label used when type === 'other' (PRD OQ-5 escape hatch). */
      typeLabel: str(i.typeLabel),

      // Key dates (ISO date strings) — feed the Dashboard attention area.
      sessionDate: dateOrNull(i.sessionDate),
      deliveryDeadline: dateOrNull(i.deliveryDeadline),

      // Commercials & logistics (tracking only — no invoicing, PRD NG8)
      location: str(i.location),
      amount: numberOrNull(i.amount),
      currency: str(i.currency, 'USD'),
      deliverables: str(i.deliverables),

      // Workflow position + lifecycle
      currentStage: oneOf(i.currentStage, STAGE_KEYS, STAGE_KEYS[0]),
      status: oneOf(i.status, PROJECT_STATUS_VALUES, PROJECT_STATUS.ACTIVE),

      // Owned records
      tasks: Array.isArray(i.tasks) ? i.tasks.map(createTask) : [],
      notes: str(i.notes),

      /**
       * Per-stage working notes, keyed by stage key ({ planning: "…" }). Separate
       * from `notes`, which is the project-wide note. Additive and defaulted, so
       * data written before this field existed needs no migration.
       */
      stageNotes: utils.isPlainObject(i.stageNotes) ? i.stageNotes : {},

      /**
       * Ids of resources linked to this project. Resources themselves live in the
       * shared `resources` collection — this is a reference list, so unlinking a
       * resource here never deletes it, and editing the resource updates every
       * project that links to it. Additive and defaulted: no migration needed.
       */
      resourceIds: (Array.isArray(i.resourceIds) ? i.resourceIds : []).map(str).filter(Boolean),

      /**
       * Soft delete. Deleting a project stamps this timestamp instead of
       * removing the record, so nothing is ever destroyed by a stray click; the
       * record stays in storage (and in backups) and is simply hidden from every
       * view. Additive and defaulted, so no migration is needed for data written
       * before this field existed.
       */
      deletedAt: dateOrNull(i.deletedAt),

      /** demo/sample content flag so onboarding can label or clear it. */
      isSample: bool(i.isSample, false),

      createdAt: created,
      updatedAt: dateOrNull(i.updatedAt) || created,
    };
  }

  /** @returns {Object} a Prompt (reusable written template). */
  function createPrompt(input) {
    const i = input || {};
    const created = dateOrNull(i.createdAt) || nowIso();
    return {
      id: str(i.id) || utils.generateId('prompt'),
      title: str(i.title),
      category: oneOf(i.category, PROMPT_CATEGORY_KEYS, PROMPT_CATEGORY_KEYS[0]),
      body: str(i.body),
      /** optional relevance to a workflow stage (drives contextual surfacing). */
      stageKey: i.stageKey == null || i.stageKey === '' ? null : oneOf(i.stageKey, STAGE_KEYS, null),
      favorite: bool(i.favorite, false),
      source: oneOf(i.source, SOURCE_VALUES, CONTENT_SOURCE.USER),
      createdAt: created,
      updatedAt: dateOrNull(i.updatedAt) || created,
    };
  }

  /**
   * @returns {Object} a Resource (reference entry).
   *
   * Resources are SHARED: a project links to one by id, so editing the resource
   * updates it everywhere and unlinking it from a project never deletes it.
   *
   * `kind`, `items`, `favorite` and `archived` are additive with defaults, so
   * resources written before they existed need no migration.
   */
  function createResource(input) {
    const i = input || {};
    const created = dateOrNull(i.createdAt) || nowIso();
    return {
      id: str(i.id) || utils.generateId('resource'),
      title: str(i.title),
      description: str(i.description),
      category: oneOf(i.category, RESOURCE_CATEGORY_KEYS, RESOURCE_CATEGORY_KEYS[0]),
      /** What this resource holds: text | checklist | link | file | note. */
      kind: oneOf(i.kind, RESOURCE_KIND_KEYS, i.link ? 'link' : 'text'),
      link: i.link == null || i.link === '' ? null : str(i.link),
      note: i.note == null || i.note === '' ? null : str(i.note),
      /** Ordered lines, used by `checklist` resources. Reference only — no state. */
      items: (Array.isArray(i.items) ? i.items : []).map((item, index) => ({
        id: str(item && item.id) || utils.generateId('item'),
        label: str(item && item.label != null ? item.label : item),
        order: int(item && item.order, index),
      })),
      favorite: bool(i.favorite, false),
      /** Archived resources stay in storage but leave the default library view. */
      archived: bool(i.archived, false),
      source: oneOf(i.source, SOURCE_VALUES, CONTENT_SOURCE.USER),
      createdAt: created,
      updatedAt: dateOrNull(i.updatedAt) || created,
    };
  }

  /** @returns {Object} a Stage definition + its default task template. */
  function createStage(input) {
    const i = input || {};
    const canonical = constants.WORKFLOW_STAGES.filter((s) => s.key === i.key)[0];
    return {
      key: str(i.key),
      name: str(i.name) || (canonical ? canonical.name : str(i.key)),
      order: int(i.order, canonical ? canonical.order : 0),
      description: str(i.description),
      /**
       * Template tasks that NEW projects inherit (PRD FR-19/FR-23). Editing these
       * never touches projects that already exist.
       *
       * `enabled` lets a template be kept but skipped when creating a project.
       * It is additive and defaults to true, so templates written before the flag
       * existed need no migration.
       */
      defaultTasks: (Array.isArray(i.defaultTasks) ? i.defaultTasks : []).map((t, index) => ({
        id: str(t && t.id) || utils.generateId('tpl'),
        label: str(t && t.label != null ? t.label : t),
        order: int(t && t.order, index),
        enabled: !(t && t.enabled === false),
      })),
    };
  }

  function createStudioProfile(input) {
    const i = input || {};
    return {
      studioName: str(i.studioName),
      ownerName: str(i.ownerName),
      contactEmail: str(i.contactEmail),
      contactPhone: str(i.contactPhone),
      website: str(i.website),
      location: str(i.location),
      logoOrInitials: str(i.logoOrInitials),
    };
  }

  function createSettings(input) {
    const i = input || {};
    return {
      theme: oneOf(i.theme, THEME_VALUES, config.defaultTheme),
      onboardingDismissed: bool(i.onboardingDismissed, false),
      defaultProjectType: oneOf(i.defaultProjectType, PROJECT_TYPE_KEYS, 'portrait'),
      currency: str(i.currency, 'USD'),
      /** ISO timestamp of the last successful export (backup nudges use this). */
      lastExportAt: dateOrNull(i.lastExportAt),
      /** reserved for future preferences; preserved verbatim across migrations. */
      preferences: utils.isPlainObject(i.preferences) ? i.preferences : {},
    };
  }

  /** @returns {Object} an empty, valid envelope at the current schema version. */
  function createEnvelope(input) {
    const i = input || {};
    const created = (i.meta && dateOrNull(i.meta.createdAt)) || nowIso();
    return {
      kind: 'studioos.backup',
      version: CURRENT_VERSION,
      exportedAt: null,
      meta: {
        appName: config.appName,
        appVersion: config.version,
        createdAt: created,
        updatedAt: (i.meta && dateOrNull(i.meta.updatedAt)) || created,
      },
      studioProfile: createStudioProfile(i.studioProfile),
      settings: createSettings(i.settings),
      stages: Array.isArray(i.stages) ? i.stages.map(createStage) : [],
      projects: Array.isArray(i.projects) ? i.projects.map(createProject) : [],
      prompts: Array.isArray(i.prompts) ? i.prompts.map(createPrompt) : [],
      resources: Array.isArray(i.resources) ? i.resources.map(createResource) : [],
    };
  }

  /* ----------------------------------------------------------------------- */
  /* Normalization — repair and complete a raw object, never throw           */
  /* ----------------------------------------------------------------------- */

  /**
   * Coerce arbitrary parsed data into a complete, valid envelope. Unknown or
   * malformed values are repaired (with a warning) rather than discarded, so a
   * partially-damaged file still restores as much as possible.
   *
   * @param {*} raw
   * @returns {{ data: Object, warnings: string[] }}
   */
  function normalizeEnvelope(raw) {
    const warnings = [];
    const input = utils.isPlainObject(raw) ? raw : {};

    if (!utils.isPlainObject(raw)) {
      warnings.push('Data was not an object; started from an empty workspace.');
    }

    COLLECTIONS.forEach((key) => {
      if (input[key] != null && !Array.isArray(input[key])) {
        warnings.push(`"${key}" was not a list and has been reset to empty.`);
        input[key] = [];
      }
    });

    const data = createEnvelope(input);

    // Recovered local data is normalized after its exact raw value has been
    // preserved. Restore the fixed workflow shape here so recovery can never
    // persist a missing, duplicate, unknown, or reordered stage set.
    const stagesWereCanonical =
      data.stages.length === STAGE_KEYS.length &&
      data.stages.every(
        (stage, index) =>
          stage.key === STAGE_KEYS[index] &&
          stage.order === constants.WORKFLOW_STAGES[index].order
      );
    if (!stagesWereCanonical) {
      warnings.push(
        `Workflow stages were restored to the fixed order: ${STAGE_KEYS.join(', ')}.`
      );
    }

    const stagesByKey = Object.create(null);
    data.stages.forEach((stage) => {
      if (
        STAGE_KEYS.indexOf(stage.key) !== -1 &&
        !Object.prototype.hasOwnProperty.call(stagesByKey, stage.key)
      ) {
        stagesByKey[stage.key] = stage;
      }
    });
    data.stages = constants.WORKFLOW_STAGES.map((canonical) => {
      const existing = stagesByKey[canonical.key];
      if (existing) {
        existing.order = canonical.order;
        return existing;
      }
      return createStage({
        key: canonical.key,
        name: canonical.name,
        order: canonical.order,
        description: '',
        defaultTasks: [],
      });
    });

    // Referential integrity: a project's stage and its tasks' stages must exist.
    const knownStages = data.stages.map((s) => s.key);
    const firstStage = knownStages[0];

    data.projects.forEach((project) => {
      if (knownStages.indexOf(project.currentStage) === -1) {
        warnings.push(
          `Project "${project.title || project.id}" referenced unknown stage ` +
            `"${project.currentStage}"; moved to "${firstStage}".`
        );
        project.currentStage = firstStage;
      }
      project.tasks.forEach((task) => {
        if (knownStages.indexOf(task.stage) === -1) {
          warnings.push(
            `A task in "${project.title || project.id}" referenced unknown stage ` +
              `"${task.stage}"; moved to "${firstStage}".`
          );
          task.stage = firstStage;
        }
      });
    });

    // De-duplicate ids within each collection (last one wins, earlier renamed).
    COLLECTIONS.forEach((key) => {
      const idField = key === 'stages' ? 'key' : 'id';
      const seen = Object.create(null);
      data[key].forEach((record) => {
        const id = record[idField];
        if (seen[id]) {
          const fresh = utils.generateId(key.slice(0, -1));
          warnings.push(`Duplicate ${key} id "${id}" was renamed to "${fresh}".`);
          record[idField] = fresh;
        }
        seen[record[idField]] = true;
      });
      data[key].sort((a, b) => (a.order || 0) - (b.order || 0));
    });

    return { data, warnings };
  }

  /* ----------------------------------------------------------------------- */
  /* Validation — used for imports; distinguishes fatal vs repairable         */
  /* ----------------------------------------------------------------------- */

  /**
   * Validate a parsed object as a StudioOS envelope.
   *
   * ERRORS are fatal and reject the import: not an object, missing/invalid
   * schema version, a version newer than this build, a collection that is not a
   * list, or a record missing a required field.
   *
   * WARNINGS are recoverable and repaired by `normalizeEnvelope` (unknown enum
   * values, missing optional fields, duplicate ids). Fixed workflow shape and
   * project/task stage references are fatal for imports.
   *
   * @param {*} raw
   * @returns {{ valid: boolean, errors: string[], warnings: string[], version: number|null }}
   */
  function validateEnvelope(raw) {
    const errors = [];
    const warnings = [];

    if (!utils.isPlainObject(raw)) {
      return {
        valid: false,
        errors: ['This file is not a valid StudioOS backup (expected a JSON object).'],
        warnings,
        version: null,
      };
    }

    // --- Version ---------------------------------------------------------
    const version = raw.version;
    if (version == null) {
      errors.push('Missing "version" — this file is not a StudioOS backup.');
    } else if (!Number.isInteger(version) || version < 1) {
      errors.push(`Invalid schema version "${version}" (expected a whole number of 1 or more).`);
    } else if (version > CURRENT_VERSION) {
      errors.push(
        `This backup was created by a newer version of StudioOS ` +
          `(schema v${version}; this build supports up to v${CURRENT_VERSION}). ` +
          'Please update StudioOS and try again.'
      );
    }

    if (raw.kind != null && raw.kind !== 'studioos.backup') {
      warnings.push(`Unexpected file kind "${raw.kind}"; attempting to import anyway.`);
    } else if (raw.kind == null) {
      warnings.push('File is missing the StudioOS backup marker; attempting to import anyway.');
    }

    // --- Structure -------------------------------------------------------
    COLLECTIONS.forEach((key) => {
      if (raw[key] == null) {
        warnings.push(`Missing "${key}"; it will be empty after import.`);
      } else if (!Array.isArray(raw[key])) {
        errors.push(`"${key}" must be a list, but found ${typeof raw[key]}.`);
      }
    });

    ['studioProfile', 'settings'].forEach((key) => {
      if (raw[key] != null && !utils.isPlainObject(raw[key])) {
        errors.push(`"${key}" must be an object, but found ${typeof raw[key]}.`);
      } else if (raw[key] == null) {
        warnings.push(`Missing "${key}"; defaults will be used.`);
      }
    });

    // --- Required record fields -----------------------------------------
    COLLECTIONS.forEach((key) => {
      if (!Array.isArray(raw[key])) return;
      const required = REQUIRED_FIELDS[key] || [];
      raw[key].forEach((record, index) => {
        if (!utils.isPlainObject(record)) {
          errors.push(`${key}[${index}] must be an object, but found ${typeof record}.`);
          return;
        }
        required.forEach((fieldName) => {
          const value = record[fieldName];
          if (value == null || value === '') {
            errors.push(`${key}[${index}] is missing required field "${fieldName}".`);
          }
        });
      });
    });

    // --- Fixed workflow integrity ---------------------------------------
    // Stage keys are persisted identifiers. Imports may customize stage names,
    // descriptions, and task templates, but may never change the eight keys or
    // their order.
    if (Array.isArray(raw.stages)) {
      const stageKeys = raw.stages.map((stage) =>
        utils.isPlainObject(stage) ? stage.key : null
      );
      const counts = Object.create(null);

      stageKeys.forEach((key) => {
        if (typeof key === 'string' && key) {
          counts[key] = (counts[key] || 0) + 1;
        }
      });

      if (raw.stages.length !== STAGE_KEYS.length) {
        errors.push(
          `"stages" must contain exactly ${STAGE_KEYS.length} fixed workflow stages.`
        );
      }

      const missing = STAGE_KEYS.filter((key) => !counts[key]);
      if (missing.length) {
        errors.push(`Missing fixed stage ${missing.length === 1 ? 'key' : 'keys'}: ${missing.join(', ')}.`);
      }

      const duplicates = Object.keys(counts).filter((key) => counts[key] > 1);
      if (duplicates.length) {
        errors.push(
          `Duplicate fixed stage ${duplicates.length === 1 ? 'key' : 'keys'}: ` +
            `${duplicates.join(', ')}.`
        );
      }

      const unknown = stageKeys.filter(
        (key, index) =>
          key != null &&
          STAGE_KEYS.indexOf(key) === -1 &&
          stageKeys.indexOf(key) === index
      );
      if (unknown.length) {
        errors.push(
          `Unknown fixed stage ${unknown.length === 1 ? 'key' : 'keys'}: ` +
            `${unknown.map(String).join(', ')}.`
        );
      }

      const canonicalOrder =
        stageKeys.length === STAGE_KEYS.length &&
        stageKeys.every((key, index) => key === STAGE_KEYS[index]);
      if (!canonicalOrder) {
        errors.push(`Fixed stages must appear in this order: ${STAGE_KEYS.join(', ')}.`);
      }

      raw.stages.forEach((stage, index) => {
        if (!utils.isPlainObject(stage)) return;
        const canonical = constants.WORKFLOW_STAGES[index];
        if (canonical && stage.key === canonical.key && stage.order !== canonical.order) {
          errors.push(
            `Stage "${stage.key}" must use fixed order ${canonical.order}, ` +
              `but found "${stage.order}".`
          );
        }
      });
    } else {
      errors.push(
        `"stages" must contain exactly ${STAGE_KEYS.length} fixed workflow stages.`
      );
    }

    // Project workflow references are fatal on import. Repairing them silently
    // would misrepresent a customer's current stage or task ownership.
    if (Array.isArray(raw.projects)) {
      raw.projects.forEach((project, projectIndex) => {
        if (!utils.isPlainObject(project)) return;
        if (STAGE_KEYS.indexOf(project.currentStage) === -1) {
          errors.push(
            `projects[${projectIndex}].currentStage must reference a fixed workflow stage.`
          );
        }
        if (project.tasks != null && !Array.isArray(project.tasks)) {
          errors.push(`projects[${projectIndex}].tasks must be a list.`);
          return;
        }
        (project.tasks || []).forEach((task, taskIndex) => {
          if (!utils.isPlainObject(task)) {
            errors.push(
              `projects[${projectIndex}].tasks[${taskIndex}] must be an object.`
            );
            return;
          }
          if (STAGE_KEYS.indexOf(task.stage) === -1) {
            errors.push(
              `projects[${projectIndex}].tasks[${taskIndex}].stage must reference ` +
                'a fixed workflow stage.'
            );
          }
        });
      });
    }

    return {
      valid: errors.length === 0,
      errors,
      warnings,
      version: Number.isInteger(version) ? version : null,
    };
  }

  /* ----------------------------------------------------------------------- */
  /* Derived reads                                                           */
  /* ----------------------------------------------------------------------- */

  /**
   * Task-completion progress for a project. Pure arithmetic over stored task
   * state — it applies no workflow rules and never mutates anything.
   *
   * @param {Object} project
   * @param {Array} [stages] — stage list, for stable per-stage ordering
   * @returns {{ total:number, done:number, percent:number,
   *             byStage: Object<string,{total:number,done:number,percent:number}> }}
   */
  function computeProgress(project, stages) {
    const tasks = (project && Array.isArray(project.tasks) ? project.tasks : []);
    const byStage = Object.create(null);
    const keys = (stages && stages.length ? stages.map((s) => s.key) : STAGE_KEYS);

    keys.forEach((key) => {
      byStage[key] = { total: 0, done: 0, percent: 0 };
    });

    let total = 0;
    let done = 0;
    tasks.forEach((task) => {
      if (!byStage[task.stage]) byStage[task.stage] = { total: 0, done: 0, percent: 0 };
      byStage[task.stage].total += 1;
      total += 1;
      if (task.done) {
        byStage[task.stage].done += 1;
        done += 1;
      }
    });

    Object.keys(byStage).forEach((key) => {
      const s = byStage[key];
      s.percent = s.total ? Math.round((s.done / s.total) * 100) : 0;
    });

    return {
      total,
      done,
      percent: total ? Math.round((done / total) * 100) : 0,
      byStage,
    };
  }

  /** Record counts per collection (used in export metadata and diagnostics). */
  function countRecords(data) {
    const counts = {};
    COLLECTIONS.forEach((key) => {
      counts[key] = Array.isArray(data && data[key]) ? data[key].length : 0;
    });
    counts.tasks = (Array.isArray(data && data.projects) ? data.projects : []).reduce(
      (sum, p) => sum + (Array.isArray(p.tasks) ? p.tasks.length : 0),
      0
    );
    return counts;
  }

  StudioOS.schema = {
    CURRENT_VERSION,
    COLLECTIONS,
    REQUIRED_FIELDS,

    createEnvelope,
    createProject,
    createTask,
    createPrompt,
    createResource,
    createStage,
    createStudioProfile,
    createSettings,

    normalizeEnvelope,
    validateEnvelope,

    computeProgress,
    countRecords,
  };
})((window.StudioOS = window.StudioOS || {}));
