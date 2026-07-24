# StudioOS — UX & Implementation Specification

| | |
|---|---|
| **Product** | StudioOS |
| **Document** | UX & Implementation Specification (Design → Engineering handoff) |
| **Version** | 1.0 |
| **Status** | Ready for build |
| **Last updated** | 2026-07-24 |
| **Companion doc** | [`docs/PRD.md`](PRD.md) — the frozen product spec (source of truth for scope) |
| **Scope guardrail** | No feature is added beyond the PRD. This document specifies *how the PRD is built*, not *what* it does. |

> **This is a design specification, not code.** It contains no HTML, CSS, or JavaScript. Wireframes are ASCII; tokens are value tables. A frontend engineer should be able to build v1.0 directly from this document plus the PRD.

---

## 0. Two decisions carried into this spec (and why)

**0.1 — Prompt Library merged into Workflow (navigation change).**
The PRD listed six modules; the brief instructs merging the standalone **Prompt Library** into **Workflow** so prompt assistance is always contextual to the current stage. This spec therefore defines **five** top-level modules — **Dashboard, Projects, Workflow, Resources, Settings** — and relocates all prompt features into Workflow. **No prompt feature is lost**: browsing, searching, categories, favorites, create/edit/delete, copy-to-clipboard, and stage-relevance (PRD FR-26…FR-31) all move into Workflow, and prompts are additionally surfaced *inside a project's current stage*. This is a navigation improvement that keeps scope identical.

**0.2 — "Prompts" are offline templates, not AI.**
Per PRD **NG3** and **FR-45**, StudioOS makes **zero network requests** and integrates **no AI/LLM**. Throughout this document, *prompt* = a reusable, user-editable **written template** (e.g., an inquiry reply, a discovery questionnaire, a posing cue). Where the brief says "AI prompts," read "contextual prompt templates." Nothing in this spec introduces AI, an API, or a network dependency.

---

## Table of Contents

1. [UX Principles](#1-ux-principles)
2. [Sitemap & Navigation](#2-sitemap--navigation)
3. [Design System](#3-design-system)
4. [Component Library](#4-component-library)
5. [Screen Specifications](#5-screen-specifications)
6. [Screen-by-Screen User Flows](#6-screen-by-screen-user-flows)
7. [Local Storage Architecture](#7-local-storage-architecture)
8. [Visual Consistency Rules](#8-visual-consistency-rules)
9. [Keyboard Shortcut Reference](#9-keyboard-shortcut-reference)
10. [Accessibility Baseline](#10-accessibility-baseline)
11. [Responsive Strategy](#11-responsive-strategy)
12. [Handoff Checklist](#12-handoff-checklist)

---

## 1. UX Principles

StudioOS should feel like **Linear × Notion × Raycast**: a calm, fast, keyboard-friendly workspace that gets out of the photographer's way. These principles are binding — every screen and component below obeys them.

| # | Principle | What it means in practice |
|---|-----------|---------------------------|
| P1 | **One job per screen** | Each screen has a single primary goal and a single primary action. If a screen needs two jobs, split it or use tabs where each tab is one job. |
| P2 | **Minimal, not empty** | Show only what serves the current job. Progressive disclosure over dense forms. Whitespace is a feature. |
| P3 | **Fast & instant** | View changes are immediate (<100ms perceived, NFR-4). No spinners for local data. Optimistic UI on every write. |
| P4 | **Calm & quiet** | One accent color. Restrained motion. No badges screaming for attention. Color is used for meaning, not decoration. |
| P5 | **Spacious** | Generous, consistent spacing rhythm (8px system). Comfortable line length (≤72ch for body text). Never cramped. |
| P6 | **Keyboard-first** | Everything reachable by keyboard. Command palette (`Cmd/Ctrl-K`), "go to" shortcuts, list navigation, `Esc`/`Enter` conventions. Mouse is optional. |
| P7 | **No clutter** | Max one primary button per screen. Secondary actions are quiet. Overflow lives in menus, not on the surface. |
| P8 | **Content-first** | The user's projects and words are the hero. Chrome recedes; the content area dominates. |
| P9 | **Trust & reversibility** | Auto-save everywhere. Destructive actions always confirm (PRD FR-41). Nothing is ever silently lost. |
| P10 | **Consistency over cleverness** | The same interaction always looks and behaves the same way. Predictable beats novel. |

---

## 2. Sitemap & Navigation

### 2.1 Top-level sitemap

```
StudioOS (Application Shell)
│
├─ First-Run Onboarding (overlay, first launch only)
│
├─ 1. Dashboard                      ← default landing
│
├─ 2. Projects
│     ├─ Projects List
│     ├─ New Project              (modal)
│     └─ Project Detail
│           ├─ Overview   (tab · default)
│           ├─ Workflow   (tab · stage tasks + contextual prompts + stage advancer)
│           └─ Notes      (tab)
│
├─ 3. Workflow                       ← now hosts all Prompt features
│     ├─ Pipeline        (tab · default — 8 stages + default task templates)
│     └─ Prompt Library  (tab · browse/search/manage prompts)
│           └─ Prompt Editor      (modal)
│
├─ 4. Resources
│     ├─ Resources List
│     └─ Resource Editor          (modal)
│
├─ 5. Settings
│     ├─ Studio Profile   (section)
│     ├─ Appearance       (section)
│     ├─ Data Management  (section — Export / Import / Reset)
│     └─ About & License  (section)
│
└─ Global overlays (available everywhere)
      ├─ Command Palette / Global Search   (Cmd/Ctrl-K)
      ├─ Toasts                            (transient feedback)
      └─ Confirmation Dialogs              (delete / reset / replace-on-import)
```

### 2.2 Primary navigation (persistent sidebar)

Five items, in order, no nesting:

| Order | Item | Icon | "Go to" shortcut | Default sub-view |
|-------|------|------|------------------|------------------|
| 1 | Dashboard | grid/home | `G` then `D` | — |
| 2 | Projects | folder | `G` then `P` | Projects List |
| 3 | Workflow | flow/route | `G` then `W` | Pipeline tab |
| 4 | Resources | book/library | `G` then `R` | Resources List |
| 5 | Settings | gear | `G` then `S` | Studio Profile |

A **Studio identity block** (logo/initials + studio name) sits at the top of the sidebar; a compact **theme toggle** and **app version** sit at the bottom.

### 2.3 Navigation rules

- The active module is always visually indicated (accent left-border + tinted background + accent icon).
- Module switches are instant (no reload; PRD FR-5).
- Sub-navigation within a module uses **Tabs** (Project Detail, Workflow) or **section anchors** (Settings) — never a second sidebar.
- No dead ends: every list row opens a detail; every detail has a back affordance; every empty state has a primary action.
- Breadcrumb/back pattern on detail screens: `‹ Projects  /  Ava & Liam Wedding`.

---

## 3. Design System

> All values are **design tokens**. Names are canonical; engineers may map them to CSS variables. Both **light** and **dark** themes are first-class (PRD FR-39 / NFR-12).

### 3.1 Color palette

**Neutrals — Light theme**

| Token | Value | Usage |
|-------|-------|-------|
| `bg` | `#FFFFFF` | App background / content surface |
| `bg-subtle` | `#FAFAFA` | Sidebar, page background behind cards |
| `bg-sunken` | `#F4F4F5` | Inset areas, code/quote blocks, hover rows |
| `surface` | `#FFFFFF` | Cards, modals, popovers |
| `border` | `#EAEAEC` | Default hairline borders, dividers |
| `border-strong` | `#D4D4D8` | Input borders, emphasized dividers |
| `text-primary` | `#18181B` | Headings, primary body |
| `text-secondary` | `#52525B` | Secondary text, labels |
| `text-tertiary` | `#A1A1AA` | Placeholder, meta, timestamps |
| `text-disabled` | `#C4C4C8` | Disabled labels |

**Neutrals — Dark theme**

| Token | Value | Usage |
|-------|-------|-------|
| `bg` | `#0F0F11` | App background |
| `bg-subtle` | `#151517` | Sidebar |
| `bg-sunken` | `#1B1B1F` | Inset / hover rows |
| `surface` | `#1A1A1D` | Cards, modals, popovers |
| `border` | `#28282D` | Hairline borders |
| `border-strong` | `#3A3A41` | Input borders |
| `text-primary` | `#EDEDEF` | Headings, primary body |
| `text-secondary` | `#A1A1AA` | Secondary text |
| `text-tertiary` | `#71717A` | Placeholder, meta |
| `text-disabled` | `#52525B` | Disabled labels |

**Accent (single, restrained — "iris/violet")**

| Token | Light | Dark | Usage |
|-------|-------|------|-------|
| `accent` | `#5B5BD6` | `#7C7CF0` | Primary buttons, active nav, focus ring, links |
| `accent-hover` | `#5050C4` | `#8E8EF5` | Hover of accent surfaces |
| `accent-active` | `#4646B0` | `#6E6ADE` | Pressed state |
| `accent-subtle` | `#EEEEFB` | `#20202E` | Tinted backgrounds (active nav, selected chips) |
| `accent-text` | `#FFFFFF` | `#FFFFFF` | Text/icon on accent fill |

**Semantic**

| Meaning | Token | Light fg / bg | Dark fg / bg | Usage |
|---------|-------|---------------|--------------|-------|
| Success | `success` | `#1A7F52` / `#E7F6EE` | `#4ADE80` / `#12241A` | Confirmations, completed |
| Warning | `warning` | `#B45309` / `#FDF3E7` | `#FBBF24` / `#2A2010` | Due-soon, cautions |
| Danger | `danger` | `#DC2626` / `#FDECEC` | `#F87171` / `#2A1414` | Delete, errors, overdue |
| Info | `info` | reuse `accent` | reuse `accent` | Neutral informational |

**Stage colors (workflow)**
Each of the 8 stages gets one calm hue for badges/progress, used at low saturation. Sequence follows the pipeline order (cool → warm) so progress reads left-to-right:

| Stage | Token | Light dot | Notes |
|-------|-------|-----------|-------|
| Inquiry | `stage-1` | `#8B8B98` (slate) | Neutral start |
| Discovery | `stage-2` | `#5B7CD6` (blue) | |
| Booking | `stage-3` | `#5BB0D6` (cyan) | |
| Planning | `stage-4` | `#5BC0A8` (teal) | |
| Session | `stage-5` | `#6FB85B` (green) | The shoot |
| Editing | `stage-6` | `#C9A23F` (amber) | |
| Delivery | `stage-7` | `#D6845B` (orange) | |
| Follow-up | `stage-8` | `#B05BD6` (violet) | Close the loop |

> Stage colors are *identity accents only* (dot + progress fill). They never replace the semantic palette and never carry text-critical meaning alone (accompany with the stage label). Contrast obligations are met by text, not the dot.

### 3.2 Typography

**Font family.** Use a **system UI sans stack** as the default (guarantees offline, zero payload). Optionally ship a self-hosted **Inter** (bundled, no CDN — preserves FR-45) as a progressive enhancement. Monospace uses the system mono stack.

- UI/Body: `system-ui / -apple-system / Segoe UI / Roboto / Helvetica / Arial`
- Mono (IDs, code-ish): `ui-monospace / SFMono / Menlo / Consolas`

**Type scale** (1.25 major-third-ish, tuned for UI density):

| Token | Size / Line-height | Weight | Letter-spacing | Usage |
|-------|--------------------|--------|----------------|-------|
| `display` | 28 / 34 | 600 | -0.02em | Onboarding hero, empty-state hero |
| `h1` | 22 / 28 | 600 | -0.01em | Page titles |
| `h2` | 18 / 24 | 600 | -0.01em | Section titles, card headers |
| `h3` | 15 / 20 | 600 | 0 | Sub-sections, list group labels |
| `body` | 14 / 21 | 400 | 0 | Default body text, inputs |
| `body-strong` | 14 / 21 | 500 | 0 | Emphasized body, active labels |
| `small` | 13 / 18 | 400 | 0 | Secondary/meta, help text |
| `caption` | 12 / 16 | 500 | 0.01em | Badges, timestamps, overlines |
| `mono` | 12.5 / 18 | 400 | 0 | IDs, tokens, JSON preview |

Body text max line length: **72 characters**. Numerals in tables/dates: tabular figures where available.

### 3.3 Spacing system

**Base unit = 4px.** Use the scale only; never arbitrary pixel values.

| Token | px | Common use |
|-------|----|-----------| 
| `space-0` | 0 | Reset |
| `space-1` | 4 | Icon/text gap, tight inline |
| `space-2` | 8 | Compact padding, chip padding |
| `space-3` | 12 | Control inner padding, list-row gap |
| `space-4` | 16 | Default component padding, form field gap |
| `space-5` | 20 | Card padding |
| `space-6` | 24 | Section gap, card gap |
| `space-8` | 32 | Between major blocks |
| `space-10` | 40 | Page top padding |
| `space-12` | 48 | Large section separation |
| `space-16` | 64 | Empty-state vertical centering |

Rhythm rules: page content padding = `space-8` (desktop); card padding = `space-5`; vertical gap between form fields = `space-4`; gap between sections = `space-8`.

### 3.4 Border radius

| Token | px | Usage |
|-------|----|-------|
| `radius-sm` | 6 | Inputs, small buttons, chips, checkboxes |
| `radius-md` | 8 | Buttons, cards, list rows |
| `radius-lg` | 12 | Modals, large cards, popovers |
| `radius-xl` | 16 | Onboarding panel, hero surfaces |
| `radius-full` | 9999 | Avatars, dots, pill badges, toggle |

### 3.5 Shadows (elevation)

Kept soft and low — calm, not floaty. Dark theme uses subtler shadows + border to define edges.

| Token | Light | Usage |
|-------|-------|-------|
| `shadow-0` | none | Flat surfaces on `bg` |
| `shadow-1` | `0 1px 2px rgba(24,24,27,.06)` | Cards, list rows on hover |
| `shadow-2` | `0 4px 12px rgba(24,24,27,.08)` | Popovers, dropdowns, toasts |
| `shadow-3` | `0 12px 32px rgba(24,24,27,.14)` | Modals, command palette |

Dark theme: reduce alpha ~40% and pair every elevated surface with a 1px `border`.

### 3.6 Icons

- **Style:** single-weight **line icons**, 1.5px stroke, rounded joins, `currentColor` (inherit text color).
- **Sizes:** `16` (inline/controls), `20` (nav, buttons default), `24` (empty-state, hero).
- **Delivery:** **inline SVG sprite bundled locally** (no icon-font CDN, no external requests — FR-45). One sprite file, referenced by symbol id.
- **Inventory (v1.0):** home/grid, folder, route/flow, book, gear, search, plus, chevron-right, chevron-down, check, circle, clock, calendar, copy, star (outline+filled), edit/pencil, trash, download, upload, refresh/reset, x/close, dots-horizontal (overflow), arrow-right, warning-triangle, info-circle, sun, moon, drag-handle, external-link.
- Icons are decorative unless they are the sole control content; icon-only controls require an accessible label (see §10).

### 3.7 Grid & layout

- **App frame:** fixed sidebar + fluid content.
  - Sidebar width: **248px** (desktop), collapses to **64px icon-rail** (tablet), drawer (phone).
  - Content max-width: **1200px**, centered, with `space-8` gutters. Reading-heavy panels cap at **760px**.
- **Content grid:** 12-column fluid grid, `space-6` gap, for dashboards and card lists. Cards use `auto-fill, minmax(280px, 1fr)` behavior (responsive card wrap).
- **Two-pane detail** (Project Detail): main column + optional right rail (contextual prompts) at ≥1024px; rail collapses below.

### 3.8 Breakpoints

| Name | Range | Behavior |
|------|-------|----------|
| `desktop` | ≥ 1024px | Full sidebar, multi-column, right rails visible |
| `tablet` | 768–1023px | Icon-rail sidebar (or slide-over), single/simplified columns, rails collapse into tabs/accordions |
| `phone` (best-effort, NFR-10) | < 768px | Sidebar → top-bar hamburger drawer; single column; command palette still available |

### 3.9 Animation & motion

Calm, purposeful, fast. Respect `prefers-reduced-motion` (disable transforms, keep opacity).

| Token | Duration | Easing | Applies to |
|-------|----------|--------|-----------|
| `motion-fast` | 120ms | ease-out | Hover, focus ring, checkbox toggle |
| `motion-base` | 180ms | ease-out | View/tab transitions (fade), dropdown |
| `motion-slow` | 240ms | cubic ease-out | Modal/palette enter, toast slide, drawer |

Rules: fades and small (4–8px) translations only. No bounce, no spin (except a subtle rotating refresh glyph). Toasts slide up + fade. Modals fade + scale from 0.98→1. Stage progress fills with `motion-base`.

### 3.10 Focus states

- All interactive elements show a focus ring on **keyboard focus only** (`:focus-visible`): **2px `accent` ring, 2px offset**, `radius` matching the element.
- Focus is never removed without a visible replacement.
- Focus order follows visual order. Modals/palette **trap focus**; `Esc` closes and returns focus to the trigger.

### 3.11 Dark mode policy

- Three settings: **System (default) / Light / Dark** (PRD FR-39; `settings.theme`).
- "System" follows the OS preference live; explicit Light/Dark overrides and persists.
- Every token has a light and dark value; **no hard-coded colors** outside the token set.
- Dark theme relies on `border` + subtle shadow (not heavy shadow) to separate surfaces.
- Theme toggle appears in the sidebar footer (cycle) and in Settings → Appearance (explicit choice). Switch is instant, no reload.

---

## 4. Component Library

Each component below defines: **anatomy · states · spacing · color · typography · hover/active/disabled · accessibility.** Components are the single source of truth; screens compose them and must not introduce one-off variants.

### 4.1 Sidebar (primary navigation)

- **Anatomy:** studio identity block (avatar/initials + name) · 5 nav items (icon + label) · footer (theme toggle, version).
- **Item states:** default (secondary text, no fill) · hover (`bg-sunken`, primary text) · **active** (accent left-border 2px + `accent-subtle` bg + accent icon + `body-strong`) · focus-visible (ring).
- **Spacing:** item height 36px; icon-label gap `space-2`; item horizontal padding `space-3`; section padding `space-4`.
- **Typography:** `body` (label), active is `body-strong`.
- **Responsive:** ≥1024 full; 768–1023 icon-rail (labels hidden, tooltip on hover/focus); <768 hidden behind hamburger → slide-over drawer with scrim.
- **Accessibility:** `nav` landmark; current item marked as current; icon-rail items keep accessible names via tooltip/label; drawer traps focus and closes on `Esc`.

### 4.2 Header / Top bar

- **Anatomy:** left = page title or breadcrumb; center-right = **global search field** (opens command palette); right = **primary action button** (context-aware: "New Project", "New Prompt", "New Resource") + optional overflow menu.
- **States:** static; search field has default/focus states; sticky on scroll with a hairline `border` bottom once scrolled.
- **Spacing:** height 56px; horizontal padding `space-8`; elements gap `space-4`.
- **Typography:** page title `h1`; breadcrumb `small` with `text-tertiary` separators.
- **Responsive:** on tablet/phone the search collapses to an icon button; hamburger appears at <768.
- **Accessibility:** `banner`/`header` landmark; the primary action is a real button with a clear label; breadcrumb is a nav landmark with links.

### 4.3 Card

- **Anatomy:** surface container; optional header (title + meta + actions), body, footer.
- **Variants:** `flat` (border only) · `raised` (border + `shadow-1`, used for interactive/clickable cards). Project card, prompt card, resource card, stat tile all derive from Card.
- **States:** default · hover (raised: `shadow-1`→lift + `border-strong`) · pressed (translate 0) · selected (accent border + `accent-subtle`) · focus-visible (ring).
- **Spacing:** padding `space-5`; internal element gap `space-3`; card-to-card gap `space-6`.
- **Color/Type:** `surface` bg, `border`; title `h3`, meta `small`/`text-tertiary`.
- **Accessibility:** a clickable card is a single focusable control with one accessible name; nested buttons (e.g., star) are separate stop-points and must not be inside the card's main link (avoid nested interactive). Prefer a primary link + adjacent action buttons.

### 4.4 Buttons

Hierarchy — **max one primary per screen** (P7).

| Variant | Fill / Border | Text | Use |
|---------|---------------|------|-----|
| **Primary** | `accent` fill | `accent-text` | The one main action |
| **Secondary** | `surface` + `border-strong` | `text-primary` | Common secondary actions |
| **Ghost** | transparent | `text-secondary` | Low-emphasis, toolbars |
| **Danger** | transparent + `danger` text (fill on confirm dialogs) | `danger` | Delete/reset (confirm step fills) |
| **Icon button** | transparent, square | `text-secondary` | Icon-only, needs label |

- **Sizes:** `sm` 28px h / `caption`–`small` · `md` 34px h / `body` (default) · icon-button 34×34 (sm 28×28).
- **Spacing:** horizontal padding `space-4` (md), icon+label gap `space-2`, `radius-md`.
- **States:** hover (primary→`accent-hover`; secondary→`bg-sunken`; ghost→`bg-sunken`) · active/pressed (accent-active; translateY 0; slightly darker) · focus-visible (ring) · **disabled** (50% opacity, `not-allowed`, no hover, still readable) · loading is **not used** for local actions (instant); only Import/Export may show a brief inline "Working…" label.
- **Typography:** `body-strong` for primary, `body` others.
- **Accessibility:** real buttons; icon-only buttons require `aria-label`; disabled buttons are programmatically disabled (not just styled); never convey the only meaning by color (danger also uses a trash icon + label).

### 4.5 Inputs (text, textarea, select, date)

- **Anatomy:** label (`small`, `text-secondary`) · control · optional help text (`small`, `text-tertiary`) · optional error message (`small`, `danger`).
- **Control states:** default (`surface`, `border-strong`, `text-primary`) · hover (`border` darkens) · **focus** (accent ring + `accent` border) · filled · **error** (`danger` border + error text + warning icon) · **disabled** (`bg-sunken`, `text-disabled`) · read-only (no border, plain text).
- **Spacing:** control height 34px (single-line); padding `space-3`; label-to-control gap `space-1`; field-to-field gap `space-4`; `radius-sm`.
- **Types:** text, email, phone (free text, no validation beyond format hints), textarea (auto-grow, min 3 rows), select (native, custom chevron), date (native date picker), amount (text with currency prefix — tracking only, no math per NG8).
- **Typography:** `body` in control; placeholder `text-tertiary`.
- **Accessibility:** every input has a programmatic `<label>`; errors are associated and announced; required fields marked in label; placeholder is never the only label; date picker keyboard-operable.

### 4.6 Search

- **Two forms:**
  - **Inline search** (Projects, Prompts, Resources): input with leading search icon, clear (`x`) button when filled, live-filters the list as you type (debounced ~120ms). Empty query = full list.
  - **Command palette / global search** (`Cmd/Ctrl-K`): centered overlay, single input, grouped results (Projects, Navigate, Actions), arrow-key navigation, `Enter` to execute, `Esc` to close. See §4.14 and §5.14.
- **States:** default · focus (accent ring) · with-results · **no-results** (see empty state).
- **Spacing:** input height 36–40px; result row height 40px; group label `caption`/`text-tertiary`.
- **Accessibility:** combobox semantics; results list is keyboard-navigable; active option indicated; announces result count.

### 4.7 Checklist (task item)

Used in Project → Workflow tab and (as templates) in Workflow → Pipeline.

- **Anatomy:** checkbox · task label · optional badges (`custom`) · row actions on hover (edit, delete for custom tasks) · optional drag-handle (template editor only).
- **States:** unchecked · **checked** (accent-filled checkbox with check glyph, label `text-tertiary` + strikethrough) · hover (row `bg-sunken`, actions appear) · focus-visible (ring on checkbox/row) · disabled (rare).
- **Spacing:** row height 36–40px; checkbox 18px, gap `space-3`; group padding `space-3`.
- **Color/Type:** label `body`; completed label `text-tertiary`.
- **Interaction:** click checkbox OR press `Space`/`Enter` on focused row toggles; toggling updates the stage progress bar immediately (optimistic, auto-saved).
- **Accessibility:** native checkbox semantics; label clickable and associated; completed state conveyed by more than strikethrough (checkbox state is authoritative).

### 4.8 Progress bar (stage progress)

- **Anatomy:** track (`bg-sunken`) + fill (stage color or `accent`) + optional count label (`3/5`).
- **Variants:** **linear** (per-stage task completion) · **stepper/segmented** (8-stage pipeline position; see §4.15).
- **States:** 0% (empty track) · partial · 100% (fill + subtle success tint). Animates on change (`motion-base`).
- **Spacing:** height 6px (`radius-full`); label `caption` to the right, gap `space-2`.
- **Accessibility:** `progressbar` role with min/max/now and a text label (`3 of 5 tasks complete`); never rely on color alone — always show the count.

### 4.9 Badges / Chips

- **Types:** **Stage badge** (dot in stage color + stage name) · **Status badge** (active/archived/completed/cancelled — neutral/success/muted/danger) · **Type badge** (wedding/portrait/brand/event/other — neutral) · **Category chip** (prompt/resource categories — neutral, selectable as filter) · **Favorite** (star, filled=on) · **Count badge** (small number, neutral).
- **States:** static (badges) · selectable chips: default / hover (`bg-sunken`) / **selected** (`accent-subtle` bg + accent text) / focus-visible.
- **Spacing:** height 22–24px; padding `space-2` horizontal; dot 8px + gap `space-1`; `radius-full` (pill) or `radius-sm` (square chip).
- **Typography:** `caption` (500 weight).
- **Accessibility:** badges are text (not color-only); selectable chips are buttons/toggles with pressed state exposed.

### 4.10 Tabs

Used for Project Detail (Overview/Workflow/Notes) and Workflow (Pipeline/Prompt Library).

- **Anatomy:** horizontal tab list; each tab = label (+ optional count badge); active indicator = 2px `accent` underline.
- **States:** default (`text-secondary`) · hover (`text-primary`) · **active** (`text-primary` + accent underline) · focus-visible (ring) · disabled (rare).
- **Spacing:** tab height 40px; horizontal padding `space-4`; underline flush to bottom border.
- **Interaction:** click or `←/→` arrow keys move between tabs (roving tabindex); content swaps instantly.
- **Accessibility:** `tablist`/`tab`/`tabpanel` semantics; selected tab exposed; arrow-key navigation; panel labeled by its tab.

### 4.11 Prompt card

- **Anatomy:** category chip + optional stage relevance dot · **title** · body preview (2–3 lines, truncated) · footer: **Copy** button (primary-ghost), **Favorite** star, overflow (Edit, Delete for user prompts; bundled prompts are Duplicate-to-edit).
- **States:** default · hover (raise + reveal Copy prominently) · focus-visible · **copied** (Copy button momentarily shows "Copied ✓", triggers success toast) · favorited (star filled).
- **Spacing:** card padding `space-5`; title→preview gap `space-2`; footer gap `space-3`.
- **Typography:** title `h3`; preview `small`/`text-secondary`; chip `caption`.
- **Interaction:** Copy → clipboard (Clipboard API; fallback selection). If opened in a **project context**, placeholder tokens (`{{clientName}}` etc., FR-31) are substituted before copy; in library context, tokens copy literally with a subtle hint.
- **Accessibility:** Copy is a labeled button (`Copy "<title>" to clipboard`); copied confirmation announced via live region; star is a toggle with pressed state.

### 4.12 Resource card

- **Anatomy:** category chip + source tag (Bundled/My) · **title** · description (2 lines) · footer: **Open** (if link — external-link icon; opens in new tab) OR **View note** (expands text) · overflow (Edit, Delete for user resources).
- **States:** default · hover (raise) · focus-visible · expanded (note shown inline).
- **Spacing/Type:** as Prompt card.
- **Accessibility:** external links marked (opens new tab announced); bundled vs. user distinguished by text tag, not color alone.

### 4.13 Toast notifications

- **Anatomy:** icon (success/info/warning/danger) + message + optional single action (e.g., **Undo**, **Export now**) + auto-dismiss.
- **Placement:** bottom-center (desktop) / bottom full-width (phone). Stack max 3; newest on top; older collapse.
- **Timing:** success/info auto-dismiss 4s; warning 6s; danger persists until dismissed or actioned. `motion-slow` slide-up + fade.
- **States:** enter · visible · hover (pauses auto-dismiss) · exit.
- **Typography:** message `small`/`body`; action `body-strong` accent.
- **Use cases:** "Project created", "Copied to clipboard", "Data exported", "Import complete — N projects restored", "Couldn't save — storage may be full", "Deleted · Undo".
- **Accessibility:** `status` (polite) for success/info, `alert` (assertive) for errors; never the *only* channel for critical errors (also reflect inline); dismissible by keyboard.

### 4.14 Modal (form/content overlay)

Used for New Project, Prompt Editor, Resource Editor.

- **Anatomy:** scrim (dim + slight blur) · centered panel (`surface`, `radius-lg`, `shadow-3`) · header (title + close `x`) · body (scrolls if tall) · footer (secondary "Cancel" + primary action, right-aligned).
- **Sizing:** width 480–560px (forms), max-height 85vh with internal scroll; `space-6` padding.
- **States:** enter (fade + scale 0.98→1) · open · exit. Background inert.
- **Interaction:** open via primary action; **focus moves to first field**; `Esc` or Cancel or scrim-click closes (scrim-click only if no unsaved changes — otherwise confirm discard); `Cmd/Ctrl-Enter` submits.
- **Accessibility:** `dialog` (modal) with labelled title; **focus trap**; return focus to trigger on close; scrim is inert to AT.

### 4.15 Dialog (confirmation)

Used for Delete, Reset, Replace-on-import (PRD FR-41).

- **Anatomy:** small centered panel · icon (warning/danger) · title (the consequence, plainly) · body (what will happen + irreversibility note) · footer: **Cancel** (secondary, default focus) + **Confirm** (danger fill, explicit verb: "Delete project", "Reset all data", "Replace my data").
- **Sizing:** 380–440px; `space-6` padding.
- **Behavior:** default focus on the **safe** action (Cancel); confirm requires explicit click/Enter-on-confirm; destructive confirm may require the confirm button to be the focused-then-activated target (no accidental double-Enter). Reset/replace states clearly that current data will be lost and suggests exporting first.
- **Accessibility:** `alertdialog`; focus trapped; `Esc` = cancel; consequence stated in text, not color alone.

### 4.16 Supporting patterns (composed, not new features)

- **Stage advancer (segmented stepper):** the 8 stages as a horizontal segmented control at the top of Project → Workflow; current stage highlighted; completed stages filled (stage color); future stages muted. Primary button **"Advance to <Next>"**; quiet **"‹ Move back"**. Clicking a stage segment jumps the project to that stage (with a lightweight confirm if skipping ahead). Reflects PRD FR-16.
- **Empty state:** centered icon (24) + `h2` headline + `small` supportive line + one **primary action**. Every list/module defines its own copy (see screens). Calm, encouraging, never a dead end.
- **Dropdown / overflow menu:** triggered by `dots-horizontal`; `surface` popover, `shadow-2`, `radius-lg`; items 32px; danger items use `danger` text; keyboard-navigable; `Esc` closes.
- **Tooltip:** for icon-only controls and truncated text; `mono`/`small`; appears on hover + focus; never contains essential-only info.
- **Divider / section header:** `h3` overline + hairline `border`; consistent `space-8` above.

---

## 5. Screen Specifications

Every screen uses the same template: **Purpose · User goal (the ONE job) · Entry · Layout · Components · Buttons · Inputs · Empty · Error · Success · Shortcuts · Interactions · Responsive.** Screens compose only components from §4.

---

### 5.0 Application Shell (persistent frame)

**Purpose.** The consistent chrome that hosts every screen.
**User goal.** Move anywhere instantly and always know where I am.
**Layout.**
```
┌───────────────────────────────────────────────────────────────────────┐
│ [Header]  breadcrumb / title        [ ⌕ Search ⌘K ]     [+ Primary ]   │
├──────────────┬────────────────────────────────────────────────────────┤
│ [Sidebar]    │                                                         │
│ ◐ Studio     │                                                         │
│              │                    [ Active screen ]                    │
│ ● Dashboard  │                                                         │
│ ○ Projects   │                                                         │
│ ○ Workflow   │                                                         │
│ ○ Resources  │                                                         │
│ ○ Settings   │                                                         │
│              │                                                         │
│ ☾ theme  v1  │                                                         │
└──────────────┴────────────────────────────────────────────────────────┘
        [ Toast layer bottom-center ]      [ Modal/Dialog/Palette overlays ]
```
**Components.** Sidebar (§4.1), Header (§4.2), Toast layer (§4.13), overlay host (§4.14/4.15/5.14).
**Shortcuts.** `Cmd/Ctrl-K` palette · `G then D/P/W/R/S` navigate · `Esc` close overlay · `?` open shortcut cheat-sheet.
**Responsive.** See §11. Sidebar collapses; header search collapses to icon.

---

### 5.1 First-Run Onboarding

**Purpose.** Orient a brand-new user and personalize the app in <60s.
**User goal (ONE job).** Understand the 8-stage workflow and (optionally) set my studio name — then get to work.
**Entry.** Automatically on first launch (no saved data). Never shown again once dismissed (`settings.onboardingDismissed`).
**Layout.** Centered panel (`radius-xl`, `shadow-3`) over a dimmed dashboard.
```
┌─────────────────────────────────────────┐
│  Welcome to StudioOS                     │
│  Run every shoot from inquiry to         │
│  follow-up — all offline, all yours.     │
│                                          │
│  Inquiry → Discovery → Booking →         │
│  Planning → Session → Editing →          │
│  Delivery → Follow-up                    │
│                                          │
│  Studio name:  [__________________]      │
│                                          │
│         [ Skip ]      [ Start ▸ ]        │
└─────────────────────────────────────────┘
```
**Components.** Modal-like panel, Input (studio name), Primary + Ghost buttons, an 8-stage mini pipeline (read-only stepper).
**Buttons.** **Start** (primary — saves name, seeds already done, closes) · **Skip** (ghost — closes without name).
**Inputs.** Studio name (optional, single text field).
**Empty state.** N/A (this *is* the first state).
**Error state.** If persistence unavailable (private mode): show an inline warning banner — "StudioOS can't save to this browser. Your work won't persist. Use a normal window, or export backups often." Offer a "Learn more" note. Allow continue.
**Success state.** Panel closes → Dashboard shows the seeded **sample project** and a one-line tip ("This is a sample — delete it anytime").
**Shortcuts.** `Enter` = Start · `Esc` = Skip.
**Interactions.** Single screen, single decision (P1). No multi-step tour.
**Responsive.** Panel becomes near-full-width with side margins on phone.

---

### 5.2 Dashboard

**Purpose.** The daily home: state of the business + what needs attention.
**User goal (ONE job).** See where everything stands and jump to what matters now.
**Entry.** Default landing; `G D`; sidebar.
**Layout.**
```
Dashboard                                            [ + New Project ]
────────────────────────────────────────────────────────────────────
[ Active: 12 ] [ This week: 3 ] [ Overdue: 1 ] [ Completed: 40 ]   ← stat tiles

Needs attention                                     Pipeline at a glance
┌───────────────────────────────┐   ┌───────────────────────────────┐
│ ⚠ Miller Gallery — due today  │   │ Inquiry     ▓▓░░  3           │
│ ● Ava & Liam — session Sat    │   │ Discovery   ▓░░░  1           │
│ ● Chen Brand — proposal due   │   │ Booking     ▓▓░░  2           │
│ …                             │   │ Planning    ▓░░░  1 …         │
└───────────────────────────────┘   └───────────────────────────────┘

Recent projects
[ card ] [ card ] [ card ] [ card ]
```
**Components.** Stat tiles (Card variant), "Needs attention" list (rows → project), Pipeline summary (per-stage count + mini progress), Recent project cards, Header primary "New Project".
**Buttons.** New Project (primary) · each attention row and project card is a link to Project Detail.
**Inputs.** None (read-only dashboard).
**Empty state.** No projects yet → centered hero: folder icon, "No projects yet", "Create your first project to start your workflow." + **New Project** primary. (Sample project prevents this on true first run unless deleted.)
**Error state.** If data failed to load/corrupt: non-destructive banner — "We had trouble reading your data" + **Restore from backup** / **Reset** (both via dialogs). Never auto-wipe (NFR-14).
**Success state.** N/A (informational screen); actions elsewhere surface toasts.
**Shortcuts.** `N` new project · `Enter` opens focused item · arrow keys move through attention list.
**Interactions.** Clicking any item deep-links to the exact project/tab (e.g., an overdue task opens Project → Workflow). Attention sorted by urgency (overdue → today → upcoming).
**Responsive.** Two columns (attention | pipeline) stack to one on tablet; stat tiles wrap 4→2→1; cards wrap.

---

### 5.3 Projects — List

**Purpose.** Find and open any project; create new ones.
**User goal (ONE job).** Locate the project I need (and start new ones).
**Entry.** Sidebar Projects; `G P`.
**Layout.**
```
Projects                                              [ + New Project ]
────────────────────────────────────────────────────────────────────
[ ⌕ Search projects ]   [Stage ▾] [Type ▾] [Status ▾]     [☰ list / ▦ cards]

┌───────────────────────────────────────────────────────────────────┐
│ ● Ava & Liam Wedding   Wedding   ◐ Planning   Sat Aug 9   ›        │
│ ● Miller Family        Portrait  ◐ Delivery   due today   ›        │
│ ● Chen Brand Q3        Brand     ◐ Booking     —          ›        │
└───────────────────────────────────────────────────────────────────┘
```
**Components.** Inline Search (§4.6), Filter dropdowns (Stage/Type/Status), view toggle (list/cards), project rows or Project cards, Header primary.
**Buttons.** New Project (primary) · row/card → Detail · row overflow (Archive, Delete via dialog).
**Inputs.** Search field; three filter selects; view toggle.
**Empty states.**
- *No projects at all:* hero — "No projects yet" + New Project.
- *No results for filter/search:* "No projects match" + **Clear filters** ghost action (does not offer create, to keep the job focused on finding).
**Error state.** Inline "Couldn't load projects" banner with Restore/Reset (rare; corrupt data).
**Success state.** Creating from here returns to list with new project highlighted + toast "Project created".
**Shortcuts.** `N` new · `/` focus search · `↑/↓` move selection · `Enter` open · `E` archive focused · arrow + `Enter` throughout.
**Interactions.** Search + filters combine (AND). Sort default: soonest key date first, then recently updated. Filters persist within session.
**Responsive.** Cards view default on tablet/phone; filters collapse into a single "Filter" sheet on phone.

---

### 5.4 New Project (modal)

**Purpose.** Capture a new client project fast.
**User goal (ONE job).** Create a project with the essentials, nothing more.
**Entry.** Any "New Project" button; `N`.
**Layout.** Modal (§4.14).
```
┌── New project ─────────────────────── ✕ ─┐
│ Project title *   [_____________________] │
│ Client name       [_____________________] │
│ Type              [ Wedding ▾ ]           │
│ Session date      [  ▢ date  ]            │
│ Delivery deadline [  ▢ date  ]            │
│                                           │
│              [ Cancel ]  [ Create ▸ ]     │
└───────────────────────────────────────────┘
```
**Components.** Modal, Inputs (text, select, date), Primary/Secondary buttons.
**Buttons.** **Create** (primary; disabled until title present) · **Cancel** (secondary).
**Inputs.** Title (required), Client name, Type (select), Session date, Delivery deadline. (Remaining fields — contact, location, amount, deliverables, notes — are added later in Detail to keep this focused; P1/P2.)
**Empty state.** N/A.
**Error state.** Title empty → inline field error "Give the project a title"; Create stays disabled. If save fails (storage) → danger toast, modal stays open, data preserved.
**Success state.** Modal closes → opens the new Project Detail (Overview) in **Inquiry** stage → toast "Project created".
**Shortcuts.** `Cmd/Ctrl-Enter` create · `Esc` cancel (confirm discard if fields dirty).
**Interactions.** Auto-focus title. Enter in a single-line field advances; only `Cmd/Ctrl-Enter` submits (avoids accidental create).
**Responsive.** Full-width sheet from bottom on phone.

---

### 5.5 Project Detail — Overview (tab)

**Purpose.** The system of record for one project's information.
**User goal (ONE job).** View and edit everything about this project.
**Entry.** Any project link; default tab of Project Detail.
**Layout.**
```
‹ Projects / Ava & Liam Wedding                    [ ⋯ ]  ◐ Planning
[ Overview ] [ Workflow ] [ Notes ]
────────────────────────────────────────────────────────────────────
Client            [ Ava Bennett ]     Type    [ Wedding ▾ ]
Email             [ ava@… ]           Status  [ Active ▾ ]
Phone             [ … ]               Session [ Aug 9, 2026 ]
Location          [ Napa, CA ]        Delivery[ Sep 6, 2026 ]
Amount            [ $4,200 ]
Deliverables      [ 500 edited images, 1 album … ]
```
**Components.** Breadcrumb, Tabs (§4.10), Stage badge, overflow menu, inline-editable Inputs (label + field pairs), autosave indicator.
**Buttons.** Overflow (⋯): Archive, Duplicate-as-template *(if implemented; roadmap)*, **Delete** (danger → dialog). Stage badge is display-only here (advancing lives in Workflow tab).
**Inputs.** All project fields (§Appendix A of PRD) editable inline; each saves on blur/change (optimistic).
**Empty state.** New project shows empty fields with helpful placeholders; no separate empty screen.
**Error state.** Field-level save failure → inline "Not saved" marker on that field + danger toast; value retained for retry.
**Success state.** Subtle "Saved" indicator (fades) near the header on each successful autosave; no interruptive toast for routine edits.
**Shortcuts.** `1/2/3` or `←/→` switch tabs · `Cmd/Ctrl-S` = force-save (also happens automatically) · `E` focus first field.
**Interactions.** Everything autosaves (P9). Changing Status to Completed/Cancelled prompts nothing here (workflow completion handled in Workflow tab), but reflects on Dashboard.
**Responsive.** Two-column field grid → single column < 900px.

---

### 5.6 Project Detail — Workflow (tab)  ← contextual prompts live here

**Purpose.** Drive the project through its current stage with tasks + contextual prompts.
**User goal (ONE job).** Complete this stage's work and advance the project.
**Entry.** Workflow tab of Project Detail.
**Layout.**
```
‹ Projects / Ava & Liam Wedding                    [ ⋯ ]
[ Overview ] [ Workflow ] [ Notes ]
────────────────────────────────────────────────────────────────────
❶Inquiry ▸ ❷Discovery ▸ ❸Booking ▸ ❹Planning ▸ ❺… (segmented stepper)
                                   ▲ current

Planning tasks              3/5 ▓▓▓░░        │  Prompts for Planning
┌──────────────────────────────────────┐    │  ┌───────────────────┐
│ ☑ Build shot list                    │    │  │ ✎ Client prep guide│
│ ☑ Confirm timeline & logistics       │    │  │  "Hi {{clientName}}│
│ ☑ Scout / confirm location           │    │  │   …"      [Copy]   │
│ ☐ Send client prep guide             │    │  ├───────────────────┤
│ ☐ Confirm day-of details             │    │  │ ✎ Timeline email   │
│ [ + Add task ]                       │    │  │           [Copy]   │
└──────────────────────────────────────┘    │  └───────────────────┘
                              [ ‹ Move back ]  [ Advance to Session ▸ ]
```
**Components.** Tabs, **Stage advancer/stepper** (§4.16), Checklist (§4.7), Progress bar (§4.8), **Prompt cards filtered to current stage** (§4.11) in a right rail, "Add task" inline, primary advance button.
**Buttons.** **Advance to <Next>** (primary) · **‹ Move back** (ghost) · **+ Add task** (ghost) · per prompt **Copy** (with token substitution from this project) · task row edit/delete (custom tasks).
**Inputs.** Task checkboxes; add-task inline text; (prompts are read/copy here — full management in Workflow module).
**Empty state.** *No prompts tagged to this stage:* rail shows "No prompts for this stage yet" + link **Manage prompts** (→ Workflow › Prompt Library, pre-filtered). *Final stage (Follow-up) reached:* advance button becomes **Mark project complete** (sets status Completed, toast + optional review-prompt reminder surfaced from the stage's prompts).
**Error state.** Copy failure (clipboard blocked) → fallback: prompt text opens selected for manual copy + toast "Press Cmd/Ctrl-C to copy".
**Success state.** Task check → progress animates. Copy → "Copied ✓" on the button + success toast. Advance → stepper animates to next stage; success toast "Moved to Session".
**Shortcuts.** `Space/Enter` toggle focused task · `A` advance stage · `[`/`]` move back/forward stage · `C` copy focused prompt.
**Interactions.** Advancing is **user-controlled** (not automatic on 100%), but if tasks are incomplete the advance button shows a gentle inline hint (non-blocking). Tokens (`{{clientName}}`, `{{sessionDate}}`, `{{studioName}}`) filled from this project + studio profile on copy.
**Responsive.** Right prompt rail moves **below** the checklist as a collapsible "Prompts for this stage" accordion < 1024px.

---

### 5.7 Project Detail — Notes (tab)

**Purpose.** A calm space for freeform project notes.
**User goal (ONE job).** Capture and read notes about this project.
**Entry.** Notes tab.
**Layout.** Single centered column (≤760px), large auto-grow textarea, autosave.
**Components.** Tabs, Textarea (§4.5), autosave indicator.
**Buttons.** None beyond overflow; content-first.
**Inputs.** One notes textarea (plain text, auto-grow).
**Empty state.** Placeholder: "Jot anything about this project — client preferences, ideas, reminders…".
**Error state.** Save failure → "Not saved" indicator + danger toast; text preserved.
**Success state.** Subtle "Saved".
**Shortcuts.** Tab switching as §5.5.
**Responsive.** Full width with comfortable margins.

---

### 5.8 Workflow — Pipeline (tab)

**Purpose.** View the 8 stages and customize their **default task templates** (PRD FR-19/FR-23).
**User goal (ONE job).** Shape the default checklist new projects will inherit.
**Entry.** Sidebar Workflow (default tab); `G W`.
**Layout.**
```
Workflow                                          [ + New Prompt (in Prompts tab) ]
[ Pipeline ] [ Prompt Library ]
────────────────────────────────────────────────────────────────────
The 8 stages every project moves through. Edit the default tasks each
new project starts with. (Existing projects keep their own tasks.)

❶ Inquiry
   ⠿ ☐ Log inquiry details & source            [✎] [🗑]
   ⠿ ☐ Send inquiry reply                       [✎] [🗑]
   [ + Add default task ]
❷ Discovery …
❸ Booking …           (accordion per stage)
```
**Components.** Tabs, stage accordions, Checklist in **template mode** (drag-handle to reorder, edit/delete, add), info banner.
**Buttons.** Per task: edit, delete; per stage: **+ Add default task**; (rename/reorder stages = deferred "Could", surfaced as disabled/"coming soon" affordance or simply omitted per OQ-2).
**Inputs.** Task label text (add/edit inline).
**Empty state.** A stage with no default tasks → "No default tasks — add one" inline.
**Error state.** Save failure → danger toast; edit retained.
**Success state.** Subtle "Saved"; explanatory note that changes affect **new** projects only (existing projects unaffected — matches PRD FR-23).
**Shortcuts.** `↑/↓` navigate tasks · `Enter` edit · drag or `Space`+arrows to reorder (keyboard reorder) · `Del` delete (with dialog if non-empty).
**Interactions.** Reordering persists to the template. Clear, repeated messaging that templates ≠ live project tasks.
**Responsive.** Accordions full width; drag-handles remain; on phone reorder via up/down buttons instead of drag.

---

### 5.9 Workflow — Prompt Library (tab)

**Purpose.** Browse, search, and manage all reusable prompt templates (merged here from the former standalone module).
**User goal (ONE job).** Find or manage the right prompt template.
**Entry.** Workflow → Prompt Library tab. Also deep-linked from Project → Workflow ("Manage prompts").
**Layout.**
```
Workflow                                                 [ + New Prompt ]
[ Pipeline ] [ Prompt Library ]
────────────────────────────────────────────────────────────────────
[ ⌕ Search prompts ]   [★ Favorites]   Category: (All)(Emails)(Discovery)(Posing)(Delivery)(Social)
                                        Stage: (Any ▾)
┌──────────────┐ ┌──────────────┐ ┌──────────────┐
│ Client Emails│ │ Discovery    │ │ Delivery     │
│ Inquiry reply│ │ Questionnaire│ │ Gallery ready│
│ "Hi …"       │ │ "Before we…" │ │ "Your images…"│
│ ★  [ Copy ]  │ │ ☆  [ Copy ]  │ │ ★  [ Copy ]  │
└──────────────┘ └──────────────┘ └──────────────┘
```
**Components.** Tabs, inline Search, Category chips (§4.9), Favorites toggle, Stage filter select, **Prompt cards** (§4.11) in responsive grid, Header primary "New Prompt".
**Buttons.** **New Prompt** (primary → Prompt Editor) · per card Copy / Favorite / overflow (Edit, Delete for user prompts; **Duplicate** for bundled).
**Inputs.** Search; category chips; stage filter; favorites toggle.
**Empty states.**
- *No prompts (all deleted):* hero — "Your prompt library is empty" + **New Prompt** + **Restore starter prompts** (re-seeds bundled set).
- *No results:* "No prompts match" + **Clear filters**.
- *Favorites empty:* "No favorites yet — star prompts you reuse."
**Error state.** Copy failure fallback (as §5.6). Save failure → toast.
**Success state.** Copy → success toast; create/edit/delete → toast; new prompt appears in grid.
**Shortcuts.** `/` search · `N` new prompt · `F` toggle favorites filter · `↑/↓/←/→` grid nav · `C` copy focused · `Enter` edit focused.
**Interactions.** Filters combine (search AND category AND stage AND favorites). Copy here does **not** substitute tokens (no project context) — tokens copy literally, with a subtle "contains {{tokens}}" hint.
**Responsive.** Grid `minmax(280px,1fr)` → 2 → 1 column; category chips scroll horizontally on phone.

---

### 5.10 Prompt Editor (modal)

**Purpose.** Create or edit a prompt template.
**User goal (ONE job).** Write/adjust one prompt.
**Entry.** New Prompt; Edit on a user prompt; Duplicate on a bundled prompt (creates an editable copy).
**Layout.** Modal.
```
┌── New prompt ───────────────────── ✕ ─┐
│ Title *      [__________________]      │
│ Category     [ Client Emails ▾ ]       │
│ Stage (opt)  [ Any ▾ ]                 │
│ Body *                                 │
│ [ multi-line textarea …                │
│   Use {{clientName}}, {{sessionDate}}, │
│   {{studioName}} for auto-fill ]       │
│                                        │
│           [ Cancel ]  [ Save ▸ ]       │
└────────────────────────────────────────┘
```
**Components.** Modal, Inputs (text, select, textarea), token hint, Primary/Secondary buttons.
**Buttons.** **Save** (primary; disabled until Title + Body) · **Cancel**.
**Inputs.** Title (req), Category (req, select), Stage relevance (optional select — powers contextual surfacing §5.6), Body (req, textarea; token hint shown).
**Empty state.** N/A.
**Error state.** Missing required → inline errors; Save disabled. Save failure → toast, modal stays.
**Success state.** Modal closes → prompt in grid → toast "Prompt saved".
**Shortcuts.** `Cmd/Ctrl-Enter` save · `Esc` cancel (confirm discard if dirty).
**Responsive.** Bottom sheet on phone; textarea grows.

---

### 5.11 Resources — List

**Purpose.** A reference hub: bundled guides/checklists + the user's own materials.
**User goal (ONE job).** Find or manage a reference item.
**Entry.** Sidebar Resources; `G R`.
**Layout.**
```
Resources                                              [ + New Resource ]
────────────────────────────────────────────────────────────────────
[ ⌕ Search resources ]   Category:(All)(Guides)(Checklists)(Contracts)(Pricing)(Personal)
┌──────────────┐ ┌──────────────┐ ┌──────────────┐
│ Guide · Bundled│ Checklist·My │ │ Pricing · My │
│ Wedding day   │ │ Shoot-day    │ │ 2026 rates   │
│ best practices│ │ gear check   │ │ [ Open ↗ ]   │
│ [ View note ] │ │ [ View note ]│ │              │
└──────────────┘ └──────────────┘ └──────────────┘
```
**Components.** Inline Search, Category chips, **Resource cards** (§4.12), Header primary.
**Buttons.** **New Resource** (primary → Resource Editor) · per card Open (link) / View note / overflow (Edit, Delete for user resources).
**Inputs.** Search; category chips.
**Empty states.** *No user resources (bundled remain):* normal grid. *All empty:* hero "No resources yet" + New Resource + **Restore bundled guides**. *No results:* "No resources match" + Clear filters.
**Error state.** Broken/opened link note: links open in new tab; no in-app validation. Save failure → toast.
**Success state.** Create/edit/delete → toast.
**Shortcuts.** `/` search · `N` new resource · grid nav + `Enter` edit.
**Responsive.** Grid wraps 3→2→1; chips scroll on phone.

---

### 5.12 Resource Editor (modal)

**Purpose.** Create/edit a reference entry.
**User goal (ONE job).** Capture one resource.
**Entry.** New Resource; Edit on user resource.
**Layout.** Modal.
```
┌── New resource ─────────────────── ✕ ─┐
│ Title *       [________________]       │
│ Category      [ Guides ▾ ]             │
│ Link (URL)    [ https://… ]  (optional)│
│ Note                                   │
│ [ textarea … (optional) ]              │
│           [ Cancel ]  [ Save ▸ ]       │
└────────────────────────────────────────┘
```
**Components.** Modal, Inputs, Primary/Secondary.
**Buttons.** **Save** (primary; requires Title + at least one of Link/Note) · **Cancel**.
**Inputs.** Title (req), Category (select), Link (optional URL), Note (optional textarea).
**Error/Success/Shortcuts/Responsive.** As Prompt Editor (§5.10).

---

### 5.13 Settings

**Purpose.** Personalize the app and manage data safely.
**User goal (ONE job per section).** Each section = one focused task; grouped on one scrollable screen with a sticky section rail.
**Entry.** Sidebar Settings; `G S`.
**Layout.**
```
Settings
──────────────────────────────────────────────────────
[ Studio profile ]     Studio name  [ … ]
[ Appearance     ]     Contact      [ email / phone ]
[ Data management]     Logo/Initials[ AB ]
[ About & license]     ────────────────────────────────
                       Appearance   ( System | Light | Dark )
                       ────────────────────────────────
                       Data management
                       [ ⬇ Export backup ]  [ ⬆ Import data ]
                       [ ↺ Reset app… ]  (danger)
                       Last export: never  ·  ~1.2 MB stored
                       ────────────────────────────────
                       About: StudioOS v1.0 · Personal license · 100% offline
```
**Components.** Section rail (anchors), Inputs (profile), Segmented control (theme), Data buttons, storage meter, About block.
**Buttons.** **Export backup** (secondary), **Import data** (secondary → Import flow §6.7), **Reset app** (danger → dialog). Theme segmented control.
**Inputs.** Studio name, contact email/phone, logo/initials, theme choice.
**Empty state.** N/A (always populated).
**Error state.** Import errors surface in the Import flow (§6.7). Storage near-full → inline warning in Data section (FR-46). Persistence unavailable → prominent banner with export guidance.
**Success state.** Profile edits autosave ("Saved"). Export → toast "Backup downloaded" + updates "Last export". Import → toast with counts. Reset → returns to seeded state + toast.
**Shortcuts.** `Cmd/Ctrl-S` save profile (also autosaves). Section rail links keyboard-navigable.
**Interactions.** Reset and Import (replace) always route through confirmation dialogs and *recommend exporting first* (P9).
**Responsive.** Section rail becomes a top segmented nav on tablet/phone; single column.

---

### 5.14 Command Palette / Global Search (overlay)

**Purpose.** Instant keyboard access to navigation, projects, and actions (Raycast feel).
**User goal (ONE job).** Get anywhere / do anything without the mouse.
**Entry.** `Cmd/Ctrl-K` from anywhere; header search click.
**Layout.**
```
┌───────────────────────────────────────────┐
│ ⌕ Type to search or run a command…         │
├───────────────────────────────────────────┤
│ PROJECTS                                   │
│  ● Ava & Liam Wedding        Planning      │
│  ● Miller Family             Delivery      │
│ NAVIGATE                                   │
│  → Dashboard   → Workflow   → Resources    │
│ ACTIONS                                    │
│  + New project   ⬇ Export backup   ☾ Theme │
└───────────────────────────────────────────┘
```
**Components.** Overlay (`shadow-3`), single search input, grouped results (Projects / Navigate / Actions), keyboard hint footer.
**Buttons.** None (list rows are the actions).
**Inputs.** One search field (fuzzy match across project titles, module names, action verbs).
**Empty state.** No query → recent projects + top actions. No matches → "No results — press Enter to create a project named '<query>'" (a helpful shortcut, still within scope).
**Error state.** N/A.
**Success state.** Selecting a result navigates/executes instantly; palette closes; relevant toast if an action ran.
**Shortcuts.** `Cmd/Ctrl-K` open/close · `↑/↓` move · `Enter` execute · `Esc` close · typing filters live.
**Responsive.** Full-width top overlay on phone.

---

## 6. Screen-by-Screen User Flows

Every click, for each required journey. `→` = navigation/result; **bold** = user action.

### 6.1 First launch
1. User **opens `index.html`** → Shell renders, no saved data detected → **seed content applied** (default stages+tasks, starter prompts, starter resources, one sample project).
2. **First-Run Onboarding** panel appears over a dimmed Dashboard.
3. User **types studio name** (optional) → **clicks "Start"** (or `Enter`).
4. → Panel closes; `settings.onboardingDismissed = true` persisted → **Dashboard** with the sample project + a "This is a sample" tip.
5. (If persistence unavailable → inline warning shown in step 2; user may still proceed with export-often guidance.)

### 6.2 Creating a project
1. From anywhere, user **clicks "+ New Project"** (or presses `N`, or palette → "New project").
2. → **New Project modal**; focus on Title.
3. User **types Title** (required) → optionally client/type/dates.
4. **Clicks "Create"** (or `Cmd/Ctrl-Enter`).
5. → Modal closes → **Project Detail · Overview** opens, project in **Inquiry** stage → toast "Project created".
6. User **adds remaining details** inline (email, location, amount, deliverables) → each **autosaves** ("Saved").

### 6.3 Moving through workflow stages
1. In Project Detail, user **clicks the "Workflow" tab** (or `2`).
2. → Stepper shows current stage (e.g., Inquiry); checklist + contextual prompts render.
3. User **checks tasks** (`Space`/click) → **progress bar animates** (autosaved).
4. Optionally **clicks "+ Add task"** → types a one-off task → it's marked `custom`.
5. When ready, user **clicks "Advance to <Next stage>"** (or `A`).
6. → Stepper animates forward; stage badge updates everywhere (Overview, Dashboard) → toast "Moved to <stage>".
7. Repeat through the 8 stages. **‹ Move back** available at any time.

### 6.4 Using prompts (contextual)
**In a project (contextual, with token fill):**
1. In Project → Workflow tab, the right rail shows **prompts tagged to the current stage**.
2. User **clicks "Copy"** on a prompt.
3. → Tokens (`{{clientName}}`, `{{sessionDate}}`, `{{studioName}}`) are **substituted from this project + studio profile** → text copied → button shows "Copied ✓" → success toast.
4. User **pastes** into their own email/tool (StudioOS never sends — NG7).

**Managing prompts (library):**
1. User **opens Workflow → Prompt Library** (or palette).
2. **Searches / filters** by category, stage, or favorites; **stars** frequently used prompts.
3. **Clicks "+ New Prompt"** → Prompt Editor → **writes Title/Category/Stage/Body** (may include tokens) → **Save** → appears in grid.
4. **Edit/Delete** via card overflow (bundled prompts offer **Duplicate** to create an editable copy).

### 6.5 Completing a project
1. User advances to **Follow-up** (final stage) and completes tasks (e.g., review request, referral, rebooking) — copying the relevant follow-up prompts.
2. The advance button now reads **"Mark project complete"**.
3. User **clicks "Mark project complete"** → status set to **Completed** → toast "Project completed 🎉".
4. → Project moves out of "Active" counts on the Dashboard; remains searchable (filter Status = Completed).
5. Optional: user **archives** via overflow to hide from default lists.

### 6.6 Exporting data (backup)
1. User **opens Settings → Data management** (or palette → "Export backup").
2. **Clicks "Export backup"**.
3. → App serializes the **App Data envelope** (with `version`, `exportedAt`) → **downloads `studioos-backup-YYYY-MM-DD.json`**.
4. → "Last export" timestamp updates → toast "Backup downloaded".
5. (Recommended-backup nudge may appear on the Dashboard if no export in a long time — non-intrusive.)

### 6.7 Importing data (restore/migrate)
1. User **opens Settings → Data management** → **clicks "Import data"**.
2. → System **file picker** (File API) → user **selects a `.json` backup**.
3. App **validates** structure + `version`:
   - *Invalid/unsupported* → **error dialog/toast** "This file isn't a valid StudioOS backup" → **no changes made** (AC-16).
   - *Older supported version* → **migrate** in-memory.
4. → **Import options dialog**: **Merge** (add/update) or **Replace** (overwrite everything).
5. If **Replace** → **confirmation dialog**: "Replace all current data? This can't be undone. Export first?" with **Export first** / **Cancel** / **Replace my data** (danger).
6. User **confirms** → data applied → app reloads state → **Dashboard** → toast "Import complete — N projects, M prompts restored".

---

## 7. Local Storage Architecture

> Aligns with PRD §13.2 and Appendix A. No backend; the browser **is** the database. Export/import is the portability contract.

### 7.1 What is stored
A single **App Data envelope** persisted under a versioned key (e.g., `studioos:v1`):

| Slice | Contents |
|-------|----------|
| `version`, `exportedAt` | Schema version + last-write metadata |
| `studioProfile` | Studio name, contact, logo/initials |
| `settings` | `theme` (system/light/dark), `onboardingDismissed`, preferences |
| `stages` | 8 stage definitions + **default task templates** |
| `projects[]` | All projects, each with fields, `currentStage`, `status`, **its own task instances**, notes, timestamps |
| `prompts[]` | Bundled + user prompts (title, category, body, stageKey, favorite, source) |
| `resources[]` | Bundled + user resources |

Theme may also be mirrored to a tiny separate key so it applies before the main store hydrates (no flash of wrong theme).

### 7.2 Storage engine
- **v1.0:** `localStorage` (simple, synchronous, ~5MB) behind a thin **storage abstraction** so it can be swapped for **IndexedDB** if scale demands (PRD OQ-1 / NFR-5). Engineers must not read/write storage directly outside this layer.
- **Seed content** ships **embedded in JS** (not fetched) to work under `file://` (PRD §13.2 / Risk R1). Seeds are applied **only when no store exists**.

### 7.3 Data lifecycle
```
Open app
  └─ Storage layer reads key
       ├─ none  → apply SEED → write store → (first run → onboarding)
       └─ found → validate/migrate by version → hydrate in-memory state
Use app
  └─ Every mutation → update in-memory state → write-through (debounced ~300ms)
       └─ optimistic UI; on write failure → danger toast + inline "Not saved", value retained
Close/reload
  └─ Store already persisted; re-hydrate next open
```
- **Autosave** everywhere (P9); no manual "save" required (though `Cmd/Ctrl-S` forces a flush).
- **Migrations** are version-guarded and non-destructive; unknown-newer versions refuse gracefully.
- **Corruption** (unparseable store) → do **not** wipe; show recovery banner offering Restore-from-backup or Reset (NFR-14 / AC-18).

### 7.4 Backup strategy
- **Manual export** to a timestamped JSON file is the sanctioned backup (FR-35). It is the **only** reliable portability mechanism because browser storage is **path/origin-scoped** — moving the folder can hide data (Risk R2). This is stated to users in Settings and onboarding.
- **Backup nudges:** gentle Dashboard reminder if no export in a long interval; "Export first" offered before any destructive action.
- **Import** restores/merges from a backup (FR-36) and drives cross-version migration (NFR-7).

### 7.5 Reset behavior
- **Reset app** (Settings → Data) → **confirmation dialog** ("Reset all data? This can't be undone. Export first?").
- On confirm: **clear the store → re-apply SEED → re-show onboarding**. Returns the app to a clean, sample-populated state.
- Reset never runs without explicit confirmation (FR-41) and always offers **Export first**.

---

## 8. Visual Consistency Rules

Binding rules so every screen reads as one product:

1. **One accent.** `accent` is the only brand color for interactive emphasis. Stage/semantic colors are for meaning only.
2. **One primary action per screen** (P7). All other actions are secondary/ghost/overflow.
3. **One page-header pattern:** breadcrumb/title left, search center-right, single primary action right. Never reinvented per screen.
4. **One card style** (§4.3) for all card types; prompt/resource/project/stat cards are variants, not new designs.
5. **8px spacing rhythm** everywhere; only tokens from §3.3. No arbitrary spacing.
6. **Consistent empty/error/success language:** icon + `h2` line + one action (empty); banner + restore/reset (error); toast + subtle inline "Saved" (success). Same everywhere.
7. **Consistent iconography:** one line-icon set, `currentColor`, sizes 16/20/24 only.
8. **Consistent radii & elevation:** inputs/chips `radius-sm`, buttons/cards `radius-md`, modals/popovers `radius-lg`; elevation only via the four shadow tokens.
9. **Consistent motion:** the three motion tokens only; fades + small translations; reduced-motion respected.
10. **Consistent copy tone:** plain, warm, concise. Verbs on buttons ("Create", "Advance to Session", "Replace my data"). No jargon, no exclamation overload.
11. **Text carries meaning, not color alone** (accessibility + calm): badges/statuses always include a label.
12. **Autosave is universal;** the word "Save" appears only in modals/editors and Settings profile — never as a per-field burden.

---

## 9. Keyboard Shortcut Reference

Consistent, Linear/Raycast-style. Discoverable via `?` (cheat-sheet overlay) and in the palette footer.

| Scope | Shortcut | Action |
|-------|----------|--------|
| Global | `Cmd/Ctrl-K` | Open command palette / global search |
| Global | `G` then `D/P/W/R/S` | Go to Dashboard/Projects/Workflow/Resources/Settings |
| Global | `N` | New (context: project on most screens; prompt/resource in their modules) |
| Global | `/` | Focus inline search on the current list |
| Global | `?` | Open keyboard shortcut cheat-sheet |
| Global | `Esc` | Close overlay / cancel / clear search focus |
| Lists | `↑ / ↓` | Move selection · `Enter` open · `E` archive (projects) |
| Grids | `↑↓←→` | Move focus · `Enter` edit · `C` copy (prompts) |
| Project Detail | `1/2/3` or `←/→` | Switch Overview/Workflow/Notes tabs |
| Workflow tab | `Space/Enter` | Toggle focused task · `A` advance · `[` `]` back/forward stage · `C` copy focused prompt |
| Modals/Editors | `Cmd/Ctrl-Enter` submit · `Esc` cancel | Save/close |
| Anywhere | `Cmd/Ctrl-S` | Force-flush save (autosave already active) |

Shortcuts never conflict with typing in inputs (single-key shortcuts suppressed while a field is focused, except `Esc`/`Cmd-Enter`).

---

## 10. Accessibility Baseline

Targets **WCAG 2.1 AA basics** (PRD NFR-11). Non-negotiable:

- **Keyboard:** every action operable without a mouse; visible `:focus-visible` ring (§3.10); logical focus order; focus trap + return in modals/palette/dialogs.
- **Semantics/landmarks:** `banner` (header), `nav` (sidebar), `main` (content); tabs/tablist/tabpanel; dialog/alertdialog; progressbar; combobox for search.
- **Names & labels:** every input has a real label; every icon-only button has an accessible name; cards expose one clear accessible name; links that open new tabs are announced.
- **Live regions:** toasts announced (`status` polite / `alert` assertive); "Copied", "Saved", import counts announced; errors never color-only and also announced.
- **Contrast:** text meets AA (≥4.5:1 body, ≥3:1 large/UI). Accent-on-white and accent-text pairs verified in both themes; stage-dot colors always paired with a text label.
- **Motion:** honor `prefers-reduced-motion` (opacity-only, no transforms).
- **Targets:** interactive hit areas ≥ 32×32 (prefer 36+).
- **Themes:** both light and dark meet contrast; system theme respected.

---

## 11. Responsive Strategy

Per NFR-10: desktop + tablet are targets, phone is best-effort.

| Region | Desktop ≥1024 | Tablet 768–1023 | Phone <768 (best-effort) |
|--------|---------------|-----------------|--------------------------|
| Sidebar | Full 248px | Icon-rail 64px (tooltips) | Hidden → hamburger drawer + scrim |
| Header search | Inline field | Icon → palette | Icon → palette |
| Dashboard | 2-col (attention/pipeline) + card row | Stacked columns, 2-up tiles | Single column, 1-up |
| Projects | List or cards + inline filters | Cards + condensed filters | Cards + filter sheet |
| Project Detail Workflow | Checklist + right prompt rail | Checklist; prompts accordion | Single column; prompts accordion |
| Prompt/Resource grids | 3+ columns | 2 columns | 1 column; chips scroll |
| Modals | Centered 480–560px | Centered | Bottom sheet, full-width |
| Settings | Section rail + content | Top section nav | Top section nav, single column |

Global: content max 1200px; reading columns ≤760px; card grids reflow via `minmax(280px,1fr)`; no horizontal page scroll — wide content (rare) scrolls within its own container.

---

## 12. Handoff Checklist

Design considers a screen "ready to build" when:

- [ ] It maps to a PRD requirement (no net-new scope).
- [ ] It has exactly **one** primary job and **one** primary action (P1/P7).
- [ ] Empty, error, and success states are specified.
- [ ] It composes only §4 components and §3 tokens (no one-offs).
- [ ] Keyboard path + focus order defined; shortcuts from §9 wired.
- [ ] Light + dark both specified; contrast verified.
- [ ] Responsive behavior across all three breakpoints defined.
- [ ] All writes autosave through the storage layer (§7); destructive actions confirm.
- [ ] No network request introduced (FR-45) — icons/fonts/seed all local.

---

*End of document — StudioOS UX & Implementation Specification v1.0. Built strictly within the frozen PRD scope; the only structural change is the PRD-sanctioned merge of the Prompt Library into Workflow for contextual prompting.*
