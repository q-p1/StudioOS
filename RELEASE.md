# StudioOS v1.0.0 — Release Notes

**Status:** release candidate
**Application version:** `1.0.0` (`js/config.js`)
**Data schema version:** `1`
**Storage key:** `studioos:v1`

---

## Summary

StudioOS v1.0.0 is the first release: an offline workflow manager for
professional photographers, delivered as a self-contained folder. You run it by
opening `index.html`. There is no installer, no build step, no account, no
server, and no network access of any kind at runtime.

Everything a photographer needs to take a booking from first enquiry to final
delivery lives in one guided eight-stage pipeline, with the projects, prompts and
resources around it.

---

## Highlights

- **One guided workflow.** Inquiry → Discovery → Booking → Planning → Session →
  Editing → Delivery → Follow-up, with per-stage checklists and notes, and one
  explicit next action on screen at all times.
- **Truly offline.** Zero network requests, verified by measurement in three
  browser engines. No CDN, no fonts, no analytics, no telemetry, no API.
- **Your data stays yours.** Everything is held in your own browser's storage on
  your own machine. Export produces an ordinary JSON file that StudioOS never
  uploads anywhere.
- **Hard to lose work.** Autosave everywhere, pending edits flushed on blur and
  on navigation, failed writes surfaced rather than swallowed, corrupt data
  recovered and announced, and a second tab's newer data never silently
  overwritten.
- **Keyboard-first.** A command palette on `Cmd`/`Ctrl`+`K`, a full shortcut map
  behind `?`, and a visible focus ring everywhere.
- **Accessible.** WCAG 2.1 AA contrast in both themes, one `h1` per screen with
  no skipped levels, named controls, trapped and restored focus in overlays, and
  44 × 44 targets on touch.
- **Light, dark and follow-system themes**, applied before the first paint.

---

## Supported browsers

Validated by actually launching each engine and running the app from `file://`.

| Browser | Engine | Version validated | Status |
|---|---|---|---|
| Chromium | Blink | 141.0.7390.37 | **Validated** |
| Firefox | Gecko | 142.0.1 | **Validated** |
| WebKit | WebKit | 26.0 | **Validated** |
| Microsoft Edge | Blink | — | Expected to work; **not run directly** |
| Google Chrome (branded) | Blink | — | Expected to work; **not run directly** |
| Apple Safari | WebKit | — | Expected to work; **not run directly** |

Edge and branded Chrome share the Blink engine with the validated Chromium
build, and Safari is built on WebKit — but sharing an engine is evidence, not
a test result, and no coverage is claimed for browsers that were not run.

JavaScript is required. A `<noscript>` message is shown when it is disabled.

**Operating systems.** StudioOS is a folder of static files with no
platform-specific code, so it runs anywhere those browsers do — Windows, macOS
and Linux. Validation ran on Linux.

**Screen sizes.** Validated at 1440, 1024, 768 and 390 px wide, in light and
dark, with both fine and coarse pointers: 288 of 288 route-checks pass.

---

## Testing summary

| Suite | Assertions | Chromium | Firefox | WebKit |
|---|---|---|---|---|
| Boot and routing | 25 | PASS | PASS | PASS |
| Persistence and editor flush | 13 | PASS | PASS | PASS |
| Backup, recovery, multi-tab | 12 | PASS | PASS | PASS |
| Accessibility | 49 | PASS | PASS | PASS |
| Responsive at 390 px | 14 | PASS | PASS | PASS |
| **Tracked total** | **113** | **113/113** | **113/113** | **113/113** |

Every suite is engine-selectable, so each column is a full run of all 113
assertions on that engine — not a Chromium run with the engine name attached.
| Cross-browser smoke | 41 | 41/41 | 41/41 | 41/41 |

Also measured: 288/288 responsive route-checks across viewport × theme × pointer
× engine; five internal customer-scenario walkthroughs clean on all three
engines; zero external network requests and zero console or page errors
throughout.

**Performance** with 200 richly-populated projects (Unicode, emoji, long notes,
duplicates, archived and overdue work):

| | Chromium | Firefox | WebKit |
|---|---|---|---|
| Boot | 263 ms | 269 ms | 320 ms |
| Projects list render | 215 ms | 254 ms | 404 ms |
| Filtering | 11 ms | 21 ms | 34 ms |
| Export / import | 37 / 26 ms | 27 / 27 ms | 19 / 16 ms |
| Stored size | 1.19 MB | 1.19 MB | 1.19 MB |

Scaling is linear, with zero errors at every size tested (0, 1, 10, 50, 200).

See `tests/README.md` to run any of this yourself, and
`qa/browser-test-matrix.md` for the full matrix.

---

## Backup recommendations

**Read this part.** StudioOS keeps your workspace in your browser's storage for
the path you opened the app from. That is the only live copy.

It does **not** survive:

- clearing site data or browsing history,
- opening the app from a different folder or drive letter,
- a different browser on the same machine,
- a different machine,
- some private/incognito modes.

It also does **not** travel with the folder — copying the folder copies the app,
not your projects.

So:

1. **Export a backup regularly.** Settings → Data management → Export. You get a
   dated JSON file.
2. **Keep backups somewhere that is itself backed up** — not only in Downloads.
3. **Export before** clearing browser data, changing browsers, moving machines,
   or importing someone else's backup.
4. **Moving to a new machine** is export on the old one, import on the new one.
5. **Test a restore once**, early, so you know the file is good and the flow is
   familiar before you need it.

Imports are validated before anything is written, and a bad file is refused
whole — it can never partially overwrite a good workspace.

---

## Upgrade notes

None. v1.0.0 is the first release; there is nothing to upgrade from.

For the future: the stored envelope carries a schema `version`, and older data is
migrated forward through a versioned chain before use. Exported backups record
their schema version too, so a backup taken today remains importable by later
releases. The storage key `studioos:v1` and schema version `1` are fixed for this
release.

---

## Licensing

StudioOS is proprietary commercial software, sold as a one-time purchase.
Licensed per individual user, installable on up to three of your own devices,
commercial use permitted, redistribution and resale prohibited. Updates within
the 1.x series are included; major versions may require a new purchase.

| Document | |
|---|---|
| [`LICENSE`](LICENSE) | End User License Agreement |
| [`docs/TERMS-OF-SALE.md`](docs/TERMS-OF-SALE.md) | Purchase, delivery, pricing, taxes, refunds |
| [`docs/PRIVACY.md`](docs/PRIVACY.md) | Privacy policy — the application collects nothing |
| [`docs/SUPPORT.md`](docs/SUPPORT.md) | Support scope, update policy, supported versions |
| [`docs/THIRD-PARTY-NOTICES.md`](docs/THIRD-PARTY-NOTICES.md) | No third-party code is included |

Several fields in these documents are marked for completion by the licensor
before sale — governing law, contact details, pricing, tax treatment and the
refund policy. See `marketplace/RELEASE_CHECKLIST.md`.

---

## Known limitations

- **Browser storage is the only live copy.** Exports are the backup and migration
  mechanism. See above — this is the single most important thing for a user to
  understand.
- **Edge, branded Chrome and Apple Safari were not run directly.** Their engines
  were validated; the branded browsers themselves were not.
- **No physical device testing.** Touch behaviour was validated by emulating the
  `pointer: coarse` media feature — which is what the product keys its 44 px
  floors on — not on a real phone or tablet.
- **No screen-reader pass.** Accessibility validation is structural and
  keyboard-based. It has not been driven with NVDA, JAWS or VoiceOver.
- **No multi-user, sync or sharing.** By design: one person, one browser, one
  machine.
- **Minimum browser versions are not pinned.** An open item (PRD OQ-7).
  Validation covers current versions of each engine.

---

## Package contents

The shipped artifact is this folder. What is in it:

**Production — required at runtime**

| Path | |
|---|---|
| `index.html` | The application: root container plus ordered script and style tags. |
| `css/` | Eight stylesheets, linked in cascade order. |
| `js/` | 45 scripts: core layers, component library and one module per screen. |
| `data/seed-data.js` | The first-run demo workspace, embedded as JavaScript. |
| `assets/` | `favicon.svg` (**placeholder mark** — see `docs/BRANDING.md`); the font folder is a placeholder. |
| `assets/images/` | Six product screenshots referenced by the README. Not loaded by the app. |

**Documentation**

| Path | |
|---|---|
| `README.md` | Overview, architecture, running, testing, troubleshooting. |
| `CHANGELOG.md` | What is in this release. |
| `RELEASE.md` | This file. |
| `CONTRIBUTING.md` | Conventions, branching, commits, review, release process. |
| `SECURITY.md` | Local-only architecture, reporting, storage considerations. |
| `LICENSE` | End User License Agreement — proprietary commercial terms. |
| `docs/PRIVACY.md` | Privacy policy. |
| `docs/TERMS-OF-SALE.md` | Purchase terms, delivery, pricing, taxes, refunds. |
| `docs/SUPPORT.md` | Support scope, bug reports, update and version policy. |
| `docs/THIRD-PARTY-NOTICES.md` | Third-party notices — none required. |
| `docs/INSTALL.md` | Per-operating-system installation. |
| `docs/RELEASE-ARCHIVE.md` | Archive contents, exclusions, and how to verify a build. |
| `docs/BRANDING.md` | Icon review and required export sizes. |
| `docs/PRD.md` | Frozen product requirements — the scope source of truth. |
| `docs/UX-Spec.md` | Frozen design-to-engineering specification. |
| `js/components/README.md`, `js/modules/README.md` | Layer-local guides. |

**Tests** — `tests/` (8 scripts + README). Not needed at runtime.

**QA** — `qa/` (browser matrix, customer test script, feedback form). Not needed
at runtime.

**Launch preparation** — `marketplace/` and the internal checklists under
`docs/`. Written for the seller and **excluded from every customer archive**. The
full breakdown of what ships is in
[`docs/RELEASE-ARCHIVE.md`](docs/RELEASE-ARCHIVE.md).

### Packaging a release

1. Confirm `js/config.js` has `debug: false` and `version: '1.0.0'`.
2. Run `node tests/run-release-audit.js` and confirm exit `0`.
3. Zip the folder, excluding `.git/`.
4. Decide whether `docs/`, `tests/` and `qa/` ship — `docs/PRD.md` and
   `docs/UX-Spec.md` are internal specifications, and `tests/` and `qa/` are
   development material. None of them affect the running app.
5. Confirm the owner-completion fields in `LICENSE`, `docs/TERMS-OF-SALE.md`,
   `docs/PRIVACY.md` and `docs/SUPPORT.md` are filled in — governing law,
   contact details, pricing, tax treatment and the refund policy.
6. Verify by extracting the zip somewhere else and opening `index.html` — no
   build, no server, no configuration.
