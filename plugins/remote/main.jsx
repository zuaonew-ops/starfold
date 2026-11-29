// 远程连接插件：侧栏里的“远程连接”分组 + 远程设备对话框 + 访问范围对话框。
// 文件由 `npm run plugins` 构建成 plugins-dist/remote.js，安装时是一个单独的 .js。
// 所有宿主能力都从 window.__dirwiseHost 来（React、Dialog、ContextMenu、i18n、invoke、rw:// 工具）。

import { useEffect, useRef, useState } from "react";

const host = window.__dirwiseHost;

const ROW =
  "fw-sidebar-row mx-2 flex h-[28px] items-center gap-2 rounded-[6px] px-2 text-left text-[13px] text-primary";
const CONNECTIONS_KEY = "finder-remote-connections";
const COLLAPSED_KEY = "finder-remote-connections-collapsed";

function rowState(active, focused) {
  if (!active) return "";
  return focused ? "is-active" : "is-active-dim";
}

/* ------------------------------ uložená spojení ---------------------------- */

function loadConnections() {
  try {
    const raw = localStorage.getItem(CONNECTIONS_KEY);
    if (raw === null) return [];
    const parsed = JSON.parse(raw);
    if (!Array.isArray(parsed)) return [];
    const seen = new Set();
    const list = [];
    for (const item of parsed) {
      if (typeof item !== "object" || item === null) continue;
      const id = typeof item.id === "string" ? item.id.trim() : "";
      if (id === "" || seen.has(id.toLowerCase())) continue;
      seen.add(id.toLowerCase());
      list.push({
        id,
        name: typeof item.name === "string" && item.name.trim() !== "" ? item.name : id,
        scope: typeof item.scope === "string" && host.remote.isRemote(item.scope) ? item.scope : null,
      });
    }
    return list;
  } catch {
    return [];
  }
}

function saveConnections(list) {
  try {
    localStorage.setItem(CONNECTIONS_KEY, JSON.stringify(list));
  } catch {
    // Bez úložiště spojení vydrží aspoň do konce běhu.
  }
}

/** Dialog pluginu musí hostiteli říct, že má vypnout klávesové zkratky. */
function usePluginModal() {
  useEffect(() => {
    host.ui.pushModal();
    return () => host.ui.popModal();
  }, []);
}

/* --------------------------------- řádky ---------------------------------- */

function EntryRow({ entry, active, windowFocused, onNavigate }) {
  const capacity =
    entry.total_bytes != null && entry.free_bytes != null && entry.total_bytes > 0
      ? {
          free: entry.free_bytes,
          total: entry.total_bytes,
          usedPercent: Math.min(
            100,
            Math.max(0, Math.round(((entry.total_bytes - entry.free_bytes) / entry.total_bytes) * 100)),
          ),
        }
      : null;
  const capacityText =
    capacity === null
      ? null
      : host.t("drive.capacity", {
          free: host.formatSize(capacity.free, false),
          total: host.formatSize(capacity.total, false),
        });
  const isDrive = capacity !== null || /^[A-Za-z]:$/.test(entry.name);
  const Icon = isDrive ? host.icons.HardDrive : host.icons.Folder;

  // Tlačítko má šířku podle obsahu, proto ho pod zařízením přikurtujeme na
  // šířku řádku — jinak přeteče přes okraj sidebaru.
  const style =
    capacity === null
      ? { paddingLeft: 34 }
      : {
          paddingLeft: 34,
          height: "auto",
          alignItems: "flex-start",
          paddingTop: 6,
          paddingBottom: 6,
        };

  return (
    <button
      type="button"
      data-tooltip={entry.path}
      onClick={() => onNavigate(entry.path)}
      className={ROW + " w-[calc(100%-1rem)] " + rowState(active, windowFocused)}
      style={style}
    >
      <Icon
        size={15}
        strokeWidth={1.75}
        className="fw-sidebar-icon shrink-0"
        color={active ? "var(--accent)" : "var(--text-secondary)"}
        style={capacity === null ? undefined : { marginTop: 1 }}
      />
      <span className="flex min-w-0 flex-1 flex-col gap-1">
        <span className="truncate">{entry.name}</span>
        {capacity !== null && capacityText !== null && (
          <>
            <span
              role="progressbar"
              aria-label={capacityText}
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={capacity.usedPercent}
              className="block h-[5px] w-full overflow-hidden rounded-full"
              style={{ backgroundColor: "var(--border)" }}
            >
              <span
                className="block h-full rounded-full"
                style={{
                  width: capacity.usedPercent + "%",
                  backgroundColor: "var(--accent)",
                }}
              />
            </span>
            <span className="truncate text-[11px] leading-none text-secondary">{capacityText}</span>
          </>
        )}
      </span>
    </button>
  );
}

function StatusDot({ tone }) {
  const color = tone === "on" ? "var(--accent)" : tone === "wait" ? "#d5a021" : "var(--border)";
  return <span className="h-1.5 w-1.5 shrink-0 rounded-full" style={{ backgroundColor: color }} />;
}

function FieldButton({ children, onClick, disabled }) {
  return (
    <button
      type="button"
      onClick={onClick}
      disabled={disabled}
      className="shrink-0 rounded-md border border-line px-2 py-1 text-[11px] text-primary transition-colors hover:border-accent hover:text-accent disabled:opacity-40"
    >
      {children}
    </button>
  );
}

/* --------------------------- dialog vzdálených PC ------------------------- */

const DEFAULT_RELAY_PORT = "10499";

// 服务器只填 ip（或 ip:端口）；没写协议就补 http://，没写端口就补中转默认端口。
function normalizeServer(text) {
  let value = String(text || "").trim();
  if (value === "") return "";
  if (!/^https?:\/\//i.test(value)) value = "http://" + value;
  const match = value.match(/^(https?:\/\/)([^/?#]+)(.*)$/i);
  if (match === null) return value;
  const [, scheme, host, rest] = match;
  const hasPort = /:\d+$/.test(host) || /^\[[^\]]+\]$/.test(host);
  const withPort = hasPort ? host : host + ":" + DEFAULT_RELAY_PORT;
  return (scheme + withPort + rest).replace(/\/+$/, "");
}

function DevicesDialog({ onClose, onConnect }) {
  usePluginModal();
  const [status, setStatus] = useState(null);
  const [devices, setDevices] = useState([]);
  const [devicesError, setDevicesError] = useState(null);
  const [nameText, setNameText] = useState("");
  const [urlText, setUrlText] = useState("");
  const [passwordText, setPasswordText] = useState("");
  const [error, setError] = useState(null);
  const [busy, setBusy] = useState(false);
  const [fetching, setFetching] = useState(false);
  const nameDirty = useRef(false);
  const urlDirty = useRef(false);
  const passwordDirty = useRef(false);
  const activeRef = useRef(true);

  function applyStatus(next) {
    setStatus(next);
    if (!nameDirty.current) setNameText(next.device_name);
    if (!urlDirty.current) setUrlText(next.relay_url);
    if (!passwordDirty.current) setPasswordText(next.password === undefined ? "" : next.password);
  }

  async function load() {
    let next = null;
    try {
      next = await host.invoke("relay_status");
      if (!activeRef.current) return;
      applyStatus(next);
    } catch (err) {
      if (activeRef.current) setError(host.errorText(err));
    }
    // Rozepsaná adresa se nesmí přepsat automatickou obnovou.
    if (urlDirty.current || next === null) return;
    if (next.relay_url.trim() === "") {
      setDevices([]);
      setDevicesError(null);
      return;
    }
    try {
      const list = await host.invoke("relay_devices");
      if (!activeRef.current) return;
      setDevices(list);
      setDevicesError(null);
    } catch (err) {
      if (activeRef.current) setDevicesError(host.errorText(err));
    }
  }

  useEffect(() => {
    activeRef.current = true;
    void load();
    const timer = window.setInterval(() => void load(), 4000);
    return () => {
      activeRef.current = false;
      window.clearInterval(timer);
    };
  }, []);

  async function toggleEnabled(enabled) {
    if (busy) return;
    const serverUrl = normalizeServer(urlText);
    if (enabled) {
      if (serverUrl === "") {
        setError(host.t("relay.needServer"));
        return;
      }
      if (!/^https?:\/\/\S+$/i.test(serverUrl)) {
        setError(host.t("relay.addressInvalid"));
        return;
      }
    }
    setBusy(true);
    setError(null);
    try {
      if (enabled && status !== null && (serverUrl !== status.relay_url || passwordText !== status.password)) {
        const saved = await host.invoke("relay_set_relay_url", { url: serverUrl, password: passwordText });
        urlDirty.current = false;
        passwordDirty.current = false;
        applyStatus(saved);
      }
      const next = await host.invoke("relay_set_enabled", { enabled });
      applyStatus(next);
      window.setTimeout(() => void load(), 700);
    } catch (err) {
      setError(host.errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function saveName() {
    const name = nameText.trim();
    if (name === "") {
      setError(host.t("relay.nameInvalid"));
      return;
    }
    setBusy(true);
    setError(null);
    try {
      const next = await host.invoke("relay_set_device_name", { name });
      nameDirty.current = false;
      applyStatus(next);
    } catch (err) {
      setError(host.errorText(err));
    } finally {
      setBusy(false);
    }
  }

  async function fetchDevices() {
    if (busy || fetching) return;
    const url = normalizeServer(urlText);
    if (url === "") {
      setError(host.t("relay.needServer"));
      return;
    }
    if (!/^https?:\/\/\S+$/i.test(url)) {
      setError(host.t("relay.addressInvalid"));
      return;
    }
    setFetching(true);
    setError(null);
    try {
      if (status === null || url !== status.relay_url || passwordText !== status.password) {
        const next = await host.invoke("relay_set_relay_url", { url, password: passwordText });
        if (!activeRef.current) return;
        urlDirty.current = false;
        passwordDirty.current = false;
        applyStatus(next);
      }
      const list = await host.invoke("relay_devices");
      if (!activeRef.current) return;
      setDevices(list);
      setDevicesError(null);
      urlDirty.current = false;
      passwordDirty.current = false;
    } catch (err) {
      if (activeRef.current) setError(host.errorText(err));
    } finally {
      if (activeRef.current) setFetching(false);
    }
  }

  const others = devices.filter((device) => device.id !== (status === null ? undefined : status.device_id));
  const tone = status === null || !status.enabled ? "off" : status.connected ? "on" : "wait";
  const statusLabel =
    status === null
      ? host.t("relay.checking")
      : !status.enabled
        ? host.t("relay.off")
        : status.connected
          ? host.t("relay.connected")
          : host.t("relay.connecting");

  return (
    <host.Dialog
      label={host.t("relay.title")}
      width={720}
      onClose={onClose}
      actions={[
        { label: host.t("relay.refreshNow"), onClick: () => void load(), disabled: busy },
        { label: host.t("common.close"), onClick: onClose },
      ]}
    >
      <div>
        <h2 className="text-[14px] font-semibold text-primary">{host.t("relay.title")}</h2>
        <p className="mt-1 text-[12px] leading-relaxed text-secondary">{host.t("relay.subtitle")}</p>
      </div>

      {status === null ? (
        <p className="border-t border-line pt-3 text-[12px] text-secondary">
          {error === null ? host.t("relay.checking") : error}
        </p>
      ) : (
        <div className="flex max-h-[62vh] flex-col gap-3 overflow-y-auto pr-0.5">
          <div
            className="flex items-center justify-between gap-4 rounded-lg border border-line px-3 py-2"
            style={{ backgroundColor: "var(--bg-window)" }}
          >
            <span className="flex min-w-0 items-center gap-2 text-[12px] text-primary">
              <StatusDot tone={tone} />
              <span className="truncate">{host.t("relay.thisPc")}</span>
              <span className="truncate text-[11px] text-secondary">{status.device_name}</span>
            </span>
            <span className="shrink-0 text-[11px] text-secondary">{statusLabel}</span>
          </div>

          {(error !== null || status.last_error !== null) && (
            <p
              className="rounded-lg border border-line p-2.5 text-[11px] leading-relaxed"
              style={{ color: "var(--danger)" }}
            >
              {host.t("relay.error")} {error === null ? status.last_error : error}
            </p>
          )}

          <section className="flex flex-col gap-2 border-t border-line pt-3">
            <label className="flex items-start gap-2 text-[12px] text-primary">
              <input
                type="checkbox"
                checked={status.enabled}
                disabled={busy}
                onChange={(event) => void toggleEnabled(event.target.checked)}
                className="mt-0.5"
              />
              <span className="flex flex-col gap-1">
                <span>{host.t("relay.enable")}</span>
                <span className="text-[10px] leading-relaxed text-secondary">{host.t("relay.enableHint")}</span>
              </span>
            </label>
            {!status.enabled && (
              <p className="pl-[24px] text-[10px] leading-relaxed text-secondary">{host.t("relay.disabledHint")}</p>
            )}

            <div className="mt-1 flex items-center gap-2">
              <span className="w-[112px] shrink-0 text-[11px] text-secondary">{host.t("relay.deviceName")}</span>
              <input
                type="text"
                value={nameText}
                maxLength={40}
                disabled={busy}
                spellCheck={false}
                onChange={(event) => {
                  nameDirty.current = true;
                  setNameText(event.target.value);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void saveName();
                  }
                }}
                className="min-w-0 flex-1 rounded-md border border-line bg-transparent px-2 py-1 text-[11px] text-primary outline-none focus:border-accent"
              />
              <FieldButton onClick={() => void saveName()} disabled={busy || nameText.trim() === status.device_name}>
                {host.t("relay.saveName")}
              </FieldButton>
            </div>

            <div className="flex items-center gap-2">
              <span className="w-[112px] shrink-0 text-[11px] text-secondary">{host.t("relay.server")}</span>
              <input
                type="text"
                value={urlText}
                placeholder={host.t("relay.serverPlaceholder")}
                disabled={busy || fetching}
                spellCheck={false}
                onChange={(event) => {
                  urlDirty.current = true;
                  setUrlText(event.target.value);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void fetchDevices();
                  }
                }}
                className="min-w-0 flex-1 rounded-md border border-line bg-transparent px-2 py-1 font-mono text-[11px] text-primary outline-none focus:border-accent"
                style={{ backgroundColor: "var(--bg-window)" }}
              />
            </div>

            <div className="flex items-center gap-2">
              <span className="w-[112px] shrink-0 text-[11px] text-secondary">{host.t("relay.password")}</span>
              <input
                type="password"
                value={passwordText}
                placeholder={host.t("relay.passwordPlaceholder")}
                disabled={busy || fetching}
                spellCheck={false}
                autoComplete="off"
                onChange={(event) => {
                  passwordDirty.current = true;
                  setPasswordText(event.target.value);
                }}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void fetchDevices();
                  }
                }}
                className="min-w-0 flex-1 rounded-md border border-line bg-transparent px-2 py-1 text-[11px] text-primary outline-none focus:border-accent"
                style={{ backgroundColor: "var(--bg-window)" }}
              />
              <FieldButton onClick={() => void fetchDevices()} disabled={busy || fetching}>
                {fetching ? host.t("relay.fetching") : host.t("relay.fetch")}
              </FieldButton>
            </div>
          </section>

          <section className="flex flex-col gap-2 border-t border-line pt-3">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="text-[12px] font-semibold text-primary">{host.t("relay.devices")}</h3>
              <span className="text-[10px] text-secondary">{host.t("relay.found", { count: others.length })}</span>
            </div>
            <p className="text-[10px] leading-relaxed text-secondary">{host.t("relay.devicesHint")}</p>
            {devicesError !== null && (
              <p className="text-[10px] leading-relaxed" style={{ color: "var(--danger)" }}>
                {host.t("relay.devicesError")} {devicesError}
              </p>
            )}
            {others.length > 0 && (
              <div className="flex flex-col overflow-hidden rounded-lg border border-line">
                {others.map((device, index) => (
                  <div
                    key={device.id}
                    className={
                      index === 0
                        ? "flex items-center gap-2 px-2.5 py-2"
                        : "flex items-center gap-2 border-t border-line px-2.5 py-2"
                    }
                  >
                    <StatusDot tone="on" />
                    <span className="flex min-w-0 flex-1 flex-col">
                      <span className="truncate text-[11px] text-primary">{device.name}</span>
                      <span className="truncate font-mono text-[10px] text-secondary">
                        {device.id} · v{device.version === "" ? "?" : device.version}
                      </span>
                    </span>
                    <FieldButton onClick={() => onConnect(device)}>{host.t("relay.connect")}</FieldButton>
                  </div>
                ))}
              </div>
            )}
            {others.length === 0 && (
              <p
                className="rounded-lg border border-line px-2.5 py-2 text-[11px] leading-relaxed text-secondary"
                style={{ backgroundColor: "var(--bg-window)" }}
              >
                {host.t("relay.noDevices")}
              </p>
            )}
          </section>

          <p
            className="rounded-lg border border-line p-2.5 text-[10px] leading-relaxed text-secondary"
            style={{ backgroundColor: "var(--bg-window)" }}
          >
            {host.t("relay.warning")}
          </p>
        </div>
      )}
    </host.Dialog>
  );
}

/* ------------------------- dialog povolené složky ------------------------- */

function ScopeDialog({ connection, onClose, onSave }) {
  usePluginModal();
  const [path, setPath] = useState(() => host.remote.home(connection.id));
  const [entries, setEntries] = useState([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState(null);

  useEffect(() => {
    let active = true;
    setLoading(true);
    setError(null);
    setEntries([]);
    host.remote
      .list(path, false, true)
      .then((list) => {
        if (!active) return;
        setEntries(
          list
            .filter((entry) => entry.is_dir)
            .sort((a, b) => a.name.localeCompare(b.name, "zh-CN", { sensitivity: "base" })),
        );
      })
      .catch((err) => {
        if (active) setError(host.errorText(err));
      })
      .finally(() => {
        if (active) setLoading(false);
      });
    return () => {
      active = false;
    };
  }, [path]);

  const parsed = host.remote.parse(path);
  const up = host.remote.parentPath(path);
  const atRoot = parsed === null || parsed.inner === "";
  const location = atRoot ? host.t("remote.allDisks") : parsed.inner.replace(/\//g, "\\");

  return (
    <host.Dialog
      label={host.t("remote.scopeTitle")}
      width={560}
      onClose={onClose}
      closeOnOverlay={false}
      leftAction={{ label: host.t("remote.scopeAll"), onClick: () => onSave(null) }}
      actions={[
        { label: host.t("common.cancel"), onClick: onClose },
        {
          label: host.t("remote.scopeUse"),
          kind: "primary",
          disabled: atRoot,
          onClick: () => onSave(path),
        },
      ]}
    >
      <div>
        <h2 className="text-[14px] font-semibold text-primary">{host.t("remote.scopeTitle")}</h2>
        <p className="mt-1 text-[12px] leading-relaxed text-secondary">
          {host.t("remote.scopeHint", { device: connection.name })}
        </p>
      </div>

      <div
        className="flex items-center gap-2 rounded-lg border border-line px-2.5 py-2"
        style={{ backgroundColor: "var(--bg-window)" }}
      >
        <button
          type="button"
          aria-label={host.t("remote.scopeUp")}
          data-tooltip={host.t("remote.scopeUp")}
          disabled={up === null}
          onClick={() => {
            if (up !== null) setPath(up);
          }}
          className="flex h-6 w-6 shrink-0 items-center justify-center rounded border border-line text-secondary transition-colors hover:border-accent hover:text-accent disabled:opacity-35"
        >
          <host.icons.ArrowUp size={13} strokeWidth={2} />
        </button>
        <host.icons.Folder size={15} strokeWidth={1.75} className="shrink-0 text-secondary" />
        <code className="min-w-0 flex-1 select-all truncate font-mono text-[11px] text-primary" title={path}>
          {location}
        </code>
      </div>

      <div className="flex max-h-[44vh] min-h-[150px] flex-col overflow-y-auto rounded-lg border border-line">
        {loading ? (
          <p className="px-3 py-3 text-[12px] text-secondary">{host.t("remote.scopeLoading")}</p>
        ) : error !== null ? (
          <p className="px-3 py-3 text-[12px]" style={{ color: "var(--danger)" }}>
            {error}
          </p>
        ) : entries.length === 0 ? (
          <p className="px-3 py-3 text-[12px] text-secondary">{host.t("remote.scopeEmpty")}</p>
        ) : (
          entries.map((entry, index) => {
            const isDrive = /^[A-Za-z]:$/.test(entry.name);
            const Icon = isDrive ? host.icons.HardDrive : host.icons.Folder;
            const child = host.remote.join(path, entry.name);
            return (
              <div
                key={entry.path}
                className={
                  "flex items-center gap-1.5 px-2 py-1.5" + (index > 0 ? " border-t border-line" : "")
                }
              >
                <button
                  type="button"
                  onClick={() => setPath(child)}
                  className="flex min-w-0 flex-1 items-center gap-2 rounded px-1 py-0.5 text-left text-[12px] text-primary hover:bg-hover"
                >
                  <Icon size={15} strokeWidth={1.75} className="shrink-0 text-secondary" />
                  <span className="truncate">{entry.name}</span>
                  <host.icons.ChevronRight size={13} strokeWidth={2} className="ml-auto shrink-0 text-secondary" />
                </button>
                <button
                  type="button"
                  onClick={() => onSave(child)}
                  className="shrink-0 rounded border border-line px-2 py-1 text-[10px] text-secondary transition-colors hover:border-accent hover:text-accent"
                >
                  {host.t("remote.scopePick")}
                </button>
              </div>
            );
          })
        )}
      </div>

      <p className="text-[10px] leading-relaxed text-secondary">{host.t("remote.scopeFooter")}</p>
    </host.Dialog>
  );
}

/* ------------------------------ sekce sidebaru ---------------------------- */

function RemoteSection({ currentPath, windowFocused, navigate }) {
  const [connections, setConnections] = useState(loadConnections);
  const [collapsed, setCollapsed] = useState(() => {
    try {
      return localStorage.getItem(COLLAPSED_KEY) === "1";
    } catch {
      return false;
    }
  });
  const [expanded, setExpanded] = useState(() => new Set());
  const [children, setChildren] = useState({});
  const [loadedFor, setLoadedFor] = useState({});
  const [loading, setLoading] = useState(null);
  const [error, setError] = useState(null);
  const [menu, setMenu] = useState(null);
  const [devicesOpen, setDevicesOpen] = useState(false);
  const [scopeFor, setScopeFor] = useState(null);

  // Spojení jsou uložená v localStorage; jména a rozsahy drží hostův remote.ts.
  useEffect(() => {
    saveConnections(connections);
    for (const connection of connections) {
      host.remote.setName(connection.id, connection.name);
      host.remote.applyScope(connection.id, connection.scope);
    }
  }, [connections]);

  function toggleCollapsed() {
    setCollapsed((current) => {
      const next = !current;
      try {
        localStorage.setItem(COLLAPSED_KEY, next ? "1" : "0");
      } catch {
        // Bez úložiště se jen nezapamatuje.
      }
      return next;
    });
  }

  async function loadChildren(connection) {
    const source = host.remote.home(connection.id);
    if (loadedFor[connection.id] === source && children[connection.id] !== undefined) return;
    setLoading(connection.id);
    setError(null);
    try {
      const entries = await host.remote.list(source, false);
      setChildren((current) => ({
        ...current,
        [connection.id]: entries
          .filter((entry) => entry.is_dir)
          .sort((a, b) => a.name.localeCompare(b.name, "zh-CN", { sensitivity: "base" })),
      }));
      setLoadedFor((current) => ({ ...current, [connection.id]: source }));
    } catch (err) {
      setError(host.errorText(err));
      setChildren((current) => ({ ...current, [connection.id]: [] }));
    } finally {
      setLoading((current) => (current === connection.id ? null : current));
    }
  }

  async function toggleExpanded(connection) {
    if (expanded.has(connection.id)) {
      setExpanded((current) => {
        const next = new Set(current);
        next.delete(connection.id);
        return next;
      });
      return;
    }
    setExpanded((current) => new Set(current).add(connection.id));
    await loadChildren(connection);
  }

  function inDevice(id) {
    const parsed = currentPath === null ? null : host.remote.parse(currentPath);
    return parsed !== null && parsed.device.toLowerCase() === id.toLowerCase();
  }

  function connect(device) {
    const existing = connections.find((item) => item.id === device.id);
    setConnections((current) =>
      current.some((item) => item.id === device.id)
        ? current.map((item) => (item.id === device.id ? { ...item, name: device.name } : item))
        : [...current, { id: device.id, name: device.name, scope: null }],
    );
    host.remote.setName(device.id, device.name);
    setDevicesOpen(false);
    navigate(existing !== undefined && existing.scope !== null ? existing.scope : host.remote.root(device.id));
  }

  function saveScope(id, scope) {
    setConnections((current) => current.map((item) => (item.id === id ? { ...item, scope } : item)));
    host.remote.changeScope(id, scope);
    setScopeFor(null);
  }

  function removeConnection(id) {
    setConnections((current) => current.filter((item) => item.id !== id));
  }

  function menuItems(connection) {
    return [
      { type: "item", label: host.t("remote.open"), onSelect: () => navigate(host.remote.home(connection.id)) },
      { type: "separator" },
      {
        type: "submenu",
        label: host.t("remote.scopeMenu"),
        items: [
          {
            type: "item",
            label: host.t("remote.allDisks"),
            checked: connection.scope === null,
            onSelect: () => saveScope(connection.id, null),
          },
          {
            type: "item",
            label: host.t("remote.chooseFolder"),
            onSelect: () => setScopeFor(connection),
          },
        ],
      },
      { type: "separator" },
      {
        type: "item",
        label: host.t("remote.remove"),
        danger: true,
        onSelect: () => removeConnection(connection.id),
      },
    ];
  }

  return (
    <div>
      <div className="fw-section-heading group flex items-center">
        <button
          type="button"
          onClick={toggleCollapsed}
          aria-expanded={!collapsed}
          className="flex min-w-0 flex-1 items-center gap-1 text-left"
        >
          <host.icons.ChevronDown
            size={12}
            strokeWidth={2.5}
            className={
              "fw-t-reveal shrink-0 opacity-0 group-hover:opacity-100" + (collapsed ? " -rotate-90" : "")
            }
          />
          <span className="truncate">{host.t("sidebar.remoteConnections")}</span>
        </button>
        <button
          type="button"
          data-tooltip={host.t("remote.add")}
          aria-label={host.t("remote.add")}
          onClick={() => setDevicesOpen(true)}
          className="fw-sidebar-icon flex h-4 w-4 shrink-0 items-center justify-center rounded text-secondary hover:text-primary"
        >
          <host.icons.Plus size={13} strokeWidth={2} />
        </button>
      </div>

      {!collapsed && (
        <nav className="flex flex-col pb-0.5">
          {connections.length === 0 && (
            <button
              type="button"
              onClick={() => setDevicesOpen(true)}
              className="mx-2 flex flex-col gap-0.5 rounded-[6px] px-2 py-1.5 text-left text-[12px] text-secondary hover:bg-hover"
            >
              <span>{host.t("remote.empty")}</span>
              <span className="text-[11px] text-accent">{host.t("remote.add")}</span>
            </button>
          )}

          {connections.map((connection) => {
            const isOpen = expanded.has(connection.id);
            const active = inDevice(connection.id);
            const items = children[connection.id] === undefined ? [] : children[connection.id];
            return (
              <div key={connection.id}>
                <div
                  className={ROW + " " + rowState(active, windowFocused)}
                  onContextMenu={(event) => {
                    event.preventDefault();
                    event.stopPropagation();
                    setMenu({ connection, x: event.clientX, y: event.clientY });
                  }}
                >
                  <button
                    type="button"
                    data-tooltip={isOpen ? host.t("remote.collapse") : host.t("remote.expand")}
                    aria-label={isOpen ? host.t("remote.collapse") : host.t("remote.expand")}
                    aria-expanded={isOpen}
                    onClick={() => void toggleExpanded(connection)}
                    className="flex h-4 w-4 shrink-0 items-center justify-center text-secondary hover:text-primary"
                  >
                    <host.icons.ChevronRight
                      size={13}
                      strokeWidth={2}
                      className={isOpen ? "rotate-90" : ""}
                    />
                  </button>
                  <button
                    type="button"
                    data-tooltip={connection.scope === null ? host.t("remote.allDisks") : connection.scope}
                    onClick={() => navigate(host.remote.home(connection.id))}
                    className="flex min-w-0 flex-1 items-center gap-2 text-left"
                  >
                    <host.icons.Monitor
                      size={16}
                      strokeWidth={1.75}
                      className="fw-sidebar-icon shrink-0"
                      color={active ? "var(--accent)" : "var(--text-secondary)"}
                    />
                    <span className="truncate">{connection.name}</span>
                  </button>
                </div>

                {isOpen && loading === connection.id && (
                  <p className="mx-2 pl-[42px] text-[11px] text-secondary">{host.t("remote.loading")}</p>
                )}

                {isOpen &&
                  items.map((entry) => (
                    <EntryRow
                      key={entry.path}
                      entry={entry}
                      active={currentPath !== null && host.remote.samePath(entry.path, currentPath)}
                      windowFocused={windowFocused}
                      onNavigate={navigate}
                    />
                  ))}

                {isOpen && error !== null && (
                  <p className="mx-2 pl-[42px] text-[11px]" style={{ color: "var(--danger)" }}>
                    {host.t("remote.error")} {error}
                  </p>
                )}
              </div>
            );
          })}
        </nav>
      )}

      {menu !== null && (
        <host.ContextMenu x={menu.x} y={menu.y} items={menuItems(menu.connection)} onClose={() => setMenu(null)} />
      )}

      {devicesOpen && <DevicesDialog onClose={() => setDevicesOpen(false)} onConnect={connect} />}

      {scopeFor !== null && (
        <ScopeDialog
          connection={scopeFor}
          onClose={() => setScopeFor(null)}
          onSave={(scope) => saveScope(scopeFor.id, scope)}
        />
      )}
    </div>
  );
}

export function activate(api) {
  api.ui.registerSidebarSection({ id: "remote", order: 10, component: RemoteSection });
}
