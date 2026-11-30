# Changelog

Notable changes in each Starfold release (releases up to 1.5.2 came out as Dirwise, the upstream project this fork is based on). Installers are on the [Releases](https://github.com/zuaonew-ops/starfold/releases) page.

## [1.0.3](https://github.com/zuaonew-ops/starfold/releases/tag/v1.0.3) – 2026-11-30

- **Long menus fit the window** – the More menu measured its height while the opening animation was still scaling it, so at 1280×820 the last item (About Starfold) ended up below the window edge. Menus now measure their real layout height, and long menus use slightly tighter rows, so all items stay visible.

## [1.0.2](https://github.com/zuaonew-ops/starfold/releases/tag/v1.0.2) – 2026-11-30

- **Repository housekeeping** – removed the retired Astro marketing site, Microsoft Store and winget packaging, obsolete brand art and stale screenshots; refreshed the English, Simplified Chinese and Czech READMEs, and updated the self-hosted share and relay pages to the Starfold name.

## [1.0.1](https://github.com/zuaonew-ops/starfold/releases/tag/v1.0.1) – 2026-11-30

- **In-app updates** – the update bar downloads the signed installer inside Starfold, shows download progress, installs it over the current copy and restarts; settings and plugins are kept. Use More → Check for Updates to check at any time.
- **Four-pane layout** – switch between one, two and four panes from the toolbar or with Ctrl+Shift+D; each tab remembers its own layout, and it is restored after a restart.
- **No installer language prompt** – the NSIS setup no longer shows a language picker, so in-app updates can install unattended. The app language is still chosen in More → Language.
- **Toolbar search opens the command palette** – click the search field, press Ctrl+K or Ctrl+F, and type a folder, action or tag; Ctrl+Enter searches files in the current folder.
- **Languages as plugins** – every language other than English and Simplified Chinese is a removable plugin, and built-in plugins can be removed and restored.
- **Versioning** – npm run version:patch keeps package.json, package-lock.json, Cargo.toml and Cargo.lock in step before a release build.

## [1.0.0](https://github.com/zuaonew-ops/starfold/releases/tag/v1.0.0) – 2026-11-29

- **Remote devices** – open a PC on another computer inside the main window, with the same tabs, columns, search, preview and file operations as a local disk. Every Starfold connects outbound to a relay server (no port forwarding); enter the relay address (plain `ip` or `ip:port`, the default relay port 10499 is filled in), press **Get devices**, and click a PC. The sidebar keeps the connected PCs, an arrow expands their drives, and a right-click **Access scope** limits this client to all drives or one folder. The relay address is blank by default. The relay has no per-user accounts and adds no encryption, so use only a relay you control or a trusted network; see the security note in the README.
- **Relay password** – the device list can be protected by one password for all clients, set on the relay host in `/etc/dirwise-relay.conf` (`DIRWISE_RELAY_PASSWORD=…`). Saving the file applies it to the next request without a restart; clients send it in the `X-Dirwise-Password` header, and loopback requests from the relay host itself stay exempt so the local admin UI keeps working. Without that key the list stays open, like in earlier builds.
- **Remote access** – More → Remote access starts a local HTTP server and serves a responsive Simplified Chinese web app for other computers and phones: browse and search shared folders, preview images, text, PDF, video and audio, upload files or whole folders, download, create, rename, copy, cut, paste, and delete to the Recycle Bin or permanently. A random token is required; the server listens on 127.0.0.1 by default, with an optional LAN switch and a configurable public URL for HTTPS reverse proxies. Only checked folders and drives are reachable, and checking a drive includes everything inside it.
- **Simplified Chinese UI (zh-CN)** – the interface is fully translated into Simplified Chinese, follows a Chinese Windows language on first run, and can be switched in More → Language. Dates, file sizes, item counts and plural forms use Chinese formatting.
- **Drive capacity bars** – every local drive in the sidebar shows a thin usage bar, plus free/total text in the UI language; drives in the tree of a connected remote PC show the same bar, using the capacity the remote agent reports. Network drives that do not report capacity simply omit the bar.
- **Eleven features inspired by [Files](https://files.community)** – implemented independently in Starfold:
  - **Default file manager** in More → Default File Manager: folder windows, “Open”, “Explore” and Win+E open Starfold for the current Windows account (HKCU, no UAC). On Windows 11 26300+ (KB5132061) the system ignores the Win+E registration; while Starfold runs, a low-level hook catches Win+E instead, and closing the app restores Explorer. The previous handler is backed up and restored when switched off or uninstalled; Windows’ Default apps page doesn’t list it, and folders opened this way start in the right directory.
  - **Folder sizes** in the Size column, computed in the background for the current view (More → View → Folder Sizes); sorting by size then compares real folder totals, and leaving the folder cancels the scan.
  - **Mixed sort** puts files and folders together instead of folders first (More → View → Mixed Sort).
  - **Reopen closed tab** with Ctrl+Shift+T, restoring the folder, view and sorting.
  - **File hash** in the context menu or command palette: MD5, SHA-1, SHA-256, streamed with progress and a copy button.
  - **Double-click empty space** to go to the parent folder, in List and Icons views.
  - **Open with…** in the toolbar, and **Open in editor** (Ctrl+Shift+E) for VS Code, Cursor, Sublime Text, Notepad++ or Notepad.
  - **Paste screenshots** from the clipboard (Ctrl+V) as timestamped PNG files.
  - **Custom shortcuts** (Ctrl+Shift+K) with recording, conflict checking, per-command reset and reset all.
  - **Folder tree** in the sidebar (More → View → Folder Tree), loaded on demand and following the current folder.
  - All new UI strings are translated into English, Czech and Simplified Chinese.
- **Chinese installer** – the NSIS setup now includes Simplified Chinese in its language selector (from 1.0.1 the setup no longer shows the selector, so updates can run unattended).

## [1.7.0](https://github.com/arcly-studio/dirwise/releases/tag/v1.7.0) – 2026-11-04

- **Icon size** – Icons view now comes in small, medium and large: More → View → Icon Size, the command palette (“Icon Size: Large”), or hold Ctrl and turn the mouse wheel (away from you = larger). The size is remembered, and the items you were looking at stay in view when it changes.
- **Readable long names** – in Icons view a long name is cut after two lines; the selected item shows up to five lines of it, laid over the tiles below without moving them.
- **Tidier toolbar** – Back / Forward, the view switcher, search and the + / × buttons of the tab bar share the same icon size, line weight and spacing.
- **New app logo.** Windows caches taskbar icons, so a pinned Dirwise may keep the old icon until you sign out and back in.
## [1.6.1](https://github.com/arcly-studio/dirwise/releases/tag/v1.6.1) – 2026-10-21

- **New Share icon in the style of Windows 11** in the toolbar – thanks to [@Doomguy-BFG9000](https://github.com/Doomguy-BFG9000) ([#14](https://github.com/arcly-studio/dirwise/pull/14)).
- **Consistent toolbar icons** – all buttons on the right are the same size, weight and colour, sit on one line and are grouped with even spacing (view switcher and sort | share and tags | split view and More).
- **Publisher Arcly Studio** – shown in the installer, Apps & features and the Store package (identities unchanged). Upgrading from 1.6.0 replaces the existing installation, no second copy.
- **New addresses** – the repository moved to https://github.com/arcly-studio/dirwise (old links redirect) and the website to https://arcly-studio.github.io/dirwise/. The update check uses the new API URL. Versions up to 1.6.0 only accept release pages under the old owner, so they may not notify about this or later releases – update manually from the Releases page, winget or the Store.

## [1.6.0](https://github.com/arcly-studio/dirwise/releases/tag/v1.6.0) – 2026-10-14

- **New name: Dirwise** – the previous name pointed to a third-party product. Installer `Dirwise_<version>_x64-setup.exe`, winget ID `krystof2-ops.Dirwise` (coming soon). Settings and the data folders under `com.krystof2ops.finderwin` are kept; the icon and thumbnail cache moved to `%LOCALAPPDATA%\dirwise` (Store build `dirwise-store`) and is rebuilt on demand.
- **Windows 11 window buttons** – the title bar has a small icon and the name “Dirwise” on the left and the standard Minimize, Maximize / Restore and Close buttons on the right, including **Snap Layouts** when hovering Maximize. The coloured buttons on the left are gone.
- **Sidebar** – headings in normal case; sections Quick access (pinned folders, formerly My Favorites) / This PC (Desktop, Downloads, Documents …, formerly Favorites) / Cloud / Drives (with the Recycle Bin, formerly Locations) / Recent / Tags. New context menu item **Pin to Quick Access**.
- **Icons view** – a selected item highlights the whole tile (icon and name), like in Windows 11.
- **Status bar** – “1 of 52 selected · 120.7 GB free”.
- **New folder icon** – amber, in the style of Windows 11 (instead of the blue one).
- **Blurred transparency (Acrylic) replaces the clear one** – More → Appearance → Transparency: Off / Blurred, with three strengths that are now much more see-through (the new Subtle is the old Strong). Native Windows 11 Acrylic, on Windows 11 22H2 and later with Transparency effects on; on Windows 10 and older Windows 11 transparency isn't offered at all (Acrylic there stutters when dragging the window) and a saved setting is turned off. Text keeps WCAG AA contrast over light, dark and colourful wallpapers thanks to a soft halo under the letters. When the window loses focus it turns solid instead of jumping to the grey fill Windows uses. Also in the command palette (“Transparency: Blurred”).
- **File extensions like File Explorer** – shortcuts (.lnk, .url, .pif) never show an extension, so they read “Cursor”, “Dirwise”; other files follow Windows’ “Hide extensions for known file types” (known type = registered association; AlwaysShowExt respected). More → View → File Extensions: Like Windows / Always / Never (also in the command palette). Applies to all views, Preview, Properties, the Recycle Bin, Recent and dialogs; sorting, filtering and search still use the full name. Rename (F2) keeps a hidden extension; a visible one stays unselected.
- **More → View** – new submenu like in File Explorer with Hidden Files (Ctrl+Shift+. stays) and File Extensions; Appearance now holds only the theme and transparency.
- **Toolbar fits narrow windows** – it never runs off the edge (window 900–1920 px, any sidebar width, 100–150 % scaling): the search field gets narrower, then turns into a search icon that expands on click.
- **Space-bar preview is now called Preview** (Space, menu, command palette) – the old name belonged to another vendor.
- **Renamed to Dirwise (previous name retired)** – when upgrading from 1.5.x, the Dirwise installer silently uninstalls the old installation (no second copy side by side) and your settings are kept. Pin the app to the taskbar again.

## [1.5.2](https://github.com/arcly-studio/dirwise/releases/tag/v1.5.2) – 2026-10-11

- **Recycle Bin** in the sidebar (last row under Locations; the icon shows empty / full) – list of deleted items with Original Location, Date Deleted and Size (sortable), **Restore** (button, context menu), **Delete Permanently** (Delete key, with confirmation) and **Empty Recycle Bin** (with confirmation). Restore never overwrites an existing item. Also in the command palette (“Recycle Bin”, “Empty Recycle Bin”). Uses the Windows Shell, not the `$Recycle.Bin` folder.
- **Continue as Administrator** – deleting, moving, copying/pasting, renaming, duplicating and creating folders in protected places (e.g. the root of C:\) now offers “Continue as Administrator” and Windows asks for confirmation (UAC), like File Explorer; the app itself does not run as administrator. Restoring from the Recycle Bin into a protected place works too. Operations done as administrator are not added to Undo.
- **Shift+Delete** deletes permanently (with confirmation).
- **Fixed:** deleting in protected places failed with a bare “Some operations were aborted”.
- **Clearer error messages** – each failed item is named with the reason (permission denied, used by another app, doesn't exist, disk full, read-only …); unknown errors show a general sentence and the technical detail under **Details**.

## [1.5.1](https://github.com/arcly-studio/dirwise/releases/tag/v1.5.1) – 2026-10-11

- **Fixed:** with Transparency on, files scrolled under the top bar and the status bar showed through almost sharp and mixed with the buttons – content no longer shows under the bars; the desktop still shows through.

## [1.5.0](https://github.com/arcly-studio/dirwise/releases/tag/v1.5.0) – 2026-10-11

- **New default look: glass** – title bar, toolbar and tabs sit on one translucent, blurred plate and the list shows through it as you scroll; the status bar, menus, context menus, command palette, tooltips and toasts are glass too, dialogs blur what is behind them. The sidebar reaches under the window buttons, with a soft gradient, grain and a grey highlight for the selected sidebar item; blue is kept for selected files. The 1.4.2 look can no longer be switched on.
- **Window transparency** – More → Appearance → **Transparency: On / Off** (default Off) and **Transparency strength: Subtle / Medium / Strong** (default Medium); picking a strength turns transparency on. The whole window is transparent – sidebar, list, top bar (title bar, toolbar, tabs) and status bar, all with the same opacity for the chosen strength – so the desktop and other windows show through the app. Content scrolling under the top bar stays blurred (glass). Also in the command palette.
- **Smoother scrolling** in long lists – hover transitions pause while scrolling.
- **Readability** – text contrast meets WCAG AA over white, green and busy wallpapers at every transparency strength.
- **Fixed:** the app stopped responding after pressing the Alt key on its own (or F10).
- **Fixed:** the colour tag palette in the context menu was too narrow; submenus are wider.

## [1.4.2](https://github.com/arcly-studio/dirwise/releases/tag/v1.4.2) – 2026-10-09

- **Drag out of the app** – drag files and folders out to File Explorer, the desktop, a browser upload, Discord or an e-mail. Copy by default, Shift moves. Drag & drop now works both ways.
- **New button** – **+ New** in the toolbar, like File Explorer: Folder, Text Document and every file type Windows offers in New (Word, Excel, ZIP …); also in the context menu (New ▸) and the command palette.
- **Rounded tabs** – each tab is a rounded chip; the active one is highlighted without blending into the content.
- **Terminals** – More → Terminal lists PowerShell 7 and Windows PowerShell separately; unavailable ones are greyed out. Shift+click Open in Terminal picks any installed terminal.
- **Names like File Explorer** – new items that collide get “(2)”, e.g. “New folder (2)”.

## [1.4.1](https://github.com/arcly-studio/dirwise/releases/tag/v1.4.1) – 2026-10-09

- **Fixed:** drag & drop from File Explorer did not work.

## [1.4.0](https://github.com/arcly-studio/dirwise/releases/tag/v1.4.0) – 2026-10-07

- **Split window** – two independent panels (Ctrl+Shift+D), Tab switches, F5 / F6 copy / move to the other panel, draggable divider with a remembered ratio.
- **Command palette** – Ctrl+K: folders, actions, tags, paths, Ctrl+Enter file search; one command registry drives shortcuts, the More menu, toolbar and palette.
- **Video and PDF thumbnails** – in Icons view and the preview column, plus duration, resolution and page count; cached locally on disk.
- **Terminal choice** – More → Terminal: Automatic, Windows Terminal, PowerShell, Command Prompt.
- **Explorer-style tabs** – tab bar always visible, content-sized tabs, **+** right after the last tab, × on hover.
- **Appearance menu** – Light · Dark · Match System (default, follows Windows live); lower title bar (32 px).
- **Czech installer** – language choice during setup.

## 1.3.0 – 2026-10-07

- **Tabs** – Ctrl+T / Ctrl+W / Ctrl+Tab / Ctrl+1…9, middle-click and *Open in New Tab*; each tab has its own history, view, sorting, selection, columns and search; reorder by dragging, drop files on a tab, restored on start (folder, view and sorting).
- **Windows clipboard** – copy / cut / paste files between the app, Explorer, Outlook and browsers (CF_HDROP).
- **Drag & drop from Explorer** – drop files from Explorer or the desktop onto a folder, a sidebar item, a tab or empty space.
- **Undo / Redo** – rename, move, copy, new item, delete (from the Recycle Bin) and tags, last 50 operations.
- **winget manifest** and an opt-out update check (one GET to the GitHub API per day, no telemetry).

## [1.2.1](https://github.com/arcly-studio/dirwise/releases/tag/v1.2.1) – 2026-10-04

- **New app icon.**

## [1.2.0](https://github.com/arcly-studio/dirwise/releases/tag/v1.2.0) – 2026-10-02

- **English UI, language switcher, localized dates, sizes and plurals** – the app follows your Windows language (English or Czech) and can be switched in More → Language / Jazyk without a restart.

## [1.1.0](https://github.com/arcly-studio/dirwise/releases/tag/v1.1.0) – 2026-10-01

- **Audit fixes** – selection and navigation logic, safer file operations, security and configuration hardening.
- **Multi-select and keyboard navigation** – Ctrl/Shift selection, arrow keys across all views, Sort, Share and Tags buttons in the toolbar.
- **Collision dialog** – paste and move ask what to do when a file with the same name already exists (replace, keep both, skip).
- **New design with shell icons** – real Windows file icons, new folder icons, image thumbnails, reworked toolbar, sidebar, views and dialogs, WCAG AA contrast in both themes.
- **Animations and virtualization** – virtualized listings with streamed directory loading, jump-free navigation, micro-interactions, smoother scrolling and `prefers-reduced-motion` support.

## [1.0.0](https://github.com/arcly-studio/dirwise/releases/tag/v1.0.0) – 2026-09-28

- First public release.
