/**
 * StudioOS — Data management flows (export / import / reset)
 * ============================================================================
 * The UI for the persistence engine built in Phase 4. This file adds NO
 * persistence logic of its own: every operation is a call into
 * `StudioOS.storage`, which owns validation, migration, merging and writing.
 * What lives here is the conversation with the user — choosing a file, showing
 * what a restore would do, and confirming anything destructive.
 *
 * WHY SEPARATE FROM settings.js
 *   The Settings page is a form; these are multi-step flows with their own
 *   dialogs and error states. Keeping them apart means settings.js stays a
 *   readable description of the screen, and each flow can be followed end to
 *   end in one place.
 *
 * SAFETY RULES (PRD FR-41, UX-Spec §6.7, §7.5)
 *   - Nothing destructive happens without an explicit confirmation naming what
 *     will be lost.
 *   - Every destructive dialog offers to export first, and focus starts on the
 *     safe button so Enter never destroys anything.
 *   - A file is inspected (parsed, validated, migrated) and REPORTED before it
 *     is applied, so the user chooses with the facts in front of them. A bad
 *     file leaves the workspace untouched.
 *
 * Public API: StudioOS.modules.settingsData
 *   - exportBackup({ onDone })   — serialize + download, toast the result
 *   - openImport({ onDone })     — pick a file → review → replace or merge
 *   - openReset({ onDone })      — demo / empty / factory reset
 *   - sampleProjects()           — the bundled sample projects still in view
 *   - removeSampleProjects({ onDone }) — confirm, then soft delete them
 *   - storageSummary()           — { bytes, text, percent, warn } for the meter
 *
 * @see docs/UX-Spec.md §5.13, §6.6, §6.7, §7.4, §7.5
 * @see docs/PRD.md FR-35, FR-36, FR-41, FR-46
 */
(function (StudioOS) {
  'use strict';

  const { dom, storage, backup, schema, utils } = StudioOS;
  const C = StudioOS.components;

  /**
   * Rough capacity of a browser's localStorage origin quota. Used only to draw
   * a "how full is it" meter — browsers do not expose the real figure, so this
   * is presented as an estimate and never as a hard limit.
   */
  const ASSUMED_QUOTA_BYTES = 5 * 1024 * 1024;
  /** Above this share of the estimate, warn the user to export (FR-46). */
  const WARN_AT_PERCENT = 80;

  /* ======================================================================= */
  /* Storage meter                                                           */
  /* ======================================================================= */

  function formatBytes(bytes) {
    if (bytes < 1024) return `${bytes} B`;
    if (bytes < 1024 * 1024) return `${(bytes / 1024).toFixed(1)} KB`;
    return `${(bytes / (1024 * 1024)).toFixed(2)} MB`;
  }

  /**
   * How much room the workspace is taking. Measured from the serialized
   * envelope, which is what actually gets written.
   * @returns {{bytes:number, text:string, percent:number, warn:boolean}}
   */
  function storageSummary() {
    let bytes = 0;
    try {
      bytes = JSON.stringify(storage.getData()).length;
    } catch (err) {
      bytes = 0;
    }
    const percent = Math.min(100, Math.round((bytes / ASSUMED_QUOTA_BYTES) * 100));
    return {
      bytes,
      text: formatBytes(bytes),
      percent,
      warn: percent >= WARN_AT_PERCENT,
    };
  }

  /* ======================================================================= */
  /* Export                                                                  */
  /* ======================================================================= */

  /**
   * Write the whole workspace to a JSON file the user keeps.
   * @param {Object} [callbacks] { onDone() }
   */
  function exportBackup(callbacks) {
    const cb = callbacks || {};
    const result = storage.export({ download: true });

    if (!result.downloaded) {
      // The Blob download was blocked (some file:// contexts do this). Offer the
      // JSON in a window the user can copy from, so the data is never trapped.
      offerManualCopy(result);
      if (typeof cb.onDone === 'function') cb.onDone();
      return;
    }

    const counts = result.payload.meta.counts;
    C.Toast.show({
      variant: 'success',
      title: 'Backup downloaded',
      message: `${result.filename} — ${counts.projects} projects, ${counts.prompts} prompts, ${counts.resources} resources.`,
    });
    if (typeof cb.onDone === 'function') cb.onDone();
  }

  /** Fallback when the browser refuses a programmatic download. */
  function offerManualCopy(result) {
    const area = dom.el('textarea', {
      class: 'input data-flow__json',
      attrs: { readonly: 'readonly', rows: '12', 'aria-label': 'Backup JSON' },
    });
    area.value = result.json;

    const copy = C.Button.create({
      label: 'Copy to clipboard',
      variant: 'primary',
      icon: 'copy',
      onClick: () => {
        StudioOS.modules.promptLibrary.copyText(result.json).then((ok) => {
          C.Toast.show(
            ok
              ? { variant: 'success', title: 'Backup copied', message: 'Paste it into a .json file.' }
              : { variant: 'error', title: "Couldn't copy", message: 'Select the text and copy it manually.' }
          );
        });
      },
    });
    const close = C.Button.create({
      label: 'Close',
      variant: 'ghost',
      onClick: () => modal.close(),
    });

    const modal = C.Modal.create({
      title: 'Copy your backup',
      size: 'lg',
      body: dom.el('div', { class: 'data-flow' }, [
        dom.el('p', {
          class: 'data-flow__note',
          text:
            'This browser blocked the automatic download. Your backup is below — copy it ' +
            `and save it as ${result.filename}.`,
        }),
        area,
      ]),
      footer: [close, copy],
    });
    modal.open();
    area.focus();
    area.select();
  }

  /* ======================================================================= */
  /* Import                                                                  */
  /* ======================================================================= */

  /**
   * Step 1 — choose a file. A hidden <input type="file"> is used rather than a
   * drag target alone, because it is keyboard-operable and works under file://.
   * @param {Object} [callbacks] { onDone() }
   */
  function openImport(callbacks) {
    const cb = callbacks || {};

    const fileInput = dom.el('input', {
      class: 'u-visually-hidden',
      type: 'file',
      attrs: { accept: `${backup.MIME_TYPE},${backup.FILE_EXTENSION}`, 'aria-hidden': 'true' },
    });

    const status = dom.el('p', {
      class: 'data-flow__status',
      attrs: { role: 'status', 'aria-live': 'polite' },
    });

    const chooseButton = C.Button.create({
      label: 'Choose backup file',
      variant: 'primary',
      icon: 'upload',
      onClick: () => fileInput.click(),
    });

    const dropZone = dom.el(
      'div',
      {
        class: 'dropzone',
        attrs: { 'aria-hidden': 'true' },
        on: {
          dragover: (event) => {
            event.preventDefault();
            dropZone.classList.add('is-over');
          },
          dragleave: () => dropZone.classList.remove('is-over'),
          drop: (event) => {
            event.preventDefault();
            dropZone.classList.remove('is-over');
            const file = backup.fileFromDataTransfer(event.dataTransfer);
            if (!file) {
              showError(status, 'That does not look like a StudioOS backup (.json) file.');
              return;
            }
            handleFile(file);
          },
        },
      },
      [
        dom.el('span', { class: 'dropzone__text', text: 'or drop a .json backup here' }),
      ]
    );

    fileInput.addEventListener('change', () => {
      const file = fileInput.files && fileInput.files[0];
      if (file) handleFile(file);
    });

    function handleFile(file) {
      dom.clear(status);
      status.classList.remove('is-error');
      status.textContent = `Reading ${file.name}…`;

      backup
        .readFile(file)
        .then((text) => {
          // Dry run: validate, migrate and report WITHOUT touching stored data.
          const report = storage.import(text, { dryRun: true });
          if (!report.ok) {
            showErrors(status, report.errors);
            return;
          }
          modal.close();
          openImportReview(file.name, text, report, cb);
        })
        .catch((err) => showError(status, err && err.message ? err.message : 'The file could not be read.'));
    }

    const modal = C.Modal.create({
      title: 'Import data',
      size: 'md',
      body: dom.el('div', { class: 'data-flow' }, [
        dom.el('p', {
          class: 'data-flow__note',
          text:
            'Choose a backup file exported from StudioOS. Nothing is changed until you ' +
            'confirm — the file is checked first, and you choose whether to replace or merge.',
        }),
        dom.el('div', { class: 'data-flow__choose' }, [chooseButton, dropZone]),
        status,
        fileInput,
      ]),
      footer: [C.Button.create({ label: 'Cancel', variant: 'ghost', onClick: () => modal.close() })],
    });

    modal.open();
    chooseButton.focus();
  }

  function showError(el, message) {
    showErrors(el, [message]);
  }

  /** Render validation errors as a list, announced by the live region. */
  function showErrors(el, errors) {
    dom.clear(el);
    el.classList.add('is-error');
    const list = errors && errors.length ? errors : ['The file could not be used.'];
    el.append(
      dom.el('span', { class: 'data-flow__status-title', text: "This file can't be imported" }),
      dom.el(
        'ul',
        { class: 'data-flow__errors' },
        list.slice(0, 6).map((message) => dom.el('li', { text: message }))
      ),
      dom.el('span', {
        class: 'data-flow__status-hint',
        text: 'Your current data has not been changed.',
      })
    );
  }

  /**
   * Step 2 — show what the file contains and how the two modes differ, then
   * apply the chosen one. Replace is destructive, so it routes through a second
   * confirmation; merge is additive and does not.
   */
  function openImportReview(filename, text, report, cb) {
    const counts = report.counts;
    const conflicts = report.conflicts || [];
    const current = schema.countRecords(storage.getData());

    const rows = [
      ['Projects', current.projects, counts.projects],
      ['Prompts', current.prompts, counts.prompts],
      ['Resources', current.resources, counts.resources],
      ['Tasks', current.tasks, counts.tasks],
    ];

    const table = dom.el('table', { class: 'data-table' }, [
      dom.el('thead', {}, [
        dom.el('tr', {}, [
          dom.el('th', { attrs: { scope: 'col' }, text: '' }),
          dom.el('th', { attrs: { scope: 'col' }, text: 'Now' }),
          dom.el('th', { attrs: { scope: 'col' }, text: 'In the file' }),
        ]),
      ]),
      dom.el(
        'tbody',
        {},
        rows.map((row) =>
          dom.el('tr', {}, [
            dom.el('th', { attrs: { scope: 'row' }, text: row[0] }),
            dom.el('td', { text: String(row[1]) }),
            dom.el('td', { text: String(row[2]) }),
          ])
        )
      ),
    ]);

    const notes = [];
    if (report.migration && report.migration.applied && report.migration.applied.length) {
      notes.push(
        `This backup was made by an older version and will be upgraded on import ` +
          `(schema v${report.migration.fromVersion} → v${report.migration.toVersion}).`
      );
    }
    if (conflicts.length) {
      const differing = conflicts.filter((c) => c.resolution !== 'identical').length;
      notes.push(
        `${conflicts.length} ${conflicts.length === 1 ? 'record' : 'records'} appear in both ` +
          `(${differing} differ). Merging keeps whichever copy was edited more recently.`
      );
    }
    (report.warnings || []).slice(0, 4).forEach((warning) => notes.push(warning));

    const body = [
      dom.el('p', { class: 'data-flow__note', text: `${filename} checked and ready to import.` }),
      table,
    ];
    if (notes.length) {
      body.push(
        dom.el(
          'ul',
          { class: 'data-flow__notes' },
          notes.map((note) => dom.el('li', { text: note }))
        )
      );
    }
    body.push(
      dom.el('div', { class: 'data-flow__modes' }, [
        dom.el('p', { class: 'data-flow__mode' }, [
          dom.el('strong', { text: 'Merge' }),
          dom.el('span', {
            text:
              ' keeps everything you have now and adds what the file has. Records in both are ' +
              'resolved in favour of the newer edit.',
          }),
        ]),
        dom.el('p', { class: 'data-flow__mode' }, [
          dom.el('strong', { text: 'Replace' }),
          dom.el('span', {
            text:
              ' discards your current workspace entirely and uses the file instead. Anything ' +
              'not in the file is lost.',
          }),
        ]),
      ])
    );

    function apply(mode) {
      const result = storage.import(text, { mode });
      if (!result.ok) {
        C.Toast.show({
          variant: 'error',
          title: 'Import failed',
          message: result.errors[0] || 'The file could not be imported.',
        });
        return;
      }

      // Settings arrived with the file, so the theme may have changed.
      StudioOS.theme.syncFromSettings();

      const c = result.counts;
      C.Toast.show({
        variant: 'success',
        title: mode === 'merge' ? 'Data merged' : 'Data replaced',
        message:
          mode === 'merge'
            ? `${result.stats.added} added, ${result.stats.updated} updated, ${result.stats.kept} kept. ` +
              `Now ${c.projects} projects, ${c.prompts} prompts, ${c.resources} resources.`
            : `Now ${c.projects} projects, ${c.prompts} prompts, ${c.resources} resources.`,
      });
      if (typeof cb.onDone === 'function') cb.onDone();
    }

    const cancel = C.Button.create({ label: 'Cancel', variant: 'ghost', onClick: () => modal.close() });
    const mergeButton = C.Button.create({
      label: 'Merge',
      variant: 'secondary',
      onClick: () => {
        modal.close();
        apply('merge');
      },
    });
    const replaceButton = C.Button.create({
      label: 'Replace everything…',
      variant: 'destructive',
      onClick: () => {
        modal.close();
        confirmDestructive({
          title: 'Replace all your data?',
          lead: `Everything currently in StudioOS will be discarded and replaced with ${filename}.`,
          detail:
            'This cannot be undone. If you have not exported your current data yet, do that ' +
            'first — it takes a second and gives you a way back.',
          confirmLabel: 'Replace everything',
          onConfirm: () => apply('replace'),
        });
      },
    });

    const modal = C.Modal.create({
      title: 'Review this import',
      size: 'lg',
      body: dom.el('div', { class: 'data-flow' }, body),
      footer: [cancel, mergeButton, replaceButton],
    });
    modal.open();
    // Merge is the non-destructive choice, so the keyboard starts there.
    mergeButton.focus();
  }

  /* ======================================================================= */
  /* Reset                                                                   */
  /* ======================================================================= */

  const RESET_CHOICES = [
    {
      key: 'demo',
      label: 'Reset to the sample studio',
      description:
        'Replaces everything with the demo workspace — a handful of example projects, ' +
        'prompts and resources. Useful for exploring, or for taking screenshots.',
      confirmLabel: 'Reset to sample data',
    },
    {
      key: 'empty',
      label: 'Start an empty workspace',
      description:
        'Removes every project, prompt and resource, and keeps the eight workflow stages ' +
        'with their task templates. This is the clean slate to begin real work from.',
      confirmLabel: 'Start empty',
    },
    {
      key: 'factory',
      label: 'Factory reset',
      description:
        'Everything above, plus your studio profile, appearance and preferences — StudioOS ' +
        'returns to exactly how it arrived.',
      confirmLabel: 'Factory reset',
    },
  ];

  /**
   * Offer the three resets, then confirm the chosen one.
   * @param {Object} [callbacks] { onDone() }
   */
  function openReset(callbacks) {
    const cb = callbacks || {};

    function run(choice) {
      // 'factory' is 'empty' plus discarding the singletons. The storage engine
      // seeds from scratch either way; the difference is whether the previous
      // profile and settings are carried across.
      const profile = choice.key === 'factory' ? null : utils.deepClone(storage.getStudioProfile());
      const settings = choice.key === 'factory' ? null : utils.deepClone(storage.getSettings());

      const result = storage.reset({
        seed: choice.key === 'demo' ? 'demo' : 'empty',
        // Reaching this callback requires the destructive confirmation above.
        // It is the only UI authority to replace protected corrupt primary data.
        allowProtectedOverwrite: true,
        studioProfile: profile,
        settings,
      });
      if (!result.ok && result.reason === 'conflict') return;
      if (!result.ok && result.reason === 'recovery-blocked') {
        C.Toast.show({
          variant: 'error',
          title: 'Original data is still protected',
          message: 'StudioOS could not replace it. Saving remains disabled in this tab.',
          duration: 0,
        });
        return;
      }
      if (!result.ok) {
        C.Toast.show({
          variant: 'error',
          title: 'Reset not saved',
          message: 'StudioOS kept your previous workspace active. Free browser storage and try again.',
        });
        return;
      }

      // A factory reset restores the default theme; otherwise the kept settings
      // still describe the user's choice.
      StudioOS.theme.syncFromSettings();

      C.Toast.show({
        variant: 'success',
        title:
          choice.key === 'demo'
            ? 'Sample studio restored'
            : choice.key === 'empty'
              ? 'Empty workspace ready'
              : 'StudioOS reset',
        message:
          choice.key === 'factory'
            ? 'Your profile, appearance and preferences were reset too.'
            : 'Your studio profile and preferences were kept.',
      });
      if (typeof cb.onDone === 'function') cb.onDone();
    }

    const options = RESET_CHOICES.map((choice) =>
      dom.el(
        'button',
        {
          class: 'choice-row',
          type: 'button',
          on: {
            click: () => {
              modal.close();
              confirmDestructive({
                title: `${choice.label}?`,
                lead: choice.description,
                detail:
                  'This cannot be undone. Export a backup first if there is anything here ' +
                  'you would want again.',
                confirmLabel: choice.confirmLabel,
                onConfirm: () => run(choice),
              });
            },
          },
        },
        [
          dom.el('span', { class: 'choice-row__label', text: choice.label }),
          dom.el('span', { class: 'choice-row__description', text: choice.description }),
        ]
      )
    );

    const modal = C.Modal.create({
      title: 'Reset StudioOS',
      size: 'md',
      body: dom.el('div', { class: 'data-flow' }, [
        dom.el('p', {
          class: 'data-flow__note',
          text: 'Choose how far back to go. Each option is confirmed before anything happens.',
        }),
        dom.el('div', { class: 'choice-list' }, options),
      ]),
      footer: [C.Button.create({ label: 'Cancel', variant: 'ghost', onClick: () => modal.close() })],
    });
    modal.open();
    options[0].focus();
  }

  /* ======================================================================= */
  /* Sample content                                                          */
  /* ======================================================================= */

  /**
   * The bundled sample projects still in the workspace. Soft-deleted records are
   * already gone from every view, so they do not count.
   * @returns {Array}
   */
  function sampleProjects() {
    return storage
      .getProjects()
      .filter((project) => project.isSample === true && !project.deletedAt);
  }

  /**
   * Remove the sample projects — without ever destroying them.
   *
   * This reuses the two patterns the app already trusts for this shape of
   * action: the destructive confirmation above (which names the consequence and
   * offers to export first), and the SOFT delete used by the per-project delete
   * button (a `deletedAt` stamp, so the record leaves every view while staying
   * in storage and in every backup). That is what makes the action safe to
   * offer next to Export and Reset: it is reversible, and the toast carries the
   * same Undo the single-project delete does.
   *
   * Sample prompts and resources are deliberately untouched — they are a
   * reference library people keep and edit, not fictional bookings.
   *
   * @param {Object} [callbacks] { onDone() }
   */
  function removeSampleProjects(callbacks) {
    const cb = callbacks || {};
    const targets = sampleProjects();

    if (!targets.length) {
      C.Toast.show({
        variant: 'info',
        title: 'No sample projects',
        message: 'Every project in your workspace is your own.',
      });
      if (typeof cb.onDone === 'function') cb.onDone();
      return;
    }

    const noun = targets.length === 1 ? 'sample project' : `${targets.length} sample projects`;
    confirmDestructive({
      title: targets.length === 1 ? 'Remove the sample project?' : 'Remove the sample projects?',
      lead:
        `The ${noun} StudioOS came with will be removed from your project list. ` +
        'Your own projects, and your prompts and resources, are not touched.',
      detail:
        'Nothing is erased. Exactly like deleting a project, each one stays in your data ' +
        'and in any backup, and you can undo this straight afterwards.',
      confirmLabel: targets.length === 1 ? 'Remove sample project' : 'Remove sample projects',
      onConfirm: () => applySampleRemoval(targets.map((project) => project.id), cb),
    });
  }

  /**
   * Stamp every named project as deleted in ONE write, so the whole removal is a
   * single undoable step rather than a dozen separate ones.
   * @returns {boolean} whether the change was applied
   */
  function setSamplesDeleted(ids, deleted) {
    const stamp = deleted ? new Date().toISOString() : null;
    try {
      storage.update((data) => {
        data.projects.forEach((project) => {
          if (ids.indexOf(project.id) === -1) return;
          project.deletedAt = stamp;
          if (deleted) project.updatedAt = stamp;
        });
      });
      return true;
    } catch (error) {
      // A conflict or a failed write already raises its own persistent warning
      // (see js/app.js), so this must not also claim success.
      if (!storage.isConflictError(error) && !storage.isPersistenceError(error)) throw error;
      return false;
    }
  }

  function applySampleRemoval(ids, cb) {
    if (!setSamplesDeleted(ids, true)) return;

    C.Toast.show({
      variant: 'info',
      title: ids.length === 1 ? 'Sample project removed' : 'Sample projects removed',
      message:
        `${ids.length === 1 ? 'It stays' : 'They stay'} in your data and in any backup, ` +
        'so nothing is lost.',
      duration: 8000,
      action: {
        label: 'Undo',
        onClick: () => {
          if (!setSamplesDeleted(ids, false)) return;
          C.Toast.show({
            variant: 'success',
            title: ids.length === 1 ? 'Sample project restored' : 'Sample projects restored',
            message: 'Back in your project list, still labelled Sample.',
          });
          if (typeof cb.onDone === 'function') cb.onDone();
        },
      },
    });
    if (typeof cb.onDone === 'function') cb.onDone();
  }

  /* ======================================================================= */
  /* Shared confirmation                                                     */
  /* ======================================================================= */

  /**
   * The one destructive confirmation used by replace and every reset. It always
   * offers to export first, and focus starts on Cancel so a stray Enter is
   * harmless (PRD FR-41).
   * @param {Object} options { title, lead, detail, confirmLabel, onConfirm }
   */
  function confirmDestructive(options) {
    const o = options || {};

    const cancel = C.Button.create({
      label: 'Cancel',
      variant: 'ghost',
      onClick: () => modal.close(),
    });
    const exportFirst = C.Button.create({
      label: 'Export first',
      variant: 'secondary',
      icon: 'download',
      onClick: () => exportBackup(),
    });
    const confirm = C.Button.create({
      label: o.confirmLabel || 'Continue',
      variant: 'destructive',
      onClick: () => {
        modal.close();
        if (typeof o.onConfirm === 'function') o.onConfirm();
      },
    });

    const modal = C.Modal.create({
      title: o.title || 'Are you sure?',
      size: 'sm',
      // An alertdialog would be more emphatic, but Modal's dialog role plus a
      // title that states the consequence is the pattern used by every other
      // confirmation in the app; consistency matters more than the extra role.
      body: dom.el('div', { class: 'confirm-body' }, [
        dom.el('p', { text: o.lead || '' }),
        dom.el('p', { class: 'confirm-body__note', text: o.detail || '' }),
      ]),
      footer: [cancel, exportFirst, confirm],
    });

    modal.open();
    cancel.focus();
  }

  StudioOS.modules = StudioOS.modules || {};
  StudioOS.modules.settingsData = {
    exportBackup,
    openImport,
    openReset,
    sampleProjects,
    removeSampleProjects,
    storageSummary,
    confirmDestructive,
  };
})((window.StudioOS = window.StudioOS || {}));
