# `js/components/` — Reusable UI Component Library

StudioOS's own small UI framework. Every component here is **reusable,
accessible, token-driven, and offline-compatible**, and contains **no business
logic** — nothing knows about photographers, projects, or workflow. Feature
phases build screens by composing these.

## Files

| File | Namespace | Notes |
|------|-----------|-------|
| `dom.js` | `StudioOS.dom` | Tiny element builder (`el`, `clear`, `focusables`). Creates `StudioOS.components`. Load first. |
| `button.js` | `StudioOS.components.Button` | primary / secondary / ghost / destructive · sm / md / lg · loading |
| `iconButton.js` | `StudioOS.components.IconButton` | default / ghost / circular · requires `ariaLabel` |
| `input.js` | `StudioOS.components.Input` | label, helper, error, disabled, required |
| `searchInput.js` | `StudioOS.components.SearchInput` | visual only (no search behavior) |
| `card.js` | `StudioOS.components.Card` | default / elevated / interactive |
| `badge.js` | `StudioOS.components.Badge` | neutral / success / warning / error / info |
| `checkbox.js` | `StudioOS.components.Checkbox` | native input + custom box |
| `progressBar.js` | `StudioOS.components.ProgressBar` | 0–100%, animated, `setValue()` |
| `emptyState.js` | `StudioOS.components.EmptyState` | icon / title / description / action slot |
| `divider.js` | `StudioOS.components.Divider` | horizontal / vertical / labelled |
| `tooltip.js` | `StudioOS.components.Tooltip` | `attach(target, opts)` — hover + focus |
| `toast.js` | `StudioOS.components.Toast` | `show(opts)` — bottom-right, auto-dismiss |
| `modal.js` | `StudioOS.components.Modal` | `create(opts)` — focus trap, Esc, overlay |
| `showcase.js` | `StudioOS.showcase` | **dev-only** gallery (see below) |

## Conventions

- **Factory pattern.** Most components expose `create(options)` and return an
  `HTMLElement`. Interactive components attach a small control API directly to
  the returned element (e.g. `button.setLoading(true)`, `progress.setValue(60)`,
  `checkbox.setChecked(true)`). `Toast` and `Modal` are managers
  (`Toast.show(...)`, `Modal.create(...).open()`); `Tooltip.attach(target, ...)`
  decorates an existing element.
- **Namespaced modules.** Classic scripts, IIFE, registered on `StudioOS`
  (no ES modules — see the project README for the `file://` rationale). Load
  order: `dom.js` → components → `showcase.js`.
- **Tokens only.** No hard-coded colors, spacing, or type — everything reads
  from `css/variables.css`. Styles live in `css/components.css`.
- **XSS-safe.** User strings are set via `text`/`textContent`; only trusted icon
  SVG (from `StudioOS.icons`) is set via `html`.
- **Accessible by default.** Semantic elements, keyboard operability, visible
  focus, ARIA wiring, and reduced-motion (honored globally in `reset.css`).

## Component showcase (development only)

Open the app with `?components` (e.g. `index.html?components`) to replace the
shell with a gallery of every component and state. It is inert in normal use and
lazy-loads `css/showcase.css`. It is a dev tool, **not** a product page.
