import { invoke as tauriInvoke } from "@tauri-apps/api/core";

import type { DeleteReport, ItemFailure, OnConflict } from "../fileops";
import type { FileEntry, FileProperties, OpResult, StatResult } from "../types";

/**
 * Vzdálená cesta v hlavním okně: `rw://<id zařízení>/<cesta uvnitř Windows>\`.
 *
 * Zařízení samo je kořen ("rw://abc/"), disk je "rw://abc/C:" a běžná složka
 * "rw://abc/C:/Users". Uvnitř se vždy používají dopředná lomítka, aby se cesta
 * dala skládat stejně jako URL a nemíchala se s lokálními zpětnými lomítky.
 */
const SCHEME = "rw://";
const deviceNames = new Map<string, string>();

/** Volitelný limit, kam až se z tohohle počítače dá přes vzdálenou cestu dojít. */
const SCOPES_KEY = "finder-remote-scopes";
const remoteScopes = new Map<string, string>();

try {
  const raw = localStorage.getItem(SCOPES_KEY);
  const parsed: unknown = raw ? JSON.parse(raw) : {};
  if (typeof parsed === "object" && parsed !== null) {
    for (const [id, scope] of Object.entries(parsed)) {
      if (typeof scope === "string" && scope.toLowerCase().startsWith(SCHEME)) {
        remoteScopes.set(id.toLowerCase(), scope);
      }
    }
  }
} catch {
  // Bez úložiště limit po restartu zmizí; samotné připojení funguje dál.
}

function writeScopes(): void {
  try {
    localStorage.setItem(SCOPES_KEY, JSON.stringify(Object.fromEntries(remoteScopes)));
  } catch {
    // Paměť vydrží aspoň do konce běhu aplikace.
  }
}

export function remoteScope(device: string): string | null {
  return remoteScopes.get(device.toLowerCase()) ?? null;
}

/** `null` = celý počítač; jinak jediná složka, do které se smí. */
export function setRemoteScope(device: string, scope: string | null): void {
  const id = device.toLowerCase();
  if (scope === null) {
    remoteScopes.delete(id);
  } else {
    const parsed = parseRemotePath(scope);
    if (!parsed) return;
    if (parsed.inner === "") remoteScopes.delete(id);
    else remoteScopes.set(id, remotePath(parsed.device, parsed.inner));
  }
  writeScopes();
}

/** Výchozí bod připojení: omezená složka, nebo kořen počítače. */
export function remoteHome(device: string): string {
  return remoteScope(device) ?? remoteRoot(device);
}

/** Ověří, že cesta leží v povoleném rozsahu. Prázdný rozsah = celý počítač. */
export function assertRemoteAllowed(path: string): void {
  const parsed = parseRemotePath(path);
  if (!parsed) return;
  const scope = parseRemotePath(remoteScope(parsed.device) ?? "");
  if (!scope) return;

  const current = parsed.inner.toLowerCase();
  const limit = scope.inner.toLowerCase();
  if (current === limit || current.startsWith(limit + "/")) return;
  throw new Error("只能访问这台电脑上指定的文件夹。");
}

export function setRemoteDeviceName(id: string, name: string): void {
  deviceNames.set(id.toLowerCase(), name);
}

export function remoteDeviceName(id: string): string | null {
  return deviceNames.get(id.toLowerCase()) ?? null;
}

export type RemotePath = { device: string; inner: string };

export function parseRemotePath(path: string): RemotePath | null {
  if (!path.toLowerCase().startsWith(SCHEME)) return null;

  const rest = path.slice(SCHEME.length);
  const slash = rest.indexOf("/");
  const device = slash < 0 ? rest : rest.slice(0, slash);
  if (device === "") return null;

  let inner = slash < 0 ? "" : rest.slice(slash + 1);
  inner = inner
    .replace(/\\/g, "/")
    .replace(/\/+$/g, "")
    .replace(/^\/+/, "");

  return { device, inner };
}

export function isRemotePath(path: string): boolean {
  return parseRemotePath(path) !== null;
}

export function remoteRoot(device: string): string {
  return `${SCHEME}${device}/`;
}

export function remotePath(device: string, inner: string): string {
  const clean = inner
    .replace(/\\/g, "/")
    .replace(/\/+/g, "/")
    .replace(/^\/+|\/+$/g, "");
  return `${remoteRoot(device)}${clean}`;
}

/** Cesta uvnitř Windows pro HTTP API — zpětné lomítky, kořen disku s lomítkem. */
function nativePath(inner: string): string {
  const native = inner.replace(/\//g, "\\");
  return /^[A-Za-z]:$/.test(native) ? `${native}\\` : native;
}

/** Cesta z API zpět do rw:// pod podílem daného zařízení. */
function displayPath(device: string, native: string): string {
  const clean = native
    .replace(/\\/g, "/")
    .replace(/^\/+/, "")
    .replace(/\/+$/, "");
  return remotePath(device, clean);
}

export function remoteJoin(dir: string, name: string): string {
  if (isRemotePath(dir)) {
    const base = dir.replace(/\/+$/, "");
    return `${base}/${name.replace(/^\/+|\/+$/g, "")}`;
  }
  return dir.endsWith("\\") ? dir + name : `${dir}\\${name}`;
}

function localJoin(dir: string, name: string): string {
  return dir.endsWith("\\") ? dir + name : `${dir}\\${name}`;
}

function lastSegment(path: string): string {
  const parts = path.split(/[\\/]/).filter(Boolean);
  return parts[parts.length - 1] ?? path;
}

/* ---------------------------------- HTTP ---------------------------------- */

type ApiEnvelope<T> = { status: number; data: T };

export class RemoteHttpError extends Error {
  constructor(
    message: string,
    readonly status: number,
    readonly data: unknown,
  ) {
    super(message);
  }
}

function errorMessage(data: unknown, status: number): string {
  if (typeof data === "object" && data !== null && "error" in data) {
    const message = (data as { error?: unknown }).error;
    if (typeof message === "string" && message !== "") return message;
  }
  return `HTTP ${status}`;
}

async function api<T>(
  device: string,
  method: "GET" | "POST",
  path: string,
  query?: Record<string, string>,
  body?: unknown,
): Promise<T> {
  const result = await tauriInvoke<ApiEnvelope<T>>("relay_api", {
    id: device,
    method,
    path,
    query: query ?? null,
    body: body ?? null,
  });

  if (result.status < 200 || result.status >= 300) {
    throw new RemoteHttpError(errorMessage(result.data, result.status), result.status, result.data);
  }
  return result.data;
}

export type RemoteRoot = {
  path: string;
  label: string;
  kind: string;
  id?: string | null;
  letter?: string | null;
  total_bytes?: number | null;
  free_bytes?: number | null;
  enabled: boolean;
  missing: boolean;
};

export type RemoteStatus = {
  version: string;
  platform: string;
  separator: string;
  roots: RemoteRoot[];
  home?: string | null;
};

export function remoteStatus(device: string): Promise<RemoteStatus> {
  return api<RemoteStatus>(device, "GET", "/api/status");
}

function rootEntry(device: string, root: RemoteRoot): FileEntry {
  const label = root.label || (root.letter ? `${root.letter}:` : lastSegment(root.path));
  return {
    name: label,
    path: displayPath(device, root.path),
    is_dir: true,
    size: root.total_bytes ?? 0,
    total_bytes: root.total_bytes ?? undefined,
    free_bytes: root.free_bytes ?? undefined,
    modified: 0,
    created: 0,
    extension: "",
    hidden: false,
    is_symlink: false,
  };
}

function toEntry(device: string, raw: FileEntry): FileEntry {
  return { ...raw, path: displayPath(device, raw.path) };
}

/** Seznam položek jedné vzdálené složky (nebo kořene zařízení).
 *  `ignoreScope` používá dialog rozsahu, který musí umět projít celý počítač
 *  i tehdy, když už nějaké omezení platí. */
export async function remoteList(path: string, showHidden = false, ignoreScope = false): Promise<FileEntry[]> {
  const remote = parseRemotePath(path);
  if (remote === null) throw new Error("不是远程路径");

  if (remote.inner === "") {
    const scoped = ignoreScope ? null : remoteScope(remote.device);
    if (scoped !== null) return remoteList(scoped, showHidden);
    const status = await remoteStatus(remote.device);
    return status.roots.filter((root) => root.enabled && !root.missing).map((root) => rootEntry(remote.device, root));
  }
  if (!ignoreScope) assertRemoteAllowed(path);

  const data = await api<{ entries: FileEntry[] }>(remote.device, "GET", "/api/list", {
    path: nativePath(remote.inner),
    hidden: showHidden ? "1" : "0",
  });
  return data.entries.map((entry) => toEntry(remote.device, entry));
}

export async function remoteSearch(
  path: string,
  query: string,
  maxResults: number,
  showHidden: boolean,
): Promise<FileEntry[]> {
  const remote = parseRemotePath(path);
  if (remote === null) throw new Error("不是远程路径");
  assertRemoteAllowed(path);

  const data = await api<{ entries: FileEntry[]; truncated: boolean }>(remote.device, "GET", "/api/search", {
    path: nativePath(remote.inner),
    q: query,
    hidden: showHidden ? "1" : "0",
    limit: String(maxResults),
  });
  return data.entries.map((entry) => toEntry(remote.device, entry));
}

/** Položka podle cesty; null = v dané složce není. */
export async function remoteStat(path: string): Promise<FileEntry | null> {
  const remote = parseRemotePath(path);
  if (remote === null) return null;

  if (remote.inner === "") {
    return null;
  }
  assertRemoteAllowed(path);

  const parts = remote.inner.split("/").filter(Boolean);
  if (parts.length === 1 && /^[A-Za-z]:$/.test(parts[0])) {
    const status = await remoteStatus(remote.device);
    const target = parts[0].toUpperCase();
    const found = status.roots.find((root) => {
      const rootInner = displayPath(remote.device, root.path).slice(remoteRoot(remote.device).length);
      return rootInner.toUpperCase() === target;
    });
    return found ? rootEntry(remote.device, found) : null;
  }

  const parentInner = parts.slice(0, -1).join("/");
  const parent = parentInner === "" ? remoteRoot(remote.device) : remotePath(remote.device, parentInner);
  const entries = await remoteList(parent, true);
  const name = parts[parts.length - 1].toLowerCase();
  return entries.find((entry) => entry.name.toLowerCase() === name) ?? null;
}

export async function remoteStatMany(paths: string[]): Promise<StatResult[]> {
  return Promise.all(
    paths.map(async (path) => {
      try {
        const entry = await remoteStat(path);
        return { entry, missing: entry === null };
      } catch {
        return { entry: null, missing: false };
      }
    }),
  );
}

export async function remoteFreeSpace(path: string): Promise<number> {
  const remote = parseRemotePath(path);
  if (remote === null) return 0;
  const status = await remoteStatus(remote.device);

  const parts = remote.inner.split("/").filter(Boolean);
  if (parts.length > 0 && /^[A-Za-z]:$/.test(parts[0])) {
    const found = status.roots.find((root) => {
      const rootInner = displayPath(remote.device, root.path).slice(remoteRoot(remote.device).length);
      return rootInner.toUpperCase() === parts[0].toUpperCase();
    });
    return found?.free_bytes ?? 0;
  }

  return status.roots.reduce((sum, root) => sum + (root.free_bytes ?? 0), 0);
}

export async function remoteCanList(path: string): Promise<boolean> {
  try {
    await remoteList(path);
    return true;
  } catch {
    return false;
  }
}

export async function remoteProperties(path: string): Promise<FileProperties> {
  const entry = await remoteStat(path);
  if (entry === null) throw new Error("找不到项目");
  return {
    size: entry.size,
    created: entry.created,
    modified: entry.modified,
    accessed: entry.modified,
    is_dir: entry.is_dir,
    is_readonly: false,
    is_hidden: entry.hidden,
  };
}

/* --------------------------------- operace -------------------------------- */

function remoteOf(paths: string[]): RemotePath {
  const remote = parseRemotePath(paths[0] ?? "");
  if (remote === null) throw new Error("不是远程路径");
  for (const path of paths) {
    const other = parseRemotePath(path);
    if (other === null || other.device !== remote.device) {
      throw new Error("一次只能操作同一台远程设备上的项目");
    }
  }
  return remote;
}

export async function remoteDelete(paths: string[], permanent: boolean): Promise<DeleteReport> {
  if (paths.length === 0) return { deleted: [], failed: [] };
  for (const path of paths) assertRemoteAllowed(path);
  const remote = remoteOf(paths);

  const data = await api<{
    done?: number;
    failed?: { path: string; error: string }[];
  }>(remote.device, "POST", "/api/delete", undefined, {
    paths: paths.map((path) => nativePath(parseRemotePath(path)!.inner)),
    permanent,
  });

  // API vrací počet úspěchů, ne jejich cesty; úspěch = vstup bez záznamu v failed.
  const key = (native: string) => native.replace(/\//g, "\\").replace(/\\+$/, "").toLowerCase();
  const failedNative = new Set((data.failed ?? []).map((item) => key(item.path)));
  const deleted = paths
    .filter((path) => !failedNative.has(key(nativePath(parseRemotePath(path)!.inner))))
    .map((path) => displayPath(remote.device, nativePath(parseRemotePath(path)!.inner)));
  const failed: ItemFailure[] = (data.failed ?? []).map((item) => ({
    path: displayPath(remote.device, item.path),
    item: lastSegment(item.path),
    error: { key: "error.unknown", args: { detail: item.error } },
    admin: false,
  }));

  return { deleted, failed };
}

export async function remoteRename(path: string, name: string): Promise<string> {
  const remote = parseRemotePath(path);
  if (remote === null) throw new Error("不是远程路径");
  assertRemoteAllowed(path);

  const data = await api<{ path: string }>(remote.device, "POST", "/api/rename", undefined, {
    path: nativePath(remote.inner),
    name,
  });
  return displayPath(remote.device, data.path);
}

function splitExtension(name: string): [string, string] {
  const dot = name.lastIndexOf(".");
  if (dot <= 0) return [name, ""];
  return [name.slice(0, dot), name.slice(dot)];
}

async function uniqueRemoteName(device: string, dirInner: string, name: string, label: string): Promise<string> {
  const dir = remotePath(device, dirInner);
  const [base, extension] = splitExtension(name);
  let candidate = `${base}${label}${extension}`;
  for (let i = 2; i < 1000; i += 1) {
    const exists = await remoteStat(remoteJoin(dir, candidate));
    if (exists === null) return candidate;
    candidate = `${base}${label} (${i})${extension}`;
  }
  return `${base} (${Date.now()})${extension}`;
}

export async function remoteCreateFolder(dir: string, name: string): Promise<string> {
  const remote = parseRemotePath(dir);
  if (remote === null) throw new Error("不是远程路径");
  assertRemoteAllowed(dir);

  const [base, extension] = splitExtension(name);
  for (let i = 1; i < 1000; i += 1) {
    const candidate = i === 1 ? name : `${base} (${i})${extension}`;
    try {
      const data = await api<{ path: string }>(remote.device, "POST", "/api/mkdir", undefined, {
        path: nativePath(remote.inner),
        name: candidate,
      });
      return displayPath(remote.device, data.path);
    } catch (err: unknown) {
      if (err instanceof RemoteHttpError && err.status === 409) continue;
      throw err;
    }
  }
  throw new Error("无法创建文件夹");
}

export async function remoteCreateFile(dir: string, name: string): Promise<string> {
  const remote = parseRemotePath(dir);
  if (remote === null) throw new Error("不是远程路径");
  assertRemoteAllowed(dir);

  const [base, extension] = splitExtension(name);
  for (let i = 1; i < 1000; i += 1) {
    const candidate = i === 1 ? name : `${base} (${i})${extension}`;
    try {
      const data = await tauriInvoke<{ path: string }>("relay_create_file", {
        id: remote.device,
        dir: nativePath(remote.inner),
        name: candidate,
      });
      return displayPath(remote.device, data.path);
    } catch (err: unknown) {
      if (err instanceof Error && err.message.includes("已存在")) continue;
      throw err;
    }
  }
  throw new Error("无法创建文件");
}

/** Spuštění souboru na vzdáleném počítači: stáhne se do %TEMP% a otevře lokálně. */
export async function remoteOpen(path: string): Promise<void> {
  const remote = parseRemotePath(path);
  if (remote === null) throw new Error("不是远程路径");
  assertRemoteAllowed(path);
  await tauriInvoke<string>("relay_open", { id: remote.device, path: nativePath(remote.inner) });
}

export async function remoteText(
  path: string,
  maxBytes: number,
): Promise<{ text: string; truncated: boolean }> {
  const remote = parseRemotePath(path);
  if (remote === null) throw new Error("不是远程路径");
  assertRemoteAllowed(path);
  void maxBytes;
  return api<{ text: string; truncated: boolean }>(remote.device, "GET", "/api/text", {
    path: nativePath(remote.inner),
  });
}

export async function remoteBlobUrl(path: string): Promise<string | null> {
  const remote = parseRemotePath(path);
  if (remote === null) return null;
  assertRemoteAllowed(path);

  const data = await tauriInvoke<{ base64: string; content_type: string }>("relay_blob", {
    id: remote.device,
    path: nativePath(remote.inner),
  });
  const binary = atob(data.base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i += 1) bytes[i] = binary.charCodeAt(i);
  return URL.createObjectURL(new Blob([bytes], { type: data.content_type }));
}

/* ------------------------- kopírování a přesun ---------------------------- */

type TransferResponse = { done?: number; failed?: { path: string; error: string }[] };

async function remoteTransferSame(
  device: string,
  from: string,
  toDir: string,
  move: boolean,
  onConflict: OnConflict,
  copyLabel: string,
): Promise<OpResult> {
  const source = parseRemotePath(from)!;
  const target = parseRemotePath(toDir)!;
  assertRemoteAllowed(from);
  assertRemoteAllowed(toDir);

  if (onConflict === "skip" || onConflict === "rename") {
    const existing = await remoteStat(remoteJoin(toDir, lastSegment(source.inner)));
    if (existing !== null) {
      if (onConflict === "skip") {
        return { path: remoteJoin(toDir, existing.name), skipped_links: 0, skipped: true };
      }
      const entry = await remoteStat(from);
      if (entry?.is_dir) throw new Error("远程暂不支持为同名文件夹自动改名");
      const name = await uniqueRemoteName(device, target.inner, lastSegment(source.inner), copyLabel);
      const response = await tauriInvoke<{ path: string }>("relay_copy_file", {
        id: device,
        from: nativePath(source.inner),
        toDir: nativePath(target.inner),
        name,
        overwrite: false,
      });
      if (move) await remoteDelete([from], false);
      return { path: displayPath(device, response.path), skipped_links: 0, skipped: false };
    }
  }

  const body = {
    sources: [nativePath(source.inner)],
    dest: nativePath(target.inner),
    move,
    overwrite: onConflict === "replace",
  };

  try {
    const response = await api<TransferResponse>(device, "POST", "/api/transfer", undefined, body);
    const failure = response.failed?.[0];
    if (failure) throw new Error(failure.error);
    return { path: remoteJoin(toDir, lastSegment(source.inner)), skipped_links: 0, skipped: false };
  } catch (err: unknown) {
    if (err instanceof RemoteHttpError && err.status === 409) {
      throw new Error("目标文件夹中已有同名项目。");
    }
    throw err;
  }
}

async function uniqueLocalName(dir: string, name: string, label: string): Promise<string> {
  const [base, extension] = splitExtension(name);
  let candidate = `${base}${label}${extension}`;
  for (let i = 2; i < 1000; i += 1) {
    const stat = await tauriInvoke<StatResult[]>("stat_paths", { paths: [localJoin(dir, candidate)] });
    if (stat[0]?.missing) return candidate;
    candidate = `${base}${label} (${i})${extension}`;
  }
  return `${base} (${Date.now()})${extension}`;
}

async function localExists(path: string): Promise<boolean> {
  const stat = await tauriInvoke<StatResult[]>("stat_paths", { paths: [path] });
  return !stat[0]?.missing;
}

/**
 * Kopie/přesun mezi lokálním diskem a jedním vzdáleným zařízením, nebo uvnitř
 * jednoho zařízení. Zatím jen soubory — složky mezi světy jsou samostatná věc.
 */
export async function remoteCopyOrMove(
  from: string,
  toDir: string,
  move: boolean,
  onConflict: OnConflict,
  copyLabel: string,
): Promise<OpResult> {
  const source = parseRemotePath(from);
  const target = parseRemotePath(toDir);
  assertRemoteAllowed(from);
  assertRemoteAllowed(toDir);

  if (source !== null && target !== null) {
    if (source.device !== target.device) throw new Error("远程设备之间暂不支持直接复制");
    return remoteTransferSame(source.device, from, toDir, move, onConflict, copyLabel);
  }

  if (source === null && target !== null) {
    const stat = await tauriInvoke<StatResult[]>("stat_paths", { paths: [from] });
    if (stat[0]?.entry?.is_dir) throw new Error("本地和远程之间暂不支持复制文件夹");
    const name = lastSegment(from);
    let remoteName = name;

    if (onConflict !== "replace") {
      const exists = await remoteStat(remoteJoin(toDir, name));
      if (exists !== null) {
        if (onConflict === "skip") {
          return { path: remoteJoin(toDir, name), skipped_links: 0, skipped: true };
        }
        if (onConflict === "rename") {
          remoteName = await uniqueRemoteName(target.device, target.inner, name, copyLabel);
        } else {
          throw new Error("目标文件夹中已有同名项目。");
        }
      }
    }
    const uploaded = await tauriInvoke<{ path: string }>("relay_upload_local", {
      id: target.device,
      localPath: from,
      dir: nativePath(target.inner),
      name: remoteName,
      overwrite: onConflict === "replace",
    });
    if (move) {
      await tauriInvoke("delete_paths", { paths: [from], permanent: false, elevate: false });
    }
    return { path: displayPath(target.device, uploaded.path), skipped_links: 0, skipped: false };
  }

  if (source !== null && target === null) {
    const sourceEntry = await remoteStat(from);
    if (sourceEntry?.is_dir) throw new Error("本地和远程之间暂不支持复制文件夹");
    const name = lastSegment(source.inner);
    let localName = name;
    let destination = localJoin(toDir, localName);

    if (onConflict !== "replace" && (await localExists(destination))) {
      if (onConflict === "skip") return { path: destination, skipped_links: 0, skipped: true };
      if (onConflict === "rename") {
        localName = await uniqueLocalName(toDir, name, copyLabel);
        destination = localJoin(toDir, localName);
      } else {
        throw new Error("目标文件夹中已有同名项目。");
      }
    }

    const downloaded = await tauriInvoke<{ path: string }>("relay_download_local", {
      id: source.device,
      remotePath: nativePath(source.inner),
      dir: toDir,
      name: localName,
      overwrite: onConflict === "replace",
    });
    if (move) await remoteDelete([from], false);
    return { path: downloaded.path, skipped_links: 0, skipped: false };
  }

  throw new Error("不是远程复制");
}

export async function remoteDuplicate(path: string, copyLabel: string): Promise<OpResult> {
  const remote = parseRemotePath(path);
  if (remote === null) throw new Error("不是远程路径");
  assertRemoteAllowed(path);
  const entry = await remoteStat(path);
  if (entry === null) throw new Error("找不到项目");
  if (entry.is_dir) throw new Error("远程暂不支持复制文件夹");

  const parts = remote.inner.split("/").filter(Boolean);
  const dirInner = parts.slice(0, -1).join("/");
  const name = await uniqueRemoteName(remote.device, dirInner, entry.name, copyLabel);
  const data = await tauriInvoke<{ path: string }>("relay_copy_file", {
    id: remote.device,
    from: nativePath(remote.inner),
    toDir: nativePath(dirInner),
    name,
    overwrite: false,
  });
  return { path: displayPath(remote.device, data.path), skipped_links: 0, skipped: false };
}
