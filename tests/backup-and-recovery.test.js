/**
 * StudioOS — Release-critical: export, import, recovery and multi-tab conflict
 * ============================================================================
 * An exported backup is the only copy of a customer's workspace that survives a
 * cleared browser, so these paths have to be exactly right:
 *
 *   - a backup must round-trip,
 *   - a bad file must be refused whole, never applied in part,
 *   - a corrupt envelope must recover rather than leave a dead app,
 *   - and a second tab's newer data must never be silently overwritten.
 *
 *   node tests/backup-and-recovery.test.js
 */
'use strict';

const {
  launch,
  createRecorder,
  openApp,
  dismissOnboarding,
  APP_URL,
  STORAGE_KEY,
  SCHEMA_VERSION,
} = require('./helpers');

(async () => {
  const t = createRecorder('Backup, recovery and multi-tab');
  const browser = await launch();

  /* --- export / import round trip and rejection -------------------------- */
  {
    const page = await openApp(browser, { hash: '#/settings' });

    t.section('export');
    const exported = await page.evaluate(() => {
      const project = StudioOS.storage.getProjects().filter((p) => !p.deletedAt)[0];
      project.title = 'Round Trip Marker';
      StudioOS.storage.put('projects', project);
      const result = StudioOS.storage.export({ download: false });
      return {
        ok: result.ok,
        filename: result.filename,
        length: result.json.length,
        carriesMarker: /Round Trip Marker/.test(result.json),
      };
    });
    t.ok('export produces a named, populated backup carrying live data',
      exported.ok && /\.json$/.test(exported.filename) && exported.length > 100 &&
        exported.carriesMarker,
      JSON.stringify(exported));

    t.section('rejection of bad files');
    const rejected = await page.evaluate(() => {
      const before = JSON.stringify(StudioOS.storage.getProjects());
      const attempts = {
        malformed: StudioOS.storage.import('{ not a backup at all'),
        empty: StudioOS.storage.import(''),
        wrongShape: StudioOS.storage.import(JSON.stringify({ hello: 'world' })),
        truncated: StudioOS.storage.import('{"version":1,"projects":'),
      };
      return {
        results: Object.keys(attempts).reduce((acc, key) => {
          acc[key] = { ok: attempts[key].ok, applied: attempts[key].applied };
          return acc;
        }, {}),
        // The decisive check: nothing may have changed underneath.
        unchanged: JSON.stringify(StudioOS.storage.getProjects()) === before,
      };
    });
    const kinds = Object.keys(rejected.results);
    t.ok('every malformed backup is refused',
      kinds.every((k) => rejected.results[k].applied === false), JSON.stringify(rejected.results));
    t.ok('a refused import applies nothing at all — no partial overwrite',
      rejected.unchanged, String(rejected.unchanged));

    t.section('valid import');
    const restored = await page.evaluate(async (key) => {
      const backup = StudioOS.storage.export({ download: false });
      // Corrupt the live workspace, then restore it from the backup.
      const project = StudioOS.storage.getProjects().filter((p) => !p.deletedAt)[0];
      project.title = 'Overwritten Locally';
      StudioOS.storage.put('projects', project);
      const result = StudioOS.storage.import(backup.json, { mode: 'replace' });
      await new Promise((r) => setTimeout(r, 300));
      return {
        ok: result.ok,
        applied: result.applied,
        markers: StudioOS.storage.getProjects().filter((p) => p.title === 'Round Trip Marker').length,
        version: JSON.parse(localStorage.getItem(key)).version,
      };
    }, STORAGE_KEY);
    t.ok('a valid backup imports and restores the workspace',
      restored.ok && restored.applied && restored.markers === 1, JSON.stringify(restored));
    t.ok(`the schema version is still ${SCHEMA_VERSION} after a round trip`,
      restored.version === SCHEMA_VERSION, String(restored.version));
    await page.context_.close();
  }

  /* --- corrupt envelope recovery ----------------------------------------- */
  {
    t.section('corrupt stored data');
    const context = await browser.newContext({ viewport: { width: 1440, height: 900 } });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));
    await page.goto(APP_URL, { waitUntil: 'load' });
    await page.waitForTimeout(600);
    await page.evaluate((key) => localStorage.setItem(key, '{not valid json'), STORAGE_KEY);
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(1000);
    const recovered = await page.evaluate((key) => ({
      shell: !!document.querySelector('.app-shell'),
      projects: StudioOS.storage.getProjects().length,
      version: JSON.parse(localStorage.getItem(key)).version,
      notices: Array.from(document.querySelectorAll('.app-notices .notice')).length,
    }), STORAGE_KEY);
    t.ok('a corrupt envelope recovers to a working workspace',
      recovered.shell && recovered.projects > 0 && recovered.version === SCHEMA_VERSION,
      JSON.stringify(recovered));
    t.ok('the recovery is announced rather than silent',
      recovered.notices > 0, String(recovered.notices));
    t.ok('recovery raises no page errors', errors.length === 0, errors.join(' | '));
    await context.close();
  }

  /* --- multi-tab conflict ------------------------------------------------- */
  {
    t.section('multi-tab conflict');
    const page = await openApp(browser, { hash: '#/projects' });
    const conflict = await page.evaluate(async (key) => {
      const before = JSON.parse(localStorage.getItem(key));
      const titleBefore = before.projects[0].title;

      // Simulate a second tab writing a newer envelope the app never saw.
      before.meta = before.meta || {};
      before.meta.updatedAt = new Date(Date.now() + 60000).toISOString();
      before.projects[0].title = 'Written By Another Tab';
      localStorage.setItem(key, JSON.stringify(before));

      let threw = false;
      let name = null;
      try {
        const project = StudioOS.storage.getProjects().filter((p) => !p.deletedAt)[0];
        project.title = 'Written By This Tab';
        StudioOS.storage.put('projects', project);
      } catch (e) {
        threw = true;
        name = e && (e.name || String(e));
      }
      await new Promise((r) => setTimeout(r, 500));
      const after = JSON.parse(localStorage.getItem(key));
      return {
        titleBefore,
        threw,
        name,
        // The other tab's newer value must still be on disk.
        durable: after.projects[0].title,
        notice: (document.querySelector('.app-notices .notice--critical .notice__title') || {})
          .textContent,
      };
    }, STORAGE_KEY);
    t.ok('a foreign write is detected rather than ignored', conflict.threw, JSON.stringify(conflict));
    t.ok('the conflict surfaces a specific error',
      /conflict/i.test(String(conflict.name)), String(conflict.name));
    t.ok('the newer data is not silently overwritten',
      conflict.durable === 'Written By Another Tab', String(conflict.durable));
    t.ok('the conflict raises a critical inline notice',
      !!conflict.notice, String(conflict.notice));
    await page.context_.close();
  }

  await browser.close();
  t.finish();
})().catch((error) => {
  console.error('HARNESS ERROR', error);
  process.exit(1);
});
