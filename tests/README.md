# StudioOS — Tests

The test suites in this directory drive the **real `index.html` over `file://`**,
exactly the way StudioOS ships. There is no server, no fixture app, and no
harness copy of the product.

---

## Why there is no test framework

StudioOS has no `package.json`, no build step, no bundler and no declared
dependency. Adding a test framework would add the first dependency this project
has ever had, and the product's core promise is that the folder *is* the app.

So every suite is a plain Node script. Playwright and its browsers are **resolved
from the environment rather than declared**. If they cannot be found, a suite
exits `2` (SKIPPED) — deliberately distinct from `0`, so a missing browser can
never be mistaken for a pass.

---

## Permanent tracked tests

These are release-critical and live in the repository. They are the gate.

| File | Assertions | What it guards |
|---|---|---|
| `boot-and-routes.test.js` | 25 | Boot from `file://`; every route entered cold; hard refresh; workspace deep links; malformed and invalid routes; back/forward history. |
| `persistence.test.js` | 13 | A failed write throws rather than reporting success; the durable copy survives; blur and navigation flush pending edits; a failing flush blocks a stage change; a typing burst produces one write; notes survive a refresh. |
| `backup-and-recovery.test.js` | 12 | Export round-trips; malformed backups are refused whole; a corrupt envelope recovers and announces itself; a second tab's newer data is never silently overwritten. |
| `accessibility.test.js` | 49 | One `h1` per page and no skipped levels on every screen; every control and field named; no nested interactives; progressbars report values; modal and palette focus trapping and restoration; a visible focus ring. |
| `responsive-390.test.js` | 14 | The confirmed 390 px stage-row defect and its fix, in both themes. |
| **Total** | **113** | |

| File | Assertions | What it guards |
|---|---|---|
| `cross-browser-smoke.test.js` | 41 | Only what differs *between engines*: `file://` boot and storage on an opaque origin, routing and history, note persistence across a reload, `position: sticky`, CSS `subgrid`, `:focus-visible`, theme switching, focus trapping and restoration, `Blob` export/import, the clipboard copy path, coarse-pointer touch targets and the narrow-screen row layout, and zero external requests. |

`helpers.js` is shared infrastructure, not a suite: environment resolution, the
assertion recorder, a page already booted into the app, and the storage
fault-injection snippets.

`run-release-audit.js` runs the five tracked suites and prints one verdict.

---

## Required tools

- **Node.js** (any version that can run the repository's scripts; developed
  against Node 22).
- **Playwright**, resolved from the environment — installed globally, or pointed
  at with `PLAYWRIGHT_MODULE`.
- At least one **browser build**. Chromium is the default; Firefox and WebKit are
  optional and only needed for cross-engine runs.

Nothing is installed into the repository. If you need browsers:

```sh
npx playwright install chromium firefox webkit
npx playwright install-deps webkit    # Linux: WebKit needs system libraries
```

---

## Environment variables

All optional.

| Variable | Effect |
|---|---|
| `TEST_BROWSER` | Which engine the **tracked suites** run on: `chromium` (default), `firefox`, `webkit`. All five honour it. |
| `BROWSER` | Which engine `cross-browser-smoke.test.js` runs on, if no argument is given. |
| `PLAYWRIGHT_MODULE` | Path to the Playwright module, when it is not on the default resolution path. |
| `PLAYWRIGHT_BROWSERS_PATH` | Directory holding `chromium-<build>/`, `firefox-<build>/`, `webkit-<build>/`. Defaults to `/opt/pw-browsers`. |
| `CHROMIUM_EXECUTABLE` | Pin a specific Chromium binary. |
| `FIREFOX_EXECUTABLE` | Pin a specific Firefox binary. |
| `WEBKIT_EXECUTABLE` | Pin a specific WebKit launcher. |

`TEST_BROWSER` defaults to Chromium on purpose: an engine that happens not to be
installed can never turn the standard release audit red.

---

## Running

```sh
# The gate — all five tracked suites, one verdict
node tests/run-release-audit.js

# A single suite
node tests/accessibility.test.js
node tests/responsive-390.test.js

# The tracked suites on another engine
TEST_BROWSER=firefox node tests/run-release-audit.js
TEST_BROWSER=webkit  node tests/persistence.test.js

# Cross-browser smoke, one engine at a time
node tests/cross-browser-smoke.test.js            # chromium (default)
node tests/cross-browser-smoke.test.js firefox
BROWSER=webkit node tests/cross-browser-smoke.test.js
```

---

## Exit codes

| Code | Meaning |
|---|---|
| `0` | Every assertion passed. |
| `1` | A real failure — an assertion failed, or the harness itself errored. |
| `2` | **SKIPPED.** The required browser or Playwright could not be found or launched. Never treat this as a pass. |

`run-release-audit.js` reports `0` only when every suite passed, `1` if any
failed, and `2` if **any** suite skipped. A partially skipped audit is not a
green audit — exiting `0` there would let a run in which most assertions never
executed read as success to anything checking the exit code.

---

## Interpreting failures

Each assertion prints its name and, on failure, a JSON detail blob with the
measured values. Read that first — it usually names the defect outright.

Three traps have bitten this suite before and are worth knowing:

1. **Hidden pages are still in the DOM.** The five page containers are toggled
   with `hidden` and never rebuilt, so a document-wide selector also reaches
   screens that are not showing. Scope to `.page:not([hidden])`.
2. **Collapsed panels are not rendered rows.** Stage templates live inside
   `<details>`. Measuring a closed panel yields sizes that mean nothing — open it
   first. This is how a high-severity layout defect was very nearly missed.
3. **A hash-only navigation never re-executes the app.** `page.goto()` with only
   a fragment difference is a same-document navigation. Use `hardEnter()`, which
   sets the hash and then reloads.

If a suite reports **SKIPPED**, nothing was tested. Install the browser or set
the relevant environment variable and run it again.

---

## Temporary QA tooling — not in this repository

The Prompt 8 browser-and-customer testing programme used several **throwaway
harnesses** that are deliberately **not tracked**: the full responsive matrix
sweep (viewport × colour scheme × pointer type × engine), the large-data and
performance measurements (0/1/10/50/200 projects), the five internal customer
scenario walkthroughs, and assorted diagnostic probes.

They were written to answer specific questions once, they encode
environment-specific paths, and several of their assumptions had to be corrected
mid-investigation. Keeping them would imply a level of maintenance they do not
deserve. Whatever they proved that is worth keeping was **promoted into the
permanent suites above** — most visibly the coarse-pointer touch-target and
narrow-screen row coverage now in `cross-browser-smoke.test.js`.

Their *results* are recorded in `qa/browser-test-matrix.md`.

If you need to re-run that kind of sweep, write it fresh against `helpers.js` and
throw it away again. Only assertions worth defending for the life of the product
belong in this directory.

---

## Adding a test

Put it in an existing suite if it belongs there; the audit runner enumerates
suites explicitly, so a new file must be added to `run-release-audit.js` to be
part of the gate.

Two expectations:

- **Assert the intent, not the implementation.** Pin behaviour a user depends on,
  not the tag name or class that currently delivers it.
- **Prove it can fail.** Break the thing the test guards, watch the test go red,
  then put it back. An assertion that has never failed has not been tested.
