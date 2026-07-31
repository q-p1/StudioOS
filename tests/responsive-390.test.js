/**
 * StudioOS — Responsive regression: stage rows at 390px
 * ============================================================================
 * Guards one confirmed defect and the fix for it.
 *
 * THE DEFECT
 *   `.stage-row__name` sets `min-width: 0` so its grid track can shrink, but its
 *   children cannot break internally. At a 390px viewport the current stage's
 *   name plus its "current" pill wants ~120px in a ~98px track, so the pill
 *   painted about 10px into the adjacent task-count column. The fix lets the
 *   name cell wrap, dropping the pill to a second line instead.
 *
 * WHY IT IS SHAPED LIKE THIS
 *   The repository has no test runner, no build step and no dependencies, and
 *   the product is required to run straight from `file://`. So this file drives
 *   the real `index.html` over `file://` — exactly how StudioOS ships — and
 *   needs no server. Playwright is resolved from the environment rather than
 *   declared as a dependency, so nothing is added to the repository itself.
 *
 * RUN
 *   node tests/responsive-390.test.js
 *
 * EXIT CODES
 *   0  all assertions passed
 *   1  an assertion failed (a real regression)
 *   2  skipped — Playwright or a Chromium build was not found in this
 *      environment. Deliberately distinct from success so a skip is never
 *      mistaken for a pass.
 *
 * ENVIRONMENT OVERRIDES (both optional)
 *   PLAYWRIGHT_MODULE   path to the playwright module
 *   CHROMIUM_EXECUTABLE path to a Chromium binary
 */
'use strict';

const path = require('path');
const fs = require('fs');

const APP = `file://${path.resolve(__dirname, '..', 'index.html')}`;
const VIEWPORT = { width: 390, height: 844 };

/* ------------------------------------------------------------------------- */
/* Environment resolution                                                     */
/* ------------------------------------------------------------------------- */

function resolvePlaywright() {
  const candidates = [
    process.env.PLAYWRIGHT_MODULE,
    'playwright',
    '/opt/node22/lib/node_modules/playwright',
    '/usr/lib/node_modules/playwright',
    '/usr/local/lib/node_modules/playwright',
  ].filter(Boolean);
  for (const candidate of candidates) {
    try {
      return require(candidate);
    } catch (error) {
      /* try the next one */
    }
  }
  return null;
}

/** Playwright finds its own browser unless this environment pins one. */
function resolveChromium() {
  if (process.env.CHROMIUM_EXECUTABLE) return process.env.CHROMIUM_EXECUTABLE;
  const root = process.env.PLAYWRIGHT_BROWSERS_PATH || '/opt/pw-browsers';
  try {
    const build = fs
      .readdirSync(root)
      .filter((name) => /^chromium-\d+$/.test(name))
      .sort()
      .pop();
    if (!build) return null;
    const bin = path.join(root, build, 'chrome-linux', 'chrome');
    return fs.existsSync(bin) ? bin : null;
  } catch (error) {
    return null;
  }
}

/* ------------------------------------------------------------------------- */
/* Assertions, measured in the page                                           */
/* ------------------------------------------------------------------------- */

/**
 * Measure every stage row on the project Overview tab.
 *
 * `.stage-row__name` does not clip, so its own box is not where the ink stops:
 * the widest painted child is. Both the scroll width and each child's rect are
 * taken, and the larger is what must stay out of the count column.
 */
const MEASURE = () => {
  const rows = Array.from(document.querySelectorAll('.stage-row'));
  return rows.map((row) => {
    const name = row.querySelector('.stage-row__name');
    const count = row.querySelector('.stage-row__count');
    const pill = row.querySelector('.stage-row__current');
    const nameBox = name.getBoundingClientRect();
    const countBox = count.getBoundingClientRect();
    const paintedRight = Math.max(
      nameBox.left + name.scrollWidth,
      ...Array.from(name.children).map((child) => child.getBoundingClientRect().right)
    );
    return {
      label: name.textContent.trim(),
      isCurrent: row.classList.contains('is-current'),
      paintedRight: Math.round(paintedRight),
      nameRight: Math.round(nameBox.right),
      countLeft: Math.round(countBox.left),
      pillRight: pill ? Math.round(pill.getBoundingClientRect().right) : null,
      pillInsideName: pill
        ? pill.getBoundingClientRect().right <= nameBox.right + 0.5
        : null,
    };
  });
};

(async () => {
  const playwright = resolvePlaywright();
  if (!playwright) {
    console.log('SKIPPED — Playwright is not available in this environment.');
    console.log('         Install it, or set PLAYWRIGHT_MODULE, then re-run.');
    process.exit(2);
  }
  const executablePath = resolveChromium();

  let pass = 0;
  let fail = 0;
  const failures = [];
  const ok = (name, condition, detail) => {
    if (condition) {
      pass += 1;
      console.log('  PASS  ' + name);
    } else {
      fail += 1;
      failures.push(name + (detail ? ' — ' + detail : ''));
      console.log('  FAIL  ' + name + (detail ? ' — ' + detail : ''));
    }
  };

  let browser;
  try {
    browser = await playwright.chromium.launch(executablePath ? { executablePath } : {});
  } catch (error) {
    console.log('SKIPPED — no Chromium build could be launched: ' + String(error).split('\n')[0]);
    process.exit(2);
  }

  console.log(`Stage rows at ${VIEWPORT.width}px — ${APP}`);

  for (const theme of ['light', 'dark']) {
    const context = await browser.newContext({ viewport: VIEWPORT, colorScheme: theme });
    const page = await context.newPage();
    const errors = [];
    page.on('pageerror', (e) => errors.push(String(e)));

    await page.goto(APP, { waitUntil: 'load' });
    await page.waitForTimeout(700);

    // First run shows the onboarding panel; Skip records the dismissal.
    await page.evaluate(() => {
      const skip = Array.from(document.querySelectorAll('.modal__footer .btn'))
        .filter((b) => b.textContent.trim() === 'Skip')[0];
      if (skip) skip.click();
    });
    await page.waitForTimeout(300);

    // The stage list lives on a project's Overview tab.
    const projectId = await page.evaluate(
      () => StudioOS.storage.getProjects().filter((p) => !p.deletedAt)[0].id
    );
    await page.evaluate((id) => {
      window.location.hash = `#/projects/${id}/overview`;
    }, projectId);
    await page.waitForTimeout(700);

    const narrow = await page.evaluate(() => ({
      width: document.documentElement.clientWidth,
      rail: Math.round(document.querySelector('.app-shell__sidebar').getBoundingClientRect().width),
      rows: document.querySelectorAll('.stage-row').length,
      wraps: getComputedStyle(document.querySelector('.stage-row__name')).flexWrap,
    }));
    ok(
      `(${theme}) the app is genuinely laid out at ${VIEWPORT.width}px`,
      narrow.width === VIEWPORT.width && narrow.rail === 64,
      JSON.stringify(narrow)
    );
    ok(`(${theme}) all eight stage rows render`, narrow.rows === 8, String(narrow.rows));
    ok(`(${theme}) the name cell is allowed to wrap`, narrow.wraps === 'wrap', narrow.wraps);

    const measured = await page.evaluate(MEASURE);
    const current = measured.filter((r) => r.isCurrent);

    const collisions = measured.filter((r) => r.paintedRight > r.countLeft + 1);
    ok(
      `(${theme}) no stage-row name paints into the task-count column`,
      collisions.length === 0,
      JSON.stringify(collisions)
    );

    ok(
      `(${theme}) exactly one row is marked current`,
      current.length === 1,
      String(current.length)
    );
    ok(
      `(${theme}) the current-stage pill stays inside the name column`,
      current.length === 1 && current[0].pillInsideName === true,
      JSON.stringify(current)
    );
    ok(`(${theme}) no page errors`, errors.length === 0, errors.join(' | '));

    console.log(`  current row: ${JSON.stringify(current[0] || null)}`);
    await context.close();
  }

  await browser.close();
  console.log('='.repeat(64));
  console.log(`PASS: ${pass}   FAIL: ${fail}`);
  if (failures.length) {
    console.log('\nFailures:');
    failures.forEach((f) => console.log('  - ' + f));
  }
  console.log('='.repeat(64));
  process.exit(fail === 0 ? 0 : 1);
})().catch((error) => {
  console.error('HARNESS ERROR', error);
  process.exit(1);
});
