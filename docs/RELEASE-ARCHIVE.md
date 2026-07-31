# StudioOS v1.0.0 — Release Archive Contents

The exact contents of the distributable archive, and everything deliberately
excluded from it.

**No archive is built by this document.** It specifies what to build. Producing
the binary is a publishing step — see
[`marketplace/RELEASE_CHECKLIST.md`](../marketplace/RELEASE_CHECKLIST.md).

---

## Two possible archives

Which one you ship is a commercial decision, not a technical one.

| | **Customer archive** | **Full archive** |
|---|---|---|
| Audience | Photographers who bought StudioOS | Developers, auditors, source-included buyers |
| Runtime files | Yes | Yes |
| User documentation | Yes | Yes |
| Internal specs (`docs/PRD.md`, `docs/UX-Spec.md`) | No | Yes |
| Tests (`tests/`) | No | Yes |
| QA records (`qa/`) | No | Yes |
| Marketplace copy (`marketplace/`) | No | No |
| Approx. size | ~1 MB (~2.8 MB with screenshots) | ~3.3 MB |

The **customer archive** is the default recommendation: it contains everything
needed to run and understand StudioOS, and nothing that only means something
internally.

---

## Production files — required at runtime, in both archives

Remove any one of these and the app breaks.

| Path | Files | Notes |
|---|---|---|
| `index.html` | 1 | Entry point: root container, ordered `<script>` and `<link>` tags, the pre-paint theme script, and the `<noscript>` fallback |
| `css/` | 8 | `reset`, `variables`, `style`, `layout`, `components`, `modules`, `utilities`, `showcase` — linked individually in cascade order |
| `js/` | 45 | Core layers, the component library (`js/components/`, 16) and one module per screen (`js/modules/`, 16) |
| `data/seed-data.js` | 1 | First-run demo workspace, embedded as JavaScript so it loads under `file://` |
| `assets/icons/favicon.svg` | 1 | Self-contained SVG icon. **Placeholder** — see [`BRANDING.md`](BRANDING.md) |

**Runtime total: 56 files, ~920 KB.**

`css/showcase.css` and `js/components/showcase.js` power a developer-only
component gallery reached with `?components`. They are inert without that query
parameter and harmless to ship; excluding them is optional and saves nothing
meaningful.

## Documentation — both archives

| Path | Notes |
|---|---|
| `README.md` | Overview, install, architecture, testing, limitations, troubleshooting |
| `CHANGELOG.md` | What is in v1.0.0 |
| `RELEASE.md` | Release notes, supported browsers, testing summary, backup guidance, package contents |
| `SECURITY.md` | Local-only architecture, storage considerations, reporting |
| `CONTRIBUTING.md` | Include in the full archive; optional for customers |
| `LICENSE` | **Must be the final approved text — not the placeholder.** See [`LICENSE-REPLACEMENT-CHECKLIST.md`](LICENSE-REPLACEMENT-CHECKLIST.md) |
| `docs/INSTALL.md` | Per-OS installation |
| `docs/BRANDING.md` | Full archive only |
| `docs/RELEASE-ARCHIVE.md` | This file — full archive only |
| `js/components/README.md`, `js/modules/README.md` | Ship with `js/`; they are layer-local developer guides |

## Screenshots

| Path | Files | Notes |
|---|---|---|
| `assets/images/*.png` | 6 | ~1.8 MB at 2× device scale |

Referenced by `README.md`, so include them if the README ships. If archive size
matters more than a rendered README, they can be excluded — the app never loads
them.

## Tests — full archive only

`tests/` — 8 scripts plus `README.md`. Not needed at runtime and not required by
the app. Include when shipping source; exclude from a customer archive.

## QA records — full archive only

`qa/` — `browser-test-matrix.md`, `customer-test-script.md`,
`customer-feedback-form.md`.

---

## Excluded from every archive

| Path | Why |
|---|---|
| `.git/` | Version control history — never ship |
| `.gitignore` | Repository tooling, meaningless to a customer |
| `marketplace/` | Store listing copy: product description, feature list, release checklist, version stamp. Written *about* the product, for the seller — not part of it |
| `docs/LICENSE-REPLACEMENT-CHECKLIST.md` | Internal legal to-do. **Must not ship** |
| `docs/PRD.md`, `docs/UX-Spec.md` | Internal specifications. Customer archive only |
| `assets/fonts/.gitkeep`, `assets/images/.gitkeep` | Empty-directory placeholders |

### Must not be present — verify before building

| Category | Check |
|---|---|
| Development artifacts | No `test-results/`, `playwright-report/`, `blob-report/`, `.playwright/` |
| Dependencies | No `node_modules/`, no `package.json`, no lockfile — StudioOS has no dependency |
| Editor files | No `.vscode/`, `.idea/`, `*.swp`, `*.swo`, `*.sublime-workspace` |
| OS metadata | No `.DS_Store`, `__MACOSX/`, `Thumbs.db`, `desktop.ini` |
| Temporary screenshots | No PNGs outside `assets/images/` |
| Caches and logs | No `*.log`, `*.tmp`, `.cache/` |
| Backups | No `*.bak`, `*.orig`, `*.rej`, `*~` |
| Scratch files | No stray scripts or notes at the repository root |

The repository has been verified clean of all of the above, and `.gitignore`
guards against them recurring. The `__MACOSX/` folder is the one that most often
appears *during* archiving — it is created by macOS's built-in compressor, not by
the repository.

---

## Building the archive

```sh
# From the parent directory of the checkout
cd ..

# Customer archive
zip -r StudioOS-v1.0.0.zip StudioOS \
  -x 'StudioOS/.git/*' \
     'StudioOS/.gitignore' \
     'StudioOS/marketplace/*' \
     'StudioOS/tests/*' \
     'StudioOS/qa/*' \
     'StudioOS/docs/PRD.md' \
     'StudioOS/docs/UX-Spec.md' \
     'StudioOS/docs/BRANDING.md' \
     'StudioOS/docs/RELEASE-ARCHIVE.md' \
     'StudioOS/docs/LICENSE-REPLACEMENT-CHECKLIST.md' \
     'StudioOS/CONTRIBUTING.md' \
     '*/.DS_Store' '*/__MACOSX/*' '*/.gitkeep'

# Full archive
zip -r StudioOS-v1.0.0-source.zip StudioOS \
  -x 'StudioOS/.git/*' \
     'StudioOS/marketplace/*' \
     'StudioOS/docs/LICENSE-REPLACEMENT-CHECKLIST.md' \
     '*/.DS_Store' '*/__MACOSX/*'
```

On macOS, prefer command-line `zip` over Finder's *Compress* — Finder adds a
`__MACOSX/` folder and `.DS_Store` files.

The repository's `.gitignore` already excludes `StudioOS-v*.zip`, so building in
place will not dirty the working tree.

---

## Verifying a built archive

Run every step. An archive that has not been extracted and opened has not been
tested.

```sh
# 1. Nothing unwanted made it in
unzip -l StudioOS-v1.0.0.zip | grep -iE '\.git|node_modules|\.DS_Store|__MACOSX|\.swp|\.log|\.tmp|test-results' \
  && echo "FAIL — unwanted entries" || echo "OK — clean"

# 2. Every runtime file is present (expect 56)
unzip -l StudioOS-v1.0.0.zip | grep -cE 'StudioOS/(index\.html|css/|js/|data/|assets/icons/)'

# 3. The licence is the final text, not the placeholder
unzip -p StudioOS-v1.0.0.zip StudioOS/LICENSE | grep -c 'PLACEHOLDER\|NOTE FOR THE TEAM'   # must be 0
```

Then, manually — this is the part that actually matters:

1. Extract to a **fresh folder on a clean machine**, not over the checkout.
2. Open `index.html`. The app boots to the Dashboard, styled, with the sidebar.
3. First-run onboarding appears and dismisses.
4. Create a project; restart the browser; confirm it is still there.
5. Export a backup and re-import it.
6. Open devtools → Network and confirm **zero external requests**.
7. Confirm the console is free of errors.
8. Repeat in at least one non-Chromium browser.

---

## Before building — blocking items

- [ ] `LICENSE` replaced with the final approved text, placeholder marker and
      internal `NOTE FOR THE TEAM` block removed
- [ ] `assets/icons/favicon.svg` replaced with the final brand mark
- [ ] `js/config.js` confirms `version: '1.0.0'` and `debug: false`
- [ ] `node tests/run-release-audit.js` exits `0`
- [ ] Working tree clean, `v1.0.0` tagged
