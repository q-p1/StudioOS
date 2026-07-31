# LICENSE Replacement Checklist

**Status: the shipped `LICENSE` is an interim placeholder and must be replaced
before commercial release.**

This document identifies exactly what is provisional in the current file and what
must be completed. It deliberately contains **no proposed legal language** — none
has been invented, and none should be. The final text must come from the founder
or from legal counsel.

Related: PRD open question **OQ-13** (personal-use licence / EULA), still open.

---

## 1. What the current file is

`LICENSE`, 33 lines. It declares proprietary, commercial, non-open-source terms
and states on its face that it is a placeholder pending a legally reviewed EULA.

It is **not** an open-source licence, and substituting one (MIT, Apache-2.0, GPL)
would be a change of commercial model, not a packaging decision. Do not do it
without an explicit decision from the owner.

---

## 2. Placeholder sections — every one must be resolved

| # | Location | What is provisional | Required action |
|---|---|---|---|
| L-1 | Line 1 — title | Reads `StudioOS — Proprietary Software License (PLACEHOLDER)` | Remove `(PLACEHOLDER)`; use the final licence's real title |
| L-2 | Line 3 — copyright | `Copyright (c) 2026 StudioOS. All rights reserved.` | Confirm the correct legal entity name and the correct year; "StudioOS" is a product name, and may not be the entity that holds copyright |
| L-3 | Lines 10–11 — preamble | "Pending the final, legally reviewed End-User License Agreement (EULA), the following interim terms apply" | Delete the interim framing; the final licence states its terms directly, not as a stopgap |
| L-4 | Clause 1 — grant | "licensed, not sold, for personal use by the purchaser" — undefined: whether commercial use by a professional photographer is permitted, how many devices/installs are covered, whether the licence is perpetual, whether it transfers | Define the grant explicitly. **Note the contradiction:** the product is sold to *professional* photographers, but the interim text says *personal use*. This must be settled |
| L-5 | Clause 2 — restrictions | Redistribution prohibition with no stated exceptions | Confirm scope; consider backup copies, and whether the buyer may install on their own second machine |
| L-6 | Clause 3 — notices | Prohibits removing proprietary notices | Usually retained as-is; confirm |
| L-7 | Clause 4 — warranty and liability | "AS IS", warranty disclaimer, liability exclusion | Have counsel confirm enforceability in every jurisdiction sold into. **Blanket liability exclusions are limited or void for consumers in the EU and UK**, and a consumer-facing product needs jurisdiction-appropriate wording |
| L-8 | Absent | No refund policy | Add, or point to the store's policy |
| L-9 | Absent | No termination clause | Add — what ends the licence, and what happens to the buyer's data |
| L-10 | Absent | No governing law or jurisdiction | Add |
| L-11 | Absent | No update or support commitment | State plainly. StudioOS has **no auto-update mechanism**; a buyer should know whether future versions are included |
| L-12 | Absent | No data / privacy statement in the licence itself | Consider stating that the software collects and transmits nothing, since it is a genuine selling point and a consumer-protection consideration |

---

## 3. Internal notes that must be removed before distribution

| # | Location | Content | Action |
|---|---|---|---|
| N-1 | Lines 26–35 | A block delimited by `-----` headed **`NOTE FOR THE TEAM (remove before distribution):`** | **Delete the entire block.** It currently ships to customers |
| N-2 | Within N-1 | "This file is a PLACEHOLDER" and the instruction not to treat the text as final or enforceable | Removed with N-1 |
| N-3 | Within N-1 | Reference to `docs/PRD.md` Open Question OQ-13 | Removed with N-1 — it points customers at internal planning documents |
| N-4 | Within N-1 | The rationale for not using MIT | Removed with N-1 — internal reasoning, not customer-facing |
| N-5 | Line 1 | The `(PLACEHOLDER)` marker in the title | Removed as L-1 |

> **N-1 is the most immediately damaging item.** A commercial buyer opening
> `LICENSE` today reads an internal memo telling them the licence is not
> enforceable. That alone makes the current file unshippable.

---

## 4. Downstream updates once the final licence exists

Replacing `LICENSE` is not sufficient — several documents describe its
placeholder status and would become wrong.

| # | File | What to change |
|---|---|---|
| D-1 | `README.md` — "Project overview" | The "Licence status" paragraph describing the placeholder and OQ-13 |
| D-2 | `README.md` — "License" section | Replace the placeholder warning with the real licence summary and a link |
| D-3 | `README.md` — directory layout | The `LICENSE` comment reading "Placeholder interim terms — NOT the final licence" |
| D-4 | `RELEASE.md` — "Known limitations" | The placeholder-licence bullet |
| D-5 | `RELEASE.md` — packaging step 5 | "Replace `LICENSE` with the final approved terms" |
| D-6 | `CHANGELOG.md` — "Known limitations" | The placeholder-licence mention |
| D-7 | `marketplace/RELEASE_CHECKLIST.md` §1 | Mark the licensing items complete |
| D-8 | `docs/PRD.md` | Close open question OQ-13 (frozen document — coordinate before editing) |
| D-9 | **Application: Settings → About** | The in-app licence wording. **This is production code** (`js/modules/settings.js`) and is outside the scope of documentation phases — it needs an explicit, approved change |
| D-10 | `docs/RELEASE-ARCHIVE.md` | The note that `LICENSE` must be replaced before the archive is built |
| D-11 | This file | Delete it once every item is complete |

---

## 5. Order of work

1. Decide the commercial model — personal versus professional use, device count,
   perpetual versus term, transferability, refunds, updates.
2. Have counsel draft or review the licence for the jurisdictions being sold
   into, with particular attention to L-7.
3. Approve the final text.
4. Replace `LICENSE` in full: new text only, no placeholder marker, **no
   `NOTE FOR THE TEAM` block**.
5. Apply D-1 through D-8 and D-10.
6. Request an approved production change for D-9 (Settings → About).
7. Re-run `node tests/run-release-audit.js` — a Settings change touches
   production code and must be re-verified.
8. Confirm the licence is present and correct in the built archive.
9. Delete this file.

---

## 6. Verification before publishing

```sh
# No placeholder markers survive anywhere
grep -rn "PLACEHOLDER\|NOTE FOR THE TEAM\|OQ-13" LICENSE README.md RELEASE.md CHANGELOG.md

# The licence is not the interim text
head -3 LICENSE
```

Both must come back clean.
