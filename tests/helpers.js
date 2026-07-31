/**
 * StudioOS — Shared test helpers
 * ============================================================================
 * Everything the tracked suites need in common: environment resolution, a tiny
 * assertion recorder, and a browser page already booted into the app.
 *
 * WHY THERE IS NO FRAMEWORK
 *   The repository has no package.json, no build step and no declared
 *   dependency, and the product must run straight from `file://`. Adding a test
 *   framework would add the first dependency this project has ever had. So the
 *   suites are plain Node scripts that drive the real `index.html` over
 *   `file://` — exactly the way StudioOS ships — and need no server.
 *
 *   Playwright and Chromium are resolved from the environment rather than
 *   declared. If neither can be found the suite exits 2 (SKIPPED), which is
 *   deliberately distinct from 0 so an unavailable browser can never be
 *   mistaken for a pass.
 *
 * ENVIRONMENT OVERRIDES (all optional)
 *   PLAYWRIGHT_MODULE    path to the playwright module
 *   CHROMIUM_EXECUTABLE  path to a Chromium binary
 *   PLAYWRIGHT_BROWSERS_PATH  directory holding chromium-<build>/
 */
'use strict';

const path = require('path');
const fs = require('fs');

/** The application entry point, as a file:// URL. */
const APP_URL = `file://${path.resolve(__dirname, '..', 'index.html')}`;
const STORAGE_KEY = 'studioos:v1';
const SCHEMA_VERSION = 1;

/** Exit code meaning "required tooling was unavailable" — never a pass. */
const EXIT_SKIPPED = 2;

/* ------------------------------------------------------------------------- */
/* Environment                                                                */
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
      /* try the next candidate */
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

/**
 * Launch Chromium, or exit 2 with a clear reason.
 * @returns {Promise<import('playwright').Browser>}
 */
async function launch() {
  const playwright = resolvePlaywright();
  if (!playwright) {
    console.log('SKIPPED — Playwright is not available in this environment.');
    console.log('          Install it, or set PLAYWRIGHT_MODULE, then re-run.');
    process.exit(EXIT_SKIPPED);
  }
  const executablePath = resolveChromium();
  try {
    return await playwright.chromium.launch(executablePath ? { executablePath } : {});
  } catch (error) {
    console.log('SKIPPED — no Chromium build could be launched: ' + String(error).split('\n')[0]);
    process.exit(EXIT_SKIPPED);
  }
  return null;
}

/* ------------------------------------------------------------------------- */
/* Assertions                                                                 */
/* ------------------------------------------------------------------------- */

/** A tiny recorder: `t.ok(name, condition, detail)` then `t.finish()`. */
function createRecorder(title) {
  const failures = [];
  let pass = 0;
  let fail = 0;
  console.log(`\n### ${title}`);
  return {
    ok(name, condition, detail) {
      if (condition) {
        pass += 1;
        console.log('  PASS  ' + name);
      } else {
        fail += 1;
        failures.push(name + (detail ? ' — ' + detail : ''));
        console.log('  FAIL  ' + name + (detail ? ' — ' + detail : ''));
      }
    },
    section(name) {
      console.log('\n  — ' + name);
    },
    get counts() {
      return { pass, fail };
    },
    /** Prints the summary and exits with 0 (all passed) or 1 (a failure). */
    finish() {
      console.log('-'.repeat(64));
      console.log(`${title} — PASS: ${pass}   FAIL: ${fail}`);
      if (failures.length) {
        console.log('Failures:');
        failures.forEach((f) => console.log('  - ' + f));
      }
      console.log('-'.repeat(64));
      process.exit(fail === 0 ? 0 : 1);
    },
  };
}

/* ------------------------------------------------------------------------- */
/* Pages                                                                      */
/* ------------------------------------------------------------------------- */

/**
 * A page with the app loaded over file://, onboarding dismissed unless asked
 * otherwise. Records page errors and console errors on `page.errors`.
 *
 * @param {import('playwright').Browser} browser
 * @param {Object} [options] { width, height, theme, keepOnboarding, hash }
 */
async function openApp(browser, options) {
  const o = options || {};
  const context = await browser.newContext({
    viewport: { width: o.width || 1440, height: o.height || 900 },
    colorScheme: o.theme || 'light',
    hasTouch: !!o.touch,
  });
  const page = await context.newPage();
  const errors = [];
  page.on('pageerror', (e) => errors.push(String(e)));
  page.on('console', (m) => {
    if (m.type() === 'error') errors.push('console: ' + m.text());
  });
  await page.goto(APP_URL, { waitUntil: 'load' });
  await page.waitForTimeout(700);
  if (!o.keepOnboarding) await dismissOnboarding(page);
  if (o.hash) await gotoHash(page, o.hash);
  page.errors = errors;
  page.context_ = context;
  return page;
}

/** First run shows the onboarding panel; Skip records the dismissal. */
async function dismissOnboarding(page) {
  await page.evaluate(() => {
    const skip = Array.from(document.querySelectorAll('.modal__footer .btn'))
      .filter((b) => b.textContent.trim() === 'Skip')[0];
    if (skip) skip.click();
  });
  await page.waitForTimeout(300);
}

/** Navigate within the running app (no reload). */
async function gotoHash(page, hash) {
  await page.evaluate((h) => {
    window.location.hash = h;
  }, hash);
  await page.waitForTimeout(600);
}

/**
 * Enter a route the way a cold deep link does: set the hash, then reload so the
 * app boots on it. A hash-only navigation never re-executes the application.
 */
async function hardEnter(page, hash) {
  await page.evaluate((h) => {
    window.location.hash = h;
  }, hash);
  await page.reload({ waitUntil: 'load' });
  await page.waitForTimeout(800);
  await dismissOnboarding(page);
}

/** The id of the first live project in the seeded workspace. */
function firstProjectId(page) {
  return page.evaluate(
    () => StudioOS.storage.getProjects().filter((p) => !p.deletedAt)[0].id
  );
}

/** Make every localStorage write throw, as a full disk or private mode would. */
const BREAK_STORAGE = `(function () {
  window.__realSetItem = window.localStorage.setItem.bind(window.localStorage);
  window.localStorage.setItem = function () {
    const e = new Error('quota'); e.name = 'QuotaExceededError'; throw e;
  };
})()`;

/** Undo BREAK_STORAGE. */
const REPAIR_STORAGE = `(function () {
  if (window.__realSetItem) window.localStorage.setItem = window.__realSetItem;
})()`;

module.exports = {
  APP_URL,
  STORAGE_KEY,
  SCHEMA_VERSION,
  EXIT_SKIPPED,
  launch,
  createRecorder,
  openApp,
  dismissOnboarding,
  gotoHash,
  hardEnter,
  firstProjectId,
  BREAK_STORAGE,
  REPAIR_STORAGE,
};
