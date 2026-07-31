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
 *   FIREFOX_EXECUTABLE   path to a Firefox binary
 *   WEBKIT_EXECUTABLE    path to a WebKit launcher
 *   PLAYWRIGHT_BROWSERS_PATH  directory holding <engine>-<build>/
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

/**
 * Where each engine keeps its executable inside a Playwright browsers
 * directory, and which variable pins it explicitly.
 */
const ENGINES = {
  chromium: { env: 'CHROMIUM_EXECUTABLE', dir: 'chromium', bin: ['chrome-linux', 'chrome'] },
  firefox: { env: 'FIREFOX_EXECUTABLE', dir: 'firefox', bin: ['firefox', 'firefox'] },
  webkit: { env: 'WEBKIT_EXECUTABLE', dir: 'webkit', bin: ['pw_run.sh'] },
};

/** Playwright finds its own browser unless this environment pins one. */
function resolveExecutable(engine) {
  const spec = ENGINES[engine];
  if (!spec) return null;
  if (process.env[spec.env]) return process.env[spec.env];
  const root = process.env.PLAYWRIGHT_BROWSERS_PATH || '/opt/pw-browsers';
  const pattern = new RegExp(`^${spec.dir}-\\d+$`);
  try {
    const build = fs
      .readdirSync(root)
      .filter((name) => pattern.test(name))
      // Numeric, not lexicographic: "chromium-99" must not beat "chromium-1194".
      .sort((a, b) => Number(a.split('-')[1]) - Number(b.split('-')[1]))
      .pop();
    if (!build) return null;
    const bin = path.join(root, build, ...spec.bin);
    return fs.existsSync(bin) ? bin : null;
  } catch (error) {
    return null;
  }
}

/**
 * Launch the suite browser, or exit 2 with a clear reason.
 *
 * Chromium unless TEST_BROWSER names another engine. The default is what the
 * standard release audit runs, so an engine that happens not to be installed
 * can never turn the standard suite red — it simply is not selected.
 *
 * @returns {Promise<import('playwright').Browser>}
 */
async function launch() {
  const engine = (process.env.TEST_BROWSER || 'chromium').toLowerCase();
  const playwright = resolvePlaywright();
  if (!playwright) {
    console.log('SKIPPED — Playwright is not available in this environment.');
    console.log('          Install it, or set PLAYWRIGHT_MODULE, then re-run.');
    process.exit(EXIT_SKIPPED);
  }
  if (!ENGINES[engine]) {
    console.log(`SKIPPED — unknown TEST_BROWSER "${engine}". Expected one of: ` +
      Object.keys(ENGINES).join(', ') + '.');
    process.exit(EXIT_SKIPPED);
  }
  const executablePath = resolveExecutable(engine);
  try {
    return await playwright[engine].launch(executablePath ? { executablePath } : {});
  } catch (error) {
    console.log(`SKIPPED — no ${engine} build could be launched: ` +
      String(error).split('\n')[0]);
    process.exit(EXIT_SKIPPED);
  }
  return null;
}

/**
 * Launch a named engine for the cross-browser suite.
 *
 * Returns null — never a partially-working stand-in — when the requested engine
 * is not installed or refuses to start, so the caller can exit 2 (SKIPPED). An
 * unavailable browser must never be able to read as a pass, and must never be
 * silently substituted with a different one.
 *
 * @param {'chromium'|'firefox'|'webkit'} name
 * @returns {Promise<{browser: import('playwright').Browser, name: string, version: string}|null>}
 */
async function resolveBrowser(name) {
  const engine = String(name || '').toLowerCase();
  if (!ENGINES[engine]) {
    console.log(`SKIPPED — unknown browser "${name}". Expected one of: ` +
      Object.keys(ENGINES).join(', ') + '.');
    return null;
  }
  const playwright = resolvePlaywright();
  if (!playwright) {
    console.log('SKIPPED — Playwright is not available in this environment.');
    console.log('          Install it, or set PLAYWRIGHT_MODULE, then re-run.');
    return null;
  }
  const executablePath = resolveExecutable(engine);
  try {
    const browser = await playwright[engine].launch(
      executablePath ? { executablePath } : {}
    );
    return { browser, name: engine, version: browser.version() };
  } catch (error) {
    console.log(`SKIPPED — ${engine} could not be launched: ` + String(error).split('\n')[0]);
    console.log(`          Install it (npx playwright install ${engine}), or set ` +
      `${ENGINES[engine].env}, then re-run.`);
    return null;
  }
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

/**
 * Make every localStorage write throw, as a full disk or private mode would.
 *
 * The patch goes on Storage.prototype, NOT on the localStorage instance. A
 * Storage object exposes its keys as named properties, so in Firefox and WebKit
 * `localStorage.setItem = fn` does not shadow the method at all — it stores a
 * key literally called "setItem" whose value is the function source, leaving the
 * real method in place. The injection would silently fail to install (and
 * pollute the workspace on the way past). The prototype property is writable and
 * configurable in Chromium, Firefox and WebKit alike.
 */
const BREAK_STORAGE = `(function () {
  var proto = Object.getPrototypeOf(window.localStorage);
  if (!window.__realSetItem) window.__realSetItem = proto.setItem;
  proto.setItem = function () {
    var e = new Error('quota'); e.name = 'QuotaExceededError'; throw e;
  };
})()`;

/** Undo BREAK_STORAGE. */
const REPAIR_STORAGE = `(function () {
  var proto = Object.getPrototypeOf(window.localStorage);
  if (window.__realSetItem) proto.setItem = window.__realSetItem;
})()`;

/**
 * Count writes to one storage key without changing behaviour. Same prototype
 * reasoning as BREAK_STORAGE. Returns the source of an IIFE that installs the
 * counter; read `window.__writeCount` and call `window.__stopCounting()`.
 */
const COUNT_WRITES = (key) => `(function () {
  var proto = Object.getPrototypeOf(window.localStorage);
  var real = proto.setItem;
  window.__writeCount = 0;
  proto.setItem = function (k, v) {
    if (k === ${JSON.stringify(key)}) window.__writeCount += 1;
    return real.call(this, k, v);
  };
  window.__stopCounting = function () { proto.setItem = real; };
})()`;

module.exports = {
  APP_URL,
  STORAGE_KEY,
  SCHEMA_VERSION,
  EXIT_SKIPPED,
  launch,
  resolveBrowser,
  createRecorder,
  openApp,
  dismissOnboarding,
  gotoHash,
  hardEnter,
  firstProjectId,
  BREAK_STORAGE,
  REPAIR_STORAGE,
  COUNT_WRITES,
};
