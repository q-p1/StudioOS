# StudioOS — Branding Assets

**Review only.** Nothing here redesigns the mark. This records what exists, what
is missing, and what must be produced before launch.

---

## What exists today

| Asset | Path | Format | Size | Status |
|---|---|---|---|---|
| App icon / favicon | `assets/icons/favicon.svg` | SVG | 576 bytes | **PLACEHOLDER** |

That is the only branding asset in the repository. There is no logotype file, no
PNG export, no app-store icon and no high-resolution source. The wordmark shown
in the sidebar is rendered as text in the system font stack, not an image.

### The current mark

A camera-lens motif on a rounded square:

- 32 × 32 `viewBox`, square, rounded corners (`rx="7"`)
- Solid accent-purple tile `#5B5BD6`
- White lens ring (2.4 stroke) with a white centre dot
- `role="img"` and `aria-label="StudioOS"`
- Fully self-contained — no external references, no embedded raster, so it works
  offline and under `file://`

Its own source comment says: *"PLACEHOLDER mark … Replace with the final brand
icon before release."*

### Assessment

| Property | Result |
|---|---|
| Square | Yes — 1:1, required by every app-store format |
| Scalable source | Yes — vector, so exports at any size are lossless |
| Self-contained | Yes — no external request, consistent with the offline guarantee |
| Light-background compatible | Yes — the solid purple tile carries its own contrast |
| Dark-background compatible | Yes — same tile; the mark does not rely on the page background |
| Legible at 16 px | Marginal — the 2.4-unit ring and 2.6-unit dot thin out at favicon scale. Verify on the final mark |
| High-resolution raster source | **Missing** |
| PNG exports | **Missing** |
| Maskable / safe-area variant | **Missing** |
| Monochrome variant | **Missing** |

The placeholder is technically sound — correct shape, correct colour handling,
correct offline behaviour. It is a competent stand-in, not a designed brand.

---

## Required exports before launch

To be produced from the **final** mark once it exists. Generating these from the
current placeholder would only have to be redone.

### Application and browser

| Size | Format | Purpose |
|---|---|---|
| Vector | SVG | Primary favicon — what `index.html` already references |
| 16 × 16 | PNG | Legacy favicon, browser tab |
| 32 × 32 | PNG | Legacy favicon, bookmark bar |
| 48 × 48 | PNG | Windows shortcut, browser UI |
| 180 × 180 | PNG | `apple-touch-icon` — iOS home screen |
| 192 × 192 | PNG | Android home screen |
| 512 × 512 | PNG | High-density app icon |

### Store and marketplace listings

Exact requirements vary by channel; these cover the common cases.

| Size | Format | Purpose |
|---|---|---|
| 512 × 512 | PNG | Standard marketplace icon |
| 1024 × 1024 | PNG | High-resolution store icon (App Store scale) |
| 1280 × 640 | PNG | Social / Open Graph preview card |
| 1400 × 560 | PNG | Wide listing banner |

### Variants

| Variant | Why |
|---|---|
| **Maskable** — mark inside a 512 × 512 canvas with the outer ~20% as safe padding | Android and some stores crop icons to their own shape |
| **Monochrome** — single-colour silhouette | Notification badges, watch faces, print, favicon fallback |
| **Transparent-background** | Where the host supplies its own tile |

### Source file

Keep the editable original — `.svg`, `.ai`, `.fig` or `.sketch` — outside the
shipped folder or in a clearly non-runtime location. Only the exports ship.

---

## Constraints any replacement must respect

Non-negotiable, because they follow from the product's architecture:

1. **Self-contained.** No external references of any kind — no linked fonts, no
   remote images, no `<use href="…">` pointing off-file. A single network request
   from the favicon would break the zero-request guarantee that the test suite
   asserts on every run.
2. **Square.** 1:1 aspect ratio.
3. **Carries its own contrast.** The mark must read on both light and dark page
   backgrounds without needing a theme-specific variant, as the current tile does.
4. **Legible at 16 px.** Test the real export at favicon size before approving —
   thin strokes disappear.
5. **Keeps the accessible name.** `role="img"` and `aria-label="StudioOS"` on the
   SVG.
6. **Small.** The current file is 576 bytes; there is no reason for an icon to be
   large, and everything ships in the folder.

---

## Checklist

- [ ] Final brand mark designed and approved
- [ ] Editable source archived outside the shipped folder
- [ ] `assets/icons/favicon.svg` replaced with the final vector
- [ ] Placeholder comment removed from `favicon.svg`
- [ ] `role="img"` and `aria-label="StudioOS"` retained
- [ ] Legibility verified at 16 px
- [ ] Application/browser PNG exports produced
- [ ] Store listing exports produced
- [ ] Maskable and monochrome variants produced
- [ ] Verified: no external references in any shipped asset
- [ ] Verified: the app still makes zero network requests
      (`node tests/cross-browser-smoke.test.js`)

> Adding `<link>` tags to `index.html` for the PNG favicons would modify
> production code and is **out of scope for documentation and packaging work**.
> Request approval separately. The SVG favicon already referenced is sufficient
> for every browser StudioOS was validated on.
