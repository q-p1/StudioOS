# StudioOS — Third-Party Notices

**Applies to:** StudioOS version 1.0.0 and all 1.x releases

---

## Summary

**StudioOS contains no third-party code.**

Every file shipped in the StudioOS folder was written for StudioOS. There are no
bundled libraries, frameworks, polyfills, icon sets, fonts, images or code
snippets originating from any third party, and therefore **no third-party
licence obligations and no attribution requirements apply** to the distribution
of StudioOS.

This is a consequence of the product's design rather than an accident: StudioOS
must run by opening `index.html` from the filesystem with no build step and no
network access, and every dependency avoided is one fewer thing that could break
that guarantee.

---

## How this was determined

Verified against the repository at version 1.0.0:

| Check | Result |
|---|---|
| `package.json`, `package-lock.json`, `yarn.lock` | **None present** — the project has no package manager |
| `node_modules/` or any dependency directory | **None present** |
| `vendor/`, `third-party/`, `lib/` directories | **None present** |
| Bundled JavaScript libraries | **None** — all 45 application scripts are original |
| CSS frameworks or resets derived from third-party sources | **None** — `css/reset.css` is original, not a normalize.css derivative |
| Bundled font files | **None** — `assets/fonts/` is an empty placeholder directory |
| Icon libraries | **None** — icons are original inline SVG in `js/icons.js` |
| Bundled images | **None** — the only shipped graphic is the original `assets/icons/favicon.svg` |
| External network references in shipped code | **None** — verified by measurement in three browser engines |
| Third-party copyright or licence notices in source | **None found** |

The absence of external requests is not merely inspected; it is asserted
automatically by the release test suite, which measures every request the
application makes in Chromium, Firefox and WebKit and requires the external count
to be zero.

---

## System fonts

StudioOS renders text using the operating system's own font stack — the fonts
already installed on the user's device. No font files are downloaded, bundled or
redistributed, so no font licence applies to StudioOS.

Referencing a system font by name in CSS neither copies nor redistributes it. The
fonts remain the property of, and are licensed by, their respective vendors to
the user's operating system.

---

## Development tooling

The following are used only to **develop and test** StudioOS. None is bundled,
distributed, or required to run the software, and none is present in the release
archive.

| Tool | Used for | Distributed with StudioOS? |
|---|---|---|
| Node.js | Running the test scripts | **No** |
| Playwright | Driving browsers during automated testing | **No** |
| Chromium, Firefox, WebKit | Browser engines used for validation | **No** |
| Git | Version control | **No** |

These tools are resolved from the developer's environment rather than declared as
dependencies, precisely so that the repository itself remains dependency-free.
Their own licences govern their own use and are unaffected by, and do not attach
to, StudioOS.

---

## Sample content

The demo workspace in `data/seed-data.js` — example projects, client names,
prompt templates and resources — was written for StudioOS. All names,
organisations, email addresses and web addresses in it are fictional, and use
the reserved `.example` domain. Any resemblance to a real person or business is
coincidental.

Sample content is clearly labelled in the application and can be removed by the
user at any time.

---

## If this changes

Should a future release ever incorporate third-party code, this file must list,
for each component: its name, version, copyright holder, licence, and the full
licence text where the licence requires reproduction.

Adding a dependency to StudioOS would be a significant architectural decision —
see [`../CONTRIBUTING.md`](../CONTRIBUTING.md) — and not a routine change.

---

## Contact

Questions about this notice:
[LEGAL CONTACT EMAIL — TO BE COMPLETED BY LICENSOR]

---

Related: [`../LICENSE`](../LICENSE) · [`../CONTRIBUTING.md`](../CONTRIBUTING.md)
