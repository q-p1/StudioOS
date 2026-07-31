/**
 * StudioOS — Release-critical: persistence and the editor-flush contract
 * ============================================================================
 * The workspace lives in one browser and nowhere else, so the rules that keep
 * a customer's work are the highest-stakes behaviour in the product:
 *
 *   - a write that fails must never report success,
 *   - an edit that is still in a debounce must not be lost to navigation,
 *   - a burst of typing must not become a burst of writes,
 *   - and what was saved must still be there after a refresh.
 *
 *   node tests/persistence.test.js
 */
'use strict';

const {
  launch,
  createRecorder,
  openApp,
  hardEnter,
  firstProjectId,
  STORAGE_KEY,
  BREAK_STORAGE,
  REPAIR_STORAGE,
} = require('./helpers');

(async () => {
  const t = createRecorder('Persistence and editor flush');
  const browser = await launch();

  /* --- a write that works, and one that cannot -------------------------- */
  {
    const page = await openApp(browser, { hash: '#/settings' });

    t.section('successful write');
    const good = await page.evaluate((key) => {
      StudioOS.storage.updateSettings({ currency: 'EUR' });
      const raw = JSON.parse(localStorage.getItem(key));
      return { durable: raw.settings.currency, version: raw.version };
    }, STORAGE_KEY);
    t.ok('a successful write reaches durable storage',
      good.durable === 'EUR' && good.version === 1, JSON.stringify(good));

    t.section('failed write');
    const bad = await page.evaluate(
      async ({ breakSrc, key }) => {
        new Function(breakSrc)();
        let threw = false;
        try {
          StudioOS.storage.updateSettings({ currency: 'GBP' });
        } catch (e) {
          threw = true;
        }
        await new Promise((r) => setTimeout(r, 500));
        return {
          threw,
          durable: JSON.parse(localStorage.getItem(key)).settings.currency,
          notice: (document.querySelector('.app-notices .notice--critical .notice__title') || {})
            .textContent,
          noticeRole: (document.querySelector('.app-notices .notice--critical') || {}).getAttribute
            ? document.querySelector('.app-notices .notice--critical').getAttribute('role')
            : null,
          toast: (document.querySelector('.toast .toast__title') || {}).textContent,
        };
      },
      { breakSrc: BREAK_STORAGE, key: STORAGE_KEY }
    );
    t.ok('a failed write throws rather than reporting success', bad.threw, JSON.stringify(bad));
    t.ok('a failed write leaves the durable copy untouched',
      bad.durable === 'EUR', String(bad.durable));
    t.ok('a failed write raises the critical inline notice',
      bad.notice === 'Not saved' && bad.noticeRole === 'alert', JSON.stringify(bad));
    t.ok('a failed write raises the toast', bad.toast === 'Not saved', String(bad.toast));

    t.section('retry after failure');
    const retry = await page.evaluate(
      async ({ repairSrc, key }) => {
        new Function(repairSrc)();
        StudioOS.storage.updateSettings({ currency: 'GBP' });
        await new Promise((r) => setTimeout(r, 400));
        return JSON.parse(localStorage.getItem(key)).settings.currency;
      },
      { repairSrc: REPAIR_STORAGE, key: STORAGE_KEY }
    );
    t.ok('a retry once storage recovers succeeds', retry === 'GBP', String(retry));
    await page.context_.close();
  }

  /* --- workflow notes: flush, burst, survival ---------------------------- */
  {
    const page = await openApp(browser);
    const projectId = await firstProjectId(page);
    await hardEnter(page, `#/projects/${projectId}/workflow`);

    const type = (value) =>
      page.evaluate((v) => {
        const ta = document.querySelector('.workflow__rail textarea');
        ta.focus();
        ta.value = v;
        ta.dispatchEvent(new Event('input', { bubbles: true }));
      }, value);

    const storedNote = () =>
      page.evaluate((key) => {
        const rec = StudioOS.storage.getProjects().filter((p) => !p.deletedAt)[0];
        const raw = JSON.parse(localStorage.getItem(key));
        return raw.projects.filter((p) => p.id === rec.id)[0].stageNotes[rec.currentStage];
      }, STORAGE_KEY);

    t.section('blur flushes immediately');
    await type('flushed on blur');
    await page.waitForTimeout(80); // well inside the 500ms debounce
    await page.evaluate(() => document.querySelector('.workflow__rail textarea').blur());
    await page.waitForTimeout(200);
    t.ok('a pending note is flushed by blur, before the debounce fires',
      (await storedNote()) === 'flushed on blur', String(await storedNote()));

    t.section('leaving the editor commits');
    // Measured INSIDE the 500ms debounce: waiting longer would let the debounce
    // save the note by itself and the assertion would pass even with committing
    // broken. (Navigating also blurs the field, so this covers the pair.)
    await type('committed on leaving');
    await page.waitForTimeout(60);
    await page.evaluate(() => StudioOS.router.navigate('dashboard'));
    await page.waitForTimeout(120);
    const committed = await storedNote();
    t.ok('a pending note is committed on leaving, before the debounce could fire',
      committed === 'committed on leaving', String(committed));

    t.section('a failing editor flush blocks a stage change');
    // This is the assertion that actually exercises the editor-flush REGISTRY.
    // The blur handler cannot stand in for it: a stage change asks storage to
    // flush every registered editor and refuses to proceed unless they all
    // succeed. With storage broken, a pending note must keep the project where
    // it is rather than advancing and stranding the edit.
    await hardEnter(page, `#/projects/${projectId}/workflow`);
    const gate = await page.evaluate(async (breakSrc) => {
      const stageBefore = StudioOS.storage.getProjects().filter((p) => !p.deletedAt)[0]
        .currentStage;
      const ta = document.querySelector('.workflow__rail textarea');
      ta.focus();
      ta.value = 'an edit that cannot be written';
      ta.dispatchEvent(new Event('input', { bubbles: true }));
      new Function(breakSrc)();
      const flush = StudioOS.storage.flushEditors();
      const forward = Array.from(document.querySelectorAll('.workflow__actions .btn')).filter((b) =>
        /^Move to /.test(b.textContent.trim())
      )[0];
      if (forward) forward.click();
      await new Promise((r) => setTimeout(r, 400));
      return {
        flushOk: flush.ok,
        stageBefore,
        stageAfter: StudioOS.storage.getProjects().filter((p) => !p.deletedAt)[0].currentStage,
      };
    }, BREAK_STORAGE);
    t.ok('a failing flush reports not-ok rather than silently succeeding',
      gate.flushOk === false, JSON.stringify(gate));
    t.ok('the stage change is blocked while the note cannot be saved',
      gate.stageBefore === gate.stageAfter, JSON.stringify(gate));
    await page.evaluate((repairSrc) => new Function(repairSrc)(), REPAIR_STORAGE);

    t.section('one write per burst');
    await hardEnter(page, `#/projects/${projectId}/workflow`);
    const writes = await page.evaluate(async (key) => {
      let count = 0;
      const real = localStorage.setItem.bind(localStorage);
      localStorage.setItem = function (k, v) {
        if (k === key) count += 1;
        return real(k, v);
      };
      const ta = document.querySelector('.workflow__rail textarea');
      ta.focus();
      for (let i = 0; i < 15; i += 1) {
        ta.value = 'burst ' + i;
        ta.dispatchEvent(new Event('input', { bubbles: true }));
        await new Promise((r) => setTimeout(r, 30));
      }
      await new Promise((r) => setTimeout(r, 900));
      localStorage.setItem = real;
      return count;
    }, STORAGE_KEY);
    t.ok('a 15-keystroke burst produces exactly one durable write',
      writes === 1, String(writes));

    t.section('survives a refresh');
    await type('survives the refresh');
    await page.waitForTimeout(800);
    await page.reload({ waitUntil: 'load' });
    await page.waitForTimeout(900);
    const survived = await page.evaluate(
      () => (document.querySelector('.workflow__rail textarea') || {}).value
    );
    t.ok('a saved note is still there after a refresh',
      survived === 'survives the refresh', String(survived).slice(0, 60));

    t.ok('no page or console errors across the persistence paths',
      page.errors.length === 0, page.errors.join(' | '));
    await page.context_.close();
  }

  await browser.close();
  t.finish();
})().catch((error) => {
  console.error('HARNESS ERROR', error);
  process.exit(1);
});
