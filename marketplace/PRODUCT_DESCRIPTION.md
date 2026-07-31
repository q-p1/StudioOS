# StudioOS — Product Description

## Overview

StudioOS is a project manager for professional photographers that runs entirely
on your own computer. You download a folder, open `index.html`, and it works —
no installer, no sign-up, no subscription, and no internet connection.

It is built around one idea: a photography booking is a sequence, not a to-do
list. Every job moves through the same eight stages — **Inquiry → Discovery →
Booking → Planning → Session → Editing → Delivery → Follow-up** — and StudioOS
keeps every project on that track, showing you exactly what the next action is
on whichever job you are looking at.

Around that pipeline sit the things you actually reach for: a dashboard of what
is due and what has slipped, a searchable list of every project, a library of
reusable client messages, and a shared reference library.

StudioOS is not a CRM, not a SaaS product, and not connected to any AI service.

## Who it is for

Working photographers who run their own bookings — wedding, portrait, brand,
family, event — typically solo or as a small studio, juggling somewhere between
a handful and a few hundred jobs a year.

It suits you particularly well if you want your client information to stay on
your own machine, if you work in places with unreliable internet, or if you are
tired of paying a monthly fee for software you use a few times a week.

It is **not** for teams who need to collaborate in real time, studios that need
shared access across several people, or anyone wanting invoicing, contracts,
payments or gallery delivery — StudioOS does none of those.

## What you get out of it

**Nothing falls through the cracks.** Every job sits at a known stage with its
own checklist. The dashboard surfaces what is overdue, what is due this week, and
what needs attention, so the follow-up you forgot is the one thing you see first.

**You always know the next move.** Each project shows one explicit next action
rather than a wall of options. StudioOS warns you when a stage still has open
tasks, but it never blocks you — you stay in charge of your own process.

**You stop rewriting the same email.** The prompt library holds your client
messages — enquiry replies, prep guides, delivery notes — with placeholders for
the client and project name filled in as you copy.

**Your work is genuinely yours.** Everything lives in your browser on your
machine. No account to be locked out of, no company that can change its pricing,
discontinue the product, or read your client list. Export a backup whenever you
like; it is an ordinary JSON file that goes wherever you put it.

**It is quick.** With 200 projects loaded, StudioOS starts in about a quarter of
a second and filters instantly. There is no sync, no spinner, and no waiting on
someone else's server.

## Offline-first, and we mean it

Most software calls itself offline-capable and still phones home. StudioOS makes
**zero network requests** — no CDN, no web fonts, no analytics, no telemetry, no
licence check, no update ping. That is not a policy statement; it is verified by
measuring every request the app makes in three browser engines, and it is
asserted automatically every time the test suite runs.

Consequences worth understanding before you buy:

- It works on a plane, in a barn, at a venue with no signal — identically.
- Nobody can see your client list, because it never leaves your machine.
- **There is no cloud backup.** Your workspace lives in your browser's storage
  for the folder you opened the app from. Export backups. StudioOS asks you to
  from the first run onward, and the export is one click.
- Your data does not travel with the folder, and it does not sync between
  machines or browsers. Moving to a new computer is: export, then import.

## Accessibility

Accessibility is verified by the test suite rather than claimed — 49 automated
assertions cover it, and they run on three browser engines.

- WCAG 2.1 AA contrast (4.5:1) in both light and dark themes, measured against
  the background actually rendered behind each element.
- Fully keyboard operable, with a visible focus ring on everything focusable, a
  command palette on `Cmd`/`Ctrl`+`K`, and a complete shortcut map behind `?`.
- Correct heading structure on every screen, named controls throughout, and focus
  correctly trapped in and returned from dialogs.
- 44 × 44 minimum touch targets, and `prefers-reduced-motion` respected.

**Not yet done:** StudioOS has not been tested with a screen reader. If you rely
on NVDA, JAWS or VoiceOver, please trial it before purchasing.

## Browser and system support

Runs on Windows, macOS and Linux — it is a folder of static files with no
platform-specific code.

| Browser | Status |
|---|---|
| Chromium 141 | Validated |
| Firefox 142 | Validated |
| WebKit 26 | Validated |
| Microsoft Edge | Expected to work — shares Chromium's engine; not run directly |
| Google Chrome | Expected to work — shares Chromium's engine; not run directly |
| Apple Safari | Expected to work — built on WebKit; not run directly. Needs one setting changed to open local files; see the install guide |

Requires JavaScript. Designed for desktop and tablet; it reflows down to phone
width and meets touch-target sizes, though it was validated by emulation rather
than on physical devices.

## Limitations

Stated plainly, because most of them are deliberate:

- **No cloud, no sync, no sharing, no multi-user.** One person, one browser, one
  machine.
- **Browser storage is the only live copy.** It does not survive clearing site
  data and does not travel with the folder. Exports are the backup mechanism, and
  this is the single most important thing to understand.
- **Moving or renaming the folder shows an empty workspace**, because storage is
  keyed to the path. Export first, import after.
- **No encryption.** Stored data and exported backups are plain JSON. Anyone with
  access to your computer and browser profile can read them.
- **No invoicing, contracts, payments, client portal, gallery delivery, or image
  storage.** StudioOS manages your process, not your files or your money.
- **No mobile app**, and no automatic updates — a new version means downloading a
  new copy.
- **Not tested with a screen reader**, and not tested on physical phones or
  tablets.
- Minimum browser versions are not formally pinned; current versions are what was
  validated.
