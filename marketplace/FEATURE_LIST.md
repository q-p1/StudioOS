# StudioOS — Feature List

Every item below is present in v1.0.0 and was exercised during release testing.

## Workflow

- Eight-stage pipeline: Inquiry, Discovery, Booking, Planning, Session, Editing, Delivery, Follow-up
- Per-project stage track showing current position and overall progress
- Per-stage task checklists, with tasks inherited from editable stage templates
- Per-stage notes, saved as you type
- One explicit next action shown at all times
- Confirmation prompt when advancing a stage with open tasks — warns, never blocks
- Per-task due dates with overdue, due-today and due-soon states
- Ad-hoc tasks addable to any project without changing the templates
- Editable stage templates that apply to new projects only, never retroactively

## Projects

- Project list with search across title, client and notes
- Filters for scope (active, upcoming, completed, archived, all), stage and type
- Sorting by last updated, name, shoot date or date created
- Grid and list layouts
- Create, edit, duplicate and archive
- Soft delete with undo — nothing is destroyed immediately
- Per-project workspace with five tabs: Overview, Workflow, Templates, Resources, Notes
- Overview with progress statistics and a timeline built from existing timestamps
- Free-form project notes

## Dashboard

- Active, due-this-week, overdue and completed counts
- "Needs attention" list of overdue and upcoming items
- Pipeline distribution across all eight stages
- Recent projects
- Sample data clearly labelled and separated from your own work
- Empty state that guides a first-time user into creating a project

## Prompts and resources

- Prompt library of reusable client messages
- Placeholder substitution for client name, project title, session date and location
- Category and stage filters, plus favourites
- Search across prompt titles and bodies
- One-click copy to clipboard
- Create, edit, duplicate and delete prompts
- Prompts surfaced in context on each project's Templates tab
- Shared resource library with categories and search
- Resources linkable to individual projects; unlinking never deletes the resource

## Data and backup

- All data stored locally in your browser — no account, no server
- One-click JSON export of the entire workspace
- Import with validation: a malformed file is refused whole, never applied in part
- Replace or merge import modes
- Recovery from corrupt stored data, with a visible notice rather than a silent failure
- Conflict detection when the same workspace is open in two tabs
- Failed writes (full storage, private browsing) surfaced as a visible warning
- Autosave throughout, with pending edits committed on blur and on navigation
- Save-state indicator: unsaved, saving, saved, not saved
- Versioned data schema with a migration path for future releases
- Sample data removable via the same reversible soft delete as any project
- Full workspace reset

## Interface

- Light, dark and follow-system themes, applied before the first paint
- Command palette on `Cmd`/`Ctrl`+`K`
- Full keyboard shortcut map behind `?`
- `G` then `D`/`P`/`W`/`R`/`S` to jump between modules; `N` to create; `/` to search; `1`–`5` for project tabs; `Esc` to close or go back
- Shortcuts suppressed while typing in a text field
- Hash-based routing with deep links to any project and tab
- Working browser Back and Forward, and refresh-safe routes
- Unrecognised routes fall back to the Dashboard rather than a blank screen
- Responsive from 390 px to 1440 px and beyond
- First-run onboarding explaining the pipeline and where data is stored
- Studio profile, appearance and preference settings

## Accessibility

- WCAG 2.1 AA contrast (4.5:1) in both themes
- Full keyboard operation with a visible focus ring
- Correct heading structure — one `h1` per screen, no skipped levels
- Accessible names on every control and field
- Focus trapped in dialogs and returned to the control that opened them
- 44 × 44 minimum touch targets under a coarse pointer
- `prefers-reduced-motion` respected
- `<noscript>` message when JavaScript is unavailable

## Technical

- Runs from `file://` — no server, no build step, no installer
- Zero network requests at runtime, verified by measurement in three engines
- No dependencies, no package manager, no bundler
- Self-contained folder: 46 scripts (45 application + 1 seed-data), 8 stylesheets, 1 HTML file, 1 icon
- Validated on Chromium 141, Firefox 142 and WebKit 26
- 113 automated release-critical assertions, plus 41 cross-browser assertions per engine
- Sub-second startup with 200 projects loaded
