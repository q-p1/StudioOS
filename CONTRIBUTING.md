# Contributing to StudioOS

This describes how StudioOS is actually built, not an aspiration. It reflects the
workflow used to take the product from scaffold to v1.0.

---

## The one rule everything else follows from

**StudioOS must run by opening `index.html` from the filesystem.**

That single constraint decides most of the architecture, and any change that
breaks it is wrong no matter how good it looks:

- **No build step, no bundler, no transpiler.** The source *is* the shipped app.
  What you edit is what the user runs.
- **No package manager, no dependency.** There is no `package.json` and adding
  one is a product decision, not an implementation detail.
- **No ES modules.** Under `file://`, browsers block `<script type="module">` and
  `import`/`export` via CORS — the same restriction that blocks `fetch()` of
  local JSON.
- **No network requests at runtime.** No CDN, no web fonts, no analytics, no API.
  Assets are bundled; seed data is embedded as JavaScript.

---

## Coding conventions

### JavaScript

- Each file is a **classic script wrapped in an IIFE**, registering its public
  API on the single global namespace `StudioOS`.
- Load order is explicit in `index.html` and follows the dependency chain:
  `config → constants → utils → schema → migrations → backup → seed-data →
  storage → theme → router → icons → components → keyboard → ui → modules → app`.
- Modern ES2015+ is fine — `const`/`let`, arrow functions, template literals,
  classes. The code is written so a later move to real ES modules would be
  mechanical.
- **One storage boundary.** Features call `StudioOS.storage.*` and never
  `localStorage` directly. There is exactly one documented exception (the theme
  pre-paint cache), explained in `js/theme.js`.
- Keep modules single-responsibility with a documented public API. If a file
  needs a paragraph to explain what it is for, put that paragraph at the top.
- Comments explain **why**, not what. The surrounding code sets the density —
  match it.

### CSS

- Seven layers, linked individually in cascade order: **reset → variables →
  style → layout → components → modules → utilities**.
- **Design tokens only.** Every colour, space, size, radius, duration and weight
  comes from `variables.css`. No raw hex, no magic numbers.
- Put a rule in the layer that owns it. A screen-specific rule belongs in
  `modules.css`, not in `components.css`.
- Touch-target floors are keyed on `(pointer: coarse)`, never on width — a
  narrow window on a desktop is not a phone.
- Honour `prefers-reduced-motion`; the global net is in `reset.css`.

### Accessibility — not optional

- WCAG 2.1 AA contrast (4.5:1) in **both** themes, measured against the
  composited background actually behind the element.
- Exactly one `h1` per screen, no skipped heading levels. Card titles take the
  level their context requires.
- Every control and field has an accessible name. No nested interactive elements.
- Visible `:focus-visible` ring on everything focusable.
- Overlays trap focus and return it to the control that opened them.
- 44 × 44 minimum targets under a coarse pointer, in both axes.

**Compute contrast before you apply a colour, then re-measure on the rendered
node.** Reasoning about tints on paper is how contrast regressions ship.

---

## Branching model

`main` is the default branch. `release/v1.0` carries the release line.

Work happens on short-lived branches taken from the appropriate base and merged
back with `--no-ff` so the shape of the work survives in history:

| Prefix | For |
|---|---|
| `feature/` | Product work. |
| `fix/` | Corrections to shipped behaviour. |
| `qa/` | Test and QA programmes. |
| `docs/` | Documentation and packaging. |

Rules that were enforced throughout this project and should stay enforced:

- **Never rewrite published history.** No amend, no squash, no reorder, no force
  push to a shared branch.
- **Never push to a branch you were not asked to push to.**
- A merged pull request is finished. Follow-up work starts a new branch from the
  updated base — it never stacks on merged history.
- Merges are explicit and authorised, not incidental.

---

## Commit style

Conventional-commit prefixes: `feat:`, `fix:`, `test:`, `docs:`, `chore:`,
`refactor:`, `perf:`.

The subject line says what changed. **The body says why, and what it cost.** A
useful commit message in this repository looks like:

```
fix: resolve browser acceptance defects

B-1 (High) — Workflow > Pipeline template rows collapsed at 390px on touch

  Under a coarse pointer the four row actions take the 44px floor, growing the
  action cluster from 116px to 188px. That cluster is flex: 0 0 auto and the
  checkbox holds min-width: 44px, so ... the label absorbed the whole deficit:
  zero width, one character per line, and a row 562px tall instead of 79px.

  Reproduced identically in Chromium, Firefox and WebKit — a product defect
  that only cross-engine touch testing surfaced, not a browser difference.

  Fix: let the row wrap ... Rows are now 116px on all three engines.

Verified: 113/113 tracked assertions on Chromium, Firefox and WebKit ...
```

Separate concerns into separate commits. Production changes and the tests that
cover them may be split (`fix:` then `test:`); mixing a refactor into a bug fix
makes both harder to review and to revert.

Do not create empty commits.

---

## Testing expectations

Read `tests/README.md` first.

Before you open a change for review:

```sh
node tests/run-release-audit.js          # must exit 0
node tests/cross-browser-smoke.test.js   # if you touched layout or storage
```

And:

- **New behaviour needs a tracked assertion**, in an existing suite where one
  fits.
- **Prove your test can fail.** Break the thing it guards, watch it go red, put
  it back. This has caught several assertions in this repository that passed for
  the wrong reason — a timing window too generous to notice the bug, a threshold
  sitting exactly on the measured value, a selector pinned to markup rather than
  intent.
- **Never edit a test merely to make it pass.** A test may be corrected only when
  it is demonstrably asserting something that is not the agreed behaviour — and
  the correction is explained in the commit.
- **Exit code `2` is SKIPPED, not passed.** If a suite skipped, nothing ran.
- A layout change is not verified until it has been measured under a **coarse
  pointer** as well as a fine one, and in **both** themes.

Suites are cheap to run and expensive to skip. Run them.

---

## Review expectations

A change is ready for review when:

- The scope matches what was asked. Nothing was quietly widened, narrowed, or
  transformed along the way.
- Files outside the agreed scope are untouched. If a fix genuinely requires
  reaching outside it, **stop and say so** with the defect, reproduction,
  severity and the smallest proposed fix — do not just make the change.
- The release audit passes and any new assertion has been proven sensitive.
- No production file changed unintentionally: check `git status` before
  committing, and read your own diff.
- Findings are reported honestly. A test that could not run is reported as
  skipped, not as passing. Coverage that was not performed is not claimed.
- Screenshots or measurements back up any visual claim.

Reviewers should push back on: hard-coded values that bypass tokens, new
`localStorage` access outside the storage service, anything that would require a
build step or a network request, contrast asserted rather than measured, and
tests that cannot fail.

---

## Release process

1. Confirm the base branch is at the intended commit and the tree is clean.
2. `node tests/run-release-audit.js` — exit `0`, 113 assertions.
3. Cross-browser smoke on every engine available; record which were **not**
   available rather than omitting them.
4. Update `CHANGELOG.md` and `RELEASE.md`. Do not fabricate history.
5. Confirm `js/config.js` carries the right `version` and `debug: false`.
6. Confirm `LICENSE` is the intended text — see the note in `RELEASE.md`.
7. Merge with `--no-ff`, preserving every commit.
8. Package per the steps in `RELEASE.md` and verify the extracted zip opens and
   runs with no build and no server.

---

## Reporting a bug

Include the browser and version, the operating system, the screen size, the
route (`#/…`), what you expected, what happened, and — if it is visual — a
screenshot. If it involves saved data, say whether the workspace came from the
seed content, your own work, or an imported backup.

For anything security-related, read `SECURITY.md` first.
