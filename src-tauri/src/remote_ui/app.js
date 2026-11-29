(() => {
  "use strict";

  const $ = (id) => document.getElementById(id);
  const el = (tag, cls, text) => {
    const node = document.createElement(tag);
    if (cls) node.className = cls;
    if (text != null) node.textContent = text;
    return node;
  };

  const ui = {
    login: $("login"),
    token: $("token"),
    loginBtn: $("loginBtn"),
    loginError: $("loginError"),
    loginVersion: $("loginVersion"),
    app: $("app"),
    menuBtn: $("menuBtn"),
    searchInput: $("searchInput"),
    searchClear: $("searchClear"),
    uploadBtn: $("uploadBtn"),
    viewBtn: $("viewBtn"),
    moreBtn: $("moreBtn"),
    sidebar: $("sidebar"),
    sideClose: $("sideClose"),
    scrim: $("scrim"),
    roots: $("roots"),
    hiddenBtn: $("hiddenBtn"),
    hiddenLabel: $("hiddenLabel"),
    logoutBtn: $("logoutBtn"),
    serverInfo: $("serverInfo"),
    backBtn: $("backBtn"),
    forwardBtn: $("forwardBtn"),
    upBtn: $("upBtn"),
    refreshBtn: $("refreshBtn"),
    crumbs: $("crumbs"),
    newFolderBtn: $("newFolderBtn"),
    listArea: $("listArea"),
    listing: $("listing"),
    dropHint: $("dropHint"),
    countInfo: $("countInfo"),
    selectionInfo: $("selectionInfo"),
    connInfo: $("connInfo"),
    preview: $("preview"),
    previewTitle: $("previewTitle"),
    previewSub: $("previewSub"),
    previewPrev: $("previewPrev"),
    previewNext: $("previewNext"),
    previewDownload: $("previewDownload"),
    previewClose: $("previewClose"),
    previewBody: $("previewBody"),
    previewFoot: $("previewFoot"),
    dialog: $("dialog"),
    dialogTitle: $("dialogTitle"),
    dialogBody: $("dialogBody"),
    dialogActions: $("dialogActions"),
    menu: $("menu"),
    uploads: $("uploads"),
    uploadSummary: $("uploadSummary"),
    uploadList: $("uploadList"),
    uploadsClose: $("uploadsClose"),
    dropOverlay: $("dropOverlay"),
    toasts: $("toasts"),
    fileInput: $("fileInput"),
    folderInput: $("folderInput"),
  };

  const state = {
    token: localStorage.getItem("dw-token") || "",
    local: false,
    status: null,
    path: "",
    name: "",
    parent: null,
    crumbs: [],
    entries: [],
    loading: false,
    error: null,
    loadSeq: 0,
    searchMode: false,
    searchQuery: "",
    searchTruncated: false,
    searchTimer: 0,
    view: localStorage.getItem("dw-view") === "grid" ? "grid" : "list",
    hidden: localStorage.getItem("dw-hidden") === "1",
    mixed: localStorage.getItem("dw-mixed") === "1",
    sort: localStorage.getItem("dw-sort") || "name",
    sortAsc: localStorage.getItem("dw-sort-asc") !== "0",
    selected: new Set(),
    lastIndex: -1,
    history: [],
    hindex: -1,
    clipboard: null,
    previewIndex: -1,
    previewSeq: 0,
    dialogFinish: null,
    dialogPrimary: null,
    uploads: [],
    uploadSeq: 0,
    dragDepth: 0,
    menuOpen: false,
    polling: 0,
  };

  const QUICK_LABEL = {
    home: "主目录",
    desktop: "桌面",
    documents: "文档",
    downloads: "下载",
    pictures: "图片",
    music: "音乐",
    videos: "视频",
  };
  const GROUP_LABEL = { quick: "快速访问", drives: "此电脑", custom: "共享的文件夹" };

  const FOLDER_ICON = '<svg viewBox="0 0 24 24" fill="currentColor" stroke="none"><path d="M3.1 6.4c0-.9.7-1.6 1.6-1.6h4.1c.5 0 1 .2 1.3.6l1.6 1.7h7.5c.9 0 1.6.7 1.6 1.6v8.9c0 .9-.7 1.6-1.6 1.6H4.7c-.9 0-1.6-.7-1.6-1.6V6.4Z" opacity=".92"/><path d="M3.1 8.6h17.7" opacity=".25" stroke="rgba(0,0,0,.35)" stroke-width=".8"/></svg>';
  const FILE_ICON = '<svg viewBox="0 0 24 24"><path d="M6.2 3.4h7l4.6 4.6v12.6H6.2z"/><path d="M13.2 3.4v4.6h4.6"/></svg>';
  const IMAGE_ICON = '<svg viewBox="0 0 24 24"><path d="M6.2 3.4h7l4.6 4.6v12.6H6.2z"/><path d="M13.2 3.4v4.6h4.6"/><circle cx="9.9" cy="12.4" r="1.2"/><path d="m7.4 18 3-3.2 2.1 2 1.7-1.6 2.6 2.8"/></svg>';
  const VIDEO_ICON = '<svg viewBox="0 0 24 24"><path d="M6.2 3.4h7l4.6 4.6v12.6H6.2z"/><path d="M13.2 3.4v4.6h4.6"/><path d="m10 11 5 3-5 3z" fill="currentColor" stroke="none"/></svg>';
  const AUDIO_ICON = '<svg viewBox="0 0 24 24"><path d="M6.2 3.4h7l4.6 4.6v12.6H6.2z"/><path d="M13.2 3.4v4.6h4.6"/><path d="M10 17.5v-6l5-1v5.2"/><circle cx="8.7" cy="17.6" r="1.4"/><circle cx="13.7" cy="15.7" r="1.4"/></svg>';
  const PDF_ICON = '<svg viewBox="0 0 24 24"><path d="M6.2 3.4h7l4.6 4.6v12.6H6.2z"/><path d="M13.2 3.4v4.6h4.6"/><path d="M8.7 17.5v-4.2h1.1a1.2 1.2 0 0 1 0 2.4H8.7m4.1-2.4h1.5a1.4 1.4 0 0 1 0 2.8h-1.5z"/></svg>';
  const DOC_ICON = '<svg viewBox="0 0 24 24"><path d="M6.2 3.4h7l4.6 4.6v12.6H6.2z"/><path d="M13.2 3.4v4.6h4.6"/><path d="M8.7 11h5.4M8.7 13.7h6.6M8.7 16.4h4.2"/></svg>';
  const SHEET_ICON = '<svg viewBox="0 0 24 24"><path d="M6.2 3.4h7l4.6 4.6v12.6H6.2z"/><path d="M13.2 3.4v4.6h4.6"/><path d="M8.8 11h6.4v5.6H8.8zM8.8 13.8h6.4M11.8 11v5.6"/></svg>';
  const CODE_ICON = '<svg viewBox="0 0 24 24"><path d="M6.2 3.4h7l4.6 4.6v12.6H6.2z"/><path d="M13.2 3.4v4.6h4.6"/><path d="m10 11.5-2 2 2 2m3.5-4 2 2-2 2"/></svg>';
  const ZIP_ICON = '<svg viewBox="0 0 24 24"><path d="M6.2 3.4h7l4.6 4.6v12.6H6.2z"/><path d="M13.2 3.4v4.6h4.6"/><path d="M10 3.8h1.2v1.4H10zm1.2 1.4h1.2V7h-1.2zm-1.2 2h1.2v1.4H10zm1.2 1.4h1.2v1.4h-1.2z"/><path d="M10 10h1.2v3.8h-1.2z"/></svg>';
  const TEXT_ICON = '<svg viewBox="0 0 24 24"><path d="M6.2 3.4h7l4.6 4.6v12.6H6.2z"/><path d="M13.2 3.4v4.6h4.6"/><path d="M8.7 11h6.6M8.7 13.7h6.6M8.7 16.4h4.2"/></svg>';

  const HOME_ICON = '<svg viewBox="0 0 24 24"><path d="m4 10 8-6.5 8 6.5"/><path d="M6.3 9v10h11.4V9"/><path d="M10 19v-6h4v6"/></svg>';
  const DESKTOP_ICON = '<svg viewBox="0 0 24 24"><rect x="3.4" y="4.5" width="17.2" height="11.4" rx="1.4"/><path d="M9 20h6m-3-4v4"/></svg>';
  const DOC_ICON_ROOT = '<svg viewBox="0 0 24 24"><path d="M6.5 3.5h7l4 4V20.5h-11z"/><path d="M13.5 3.5v4h4"/><path d="M9 11h6M9 13.5h6M9 16h4"/></svg>';
  const DOWNLOAD_ICON = '<svg viewBox="0 0 24 24"><path d="M12 4v11m0 0-4-4m4 4 4-4"/><path d="M4.5 18.5v1h15v-1"/></svg>';
  const PICTURE_ICON = '<svg viewBox="0 0 24 24"><rect x="3.5" y="4.5" width="17" height="15" rx="1.5"/><circle cx="9" cy="9.5" r="1.4"/><path d="m5 17 4.5-4.6 3 2.8 2.4-2.3L19 16.5"/></svg>';
  const MUSIC_ICON = '<svg viewBox="0 0 24 24"><path d="M9.5 18V7.2l9-2v9.4"/><circle cx="7.2" cy="18.3" r="2.3"/><circle cx="16.2" cy="14.9" r="2.3"/></svg>';
  const VIDEO_ROOT_ICON = '<svg viewBox="0 0 24 24"><rect x="3.5" y="5" width="13" height="14" rx="1.5"/><path d="m16.5 10 4-2.2v8.4l-4-2.2z"/></svg>';
  const DRIVE_ICON = '<svg viewBox="0 0 24 24"><rect x="3.5" y="6" width="17" height="12" rx="2"/><path d="M3.5 13h17"/><circle cx="17.2" cy="15.4" r=".9" fill="currentColor" stroke="none"/></svg>';
  const CUSTOM_ICON = '<svg viewBox="0 0 24 24"><path d="M3.5 7h5.4l1.8 2h9.8v9.5H3.5z"/><path d="M3.5 11h17"/></svg>';

  const IMAGE_EXT = new Set(["png", "jpg", "jpeg", "gif", "webp", "bmp", "svg", "ico", "avif", "heic", "jfif"]);
  const VIDEO_EXT = new Set(["mp4", "webm", "ogv", "mov", "m4v", "mkv", "avi"]);
  const AUDIO_EXT = new Set(["mp3", "wav", "ogg", "flac", "m4a", "aac", "opus", "wma"]);
  const PDF_EXT = new Set(["pdf"]);
  const DOC_EXT = new Set(["doc", "docx", "odt", "rtf", "pages"]);
  const SHEET_EXT = new Set(["xls", "xlsx", "csv", "ods", "numbers"]);
  const ZIP_EXT = new Set(["zip", "rar", "7z", "tar", "gz", "bz2", "xz", "zst", "iso"]);
  const CODE_EXT = new Set(["js", "mjs", "cjs", "ts", "tsx", "jsx", "rs", "cs", "c", "h", "cpp", "hpp", "java", "kt", "py", "go", "rb", "php", "swift", "dart", "lua", "sh", "bash", "zsh", "ps1", "bat", "cmd", "json", "toml", "yaml", "yml", "xml", "html", "htm", "css", "scss", "sass", "less", "vue", "svelte", "sql", "ini", "conf", "cfg", "gradle", "make", "mk"]);
  const TEXT_EXT = new Set(["txt", "md", "markdown", "log", "nfo", "readme", "rst", "tex", "srt", "vtt", "env", "gitignore", "editorconfig", "properties"]);

  const collator = new Intl.Collator("zh-CN", { numeric: true, sensitivity: "base" });
  const dateFmt = new Intl.DateTimeFormat("zh-CN", {
    year: "numeric", month: "2-digit", day: "2-digit", hour: "2-digit", minute: "2-digit",
  });

  function extOf(name) {
    const i = name.lastIndexOf(".");
    return i > 0 ? name.slice(i + 1).toLowerCase() : "";
  }

  function category(entry) {
    if (entry.is_dir) return "folder";
    const ext = entry.extension ? entry.extension.toLowerCase() : extOf(entry.name);
    if (IMAGE_EXT.has(ext)) return "image";
    if (VIDEO_EXT.has(ext)) return "video";
    if (AUDIO_EXT.has(ext)) return "audio";
    if (PDF_EXT.has(ext)) return "pdf";
    if (DOC_EXT.has(ext)) return "doc";
    if (SHEET_EXT.has(ext)) return "sheet";
    if (ZIP_EXT.has(ext)) return "archive";
    if (CODE_EXT.has(ext)) return "code";
    if (TEXT_EXT.has(ext)) return "text";
    return "file";
  }

  const CATEGORY_ICON = {
    folder: FOLDER_ICON, file: FILE_ICON, image: IMAGE_ICON, video: VIDEO_ICON,
    audio: AUDIO_ICON, pdf: PDF_ICON, doc: DOC_ICON, sheet: SHEET_ICON,
    archive: ZIP_ICON, code: CODE_ICON, text: TEXT_ICON,
  };
  const CATEGORY_COLOR = {
    folder: "#76a7ff", file: "#8d96a5", image: "#56c596", video: "#b184f5",
    audio: "#f0a45f", pdf: "#ef6b70", doc: "#65a3f7", sheet: "#4fc08a",
    archive: "#dab55d", code: "#58c9d4", text: "#a3adbb",
  };

  function iconFor(entry) {
    return CATEGORY_ICON[category(entry)] || FILE_ICON;
  }

  function fmtSize(bytes) {
    if (bytes == null || Number.isNaN(bytes)) return "";
    if (bytes < 1024) return Math.round(bytes) + " B";
    let value = bytes;
    let unit = 0;
    const units = ["B", "KB", "MB", "GB", "TB"];
    while (value >= 1024 && unit < units.length - 1) {
      value /= 1024;
      unit += 1;
    }
    return value.toLocaleString("zh-CN", { maximumFractionDigits: 1 }) + " " + units[unit];
  }

  function fmtDate(seconds) {
    if (!seconds) return "";
    return dateFmt.format(new Date(seconds * 1000));
  }

  function fmtCount(n) {
    return n.toLocaleString("zh-CN");
  }

  function totalSize(entries) {
    return entries.reduce((sum, entry) => sum + (entry.is_dir ? 0 : entry.size || 0), 0);
  }

  function enc(value) {
    return encodeURIComponent(value);
  }

  function normPath(path) {
    return (path || "").replace(/\\+$/, "").toLowerCase();
  }

  function isInside(path, root) {
    const p = normPath(path);
    const r = normPath(root);
    return p === r || p.startsWith(r + "\\");
  }

  function isMobile() {
    return window.matchMedia("(max-width: 860px)").matches;
  }

  function toast(message, kind, ttl) {
    const box = el("div", "toast" + (kind ? " " + kind : ""));
    box.textContent = message;
    ui.toasts.appendChild(box);
    const remove = () => {
      if (!box.isConnected) return;
      box.classList.add("out");
      setTimeout(() => box.remove(), 220);
    };
    box.addEventListener("click", remove);
    setTimeout(remove, ttl || (kind === "error" ? 6500 : 3800));
  }

  class ApiError extends Error {
    constructor(message, status, data) {
      super(message);
      this.name = "ApiError";
      this.status = status;
      this.data = data || {};
    }
  }

  async function readBody(response) {
    const type = response.headers.get("content-type") || "";
    if (type.includes("application/json")) {
      try { return await response.json(); } catch { return null; }
    }
    try { return await response.text(); } catch { return null; }
  }

  async function api(url, options) {
    const opts = Object.assign({ credentials: "same-origin" }, options || {});
    const headers = new Headers(opts.headers || {});
    if (state.token) headers.set("X-Dirwise-Token", state.token);
    if (typeof opts.body === "string" && !headers.has("Content-Type")) {
      headers.set("Content-Type", "application/json");
    }
    opts.headers = headers;
    const response = await fetch(url, opts);
    if (response.status === 401) {
      logoutLocal("登录已过期，请重新输入访问令牌。");
      throw new ApiError("未授权", 401, null);
    }
    if (!response.ok) {
      const data = await readBody(response);
      let message = "请求失败（HTTP " + response.status + "）";
      if (data && typeof data === "object" && data.error) message = data.error;
      else if (typeof data === "string" && data.trim()) message = data.trim().slice(0, 400);
      throw new ApiError(message, response.status, data);
    }
    if (opts.raw) return response;
    return await readBody(response);
  }

  function errorText(error) {
    if (!error) return "未知错误";
    if (error instanceof ApiError) return error.message;
    if (error.message) return error.message;
    return String(error);
  }

  function setBusy(button, busy, label) {
    if (!button) return;
    if (busy) {
      if (!button.dataset.label) button.dataset.label = button.textContent;
      button.disabled = true;
      button.textContent = label || "请稍候…";
    } else {
      button.disabled = false;
      button.textContent = button.dataset.label || button.textContent;
      delete button.dataset.label;
    }
  }

  function rememberView() {
    localStorage.setItem("dw-view", state.view);
    localStorage.setItem("dw-hidden", state.hidden ? "1" : "0");
    localStorage.setItem("dw-mixed", state.mixed ? "1" : "0");
    localStorage.setItem("dw-sort", state.sort);
    localStorage.setItem("dw-sort-asc", state.sortAsc ? "1" : "0");
  }

  /* ------------------------------- auth ---------------------------------- */

  function showLogin(message) {
    ui.app.hidden = true;
    ui.login.hidden = false;
    ui.loginError.hidden = !message;
    ui.loginError.textContent = message || "";
    ui.token.focus();
    ui.token.select();
  }

  function logoutLocal(message) {
    state.token = "";
    state.status = null;
    state.clipboard = null;
    state.selected.clear();
    localStorage.removeItem("dw-token");
    closeMenu();
    closePreview();
    closeDialog(null);
    showLogin(message);
  }

  async function doLogin(rawToken) {
    const token = (rawToken || "").trim();
    if (!token) throw new Error("请先输入访问令牌。");
    const response = await fetch("api/login", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify({ token }),
      credentials: "same-origin",
    });
    const data = await readBody(response);
    if (!response.ok) {
      throw new Error((data && data.error) || "访问令牌不正确。");
    }
    state.token = token;
    localStorage.setItem("dw-token", token);
    await enterApp();
  }

  async function enterApp() {
    const status = await api("api/status");
    state.status = status;
    ui.login.hidden = true;
    ui.app.hidden = false;
    // 本机打开不需要令牌，也就没有"退出登录"可做。
    ui.logoutBtn.hidden = state.local && !state.token;
    if (!status.running) {
      logoutLocal(status.error || "远程访问服务没有运行。请在电脑上重新开启。");
      throw new Error("远程访问服务没有运行。");
    }
    if (!status.roots || !status.roots.some((root) => root.enabled && !root.missing)) {
      logoutLocal("还没有共享任何文件夹。请在电脑上的远程访问设置里选择共享位置。");
      throw new Error("没有共享位置。");
    }
    renderRoots();
    renderServerInfo();
    const params = new URLSearchParams(location.search);
    const requested = params.get("path") || "";
    const roots = status.roots.filter((root) => root.enabled && !root.missing);
    const home = roots.find((root) => root.kind === "home");
    const start = requested || (home ? home.path : roots[0].path);
    await navigate(start, { replaceHistory: true });
    startPolling();
  }

  function startPolling() {
    clearInterval(state.polling);
    state.polling = setInterval(async () => {
      if ((!state.token && !state.local) || ui.app.hidden) return;
      try {
        const status = await api("api/status");
        state.status = status;
        renderServerInfo();
        renderStatus();
      } catch (error) {
        if (error && error.status === 401) return;
        ui.connInfo.textContent = "连接中断";
        ui.connInfo.classList.add("offline");
      }
    }, 30000);
  }

  /* ------------------------------- sidebar -------------------------------- */

  function rootLabel(root) {
    if (root.kind === "drive") {
      return (root.letter ? root.letter + ":" : root.path) + (root.label ? " " + root.label : "");
    }
    if (QUICK_LABEL[root.kind]) return QUICK_LABEL[root.kind];
    if (root.kind === "custom") return root.label || root.path.split("\\").filter(Boolean).pop() || root.path;
    return root.label || root.path;
  }

  function rootIcon(root) {
    switch (root.kind) {
      case "home": return HOME_ICON;
      case "desktop": return DESKTOP_ICON;
      case "documents": return DOC_ICON_ROOT;
      case "downloads": return DOWNLOAD_ICON;
      case "pictures": return PICTURE_ICON;
      case "music": return MUSIC_ICON;
      case "videos": return VIDEO_ROOT_ICON;
      case "drive": return DRIVE_ICON;
      default: return CUSTOM_ICON;
    }
  }

  function rootGroup(root) {
    if (root.kind === "drive") return "drives";
    if (root.kind === "custom") return "custom";
    return "quick";
  }

  function renderRoots() {
    ui.roots.replaceChildren();
    if (!state.status) return;
    const roots = (state.status.roots || []).filter((root) => root.enabled && !root.missing);
    const groups = { quick: [], drives: [], custom: [] };
    roots.forEach((root) => groups[rootGroup(root)].push(root));
    const activeRoot = roots
      .filter((root) => isInside(state.path, root.path))
      .sort((a, b) => b.path.length - a.path.length)[0];

    ["quick", "drives", "custom"].forEach((key) => {
      const list = groups[key];
      if (!list.length) return;
      const group = el("div", "side-group");
      group.appendChild(el("div", "side-title", GROUP_LABEL[key]));
      list.forEach((root) => {
        const button = el("button", "root-item" + (root.kind === "drive" ? " drive" : "") + (activeRoot && activeRoot.path === root.path ? " active" : ""));
        button.title = root.path;
        const icon = el("span", "root-icon");
        icon.innerHTML = rootIcon(root);
        const text = el("span", "root-text");
        text.appendChild(el("span", "label", rootLabel(root)));
        if (root.kind === "drive" && root.total_bytes > 0) {
          text.appendChild(el("span", "sub", fmtSize(root.free_bytes) + " 可用，共 " + fmtSize(root.total_bytes)));
        }
        button.append(icon, text);
        if (root.kind === "drive" && root.total_bytes > 0) {
          const bar = el("span", "drive-bar");
          const fill = el("i");
          const used = Math.round(((root.total_bytes - root.free_bytes) / root.total_bytes) * 100);
          fill.style.width = Math.max(0, Math.min(100, used)) + "%";
          bar.appendChild(fill);
          button.appendChild(bar);
        }
        button.addEventListener("click", () => {
          closeSidebar();
          if (root.path !== state.path) navigate(root.path);
        });
        group.appendChild(button);
      });
      ui.roots.appendChild(group);
    });
    ui.hiddenLabel.textContent = state.hidden ? "隐藏隐藏文件" : "显示隐藏文件";
  }

  function renderServerInfo() {
    if (!state.status) return;
    const running = state.status.running;
    const relayed = /^\/d\/[a-z0-9-]+\//.test(location.pathname);
    const mode = relayed ? "服务器中转" : state.status.allow_lan ? "局域网" : "仅本机";
    const host = location.host;
    ui.serverInfo.textContent = (running ? "服务运行中 · " : "服务已停止 · ") + mode + " · " + host;
    ui.serverInfo.title = (state.status.public_url || "") + (state.status.error ? "\n" + state.status.error : "");
  }

  function closeSidebar() {
    ui.sidebar.classList.remove("open");
    ui.scrim.hidden = true;
  }

  function openSidebar() {
    ui.sidebar.classList.add("open");
    ui.scrim.hidden = false;
  }

  /* ----------------------------- navigation ------------------------------ */

  async function navigate(path, options) {
    if (!path) return;
    const opts = options || {};
    if (!opts.keepSearch) {
      state.searchMode = false;
      state.searchQuery = "";
      state.searchTruncated = false;
      ui.searchInput.value = "";
      ui.searchClear.hidden = true;
    }
    const seq = ++state.loadSeq;
    state.loading = true;
    state.error = null;
    closeMenu();
    closePreview();
    clearSelection();
    renderListing();
    renderStatus();
    try {
      const data = await api("api/list?path=" + enc(path) + "&hidden=" + (state.hidden ? "1" : "0"));
      if (seq !== state.loadSeq) return;
      state.path = data.path;
      state.name = data.name;
      state.parent = data.parent || null;
      state.entries = Array.isArray(data.entries) ? data.entries : [];
      state.crumbs = data.crumbs || [];
      state.loading = false;
      state.error = null;
      if (opts.fromHistory) {
        if (state.history[state.hindex] !== data.path) state.history[state.hindex] = data.path;
      } else if (opts.replaceHistory) {
        if (state.hindex < 0) {
          state.history = [data.path];
          state.hindex = 0;
        } else {
          state.history[state.hindex] = data.path;
        }
      } else {
        const next = state.history.slice(0, state.hindex + 1);
        if (next[next.length - 1] !== data.path) next.push(data.path);
        state.history = next;
        state.hindex = next.length - 1;
      }
      history.replaceState(null, "", location.pathname + "?path=" + enc(state.path));
      renderCrumbs();
      renderRoots();
      renderListing();
      renderStatus();
      updateHistoryButtons();
      ui.listing.scrollTop = 0;
    } catch (error) {
      if (seq !== state.loadSeq) return;
      state.loading = false;
      state.error = error;
      renderListing();
      renderStatus();
      if (state.entries.length) toast("无法打开文件夹：" + errorText(error), "error");
    }
  }

  async function refresh() {
    if (!state.path) return;
    if (state.searchMode) await runSearch(state.searchQuery, true);
    else await navigate(state.path, { replaceHistory: true });
  }

  function goUp() {
    if (state.parent) navigate(state.parent);
  }

  function goBack() {
    if (state.hindex <= 0) return;
    state.hindex -= 1;
    navigate(state.history[state.hindex], { fromHistory: true });
  }

  function goForward() {
    if (state.hindex >= state.history.length - 1) return;
    state.hindex += 1;
    navigate(state.history[state.hindex], { fromHistory: true });
  }

  function updateHistoryButtons() {
    ui.backBtn.disabled = state.hindex <= 0;
    ui.forwardBtn.disabled = state.hindex >= state.history.length - 1;
    ui.upBtn.disabled = !state.parent;
  }

  async function onSearchInput() {
    const query = ui.searchInput.value.trim();
    ui.searchClear.hidden = !query;
    clearTimeout(state.searchTimer);
    if (!query) {
      if (state.searchMode) {
        state.searchMode = false;
        state.searchQuery = "";
        await navigate(state.path, { replaceHistory: true });
      }
      return;
    }
    state.searchTimer = setTimeout(() => runSearch(query), 320);
  }

  async function runSearch(query) {
    if (!state.path || !query) return;
    const seq = ++state.loadSeq;
    state.searchMode = true;
    state.searchQuery = query;
    state.loading = true;
    state.error = null;
    clearSelection();
    closePreview();
    renderListing();
    renderStatus();
    try {
      const data = await api(
        "api/search?path=" + enc(state.path) +
        "&q=" + enc(query) +
        "&hidden=" + (state.hidden ? "1" : "0") +
        "&limit=500"
      );
      if (seq !== state.loadSeq) return;
      state.entries = Array.isArray(data.entries) ? data.entries : [];
      state.searchTruncated = !!data.truncated;
      state.loading = false;
      renderListing();
      renderStatus();
    } catch (error) {
      if (seq !== state.loadSeq) return;
      state.loading = false;
      state.error = error;
      renderListing();
      renderStatus();
    }
  }

  /* ------------------------------ listing -------------------------------- */

  function sortedEntries(entries) {
    const list = entries.slice();
    const factor = state.sortAsc ? 1 : -1;
    list.sort((a, b) => {
      if (!state.mixed && a.is_dir !== b.is_dir) return a.is_dir ? -1 : 1;
      if (state.sort === "modified") {
        const diff = (a.modified || 0) - (b.modified || 0);
        if (diff) return diff * factor;
      } else if (state.sort === "size") {
        const diff = (a.is_dir ? 0 : a.size || 0) - (b.is_dir ? 0 : b.size || 0);
        if (diff) return diff * factor;
      }
      return collator.compare(a.name, b.name) * (state.sort === "name" ? factor : 1);
    });
    return list;
  }

  function clearSelection() {
    state.selected.clear();
    state.lastIndex = -1;
    paintSelection();
    renderStatus();
  }

  function selectOnly(path) {
    state.selected.clear();
    if (path) state.selected.add(path);
    const index = sortedEntries(state.entries).findIndex((entry) => entry.path === path);
    state.lastIndex = index;
    paintSelection();
    renderStatus();
  }

  function toggleSelection(path) {
    if (state.selected.has(path)) state.selected.delete(path);
    else state.selected.add(path);
    const index = sortedEntries(state.entries).findIndex((entry) => entry.path === path);
    if (index >= 0) state.lastIndex = index;
    paintSelection();
    renderStatus();
  }

  function selectRange(path) {
    const list = sortedEntries(state.entries);
    const index = list.findIndex((entry) => entry.path === path);
    if (index < 0) return;
    if (state.lastIndex < 0) {
      selectOnly(path);
      return;
    }
    const start = Math.min(state.lastIndex, index);
    const end = Math.max(state.lastIndex, index);
    state.selected.clear();
    for (let i = start; i <= end; i += 1) state.selected.add(list[i].path);
    state.lastIndex = index;
    paintSelection();
    renderStatus();
  }

  function paintSelection() {
    ui.listing.querySelectorAll("[data-path]").forEach((node) => {
      node.classList.toggle("selected", state.selected.has(node.dataset.path));
    });
  }

  function selectedEntries() {
    const map = new Map(state.entries.map((entry) => [entry.path, entry]));
    return Array.from(state.selected).map((path) => map.get(path)).filter(Boolean);
  }

  function updateListHead() {
    const head = el("div", "list-head");
    const columns = [
      ["name", "名称", ""],
      ["modified", "修改时间", "col-modified"],
      ["size", "大小", "col-size"],
    ];
    columns.forEach(([key, label, cls]) => {
      const button = el("button", "col " + cls + (state.sort === key ? " active" : ""));
      button.type = "button";
      button.dataset.sort = key;
      button.appendChild(el("span", "", label));
      if (state.sort === key) button.appendChild(el("span", "sort-mark", state.sortAsc ? "▲" : "▼"));
      head.appendChild(button);
    });
    return head;
  }

  function makeRow(entry) {
    const row = el("div", "row" + (entry.hidden ? " dim" : ""));
    row.dataset.path = entry.path;
    row.title = entry.path;
    const name = el("div", "name");
    const icon = el("span", "ico");
    icon.innerHTML = iconFor(entry);
    icon.style.color = CATEGORY_COLOR[category(entry)];
    const label = el("span", "label", entry.name);
    name.append(icon, label);
    if (entry.hidden) name.appendChild(el("span", "tag", "隐藏"));
    if (entry.is_symlink) name.appendChild(el("span", "tag", "链接"));
    row.appendChild(name);
    row.appendChild(el("div", "col-modified", fmtDate(entry.modified)));
    row.appendChild(el("div", "col-size", entry.is_dir ? "" : fmtSize(entry.size)));
    return row;
  }

  function makeTile(entry) {
    const tile = el("div", "tile" + (entry.hidden ? " dim" : ""));
    tile.dataset.path = entry.path;
    tile.title = entry.path;
    const icon = el("span", "ico");
    icon.innerHTML = iconFor(entry);
    icon.style.color = CATEGORY_COLOR[category(entry)];
    const label = el("span", "label", entry.name);
    const meta = el("span", "meta", entry.is_dir ? "文件夹" : fmtSize(entry.size));
    tile.append(icon, label, meta);
    return tile;
  }

  function emptyState(kind, message, sub) {
    const box = el("div", "empty");
    const icon = el("div", "empty-icon");
    icon.innerHTML = kind === "search" ? IMAGE_ICON : FOLDER_ICON;
    box.appendChild(icon);
    box.appendChild(el("strong", "", message));
    if (sub) box.appendChild(el("span", "", sub));
    return box;
  }

  function renderListing() {
    ui.listing.replaceChildren();
    ui.listing.className = "listing" + (state.view === "grid" ? " grid" : "");
    if (state.loading) {
      const box = el("div", "loading");
      box.appendChild(el("span", "spinner"));
      box.appendChild(el("span", "", state.searchMode ? "正在搜索…" : "正在读取文件夹…"));
      ui.listing.appendChild(box);
      return;
    }
    if (state.error) {
      const box = el("div", "empty");
      const icon = el("div", "empty-icon");
      icon.innerHTML = FOLDER_ICON;
      box.appendChild(icon);
      box.appendChild(el("strong", "", "无法打开这个位置"));
      box.appendChild(el("span", "", errorText(state.error)));
      const retry = el("button", "btn ghost", "重试");
      retry.addEventListener("click", refresh);
      box.appendChild(retry);
      ui.listing.appendChild(box);
      return;
    }
    const list = sortedEntries(state.entries);
    if (!list.length) {
      if (state.searchMode) {
        ui.listing.appendChild(emptyState("search", "没有匹配的文件", "换个关键词试试，或清除搜索返回文件夹。"));
      } else {
        ui.listing.appendChild(emptyState("folder", "这个文件夹是空的", "把文件拖到这里，或者点“上传”添加文件。"));
      }
      return;
    }
    if (state.view === "grid") {
      list.forEach((entry) => ui.listing.appendChild(makeTile(entry)));
    } else {
      const head = updateListHead();
      head.addEventListener("click", (event) => {
        const button = event.target.closest("[data-sort]");
        if (!button) return;
        const key = button.dataset.sort;
        if (state.sort === key) state.sortAsc = !state.sortAsc;
        else {
          state.sort = key;
          state.sortAsc = key !== "modified";
        }
        rememberView();
        renderListing();
      });
      ui.listing.appendChild(head);
      list.forEach((entry) => ui.listing.appendChild(makeRow(entry)));
    }
    paintSelection();
  }

  function renderCrumbs() {
    ui.crumbs.replaceChildren();
    const crumbs = state.crumbs || [];
    if (!crumbs.length) {
      ui.crumbs.appendChild(el("span", "crumb current", state.path || ""));
      return;
    }
    crumbs.forEach((crumb, index) => {
      if (index > 0) ui.crumbs.appendChild(el("span", "crumb-sep", "›"));
      const button = el("button", "crumb" + (index === crumbs.length - 1 ? " current" : ""), crumb.name);
      button.title = crumb.path;
      button.addEventListener("click", () => navigate(crumb.path));
      ui.crumbs.appendChild(button);
    });
    const current = ui.crumbs.querySelector(".current");
    if (current) current.scrollIntoView({ block: "nearest", inline: "nearest" });
  }

  function renderStatus() {
    if (state.loading) {
      ui.countInfo.textContent = state.searchMode ? "正在搜索…" : "正在加载…";
    } else if (state.error) {
      ui.countInfo.textContent = "无法读取";
    } else if (state.searchMode) {
      ui.countInfo.textContent = fmtCount(state.entries.length) + " 个搜索结果" + (state.searchTruncated ? "（仅显示前 500 个）" : "");
    } else {
      ui.countInfo.textContent = fmtCount(state.entries.length) + " 个项目" + (state.hidden ? " · 含隐藏项目" : "");
    }
    const selected = selectedEntries();
    if (selected.length) {
      const size = totalSize(selected);
      ui.selectionInfo.textContent = "已选择 " + fmtCount(selected.length) + " 项" + (size ? " · " + fmtSize(size) : "");
    } else {
      ui.selectionInfo.textContent = state.clipboard
        ? (state.clipboard.mode === "cut" ? "已剪切 " : "已复制 ") + fmtCount(state.clipboard.paths.length) + " 项"
        : "";
    }
    const host = state.status && state.status.public_url
      ? state.status.public_url.replace(/^https?:\/\//, "").replace(/\/.*$/, "")
      : location.host;
    ui.connInfo.textContent = "已连接 · " + host;
    ui.connInfo.classList.remove("offline");
    ui.hiddenLabel.textContent = state.hidden ? "隐藏隐藏文件" : "显示隐藏文件";
    ui.viewBtn.title = state.view === "grid" ? "切换为列表" : "切换为网格";
    updateHistoryButtons();
  }


  /* ------------------------------ helpers -------------------------------- */

  function currentList() {
    return sortedEntries(state.entries);
  }

  function pathBase(path) {
    const clean = (path || "").replace(/\\+$/, "");
    const index = Math.max(clean.lastIndexOf("\\"), clean.lastIndexOf("/"));
    return index >= 0 ? clean.slice(index + 1) : clean;
  }

  function pathParent(path) {
    const clean = (path || "").replace(/\\+$/, "");
    const index = Math.max(clean.lastIndexOf("\\"), clean.lastIndexOf("/"));
    if (index <= 0) return clean;
    const parent = clean.slice(0, index);
    return /^[A-Za-z]:$/.test(parent) ? parent + "\\" : parent;
  }

  function joinPath(dir, name) {
    if (!dir) return name;
    const clean = dir.replace(/\\+$/, "");
    return /^[A-Za-z]:$/.test(clean) ? clean + "\\" + name : clean + "\\" + name;
  }

  function entryByPath(path) {
    return state.entries.find((entry) => entry.path === path) || null;
  }

  function rawUrl(path) {
    return "api/raw?path=" + enc(path);
  }

  function downloadUrl(path) {
    return "api/download?path=" + enc(path);
  }

  function isPreviewable(entry) {
    const kind = category(entry);
    return kind === "image" || kind === "video" || kind === "audio" || kind === "pdf" || kind === "text" || kind === "code";
  }

  function openEntry(entry) {
    if (!entry) return;
    if (entry.is_dir) navigate(entry.path);
    else openPreview(currentList().findIndex((item) => item.path === entry.path));
  }

  function refreshCurrent() {
    return refresh();
  }

  /* ------------------------------ menu ----------------------------------- */

  function openMenu(x, y, items) {
    closeMenu();
    ui.menu.replaceChildren();
    items.forEach((item) => {
      if (item.separator) {
        ui.menu.appendChild(el("div", "menu-sep"));
        return;
      }
      const button = el("button", "menu-item" + (item.danger ? " danger" : ""));
      button.type = "button";
      button.disabled = !!item.disabled;
      button.textContent = item.label;
      if (item.hint) button.appendChild(el("span", "hint", item.hint));
      button.addEventListener("click", () => {
        closeMenu();
        if (item.action) item.action();
      });
      ui.menu.appendChild(button);
    });
    ui.menu.hidden = false;
    const rect = ui.menu.getBoundingClientRect();
    const left = Math.min(x, window.innerWidth - rect.width - 8);
    const top = Math.min(y, window.innerHeight - rect.height - 8);
    ui.menu.style.left = Math.max(8, left) + "px";
    ui.menu.style.top = Math.max(8, top) + "px";
    state.menuOpen = true;
  }

  function closeMenu() {
    if (!ui.menuOpen) {
      state.menuOpen = false;
      return;
    }
    ui.menu.hidden = true;
    ui.menu.replaceChildren();
    state.menuOpen = false;
  }

  function showMoreMenu() {
    const rect = ui.moreBtn.getBoundingClientRect();
    openMenu(rect.right - 236, rect.bottom + 6, [
      { label: "新建文件夹", hint: "Ctrl+Shift+N", action: createFolder },
      { label: "上传文件", action: () => ui.fileInput.click() },
      { label: "上传文件夹", action: () => ui.folderInput.click() },
      { separator: true },
      { label: state.hidden ? "隐藏隐藏文件" : "显示隐藏文件", hint: "Ctrl+H", action: toggleHidden },
      { label: state.mixed ? "关闭混合排序" : "文件夹与文件混合排序", action: toggleMixed },
      { label: state.view === "grid" ? "切换为列表视图" : "切换为网格视图", action: toggleView },
      { separator: true },
      { label: "刷新", hint: "F5", action: refresh },
      { label: "下载当前文件夹中的所选文件", disabled: !selectedEntries().some((entry) => !entry.is_dir), action: downloadSelection },
      { separator: true },
      { label: "退出登录", danger: true, action: confirmLogout },
    ]);
  }

  function showEntryMenu(event, entry) {
    event.preventDefault();
    event.stopPropagation();
    if (!state.selected.has(entry.path)) selectOnly(entry.path);
    const selected = selectedEntries();
    const many = selected.length > 1;
    const items = [];
    if (!many) {
      items.push({ label: entry.is_dir ? "打开" : "预览", action: () => openEntry(entry) });
      if (!entry.is_dir) items.push({ label: "下载", action: () => downloadEntry(entry.path) });
      items.push({ separator: true });
    }
    items.push({ label: "复制", hint: "Ctrl+C", action: () => copySelection("copy") });
    items.push({ label: "剪切", hint: "Ctrl+X", action: () => copySelection("cut") });
    items.push({ label: "删除", hint: "Delete", danger: true, action: () => deleteSelection(false) });
    items.push({ label: "永久删除", danger: true, action: () => deleteSelection(true) });
    if (!many) items.push({ label: "重命名", hint: "F2", action: () => renameEntry(entry) });
    items.push({ separator: true });
    if (!many) items.push({ label: "复制路径", action: () => copyPath(entry.path) });
    if (!many) items.push({ label: "属性", action: () => showProperties(entry) });
    openMenu(event.clientX, event.clientY, items);
  }

  function showBlankMenu(event) {
    event.preventDefault();
    const items = [
      { label: "新建文件夹", hint: "Ctrl+Shift+N", action: createFolder },
      { label: "上传文件", action: () => ui.fileInput.click() },
      { label: "上传文件夹", action: () => ui.folderInput.click() },
      { label: "粘贴", hint: "Ctrl+V", disabled: !state.clipboard, action: () => pasteInto(state.path) },
      { separator: true },
      { label: "刷新", hint: "F5", action: refresh },
      { label: "属性", action: () => showFolderProperties(state.path) },
    ];
    openMenu(event.clientX, event.clientY, items);
  }

  /* ------------------------------ actions -------------------------------- */

  async function createFolder() {
    const name = await promptDialog("新建文件夹", "文件夹名称", "新建文件夹", "名称");
    if (!name) return;
    try {
      const data = await api("api/mkdir", {
        method: "POST",
        body: JSON.stringify({ path: state.path, name }),
      });
      await refresh();
      if (data && data.path) selectOnly(data.path);
      toast("已创建文件夹“" + pathBase(data.path || name) + "”。", "ok");
    } catch (error) {
      toast("无法新建文件夹：" + errorText(error), "error");
    }
  }

  async function renameEntry(entry) {
    const name = await promptDialog("重命名", "新名称", entry.name, "名称");
    if (!name || name === entry.name) return;
    try {
      await api("api/rename", {
        method: "POST",
        body: JSON.stringify({ path: entry.path, name }),
      });
      await refresh();
      const next = joinPath(pathParent(entry.path), name);
      selectOnly(next);
      toast("已重命名为“" + name + "”。", "ok");
    } catch (error) {
      toast("无法重命名：" + errorText(error), "error");
    }
  }

  async function deleteSelection(permanent) {
    const selected = selectedEntries();
    if (!selected.length) return;
    const names = selected.slice(0, 4).map((entry) => entry.name).join("、") + (selected.length > 4 ? " 等" : "");
    const message = "确定要删除 " + fmtCount(selected.length) + " 项吗？\n" + names +
      (permanent ? "\n\n将永久删除，无法从回收站恢复。" : "\n\n项目会移到回收站。");
    const ok = await confirmDialog(permanent ? "永久删除" : "删除", message, permanent ? "永久删除" : "删除", true);
    if (!ok) return;
    try {
      const data = await api("api/delete", {
        method: "POST",
        body: JSON.stringify({ paths: selected.map((entry) => entry.path), permanent: !!permanent }),
      });
      clearSelection();
      await refresh();
      const failed = (data && data.failed) || [];
      if (failed.length) {
        toast("已删除 " + fmtCount((data && data.done) || 0) + " 项，" + failed.length + " 项失败：" + failed[0].error, "error", 8000);
      } else {
        toast((permanent ? "已永久删除 " : "已移到回收站：") + fmtCount((data && data.done) || selected.length) + " 项。", "ok");
      }
    } catch (error) {
      toast("删除失败：" + errorText(error), "error");
    }
  }

  function downloadEntry(path) {
    const link = document.createElement("a");
    link.href = downloadUrl(path);
    link.download = "";
    document.body.appendChild(link);
    link.click();
    link.remove();
  }

  function downloadSelection() {
    const files = selectedEntries().filter((entry) => !entry.is_dir);
    if (!files.length) return;
    files.forEach((entry, index) => setTimeout(() => downloadEntry(entry.path), index * 180));
  }

  function copySelection(mode) {
    const selected = selectedEntries();
    if (!selected.length) return;
    state.clipboard = { mode, paths: selected.map((entry) => entry.path) };
    renderStatus();
    toast((mode === "cut" ? "已剪切 " : "已复制 ") + fmtCount(selected.length) + " 项。", "ok");
  }

  async function pasteInto(dest) {
    if (!state.clipboard || !state.clipboard.paths.length) return;
    const move = state.clipboard.mode === "cut";
    const paths = state.clipboard.paths.slice();
    await runTransfer(paths, dest, move, false);
  }

  async function runTransfer(sources, dest, move, overwrite) {
    try {
      const data = await api("api/transfer", {
        method: "POST",
        body: JSON.stringify({ sources, dest, move, overwrite: !!overwrite }),
      });
      const failed = (data && data.failed) || [];
      if (move && !failed.length) state.clipboard = null;
      await refresh();
      if (failed.length) {
        toast("完成 " + fmtCount((data && data.done) || 0) + " 项，" + failed.length + " 项失败：" + failed[0].error, "error", 8000);
      } else {
        toast((move ? "已移动 " : "已复制 ") + fmtCount((data && data.done) || sources.length) + " 项。", "ok");
      }
    } catch (error) {
      if (error instanceof ApiError && error.status === 409) {
        const conflicts = (error.data && error.data.conflicts) || [];
        const names = conflicts.slice(0, 4).map((item) => item.name).join("、");
        const ok = await confirmDialog("目标位置已有同名项目",
          "有 " + fmtCount(conflicts.length || 1) + " 项同名：" + names + "\n\n要覆盖这些项目吗？",
          overwrite ? "仍然覆盖" : "覆盖", true);
        if (ok) await runTransfer(sources, dest, move, true);
        return;
      }
      toast("操作失败：" + errorText(error), "error");
    }
  }

  async function copyPath(path) {
    try {
      await navigator.clipboard.writeText(path);
      toast("路径已复制。", "ok");
    } catch {
      toast(path, "ok", 9000);
    }
  }

  async function showProperties(entry) {
    const rows = [
      ["名称", entry.name],
      ["位置", pathParent(entry.path)],
      ["完整路径", entry.path],
      ["类型", entry.is_dir ? "文件夹" : (entry.extension ? entry.extension.toUpperCase() + " 文件" : "文件")],
      ["大小", entry.is_dir ? "—" : fmtSize(entry.size) + "（" + fmtCount(entry.size || 0) + " 字节）"],
      ["修改时间", fmtDate(entry.modified) || "—"],
      ["创建时间", fmtDate(entry.created) || "—"],
      ["属性", [entry.hidden ? "隐藏" : "", entry.is_symlink ? "符号链接" : ""].filter(Boolean).join("、") || "—"],
    ];
    const box = el("div", "props");
    rows.forEach(([key, value]) => {
      const row = el("div", "prop-row");
      row.appendChild(el("span", "prop-key", key));
      const val = el("span", "prop-value", value);
      val.title = value;
      row.appendChild(val);
      box.appendChild(row);
    });
    await openDialog("属性", box, [{ label: "关闭", primary: true }]);
  }

  async function showFolderProperties(path) {
    const entry = {
      name: pathBase(path) || path,
      path,
      is_dir: true,
      size: 0,
      modified: 0,
      created: 0,
      extension: "",
      hidden: false,
      is_symlink: false,
    };
    await showProperties(entry);
  }

  function confirmLogout() {
    return (async () => {
      const ok = await confirmDialog("退出登录", "退出后需要重新输入访问令牌才能进入。", "退出登录", true);
      if (!ok) return;
      try { await fetch("api/logout", { method: "POST" }); } catch { /* ignore */ }
      logoutLocal("");
    })();
  }

  /* ------------------------------ preview -------------------------------- */

  function closePreview() {
    state.previewSeq += 1;
    state.previewIndex = -1;
    ui.preview.hidden = true;
    ui.previewBody.replaceChildren();
    ui.previewFoot.replaceChildren();
    document.body.classList.remove("preview-open");
  }

  function openPreview(index) {
    const list = currentList();
    if (!list.length) return;
    const next = ((index % list.length) + list.length) % list.length;
    state.previewIndex = next;
    state.previewSeq += 1;
    ui.preview.hidden = false;
    document.body.classList.add("preview-open");
    renderPreview();
  }

  function previewStep(delta) {
    if (state.previewIndex < 0) return;
    openPreview(state.previewIndex + delta);
  }

  function renderPreview() {
    const seq = state.previewSeq;
    const list = currentList();
    const entry = list[state.previewIndex];
    if (!entry) {
      closePreview();
      return;
    }
    const kind = category(entry);
    ui.previewTitle.textContent = entry.name;
    const parts = [];
    if (entry.is_dir) parts.push("文件夹");
    else {
      parts.push(fmtSize(entry.size));
      parts.push((entry.extension || "文件").toUpperCase());
    }
    parts.push((state.previewIndex + 1) + " / " + list.length);
    ui.previewSub.textContent = parts.join(" · ");
    ui.previewDownload.hidden = entry.is_dir;
    ui.previewDownload.href = entry.is_dir ? "#" : downloadUrl(entry.path);
    ui.previewNext.disabled = list.length < 2;
    ui.previewPrev.disabled = list.length < 2;
    ui.previewBody.replaceChildren();
    ui.previewFoot.replaceChildren();

    if (entry.is_dir) {
      const box = el("div", "preview-folder");
      const icon = el("div", "preview-folder-icon");
      icon.innerHTML = FOLDER_ICON;
      box.appendChild(icon);
      box.appendChild(el("strong", "", entry.name));
      box.appendChild(el("span", "", entry.path));
      const open = el("button", "btn", "打开文件夹");
      open.addEventListener("click", () => {
        closePreview();
        navigate(entry.path);
      });
      box.appendChild(open);
      ui.previewBody.appendChild(box);
      ui.previewFoot.textContent = "双击文件夹可以进入。";
      return;
    }

    if (kind === "image") {
      const img = el("img", "preview-media");
      img.alt = entry.name;
      img.src = rawUrl(entry.path);
      img.addEventListener("error", () => {
        if (seq !== state.previewSeq) return;
        ui.previewBody.replaceChildren(el("div", "preview-note", "无法显示这张图片，可以尝试下载后用本地应用打开。"));
      });
      img.addEventListener("load", () => {
        if (seq !== state.previewSeq) return;
        ui.previewFoot.textContent =
          "尺寸：" + img.naturalWidth + " × " + img.naturalHeight +
          " · " + fmtSize(entry.size) +
          " · 修改于 " + (fmtDate(entry.modified) || "—");
      });
      ui.previewBody.appendChild(img);
      ui.previewFoot.textContent = fmtSize(entry.size) + " · 修改于 " + (fmtDate(entry.modified) || "—");
      return;
    }

    if (kind === "video") {
      const video = document.createElement("video");
      video.className = "preview-media";
      video.controls = true;
      video.preload = "metadata";
      video.src = rawUrl(entry.path);
      ui.previewBody.appendChild(video);
      ui.previewFoot.textContent = "视频预览支持 MP4/WebM 等浏览器可解码的格式。";
      return;
    }

    if (kind === "audio") {
      const box = el("div", "preview-audio");
      const icon = el("div", "preview-audio-icon");
      icon.innerHTML = AUDIO_ICON;
      box.appendChild(icon);
      const audio = document.createElement("audio");
      audio.controls = true;
      audio.src = rawUrl(entry.path);
      box.appendChild(audio);
      ui.previewBody.appendChild(box);
      ui.previewFoot.textContent = fmtSize(entry.size) + " · " + (fmtDate(entry.modified) || "");
      return;
    }

    if (kind === "pdf") {
      const frame = document.createElement("iframe");
      frame.className = "preview-pdf";
      frame.title = entry.name;
      frame.src = rawUrl(entry.path);
      ui.previewBody.appendChild(frame);
      ui.previewFoot.textContent = "PDF 使用浏览器内置阅读器显示。";
      return;
    }

    if (kind === "text" || kind === "code") {
      ui.previewBody.appendChild(el("div", "preview-note", "正在读取文本…"));
      api("api/text?path=" + enc(entry.path)).then((data) => {
        if (seq !== state.previewSeq) return;
        ui.previewBody.replaceChildren();
        if (!data || data.binary) {
          ui.previewBody.appendChild(el("div", "preview-note", "这是二进制文件，无法作为文本预览。"));
          ui.previewFoot.textContent = fmtSize(entry.size);
          return;
        }
        const pre = el("pre", "preview-text", data.text || "");
        ui.previewBody.appendChild(pre);
        const foot = [];
        foot.push(data.encoding ? "编码：" + data.encoding : "");
        foot.push(fmtSize(data.size || entry.size));
        if (data.truncated) foot.push("预览已截断（文件较大）");
        ui.previewFoot.textContent = foot.filter(Boolean).join(" · ");
      }).catch((error) => {
        if (seq !== state.previewSeq) return;
        ui.previewBody.replaceChildren(el("div", "preview-note", "无法读取文本：" + errorText(error)));
      });
      return;
    }

    const box = el("div", "preview-folder");
    const icon = el("div", "preview-folder-icon");
    icon.innerHTML = iconFor(entry);
    icon.style.color = CATEGORY_COLOR[kind];
    box.appendChild(icon);
    box.appendChild(el("strong", "", entry.name));
    box.appendChild(el("span", "", "这种文件类型不能在浏览器里直接预览。"));
    const button = el("button", "btn", "下载");
    button.addEventListener("click", () => downloadEntry(entry.path));
    box.appendChild(button);
    ui.previewBody.appendChild(box);
    ui.previewFoot.textContent = fmtSize(entry.size) + " · " + (fmtDate(entry.modified) || "");
  }

  /* ------------------------------ view toggles --------------------------- */

  function toggleView() {
    state.view = state.view === "grid" ? "list" : "grid";
    rememberView();
    renderListing();
    renderStatus();
  }

  function toggleHidden() {
    state.hidden = !state.hidden;
    rememberView();
    renderRoots();
    if (state.searchMode) runSearch(state.searchQuery);
    else navigate(state.path, { replaceHistory: true });
  }

  function toggleMixed() {
    state.mixed = !state.mixed;
    rememberView();
    renderListing();
  }




  /* ------------------------------ dialogs -------------------------------- */

  function openDialog(title, body, actions, options) {
    return new Promise((resolve) => {
      const opts = options || {};
      ui.dialogTitle.textContent = title;
      ui.dialogBody.replaceChildren();
      if (typeof body === "string") {
        ui.dialogBody.appendChild(el("p", "dialog-text", body));
      } else if (body) {
        ui.dialogBody.appendChild(body);
      }
      ui.dialogActions.replaceChildren();
      const buttons = actions && actions.length ? actions : [{ label: "关闭", primary: true }];
      state.dialogPrimary = null;
      buttons.forEach((action) => {
        const button = el("button", "btn" + (action.primary ? " primary" : "") + (action.danger ? " danger" : ""), action.label);
        button.type = "button";
        if (action.primary) state.dialogPrimary = button;
        button.addEventListener("click", () => {
          const result = action.onClick ? action.onClick() : true;
          if (result === false) return;
          closeDialog(action.value === undefined ? true : action.value);
        });
        ui.dialogActions.appendChild(button);
      });
      ui.dialog.classList.toggle("wide", !!opts.wide);
      ui.dialog.hidden = false;
      document.body.classList.add("dialog-open");
      state.dialogFinish = resolve;
      setTimeout(() => {
        const focus = ui.dialogBody.querySelector("input, textarea, select, button");
        if (focus) {
          focus.focus();
          if (focus.select) focus.select();
        } else if (state.dialogPrimary) {
          state.dialogPrimary.focus();
        }
      }, 30);
    });
  }

  function closeDialog(result) {
    if (ui.dialog.hidden) {
      state.dialogFinish = null;
      return;
    }
    ui.dialog.hidden = true;
    document.body.classList.remove("dialog-open");
    ui.dialogBody.replaceChildren();
    ui.dialogActions.replaceChildren();
    const finish = state.dialogFinish;
    state.dialogFinish = null;
    state.dialogPrimary = null;
    if (finish) finish(result);
  }

  function confirmDialog(title, message, primaryLabel, danger) {
    const body = el("p", "dialog-text", message);
    return openDialog(title, body, [
      { label: "取消", value: false },
      { label: primaryLabel || "确定", primary: true, danger: !!danger, value: true },
    ]).then((value) => value === true);
  }

  function promptDialog(title, label, initial, placeholder, hint) {
    return new Promise((resolve) => {
      const field = el("div", "field");
      field.appendChild(el("span", "field-label", label));
      const input = document.createElement("input");
      input.type = "text";
      input.value = initial || "";
      input.placeholder = placeholder || "";
      input.autocomplete = "off";
      input.spellcheck = false;
      field.appendChild(input);
      if (hint) field.appendChild(el("span", "field-hint", hint));
      const error = el("span", "field-error");
      error.hidden = true;
      field.appendChild(error);
      const body = el("div", "dialog-form");
      body.appendChild(field);
      const submit = () => {
        const value = input.value.trim();
        if (!value) {
          error.textContent = "名称不能为空。";
          error.hidden = false;
          input.focus();
          return false;
        }
        if (/[\\/:*?"<>|]/.test(value)) {
          error.textContent = "名称不能包含 \\ / : * ? \" < > | 这些字符。";
          error.hidden = false;
          input.focus();
          return false;
        }
        return true;
      };
      openDialog(title, body, [
        { label: "取消", value: null },
        { label: "确定", primary: true, onClick: submit, value: true },
      ]).then((value) => {
        if (value === true) {
          const final = input.value.trim();
          if (submit()) resolve(final);
          else resolve(null);
        } else {
          resolve(null);
        }
      });
      input.addEventListener("input", () => { error.hidden = true; });
      input.addEventListener("keydown", (event) => {
        if (event.key === "Enter") {
          event.preventDefault();
          const final = input.value.trim();
          if (!final) {
            error.textContent = "名称不能为空。";
            error.hidden = false;
            return;
          }
          if (/[\\/:*?"<>|]/.test(final)) {
            error.textContent = "名称不能包含 \\ / : * ? \" < > | 这些字符。";
            error.hidden = false;
            return;
          }
          closeDialog(final);
        }
      });
    });
  }

  /* ------------------------------ uploads -------------------------------- */

  function fileJobs(files) {
    return Array.from(files).map((file) => ({
      file,
      name: file.name,
      rel: file.webkitRelativePath || file.name,
      size: file.size,
      loaded: 0,
      status: "waiting",
      error: "",
    }));
  }

  function uploadColor(status) {
    if (status === "done") return "#56c596";
    if (status === "error" || status === "skipped") return "#ef6b70";
    if (status === "running") return "#4c8df6";
    return "#8d96a5";
  }

  function renderUploads() {
    const jobs = state.uploads;
    if (!jobs.length) {
      ui.uploads.hidden = true;
      return;
    }
    ui.uploads.hidden = false;
    const done = jobs.filter((job) => job.status === "done").length;
    const failed = jobs.filter((job) => job.status === "error" || job.status === "skipped").length;
    const active = jobs.filter((job) => job.status === "running").length;
    if (active) ui.uploadSummary.textContent = "正在上传 " + (done + failed + active) + " / " + jobs.length;
    else ui.uploadSummary.textContent = "上传完成：" + done + " 个成功" + (failed ? "，" + failed + " 个失败或跳过" : "");
    ui.uploadsClose.hidden = active > 0;
    ui.uploadList.replaceChildren();
    jobs.forEach((job) => {
      const row = el("div", "upload-item");
      const line = el("div", "upload-line");
      line.appendChild(el("span", "upload-name", job.rel));
      const statusText = job.status === "done" ? "完成" :
        job.status === "error" ? job.error :
        job.status === "skipped" ? "已跳过" :
        job.status === "running" ? (job.size ? fmtSize(job.loaded) + " / " + fmtSize(job.size) : "上传中…") :
        "等待";
      line.appendChild(el("span", "upload-state", statusText));
      row.appendChild(line);
      const bar = el("div", "upload-bar");
      const fill = el("i");
      fill.style.background = uploadColor(job.status);
      fill.style.width = job.status === "done" ? "100%" : (job.size ? Math.min(100, Math.round((job.loaded / job.size) * 100)) : 8) + "%";
      bar.appendChild(fill);
      row.appendChild(bar);
      ui.uploadList.appendChild(row);
    });
  }

  function uploadOne(job, dest, overwrite) {
    return new Promise((resolve, reject) => {
      const xhr = new XMLHttpRequest();
      const url = "api/upload?path=" + enc(dest) + "&name=" + enc(job.rel) + "&overwrite=" + (overwrite ? "1" : "0");
      xhr.open("POST", url);
      if (state.token) xhr.setRequestHeader("X-Dirwise-Token", state.token);
      xhr.setRequestHeader("Content-Type", "application/octet-stream");
      xhr.upload.onprogress = (event) => {
        if (!event.lengthComputable) return;
        job.loaded = event.loaded;
        renderUploads();
      };
      xhr.onload = () => {
        let data = null;
        try { data = JSON.parse(xhr.responseText); } catch { data = null; }
        if (xhr.status >= 200 && xhr.status < 300) resolve(data);
        else reject(new ApiError((data && data.error) || "上传失败（HTTP " + xhr.status + "）", xhr.status, data));
      };
      xhr.onerror = () => reject(new ApiError("网络中断，上传失败。", 0, null));
      xhr.onabort = () => reject(new ApiError("上传已取消。", 0, null));
      xhr.send(job.file);
    });
  }

  async function uploadJobs(jobs) {
    if (!jobs.length) return;
    const dest = state.path;
    state.uploads = jobs;
    state.uploadSeq += 1;
    const seq = state.uploadSeq;
    renderUploads();
    let overwrite = false;
    let asked = false;
    for (const job of jobs) {
      if (seq !== state.uploadSeq) return;
      job.status = "running";
      renderUploads();
      while (true) {
        try {
          await uploadOne(job, dest, overwrite);
          job.status = "done";
          job.loaded = job.size;
          break;
        } catch (error) {
          if (error instanceof ApiError && error.status === 409 && !asked) {
            asked = true;
            const ok = await confirmDialog("目标位置已有同名文件",
              "“" + job.rel + "”已经存在。\n\n要覆盖同名文件吗？后续同名文件也会一并覆盖。",
              "覆盖", true);
            if (ok) {
              overwrite = true;
              job.status = "running";
              continue;
            }
            job.status = "skipped";
            break;
          }
          job.status = "error";
          job.error = errorText(error);
          break;
        }
      }
      renderUploads();
    }
    await refresh();
    const failed = jobs.filter((job) => job.status !== "done").length;
    if (failed) toast("上传结束：" + (jobs.length - failed) + " 个成功，" + failed + " 个失败或跳过。", "error", 8000);
    else toast("已上传 " + fmtCount(jobs.length) + " 个文件。", "ok");
    renderUploads();
  }

  function uploadFiles(files) {
    const jobs = fileJobs(files);
    if (jobs.length) uploadJobs(jobs);
  }

  function fromFileInput(input) {
    if (!input.files || !input.files.length) return;
    uploadFiles(input.files);
    input.value = "";
  }

  /* ----------------------------- drag & drop ----------------------------- */

  function readEntry(entry, prefix, out) {
    return new Promise((resolve, reject) => {
      if (!entry) return resolve();
      if (entry.isFile) {
        entry.file((file) => {
          out.push({ file, rel: prefix + entry.name });
          resolve();
        }, reject);
        return;
      }
      if (!entry.isDirectory) return resolve();
      const reader = entry.createReader();
      const readBatch = () => {
        reader.readEntries(async (batch) => {
          if (!batch.length) return resolve();
          try {
            for (const child of batch) await readEntry(child, prefix + entry.name + "/", out);
            readBatch();
          } catch (error) {
            reject(error);
          }
        }, reject);
      };
      readBatch();
    });
  }

  async function jobsFromDrop(dataTransfer) {
    const items = Array.from(dataTransfer.items || []);
    const collected = [];
    if (items.length) {
      const entries = items
        .filter((item) => item.kind === "file")
        .map((item) => (item.webkitGetAsEntry ? item.webkitGetAsEntry() : null));
      if (entries.some(Boolean)) {
        try {
          for (const entry of entries) await readEntry(entry, "", collected);
        } catch {
          collected.length = 0;
        }
      }
    }
    if (!collected.length) {
      return fileJobs(dataTransfer.files || []);
    }
    return collected.map((item) => ({
      file: item.file,
      name: item.file.name,
      rel: item.rel,
      size: item.file.size,
      loaded: 0,
      status: "waiting",
      error: "",
    }));
  }

  function setDropVisible(visible) {
    ui.dropOverlay.hidden = !visible;
    if (visible) ui.dropOverlay.classList.add("show");
    else ui.dropOverlay.classList.remove("show");
  }

  /* ----------------------------- selection keys -------------------------- */

  function focusIndex(index) {
    const list = currentList();
    if (!list.length) return;
    const next = Math.max(0, Math.min(list.length - 1, index));
    selectOnly(list[next].path);
    const node = ui.listing.querySelector('[data-path="' + cssEscape(list[next].path) + '"]');
    if (node) node.scrollIntoView({ block: "nearest" });
  }

  function cssEscape(value) {
    if (window.CSS && CSS.escape) return CSS.escape(value);
    return value.replace(/["\\]/g, "\\$&");
  }

  function keydown(event) {
    if (event.key === "Escape") {
      if (!ui.dialog.hidden) {
        event.preventDefault();
        closeDialog(null);
        return;
      }
      if (!ui.preview.hidden) {
        event.preventDefault();
        closePreview();
        return;
      }
      if (state.menuOpen) {
        event.preventDefault();
        closeMenu();
        return;
      }
      if (ui.sidebar.classList.contains("open")) {
        closeSidebar();
        return;
      }
      return;
    }

    if (!ui.dialog.hidden) {
      if (event.key === "Enter" && event.target.tagName !== "TEXTAREA" && !event.target.classList.contains("allow-enter")) {
        if (state.dialogPrimary) {
          event.preventDefault();
          state.dialogPrimary.click();
        }
      }
      return;
    }

    if (!ui.preview.hidden) {
      if (event.key === "ArrowLeft") { event.preventDefault(); previewStep(-1); }
      else if (event.key === "ArrowRight") { event.preventDefault(); previewStep(1); }
      return;
    }

    const target = event.target;
    const typing = target && (target.tagName === "INPUT" || target.tagName === "TEXTAREA" || target.isContentEditable);
    if (typing) {
      if (event.key === "Escape" && target === ui.searchInput) {
        ui.searchInput.value = "";
        onSearchInput();
      }
      return;
    }

    if (state.menuOpen) closeMenu();

    const mod = event.ctrlKey || event.metaKey;
    if (mod && event.key.toLowerCase() === "c") {
      if (selectedEntries().length) { event.preventDefault(); copySelection("copy"); }
      return;
    }
    if (mod && event.key.toLowerCase() === "x") {
      if (selectedEntries().length) { event.preventDefault(); copySelection("cut"); }
      return;
    }
    if (mod && event.key.toLowerCase() === "v") {
      if (state.clipboard) { event.preventDefault(); pasteInto(state.path); }
      return;
    }
    if (mod && event.key.toLowerCase() === "a") {
      event.preventDefault();
      state.selected = new Set(currentList().map((entry) => entry.path));
      paintSelection();
      renderStatus();
      return;
    }
    if (mod && event.key.toLowerCase() === "f") {
      event.preventDefault();
      ui.searchInput.focus();
      ui.searchInput.select();
      return;
    }
    if (mod && event.key.toLowerCase() === "h") {
      event.preventDefault();
      toggleHidden();
      return;
    }
    if (mod && event.shiftKey && event.key.toLowerCase() === "n") {
      event.preventDefault();
      createFolder();
      return;
    }
    if (mod) return;

    if (event.key === "F2") {
      const selected = selectedEntries();
      if (selected.length === 1) { event.preventDefault(); renameEntry(selected[0]); }
      return;
    }
    if (event.key === "Delete") {
      if (selectedEntries().length) { event.preventDefault(); deleteSelection(false); }
      return;
    }
    if (event.key === "F5") {
      event.preventDefault();
      refresh();
      return;
    }
    if (event.key === "Enter") {
      const selected = selectedEntries();
      if (selected.length === 1) { event.preventDefault(); openEntry(selected[0]); }
      return;
    }
    if (event.key === "Backspace") {
      event.preventDefault();
      goUp();
      return;
    }
    if (event.key === "ArrowDown" || event.key === "ArrowUp") {
      event.preventDefault();
      const list = currentList();
      if (!list.length) return;
      const index = state.lastIndex < 0 ? (event.key === "ArrowDown" ? 0 : list.length - 1) : state.lastIndex + (event.key === "ArrowDown" ? 1 : -1);
      focusIndex(index);
      return;
    }
    if (event.key === "Home" || event.key === "End") {
      event.preventDefault();
      focusIndex(event.key === "Home" ? 0 : currentList().length - 1);
    }
  }

  /* ------------------------------ events --------------------------------- */

  function bindEvents() {
    let loginBusy = false;
    const submitLogin = async () => {
      if (loginBusy) return;
      loginBusy = true;
      ui.loginError.hidden = true;
      setBusy(ui.loginBtn, true, "正在连接…");
      try {
        await doLogin(ui.token.value);
      } catch (error) {
        ui.loginError.hidden = false;
        ui.loginError.textContent = errorText(error);
      } finally {
        loginBusy = false;
        setBusy(ui.loginBtn, false);
      }
    };
    ui.loginBtn.addEventListener("click", submitLogin);
    ui.token.addEventListener("keydown", (event) => {
      if (event.key === "Enter") submitLogin();
    });

    ui.menuBtn.addEventListener("click", openSidebar);
    ui.sideClose.addEventListener("click", closeSidebar);
    ui.scrim.addEventListener("click", closeSidebar);
    ui.sidebar.addEventListener("click", (event) => {
      if (isMobile() && !event.target.closest("#roots, #hiddenBtn, #logoutBtn, #sideClose")) closeSidebar();
    });

    ui.backBtn.addEventListener("click", goBack);
    ui.forwardBtn.addEventListener("click", goForward);
    ui.upBtn.addEventListener("click", goUp);
    ui.refreshBtn.addEventListener("click", refresh);
    ui.newFolderBtn.addEventListener("click", createFolder);
    ui.viewBtn.addEventListener("click", toggleView);
    ui.moreBtn.addEventListener("click", showMoreMenu);
    ui.uploadBtn.addEventListener("click", () => {
      const rect = ui.uploadBtn.getBoundingClientRect();
      openMenu(rect.right - 190, rect.bottom + 6, [
        { label: "上传文件", action: () => ui.fileInput.click() },
        { label: "上传文件夹", action: () => ui.folderInput.click() },
      ]);
    });
    ui.hiddenBtn.addEventListener("click", toggleHidden);
    ui.logoutBtn.addEventListener("click", confirmLogout);
    ui.fileInput.addEventListener("change", () => fromFileInput(ui.fileInput));
    ui.folderInput.addEventListener("change", () => fromFileInput(ui.folderInput));
    ui.uploadsClose.addEventListener("click", () => {
      if (state.uploads.some((job) => job.status === "running")) return;
      state.uploads = [];
      renderUploads();
    });

    ui.searchInput.addEventListener("input", onSearchInput);
    ui.searchInput.addEventListener("keydown", (event) => {
      if (event.key === "Escape") {
        ui.searchInput.value = "";
        ui.searchClear.hidden = true;
        onSearchInput();
        ui.searchInput.blur();
      }
    });
    ui.searchClear.addEventListener("click", () => {
      ui.searchInput.value = "";
      ui.searchClear.hidden = true;
      onSearchInput();
      ui.searchInput.focus();
    });

    ui.listArea.addEventListener("click", (event) => {
      if (event.target.closest("[data-sort]")) return;
      const node = event.target.closest("[data-path]");
      if (!node) {
        if (event.target.closest(".listing, .empty, .loading")) clearSelection();
        return;
      }
      event.preventDefault();
      const path = node.dataset.path;
      if (event.shiftKey) selectRange(path);
      else if (event.ctrlKey || event.metaKey) toggleSelection(path);
      else selectOnly(path);
    });

    ui.listArea.addEventListener("dblclick", (event) => {
      if (event.target.closest("[data-sort], .list-head")) return;
      const node = event.target.closest("[data-path]");
      if (!node) return;
      const entry = entryByPath(node.dataset.path);
      if (entry) {
        event.preventDefault();
        openEntry(entry);
      }
    });

    ui.listArea.addEventListener("contextmenu", (event) => {
      const node = event.target.closest("[data-path]");
      if (!node) {
        showBlankMenu(event);
        return;
      }
      const entry = entryByPath(node.dataset.path);
      if (entry) showEntryMenu(event, entry);
    });

    document.addEventListener("contextmenu", (event) => {
      if (event.target.closest(".preview-card, .dialog-card, .menu, input, textarea")) return;
      if (event.target.closest("a")) return;
      if (event.target.closest(".row, .tile")) return;
      event.preventDefault();
    });

    ui.previewClose.addEventListener("click", closePreview);
    ui.previewPrev.addEventListener("click", () => previewStep(-1));
    ui.previewNext.addEventListener("click", () => previewStep(1));
    ui.previewDownload.addEventListener("click", (event) => event.stopPropagation());
    ui.preview.addEventListener("click", (event) => {
      if (event.target === ui.preview) closePreview();
    });

    document.addEventListener("click", (event) => {
      if (state.menuOpen && !event.target.closest("#menu, #moreBtn, #uploadBtn, [data-path]")) closeMenu();
    });
    window.addEventListener("resize", closeMenu);
    window.addEventListener("blur", closeMenu);

    window.addEventListener("dragenter", (event) => {
      if (!event.dataTransfer || !Array.from(event.dataTransfer.types || []).includes("Files")) return;
      event.preventDefault();
      state.dragDepth += 1;
      if (ui.app.hidden) return;
      setDropVisible(true);
    });
    window.addEventListener("dragover", (event) => {
      if (!event.dataTransfer || !Array.from(event.dataTransfer.types || []).includes("Files")) return;
      event.preventDefault();
      event.dataTransfer.dropEffect = "copy";
    });
    window.addEventListener("dragleave", (event) => {
      if (!event.dataTransfer) return;
      state.dragDepth = Math.max(0, state.dragDepth - 1);
      if (!state.dragDepth) setDropVisible(false);
    });
    window.addEventListener("drop", async (event) => {
      if (!event.dataTransfer) return;
      event.preventDefault();
      state.dragDepth = 0;
      setDropVisible(false);
      if (ui.app.hidden || (!state.token && !state.local)) return;
      const jobs = await jobsFromDrop(event.dataTransfer);
      if (jobs.length) uploadJobs(jobs);
      else toast("没有可上传的文件。", "error");
    });

    document.addEventListener("keydown", keydown);
    ui.token.setAttribute("autocapitalize", "off");
    ui.token.setAttribute("autocorrect", "off");
  }

  /* ------------------------------- start --------------------------------- */

  async function start() {
    bindEvents();
    if (location.hash.startsWith("#token=")) {
      const token = decodeURIComponent(location.hash.slice(7));
      ui.token.value = token;
      history.replaceState(null, "", location.pathname + location.search);
      if (token) {
        setBusy(ui.loginBtn, true, "正在连接…");
        try {
          await doLogin(token);
          ui.loginVersion.textContent = "Starfold " + (state.status.version || "");
          return;
        } catch (error) {
          showLogin(errorText(error));
          return;
        } finally {
          setBusy(ui.loginBtn, false);
        }
      }
    }
    if (state.token) {
      setBusy(ui.loginBtn, true, "正在连接…");
      try {
        await enterApp();
        ui.loginVersion.textContent = "Starfold " + (state.status.version || "");
        return;
      } catch (error) {
        if (!state.token) {
          ui.loginError.hidden = false;
          ui.loginError.textContent = errorText(error);
        } else {
          showLogin(errorText(error));
        }
      } finally {
        setBusy(ui.loginBtn, false);
      }
    }
    // 在本机（127.0.0.1）用浏览器打开时，服务端不校验令牌：先试一次状态接口，
    // 通过就直接进入，不必在登录页粘贴令牌。
    let localMode = false;
    try {
      const probe = await fetch("api/status", { credentials: "same-origin" });
      localMode = probe.ok;
    } catch {
      localMode = false;
    }
    if (localMode) {
      state.local = true;
      setBusy(ui.loginBtn, true, "正在连接…");
      try {
        await enterApp();
        ui.loginVersion.textContent = "Starfold " + (state.status.version || "");
        return;
      } catch (error) {
        state.local = false;
        showLogin(errorText(error));
        return;
      } finally {
        setBusy(ui.loginBtn, false);
      }
    }
    if (!ui.app.hidden && state.token) return;
    showLogin(ui.loginError.hidden ? "" : ui.loginError.textContent);
  }



  start();
})();
