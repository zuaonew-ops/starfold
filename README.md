<div align="center">

<img src="src-tauri/icons/128x128.png" width="96" height="96" alt="Starfold icon">

# Starfold

**A fast, keyboard-friendly file manager for Windows — column view, tabs, split view, instant preview and Ctrl+K.**

**English** · [简体中文](README.zh-CN.md) · [Čeština](README.cs.md) · [Releases](https://github.com/zuaonew-ops/starfold/releases) · [Issues](https://github.com/zuaonew-ops/starfold/issues) · [Privacy](PRIVACY.md)

[![Latest release](https://img.shields.io/github/v/release/zuaonew-ops/starfold)](https://github.com/zuaonew-ops/starfold/releases/latest)
[![Downloads](https://img.shields.io/github/downloads/zuaonew-ops/starfold/total)](https://github.com/zuaonew-ops/starfold/releases)
[![License](https://img.shields.io/github/license/zuaonew-ops/starfold)](LICENSE)
![Windows 10/11](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?logo=windows)

<p align="center"><a href="https://github.com/zuaonew-ops/starfold/releases/latest"><img src="docs/buttons/download.svg" alt="Download for Windows" height="68"></a></p>

<img src="docs/demo.gif" width="960" alt="Starfold demo: files scrolling under the glass toolbar, blurred transparency turned on and its strength changed from the Ctrl+K command palette">

</div>

> **Starfold is a fork of [Dirwise](https://github.com/arcly-studio/dirwise)** by Arcly Studio (MIT), with Simplified Chinese UI, a password-protected relay for remote devices, remote drive capacity bars and a few other additions. The original project and everyone whose work it builds on are credited in [CREDITS.md](CREDITS.md).

Starfold is a free, open-source file manager for Windows 10/11 with column view, tabs, split view, instant preview and a Ctrl+K command palette.

## Why Starfold?

- **Column view** – Miller columns with a preview pane, for browsing deep folder trees. File Explorer has nothing like it.
- **Keyboard first** – Ctrl+K opens a command palette for folders, actions and tags; Space opens a preview.
- **Two panels in one window** – split view with F5 / F6 copy and move, without a second Explorer window.
- **Small and local** – a single installer around 5 MB (Tauri: Rust + WebView2), installs per user without admin rights, no account and no telemetry.

## Features

### Browse your way

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/hero-light.png">
  <img src="docs/screenshots/hero-dark.png" alt="Icons view with image and video thumbnails and three tabs">
</picture>

- **Icons, List and Columns** views; thumbnails for images, videos (with a ▶ badge) and PDFs.
- **Icon size** – small, medium or large icons in Icons view (More → View → Icon Size, or `Ctrl` + mouse wheel); the selected item shows more of a long name.
- **Tabs** – rounded chips, each with its own history, view, sorting and selection; drag to reorder, drop files on a tab to move them there.
- **File extensions like File Explorer** – shortcuts (.lnk, .url) never show one, other files follow Windows’ “Hide extensions for known file types”, or choose Always / Never in More → View → File Extensions. Renaming keeps a hidden extension.
- **Light and dark mode** following Windows, or set it in More → Appearance. English and Simplified Chinese ship in the app; every other language is a plugin, one language per plugin (Czech is [one of them](https://github.com/zuaonew-ops/starfold-lang-cs)).

### Power tools

- **Folder sizes** – More → View → Folder Sizes computes the size of every folder in the current view in the background, so the Size column works for folders too and sorting by size compares real totals. Changing folders cancels the old scan; huge trees stop after a safety limit.
- **Mixed sorting** – More → View → Mixed Sort places files and folders together, like Files, instead of always keeping folders on top.
- **Reopen closed tab** – Ctrl+Shift+T restores the tab you closed last, with its folder, view and sorting.
- **File hash** – right-click a file (or use the command palette) for MD5, SHA-1 and SHA-256, calculated in a streaming pass with progress and a copy button.
- **Go up from empty space** – double-click an empty area of the list or icons view to go to the parent folder, as in Files.
- **Open with / Open in editor** – a toolbar button opens the Windows “Open with” dialog; Ctrl+Shift+E opens the selected file or folder in VS Code, Cursor, Sublime Text, Notepad++ or Notepad, whichever is installed.
- **Paste screenshots** – Ctrl+V with an image on the clipboard saves it as a timestamped PNG in the current folder.
- **Custom shortcuts** – Ctrl+Shift+K opens the shortcut editor; click a shortcut, press a new combination, and conflicts or reserved keys are refused. Reset one command or everything.
- **Folder tree in the sidebar** – More → View → Folder Tree adds a lazily loaded tree that follows the current folder and navigates on click.

Several of these follow [Files](https://files.community), an open-source file manager for Windows. The implementations in Starfold are independent.

### Glass look & transparency

![Starfold with blurred transparency (Acrylic) over a colorful wallpaper](docs/screenshots/transparency.png)

- **Glass look by default** – the title bar, toolbar and tabs sit on one translucent, blurred plate and the list shows through as you scroll; menus, the command palette and tooltips are glass too.
- **Blurred transparent window** – the desktop and other windows show through the app, blurred like Windows 11 Acrylic, in three strengths: Subtle, Medium and Strong. Text keeps WCAG AA contrast over light, dark and colourful wallpapers. Off by default.
- **Turn it on** in More → Appearance → Transparency, or from the command palette (Ctrl+K, type “transparency”).
- Needs Windows 11 22H2 or later with Transparency effects on; on Windows 10 and older Windows 11 the option isn't offered. When the window isn't active it turns solid, like other Windows windows.

### Split view

![Split view: Column view on the left, List view on the right](docs/screenshots/split-view.png)

- **Ctrl+Shift+D** splits the window into two independent panels; `Tab` switches between them.
- **F5 / F6** copy or move the selection to the other panel, like in Total Commander.
- Drag the divider to resize (double-click = 1:1); the ratio is remembered.

### Command palette

![Command palette with "dow" typed](docs/screenshots/command-palette.png)

- **Ctrl+K** searches folders (Quick access, recent, tabs, subfolders), actions and tags.
- Type `~` or a path to go there directly; **Ctrl+Enter** searches files in the current folder.
- Actions show their keyboard shortcut, and the commands you use most come first.

### Previews

![Column view with a video preview, duration and resolution](docs/screenshots/previews.png)

- The preview column shows a thumbnail plus **duration and resolution** for videos, dimensions for images and page count for PDFs.
- **Space** opens a preview for images, PDF, video, audio, text and source code, and rendered Markdown; ←/→ steps through files.
- Thumbnails and icons are cached locally in `%LOCALAPPDATA%\dirwise`.

### Everyday file work

- **Real Windows clipboard** – Ctrl+C / Ctrl+X / Ctrl+V work with Explorer, Outlook and browsers.
- **Drag & drop both ways** – drop files in from Explorer or the desktop; drag them out to Explorer, the desktop, a browser upload, Discord or an e-mail. Copy by default, `Shift` moves.
- **+ New button** in the toolbar – Folder, Text Document and every file type from Windows' New menu (Word, Excel, ZIP …); also in the context menu (New ▸) and the command palette. Name collisions get “(2)” like in Explorer.
- **Terminals** – PowerShell 7 and Windows PowerShell are listed separately in More → Terminal; `Shift`+click Open in Terminal picks any installed terminal.
- **Undo / Redo** (Ctrl+Z / Ctrl+Y) for the last 50 renames, moves, copies, new items, deletions and tag changes.
- **Recycle Bin** in the sidebar – browse deleted items (original location, date, size), Restore without overwriting anything, Delete Permanently, Empty Recycle Bin.
- **Continue as Administrator** – in protected places (e.g. the root of C:\) delete, move, paste, rename and new folder offer it and Windows asks for confirmation (UAC), like Explorer; the app itself never runs as administrator.
- **Default file manager** – More → Default File Manager sends folder windows, “Open”, “Explore” and Win+E to Starfold for your Windows account only (HKCU, no UAC). On Windows 11 build 26300+ (KB5132061) the system ignores the Win+E registration, so while Starfold runs a low-level hook catches Win+E instead; closing Starfold restores Explorer. The previous handler is backed up and restored when you switch back or uninstall; Windows Settings won’t list it under Default apps. Folders opened from Explorer start in that folder.
- **Windows 11 title bar** – small icon and name on the left, the standard Minimize / Maximize / Close buttons on the right, including Snap Layouts when you hover Maximize.
- **Sidebar** with Quick access (pinned folders; “Pin to Quick Access” in the context menu), This PC (Desktop, Downloads, Documents …), Cloud, Drives (with usage bars and the Recycle Bin), Recent and Tags. Drives update when a USB drive is plugged in. In Icons view the whole tile is highlighted when selected.
- **Status bar** shows the selection and free space, e.g. “1 of 52 selected · 120.7 GB free”.

### Remote access

![The Starfold web app open in a browser, browsing a folder](docs/screenshots/remote-web.png)

- **More → Remote access** starts a small HTTP server inside Starfold and serves a responsive web app in Simplified Chinese. From another computer or phone browser you can browse shared folders, search, preview images, text, PDF, video and audio, upload files or whole folders, download, create folders, rename, copy, cut, paste, and delete to the Recycle Bin or permanently.
- **Private by default** – the server listens on 127.0.0.1 only. Turn on **Allow LAN access** for other devices on your network. A random 32-character token is required, and browsers store it after the first login.
- **Shared folders** – remote browsers can only reach the checked folders or drives; checking a drive includes everything inside it. Unchecking a folder closes it to remote browsers immediately. The default is every local drive, so narrow it before exposing the server.
- **No cloud account** – files travel directly between the browser and this PC, or through a tunnel you run yourself. The web app makes no external requests.
- **Put HTTPS in front** – the built-in server speaks HTTP. Do not publish its port directly; use a reverse proxy with a certificate (Caddy, Nginx) or a tunnel (frp, Tailscale), then enter the public address in the dialog so copied login links use the right host.

<details>
<summary>Exposing it through your own server (Caddy + frp)</summary>

The PC may sit behind NAT; the public server only needs ports 80/443 and one tunnel port. Example with frp 0.52+:

`frps.toml` on the public server:

```toml
bindPort = 7000
auth.method = "token"
auth.token = "replace-with-a-long-random-secret"
```

`frpc.toml` on the Windows PC:

```toml
serverAddr = "203.0.113.10"
serverPort = 7000
auth.method = "token"
auth.token = "replace-with-a-long-random-secret"

[[proxies]]
name = "dirwise"
type = "tcp"
localIP = "127.0.0.1"
localPort = 47821
remotePort = 47822
```

`Caddyfile` on the public server:

```
files.example.com {
    reverse_proxy 127.0.0.1:47822
}
```

Then set the public address in Starfold to `https://files.example.com`. Caddy obtains and renews the certificate. Restrict the frp port in the firewall, keep the token secret, and turn on frp's TLS settings if your version does not do so by default. If you don't need your own server, [Tailscale](https://tailscale.com/) or another WireGuard mesh does the same job with far less exposure.

</details>

### Remote devices (relay)

![A remote PC opened in the main window, with its drives in the sidebar](docs/screenshots/remote-connections.png)

- **No inbound ports** – with **Remote devices**, this PC connects out to a relay server over a WebSocket and appears in the device list of other Starfold installations that use the same relay. The relay forwards browser-style HTTP requests to the local Remote access server.
- **Get the device list** – click **+** next to **Remote connections** in the sidebar, enter the relay address (plain `ip` or `ip:port`; the default relay port 10499 is filled in), type the server password if the relay asks for one, and press **Get devices**. The list also includes the server's own read-only shared folder. Clicking a PC opens its root in the current window; the arrow next to the device in the sidebar expands its drives, and everything else (tabs, columns, search, preview, rename, copy, delete, upload) works like on a local disk.
- **Limit what a PC may see** – right-click a device in the sidebar → **Access scope** → **All drives** or **Only a folder…**. The scope is remembered on this computer. It is a client-side guard, not a permission on the remote machine; the remote PC's own **Remote access → Shared folders** checkboxes remain the authoritative limit.
- **Relay password (optional, server side)** – the device list can be protected with one password for every client, set on the relay host in `/etc/dirwise-relay.conf` as `DIRWISE_RELAY_PASSWORD=…`. Saving the file applies it to the next request, no restart; without that key the list stays open, exactly like older builds.
- **Run your own relay** – the address is deliberately blank on a fresh install, so devices are never sent to a relay you did not choose. The relay is a small WebSocket tunnel and registry; put it on a trusted LAN or VPN, or behind an HTTPS reverse proxy, and set a relay password before exposing it to the internet. The source is in [`server/`](server/).
- **Treat the relay as trusted infrastructure** – this version has no end-to-end encryption and no per-user accounts. The optional password protects the device list, not the traffic: the relay operator can see device names, device IDs, access tokens and unencrypted file traffic, and anyone who can reach the relay and knows a device ID can open it by ID, regardless of the folder scope set in the client. Use it only with people and servers you trust.

## Keyboard shortcuts

| Shortcut | Action |
|---|---|
| `Ctrl+T` | New tab |
| `Ctrl+W` | Close tab |
| `Ctrl+K` | Command palette (`Ctrl+Enter` = search files) |
| `Ctrl+Shift+D` | Split window into two panels |
| `F5` / `F6` | Copy / move selection to the other panel (split view) |
| `Space` | Preview |
| `Ctrl+Z` / `Ctrl+Y` | Undo / redo |

<details>
<summary>All shortcuts</summary>

| Shortcut | Action |
|---|---|
| `↑` `↓` `←` `→` | Move the selection (Icons follow the grid, Columns move between columns) |
| `Shift` + arrows / click | Extend the selection |
| `Ctrl` + click | Add / remove an item from the selection |
| `Home` / `End`, `PgUp` / `PgDn` | First / last item, page up / down |
| Typing letters | Jump to the item whose name starts with them |
| `Enter` / `Ctrl+↓` | Open selected item |
| `Backspace` / `Alt+←` | Back |
| `Alt+→` | Forward |
| `Alt+↑` / `Ctrl+↑` | Go to parent folder |
| `Ctrl+L` | Edit path |
| `Ctrl+F` | Focus search field (`Enter` = recursive search, `↓` = into results, `Esc` = clear) |
| `Ctrl+C` / `Ctrl+X` / `Ctrl+V` | Copy / cut / paste (Windows clipboard) |
| `Ctrl+Shift+Z` | Redo |
| `Tab` | Switch active panel (split view) |
| `Ctrl+Tab` / `Ctrl+Shift+Tab` | Next / previous tab |
| `Ctrl+1` … `Ctrl+9` | Go to tab 1–8 / the last tab |
| `Ctrl+D` | Duplicate |
| `Ctrl+A` | Select all (not in Column view) |
| `Ctrl+Shift+N` | New folder |
| `F2` | Rename |
| `Delete` | Move to Recycle Bin (in the Recycle Bin: delete permanently) |
| `Shift+Delete` | Delete permanently (with confirmation) |
| `Ctrl+R` / `F5` | Refresh (`F5` outside split view) |
| `Ctrl+Shift+.` | Show / hide hidden files |
| `Esc` | Clear selection; close search results; close menus and dialogs |
| `←` / `→`, `Esc` | Previous / next file, close (in Preview) |
| `Ctrl` + mouse wheel | Larger / smaller icons (Icons view) |
| Mouse button 4 / 5 | Back / forward |
| Middle click on a folder / tab | Open in a new tab / close the tab |

</details>

## Install

1. Download `Starfold_…_x64-setup.exe` from the [latest release](https://github.com/zuaonew-ops/starfold/releases/latest) and run it. It installs for the current user only; no administrator rights needed.
2. The installer is not code-signed, so Windows SmartScreen shows *"Windows protected your PC"*. Click **More info** → **Run anyway**.

Upgrading from version 1.5.x (released before the rename to Starfold): the installer silently uninstalls the old version itself (no second copy side by side) and your settings are kept. Pin it to the taskbar again.

<details>
<summary>Known limitations</summary>

- Windows only.
- Undo history lives only while the app runs. A file overwritten by *Replace* can't be brought back.
- Phones and cameras (MTP) are listed, but open in Windows Explorer.
- Recursive search matches file names only and stops at 500 results.
- Tabs, but no multiple windows.
- Remote access is browser-only: there is no native phone app, no P2P transfer and no automatic NAT traversal. Exposing it to the internet needs your own HTTPS reverse proxy or tunnel, and Starfold must be running.
- Remote devices need a relay server and an outgoing connection. The relay can require one server-wide password before it returns the device list; the tunnel itself has no per-user accounts and adds no encryption, so the password protects the list, not the traffic. Folder scope is enforced only by this client, so anyone who has a device ID and its token can bypass it. Use the relay only on a trusted network or with your own access control in front of it.

</details>

## Privacy

Starfold makes three kinds of network request. At most once a day it asks the GitHub API (`api.github.com/repos/zuaonew-ops/starfold/releases/latest`) whether a newer version exists and, if so, shows a small bar with an Update button. Clicking it downloads the signed installer from the GitHub release and installs it in place, keeping your settings and restarting Starfold; turn this off in More → Check for Updates. When **Remote access** is on, Starfold runs a local HTTP server and browsers you authorize can read and change the folders you shared; the server stops when you stop it or quit Starfold. When **Remote devices** is on, Starfold keeps an outgoing WebSocket to the relay address you entered, and that relay carries the same file traffic and device token; there is no default relay and nothing is sent until you enter an address and enable it, and the relay password you type, if any, is kept in the app's local settings. Nothing is uploaded to us or any third party, and no telemetry is collected. Full [privacy policy](PRIVACY.md).

## Build from source

Prerequisites: [Node.js](https://nodejs.org/) 20+, [Rust](https://rustup.rs/) (stable), [Microsoft C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/) ("Desktop development with C++") and WebView2 (preinstalled on Windows 10/11).

```powershell
npm install
npm run tauri dev     # run in development mode
npm run tauri build   # build the installer → src-tauri/target/release/bundle/nsis/
```

Before every release build, run `npm run version:patch`. It updates the version in `package.json`, `package-lock.json`, `src-tauri/Cargo.toml` and `Cargo.lock` together, so an installed copy always sees a newer version. An updater-enabled build reads `TAURI_SIGNING_PRIVATE_KEY` (the key contents) and `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`; `npm run make:latest` then writes the `latest.json` manifest next to the signed installer.

## Contributing

Bug reports and pull requests are welcome in [Issues](https://github.com/zuaonew-ops/starfold/issues). Before a PR, run `npm run build` and, in `src-tauri`, `cargo clippy -- -D warnings` and `cargo test`. UI texts live in `src/i18n/` for the two core languages (English, Simplified Chinese); other languages are plugins — see [starfold-lang-cs](https://github.com/zuaonew-ops/starfold-lang-cs) and [docs/plugins.md](docs/plugins.md). Security issues: see [SECURITY.md](SECURITY.md).

Starfold is developed with the help of AI (Claude Code). The author directs the design, tests and reviews every release.

Release notes are in [CHANGELOG.md](CHANGELOG.md).

## Built with open source

Starfold is a thin shell around a lot of other people's work. The main pieces, each used under its own licence:

| Project | Used for |
| --- | --- |
| [Tauri 2](https://tauri.app) | native window, WebView host, IPC and packaging |
| [React 19](https://react.dev) + [TypeScript](https://www.typescriptlang.org) | the whole interface |
| [Vite](https://vite.dev) + [Tailwind CSS 4](https://tailwindcss.com) | build pipeline and styling |
| [lucide](https://lucide.dev) | every icon in the interface |
| [TanStack Virtual](https://tanstack.com/virtual) | virtualised file lists |
| [marked](https://marked.js.org) + [DOMPurify](https://github.com/cure53/DOMPurify) | sanitised Markdown preview |
| [Inter](https://rsms.me/inter/) | UI font, bundled via [Fontsource](https://fontsource.org) |
| [tokio](https://tokio.rs), [axum](https://github.com/tokio-rs/axum), [reqwest](https://github.com/seanmonstar/reqwest) | local HTTP server, remote-folder client |
| [tokio-tungstenite](https://github.com/snapview/tokio-tungstenite) | relay WebSocket client |
| [notify](https://github.com/notify-rs/notify) | folder watching |
| [walkdir](https://github.com/BurntSushi/walkdir), [trash](https://github.com/Byron/trash-rs), [opener](https://github.com/Seeker14491/opener), [dirs](https://github.com/dirs-dev/dirs-rs) | tree walking, Recycle Bin, opening files, known folders |
| [encoding_rs](https://github.com/hsivonen/encoding_rs) + [chardetng](https://github.com/hsivonen/chardetng) | text preview of non-UTF-8 files |
| [NSIS](https://nsis.sourceforge.io) + [Microsoft WebView2](https://developer.microsoft.com/microsoft-edge/webview2/) | Windows installer and renderer |

The relay and share servers in [`server/`](server/) are Python 3 (standard library plus [websockets](https://github.com/python-websockets/websockets)) behind [nginx](https://nginx.org) and [systemd](https://systemd.io).

Every dependency, with its licence and what it does here, is listed in [CREDITS.md](CREDITS.md). Starfold itself is a fork of [Dirwise](https://github.com/arcly-studio/dirwise) by Arcly Studio, MIT licensed.

## License

[MIT](LICENSE)
