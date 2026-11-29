<div align="center">

<img src="src-tauri/icons/128x128.png" width="96" height="96" alt="Starfold 图标">

# Starfold

**为 Windows 打造的快速、键盘友好的文件管理器 —— 分栏视图、标签页、双窗格、即时预览和 Ctrl+K。**

[English](README.md) · [Čeština](README.cs.md) · **简体中文** · [下载](https://github.com/zuaonew-ops/starfold/releases) · [问题反馈](https://github.com/zuaonew-ops/starfold/issues) · [隐私](PRIVACY.md)

[![最新版本](https://img.shields.io/github/v/release/zuaonew-ops/starfold)](https://github.com/zuaonew-ops/starfold/releases/latest)
[![下载量](https://img.shields.io/github/downloads/zuaonew-ops/starfold/total)](https://github.com/zuaonew-ops/starfold/releases)
[![许可证](https://img.shields.io/github/license/zuaonew-ops/starfold)](LICENSE)
![Windows 10/11](https://img.shields.io/badge/Windows-10%20%7C%2011-0078D4?logo=windows)

<p align="center"><a href="https://github.com/zuaonew-ops/starfold/releases/latest"><img src="docs/buttons/download.svg" alt="下载 Windows 版" height="68"></a></p>

<img src="docs/demo.gif" width="960" alt="Starfold 演示：文件在毛玻璃工具栏下滚动，打开透明模糊并调整强度">

</div>

> **Starfold 是 [Dirwise](https://github.com/arcly-studio/dirwise) 的分支**（Arcly Studio，MIT 许可）。本分支加入了简体中文界面、带访问密码的远程设备中转、远程磁盘容量条等改动。原作者与所有被借鉴的开源项目见 [CREDITS.md](CREDITS.md)。

Starfold 是一个免费、开源的 Windows 10/11 文件管理器：分栏视图、标签页、双窗格、即时预览和 Ctrl+K 命令面板。

## 为什么用 Starfold？

- **分栏视图** —— 像 Finder 的米勒列一样逐级展开，右侧带预览，适合在深目录里穿行。资源管理器没有这个。
- **键盘优先** —— Ctrl+K 打开命令面板，搜文件夹、操作和标签；空格预览。
- **一个窗口两块面板** —— 双窗格用 F5 / F6 复制和移动，不用开第二个资源管理器。
- **小而本地** —— 安装包约 5 MB（Tauri：Rust + WebView2），按用户安装、不需要管理员，无账号、无遥测。

## 功能

### 按你的方式浏览

<picture>
  <source media="(prefers-color-scheme: light)" srcset="docs/screenshots/hero-light.png">
  <img src="docs/screenshots/hero-dark.png" alt="图标视图，图片和视频缩略图，三个标签页">
</picture>

- **图标、列表、分栏**三种视图；图片、视频（带 ▶ 角标）和 PDF 有缩略图。
- **图标大小** —— 图标视图可选小 / 中 / 大（更多 → 视图 → 图标大小，或 Ctrl + 滚轮）；选中的文件显示更长的名字。
- **标签页** —— 圆角标签，各自保留历史、视图、排序和选择；可拖动排序，把文件拖到标签上即移动过去。
- **扩展名规则与资源管理器一致** —— 快捷方式（.lnk、.url）不显示扩展名，其它遵循 Windows 的「隐藏已知文件类型的扩展名」，也可在更多 → 视图 → 文件扩展名里选始终 / 从不显示。重命名时隐藏的扩展名会保留。
- **浅色与深色**跟随 Windows，或自己在更多 → 外观里选。

### 效率工具

- **文件夹大小** —— 更多 → 视图 → 文件夹大小会在后台统计当前视图里每个文件夹的体积，大小列对文件夹也生效，按大小排序比较真实总量。切换目录会取消旧扫描，超大目录达到安全上限后停止。
- **混合排序** —— 更多 → 视图 → 混合排序把文件和文件夹放在一起，像 Files 一样。
- **恢复关闭的标签** —— Ctrl+Shift+T 重新打开最后关闭的标签，连同目录、视图和排序。
- **文件哈希** —— 右键文件（或命令面板）计算 MD5、SHA-1、SHA-256，流式计算、带进度和复制按钮。
- **空白处返回上级** —— 双击列表或图标视图的空白区域回到上级目录。
- **打开方式 / 用编辑器打开** —— 工具栏按钮打开 Windows 的「打开方式」；Ctrl+Shift+E 用已安装的 VS Code、Cursor、Sublime Text、Notepad++ 或记事本打开选中的文件或文件夹。
- **粘贴截图** —— 剪贴板里有图片时按 Ctrl+V，保存为带时间戳的 PNG 到当前目录。
- **自定义快捷键** —— Ctrl+Shift+K 打开快捷键编辑器；点一条，按下新组合，冲突或保留键会被拒绝。可重置一条或全部。
- **侧栏文件夹树** —— 更多 → 视图 → 文件夹树，懒加载、跟随当前目录、点击跳转。

其中几项参考了 [Files](https://files.community)，Starfold 里的实现是独立的。

### 毛玻璃与透明

![开着模糊透明（Acrylic）的 Starfold，压在彩色壁纸上](docs/screenshots/transparency.png)

- **默认毛玻璃** —— 标题栏、工具栏和标签页在同一条半透明模糊的底板上，滚动时列表从下面透出来；菜单、命令面板和提示也是毛玻璃。
- **窗口模糊透明** —— 桌面和其它窗口像 Windows 11 的 Acrylic 一样在应用后面模糊透出，三档强度：轻微、中等、强烈。文字在浅色、深色和花哨壁纸上都保持 WCAG AA 对比度。默认关闭。
- **打开方式**：更多 → 外观 → 透明，或在 Ctrl+K 里输入「透明」。
- 需要 Windows 11 22H2 或更新，并开启「透明效果」；Windows 10 和更早的 Windows 11 不提供该选项。窗口失焦时会变成不透明，和别的 Windows 程序一样。

### 双窗格

![双窗格：左侧分栏视图，右侧列表视图](docs/screenshots/split-view.png)

- **Ctrl+Shift+D** 把窗口分成两个独立面板；Tab 切换。
- **F5 / F6** 复制或移动选中项到另一侧，像 Total Commander。
- 拖动分隔条调整比例（双击 = 1:1），比例会记住。

### 命令面板

![输入了 "dow" 的命令面板](docs/screenshots/command-palette.png)

- **Ctrl+K** 搜索文件夹（快速访问、最近、标签页、子目录）、操作和标签。
- 输入 ~ 或路径可直接跳转；**Ctrl+Enter** 在当前目录里搜文件。
- 操作会显示快捷键，常用的排前面。

### 预览

![分栏视图里的视频预览、时长和分辨率](docs/screenshots/previews.png)

- 预览栏显示缩略图，视频还有**时长和分辨率**，图片有尺寸，PDF 有页数。
- **空格** 预览图片、PDF、视频、音频、文本和源码，以及渲染后的 Markdown；←/→ 切换文件。
- 缩略图和图标缓存到本地 %LOCALAPPDATA%\dirwise。

### 日常文件操作

- **真正的 Windows 剪贴板** —— Ctrl+C / Ctrl+X / Ctrl+V 与资源管理器、Outlook 和浏览器互通。
- **双向拖放** —— 从资源管理器或桌面拖进来；拖到资源管理器、桌面、浏览器上传框、Discord 或邮件里。默认复制，按住 Shift 移动。
- **工具栏的 + 新建** —— 文件夹、文本文档，以及 Windows「新建」菜单里的所有类型（Word、Excel、ZIP……）；右键菜单（新建 ▸）和命令面板里也有。重名会自动加 (2)，和资源管理器一样。
- **终端** —— 更多 → 终端里分别列出 PowerShell 7 和 Windows PowerShell；Shift+点击「在终端中打开」可选任意已安装终端。
- **撤销 / 重做**（Ctrl+Z / Ctrl+Y）覆盖最近 50 次重命名、移动、复制、新建、删除和标签改动。
- **回收站** 在侧栏 —— 浏览已删除项（原位置、日期、大小），还原时不覆盖任何东西，可永久删除、清空回收站。
- **以管理员身份继续** —— 在受保护位置（例如 C:\ 根目录）删除、移动、粘贴、重命名和新建文件夹时会提供该选项，由 Windows 弹 UAC 确认，像资源管理器一样；应用本身从不以管理员身份运行。
- **默认文件管理器** —— 更多 → 默认文件管理器把文件夹窗口、「打开」、「浏览」和 Win+E 交给 Starfold（仅当前 Windows 账户，写 HKCU，无需 UAC）。在 Windows 11 build 26300+（KB5132061）上系统会忽略 Win+E 注册，所以 Starfold 运行时用低级钩子接管 Win+E；关闭 Starfold 会恢复资源管理器。原来的处理程序会备份，切换回去或卸载时还原；Windows 设置里不会把它列在「默认应用」下。从资源管理器打开的文件夹会从该目录开始。
- **Windows 11 标题栏** —— 左侧小图标和名字，右侧标准的最小化 / 最大化 / 关闭按钮，悬停最大化时有贴靠布局。
- **侧栏** 含快速访问（固定文件夹，右键「固定到快速访问」）、此电脑（桌面、下载、文档……）、云盘、驱动器（带用量条和回收站）、最近和标签。插入 U 盘时驱动器列表会更新。图标视图里选中时整块高亮。
- **状态栏** 显示选中项和剩余空间，例如「已选 1 / 52 · 可用 120.7 GB」。

### 远程访问

![在浏览器里打开 Starfold 网页版，正在浏览一个文件夹](docs/screenshots/remote-web.png)

- **更多 → 远程访问** 会在 Starfold 里起一个小型 HTTP 服务，向浏览器提供自适应网页（简体中文）。在另一台电脑或手机的浏览器里可以浏览共享文件夹、搜索、预览图片、文本、PDF、视频和音频，上传文件或整个文件夹，下载、新建文件夹、重命名、复制、剪切、粘贴，以及删除到回收站或永久删除。
- **默认私密** —— 服务只监听 127.0.0.1。要让局域网内其它设备访问，打开「允许局域网访问」。需要 32 位随机令牌，浏览器首次登录后会记住。
- **共享文件夹** —— 远程浏览器只能访问勾选的文件夹或磁盘；勾选磁盘会包含其中所有内容。取消勾选会立即对远程浏览器关闭。默认勾选所有本地磁盘，暴露前请先缩小范围。
- **没有云账号** —— 文件直接在浏览器和这台电脑之间传输，或走你自己搭的隧道。网页版不发起任何外部请求。
- **前面加 HTTPS** —— 内置服务只讲 HTTP。不要把端口直接暴露到公网；用带证书的反向代理（Caddy、Nginx）或隧道（frp、Tailscale），然后在对话框里填公网地址，复制的登录链接才会用对主机名。

### 远程设备（中转）

![在主窗口里打开一台远程电脑，侧栏显示它的磁盘](docs/screenshots/remote-connections.png)

- **不需要入站端口** —— 打开**远程设备**后，这台电脑通过 WebSocket 连到中转服务器，出现在使用同一中转的其它 Starfold 的设备列表里。中转把浏览器风格的 HTTP 请求转发给本机的远程访问服务。
- **获取设备列表** —— 点侧栏「远程连接」旁的 **+**，填中转地址（纯 ip 或 ip:端口，默认中转端口 10499 会自动补上），如果中转要求就填服务器密码，然后点**获取设备**。列表里还有服务器自己的只读共享盘。点一台电脑会在当前窗口打开它的根目录；侧栏设备旁的箭头展开磁盘，其它操作（标签、分栏、搜索、预览、重命名、复制、删除、上传）和本地磁盘一样。
- **限制一台电脑能看到什么** —— 右键侧栏里的设备 → **访问范围** → **所有磁盘** 或 **仅一个文件夹…**。范围记在这台电脑上。它是客户端护栏，不是远程机器上的权限；远程电脑自己的**远程访问 → 共享文件夹**勾选才是权威限制。
- **中转密码（可选，服务端）** —— 设备列表可以用一个对所有客户端生效的密码保护，在中转主机上写到 /etc/dirwise-relay.conf 的 DIRWISE_RELAY_PASSWORD=…。保存即对下一个请求生效，不用重启；没有这个键时列表仍然开放，和旧版本一样。
- **自己搭中转** —— 全新安装时地址故意留空，设备不会被发到你没选过的中转。中转是一个小型 WebSocket 隧道和注册表；放在可信局域网或 VPN 里，或放在带证书的 HTTPS 反向代理后面，并在暴露到公网前设置中转密码。源码在 [server/](server/)。
- **把中转当成可信基础设施** —— 这个版本没有端到端加密，也没有按用户区分的账号。可选密码保护的是设备列表，不是流量：中转运营者能看到设备名、设备 ID、访问令牌和未加密的文件流量；任何能连到中转并知道设备 ID 的人都能按 ID 打开它，不管客户端里设的文件夹范围。只和你信任的人、信任的服务器一起用。

## 快捷键

| 快捷键 | 操作 |
|---|---|
| Ctrl+T | 新建标签页 |
| Ctrl+W | 关闭标签页 |
| Ctrl+K | 命令面板（Ctrl+Enter = 搜文件） |
| Ctrl+Shift+D | 分成两个面板 |
| F5 / F6 | 复制 / 移动选中项到另一侧（双窗格） |
| 空格 | 预览 |
| Ctrl+Z / Ctrl+Y | 撤销 / 重做 |

<details>
<summary>全部快捷键</summary>

| 快捷键 | 操作 |
|---|---|
| ↑ ↓ ← → | 移动选择（图标视图按网格，分栏视图在列间移动） |
| Shift + 方向键 / 点击 | 扩展选择 |
| Ctrl + 点击 | 加选 / 取消选择 |
| Home / End、PgUp / PgDn | 第一个 / 最后一个，上一页 / 下一页 |
| 输入字母 | 跳到以这些字母开头的项目 |
| Enter / Ctrl+↓ | 打开选中项 |
| Backspace / Alt+← | 后退 |
| Alt+→ | 前进 |
| Alt+↑ / Ctrl+↑ | 上级目录 |
| Ctrl+L | 编辑路径 |
| Ctrl+F | 聚焦搜索框（Enter = 递归搜索，↓ = 进入结果，Esc = 清空） |
| Ctrl+C / Ctrl+X / Ctrl+V | 复制 / 剪切 / 粘贴（Windows 剪贴板） |
| Ctrl+Shift+Z | 重做 |
| Tab | 切换活动面板（双窗格） |
| Ctrl+Tab / Ctrl+Shift+Tab | 下一个 / 上一个标签页 |
| Ctrl+1 … Ctrl+9 | 跳到标签 1–8 / 最后一个 |
| Ctrl+D | 复制副本 |
| Ctrl+A | 全选（分栏视图除外） |
| Ctrl+Shift+N | 新建文件夹 |
| F2 | 重命名 |
| Delete | 移到回收站（回收站里：永久删除） |
| Shift+Delete | 永久删除（需确认） |
| Ctrl+R / F5 | 刷新（非双窗格时 F5） |
| Ctrl+Shift+. | 显示 / 隐藏隐藏文件 |
| Esc | 清空选择；关闭搜索结果；关闭菜单和对话框 |
| ← / →、Esc | 上一个 / 下一个文件，关闭（预览中） |
| Ctrl + 滚轮 | 放大 / 缩小图标（图标视图） |
| 鼠标侧键 4 / 5 | 后退 / 前进 |
| 中键点文件夹 / 标签 | 新标签页打开 / 关闭标签页 |

</details>

## 安装

1. 从[最新版本](https://github.com/zuaonew-ops/starfold/releases/latest)下载 Starfold_…_x64-setup.exe 并运行。只给当前用户安装，不需要管理员权限。
2. 安装包没有代码签名，Windows SmartScreen 会显示「Windows 已保护你的电脑」。点**更多信息** → **仍要运行**。

从 1.5.x（改名为 Starfold 之前）升级：安装程序会静默卸载旧版本（不会两份并存），设置保留。重新固定到任务栏即可。

<details>
<summary>已知限制</summary>

- 仅 Windows。
- 撤销历史只在应用运行时有效。被「替换」覆盖的文件无法恢复。
- 手机和相机（MTP）会列出，但在 Windows 资源管理器里打开。
- 递归搜索只匹配文件名，最多 500 条。
- 有标签页，但没有多窗口。
- 远程访问只有浏览器版：没有原生手机应用、没有 P2P 传输、没有自动穿透 NAT。暴露到公网需要你自己的 HTTPS 反向代理或隧道，且 Starfold 必须开着。
- 远程设备需要中转服务器和一条出站连接。中转可以要求一个全服务器通用的密码才返回设备列表；隧道本身没有按用户区分的账号，也不加加密，所以密码保护的是列表，不是流量。文件夹范围只由本客户端执行，知道设备 ID 和令牌的人可以绕过。只在可信网络里用，或在前面加上你自己的访问控制。

</details>

## 隐私

Starfold 会发起三类网络请求。它每天最多一次向 GitHub API（api.github.com/repos/zuaonew-ops/starfold/releases/latest）询问是否有新版本，有就显示一条带“更新”按钮的小横条，点击后在软件内下载并安装新版、保留设置并自动重启；也可在更多 → 检查更新里手动检查。打开**远程访问**时，Starfold 运行一个本地 HTTP 服务，你授权的浏览器可以读取和修改你共享的文件夹；停止服务或退出 Starfold 时服务停止。打开**远程设备**时，Starfold 保持一条到你填的中转地址的出站 WebSocket，中转承载同样的文件流量和设备令牌；没有默认中转，没填地址并启用前不会发送任何东西，你填的中转密码（如果有）保存在应用的本地设置里。不会向我们或任何第三方上传任何东西，也不收集遥测。完整[隐私政策](PRIVACY.md)。

## 从源码构建

需要 [Node.js](https://nodejs.org/) 20+、[Rust](https://rustup.rs/)（stable）、[Microsoft C++ Build Tools](https://visualstudio.microsoft.com/visual-cpp-build-tools/)（「使用 C++ 的桌面开发」）和 WebView2（Windows 10/11 已预装）。

```powershell
npm install
npm run tauri dev     # 开发模式运行
npm run tauri build   # 构建安装包 → src-tauri/target/release/bundle/nsis/
```

每次发版构建前先跑 `npm run version:patch`：它会把 `package.json`、`package-lock.json`、`src-tauri/Cargo.toml` 和 `Cargo.lock` 里的版本号一起加一，已安装的旧版才会认为有新版本。带自动更新的构建需要设置 `TAURI_SIGNING_PRIVATE_KEY`（私钥内容）和 `TAURI_SIGNING_PRIVATE_KEY_PASSWORD`，再用 `npm run make:latest` 在签名安装包旁生成 `latest.json`。

## 参与

问题和拉取请求欢迎发到 [Issues](https://github.com/zuaonew-ops/starfold/issues)。提交 PR 前请跑 npm run build，并在 src-tauri 里跑 cargo clippy -- -D warnings 和 cargo test。界面文案走 src/i18n/ 下的词典（英语和简体中文是核心）。

**更多语言是插件**：每种语言一个独立插件、一个独立仓库，不编译进主程序。例如捷克语：[zuaonew-ops/starfold-lang-cs](https://github.com/zuaonew-ops/starfold-lang-cs)（只有一个 lang-cs.js，装进插件对话框即可，见 [插件文档](docs/plugins.md)）。想做新语言就照它的结构复制一份：registerLocale({ code, name, messages })，键和 src/i18n/en.ts 一一对应。

Starfold 在 AI（Claude Code）协助下开发。作者负责设计、测试并审阅每个版本。

版本说明见 [CHANGELOG.md](CHANGELOG.md)。

## 用到的开源项目

Starfold 只是包在别人大量工作外面的一层薄壳。主要项目（各自遵循自己的许可证）：

| 项目 | 用途 |
| --- | --- |
| [Tauri 2](https://tauri.app) | 原生窗口、WebView 宿主、IPC 和打包 |
| [React 19](https://react.dev) + [TypeScript](https://www.typescriptlang.org) | 整个界面 |
| [Vite](https://vite.dev) + [Tailwind CSS 4](https://tailwindcss.com) | 构建管线和样式 |
| [lucide](https://lucide.dev) | 界面里的所有图标 |
| [TanStack Virtual](https://tanstack.com/virtual) | 虚拟化文件列表 |
| [marked](https://marked.js.org) + [DOMPurify](https://github.com/cure53/DOMPurify) | 安全的 Markdown 预览 |
| [Inter](https://rsms.me/inter/) | 界面字体，经 [Fontsource](https://fontsource.org) 打包 |
| [tokio](https://tokio.rs)、[axum](https://github.com/tokio-rs/axum)、[reqwest](https://github.com/seanmonstar/reqwest) | 本地 HTTP 服务、远程文件夹客户端 |
| [tokio-tungstenite](https://github.com/snapview/tokio-tungstenite) | 中转 WebSocket 客户端 |
| [notify](https://github.com/notify-rs/notify) | 目录监视 |
| [walkdir](https://github.com/BurntSushi/walkdir)、[trash](https://github.com/Byron/trash-rs)、[opener](https://github.com/Seeker14491/opener)、[dirs](https://github.com/dirs-dev/dirs-rs) | 遍历目录、回收站、打开文件、已知文件夹 |
| [encoding_rs](https://github.com/hsivonen/encoding_rs) + [chardetng](https://github.com/hsivonen/chardetng) | 非 UTF-8 文本预览 |
| [NSIS](https://nsis.sourceforge.io) + [Microsoft WebView2](https://developer.microsoft.com/microsoft-edge/webview2/) | Windows 安装程序和渲染器 |

[server/](server/) 里的中转和共享盘服务是 Python 3（标准库加 [websockets](https://github.com/python-websockets/websockets)），跑在 [nginx](https://nginx.org) 和 [systemd](https://systemd.io) 后面。

每个依赖、许可证和它在这里做什么，见 [CREDITS.md](CREDITS.md)。Starfold 本身是 Arcly Studio 的 [Dirwise](https://github.com/arcly-studio/dirwise) 分支，MIT 许可。

## 许可证

[MIT](LICENSE)
