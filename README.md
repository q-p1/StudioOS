# StudioOS

**StudioOS** is an offline, single-page application that helps professional
photographers manage client projects from **inquiry to final delivery** — with no
installation, no login, no backend, and no internet required. You run it by
opening `index.html`.

It is a local productivity app organized around one guided workflow:

> Inquiry → Discovery → Booking → Planning → Session → Editing → Delivery → Follow-up

It is **not** a CRM, **not** a SaaS, and **not** connected to any AI service.

---

## Project overview

StudioOS is intended as a commercial product, delivered as a self-contained
folder. Everything the app needs ships inside that folder; there are no external
dependencies, no accounts, and no network calls at runtime.

**Licence status.** The final licence terms are **not settled**. `LICENSE` is an
explicit placeholder carrying interim terms pending the End-User License
Agreement, which is still an open item (PRD OQ-13). This build therefore does
**not** ship with a final commercial licence, and nothing in the repository or in
the app's Settings → About should be read as one. None of that wording has been
legally reviewed; it describes how the app behaves, and is not legal advice. The
licence shipped with the released version is the one that will apply.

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

### Running it

Open `index.html` in a browser. That is the whole procedure — there is no build
step, no install, no server, and no configuration. The folder is the product.

## Architecture

### Directory layout

```
StudioOS/
├── index.html              # The app: root container + ordered script/style tags
├── README.md               # This file
├── LICENSE                 # Placeholder interim terms — NOT the final licence
│                           #   (the EULA is an open item, PRD OQ-13)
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
└── docs/                   # Frozen product documentation (do not edit here)
    ├── PRD.md              #   what the product is (source of truth)
    └── UX-Spec.md          #   how it is designed/built
```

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

Targets the current versions of **Chrome, Edge, Firefox, and Safari** (desktop),
per the PRD baseline (the exact minimum versions are an open item, PRD OQ-7).
The layout is built for **desktop and tablet (≥ 768px)**; phone width is
best-effort. Requires JavaScript (a `<noscript>` fallback message is shown when
it is disabled).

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

- Runs from `file://` with **zero** network access. Verified by inspecting that
  no request leaves the page.
- All assets (icons, any fonts, seed data) are bundled locally.
- Persistence uses browser storage on the user's device; portability is via
  manual JSON **export/import** (browser storage is path-scoped, so exports are
  the supported backup/migration mechanism).

## Distribution

The shipped artifact is this folder, zipped. To package a release:

1. Confirm `js/config.js` has `debug: false` and the intended `version`.
2. Include everything except `.git/`, `.gitignore`, and `docs/` if the internal
   specifications are not for customers.
3. Verify by extracting elsewhere and opening `index.html` — no build, no server.

`docs/` holds the internal PRD and UX specification. `?components` opens a
developer-only component gallery; it is inert without that query parameter and
harmless to ship.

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

- **[Product Requirements Document (PRD)](docs/PRD.md)** — the frozen, authoritative
  specification of *what* the v1.0 product is (scope source of truth).
- **[UX & Implementation Specification](docs/UX-Spec.md)** — the design-to-engineering
  handoff describing *how* it is built: sitemap, every screen, component library,
  design system, user flows, local-storage architecture, and UX rules.

> The `docs/` directory is frozen product documentation and is not modified by
> implementation phases.
