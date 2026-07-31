/**
 * StudioOS — Release-critical: accessibility smoke test
 * ============================================================================
 * The structural guarantees that are cheap to break and expensive to notice:
 * one h1 per page, no heading skips, named controls, no interactive nesting,
 * a modal that actually traps focus, and a palette that gives focus back.
 *
 *   node tests/accessibility.test.js
 */
'use strict';

const {
  launch,
  createRecorder,
  openApp,
  gotoHash,
  firstProjectId,
} = require('./helpers');

/** Heading outline of the visible page, plus any level skipped. */
const OUTLINE = () => {
  const page = document.querySelector('.page:not([hidden])');
  const headings = Array.from(page.querySelectorAll('h1,h2,h3,h4,h5,h6')).filter(
    (h) => h.getClientRects().length > 0
  );
  const skips = [];
  let last = 1;
  headings.forEach((h) => {
    const level = Number(h.tagName[1]);
    if (level > last + 1) skips.push(`${last}->${level} @ ${h.textContent.trim().slice(0, 24)}`);
    last = level;
  });
  return {
    h1: headings.filter((h) => h.tagName === 'H1').length,
    levels: Array.from(new Set(headings.map((h) => h.tagName))).join(','),
    skips,
    unnamedButtons: Array.from(page.querySelectorAll('button')).filter(
      (b) => !(b.getAttribute('aria-label') || b.textContent || '').trim()
    ).length,
    unnamedFields: Array.from(page.querySelectorAll('input,select,textarea')).filter(
      (f) =>
        !(
          f.getAttribute('aria-label') ||
          f.getAttribute('aria-labelledby') ||
          (f.id && document.querySelector(`label[for="${f.id}"]`)) ||
          f.closest('label')
        )
    ).length,
    nested: Array.from(page.querySelectorAll('button,a[href]')).filter((b) =>
      b.querySelector('button, a[href], input, select, textarea')
    ).length,
    progressbarsMissingValue: Array.from(page.querySelectorAll('[role="progressbar"]')).filter(
      (b) => b.getAttribute('aria-valuenow') === null || b.getAttribute('aria-valuemax') === null
    ).length,
  };
};

(async () => {
  const t = createRecorder('Accessibility release smoke');
  const browser = await launch();
  const page = await openApp(browser);
  const projectId = await firstProjectId(page);

  /* --- structure of every major page ------------------------------------- */
  t.section('page structure');
  const PAGES = [
    ['#/dashboard', 'Dashboard'],
    ['#/projects', 'Projects'],
    ['#/workflow', 'Workflow'],
    ['#/workflow/prompts', 'Prompt Library'],
    ['#/resources', 'Resources'],
    ['#/settings', 'Settings'],
    [`#/projects/${projectId}/overview`, 'Project workspace'],
  ];
  for (const [hash, label] of PAGES) {
    await gotoHash(page, hash);
    const a = await page.evaluate(OUTLINE);
    t.ok(`${label}: exactly one h1`, a.h1 === 1, String(a.h1));
    t.ok(`${label}: no heading level is skipped`, a.skips.length === 0,
      `${a.levels} :: ${a.skips.join(' | ')}`);
    t.ok(`${label}: every control and field has an accessible name`,
      a.unnamedButtons === 0 && a.unnamedFields === 0,
      `${a.unnamedButtons} buttons, ${a.unnamedFields} fields`);
    t.ok(`${label}: no nested interactive controls`, a.nested === 0, String(a.nested));
    t.ok(`${label}: every progressbar reports a value`,
      a.progressbarsMissingValue === 0, String(a.progressbarsMissingValue));
  }

  /* --- the corrected card headings, specifically -------------------------- */
  t.section('card heading levels');
  const CARDS = [
    ['#/projects', '.project-card__title', 'Projects', 'H2'],
    ['#/workflow/prompts', '.prompt-card__title', 'Prompt Library', 'H2'],
    ['#/resources', '.prompt-card__title', 'Resources', 'H2'],
  ];
  // Scoped to the visible page on purpose. Page containers are kept in the DOM
  // and toggled with `hidden`, so a document-wide selector also reaches cards
  // belonging to other screens — which legitimately carry a different level.
  for (const [hash, selector, label, expected] of CARDS) {
    await gotoHash(page, hash);
    const tags = await page.evaluate((s) => {
      const nodes = Array.from(document.querySelectorAll(`.page:not([hidden]) ${s}`));
      return { count: nodes.length, tags: Array.from(new Set(nodes.map((n) => n.tagName))) };
    }, selector);
    t.ok(`${label}: card titles are ${expected} directly under the page h1`,
      tags.count > 0 && tags.tags.length === 1 && tags.tags[0] === expected,
      JSON.stringify(tags));
  }
  // Inside a project the workspace title is already an h2, so cards stay h3.
  await gotoHash(page, `#/projects/${projectId}/templates`);
  const inProject = await page.evaluate(() => {
    const nodes = Array.from(
      document.querySelectorAll('.page:not([hidden]) .prompt-card__title')
    );
    return {
      count: nodes.length,
      tags: Array.from(new Set(nodes.map((n) => n.tagName))),
      workspaceTitle: (document.querySelector('.page:not([hidden]) .workspace__title') || {})
        .tagName,
    };
  });
  t.ok('inside a project, prompt cards stay h3 beneath the workspace h2',
    inProject.workspaceTitle === 'H2' &&
      (inProject.count === 0 || (inProject.tags.length === 1 && inProject.tags[0] === 'H3')),
    JSON.stringify(inProject));

  /* --- active navigation --------------------------------------------------- */
  t.section('navigation state');
  await gotoHash(page, '#/resources');
  const nav = await page.evaluate(() => {
    const items = Array.from(document.querySelectorAll('.nav__item'));
    return {
      current: items.filter((i) => i.getAttribute('aria-current') === 'page').length,
      currentIs: (items.filter((i) => i.getAttribute('aria-current') === 'page')[0] || {}).dataset
        .nav,
      named: items.every((i) => (i.textContent || '').trim().length > 0),
    };
  });
  t.ok('exactly one navigation item carries aria-current="page"',
    nav.current === 1 && nav.currentIs === 'resources' && nav.named, JSON.stringify(nav));

  /* --- modal focus containment --------------------------------------------- */
  t.section('modal focus containment');
  await gotoHash(page, '#/projects');
  await page.evaluate(() => {
    const button = Array.from(document.querySelectorAll('.projects__toolbar .btn')).filter((b) =>
      /New project/.test(b.textContent)
    )[0];
    button.click();
  });
  await page.waitForTimeout(500);
  const modalOpen = await page.evaluate(() => ({
    open: !!document.querySelector('.modal'),
    focusInside: !!(document.activeElement && document.activeElement.closest('.modal')),
  }));
  t.ok('the project modal opens with focus inside it',
    modalOpen.open && modalOpen.focusInside, JSON.stringify(modalOpen));

  let escaped = false;
  for (let i = 0; i < 30 && !escaped; i += 1) {
    await page.keyboard.press('Tab');
    escaped = await page.evaluate(
      () => !(document.activeElement && document.activeElement.closest('.modal'))
    );
  }
  t.ok('focus is trapped inside the modal', !escaped);
  await page.keyboard.press('Escape');
  await page.waitForTimeout(400);
  t.ok('Escape closes the modal',
    !(await page.evaluate(() => !!document.querySelector('.modal'))));

  /* --- command palette ------------------------------------------------------ */
  t.section('command palette');
  await page.evaluate(() => document.querySelector('[data-open-palette]').focus());
  await page.keyboard.press('Control+K');
  await page.waitForTimeout(500);
  const palette = await page.evaluate(() => ({
    open: !!document.querySelector('.palette'),
    focusInside: !!(document.activeElement && document.activeElement.closest('.palette')),
    rows: document.querySelectorAll('.palette__row').length,
  }));
  t.ok('Ctrl+K opens the palette with focus in its field and results listed',
    palette.open && palette.focusInside && palette.rows > 0, JSON.stringify(palette));

  let paletteEscaped = false;
  for (let i = 0; i < 30 && !paletteEscaped; i += 1) {
    await page.keyboard.press('Tab');
    paletteEscaped = await page.evaluate(
      () => !(document.activeElement && document.activeElement.closest('.palette'))
    );
  }
  t.ok('focus is trapped inside the palette', !paletteEscaped);

  await page.keyboard.press('Escape');
  await page.waitForTimeout(450);
  const closed = await page.evaluate(() => ({
    open: !!document.querySelector('.palette'),
    restored: document.activeElement === document.querySelector('[data-open-palette]'),
  }));
  t.ok('Escape closes the palette', !closed.open);
  t.ok('focus returns to the control that opened the palette',
    closed.restored, JSON.stringify(closed));

  /* --- visible focus --------------------------------------------------------- */
  t.section('visible focus');
  await gotoHash(page, '#/projects');
  let sawRing = false;
  for (let i = 0; i < 25 && !sawRing; i += 1) {
    await page.keyboard.press('Tab');
    sawRing = await page.evaluate(() => {
      const el = document.activeElement;
      if (!el || el === document.body || !el.matches(':focus-visible')) return false;
      const cs = getComputedStyle(el);
      return (cs.outlineStyle === 'solid' && parseFloat(cs.outlineWidth) >= 2) ||
        cs.boxShadow !== 'none';
    });
  }
  t.ok('keyboard focus is visibly indicated', sawRing);

  t.ok('no page or console errors during the accessibility sweep',
    page.errors.length === 0, page.errors.join(' | '));

  await browser.close();
  t.finish();
})().catch((error) => {
  console.error('HARNESS ERROR', error);
  process.exit(1);
});
