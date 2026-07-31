/**
 * StudioOS — Release-critical: application boot and routing
 * ============================================================================
 * The app is a hash-routed single page loaded from `file://`. If a route fails
 * to paint, or a malformed hash takes the app down, nothing else matters — so
 * every supported area is entered cold (hash set, then reload) and checked for
 * a correct, single, non-empty page.
 *
 *   node tests/boot-and-routes.test.js
 */
'use strict';

const {
  launch,
  createRecorder,
  openApp,
  hardEnter,
  gotoHash,
  firstProjectId,
} = require('./helpers');

(async () => {
  const t = createRecorder('Boot and routes');
  const browser = await launch();
  const page = await openApp(browser);
  const projectId = await firstProjectId(page);

  /** Everything a correctly rendered route must be true of at once. */
  const inspect = () =>
    page.evaluate(() => {
      const active = document.querySelector('.nav__item.is-active');
      const visible = Array.from(document.querySelectorAll('.page')).filter((p) => !p.hidden);
      const body = document.querySelector('.page:not([hidden]) .page__body');
      return {
        page: StudioOS.ui.currentPage(),
        title: (document.querySelector('.page:not([hidden]) .page__title') || {}).textContent,
        visiblePages: visible.length,
        shells: document.querySelectorAll('.app-shell').length,
        h1: document.querySelectorAll('.page:not([hidden]) h1').length,
        nav: active ? active.dataset.nav : null,
        ariaCurrent: active ? active.getAttribute('aria-current') : null,
        bodyLength: ((body || {}).textContent || '').trim().length,
        overflow: document.documentElement.scrollWidth > document.documentElement.clientWidth,
      };
    });

  /* --- the file:// launch itself ---------------------------------------- */
  t.section('file:// launch');
  const boot = await inspect();
  t.ok('the app boots from file:// onto the Dashboard',
    boot.page === 'dashboard' && boot.shells === 1, JSON.stringify(boot));
  t.ok('exactly one page is visible at boot', boot.visiblePages === 1, String(boot.visiblePages));

  /* --- every supported area, entered cold -------------------------------- */
  t.section('cold entry and hard refresh');
  const ROUTES = [
    ['#/dashboard', 'dashboard', 'Dashboard'],
    ['#/projects', 'projects', 'Projects'],
    [`#/projects/${projectId}/overview`, 'projects', 'Projects'],
    [`#/projects/${projectId}/workflow`, 'projects', 'Projects'],
    ['#/workflow/prompts', 'workflow', 'Workflow'],
    ['#/resources', 'resources', 'Resources'],
    ['#/settings', 'settings', 'Settings'],
    ['#/settings/data', 'settings', 'Settings'],
  ];
  for (const [hash, expectedPage, expectedTitle] of ROUTES) {
    await hardEnter(page, hash);
    const r = await inspect();
    t.ok(`${hash} paints correctly on a cold load`,
      r.page === expectedPage &&
        r.title === expectedTitle &&
        r.visiblePages === 1 &&
        r.shells === 1 &&
        r.h1 === 1 &&
        r.nav === expectedPage &&
        r.ariaCurrent === 'page' &&
        r.bodyLength > 0 &&
        !r.overflow,
      JSON.stringify(r));
  }

  // A second reload on the last route proves refresh is idempotent.
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(800);
  const refreshed = await inspect();
  t.ok('a hard refresh restores the same route',
    refreshed.page === 'settings' && refreshed.visiblePages === 1 && refreshed.shells === 1,
    JSON.stringify(refreshed));

  /* --- the workspace deep link keeps its tab ----------------------------- */
  t.section('project workspace deep link');
  await hardEnter(page, `#/projects/${projectId}/workflow`);
  const workspace = await page.evaluate(() => ({
    workspace: !!document.querySelector('.workspace__header'),
    workflow: !!document.querySelector('.workflow'),
    list: !!document.querySelector('.projects__toolbar'),
    stages: document.querySelectorAll('.stage-track__step').length,
  }));
  t.ok('a workspace deep link opens the project on the requested tab',
    workspace.workspace && workspace.workflow && !workspace.list && workspace.stages === 8,
    JSON.stringify(workspace));

  /* --- fallbacks --------------------------------------------------------- */
  t.section('malformed and invalid routes');
  const MALFORMED = [
    '#/does-not-exist',
    '#/projects/nope-not-a-real-id',
    '#/projects/nope/workflow',
    '#/%E0%A4%A',
    '#/projects/%%%/overview',
    '#/../../etc/passwd',
    '#/settings/not-a-section',
    '#//////',
  ];
  for (const hash of MALFORMED) {
    await hardEnter(page, hash);
    const r = await inspect();
    t.ok(`${hash} falls back to a working screen`,
      r.shells === 1 && !!r.page && r.visiblePages === 1 && r.bodyLength > 0,
      JSON.stringify(r));
  }

  await hardEnter(page, '#/nope');
  const unknown = await page.evaluate(() => ({
    page: StudioOS.ui.currentPage(),
    hash: window.location.hash,
  }));
  t.ok('an unknown hash replaces to the Dashboard',
    unknown.page === 'dashboard' && /dashboard/.test(unknown.hash), JSON.stringify(unknown));

  await hardEnter(page, '#/projects/ghost-id');
  const ghost = await page.evaluate(() => ({
    page: StudioOS.ui.currentPage(),
    hash: window.location.hash,
    list: !!document.querySelector('.projects__toolbar'),
  }));
  t.ok('an invalid project id falls back to the project list',
    ghost.page === 'projects' && ghost.list && !/ghost-id/.test(ghost.hash),
    JSON.stringify(ghost));

  /* --- history ----------------------------------------------------------- */
  t.section('browser history');
  await hardEnter(page, '#/dashboard');
  for (const id of ['projects', 'workflow', 'resources']) {
    await gotoHash(page, `#/${id}`);
  }
  const back = [];
  for (let i = 0; i < 3; i += 1) {
    await page.goBack();
    await page.waitForTimeout(400);
    back.push(await page.evaluate(() => StudioOS.ui.currentPage()));
  }
  t.ok('back walks the history in reverse',
    back.join(',') === 'workflow,projects,dashboard', back.join(','));
  await page.goForward();
  await page.waitForTimeout(400);
  const forward = await page.evaluate(() => StudioOS.ui.currentPage());
  t.ok('forward returns along the same path', forward === 'projects', forward);

  t.ok('no page or console errors across every route',
    page.errors.length === 0, page.errors.join(' | '));

  await browser.close();
  t.finish();
})().catch((error) => {
  console.error('HARNESS ERROR', error);
  process.exit(1);
});
