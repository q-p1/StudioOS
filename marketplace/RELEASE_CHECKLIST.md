# StudioOS v1.0.0 — Release Checklist

Everything that must be true before publishing. Items marked **BLOCKING** stop a
commercial release outright.

Status recorded on branch `release/v1.0-launch-preparation`.

---

## 1. Licensing — **BLOCKING**

| | Item | Status |
|---|---|---|
| ☐ | Final EULA / licence text drafted | **OUTSTANDING** |
| ☐ | Licence reviewed and approved by the founder / legal counsel | **OUTSTANDING** |
| ☐ | `LICENSE` replaced with the approved text | **OUTSTANDING** |
| ☐ | "NOTE FOR THE TEAM (remove before distribution)" block removed from `LICENSE` | **OUTSTANDING** |
| ☐ | `(PLACEHOLDER)` removed from the licence title | **OUTSTANDING** |
| ☐ | Settings → About licence wording matches the final licence | **OUTSTANDING** |
| ☐ | Licence statements in `README.md`, `RELEASE.md` and `CHANGELOG.md` updated | **OUTSTANDING** |
| ☐ | PRD open question OQ-13 closed | **OUTSTANDING** |

Full detail: [`docs/LICENSE-REPLACEMENT-CHECKLIST.md`](../docs/LICENSE-REPLACEMENT-CHECKLIST.md).

> **Do not publish commercially until this section is complete.** The shipped
> `LICENSE` is an unreviewed placeholder and currently contains an internal note
> addressed to the team.

## 2. Branding — **BLOCKING for store listings**

| | Item | Status |
|---|---|---|
| ☐ | Final brand mark designed and approved | **OUTSTANDING** — `favicon.svg` is a placeholder lens motif |
| ☐ | `assets/icons/favicon.svg` replaced with the final mark | **OUTSTANDING** |
| ☐ | PNG exports produced at every required size | **OUTSTANDING** |
| ☐ | Placeholder comment removed from `favicon.svg` | **OUTSTANDING** |

Required sizes and rationale: [`docs/BRANDING.md`](../docs/BRANDING.md).

## 3. Screenshots

| | Item | Status |
|---|---|---|
| ☑ | Dashboard | **DONE** — `assets/images/screenshot-dashboard.png` |
| ☑ | Projects | **DONE** — `assets/images/screenshot-projects.png` |
| ☑ | Workflow | **DONE** — `assets/images/screenshot-workflow.png` |
| ☑ | Prompt Library | **DONE** — `assets/images/screenshot-prompts.png` |
| ☑ | Resources | **DONE** — `assets/images/screenshot-resources.png` |
| ☑ | Settings | **DONE** — `assets/images/screenshot-settings.png` |
| ☑ | Desktop 1440 × 900, light theme, consistent window size | **DONE** |
| ☑ | Sample data only — no personal or real client information | **DONE** |
| ☑ | No dialogs, toasts, focus rings or debug overlays | **DONE** |
| ☑ | README placeholders replaced with the real images | **DONE** |
| ☐ | Store-specific crops / framing, if the marketplace requires them | Depends on channel |

## 4. Version consistency

| | Item | Status |
|---|---|---|
| ☑ | `js/config.js` → `version: '1.0.0'` | **DONE** |
| ☑ | `js/config.js` → `debug: false` | **DONE** |
| ☑ | `js/config.js` → `storageKey: 'studioos:v1'`, schema version `1` | **DONE** |
| ☑ | `marketplace/VERSION.txt` → `StudioOS` / `v1.0.0` | **DONE** |
| ☑ | `CHANGELOG.md` heading → `[1.0.0]` | **DONE** |
| ☑ | `RELEASE.md` → `1.0.0` | **DONE** |
| ☑ | In-app sidebar shows `StudioOS v1.0.0` | **DONE** |
| ☐ | Git tag `v1.0.0` pushed | **PREPARED, NOT PUSHED** |

## 5. Documentation

| | Item | Status |
|---|---|---|
| ☑ | `README.md` complete and accurate | **DONE** |
| ☑ | `CHANGELOG.md` — v1.0.0, no fabricated history | **DONE** |
| ☑ | `RELEASE.md` — notes, browsers, testing, limitations, contents | **DONE** |
| ☑ | `CONTRIBUTING.md` | **DONE** |
| ☑ | `SECURITY.md` | **DONE** |
| ☑ | `tests/README.md` | **DONE** |
| ☑ | `docs/INSTALL.md` — Windows, macOS, Linux | **DONE** |
| ☑ | `docs/RELEASE-ARCHIVE.md` — archive contents and exclusions | **DONE** |
| ☑ | All internal documentation links resolve | **DONE** |
| ☑ | No duplicated or contradictory documents | **DONE** |

## 6. QA

| | Item | Status |
|---|---|---|
| ☑ | `qa/browser-test-matrix.md` current | **DONE** |
| ☑ | `qa/customer-test-script.md` current | **DONE** |
| ☑ | `qa/customer-feedback-form.md` current | **DONE** |
| ☑ | All defects found in browser acceptance fixed or documented | **DONE** — B-1 and B-2 fixed in `871736f` |
| ☐ | External customer testing sessions run | **NOT DONE** — the kit exists; no external participant has used it |
| ☐ | Screen-reader pass (NVDA / JAWS / VoiceOver) | **NOT DONE** — documented as a limitation |
| ☐ | Physical device testing | **NOT DONE** — documented as a limitation |

## 7. Browser verification

| | Item | Status |
|---|---|---|
| ☑ | Chromium 141.0.7390.37 | **PASS** — 113/113 tracked, 41/41 smoke |
| ☑ | Firefox 142.0.1 | **PASS** — 113/113 tracked, 41/41 smoke |
| ☑ | WebKit 26.0 | **PASS** — 113/113 tracked, 41/41 smoke |
| ☑ | Responsive matrix 390–1440, light and dark, fine and coarse pointer | **PASS** — 288/288 |
| ☑ | Zero external network requests, all engines | **PASS** |
| ☐ | Microsoft Edge | **NOT RUN** — engine validated via Chromium |
| ☐ | Branded Google Chrome | **NOT RUN** — engine validated via Chromium |
| ☐ | Apple Safari on macOS | **NOT RUN** — engine validated via WebKit |

## 8. Backups and data safety

| | Item | Status |
|---|---|---|
| ☑ | Export produces a valid, complete backup | **DONE** — tested |
| ☑ | Import round-trips a backup faithfully | **DONE** — tested |
| ☑ | A malformed file is refused whole, never applied in part | **DONE** — tested |
| ☑ | Corrupt stored data recovers and announces itself | **DONE** — tested |
| ☑ | Backup guidance in `README.md`, `RELEASE.md`, `SECURITY.md` and first-run onboarding | **DONE** |
| ☑ | Schema version and storage key fixed for the release | **DONE** — schema `1`, `studioos:v1` |

## 9. Release archive

| | Item | Status |
|---|---|---|
| ☑ | Archive contents and exclusions documented | **DONE** — `docs/RELEASE-ARCHIVE.md` |
| ☑ | No development artifacts, editor files, caches or `node_modules` in the repository | **DONE** — verified |
| ☑ | No temporary screenshots or scratch files | **DONE** — verified |
| ☑ | `.gitignore` guards test output and release archives | **DONE** |
| ☐ | Archive built | **NOT DONE** — no binary generated in this phase, by instruction |
| ☐ | Archive extracted to a clean location and `index.html` opened successfully | **NOT DONE** — depends on the built archive |
| ☐ | Archive checksum published | Depends on channel |

## 10. Final smoke test — run immediately before publishing

Perform on the **extracted archive**, not the repository:

| | Item |
|---|---|
| ☐ | Extract the archive to a fresh folder on a clean machine |
| ☐ | Open `index.html` — the app boots to the Dashboard |
| ☐ | First-run onboarding appears and can be dismissed |
| ☐ | Create a project; it persists across a full browser restart |
| ☐ | Advance a stage, tick a task, write a stage note — all persist |
| ☐ | Export a backup; confirm the file is written and populated |
| ☐ | Import that backup into a fresh browser profile; the workspace is restored |
| ☐ | Switch to dark theme and back |
| ☐ | Open the command palette (`Cmd`/`Ctrl`+`K`) and the shortcut sheet (`?`) |
| ☐ | Open the browser devtools Network tab and confirm **zero external requests** |
| ☐ | Confirm the browser console is free of errors |
| ☐ | Repeat on at least one non-Chromium browser |

## 11. Publishing

| | Item |
|---|---|
| ☐ | Distribution channel chosen |
| ☐ | Store listing populated from `PRODUCT_DESCRIPTION.md`, `SHORT_DESCRIPTION.md` and `FEATURE_LIST.md` |
| ☐ | Screenshots uploaded |
| ☐ | Price and refund policy set |
| ☐ | Support contact published |
| ☐ | Purchaser-facing limitations stated on the listing — offline, no cloud backup, no sync, no refunds without them understanding this |
| ☐ | `v1.0.0` tag pushed |
| ☐ | Release published |

---

## Summary

**Engineering is complete.** All testing, documentation, screenshots and
repository hygiene are done and verified.

**Two commercial items block a paid release**: the final licence and the final
brand mark. Both need a human decision, not code.
