import { invoke } from "@tauri-apps/api/core";

import { clearPluginLocales } from "../i18n";
import { clearSidebarSections, type DirwiseHost } from "./host";

/** Jeden nainstalovaný plugin — odpovídá PluginInfo v src-tauri/src/plugins.rs. */
export type PluginInfo = {
  id: string;
  name: string;
  version: string;
  description: string;
  author: string;
  /** Požadovaná verze plugin API (viz docs/plugins.md). */
  api: number;
  /** false = plugin chce novější API, než aplikace umí. */
  compatible: boolean;
  enabled: boolean;
  builtin: boolean;
};

export type PluginError = { id: string; error: string };

let errors: PluginError[] = [];
let version = 0;
const listeners = new Set<() => void>();

function bump(): void {
  version += 1;
  for (const listener of listeners) listener();
}

export function subscribePluginRuntime(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

export function pluginRuntimeVersion(): number {
  return version;
}

export function pluginErrors(): PluginError[] {
  return errors;
}

export async function listPlugins(): Promise<PluginInfo[]> {
  return invoke<PluginInfo[]>("plugins_list");
}

/**
 * Načte všechny zapnuté pluginy: kód ze složky pluginů se importuje z blob URL
 * a plugin si v activate() zaregistruje, co přidá do rozhraní.
 */
export async function reloadPlugins(): Promise<void> {
  clearSidebarSections();
  // 语言插件卸载后不能还把语言留在菜单里。
  clearPluginLocales();
  errors = [];
  try {
    const list = await listPlugins();
    for (const plugin of list) {
      // Nekompatibilní plugin se vůbec nenačítá — v dialogu je označený.
      if (!plugin.enabled || !plugin.compatible) continue;
      try {
        const source = await invoke<string>("plugin_source", { id: plugin.id });
        const url = URL.createObjectURL(new Blob([source], { type: "text/javascript" }));
        try {
          const module = (await import(/* @vite-ignore */ url)) as {
            activate?: (host: DirwiseHost) => void | Promise<void>;
          };
          if (typeof module.activate !== "function") {
            throw new Error("plugin has no activate()");
          }
          const host = (window as unknown as { __dirwiseHost: DirwiseHost }).__dirwiseHost;
          await module.activate(host);
        } finally {
          URL.revokeObjectURL(url);
        }
      } catch (err: unknown) {
        errors.push({ id: plugin.id, error: err instanceof Error ? err.message : String(err) });
      }
    }
  } catch (err: unknown) {
    errors.push({ id: "", error: err instanceof Error ? err.message : String(err) });
  }
  bump();
}

/** Krátká hláška pro UI: kolik pluginů se nenačetlo. */
export function runtimeFailed(): boolean {
  return errors.length > 0;
}
