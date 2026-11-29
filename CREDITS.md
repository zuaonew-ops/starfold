# Credits

Starfold is a fork of [Dirwise](https://github.com/arcly-studio/dirwise) by Arcly Studio (MIT). The upstream project and everyone whose work it builds on deserve the credit; this fork adds a Simplified Chinese UI, a password-protected relay, remote drive capacity bars and a few other changes.

Everything below is third-party open source used to build and ship Starfold, with the licence each project is distributed under. Versions are the ones in `package.json` / `Cargo.toml` at the time of the 1.0.0 release. If a licence ever changes upstream, the upstream project's own licence file wins.

中文说明：Starfold 是 Dirwise（Arcly Studio，MIT）的 fork。下面列出本项目用到的主要开源项目、它们的许可证和用途；完整列表随依赖清单一同更新，以上游项目自己的 LICENSE 为准。

## Desktop runtime (Rust)

| Crate | Licence | Used for |
| --- | --- | --- |
| [tauri](https://github.com/tauri-apps/tauri) | Apache-2.0 OR MIT | native window, WebView host, IPC, asset protocol |
| [tauri-plugin-store](https://github.com/tauri-apps/plugins-workspace) | Apache-2.0 OR MIT | `settings.json` persistence |
| [tauri-plugin-clipboard-manager](https://github.com/tauri-apps/plugins-workspace) | Apache-2.0 OR MIT | pasting screenshots and text |
| [tauri-build](https://github.com/tauri-apps/tauri) | Apache-2.0 OR MIT | build script, Windows resources and manifest |
| [tokio](https://github.com/tokio-rs/tokio) | MIT | async runtime for the local server and relay client |
| [axum](https://github.com/tokio-rs/axum) | MIT | HTTP server behind Remote access |
| [reqwest](https://github.com/seanmonstar/reqwest) | MIT OR Apache-2.0 | HTTP client for remote folders |
| [tokio-tungstenite](https://github.com/snapview/tokio-tungstenite) | MIT | relay WebSocket client |
| [tokio-util](https://github.com/tokio-rs/tokio) | MIT | stream adapters |
| [http-body-util](https://github.com/hyperium/http-body) | MIT | request/response bodies |
| [futures-util](https://github.com/rust-lang/futures-rs) | MIT OR Apache-2.0 | stream combinators |
| [serde](https://github.com/serde-rs/serde) / [serde_json](https://github.com/serde-rs/json) | MIT OR Apache-2.0 | settings and API payloads |
| [notify](https://github.com/notify-rs/notify) | CC0-1.0 | watching open folders |
| [walkdir](https://github.com/BurntSushi/walkdir) | Unlicense/MIT | recursive folder size, search, copy |
| [trash](https://github.com/Byron/trash-rs) | MIT | Recycle Bin |
| [opener](https://github.com/Seeker14491/opener) | MIT OR Apache-2.0 | opening files and folders in other apps |
| [dirs](https://github.com/dirs-dev/dirs-rs) | MIT OR Apache-2.0 | known folders (Desktop, Downloads, …) |
| [png](https://github.com/image-rs/image-png) | MIT OR Apache-2.0 | shell icon bitmaps for the preview column |
| [base64](https://github.com/marshallpierce/rust-base64) | MIT OR Apache-2.0 | inline data URLs |
| [encoding_rs](https://github.com/hsivonen/encoding_rs) / [chardetng](https://github.com/hsivonen/chardetng) | (Apache-2.0 OR MIT) AND BSD-3-Clause / Apache-2.0 OR MIT | decoding and guessing the encoding of text previews |
| [mime_guess](https://github.com/abonander/mime_guess) | MIT | content types for previews and downloads |
| [percent-encoding](https://github.com/servo/rust-url) | MIT OR Apache-2.0 | URLs for remote files |
| [getrandom](https://github.com/rust-random/getrandom) | MIT OR Apache-2.0 | access tokens |
| [windows](https://github.com/microsoft/windows-rs) / [windows-core](https://github.com/microsoft/windows-rs) | MIT OR Apache-2.0 | Win32 APIs (shell, drag and drop, DWM, GDI) |
| [webview2-com](https://github.com/wravery/webview2-rs) | MIT | dropped-file paths from Explorer |

## Frontend

| Package | Licence | Used for |
| --- | --- | --- |
| [React](https://github.com/facebook/react) + [React DOM](https://github.com/facebook/react) | MIT | the whole interface |
| [TypeScript](https://github.com/microsoft/TypeScript) | Apache-2.0 | type checking and build |
| [Vite](https://github.com/vitejs/vite) + [@vitejs/plugin-react](https://github.com/vitejs/vite-plugin-react) | MIT | dev server and production build |
| [Tailwind CSS](https://github.com/tailwindlabs/tailwindcss) + [@tailwindcss/vite](https://github.com/tailwindlabs/tailwindcss) | MIT | styling |
| [lucide-react](https://github.com/lucide-icons/lucide) | ISC | every icon in the UI |
| [@tanstack/react-virtual](https://github.com/TanStack/virtual) | MIT | virtualised file lists |
| [marked](https://github.com/markedjs/marked) | MIT | Markdown preview |
| [DOMPurify](https://github.com/cure53/DOMPurify) | MPL-2.0 OR Apache-2.0 | sanitising rendered Markdown |
| [@fontsource/inter](https://github.com/fontsource/fontsource) (Inter by Rasmus Andersson) | OFL-1.1 | bundled UI font |
| [opentype.js](https://github.com/opentypejs/opentype.js) | MIT | icon font generation at build time (dev dependency) |

## Build and packaging

| Project | Licence | Used for |
| --- | --- | --- |
| [@tauri-apps/cli](https://github.com/tauri-apps/tauri) | Apache-2.0 OR MIT | `npm run tauri build` |
| [NSIS](https://nsis.sourceforge.io) | zlib | the Windows installer produced by Tauri |
| [Microsoft Edge WebView2](https://developer.microsoft.com/microsoft-edge/webview2/) | Microsoft software licence (part of Windows) | rendering the window |
| [Rust toolchain](https://www.rust-lang.org) (`rustc`, `cargo`) | Apache-2.0 OR MIT | compiling the backend |

## Server side (`server/`)

| Project | Licence | Used for |
| --- | --- | --- |
| [Python 3](https://www.python.org) | PSF-2.0 | `relay.py` and `share_server.py` (stdlib: `http.server`, `threading`, `hmac`, `hashlib`, `json`) |
| [websockets](https://github.com/python-websockets/websockets) | BSD-3-Clause | relay WebSocket endpoint and agent connections |
| [nginx](https://nginx.org) | BSD-2-Clause | TLS termination and reverse proxy for `/relay/`, `/d/` and `/share/` |
| [systemd](https://systemd.io) | LGPL-2.1-or-later | service units |

## GitHub handles of the projects used

Where a project is maintained by an organisation on GitHub, its handle is listed here so it is easy to find and star the work Starfold is built on:

- Tauri, `tauri-plugin-store`, `tauri-plugin-clipboard-manager`, `tauri-build` — [@tauri-apps](https://github.com/tauri-apps)
- React, React DOM — [@facebook](https://github.com/facebook)
- TypeScript — [@microsoft](https://github.com/microsoft/TypeScript)
- Vite — [@vitejs](https://github.com/vitejs)
- Tailwind CSS — [@tailwindlabs](https://github.com/tailwindlabs)
- lucide icons — [@lucide-icons](https://github.com/lucide-icons)
- TanStack Virtual — [@TanStack](https://github.com/TanStack)
- marked — [@markedjs](https://github.com/markedjs)
- DOMPurify — [@cure53](https://github.com/cure53)
- Inter typeface — [@rsms](https://github.com/rsms/inter); Fontsource — [@fontsource](https://github.com/fontsource)
- opentype.js — [@opentypejs](https://github.com/opentypejs)
- tokio, axum, tokio-util — [@tokio-rs](https://github.com/tokio-rs)
- serde, serde_json — [@serde-rs](https://github.com/serde-rs)
- reqwest — [@seanmonstar](https://github.com/seanmonstar)
- tokio-tungstenite — [@snapview](https://github.com/snapview)
- http-body-util — [@hyperium](https://github.com/hyperium)
- futures-util — [@rust-lang](https://github.com/rust-lang/futures-rs)
- notify — [@notify-rs](https://github.com/notify-rs)
- walkdir — [@BurntSushi](https://github.com/BurntSushi)
- trash-rs — [@Byron](https://github.com/Byron)
- encoding_rs, chardetng — [@hsivonen](https://github.com/hsivonen)
- windows-rs, WebView2 — [@microsoft](https://github.com/microsoft)
- webview2-rs — [@wravery](https://github.com/wravery)
- NSIS installer — [@kichik](https://github.com/kichik/nsis)
- websockets (Python) — [@python-websockets](https://github.com/python-websockets)
- Dirwise, the upstream this fork is based on — [@arcly-studio](https://github.com/arcly-studio)

These are links, not `@` notifications: nobody gets pinged by this file.

## Attribution notes

- Starfold is not affiliated with Arcly Studio. Dirwise's MIT licence and copyright notice are kept in [LICENSE](LICENSE) and apply to the parts inherited from it.
- Names and logos of third-party projects belong to their owners and are used here only to describe what the code depends on.
- The share server's browser UI is original to this project; it does not bundle any third-party frontend framework.
