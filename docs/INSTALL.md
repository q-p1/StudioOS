# Installing StudioOS

There is no installer, no package manager, no build step and no server.
**Installation is: get the folder, open `index.html`.** That is the whole
procedure on every platform.

Everything below is detail around that one step.

---

## Before you start

- **A current browser.** Chrome, Edge, Firefox or Safari. See `RELEASE.md` for
  exactly which engines were validated.
- **JavaScript enabled.** StudioOS shows a `<noscript>` message if it is not.
- **Nothing else.** No Node.js, no runtime, no dependency — those are needed only
  to run the *test suite*, never to use the app.

**Where your data will live.** StudioOS stores your workspace in your browser,
keyed to the exact path you opened the app from. Two consequences worth knowing
before you choose a location:

1. **Pick a permanent home for the folder and leave it there.** Moving or
   renaming it presents an empty workspace, because the storage is keyed to the
   old path. Your data is not deleted, but you will need to import a backup to
   see it at the new location.
2. **Don't run it from a temporary folder** — Downloads, a Trash-bound extract,
   a mounted disk image, or a USB stick you will unplug.

Good choices: `Documents\StudioOS`, `~/Documents/StudioOS`, `~/Apps/StudioOS`.

---

## Getting the folder

### Option A — download a ZIP

Download the release archive and extract it. **Extract it fully** before opening
anything (see the platform notes below — this is the single most common mistake).

### Option B — clone with git

```sh
git clone https://github.com/q-p1/StudioOS.git
cd StudioOS
```

Cloning gives you the same files plus the history. Neither option needs any
further setup.

---

## Windows

1. Put the folder somewhere permanent, e.g. `C:\Users\<you>\Documents\StudioOS`.
2. **If you downloaded a ZIP, extract it properly.** Right-click →
   *Extract All…* → choose the destination → *Extract*.

   > **Do not open `index.html` from inside the ZIP preview.** Windows lets you
   > browse a ZIP as though it were a folder, but the app's scripts and
   > stylesheets will not load from there. If StudioOS opens unstyled or blank,
   > this is almost always why.

3. Open the folder and **double-click `index.html`**.

   To choose a specific browser: right-click `index.html` → *Open with* → pick
   one. To make that permanent, use *Choose another app* → *Always use this app*.

4. Bookmark the page (`Ctrl`+`D`) so you can return to it without going through
   Explorer.

**A note on drive letters.** Storage is keyed to the full path, so opening the
app from `D:\StudioOS` after it was `C:\StudioOS` shows an empty workspace.
Export a backup before moving it, then import afterwards.

---

## macOS

1. Put the folder somewhere permanent, e.g. `~/Documents/StudioOS`.
2. **If you downloaded a ZIP**, double-click it in Finder to extract, then work
   in the extracted folder — not the `.zip`.
3. In Finder, **double-click `index.html`**, or right-click → *Open With* → your
   browser.
4. Bookmark the page (`Cmd`+`D`).

### Safari

Safari is stricter about local files than other browsers. If StudioOS opens but
looks unstyled, or the page is blank:

- Enable the Develop menu: **Safari → Settings → Advanced → "Show features for
  web developers"**.
- Then **Develop → Developer Settings → "Disable local file restrictions"**
  (older versions: **Develop → Disable Local File Restrictions**).

Reload the page afterwards. This is a Safari policy about `file://` documents
loading sibling files; it is not a StudioOS setting and StudioOS cannot change
it. If you would rather not adjust Safari, use Chrome, Edge or Firefox instead —
they load the folder without any change.

> StudioOS's WebKit engine validation was run on WebKit 26.0, not on Apple's
> Safari build. Behaviour is expected to match, but see `RELEASE.md` for exactly
> what was and was not tested.

### Chrome, Edge, Firefox on macOS

No configuration needed. Double-click `index.html` and it runs.

### Gatekeeper

StudioOS is a folder of plain text files, not an application bundle, so Gatekeeper
is not involved and there is nothing to allow or notarise.

---

## Linux

1. Put the folder somewhere permanent, e.g. `~/Apps/StudioOS`.
2. If you downloaded an archive:

   ```sh
   unzip StudioOS-v1.0.0.zip -d ~/Apps
   cd ~/Apps/StudioOS
   ```

3. Open it:

   ```sh
   xdg-open index.html          # your default browser
   firefox index.html
   google-chrome index.html
   chromium index.html
   ```

   Or open the folder in a file manager and double-click `index.html`.

4. Bookmark the page (`Ctrl`+`D`).

### Snap and Flatpak browsers

A browser installed via Snap or Flatpak is sandboxed and may not be permitted to
read arbitrary paths. If StudioOS will not open or loads unstyled, either keep
the folder somewhere the sandbox can reach (typically under `~/`), or grant
access:

```sh
flatpak override --user --filesystem=home org.mozilla.firefox
```

A distribution-packaged (`apt`/`dnf`/`pacman`) browser has no such restriction.

---

## Confirming it worked

You should see the StudioOS sidebar and a Dashboard, and — on a genuinely first
run — a short onboarding panel explaining the eight-stage pipeline.

Quick checks:

- Press `?` — the keyboard shortcut sheet opens.
- Press `Cmd`/`Ctrl`+`K` — the command palette opens.
- Go to **Settings → Data management** and confirm Export is available. Take a
  backup now, so you have one.

---

## If something looks wrong

| Symptom | Cause | Fix |
|---|---|---|
| Unstyled text, no sidebar | Opened from inside a ZIP, or Safari's local-file restriction | Extract the archive fully; on Safari, disable local file restrictions (above) |
| Blank page | JavaScript disabled | Enable JavaScript for local files |
| Workspace is empty after it wasn't | Folder moved or renamed, or a different browser | Import your backup; keep the folder in one place |
| Changes don't persist | Private/incognito mode, or storage full | Use a normal window; StudioOS surfaces a "Not saved" notice when a write fails |
| Different data in a different browser | Storage is per-browser and per-path | Export from one, import into the other |

`README.md` has a fuller troubleshooting table.

---

## Uninstalling

Delete the folder.

To remove the stored workspace as well, either use **Settings → Data management →
Reset** before deleting, or clear site data for the file origin in your browser's
settings. **Export a backup first if you might want the work later** — a reset is
not recoverable without one.
