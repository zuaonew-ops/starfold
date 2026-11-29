import { useEffect, useMemo, useState } from "react";

import {
  bindingFromEvent,
  COMMAND_IDS,
  DEFINITIONS,
  formatKeyBinding,
  type CommandId,
  type KeyBinding,
} from "../commands";
import { t as translate } from "../i18n";
import * as storage from "../lib/storage";
import { useStorage } from "../lib/useStorage";

import { Dialog } from "./Dialog";

type ShortcutsDialogProps = {
  onClose: () => void;
};

/** Klávesa, kterou smí zkratka zabrat i bez Ctrl/Alt (F5, Delete, šipky…). */
function safeWithoutModifier(binding: KeyBinding): boolean {
  const raw = binding.key ?? binding.code ?? "";
  if (/^F([1-9]|1[0-9]|2[0-4])$/.test(raw)) return true;
  return [
    "Delete",
    "Backspace",
    "Enter",
    "Escape",
    "Tab",
    "Space",
    "Home",
    "End",
    "PageUp",
    "PageDown",
    "ArrowUp",
    "ArrowDown",
    "ArrowLeft",
    "ArrowRight",
  ].includes(raw);
}

/** Souhrn aktuálně platných kláves příkazu (vlastní zkratka, jinak výchozí). */
function effectiveBindings(id: CommandId, overrides: storage.ShortcutMap): KeyBinding[] {
  const override = overrides[id];
  return override ? [override] : (DEFINITIONS[id].keys ?? []);
}

/** Editor klávesových zkratek — jako v Files: úprava, kontrola kolizí, obnovení. */
export function ShortcutsDialog({ onClose }: ShortcutsDialogProps) {
  const { shortcuts } = useStorage();
  const [recording, setRecording] = useState<CommandId | null>(null);
  const [error, setError] = useState<string | null>(null);
  const [query, setQuery] = useState("");

  const items = useMemo(() => {
    const text = query.trim().toLowerCase();
    return COMMAND_IDS.filter((id) => text === "" || translate(DEFINITIONS[id].title).toLowerCase().includes(text));
  }, [query]);

  useEffect(() => {
    if (recording === null) return;

    function onKeyDown(event: KeyboardEvent) {
      event.preventDefault();
      event.stopPropagation();

      if (event.key === "Escape") {
        setRecording(null);
        setError(null);
        return;
      }

      const binding = bindingFromEvent(event);
      if (binding === null) return;

      // Ctrl+Tab, Ctrl+1…9 obsluhuje App mimo registr příkazů — nedovolit je přepsat.
      const raw = binding.key ?? binding.code ?? "";
      if ((binding.ctrl && raw === "Tab") || (binding.ctrl && /^Digit[1-9]$/.test(raw))) {
        setError(translate("shortcuts.reserved"));
        return;
      }
      if (!binding.ctrl && !binding.alt && !safeWithoutModifier(binding)) {
        setError(translate("shortcuts.needModifier"));
        return;
      }

      if (recording === null) return;
      const formatted = formatKeyBinding(binding);
      const conflict = COMMAND_IDS.find(
        (id) =>
          id !== recording &&
          effectiveBindings(id, shortcuts).some((other) => formatKeyBinding(other) === formatted),
      );
      if (conflict) {
        setError(
          translate("shortcuts.conflict", {
            command: translate(DEFINITIONS[conflict].title),
            shortcut: formatted,
          }),
        );
        return;
      }

      void storage.setShortcut(recording, binding);
      setRecording(null);
      setError(null);
    }

    window.addEventListener("keydown", onKeyDown, true);
    return () => window.removeEventListener("keydown", onKeyDown, true);
  }, [recording, shortcuts]);

  return (
    <Dialog
      label={translate("shortcuts.title")}
      width={660}
      onClose={onClose}
      actions={[
        {
          label: translate("shortcuts.resetAll"),
          onClick: () => {
            void storage.resetShortcuts();
            setRecording(null);
            setError(null);
          },
        },
        { label: translate("common.close"), onClick: onClose, kind: "primary" },
      ]}
    >
      <div>
        <h2 className="text-[14px] font-semibold text-primary">{translate("shortcuts.title")}</h2>
        <p className="mt-1 text-[12px] text-secondary">{translate("shortcuts.subtitle")}</p>
      </div>

      <input
        type="text"
        value={query}
        spellCheck={false}
        autoFocus
        placeholder={translate("shortcuts.search")}
        onChange={(event) => setQuery(event.target.value)}
        className="w-full rounded-md border border-line bg-transparent px-2.5 py-1.5 text-[12px] text-primary outline-none focus:border-accent"
      />

      {error !== null && <p className="text-[12px] text-[var(--danger)]">{error}</p>}

      <div className="max-h-[52vh] overflow-y-auto rounded-lg border border-line">
        {items.map((id, index) => {
          const definition = DEFINITIONS[id];
          const override = shortcuts[id];
          const current = override ? formatKeyBinding(override) : (definition.shortcut ?? "");
          const isRecording = recording === id;
          return (
            <div
              key={id}
              className={"flex items-center gap-2 px-2.5 py-1.5 text-[12px]" + (index > 0 ? " border-t border-line" : "")}
            >
              <span className="min-w-0 flex-1 truncate text-primary">{translate(definition.title)}</span>
              <span className="shrink-0 text-[10px] uppercase tracking-wide text-secondary">
                {definition.scope === "global"
                  ? translate("shortcuts.scope.global")
                  : definition.scope === "overlay"
                    ? translate("shortcuts.scope.overlay")
                    : translate("shortcuts.scope.folder")}
              </span>
              {override && (
                <span className="shrink-0 rounded px-1 text-[10px] text-secondary" style={{ backgroundColor: "var(--bg-window)" }}>
                  {translate("shortcuts.custom")}
                </span>
              )}
              <button
                type="button"
                onClick={() => {
                  setRecording(isRecording ? null : id);
                  setError(null);
                }}
                className={
                  "min-w-[108px] shrink-0 rounded-md border px-2 py-0.5 text-center text-[11px] " +
                  (isRecording ? "border-accent text-accent" : "border-line text-primary")
                }
              >
                {isRecording ? translate("shortcuts.press") : current || translate("shortcuts.none")}
              </button>
              <button
                type="button"
                disabled={!override}
                onClick={() => {
                  void storage.clearShortcut(id);
                  setRecording(null);
                  setError(null);
                }}
                className="shrink-0 rounded-md px-1.5 py-0.5 text-[11px] text-secondary disabled:opacity-30"
              >
                {translate("shortcuts.reset")}
              </button>
            </div>
          );
        })}
        {items.length === 0 && <p className="p-3 text-center text-[12px] text-secondary">{translate("shortcuts.noMatch")}</p>}
      </div>
    </Dialog>
  );
}
