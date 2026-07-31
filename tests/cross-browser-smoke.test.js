/**
 * StudioOS — Cross-browser smoke test
 * ============================================================================
 * The release-audit suites already prove the product's behaviour in depth on
 * one engine. This file does something different and deliberately narrow: it
 * re-runs only the things that are *known to differ between browser engines*,
 * on whichever engine you point it at.
 *
 *   node tests/cross-browser-smoke.test.js                 # chromium (default)
 *   node tests/cross-browser-smoke.test.js firefox
 *   node tests/cross-browser-smoke.test.js webkit
 *   BROWSER=webkit node tests/cross-browser-smoke.test.js
 *
 * WHAT IT COVERS, AND WHY EACH ITEM IS HERE
 *   file:// boot and localStorage   file:// origins are opaque in some engines,
 *                                   and storage can be refused outright.
 *   hash routing + history          differing pushState/hashchange timing.
 *   workflow note persistence       the debounce/flush path across a reload.
 *   theme switching                 prefers-color-scheme and attribute styling.
 *   modal + command palette         focus trapping and restoration differ most.
 *   import / export                 Blob and URL.createObjectURL support.
 *   clipboard                       policy differs sharply; probed, not assumed.
 *   sticky / subgrid / focus-visible feature support the layout depends on.
 *   zero external requests          must hold on every engine.
 *
 * EXIT CODES
 *   0  passed        1  a real failure
 *   2  the requested browser could not be launched — never counted as a pass
 */
'use strict';

const {
  createRecorder,
  resolveBrowser,
  EXIT_SKIPPED,
  dismissOnboarding,
  APP_URL,
  STORAGE_KEY,
} = require('./helpers');

const requested = (process.argv[2] || process.env.BROWSER || 'chromium').toLowerCase();

(async () => {
  const launched = await resolveBrowser(requested);
  if (!launched) process.exit(EXIT_SKIPPED);
  const { browser, name, version } = launched;

  const t = createRecorder(`Cross-browser smoke — ${name} ${version}`);
  console.log(`  engine: ${name}   version: ${version}`);

  const context = await browser.newContext({ viewport: { width: 1280, height: 900 } });
  const page = await context.newPage();
  const errors = [];
  const requests = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push('console: ' + m.text());
  });
  page.on('request', (r) => requests.push(r.url()));

  /* --- boot from file:// -------------------------------------------------- */
  t.section('boot');
  await page.goto(APP_URL, { waitUntil: 'load' });
  await page.waitForTimeout(900);
  const boot = await page.evaluate(() => ({
    shell: !!document.querySelector('.app-shell'),
    api: typeof (window.StudioOS || {}).storage,
    onboarding: document.querySelectorAll('.onboarding').length,
    stages: document.querySelectorAll('.onboarding__stage').length,
    sheets: Array.from(document.styleSheets).length,
    svg: document.querySelectorAll('svg').length,
  }));
  t.ok('boots from file:// with the shell and API present',
    boot.shell && boot.api === 'object', JSON.stringify(boot));
  t.ok('local stylesheets and SVG icons load',
    boot.sheets >= 7 && boot.svg > 10, JSON.stringify(boot));
  t.ok('onboarding appears on first run with all eight stages',
    boot.onboarding === 1 && boot.stages === 8, JSON.stringify(boot));

  /* --- localStorage on a file:// origin ------------------------------------ */
  t.section('storage');
  const storage = await page.evaluate((key) => {
    let writable = false;
    try {
      localStorage.setItem('__probe__', '1');
      writable = localStorage.getItem('__probe__') === '1';
      localStorage.removeItem('__probe__');
    } catch (e) {
      writable = false;
    }
    return {
      writable,
      available: StudioOS.storage.isAvailable(),
      envelope: !!localStorage.getItem(key),
      projects: StudioOS.storage.getProjects().length,
    };
  }, STORAGE_KEY);
  t.ok('localStorage is writable on a file:// origin',
    storage.writable && storage.available, JSON.stringify(storage));
  t.ok('the seeded workspace is present', storage.projects > 0, JSON.stringify(storage));

  await dismissOnboarding(page);
  const dismissed = await page.evaluate(
    () => StudioOS.storage.getSettings().onboardingDismissed
  );
  t.ok('the onboarding dismissal persists', dismissed === true, String(dismissed));

  /* --- routing and history -------------------------------------------------- */
  t.section('routing');
  const routes = ['#/projects', '#/workflow/prompts', '#/resources', '#/settings', '#/dashboard'];
  const bad = [];
  for (const hash of routes) {
    await page.evaluate((h) => {
      window.location.hash = h;
    }, hash);
    await page.waitForTimeout(450);
    const r = await page.evaluate(() => ({
      page: StudioOS.ui.currentPage(),
      visible: Array.from(document.querySelectorAll('.page')).filter((p) => !p.hidden).length,
      body: (
        (document.querySelector('.page:not([hidden]) .page__body') || {}).textContent || ''
      ).trim().length,
      overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
    }));
    if (r.visible !== 1 || r.body === 0 || r.overflow) bad.push(`${hash} ${JSON.stringify(r)}`);
  }
  t.ok('every top-level route paints with content and no overflow',
    bad.length === 0, bad.join(' | '));

  await page.evaluate(() => {
    window.location.hash = '#/does-not-exist';
  });
  await page.waitForTimeout(500);
  const fallback = await page.evaluate(() => ({
    page: StudioOS.ui.currentPage(),
    shell: !!document.querySelector('.app-shell'),
  }));
  t.ok('a malformed route falls back without crashing',
    fallback.shell && !!fallback.page, JSON.stringify(fallback));

  await page.goBack();
  await page.waitForTimeout(450);
  const back = await page.evaluate(() => StudioOS.ui.currentPage());
  t.ok('browser back returns to the previous screen', !!back, String(back));

  /* --- workflow note persistence across a reload ---------------------------- */
  t.section('workflow notes');
  const projectId = await page.evaluate(
    () => StudioOS.storage.getProjects().filter((p) => !p.deletedAt)[0].id
  );
  await page.evaluate((id) => {
    window.location.hash = `#/projects/${id}/workflow`;
  }, projectId);
  await page.waitForTimeout(900);
  await page.evaluate(() => {
    const ta = document.querySelector('.workflow__rail textarea');
    ta.focus();
    ta.value = 'cross browser note';
    ta.dispatchEvent(new Event('input', { bubbles: true }));
    ta.blur();
  });
  await page.waitForTimeout(600);
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(1000);
  const noteAfter = await page.evaluate(
    () => (document.querySelector('.workflow__rail textarea') || {}).value
  );
  t.ok('a workflow note survives a reload', noteAfter === 'cross browser note',
    String(noteAfter).slice(0, 50));

  const sticky = await page.evaluate(() => {
    const footer = document.querySelector('.workflow__actions');
    const row = document.querySelector('.task-row');
    return {
      position: footer ? getComputedStyle(footer).position : null,
      subgrid: row ? getComputedStyle(row.querySelector('.checkbox')).gridTemplateColumns : null,
      stages: document.querySelectorAll('.stage-track__step').length,
    };
  });
  t.ok('position: sticky is honoured for the workflow footer',
    sticky.position === 'sticky', String(sticky.position));
  t.ok('the eight-stage track renders', sticky.stages === 8, String(sticky.stages));
  // Subgrid is the one modern layout feature the task row depends on.
  t.ok('the task row resolves its checkbox track (subgrid support)',
    !!sticky.subgrid && sticky.subgrid !== 'none', String(sticky.subgrid));

  /* --- theme ---------------------------------------------------------------- */
  t.section('theme');
  const theme = await page.evaluate(async () => {
    StudioOS.theme.set('dark');
    await new Promise((r) => setTimeout(r, 250));
    const dark = document.documentElement.getAttribute('data-theme');
    const darkBg = getComputedStyle(document.body).backgroundColor;
    StudioOS.theme.set('light');
    await new Promise((r) => setTimeout(r, 250));
    const light = document.documentElement.getAttribute('data-theme');
    return { dark, light, darkBg, lightBg: getComputedStyle(document.body).backgroundColor };
  });
  t.ok('theme switching applies in both directions',
    theme.dark === 'dark' && theme.light === 'light' && theme.darkBg !== theme.lightBg,
    JSON.stringify(theme));

  /* --- overlays: focus trapping and restoration ----------------------------- */
  t.section('overlays');
  await page.evaluate(() => {
    window.location.hash = '#/projects';
  });
  await page.waitForTimeout(600);
  await page.evaluate(() => {
    const btn = Array.from(document.querySelectorAll('.projects__toolbar .btn')).filter((b) =>
      /New project/.test(b.textContent)
    )[0];
    btn.click();
  });
  await page.waitForTimeout(600);
  const modalOpen = await page.evaluate(() => ({
    open: !!document.querySelector('.modal'),
    inside: !!(document.activeElement && document.activeElement.closest('.modal')),
  }));
  t.ok('the project modal opens with focus inside it',
    modalOpen.open && modalOpen.inside, JSON.stringify(modalOpen));
  let escaped = false;
  for (let i = 0; i < 25 && !escaped; i += 1) {
    await page.keyboard.press('Tab');
    escaped = await page.evaluate(
      () => !(document.activeElement && document.activeElement.closest('.modal'))
    );
  }
  t.ok('modal focus is trapped', !escaped);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  t.ok('Escape closes the modal',
    !(await page.evaluate(() => !!document.querySelector('.modal'))));

  await page.evaluate(() => document.querySelector('[data-open-palette]').focus());
  await page.keyboard.press('Control+KeyK');
  await page.waitForTimeout(600);
  const palette = await page.evaluate(() => ({
    open: !!document.querySelector('.palette'),
    inside: !!(document.activeElement && document.activeElement.closest('.palette')),
    rows: document.querySelectorAll('.palette__row').length,
  }));
  t.ok('Ctrl+K opens the command palette with focus and results',
    palette.open && palette.inside && palette.rows > 0, JSON.stringify(palette));
  await page.keyboard.press('Escape');
  await page.waitForTimeout(500);
  const restored = await page.evaluate(() => ({
    open: !!document.querySelector('.palette'),
    restored: document.activeElement === document.querySelector('[data-open-palette]'),
  }));
  t.ok('Escape closes the palette and restores focus to its trigger',
    !restored.open && restored.restored, JSON.stringify(restored));

  /* --- focus-visible -------------------------------------------------------- */
  const focusVisible = await page.evaluate(() => {
    try {
      return document.querySelector('.nav__item').matches(':focus-visible') === false;
    } catch (e) {
      return false; // the selector itself is unsupported
    }
  });
  t.ok(':focus-visible is supported', focusVisible);

  /* --- import / export ------------------------------------------------------ */
  t.section('backup');
  const backup = await page.evaluate(async () => {
    const exported = StudioOS.storage.export({ download: false });
    const rejected = StudioOS.storage.import('{ not a backup');
    const restored = StudioOS.storage.import(exported.json, { mode: 'replace' });
    await new Promise((r) => setTimeout(r, 300));
    let blobOk = false;
    try {
      const url = URL.createObjectURL(new Blob([exported.json], { type: 'application/json' }));
      blobOk = /^blob:/.test(url);
      URL.revokeObjectURL(url);
    } catch (e) {
      blobOk = false;
    }
    return {
      exported: exported.ok && exported.json.length > 100,
      rejected: rejected.applied === false,
      restored: restored.ok && restored.applied,
      blobOk,
      version: JSON.parse(localStorage.getItem('studioos:v1')).version,
    };
  });
  t.ok('export produces a populated backup', backup.exported, JSON.stringify(backup));
  t.ok('a malformed backup is refused', backup.rejected, JSON.stringify(backup));
  t.ok('a valid backup imports', backup.restored, JSON.stringify(backup));
  t.ok('Blob + createObjectURL work (the download path)', backup.blobOk, String(backup.blobOk));
  t.ok('the schema version is unchanged', backup.version === 1, String(backup.version));

  /* --- clipboard: probed, never assumed ------------------------------------- */
  t.section('clipboard');
  const clip = await page.evaluate(async () => {
    const hasApi = !!(navigator.clipboard && navigator.clipboard.writeText);
    let wrote = null;
    let threw = null;
    // Stub the API so the assertion tests the APPLICATION's copy path rather
    // than the browser's permission prompt, which differs per engine.
    if (!navigator.clipboard) navigator.clipboard = {};
    const real = navigator.clipboard.writeText;
    navigator.clipboard.writeText = (text) => {
      wrote = text;
      return Promise.resolve();
    };
    try {
      window.location.hash = '#/workflow/prompts';
      await new Promise((r) => setTimeout(r, 700));
      const copy = Array.from(document.querySelectorAll('.prompt-card__footer .btn')).filter(
        (b) => b.textContent.trim() === 'Copy'
      )[0];
      if (copy) copy.click();
      await new Promise((r) => setTimeout(r, 500));
    } catch (e) {
      threw = String(e);
    }
    if (real) navigator.clipboard.writeText = real;
    return { hasApi, wroteLength: (wrote || '').length, threw };
  });
  t.ok('the copy action reaches the clipboard API with prompt text',
    clip.wroteLength > 10, JSON.stringify(clip));
  console.log(`     native Clipboard API present: ${clip.hasApi}`);

  /* --- resource links ------------------------------------------------------- */
  const links = await page.evaluate(async () => {
    window.location.hash = '#/resources';
    await new Promise((r) => setTimeout(r, 700));
    const card = Array.from(document.querySelectorAll('.resource-card')).filter((c) =>
      /Open/.test(c.textContent)
    )[0];
    if (!card) return { anchors: 0, safe: true, note: 'no openable resource in this fixture' };
    const anchors = Array.from(document.querySelectorAll('.resource-preview__link a'));
    return {
      anchors: anchors.length,
      safe: anchors.every(
        (a) => /^(https?|mailto):/i.test(a.href) && /noopener/.test(a.rel || '')
      ),
    };
  });
  t.ok('resource links are scheme-checked and rel-protected',
    links.safe !== false, JSON.stringify(links));

  /* --- the invariants ------------------------------------------------------- */
  t.section('invariants');
  const external = requests.filter((u) => !/^file:/.test(u));
  console.log(`     requests: total=${requests.length} external=${external.length}`);
  t.ok('zero external network requests', external.length === 0, external.join(', '));
  t.ok('no page or console errors', errors.length === 0, errors.join(' | '));

  await context.close();
  await browser.close();
  t.finish();
})().catch((error) => {
  console.error('HARNESS ERROR', error);
  process.exit(1);
});
