# StudioOS

**StudioOS** is an offline, single-page application that helps professional
photographers manage client projects from **inquiry to final delivery** — with no
installation, no login, no backend, and no internet required. You run it by
opening `index.html`.

It is a local productivity app organized around one guided workflow:

> Inquiry → Discovery → Booking → Planning → Session → Editing → Delivery → Follow-up

It is **not** a CRM, **not** a SaaS, and **not** connected to any AI service.

```
Download the folder  →  open index.html  →  that's it.
```

**Contents:** [Overview](#project-overview) · [Screenshots](#screenshots) ·
[Key features](#key-features) · [Installation](#installation) ·
[Architecture](#architecture) · [Browser support](#browser-support) ·
[Accessibility](#accessibility) · [Testing](#testing) ·
[Limitations](#limitations) · [Troubleshooting](#troubleshooting) ·
[Contributing](#contributing) · [License](#license)

---

## Project overview

StudioOS is intended as a commercial product, delivered as a self-contained
folder. Everything the app needs ships inside that folder; there are no external
dependencies, no accounts, and no network calls at runtime.

**Licence.** StudioOS is proprietary commercial software sold as a one-time
purchase. It is licensed per individual user, may be installed on up to three of
your own devices, and may be used commercially. Redistribution and resale are
prohibited. The full terms are in [`LICENSE`](LICENSE); see also
[Terms of Sale](docs/TERMS-OF-SALE.md), [Privacy](docs/PRIVACY.md) and
[Support](docs/SUPPORT.md).

### Privacy and data handling

These statements describe what the code actually does, and are mirrored in
Settings → About:

- **Workspace data is stored locally, in the user's browser**, for the path the
  app is opened from — projects, prompts, resources, the studio profile and
  preferences.
- **StudioOS does not transmit workspace data to StudioOS servers.** There are no
  StudioOS servers involved in running the app: it makes no network requests of
  any kind, and there is no account, sync, analytics, or telemetry.
- **Exported backups remain under the user's control.** An export is an ordinary
  JSON file written to the user's device; StudioOS never uploads one, and where a
  copy goes afterwards is entirely the user's choice.

Because the only copy lives in browser storage, it does not survive clearing site
data, a different browser, or a new machine — which is why the app repeatedly
points users at Export (first-run onboarding, Settings, and the Dashboard).

The five top-level modules are **Dashboard · Projects · Workflow · Resources ·
Settings**. (The Prompt Library is merged into Workflow so prompt templates are
contextual to the current stage.)

**Current status: v1.0.0 — release candidate.** Every screen in the frozen PRD is
built and wired: Dashboard, Projects (list + workspace with five tabs), the
eight-stage Workflow engine, the Pipeline and Prompt Library, Resources, and
Settings with working backup, restore and reset. Routing, theming, the command
palette and the keyboard map are complete.

## Screenshots

Captured at 1440 × 900 in the light theme, using the sample workspace StudioOS
ships with. No real client information appears in any of them.

| | |
|---|---|
| ![StudioOS Dashboard](assets/images/screenshot-dashboard.png)<br>**Dashboard** — what is due, what has slipped, and where every job sits in the pipeline. | ![StudioOS Projects](assets/images/screenshot-projects.png)<br>**Projects** — every booking, with search, filters and sorting. |
| ![StudioOS project workflow](assets/images/screenshot-workflow.png)<br>**Workflow** — the eight-stage engine: current stage, checklist, notes, and one clear next action. | ![StudioOS Prompt Library](assets/images/screenshot-prompts.png)<br>**Prompt Library** — reusable client messages with placeholders filled in as you copy. |
| ![StudioOS Resources](assets/images/screenshot-resources.png)<br>**Resources** — a shared reference library you can link to any project. | ![StudioOS Settings](assets/images/screenshot-settings.png)<br>**Settings** — studio profile, appearance, preferences, and data management. |

## Key features

- **One guided pipeline.** Eight stages from enquiry to follow-up, with per-stage
  task checklists and notes, and one explicit next action always on screen.
- **Dashboard** summarising open work, what needs attention, and recent projects.
- **Projects** list with search, scope/stage/type filters and sorting, plus a
  five-tab workspace per project (Overview, Workflow, Templates, Resources,
  Notes).
- **Prompt Library** of reusable client messages, contextual to the current
  stage, with token substitution.
- **Shared resource library**, linkable to individual projects.
- **Backup and restore** — export your whole workspace to a JSON file and import
  it on another machine or browser.
- **Command palette** (`Cmd`/`Ctrl`+`K`) and a full keyboard map behind `?`.
- **Light, dark and follow-system themes**, applied before the first paint.
- **Autosave everywhere**, with an explicit save indicator and a visible warning
  when a write fails — never a silent loss.
- **Works with no internet, ever.** Zero network requests, verified by
  measurement in three browser engines.

## Installation

Open `index.html` in a browser. That is the whole procedure — there is no build
step, no install, no server, and no configuration. The folder is the product.

```sh
git clone https://github.com/q-p1/StudioOS.git
cd StudioOS
# then open index.html in your browser
xdg-open index.html      # Linux
open index.html          # macOS
start index.html         # Windows
```

Or download the release ZIP, **extract it fully**, and double-click
`index.html`.

**Two things worth knowing before you choose a location:**

1. **Pick a permanent home for the folder.** Your workspace is stored by your
   browser against the exact path you opened the app from, so moving or renaming
   the folder presents an empty workspace. (Your data is not deleted — import a
   backup to restore it at the new location.)
2. **Don't run it from a temporary folder** — Downloads, a ZIP preview, or a USB
   stick you will unplug.

Per-operating-system detail, including Safari's local-file setting and
Snap/Flatpak sandboxing on Linux, is in **[docs/INSTALL.md](docs/INSTALL.md)**.

### Supported operating systems

StudioOS is a folder of static files with no platform-specific code, so it runs
wherever a supported browser runs:

| OS | Status |
|---|---|
| **Windows** 10 / 11 | Supported |
| **macOS** (Intel and Apple Silicon) | Supported — Safari needs one setting changed; see `docs/INSTALL.md` |
| **Linux** (any desktop distribution) | Supported — validation was run here |

There is nothing to install, no runtime to provide, and no architecture-specific
build. Node.js is needed only to run the *test suite*, never to use the app.

## Architecture

### Directory layout

```
StudioOS/
├── index.html              # The app: root container + ordered script/style tags
├── README.md               # This file
├── CHANGELOG.md            # What is in this release
├── RELEASE.md              # Release notes, testing summary, package contents
├── CONTRIBUTING.md         # Conventions, branching, commits, review, release
├── SECURITY.md             # Local-only architecture, reporting, storage notes
├── LICENSE                 # End User License Agreement (proprietary, commercial)
├── .gitignore
│
├── assets/
│   ├── icons/              # favicon.svg (runtime icons are inline, see icons.js)
│   ├── images/             # bundled imagery (none needed)
│   └── fonts/              # self-hosted fonts if adopted (system stack is used)
│
├── css/                    # Stylesheet layers, linked in cascade order
│   ├── reset.css           #   1. normalize browser defaults
│   ├── variables.css       #   2. design tokens (colors/type/spacing/…)
│   ├── style.css           #   3. global base element styles
│   ├── layout.css          #   4. app-frame scaffolding
│   ├── components.css      #   5. component styles
│   ├── modules.css         #   6. feature screen styles
│   ├── utilities.css       #   7. single-purpose helpers (loaded last)
│   └── showcase.css        #   dev-only, lazy-loaded by ?components
│
├── js/                     # Namespaced module layers, loaded in dep order
│   ├── config.js           # immutable runtime config (creates namespace)
│   ├── constants.js        # frozen domain vocabulary (stages, statuses…)
│   ├── utils.js            # generic pure helpers (no business logic)
│   ├── schema.js           # data model: factories, validation, normalization
│   ├── migrations.js       # versioned schema migration chain (v1→v2→…)
│   ├── backup.js           # export/import engine (validate, migrate, merge)
│   ├── storage.js          # THE storage service (only localStorage consumer)
│   ├── theme.js            # light/dark/system: apply, persist, follow the OS
│   ├── router.js           # hash router — decides which screen is showing
│   ├── icons.js            # inline SVG icon set
│   ├── components/         # reusable UI component library + dev showcase
│   ├── keyboard.js         # global shortcuts + the ? cheat sheet
│   ├── ui.js               # app shell + the module attachment seam
│   ├── app.js              # bootstrap / composition root (entry point)
│   └── modules/            # one feature module per screen
│       ├── dashboard.js            # the daily home
│       ├── projects.js             # list ⇄ workspace, route-driven
│       ├── projectShared.js        #   card, form and actions shared by 3 views
│       ├── projectWorkspace.js     #   one project, five tabs
│       ├── projectWorkflow.js      #   the eight-stage engine
│       ├── projectResources.js     #   linked resources
│       ├── projectNotes.js         #   free-form notes
│       ├── workflow.js             # Pipeline + Prompt Library tabs
│       ├── workflowPipeline.js     #   stages and task templates
│       ├── promptLibrary.js        #   prompts (library + project modes)
│       ├── resources.js            # the shared reference library
│       ├── resourceShared.js       #   resource card, editor and actions
│       ├── settings.js             # profile, appearance, preferences, data, about
│       ├── settingsData.js         #   export / import / reset / sample removal
│       ├── commandPalette.js       # Cmd/Ctrl-K
│       └── onboarding.js           # the one-time first-run panel (not a page)
│
├── data/
│   └── seed-data.js        # demo workspace (embedded as JS, never fetched)
│
├── tests/                  # Release-critical suites (not needed at runtime)
│   ├── README.md           #   how to run them and read a failure
│   ├── run-release-audit.js#   the gate: all five tracked suites, one verdict
│   ├── helpers.js          #   shared harness (env resolution, recorder, pages)
│   ├── boot-and-routes.test.js
│   ├── persistence.test.js
│   ├── backup-and-recovery.test.js
│   ├── accessibility.test.js
│   ├── responsive-390.test.js
│   └── cross-browser-smoke.test.js
│
├── qa/                     # QA records and the customer testing kit
│   ├── browser-test-matrix.md
│   ├── customer-test-script.md
│   └── customer-feedback-form.md
│
├── marketplace/            # Store listing copy (not part of the shipped app)
│   ├── PRODUCT_DESCRIPTION.md
│   ├── SHORT_DESCRIPTION.md
│   ├── FEATURE_LIST.md
│   ├── RELEASE_CHECKLIST.md
│   └── VERSION.txt
│
└── docs/
    ├── INSTALL.md          #   per-OS installation detail
    ├── PRIVACY.md          #   privacy policy
    ├── TERMS-OF-SALE.md    #   purchase terms
    ├── SUPPORT.md          #   support and update policy
    ├── THIRD-PARTY-NOTICES.md  # none required — no third-party code
    ├── RELEASE-ARCHIVE.md  #   what ships in the release archive, and what does not
    ├── BRANDING.md         #   icon review and the export sizes still required
    ├── PRD.md              #   frozen: what the product is (source of truth)
    └── UX-Spec.md          #   frozen: how it is designed/built
```

`docs/PRD.md` and `docs/UX-Spec.md` are **frozen** product documentation and are
not modified by implementation work. `docs/INSTALL.md` is maintained.

### Module pattern (why not ES modules)

StudioOS must run by **opening `index.html` directly** from the filesystem
(`file://`). Under that protocol browsers **block native ES modules**
(`<script type="module">`, `import`/`export`) via CORS — the same restriction
that blocks `fetch()` of local JSON. Shipping ES modules would break the
product's core promise.

So StudioOS uses a **namespaced module pattern** that delivers the *architecture*
of ES modules while remaining `file://`-safe:

- Each JS file is a classic script wrapped in an IIFE.
- Each file registers its public API on a single global namespace, `StudioOS`
  (`StudioOS.config`, `StudioOS.utils`, `StudioOS.storage`, …).
- Files are loaded via ordered `<script>` tags in `index.html`
  (`config → constants → utils → seed-data → storage → router → ui → app`).
- Seed content is **embedded as JavaScript** (`data/seed-data.js`), never
  fetched, so first-run data works offline from disk.

The code is written in modern ES2015+ (classes, `const`/`let`, arrow functions,
template literals) and is cleanly modularized, so migrating to true ES modules
later — *if* the distribution model ever moves to being served over HTTP — is
mechanical.

### Layer responsibilities

| Layer | File | Responsibility |
|-------|------|----------------|
| Config | `config.js` | Immutable app settings (version, storage key, timings, flags). Creates the `StudioOS` namespace. |
| Constants | `constants.js` | Frozen domain enums: stages, statuses, types, categories, routes, event names. |
| Utils | `utils.js` | Generic pure helpers (id, debounce, clone, escape, dates, DOM select). No business logic. |
| Schema | `schema.js` | The data model: record factories, validation, normalization, derived progress. Pure — no I/O. |
| Migrations | `migrations.js` | One-step-at-a-time schema upgrades so future releases never break saved data. |
| Backup | `backup.js` | Export/import engine: serialize, parse, validate, migrate, detect conflicts, merge. |
| Storage | `storage.js` | **The** storage service for application data. Everything else goes through it — no feature reads or writes `localStorage`. |
| Seed data | `data/seed-data.js` | The demo workspace applied on first run (embedded as JS so it works from `file://`). Every seeded project carries `isSample: true`. |
| Icons | `icons.js` | Inline SVG icon set (no external sprite — blocked under `file://`). |
| Theme | `theme.js` | Light / dark / follow-system: applies, persists, and watches the OS preference. Runs before the first paint. |
| Router | `router.js` | Hash routing (`#/projects/<id>/<tab>`). The single decider of which screen is showing. |
| Components | `components/*` | Reusable UI library (button, input, card, modal, toast…) + dev-only showcase. |
| Keyboard | `keyboard.js` | One global shortcut listener, and the source of truth for the `?` cheat sheet. |
| UI | `ui.js` | App shell (sidebar/header/main) and the seam where modules attach their screens. |
| App | `app.js` | Composition root: theme, storage, shell, routes, shortcuts — in that order. |
| Modules | `modules/*` | One feature module per screen. See `js/modules/README.md`. |

### Data layer

All application data lives in a single **App Data envelope** — one JSON object
holding the studio profile, settings, the eight workflow stages (with their
default task templates), projects (each owning its tasks and notes), the prompt
/ template library, and resources. It is the unit that is persisted, exported,
and imported.

- **One access boundary.** Features call `StudioOS.storage.*` and never
  `localStorage` directly, so the engine can change without touching callers.
  There is exactly one documented exception: the chosen theme is mirrored to its
  own key so the first paint is correct before the store hydrates (`js/theme.js`
  and the pre-paint script in `index.html` explain why). It is a cache of
  `settings.theme`, never the authority, and holds a single enum value.
- **Versioned + migratable.** The envelope carries a schema `version`; older data
  is upgraded through a migration chain before use.
- **Validated.** Imports are parsed, validated, migrated and normalized before
  anything is written — a bad file leaves the workspace untouched.
- **Fails safely.** Missing storage, private browsing, quota exhaustion and
  corrupt data are all handled without losing data or blocking startup.
- **Portable.** Export/import of a pretty-printed JSON backup is the supported
  way to move data between machines (browser storage does not travel with the
  folder).
- **Honest about what is sample content.** Seeded projects carry `isSample: true`
  and are badged **Sample** wherever they are named. The Dashboard summarises the
  user's own projects once any exist, and says so when its figures come only from
  samples, so example data is never mistaken for real bookings. The flag survives
  export and import, and removing sample projects uses the same reversible soft
  delete as any other project — nothing is erased.

### CSS layering

Stylesheets are linked individually in `index.html` (not via `@import`) for
reliable `file://` loading, in cascade order: **reset → variables → style →
layout → components → modules → utilities**. Every value derives from the design
tokens in `variables.css`; components and pages never hard-code raw colors,
spacing, or sizes.

### Routing

Hash-based, because the History API's clean paths do not work under `file://`.
The URL is the app's shared state: a click calls `router.navigate()`, which
changes the hash, and the resulting `hashchange` renders. Back, Forward, refresh
and deep links all enter through that same door, so history can never disagree
with the screen — and no event bus is needed.

```
#/dashboard
#/projects                    the list
#/projects/<id>               one project's workspace
#/projects/<id>/<tab>         a specific tab (overview|workflow|templates|resources|notes)
#/workflow[/pipeline|prompts]
#/resources
#/settings[/<section>]
```

Unrecognized routes are replaced with `#/dashboard`, so a stale link cannot leave
the app on a blank screen.

### Keyboard

`?` opens the full list in the app. `G` then `D/P/W/R/S` jumps between modules,
`Cmd/Ctrl-K` opens the command palette, `N` creates, `/` focuses the current
screen's search, `1`–`5` switch project tabs, `Esc` closes or goes back. Bare
letters are suppressed while a text field has focus, so shortcuts never eat what
you are typing. `js/keyboard.js` holds both the handler and the cheat-sheet
table, so the documentation cannot drift from the behaviour.

## Browser support

Targets the current versions of **Chrome, Edge, Firefox and Safari** (desktop).
Exact minimum versions are not pinned (an open item, PRD OQ-7).

Validated by actually launching each engine and running the app from `file://`:

| Browser | Engine | Version validated | Status |
|---|---|---|---|
| Chromium | Blink | 141.0.7390.37 | **Validated** |
| Firefox | Gecko | 142.0.1 | **Validated** |
| WebKit | WebKit | 26.0 | **Validated** |
| Microsoft Edge | Blink | — | Expected to work; **not run directly** |
| Google Chrome (branded) | Blink | — | Expected to work; **not run directly** |
| Apple Safari | WebKit | — | Expected to work; **not run directly** |

Edge and branded Chrome share the Blink engine with the validated Chromium
build, and Safari is built on WebKit — but sharing an engine is evidence, not a
test result, and no coverage is claimed for browsers that were not run. The full
capability matrix is in [`qa/browser-test-matrix.md`](qa/browser-test-matrix.md).

**Screen sizes.** Validated at 1440, 1024, 768 and 390 px wide, in light and
dark, with both fine and coarse pointers — 288 of 288 route-checks pass. The
layout is designed for desktop and tablet and reflows to phone width; touch
targets meet 44 × 44 under a coarse pointer. Touch was validated by emulating the
`pointer: coarse` media feature, **not on physical devices**.

Requires JavaScript (a `<noscript>` fallback message is shown when it is
disabled).

## Accessibility

Accessibility is verified by the test suite, not asserted. 49 of the 113 tracked
assertions cover it, and they run on all three engines.

- **WCAG 2.1 AA contrast (4.5:1)** in both light and dark, measured per rendered
  node against the background actually composited behind it.
- **One `h1` per screen, no skipped heading levels.** Card titles take the level
  their context requires.
- **Every control and field has an accessible name**; no nested interactive
  elements.
- **Visible `:focus-visible` ring** — 2 px — on everything focusable.
- **Focus is trapped** inside modals and the command palette, and **returned** to
  the control that opened them.
- **44 × 44 minimum touch targets** in both axes under a coarse pointer.
- **`prefers-reduced-motion` honoured** globally.
- **Fully keyboard operable** — see the keyboard section above, or press `?`.

**Not yet done:** no screen-reader pass. Validation is structural and
keyboard-based; it has not been driven with NVDA, JAWS or VoiceOver.

## Testing

The suites drive the real `index.html` over `file://` — the same way StudioOS
ships. They are plain Node scripts: no framework, no `package.json`, no
dependency added to the repository.

```sh
node tests/run-release-audit.js                    # the gate: 113 assertions
node tests/cross-browser-smoke.test.js firefox     # one engine
TEST_BROWSER=webkit node tests/run-release-audit.js
```

| Suite | Assertions |
|---|---|
| Boot and routing | 25 |
| Persistence and editor flush | 13 |
| Backup, recovery and multi-tab | 12 |
| Accessibility | 49 |
| Responsive at 390 px | 14 |
| **Tracked total** | **113** |
| Cross-browser smoke (per engine) | 41 |

All 113 pass on Chromium, Firefox and WebKit individually, as do 41/41 of the
cross-browser smoke assertions on each.

**Exit codes:** `0` passed · `1` a real failure · `2` **SKIPPED** — the browser
or Playwright was unavailable. A skip is never a pass.

Requires Node.js and Playwright, both resolved from your environment. Full
detail — environment variables, engine selection, how to read a failure, and
which harnesses are deliberately *not* tracked — is in
**[tests/README.md](tests/README.md)**.

## Limitations

Stated plainly, because most of these are design decisions rather than gaps:

- **Browser storage is the only live copy of your work.** It does not survive
  clearing site data, and it does not travel with the folder. **Export backups.**
  This is the single most important thing to understand about StudioOS.
- **Moving or renaming the folder shows an empty workspace**, because storage is
  keyed to the path the app was opened from. Export first, import after.
- **No multi-user, sync, sharing or collaboration.** One person, one browser, one
  machine — by design.
- **No encryption.** Browser storage and exported backups are plain, unencrypted
  JSON. See [`SECURITY.md`](SECURITY.md).
- **No cloud, no account, no server.** Also by design.
- **Edge, branded Chrome and Apple Safari were not run directly**; their engines
  were.
- **No physical device testing** and **no screen-reader pass**.
- **Minimum browser versions are not pinned.**

## Troubleshooting

| Symptom | Likely cause | Fix |
|---|---|---|
| Page is unstyled — plain text, no sidebar | Opened from inside a ZIP preview, or Safari's local-file restriction | Extract the archive fully. On Safari: **Settings → Advanced → Show features for web developers**, then **Develop → Developer Settings → Disable local file restrictions** |
| Blank white page | JavaScript disabled for local files | Enable it; StudioOS shows a `<noscript>` notice when it can |
| My projects vanished | The folder moved or was renamed, or you opened a different browser | Import your latest backup; keep the folder in one place |
| Different data in a different browser | Storage is per-browser **and** per-path | Export from one, import into the other |
| "Not saved" notice appears | Storage refused the write — private/incognito mode, or the quota is full | Use a normal window, or free space; nothing was silently lost, and the app will retry |
| Changes don't survive a refresh | Private/incognito mode discards storage on close | Use a normal window |
| Icons missing, layout broken | Some files did not extract | Re-extract the whole archive; every file in `css/` and `js/` is required |
| A test run says SKIPPED | Playwright or the browser build was not found | See [tests/README.md](tests/README.md) — a skip means nothing ran |

If none of that fits, open an issue with your browser and version, operating
system, screen size, the route (`#/…`), what you expected and what happened.

## Development philosophy

- **No build, no bundler, no package manager, no framework.** The source *is*
  the shipped app. What you edit is what the user runs.
- **Offline and private by default.** No runtime network requests of any kind
  (no CDNs, fonts, analytics, or APIs). All data stays on-device.
- **Tokens first.** One design system drives everything; no magic numbers.
- **Small, single-responsibility modules** with documented public APIs.
- **Trust and reversibility.** Autosave everywhere; destructive actions always
  confirm; nothing is ever silently lost.
- **Craft.** Calm, fast, keyboard-friendly, minimal — the bar set by the PRD and
  UX spec (Linear / Notion / Raycast).

## Offline requirements

- Runs from `file://` with **zero** network access. Verified by *measuring*
  every request the page makes, in Chromium, Firefox and WebKit: external
  request count is 0 in all three, asserted by the test suite on every run.
- All assets (icons, any fonts, seed data) are bundled locally.
- Persistence uses browser storage on the user's device; portability is via
  manual JSON **export/import** (browser storage is path-scoped, so exports are
  the supported backup/migration mechanism).

## Distribution

The shipped artifact is this folder, zipped. The full packaging procedure and the
package-contents breakdown live in **[RELEASE.md](RELEASE.md)**; in short:
confirm `js/config.js` has `debug: false` and the intended `version`, run the
release audit, decide whether `docs/`, `tests/` and `qa/` ship, replace the
then verify by extracting the zip elsewhere and opening `index.html`.

`?components` opens a developer-only component gallery; it is inert without that
query parameter and harmless to ship.

Data lives in the browser's storage for the path the app is opened from, so it
does **not** travel with the folder. Backups (Settings → Data management) are the
supported way to move a workspace between machines or browsers.

## Build history

Each phase built strictly within the frozen PRD scope — no product scope was
introduced along the way.

| Phase | Focus |
|-------|-------|
| **1 — Scaffold** ✅ | Folder structure, app shell skeleton, design tokens, modular JS architecture. |
| **2 / 2.5 — Application shell** ✅ | Fixed sidebar + header, scrolling main, reusable page container, tablet icon rail, refinement pass. |
| **3 — Component library** ✅ | Button, icon button, input, search, card, badge, tabs, checkbox, progress, empty state, divider, tooltip, toast, modal + dev showcase. |
| **4 — Persistence engine** ✅ | Data model, storage service, validation, versioning, migrations, export/import, demo workspace. |
| **5A — Projects list** ✅ | Search, sort, filter, create/edit, duplicate, archive, soft delete with undo. |
| **5B — Project workspace** ✅ | Compact header, tabs, Overview with statistics and a timeline derived from existing timestamps. |
| **6 — Workflow engine** ✅ | Per-project stage track, checklist, stage notes, one clear next action; warns but never blocks. |
| **7 — Workflow module + Prompt Library** ✅ | Pipeline stage/template manager and the reusable prompt library. |
| **8 — Resources + project integrations** ✅ | Shared resource library, project Templates/Resources/Notes tabs, token substitution. |
| **9 — Release candidate** ✅ | Settings, theming, backup/restore/reset UI, Dashboard, routing, command palette, keyboard map, accessibility, performance and packaging passes. |

## Documentation

**For everyone**

- **[docs/INSTALL.md](docs/INSTALL.md)** — installation on Windows, macOS and
  Linux, including Safari's local-file setting and Snap/Flatpak sandboxing.
- **[docs/RELEASE-ARCHIVE.md](docs/RELEASE-ARCHIVE.md)** — exactly what ships in
  the release archive, what is excluded, and how to verify a built one.
- **[RELEASE.md](RELEASE.md)** — release notes, supported browsers, testing
  summary, backup guidance, known limitations, package contents.
- **[CHANGELOG.md](CHANGELOG.md)** — what changed in this release.
- **[SECURITY.md](SECURITY.md)** — local-only architecture, storage
  considerations, and how to report a vulnerability.

**Commercial and legal**

- **[LICENSE](LICENSE)** — End User License Agreement.
- **[docs/TERMS-OF-SALE.md](docs/TERMS-OF-SALE.md)** — purchase terms, delivery,
  pricing, taxes, refunds.
- **[docs/PRIVACY.md](docs/PRIVACY.md)** — privacy policy.
- **[docs/SUPPORT.md](docs/SUPPORT.md)** — support policy and update policy.
- **[docs/THIRD-PARTY-NOTICES.md](docs/THIRD-PARTY-NOTICES.md)** — third-party
  notices (there are none).

**For developers**

- **[CONTRIBUTING.md](CONTRIBUTING.md)** — conventions, branching, commit style,
  testing expectations, review expectations, release process.
- **[tests/README.md](tests/README.md)** — the test architecture: what is tracked,
  what is deliberately throwaway, and how to run and read it.
- **[js/components/README.md](js/components/README.md)** and
  **[js/modules/README.md](js/modules/README.md)** — layer-local guides.

**Frozen product specifications** — not modified by implementation work

- **[Product Requirements Document (PRD)](docs/PRD.md)** — the authoritative
  specification of *what* the v1.0 product is (scope source of truth).
- **[UX & Implementation Specification](docs/UX-Spec.md)** — the
  design-to-engineering handoff describing *how* it is built: sitemap, every
  screen, component library, design system, user flows, local-storage
  architecture, and UX rules.

**QA records**

- **[qa/browser-test-matrix.md](qa/browser-test-matrix.md)** — every engine
  actually exercised, and the results.
- **[qa/customer-test-script.md](qa/customer-test-script.md)** and
  **[qa/customer-feedback-form.md](qa/customer-feedback-form.md)** — the
  facilitated customer testing kit.

**Launch preparation** — for the seller, not shipped to customers

- **[marketplace/](marketplace/)** — product description, short description,
  feature list, release checklist and version stamp.
- **[docs/BRANDING.md](docs/BRANDING.md)** — icon review and the export sizes
  still required before launch.


## Contributing

See **[CONTRIBUTING.md](CONTRIBUTING.md)** for coding conventions, the branching
model, commit style, testing expectations and the release process.

The one rule everything else follows from: **StudioOS must run by opening
`index.html` from the filesystem.** No build step, no dependency, no ES modules,
no network requests. Any change that breaks that is wrong regardless of its
merits.

## License

StudioOS is **proprietary commercial software**. It is not open-source software.

- **One-time purchase**, no subscription.
- **Licensed per individual user**; installable on **up to three** devices you
  personally own.
- **Commercial use permitted**, including paid client work.
- **Free updates within the 1.x series**; major versions may require a new
  purchase.
- **Redistribution, resale and sublicensing are prohibited.**
- Reverse engineering is prohibited except where applicable law permits it.

Full terms: [`LICENSE`](LICENSE) — the End User License Agreement.

The commercial documents that accompany it:

| | |
|---|---|
| [`LICENSE`](LICENSE) | End User License Agreement — what you may do with the software |
| [`docs/TERMS-OF-SALE.md`](docs/TERMS-OF-SALE.md) | Purchase, delivery, pricing, taxes, refunds |
| [`docs/PRIVACY.md`](docs/PRIVACY.md) | What the software does and does not collect — it collects nothing |
| [`docs/SUPPORT.md`](docs/SUPPORT.md) | Support scope, bug reports, update policy, supported versions |
| [`docs/THIRD-PARTY-NOTICES.md`](docs/THIRD-PARTY-NOTICES.md) | StudioOS contains no third-party code |
