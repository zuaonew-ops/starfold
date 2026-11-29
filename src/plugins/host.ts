import type { ComponentType } from "react";
import * as React from "react";
import { Fragment, jsx, jsxs } from "react/jsx-runtime";
import { invoke } from "@tauri-apps/api/core";
import {
  ArrowUp,
  Check,
  ChevronDown,
  ChevronRight,
  Folder,
  FolderOpen,
  HardDrive,
  Monitor,
  Plus,
  Puzzle,
  RefreshCw,
  Server,
  Trash2,
} from "lucide-react";

import { ContextMenu } from "../components/ContextMenu";
import { Dialog } from "../components/Dialog";
import { localizeError, parentPath } from "../fileops";
import { formatSize } from "../format";
import { registerLocale, t as translate, type Translate } from "../i18n";
import {
  assertRemoteAllowed,
  isRemotePath,
  parseRemotePath,
  remoteHome,
  remoteJoin,
  remoteList,
  remoteRoot,
  setRemoteDeviceName,
  setRemoteScope,
  type RemotePath,
} from "../lib/remote";
import { samePath } from "../lib/storage";

/** Co plugin dostane jako props sekce v sidebaru. */
export type PluginSectionProps = {
  currentPath: string | null;
  windowFocused: boolean;
  navigate: (path: string) => void;
};

export type PluginSection = {
  id: string;
  /** Nižší číslo = výš v sidebaru. */
  order: number;
  component: ComponentType<PluginSectionProps>;
};

/* ------------------------- registr sekcí a dialogů ------------------------- */

let sectionVersion = 0;
const sections = new Map<string, PluginSection>();
const sectionListeners = new Set<() => void>();

function bumpSections(): void {
  sectionVersion += 1;
  for (const listener of sectionListeners) listener();
}

export function registerSidebarSection(section: PluginSection): void {
  sections.set(section.id, section);
  bumpSections();
}

/** Při znovunačtení pluginů: staré sekce musí zmizet, i když se plugin nenačte. */
export function clearSidebarSections(): void {
  if (sections.size === 0) return;
  sections.clear();
  bumpSections();
}

export function subscribeSidebarSections(listener: () => void): () => void {
  sectionListeners.add(listener);
  return () => {
    sectionListeners.delete(listener);
  };
}

export function sidebarSectionVersion(): number {
  return sectionVersion;
}

export function sidebarSections(): PluginSection[] {
  return [...sections.values()].sort((a, b) => a.order - b.order);
}

/* ------------------------------ otevřené modaly ---------------------------- */

let modalCount = 0;
let modalVersion = 0;
const modalListeners = new Set<() => void>();

function bumpModal(): void {
  modalVersion += 1;
  for (const listener of modalListeners) listener();
}

/** Plugin volá při otevření dialogu, aby host vypnul klávesové zkratky. */
export function pushPluginModal(): void {
  modalCount += 1;
  bumpModal();
}

export function popPluginModal(): void {
  modalCount = Math.max(0, modalCount - 1);
  bumpModal();
}

export function subscribePluginModals(listener: () => void): () => void {
  modalListeners.add(listener);
  return () => {
    modalListeners.delete(listener);
  };
}

export function pluginModalVersion(): number {
  return modalVersion;
}

export function pluginModalOpen(): boolean {
  return modalCount > 0;
}

/* --------------------------- host: navigace a data ------------------------- */

type HostHooks = {
  navigate: (path: string) => void;
  refresh: () => void;
  path: () => string | null;
};

const hooks: HostHooks = {
  navigate: () => {},
  refresh: () => {},
  path: () => null,
};

/** App tady předá svoje navigate/refresh, aby pluginy uměly otevírat cesty. */
export function setHostHooks(next: Partial<HostHooks>): void {
  Object.assign(hooks, next);
}

/** Změna rozsahu z pluginu: stejná pravidla jako dřív v App. */
function changeScope(device: string, scope: string | null): void {
  setRemoteScope(device, scope);
  const path = hooks.path();
  if (path === null) return;
  const parsed = parseRemotePath(path);
  if (parsed === null || parsed.device.toLowerCase() !== device.toLowerCase()) return;
  try {
    assertRemoteAllowed(path);
    hooks.refresh();
  } catch {
    hooks.navigate(scope ?? remoteRoot(device));
  }
}

const host = {
  /** Verze rozhraní, kterou plugin dostane — pro budoucí kompatibilitu. */
  api: 1,
  react: React,
  /** Zkratka pro React.createElement — psaní pluginů bez JSX. */
  h: React.createElement,
  jsxRuntime: { jsx, jsxs, Fragment },
  icons: {
    Monitor,
    HardDrive,
    Folder,
    FolderOpen,
    ChevronDown,
    ChevronRight,
    Plus,
    ArrowUp,
    Server,
    Puzzle,
    RefreshCw,
    Trash2,
    Check,
  },
  t: translate as Translate,
  errorText: localizeError,
  invoke,
  formatSize,
  Dialog,
  ContextMenu,
  remote: {
    isRemote: isRemotePath,
    parse: parseRemotePath as (path: string) => RemotePath | null,
    root: remoteRoot,
    home: remoteHome,
    join: remoteJoin,
    list: remoteList,
    parentPath: (path: string): string | null => parentPath(path),
    samePath,
    setName: setRemoteDeviceName,
    applyScope: setRemoteScope,
    changeScope,
  },
  app: {
    navigate: (path: string) => hooks.navigate(path),
    refresh: () => hooks.refresh(),
    path: () => hooks.path(),
  },
  ui: {
    registerSidebarSection,
    pushModal: pushPluginModal,
    popModal: popPluginModal,
  },
  i18n: {
    /** 语言插件：一个插件只注册一种语言（code + 该语言自己的名字 + 扁平字典）。
     *  核心的英语和简体中文不能被覆盖；返回 false 表示没有接受。 */
    registerLocale,
  },
};

export type DirwiseHost = typeof host;

/** Musí být hotové dřív, než se importuje první plugin. */
export function installHost(): void {
  (window as unknown as { __dirwiseHost: DirwiseHost }).__dirwiseHost = host;
}
