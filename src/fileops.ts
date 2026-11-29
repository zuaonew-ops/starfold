import { Channel, invoke as tauriInvoke, type InvokeArgs } from "@tauri-apps/api/core";

import { joinPath, splitPath } from "./format";
import { errorText, isMessageKey, t, type Params } from "./i18n";
import { getSnapshot, type TerminalPreference } from "./lib/storage";
import {
  isRemotePath,
  remoteCanList,
  remoteCopyOrMove,
  remoteCreateFile,
  remoteCreateFolder,
  remoteDelete,
  remoteDuplicate,
  remoteList,
  remoteOpen,
  remoteProperties,
  remoteRename,
  remoteSearch,
  remoteStatMany,
} from "./lib/remote";
import type { FileEntry, FileProperties, FolderStats, OpResult, StatResult } from "./types";

/* ------------------------------ chyby backendu ------------------------------ */

/** Chyba z Rustu (AppError): klíč do slovníku a parametry, i vnořené chyby. */
export type BackendError = { key: string; args?: Record<string, string | number | BackendError> };

function isBackendError(value: unknown): value is BackendError {
  return (
    typeof value === "object" &&
    value !== null &&
    typeof (value as { key?: unknown }).key === "string"
  );
}

/**
 * Jediné místo, kde se chyba z backendu mění na text — v jazyce UI v okamžiku
 * chyby. Neznámý klíč (novější backend) projde aspoň s parametry.
 */
export function localizeError(err: unknown): string {
  if (!isBackendError(err)) return errorText(err);

  const params: Params = {};
  for (const [name, value] of Object.entries(err.args ?? {})) {
    params[name] = typeof value === "object" ? localizeError(value) : value;
  }

  if (isMessageKey(err.key)) return t(err.key, params);
  return [err.key, ...Object.values(params)].join(" ");
}

/** Najde v chybě (i vnořené) první klíč z `keys`. */
function findKey(err: BackendError, keys: string[]): BackendError | null {
  if (keys.includes(err.key)) return err;
  for (const value of Object.values(err.args ?? {})) {
    if (isBackendError(value)) {
      const found = findKey(value, keys);
      if (found) return found;
    }
  }
  return null;
}

/**
 * Chyba z backendu: `message` je přeložený text (volající dál dělají jen
 * `errorText(err)`), `backend` původní `{ key, args }`.
 */
export class BackendFailure extends Error {
  constructor(readonly backend: BackendError) {
    super(localizeError(backend));
  }
}

function backendOf(err: unknown): BackendError | null {
  if (err instanceof BackendFailure) return err.backend;
  return isBackendError(err) ? err : null;
}

/** Technický detail neznámé chyby (kód a text Windows) — patří do rozbalení. */
export function errorDetail(err: unknown): string | undefined {
  const backend = backendOf(err);
  const unknown = backend && findKey(backend, ["error.unknown"]);
  const detail = unknown?.args?.detail;
  return typeof detail === "string" && detail.trim() !== "" ? detail : undefined;
}

/** Odepřený přístup přímo u položky (ne vnořený důvod) — pomohlo by „Pokračovat jako správce". */
export function needsAdmin(err: unknown): boolean {
  const backend = backendOf(err);
  if (!backend) return false;
  const direct = backend.key === "error.atPath" ? backend.args?.reason : backend;
  return isBackendError(direct) && direct.key === "error.permissionDenied";
}

/** Uživatel operaci zrušil (odmítnutá výzva UAC). */
export function isCancelled(err: unknown): boolean {
  const backend = backendOf(err);
  return backend !== null && findKey(backend, ["error.cancelled"]) !== null;
}

/**
 * invoke() se srozumitelnou chybou: místo objektu `{ key, args }` odmítne
 * BackendFailure s přeloženým textem.
 */
export async function invoke<T>(command: string, args?: InvokeArgs): Promise<T> {
  try {
    return await tauriInvoke<T>(command, args);
  } catch (err: unknown) {
    throw isBackendError(err) ? new BackendFailure(err) : err;
  }
}

/** Stav asociace složek a Win+E s Dirwise (HKCU, bez adminu). */
export type DefaultManagerStatus = {
  enabled: boolean;
  folder_open: boolean;
  win_e: boolean;
  /** Win+E je právě zachytávané hookem, dokud aplikace běží. */
  win_e_hook: boolean;
  managed: boolean;
  exe: string;
};

export function defaultFileManagerStatus(): Promise<DefaultManagerStatus> {
  return invoke<DefaultManagerStatus>("default_file_manager_status");
}

export function setDefaultFileManager(enabled: boolean): Promise<DefaultManagerStatus> {
  return invoke<DefaultManagerStatus>("set_default_file_manager", { enabled });
}

/** Jedna složka, kterou může vzdálený prohlížeč navštívit. */
export type RemoteRoot = {
  path: string;
  /** Prázdné u standardních složek; popisek se bere z `kind`/`id`. */
  label: string;
  kind: string;
  id: string | null;
  letter: string | null;
  total_bytes: number | null;
  free_bytes: number | null;
  enabled: boolean;
  missing: boolean;
};

export type RemoteStatus = {
  enabled: boolean;
  running: boolean;
  port: number;
  allow_lan: boolean;
  public_url: string;
  token: string;
  roots: RemoteRoot[];
  urls: string[];
  error: string | null;
  version: string;
};

/** Stav malého HTTP serveru pro prohlížeč (běží jen na tomto počítači). */
export function remoteAccessStatus(): Promise<RemoteStatus> {
  return invoke<RemoteStatus>("remote_access_status");
}

/** Zkusí server spustit podle uložené konfigurace (např. po chybě portu). */
export function remoteAccessEnsure(): Promise<RemoteStatus> {
  return invoke<RemoteStatus>("remote_access_ensure");
}

export function setRemoteAccessEnabled(enabled: boolean): Promise<RemoteStatus> {
  return invoke<RemoteStatus>("remote_access_set_enabled", { enabled });
}

export function setRemoteAccessPort(port: number): Promise<RemoteStatus> {
  return invoke<RemoteStatus>("remote_access_set_port", { port });
}

export function setRemoteAccessLan(allowLan: boolean): Promise<RemoteStatus> {
  return invoke<RemoteStatus>("remote_access_set_lan", { allowLan });
}

export function setRemoteAccessPublicUrl(publicUrl: string): Promise<RemoteStatus> {
  return invoke<RemoteStatus>("remote_access_set_public_url", { publicUrl });
}

export function setRemoteAccessRoots(paths: string[]): Promise<RemoteStatus> {
  return invoke<RemoteStatus>("remote_access_set_roots", { paths });
}

export function regenerateRemoteToken(): Promise<RemoteStatus> {
  return invoke<RemoteStatus>("remote_access_regenerate_token");
}

/** Otevře webové rozhraní v systémovém prohlížeči (adresa z RemoteStatus.urls). */
export function openRemoteUrl(url: string): Promise<void> {
  return invoke<void>("remote_access_open_url", { url });
}


/** 中转设备状态（本机 agent 是否已连上服务器）。 */
export type RelayStatus = {
  enabled: boolean;
  connected: boolean;
  device_id: string;
  device_name: string;
  relay_url: string;
  registry_url: string;
  share_url: string;
  last_error: string | null;
  version: string;
};

/** 中转服务器注册表里的一台在线设备。 */
export type RelayDevice = {
  id: string;
  name: string;
  version: string;
  url: string;
  token: string;
  online: boolean;
  share_url: string | null;
};

export function relayStatus(): Promise<RelayStatus> {
  return invoke<RelayStatus>("relay_status");
}

export function setRelayEnabled(enabled: boolean): Promise<RelayStatus> {
  return invoke<RelayStatus>("relay_set_enabled", { enabled });
}

export function setRelayDeviceName(name: string): Promise<RelayStatus> {
  return invoke<RelayStatus>("relay_set_device_name", { name });
}

export function setRelayUrl(url: string): Promise<RelayStatus> {
  return invoke<RelayStatus>("relay_set_relay_url", { url });
}

export function relayDevices(): Promise<RelayDevice[]> {
  return invoke<RelayDevice[]>("relay_devices");
}

/** Cesta předaná při startu (např. dvojklik na složku); null = žádná. */
export function startupPath(): Promise<string | null> {
  return invoke<string | null>("startup_path");
}

/* Tenké typované obálky nad Tauri commandy.
   Tauri převádí snake_case parametry na camelCase, proto toName / toDir. */

export function renamePath(from: string, toName: string): Promise<string> {
  if (isRemotePath(from)) return remoteRename(from, toName);
  return invoke<string>("rename_path", { from, toName });
}

/**
 * Položka, kterou se nepodařilo zpracovat: `path` = kde to selhalo (u složky
 * i soubor uvnitř), `item` = vybraná položka, `admin` = pomohlo by oprávnění správce.
 */
export type ItemFailure = { path: string; item: string; error: BackendError; admin: boolean };
export type DeleteReport = { deleted: string[]; failed: ItemFailure[] };

/** Celý výběr jednou operací shellu — do Koše, nebo trvale; `elevate` = jako správce (UAC). */
export async function deletePaths(paths: string[], permanent: boolean, elevate = false): Promise<DeleteReport> {
  const remote = paths.filter(isRemotePath);
  const local = paths.filter((path) => !isRemotePath(path));

  if (remote.length === 0) return invoke<DeleteReport>("delete_paths", { paths, permanent, elevate });
  if (local.length === 0) return remoteDelete(remote, permanent);

  // Smíšený výběr: lokální část jde lokálním backendem, vzdálená přes HTTP API.
  const localReport = await invoke<DeleteReport>("delete_paths", { paths: local, permanent, elevate });
  const remoteReport = await remoteDelete(remote, permanent);
  return {
    deleted: [...localReport.deleted, ...remoteReport.deleted],
    failed: [...localReport.failed, ...remoteReport.failed],
  };
}

/** Do Koše, nebo chyba u první položky, která neprošla (Zpět / Znovu). */
export async function moveToTrash(paths: string[]): Promise<void> {
  const { failed } = await deletePaths(paths, false);
  if (failed.length > 0) throw new BackendFailure({ key: "error.atPath", args: { path: failed[0].path, reason: failed[0].error } });
}

/** Text selhání jedné položky („C:\x.txt: nemáte oprávnění"). */
export function failureText(failure: ItemFailure): string {
  return t("error.atPath", { path: failure.path, reason: localizeError(failure.error) });
}

/** Detail neznámé chyby u položky. */
export function failureDetail(failure: ItemFailure): string | undefined {
  return errorDetail(failure.error);
}

/** Výsledek položky z transferElevated: buď `result`, nebo `failure`. */
export type ElevatedOutcome = { result: OpResult | null; failure: ItemFailure | null };

/** Kopírování / přesun jako správce (UAC); kolize jako copyPath / movePath. */
export function transferElevated(
  items: { from: string; onConflict: OnConflict }[],
  toDir: string,
  mode: "copy" | "move",
): Promise<ElevatedOutcome[]> {
  return invoke<ElevatedOutcome[]>("transfer_elevated", {
    items: items.map(({ from, onConflict }) => ({ from, on_conflict: onConflict })),
    toDir,
    mode,
    copyLabel: t("name.copySuffix"),
  });
}

export function renameElevated(from: string, toName: string): Promise<string> {
  return invoke<string>("rename_elevated", { from, toName });
}

export function createFolderElevated(dir: string, name: string): Promise<string> {
  return invoke<string>("create_folder_elevated", { dir, name });
}

/** Zpět u smazání: vrátí položky z Koše (smazané v `deletedSince` a později). */
export function restoreFromTrash(paths: string[], deletedSince: number): Promise<void> {
  if (paths.some(isRemotePath)) return Promise.reject(new Error("远程项目无法从回收站恢复"));
  return invoke<void>("restore_from_trash", { paths, deletedSince });
}

/** Smaže se některá z cest trvale? (Svazek bez Koše — flashka, síť.) */
export function trashIsPermanent(paths: string[]): Promise<boolean> {
  if (paths.some(isRemotePath)) return Promise.reject(new Error("远程项目没有本地回收站"));
  return invoke<boolean>("trash_is_permanent", { paths });
}

/** Co dělat s kolizí jména v cíli: ponechat obě, nahradit (složku sloučit), přeskočit. */
export type OnConflict = "rename" | "replace" | "skip";

/* Při „ponechat obě" a duplikaci dostane kopie slovo v jazyce UI:
   „Foto (kopie).jpg" / „Photo (copy).jpg". */

export function copyPath(from: string, toDir: string, onConflict: OnConflict = "rename"): Promise<OpResult> {
  if (isRemotePath(from) || isRemotePath(toDir)) {
    return remoteCopyOrMove(from, toDir, false, onConflict, t("name.copySuffix"));
  }
  return invoke<OpResult>("copy_path", { from, toDir, onConflict, copyLabel: t("name.copySuffix") });
}

export function movePath(from: string, toDir: string, onConflict: OnConflict = "rename"): Promise<OpResult> {
  if (isRemotePath(from) || isRemotePath(toDir)) {
    return remoteCopyOrMove(from, toDir, true, onConflict, t("name.copySuffix"));
  }
  return invoke<OpResult>("move_path", { from, toDir, onConflict, copyLabel: t("name.copySuffix") });
}

export function duplicatePath(path: string): Promise<OpResult> {
  if (isRemotePath(path)) return remoteDuplicate(path, t("name.copySuffix"));
  return invoke<OpResult>("duplicate_path", { path, copyLabel: t("name.copySuffix") });
}

export async function statPaths(paths: string[]): Promise<StatResult[]> {
  if (!paths.some(isRemotePath)) return invoke<StatResult[]>("stat_paths", { paths });

  const local = paths.filter((path) => !isRemotePath(path));
  const localResult = local.length > 0 ? await invoke<StatResult[]>("stat_paths", { paths: local }) : [];
  const remoteResult = await remoteStatMany(paths.filter(isRemotePath));

  let localIndex = 0;
  let remoteIndex = 0;
  return paths.map((path) =>
    isRemotePath(path) ? remoteResult[remoteIndex++] : localResult[localIndex++],
  );
}

export function openInExplorer(path: string): Promise<void> {
  if (isRemotePath(path)) return Promise.reject(new Error("远程文件无法在资源管理器中打开"));
  return invoke<void>("open_in_explorer", { path });
}

/** Systémový dialog „Otevřít v aplikaci". */
export function openWith(path: string): Promise<void> {
  if (isRemotePath(path)) return Promise.reject(new Error("远程文件无法使用本机“打开方式”"));
  return invoke<void>("open_with", { path });
}

/** Otevře soubor nebo složku; vzdálený soubor se nejdřív stáhne do %TEMP%. */
export function openFile(path: string): Promise<void> {
  if (isRemotePath(path)) return remoteOpen(path);
  return invoke<void>("open_file", { path });
}

export function canListDir(path: string): Promise<boolean> {
  if (isRemotePath(path)) return remoteCanList(path);
  return invoke<boolean>("can_list_dir", { path });
}

/** Terminál ve složce — u souboru v té jeho. */
/** Terminál podle volby v menu Více → Terminál (storage); u souboru v jeho složce. */
/** Bez `terminal` podle volby v menu Více → Terminál (podmenu Shift+klik ho určí). */
export function openTerminal(path: string, terminal?: TerminalPreference): Promise<void> {
  if (isRemotePath(path)) return Promise.reject(new Error("无法在远程电脑上打开终端"));
  return invoke<void>("open_terminal", { path, terminal: terminal ?? getSnapshot().terminal });
}

/** Terminál, který se dá spustit (bez `auto`). */
export type TerminalId = Exclude<TerminalPreference, "auto">;

/** Nainstalované terminály — zjistí se jednou za běh aplikace. */
let terminalsOnce: Promise<TerminalId[]> | null = null;
export function availableTerminals(): Promise<TerminalId[]> {
  terminalsOnce ??= invoke<TerminalId[]>("available_terminals").catch(() => {
    terminalsOnce = null;
    // Bez odpovědi nic nezašedit — spuštění případně ohlásí chybu samo.
    return ["windowsTerminal", "pwsh", "powershell", "cmd"] as TerminalId[];
  });
  return terminalsOnce;
}

/** Typ z nabídky Průzkumníku Nový ▸ (registr ShellNew). */
export type ShellNewType = {
  extension: string;
  /** Popisek v menu („Dokument Microsoft Wordu"). */
  name: string;
  /** Název nového souboru z registru (ItemName), jinak „Nový <name>". */
  itemName: string | null;
};

/** Typy pro menu Nový — backend je načte jednou za běh. */
let shellNewOnce: Promise<ShellNewType[]> | null = null;
export function listShellNew(): Promise<ShellNewType[]> {
  shellNewOnce ??= invoke<ShellNewType[]>("list_shell_new").catch(() => {
    shellNewOnce = null;
    return [];
  });
  return shellNewOnce;
}

/** Nový soubor typu `extension` jménem `name` (bez přípony); vrátí cestu. */
export function createShellNew(dir: string, extension: string, name: string): Promise<string> {
  return invoke<string>("create_shell_new", { dir, extension, name });
}

/** Ikona typu podle přípony (data URL) — soubor nemusí existovat. */
export function getExtensionIcon(extension: string): Promise<string> {
  return invoke<string>("get_extension_icon", { extension });
}

/** Vytvoří složku a vrátí její cestu (název se při kolizi očísluje). */
export function createFolder(dir: string, name: string): Promise<string> {
  if (isRemotePath(dir)) return remoteCreateFolder(dir, name);
  return invoke<string>("create_folder", { dir, name });
}

export function createFile(dir: string, name: string): Promise<string> {
  if (isRemotePath(dir)) return remoteCreateFile(dir, name);
  return invoke<string>("create_file", { dir, name });
}

/** Telefon nebo fotoaparát (shellová cesta) — prohlížet ho umí jen Průzkumník. */
export function openDevice(path: string): Promise<void> {
  return invoke("open_device", { path });
}

export function getFileProperties(path: string): Promise<FileProperties> {
  if (isRemotePath(path)) return remoteProperties(path);
  return invoke<FileProperties>("get_file_properties", { path });
}

/** Velikost a počet položek složky; mezisoučty chodí do `onProgress`. */
export function folderStats(
  path: string,
  requestId: number,
  onProgress: (stats: FolderStats) => void,
): Promise<FolderStats> {
  if (isRemotePath(path)) {
    void requestId;
    void onProgress;
    return Promise.reject(new Error("远程文件夹暂不计算总大小"));
  }
  const channel = new Channel<FolderStats>();
  channel.onmessage = onProgress;
  return invoke<FolderStats>("folder_stats", { path, requestId, onProgress: channel });
}

export function cancelFolderStats(requestId: number): Promise<void> {
  return invoke<void>("cancel_folder_stats", { requestId });
}
/** Velikost jedné složky z dávkového výpočtu pro sloupec Velikost. */
export type FolderSize = { path: string; bytes: number; truncated: boolean };

export function cancelFolderSizes(requestId: number): Promise<void> {
  return invoke<void>("cancel_folder_sizes", { requestId });
}

/** Velikosti složek; backend posílá každou dokončenou zvlášť. */
export function folderSizes(
  paths: string[],
  requestId: number,
  onProgress: (entry: FolderSize) => void,
): Promise<void> {
  if (paths.some(isRemotePath)) return Promise.reject(new Error("远程文件夹暂不计算总大小"));
  const channel = new Channel<FolderSize>();
  channel.onmessage = onProgress;
  return invoke<void>("folder_sizes", { paths, requestId, onProgress: channel });
}

/** Otevře soubor/složku ve VS Code, Cursoru, Sublime nebo Notepad++. */
export function openInEditor(path: string): Promise<void> {
  if (isRemotePath(path)) return Promise.reject(new Error("远程文件暂不支持用编辑器打开"));
  return invoke<void>("open_in_editor", { path });
}

/**
 * Uloží obrázek ze schránky jako PNG. RGBA se posílá base64, protože
 * číselné pole by přes IPC teklo jako mnohonásobně větší JSON.
 */
export function saveClipboardImage(
  dir: string,
  name: string,
  width: number,
  height: number,
  rgba: Uint8Array,
): Promise<string> {
  let binary = "";
  const chunk = 0x8000;
  for (let index = 0; index < rgba.length; index += chunk) {
    binary += String.fromCharCode(...rgba.subarray(index, index + chunk));
  }
  return invoke<string>("save_clipboard_image", {
    dir,
    name,
    width,
    height,
    rgbaBase64: btoa(binary),
  });
}


export function searchRecursive(
  root: string,
  query: string,
  maxResults: number,
  showHidden: boolean,
  searchId: number,
): Promise<FileEntry[]> {
  if (isRemotePath(root)) return remoteSearch(root, query, maxResults, showHidden);
  return invoke<FileEntry[]>("search_recursive", { root, query, maxResults, showHidden, searchId });
}

/** Zastaví běžící hledání — backend by jinak prošel celý disk až do konce. */
export function cancelSearch(searchId: number): Promise<void> {
  return invoke<void>("cancel_search", { searchId });
}

/** Nadřazená složka, nebo null pro kořen disku či síťového share. */
/** Výpis složky pro strom v postranním panelu (bez streamování). */
export function listDir(path: string, showHidden = false): Promise<FileEntry[]> {
  if (isRemotePath(path)) return remoteList(path, showHidden);
  return tauriInvoke<FileEntry[]>("list_dir", { path, showHidden });
}

export function parentPath(path: string): string | null {
  const { root, parts } = splitPath(path);
  if (parts.length === 0) return null;
  return joinPath(root, parts.slice(0, -1));
}

/**
 * Rodičovská složka relativně ke kořeni hledání — sloupec „Kde je" ve výsledcích.
 *
 * Prázdný řetězec znamená „přímo v prohledávané složce"; volající si za něj
 * dosadí vlastní popisek.
 */
export function relativeParent(path: string, root: string): string {
  const parent = parentPath(path);
  if (parent === null) return "";

  if (isRemotePath(root)) {
    const remoteBase = root.replace(/\/+$/, "");
    if (parent.replace(/\/+$/, "").toLowerCase() === remoteBase.toLowerCase()) return "";
    const remotePrefix = `${remoteBase}/`;
    return parent.toLowerCase().startsWith(remotePrefix.toLowerCase())
      ? parent.slice(remotePrefix.length)
      : parent;
  }

  // Kořen může i nemusí končit lomítkem ("C:\" vs "C:\Users\jane").
  const base = root.endsWith("\\") ? root.slice(0, -1) : root;
  if (parent.toLowerCase() === base.toLowerCase()) return "";

  const prefix = `${base}\\`;
  return parent.toLowerCase().startsWith(prefix.toLowerCase())
    ? parent.slice(prefix.length)
    : parent;
}

/** Znaky, které Windows v názvu nepovoluje — stejná sada jako ve validate_name v Rustu. */
const INVALID_NAME = /[<>:"/\\|?*]/;

export function isValidFileName(name: string): boolean {
  const trimmed = name.trim();
  return trimmed.length > 0 && !INVALID_NAME.test(trimmed);
}

/**
 * Rozdělí název na část k editaci a příponu — Finder při přejmenování
 * předvybere jen tělo názvu, příponu nechává být.
 */
export function stemLength(name: string): number {
  const dot = name.lastIndexOf(".");
  return dot > 0 ? dot : name.length;
}

/* ---------------------------- systémová schránka ---------------------------- */

/** Soubory ve schránce Windows (CF_HDROP); `cut` = vyjmuté přes Ctrl+X. */
export type ClipboardFiles = { paths: string[]; cut: boolean };

export function clipboardWriteFiles(paths: string[], cut: boolean): Promise<void> {
  return invoke<void>("clipboard_write_files", { paths, cut });
}

/** null = ve schránce nejsou soubory (text, obrázek, nic). */
export function clipboardReadFiles(): Promise<ClipboardFiles | null> {
  return invoke<ClipboardFiles | null>("clipboard_read_files");
}

export function clipboardHasFiles(): Promise<boolean> {
  return invoke<boolean>("clipboard_has_files");
}

export function clipboardClear(): Promise<void> {
  return invoke<void>("clipboard_clear");
}

/** Délka, rozlišení / rozměry a počet stran z Windows property systemu.
 *  Co soubor nemá, je null. */
export type MediaInfo = {
  duration_ms: number | null;
  width: number | null;
  height: number | null;
  pages: number | null;
};

export function getMediaInfo(path: string): Promise<MediaInfo> {
  if (isRemotePath(path)) return Promise.reject(new Error("远程文件暂不读取媒体信息"));
  return invoke<MediaInfo>("get_media_info", { path });
}

/* ---------------------------------- Koš ---------------------------------- */

/** Položka v Koši. `id` = cesta v `$Recycle.Bin` (podle ní se najde znovu). */
export type RecycleEntry = {
  id: string;
  name: string;
  original_dir: string;
  /** Unix sekundy. */
  deleted: number;
  size: number;
  is_dir: boolean;
  extension: string | null;
};

export type RecycleState = { count: number; size: number };

export function recycleBinState(): Promise<RecycleState> {
  return invoke<RecycleState>("recycle_bin_state");
}

export function listRecycleBin(): Promise<RecycleEntry[]> {
  return invoke<RecycleEntry[]>("list_recycle_bin");
}

/** Zpět na původní místo (to zná Koš, posílá se jen `id`); obsazené místo
 *  se nepřepisuje (skončí ve `failed`). */
export function restoreRecycled(items: RecycleEntry[], elevate = false): Promise<DeleteReport> {
  return invoke<DeleteReport>("restore_recycled", { ids: items.map((item) => item.id), elevate });
}

export function purgeRecycled(items: RecycleEntry[], elevate = false): Promise<DeleteReport> {
  return invoke<DeleteReport>("purge_recycled", { ids: items.map((item) => item.id), elevate });
}

export function emptyRecycleBin(): Promise<void> {
  return invoke<void>("empty_recycle_bin");
}
