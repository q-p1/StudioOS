# Security Policy

## Supported versions

| Version | Supported |
|---|---|
| 1.0.x | Yes — the current release line |

StudioOS has not been released before v1.0.0, so no earlier version exists to
support.

Because StudioOS ships as a folder of static files with no updater and no network
access, **there is no automatic update mechanism**. A fixed version reaches a user
only when they download and open a new copy. Keep this in mind when assessing the
impact of any issue.

---

## Architecture: what the threat model actually is

StudioOS is unusual, and the unusual parts matter more than any checklist:

- **It runs entirely on the user's own machine**, from `file://`, by opening
  `index.html`. There is no server, no backend and no hosted component.
- **It makes zero network requests at runtime.** No CDN, no web fonts, no
  analytics, no telemetry, no API, no update check. This is verified by
  measurement in three browser engines as part of the test suite, not merely
  asserted.
- **There is no account, no authentication and no session.** Nothing to log in
  to, no credentials to steal, no tokens to leak.
- **There is no multi-user access, sharing or sync.** One person, one browser,
  one machine.
- **All data stays on the device**, in the browser's local storage for the path
  the app was opened from.

The practical consequence: StudioOS has no network attack surface and no
server-side attack surface. What it *does* have is a user's client data sitting
in their own browser, and a JSON import path that accepts a file.

---

## Storage considerations

Users and administrators should understand the following before putting real
client information into StudioOS.

- **Browser storage is not encrypted.** Data is stored as plain JSON in the
  browser's local storage. Anyone with access to the machine and the user's
  browser profile can read it. StudioOS does not add encryption, and does not
  claim to.
- **Storage is scoped to the path the app is opened from.** Moving the folder, or
  opening it from a different drive or location, presents an empty workspace. The
  old data is not deleted — it is simply keyed to the old origin.
- **Clearing site data deletes the workspace.** So does using a browser profile
  that does not persist storage. Some private/incognito modes refuse writes
  entirely; StudioOS detects this and surfaces it rather than silently losing
  work.
- **Exported backups are plain, unencrypted JSON.** An export is an ordinary file
  on the user's device. StudioOS never uploads one. Where it goes afterwards —
  email, cloud drive, USB stick — is entirely the user's choice and entirely
  outside StudioOS's control. Treat a backup with the same care as the client
  data it contains.
- **Shared or public machines are a poor fit.** There is no lock, no per-user
  separation and no logout, because there are no users to separate. On a shared
  machine, another person with the same browser profile sees the same workspace.
- **Imported files are validated, not trusted.** A backup is parsed, validated,
  migrated and normalised before anything is written; a malformed or foreign file
  is refused whole and can never partially overwrite a good workspace. Even so,
  only import backups you produced or otherwise trust.

If you handle information subject to a legal or contractual confidentiality
obligation, assess whether unencrypted local browser storage meets it. That
assessment is yours to make; StudioOS does not make a compliance claim.

---

## Backup recommendations

The security property most likely to bite a real user is availability, not
confidentiality — losing the workspace is far more probable than anyone stealing
it.

1. **Export regularly.** Settings → Data management → Export.
2. **Store backups somewhere that is itself protected and backed up**, and
   remember the file is unencrypted.
3. **Export before** clearing browser data, switching browsers, moving machines,
   or importing anything.
4. **Test a restore once**, early, so you know the file is good.

`RELEASE.md` has the fuller version of this guidance.

---

## Reporting a vulnerability

If you believe you have found a security issue, please report it privately rather
than opening a public issue.

**Open a [GitHub security advisory](https://github.com/q-p1/StudioOS/security/advisories/new)
on this repository.** If that is not available to you, open a regular issue that
says only that you have a security report and asks for a private channel — do not
include details in it.

Please include:

- what the issue is, and what an attacker could achieve;
- the browser and version, operating system, and StudioOS version;
- exact steps to reproduce, ideally from a fresh workspace;
- any sample file needed to trigger it — with real client data removed;
- anything you think mitigates or worsens it.

**What to expect.** StudioOS is a small project without a dedicated security
team; reports are triaged by the maintainers on a best-effort basis. There is no
guaranteed response time and no bug-bounty programme. You will get an
acknowledgement, an honest assessment of severity, and credit in the changelog if
you would like it.

Please give a reasonable opportunity to address the issue before disclosing it
publicly.

### Things that are not vulnerabilities here

To save everyone time, the following are known and intended properties of a
local-only, offline application, not security bugs:

- Workspace data is readable by anyone with access to the machine and browser
  profile — there is no authentication because there is nothing to authenticate
  against.
- Exported backups are unencrypted JSON.
- Application source is fully readable and modifiable; it is static files on the
  user's disk by design.
- The developer-only component gallery at `?components` is inert without that
  query parameter and exposes no data.
- There is no Content-Security-Policy header, because nothing serves the app over
  HTTP and there is no origin to protect.

Reports about missing transport security, server hardening, or authentication
will be closed as not applicable — there is no server and no login.
