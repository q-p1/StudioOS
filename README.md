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

**Current status: Phase 1 — project scaffold / architecture.** The application
shell, design-system tokens, and modular JavaScript architecture are in place.
No UI screens or features are implemented yet; those arrive in later phases.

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
│   ├── storage.js          # persistence interface (impl Phase 3)
│   ├── router.js           # hash router interface (impl Phase 4)
│   ├── ui.js               # rendering/overlay interface (impl Phase 2+)
│   ├── app.js              # bootstrap / composition root (entry point)
│   └── modules/            # one feature module per route (from Phase 5)
│
├── data/
│   └── seed-data.js        # default data envelope (embedded, not fetched)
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
| Data | `seed-data.js` | Default data envelope applied on first run (shape only in Phase 1). |
| Storage | `storage.js` | The only path to persistence. Adapter interface; localStorage impl in Phase 3. |
| Router | `router.js` | Hash-based routing interface (impl Phase 4). |
| UI | `ui.js` | Shell mount + overlay hosts (toasts/modals/dialogs) + theme (impl Phase 2+). |
| App | `app.js` | Composition root: wires layers and starts the app. |
| Modules | `modules/*` | One feature module per route (from Phase 5). See `js/modules/README.md`. |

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
| **1 — Scaffold** ✅ | Folder structure, app shell, design tokens, modular JS architecture (interfaces + boot). |
| **2 — Design system + shell** | Realize components in CSS/JS; build sidebar, header, theme toggle, toast/modal/dialog hosts; first-run onboarding. |
| **3 — Storage + data model** | Implement the storage adapter, hydrate/seed lifecycle, autosave, corruption/quota handling. |
| **4 — Router + navigation** | Hash routing, module registration, instant view switching, "go to" shortcuts. |
| **5 — Projects** | List, create, and detail (Overview / Workflow / Notes); search & filter. |
| **6 — Workflow** | Pipeline (stage task templates) + Prompt Library, contextual prompts, token substitution. |
| **7 — Dashboard** | Overview, attention area, pipeline summary, deep links. |
| **8 — Resources** | Reference hub: bundled guides + user resources. |
| **9 — Settings + data mgmt** | Studio profile, appearance, export / import / reset flows. |
| **10 — Palette, a11y & polish** | Command palette, keyboard map, accessibility pass, responsive QA, cross-browser hardening. |

## Documentation

- **[Product Requirements Document (PRD)](docs/PRD.md)** — the frozen, authoritative
  specification of *what* the v1.0 product is (scope source of truth).
- **[UX & Implementation Specification](docs/UX-Spec.md)** — the design-to-engineering
  handoff describing *how* it is built: sitemap, every screen, component library,
  design system, user flows, local-storage architecture, and UX rules.

> The `docs/` directory is frozen product documentation and is not modified by
> implementation phases.
