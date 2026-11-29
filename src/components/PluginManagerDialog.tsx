import { useEffect, useState } from "react";
import { invoke } from "@tauri-apps/api/core";
import { Puzzle } from "lucide-react";

import { Dialog } from "./Dialog";
import { localizeError } from "../fileops";
import { t } from "../i18n";
import { listPlugins, pluginErrors, reloadPlugins, type PluginInfo } from "../plugins/runtime";

/**
 * Správa pluginů: seznam nainstalovaných pluginů, jejich zapínání a vypínání,
 * přidání dalšího souboru .js a otevření složky s pluginy.
 */
export function PluginManagerDialog({ onClose }: { onClose: () => void }) {
  const [plugins, setPlugins] = useState<PluginInfo[] | null>(null);
  const [busy, setBusy] = useState(false);
  const [confirmId, setConfirmId] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [problem, setProblem] = useState<string | null>(null);
  const [dir, setDir] = useState<string | null>(null);

  async function load() {
    try {
      setPlugins(await listPlugins());
      // Chyby ze startovního načtení pluginů se ukážou i bez jakékoli akce.
      const failed = pluginErrors();
      setProblem(
        failed.length > 0
          ? t("plugins.failed") + " " + failed.map((item) => item.id + ": " + item.error).join("; ")
          : null,
      );
    } catch (err) {
      setProblem(localizeError(err));
    }
  }

  useEffect(() => {
    void load();
  }, []);

  useEffect(() => {
    void invoke<string>("plugins_dir_path")
      .then(setDir)
      .catch(() => setDir(null));
  }, []);

  /** Po každé změně je potřeba pluginy znovu načíst do rozhraní. */
  async function afterChange(message: string) {
    // 「删除」需要点两次确认；别的操作做完就把确认状态清掉，免得误触。
    setConfirmId(null);
    await reloadPlugins();
    await load();
    const failed = pluginErrors();
    if (failed.length > 0) {
      setProblem(t("plugins.failed") + " " + failed.map((item) => item.id + ": " + item.error).join("; "));
    } else {
      setProblem(null);
      setNotice(message);
    }
  }

  async function toggle(plugin: PluginInfo) {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      await invoke("plugin_set_enabled", { id: plugin.id, enabled: !plugin.enabled });
      await afterChange(t("plugins.saved"));
    } catch (err) {
      setProblem(localizeError(err));
    } finally {
      setBusy(false);
    }
  }

  async function remove(plugin: PluginInfo) {
    if (busy) return;
    if (confirmId !== plugin.id) {
      setConfirmId(plugin.id);
      return;
    }
    setBusy(true);
    setConfirmId(null);
    setNotice(null);
    try {
      await invoke("plugin_remove", { id: plugin.id });
      await afterChange(t("plugins.removed"));
    } catch (err) {
      setProblem(localizeError(err));
    } finally {
      setBusy(false);
    }
  }

  async function add() {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      const path = await invoke<string | null>("plugin_pick_file");
      if (path !== null) {
        await invoke<PluginInfo>("plugin_install", { path });
        await afterChange(t("plugins.installed"));
      }
    } catch (err) {
      setProblem(t("plugins.installFailed") + " " + localizeError(err));
    } finally {
      setBusy(false);
    }
  }

  /** 内置插件被删掉后，从菜单走一圈回来太绕：这里给一个直接恢复的入口。 */
  async function restoreBuiltin() {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      await invoke<PluginInfo>("plugin_restore_builtin");
      await afterChange(t("plugins.restored"));
    } catch (err) {
      setProblem(localizeError(err));
    } finally {
      setBusy(false);
    }
  }

  async function openDir() {
    try {
      await invoke("plugins_open_dir");
    } catch (err) {
      setProblem(localizeError(err));
    }
  }

  async function openDocs() {
    try {
      await invoke("plugins_open_docs");
    } catch (err) {
      setProblem(localizeError(err));
    }
  }

  /** Napíše ukázkový plugin do složky pluginů; existující kopii nepřepisuje. */
  async function createExample() {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      await invoke<PluginInfo>("plugin_create_example");
      await afterChange(t("plugins.exampleReady"));
    } catch (err) {
      setProblem(localizeError(err));
    } finally {
      setBusy(false);
    }
  }

  /** Po ruční úpravě souborů ve složce pluginů načte pluginy znovu. */
  async function reload() {
    if (busy) return;
    setBusy(true);
    setNotice(null);
    try {
      await afterChange(t("plugins.reloaded"));
    } finally {
      setBusy(false);
    }
  }

  // 内置插件被删掉后列表里就没有它了，用底部按钮把它找回来。
  const hasBuiltin = plugins?.some((plugin) => plugin.builtin) ?? false;

  return (
    <Dialog
      label={t("plugins.title")}
      width={620}
      onClose={onClose}
      leftAction={{ label: t("plugins.openDir"), onClick: () => void openDir() }}
      actions={[
        { label: t("plugins.add"), onClick: () => void add(), disabled: busy },
        { label: t("common.close"), onClick: onClose },
      ]}
    >
      <div>
        <h2 className="text-[14px] font-semibold text-primary">{t("plugins.title")}</h2>
        <p className="mt-1 text-[12px] leading-relaxed text-secondary">{t("plugins.subtitle")}</p>
      </div>

      {problem !== null && (
        <p
          className="rounded-lg border border-line p-2.5 text-[11px] leading-relaxed"
          style={{ color: "var(--danger)" }}
        >
          {problem}
        </p>
      )}

      {problem === null && notice !== null && (
        <p className="rounded-lg border border-line p-2.5 text-[11px] leading-relaxed text-secondary">
          {notice}
        </p>
      )}

      {plugins === null ? (
        <p className="border-t border-line pt-3 text-[12px] text-secondary">{t("common.loading")}</p>
      ) : plugins.length === 0 ? (
        <p className="border-t border-line pt-3 text-[12px] text-secondary">{t("plugins.empty")}</p>
      ) : (
        <div className="flex max-h-[52vh] flex-col gap-2 overflow-y-auto border-t border-line pt-3">
          {plugins.map((plugin) => (
            <div
              key={plugin.id}
              className="flex items-start gap-3 rounded-lg border border-line px-3 py-2.5"
              style={{ backgroundColor: "var(--bg-window)" }}
            >
              <Puzzle size={16} strokeWidth={1.75} className="mt-0.5 shrink-0 text-secondary" />
              <div className="flex min-w-0 flex-1 flex-col gap-0.5">
                <span className="flex flex-wrap items-center gap-2">
                  <span className="truncate text-[12px] font-medium text-primary">{plugin.name}</span>
                  {plugin.version !== "" && (
                    <span className="text-[10px] text-secondary">v{plugin.version}</span>
                  )}
                  {plugin.builtin && (
                    <span className="rounded border border-line px-1 text-[10px] text-secondary">
                      {t("plugins.builtin")}
                    </span>
                  )}
                  {!plugin.compatible && (
                    <span
                      className="rounded border px-1 text-[10px]"
                      style={{ borderColor: "var(--danger)", color: "var(--danger)" }}
                    >
                      {t("plugins.incompatible")}
                    </span>
                  )}
                  <span className="text-[10px] text-secondary">
                    {plugin.enabled ? t("plugins.enabled") : t("plugins.disabled")}
                  </span>
                </span>
                {plugin.description !== "" && (
                  <span className="text-[11px] leading-relaxed text-secondary">{plugin.description}</span>
                )}
                <span className="truncate font-mono text-[10px] text-secondary">
                  {plugin.id}
                  {plugin.author !== "" ? " · " + plugin.author : ""}
                </span>
              </div>
              <div className="flex shrink-0 flex-col items-stretch gap-1">
                <button
                  type="button"
                  disabled={busy || !plugin.compatible}
                  onClick={() => void toggle(plugin)}
                  className="rounded-md border border-line px-2 py-1 text-[11px] text-primary transition-colors hover:border-accent hover:text-accent disabled:opacity-40"
                >
                  {plugin.enabled ? t("plugins.disable") : t("plugins.enable")}
                </button>
                <button
                  type="button"
                  disabled={busy}
                  onClick={() => void remove(plugin)}
                  className="rounded-md border border-line px-2 py-1 text-[11px] transition-colors hover:border-accent disabled:opacity-40"
                  style={{ color: confirmId === plugin.id ? "var(--danger)" : "var(--text-secondary)" }}
                >
                  {confirmId === plugin.id
                    ? t(plugin.builtin ? "plugins.confirmRemoveBuiltin" : "plugins.confirmRemove")
                    : t("plugins.remove")}
                </button>
              </div>
            </div>
          ))}
        </div>
      )}

      <div className="flex flex-wrap items-center gap-2">
        <button
          type="button"
          disabled={busy}
          onClick={() => void createExample()}
          className="rounded-md border border-line px-2 py-1 text-[11px] text-primary transition-colors hover:border-accent hover:text-accent disabled:opacity-40"
        >
          {t("plugins.example")}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void openDocs()}
          className="rounded-md border border-line px-2 py-1 text-[11px] text-primary transition-colors hover:border-accent hover:text-accent disabled:opacity-40"
        >
          {t("plugins.docs")}
        </button>
        <button
          type="button"
          disabled={busy}
          onClick={() => void reload()}
          className="rounded-md border border-line px-2 py-1 text-[11px] text-primary transition-colors hover:border-accent hover:text-accent disabled:opacity-40"
        >
          {t("plugins.reload")}
        </button>
        {plugins !== null && !hasBuiltin && (
          <button
            type="button"
            disabled={busy}
            onClick={() => void restoreBuiltin()}
            className="rounded-md border border-line px-2 py-1 text-[11px] text-primary transition-colors hover:border-accent hover:text-accent disabled:opacity-40"
          >
            {t("plugins.restoreBuiltin")}
          </button>
        )}
      </div>

      {dir !== null && (
        <p className="truncate font-mono text-[10px] text-secondary" title={dir}>
          {t("plugins.dir")}: {dir}
        </p>
      )}

      <p className="text-[10px] leading-relaxed text-secondary">{t("plugins.hint")}</p>
    </Dialog>
  );
}
