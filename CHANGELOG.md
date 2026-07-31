# Changelog

All notable changes to StudioOS are recorded here.

The format follows [Keep a Changelog](https://keepachangelog.com/en/1.1.0/), and
StudioOS uses [Semantic Versioning](https://semver.org/spec/v2.0.0.html).

StudioOS has not been released before. **v1.0.0 is the first release**, so there
is no earlier history to record.

---

## [1.0.0] — unreleased

The first release of StudioOS: an offline, single-page workflow manager for
professional photographers that runs by opening `index.html`, with no install, no
account, no server and no network access.

### Added

**The product**

- Eight-stage project workflow — Inquiry → Discovery → Booking → Planning →
  Session → Editing → Delivery → Follow-up — with per-stage task checklists,
  per-stage notes, and one explicit next action on every screen.
- Dashboard summarising open work, what needs attention, and recent projects.
- Projects list with search, scope/stage/type filters, sorting, and a five-tab
  project workspace (Overview, Workflow, Templates, Resources, Notes).
- Workflow module with a Pipeline stage/template manager and a Prompt Library.
- Shared resource library, linkable to individual projects.
- Settings: studio profile, appearance, preferences, data management, about.
- Command palette (`Cmd`/`Ctrl`+`K`) and a full keyboard map behind `?`.
- Light, dark and follow-system themes, applied before the first paint.
- First-run onboarding explaining the pipeline and where the data lives.

**Data and durability**

- Single versioned App Data envelope in browser storage, behind one storage
  service — no feature touches `localStorage` directly.
- JSON export and import as the supported backup and machine-to-machine path.
- Imports are parsed, validated, migrated and normalised before anything is
  written; a malformed file is refused whole and never applied in part.
- Corrupt stored data recovers to a working workspace and says so, rather than
  leaving a dead app.
- Optimistic-concurrency conflict detection, so a second tab's newer data is
  never silently overwritten.
- Failed writes (quota exhausted, private browsing) raise a critical inline
  notice and a toast instead of reporting success.
- Editor-flush registry: a pending edit is committed on blur and on navigation,
  and a stage change is blocked while an edit cannot be saved.

**Testing**

- Five permanent release-critical suites — 113 tracked assertions covering boot
  and routing, persistence and editor flush, backup/recovery/multi-tab,
  accessibility, and a 390 px responsive regression.
- `tests/run-release-audit.js` runs them all and reports a single verdict.
- Cross-browser smoke suite (41 assertions) selectable per engine.
- Suites are plain Node scripts driving the real `index.html` over `file://`.
  The repository still has no dependency, no build step and no package manager.

**Documentation**

- Rewritten README, plus `CHANGELOG.md`, `RELEASE.md`, `CONTRIBUTING.md`,
  `SECURITY.md`, `tests/README.md` and `docs/INSTALL.md`.
- QA kit under `qa/`: browser test matrix, customer test script, feedback form.

**Commercial and legal**

- End User License Agreement (`LICENSE`): proprietary commercial terms for a
  one-time purchase, licensed per individual user, installable on up to three of
  the licensee's own devices, commercial use permitted, redistribution and resale
  prohibited, free updates within the 1.x series.
- `docs/PRIVACY.md` — privacy policy. The application collects nothing: no
  analytics, no telemetry, no accounts, no network requests.
- `docs/TERMS-OF-SALE.md` — purchase terms, licence delivery, pricing, taxes,
  refunds, updates, support and limitation of liability.
- `docs/SUPPORT.md` — support scope, bug reporting, feature requests, update
  policy and supported versions.
- `docs/THIRD-PARTY-NOTICES.md` — records that StudioOS contains no third-party
  code and requires no attribution.

### Changed

**UI and visual polish** (v1 polish programme, steps 1–8)

- Design tokens and base typography consolidated; every value derives from
  `variables.css` with no hard-coded colours, spacing or sizes.
- Application shell reworked: shared page gutter, 256 px sidebar collapsing to a
  64 px icon rail, quieter active-navigation treatment, a header search trigger,
  and a page-heading/actions API.
- Project Workflow screen rebuilt around a current-stage card, an eight-stage
  track that reflows to 4×2 on narrow screens, a two-column body, clearer task
  rows and due-date states, and a sticky footer carrying the next action.
- Dashboard and Projects screens reworked: summary figures, KPI cards, recent
  projects, and a fuller empty state.
- Prompt Library, Resources, Settings and onboarding brought onto the same
  component and spacing system.
- Save feedback made explicit: a four-state indicator (unsaved / saving / saved /
  not saved) replaces silent autosave.

**Accessibility**

- Every interactive target meets 44 × 44 under a coarse pointer.
- WCAG 2.1 AA contrast (4.5:1) verified per rendered node against composited
  backgrounds, in both themes.
- Consistent 2 px `:focus-visible` ring; focus trapped in modals and the command
  palette, and returned to the control that opened them.
- Heading hierarchy corrected so every screen has exactly one `h1` and no level
  is skipped, with card titles taking the right level for their context.
- `prefers-reduced-motion` honoured globally.

### Fixed

- Workflow → Pipeline template rows collapsed at 390 px under a coarse pointer:
  the 44 px action floor consumed the row and the label wrapped to zero width,
  one character per line. Rows now wrap, keeping labels readable and rows
  compact. Reproduced and fixed across Chromium, Firefox and WebKit.
- The narrowest filter chip ("All") measured 41–43.5 px wide under a coarse
  pointer despite meeting the height floor; chips now hold a 44 px minimum in
  both axes.
- Overdue task text failed contrast on its tint; corrected to the primary-ink
  treatment used elsewhere.
- Project and prompt cards spilled their grid tracks at 1024 px and 768 px.
- Stage-track and task-row layouts overflowed at narrow widths.

### Known limitations

See `RELEASE.md` for the full list. In brief: browser storage is the only live
copy and does not travel with the folder, so exports are the backup mechanism;
and Microsoft Edge, branded Google Chrome and Apple Safari were not run directly
during validation — their engines were.
