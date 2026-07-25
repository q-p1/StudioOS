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

StudioOS is a commercial product (sold as a one-time purchase) delivered as a
self-contained folder. Everything the app needs ships inside that folder; there
are no external dependencies, no accounts, and no network calls at runtime. All
data lives on the user's device and never leaves it.

The five top-level modules are **Dashboard · Projects · Workflow · Resources ·
Settings**. (The Prompt Library is merged into Workflow so prompt templates are
contextual to the current stage.)

**Current status: Phase 4 — persistence engine complete.** The application shell,
design system, reusable component library, and the full data layer (schema,
storage service, validation, migrations, export/import, demo workspace) are in
place. Feature screens — projects, workflow, dashboard, resources, settings —
arrive in the phases that follow.

## Architecture

### Directory layout

```
StudioOS/
├── index.html              # Application shell (root container only)
├── README.md               # This file
├── LICENSE                 # Proprietary license (placeholder — see OQ-13)
├── .gitignore
│
├── assets/
│   ├── icons/              # favicon.svg + sprite.svg (local SVG icons)
│   ├── images/            # bundled imagery (empty in Phase 1)
│   └── fonts/             # self-hosted fonts if adopted (empty in Phase 1)
│
├── css/                    # Stylesheet layers, linked in cascade order
│   ├── reset.css           #   1. normalize browser defaults
│   ├── variables.css       #   2. design tokens (colors/type/spacing/…)
│   ├── style.css           #   3. global base element styles
│   ├── layout.css          #   4. app-frame scaffolding
│   ├── components.css      #   5. component styles (populated Phase 2)
│   └── utilities.css       #   6. single-purpose helpers (loaded last)
│
├── js/                     # Namespaced module layers, loaded in dep order
│   ├── config.js           # immutable runtime config (creates namespace)
│   ├── constants.js        # frozen domain vocabulary (stages, statuses…)
│   ├── utils.js            # generic pure helpers (no business logic)
│   ├── schema.js           # data model: factories, validation, normalization
│   ├── migrations.js       # versioned schema migration chain (v1→v2→…)
│   ├── backup.js           # export/import engine (validate, migrate, merge)
│   ├── storage.js          # THE storage service (only localStorage consumer)
│   ├── router.js           # hash router interface (not yet implemented)
│   ├── icons.js            # inline SVG icon set
│   ├── components/         # reusable UI component library + dev showcase
│   ├── ui.js               # app shell + overlay hosts
│   ├── app.js              # bootstrap / composition root (entry point)
│   └── modules/            # one feature module per route (future)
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
| Storage | `storage.js` | **The** storage service. The only module that touches `localStorage`; everything else goes through it. |
| Seed data | `data/seed-data.js` | The demo workspace applied on first run (embedded as JS so it works from `file://`). |
| Icons | `icons.js` | Inline SVG icon set (no external sprite — blocked under `file://`). |
| Components | `components/*` | Reusable UI library (button, input, card, modal, toast…) + dev-only showcase. |
| UI | `ui.js` | App shell (sidebar/header/main) and overlay hosts. |
| App | `app.js` | Composition root: initializes storage, mounts the shell, starts the app. |
| Modules | `modules/*` | One feature module per route (future). See `js/modules/README.md`. |

### Data layer

All application data lives in a single **App Data envelope** — one JSON object
holding the studio profile, settings, the eight workflow stages (with their
default task templates), projects (each owning its tasks and notes), the prompt
/ template library, and resources. It is the unit that is persisted, exported,
and imported.

- **One access boundary.** Features call `StudioOS.storage.*` and never
  `localStorage` directly, so the engine can change without touching callers.
- **Versioned + migratable.** The envelope carries a schema `version`; older data
  is upgraded through a migration chain before use.
- **Validated.** Imports are parsed, validated, migrated and normalized before
  anything is written — a bad file leaves the workspace untouched.
- **Fails safely.** Missing storage, private browsing, quota exhaustion and
  corrupt data are all handled without losing data or blocking startup.
- **Portable.** Export/import of a pretty-printed JSON backup is the supported
  way to move data between machines (browser storage does not travel with the
  folder).

### CSS layering

Stylesheets are linked individually in `index.html` (not via `@import`) for
reliable `file://` loading, in cascade order: **reset → variables → style →
layout → components → utilities**. Every value derives from the design tokens in
`variables.css`; components and pages never hard-code raw colors, spacing, or
sizes.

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
- **Small, single-responsibility modules** with documented public APIs and
  explicit `TODO(phase-N)` markers for future work.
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

## Future build phases

Phase 1 (this) establishes the foundation. Subsequent phases build features on
top of it **strictly within the frozen PRD scope** — no new product scope is
introduced.

| Phase | Focus |
|-------|-------|
| **1 — Scaffold** ✅ | Folder structure, app shell skeleton, design tokens, modular JS architecture. |
| **2 — Application shell** ✅ | Fixed sidebar + header, scrolling main, reusable page container, tablet icon rail. |
| **2.5 — Shell refinement** ✅ | Spacing, hierarchy, realistic empty states, disabled-control affordances, content width. |
| **3 — Component library** ✅ | Button, icon button, input, search, card, badge, checkbox, progress, empty state, divider, tooltip, toast, modal + dev showcase. |
| **4 — Persistence engine** ✅ | Data model, storage service, validation, versioning, migrations, export/import, demo workspace. |
| **5 — Router + navigation** | Hash routing, module registration, instant view switching, "go to" shortcuts. |
| **6 — Projects** | List, create, and detail (Overview / Workflow / Notes); search & filter. |
| **7 — Workflow** | Pipeline (stage task templates) + prompt library, contextual prompts, token substitution. |
| **8 — Dashboard** | Overview, attention area, pipeline summary, deep links. |
| **9 — Resources** | Reference hub: bundled guides + user resources. |
| **10 — Settings + data mgmt** | Studio profile, appearance, export / import / reset flows wired to the engine. |
| **11 — Palette, a11y & polish** | Command palette, keyboard map, accessibility pass, responsive QA, cross-browser hardening. |

## Documentation

- **[Product Requirements Document (PRD)](docs/PRD.md)** — the frozen, authoritative
  specification of *what* the v1.0 product is (scope source of truth).
- **[UX & Implementation Specification](docs/UX-Spec.md)** — the design-to-engineering
  handoff describing *how* it is built: sitemap, every screen, component library,
  design system, user flows, local-storage architecture, and UX rules.

> The `docs/` directory is frozen product documentation and is not modified by
> implementation phases.
