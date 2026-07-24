# `js/modules/` — Feature Modules

This directory holds one **feature module per top-level route**. It is empty in
Phase 1 by design (architecture only); modules are added from Phase 5 onward.

## Planned modules

| File | Route (`StudioOS.constants.ROUTES`) | Responsibility | Phase |
|------|-------------------------------------|----------------|-------|
| `dashboard.js` | `DASHBOARD` | Overview: active projects, attention, pipeline summary | 7 |
| `projects.js` | `PROJECTS` | Project list, detail (Overview/Workflow/Notes), create | 5 |
| `workflow.js` | `WORKFLOW` | Pipeline (stage task templates) + Prompt Library | 6 |
| `resources.js` | `RESOURCES` | Reference hub (bundled + user resources) | 8 |
| `settings.js` | `SETTINGS` | Studio profile, appearance, data export/import/reset | 9 |

> Scope note: the Prompt Library lives **inside** `workflow.js` (merged per the
> UX spec) so prompts are contextual to the current stage. There is no separate
> prompts module.

## Module contract

Every module follows the same namespaced pattern as the rest of the app (classic
script, IIFE, registered on `window.StudioOS` — see the project README's
_Architecture_ section for why ES modules are not used). Each module should:

1. Register itself under `StudioOS.modules.<name>`.
2. Expose an `init()` that calls `StudioOS.router.register(ROUTES.<X>, render)`.
3. Keep a `render({ params })` function that returns/mounts its screen into the
   main content region provided by the UI layer.
4. Read and write application data **only** through `StudioOS.storage`.
5. Contain no design tokens or raw style values — styling lives in
   `css/components.css` using the CSS variables.

New module `<script>` tags are added to `index.html` (after `ui.js`, before
`app.js`) and the module is initialized during the boot sequence in `app.js`.

_This file also keeps the otherwise-empty directory under version control._
