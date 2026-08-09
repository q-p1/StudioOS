# StudioOS v1.0 — Browser Test Matrix

Recorded against `release/v1.0` at merge commit `8493542`, on the QA branch
`qa/v1-browser-customer-testing`.

Every result below was produced by actually launching the engine and running the
application from a `file://` URL. **Engines that could not be launched are marked
UNAVAILABLE and are never reported as passing.**

---

## 1. Engines tested

| Browser | Engine | Version | Executable | Status |
|---|---|---|---|---|
| Chromium | Blink | 141.0.7390.37 | `/opt/pw-browsers/chromium-1194/chrome-linux/chrome` | **TESTED** |
| Firefox | Gecko | 142.0.1 | `/opt/pw-browsers/firefox-1495/firefox/firefox` | **TESTED** |
| WebKit (Safari engine) | WebKit | 26.0 | `/opt/pw-browsers/webkit-2215/pw_run.sh` | **TESTED** |
| Microsoft Edge | Blink | — | not installed | **UNAVAILABLE — NOT TESTED** |
| Google Chrome (branded) | Blink | — | not installed | **UNAVAILABLE — NOT TESTED** |
| Safari (Apple build) | WebKit | — | requires macOS | **UNAVAILABLE — NOT TESTED** |

Edge and branded Chrome share the Blink engine with the Chromium build that was
tested, so Chromium results are strong evidence for them — but they are **not** a
substitute for running those browsers, and no Edge/Chrome result is claimed here.
Likewise, WebKit 26.0 is the engine Safari is built on; it is not Safari itself,
and no Apple-device result is claimed.

## 2. Capability results per engine

| Capability | Chromium | Firefox | WebKit |
|---|---|---|---|
| Boots from `file://` | PASS | PASS | PASS |
| Local stylesheets + SVG icons load | PASS | PASS | PASS |
| `localStorage` writable on a `file://` origin | PASS | PASS | PASS |
| Data persists across reload | PASS | PASS | PASS |
| Hash routing, malformed-route fallback, history | PASS | PASS | PASS |
| Export produces a populated backup | PASS | PASS | PASS |
| Malformed backup refused, nothing applied | PASS | PASS | PASS |
| Valid backup imports and restores | PASS | PASS | PASS |
| `Blob` + `URL.createObjectURL` (download path) | PASS | PASS | PASS |
| Clipboard copy path reached with prompt text | PASS | PASS | PASS |
| `position: sticky` honoured | PASS | PASS | PASS |
| CSS `subgrid` (task-row checkbox track) | PASS | PASS | PASS |
| `:focus-visible` supported | PASS | PASS | PASS |
| Modal + palette focus trapping and restoration | PASS | PASS | PASS |
| Theme switching (light/dark) | PASS | PASS | PASS |
| Screenshots captured | YES | YES | YES |
| **Zero external network requests** | PASS (0) | PASS (0) | PASS (0) |
| Page/console errors | 0 | 0 | 0 |

### Clipboard note

The native Clipboard API is present in all three engines. The assertion stubs
`navigator.clipboard.writeText` deliberately, so it measures **the application's
copy path** (that the right text is handed to the clipboard) rather than the
engine's permission prompt, which differs per browser and cannot be granted
uniformly on a `file://` origin.

## 3. Full release-audit suite per engine

The tracked release-critical suite (113 assertions across five suites) was run in
full on each engine via `TEST_BROWSER=<engine> node tests/run-release-audit.js`.

| Suite | Assertions | Chromium | Firefox | WebKit |
|---|---|---|---|---|
| `boot-and-routes.test.js` | 25 | PASS | PASS | PASS |
| `persistence.test.js` | 13 | PASS | PASS | PASS |
| `backup-and-recovery.test.js` | 12 | PASS | PASS | PASS |
| `accessibility.test.js` | 49 | PASS | PASS | PASS |
| `responsive-390.test.js` | 14 | PASS | PASS | PASS |
| **Total** | **113** | **113/113** | **113/113** | **113/113** |

All five suites honour `TEST_BROWSER`, so each column above is a genuine
per-engine run of all 113 assertions.

Plus `tests/cross-browser-smoke.test.js`: **41/41 on each engine** (29 before the
touch-layout coverage added in `6f0e1e4`).

## 4. Responsive matrix

Viewport × colour scheme × pointer type × engine, six routes per cell
(288 route-checks total). Checked for horizontal document overflow, content
spilling its box, exactly one visible page, and — under a coarse pointer —
touch targets below 44×44.

| Viewport | Scheme | Pointer | Chromium | Firefox | WebKit |
|---|---|---|---|---|---|
| 1440×900 | light | fine | PASS | PASS | PASS |
| 1440×900 | dark | fine | PASS | PASS | PASS |
| 1024×800 | light | fine | PASS | PASS | PASS |
| 1024×800 | dark | fine | PASS | PASS | PASS |
| 768×1024 | light | fine | PASS | PASS | PASS |
| 768×1024 | dark | fine | PASS | PASS | PASS |
| 390×844 | light | fine | PASS | PASS | PASS |
| 390×844 | dark | fine | PASS | PASS | PASS |
| 1440×900 | light | coarse | PASS | PASS | PASS |
| 1440×900 | dark | coarse | PASS | PASS | PASS |
| 1024×800 | light | coarse | PASS | PASS | PASS |
| 1024×800 | dark | coarse | PASS | PASS | PASS |
| 768×1024 | light | coarse | PASS | PASS | PASS |
| 768×1024 | dark | coarse | PASS | PASS | PASS |
| 390×844 | light | coarse | PASS | PASS | PASS |
| 390×844 | dark | coarse | PASS | PASS | PASS |

**288 of 288 route-checks pass**, after the B-1 and B-2 fixes in `871736f`.
Before those fixes, the eight coarse-pointer cells marked above failed; see §5.

**Pointer emulation only.** Coarse-pointer cells were produced by emulating the
`(pointer: coarse)` media feature — which is exactly what the product keys its
44 px floors on — not by using a physical touchscreen. **No physical device
testing was performed.**

## 5. Defects found

### B-1 — Workflow stage-template rows collapse at 390 px with a coarse pointer

- **Severity:** High — the screen is unusable on a phone.
- **Engines:** Chromium, Firefox and WebKit alike. **Not a browser difference —
  a product defect that only cross-engine touch testing surfaced.**
- **Reproduce:** open StudioOS on a ~390 px-wide touch device (or emulate
  `pointer: coarse` at 390×844) → `#/workflow` → Pipeline tab → expand any stage.
- **Observed:** `.template-row__label` computes to **0 px wide and 546 px tall**;
  the label renders one character per line ("L / o / g / i / n / q / u / i / r /
  y …"). Each row becomes ~562 px tall instead of ~79 px.
- **Cause:** under `(pointer: coarse)` the four `.template-row__actions` buttons
  take the 44 px floor, growing the cluster from 116 px to 188 px. That cluster is
  `flex: 0 0 auto` and the checkbox is `min-width: 44px`, so
  44 + 12 + 12 + 12 + 188 = 268 px consumes the entire ~252–270 px row. The label
  is `flex: 1 1 auto; min-width: 0; overflow-wrap: anywhere`, so it absorbs the
  whole deficit, collapses to zero width, and wraps per character.
- **Smallest fix:** allow the row to wrap inside the existing
  `@media (pointer: coarse)` block in `css/modules.css`, so the action cluster
  drops to a second line instead of squeezing the label out — the same
  `flex-wrap: wrap` treatment already applied to `.stage-row__name`.
- **Status:** **FIXED** in `871736f` (approved as Prompt 8A). The row is allowed
  to wrap inside the existing coarse-pointer block and the label is given
  `flex-basis: 0` with a 12ch floor, so it shares the first line with the
  checkbox and the action cluster drops to a second line. Rows are now 116px on
  all three engines with readable labels, 44×44 actions and no overflow.
  Regression coverage in `tests/cross-browser-smoke.test.js` (`6f0e1e4`).

### B-2 — Narrowest filter chip is under 44 px wide under a coarse pointer

- **Severity:** Low.
- **Engines:** measured below 44 px in **all three**; only WebKit falls far enough
  to be flagged (41.3 px vs 43.5 px in Chromium/Firefox).
- **Reproduce:** `#/workflow/prompts` with `pointer: coarse`; measure the "All" chip.
- **Observed:** 41.3 × 44 (WebKit), 43.5 × 44 (Chromium, Firefox). Height meets the
  44 px floor; width does not.
- **Cause:** the coarse-pointer block sets `min-height: var(--touch-target)` on
  `.chip` but no `min-width`, so a short label ("All") yields 12 px + text + 12 px.
- **Smallest fix:** add `min-width: var(--touch-target)` alongside the existing
  `min-height` for `.chip` in the same coarse-pointer block.
- **Status:** **FIXED** in `871736f` (approved as Prompt 8A). `min-width:
  var(--touch-target)` added alongside the existing `min-height`; the chip now
  measures exactly 44 × 44 in all three engines. No other chip styling changed.
  Regression coverage in `tests/cross-browser-smoke.test.js` (`6f0e1e4`).

## 6. Not covered

- Microsoft Edge, branded Google Chrome, Apple Safari — not installed / not
  available on this platform.
- Any physical phone, tablet or desktop device.
- Real assistive-technology (screen reader) passes; accessibility results here are
  structural and keyboard-based only.
