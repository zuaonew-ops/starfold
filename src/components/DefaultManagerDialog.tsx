import { useEffect, useState } from "react";

import {
  defaultFileManagerStatus,
  setDefaultFileManager,
  type DefaultManagerStatus,
} from "../fileops";
import { errorText, useT } from "../i18n";

import { Dialog } from "./Dialog";

type DefaultManagerDialogProps = {
  onClose: () => void;
  /** Stav pro zaškrtnutí v menu Více; setter z App je stabilní. */
  onStatusChange?: (enabled: boolean) => void;
};

function StatusBadge({ on }: { on: boolean }) {
  const t = useT();
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px]"
      style={{
        backgroundColor: on ? "var(--accent-bg)" : "var(--bg-window)",
        color: on ? "var(--accent)" : "var(--text-secondary)",
      }}
    >
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: on ? "var(--accent)" : "var(--border)" }}
      />
      {t(on ? "defaultManager.on" : "defaultManager.off")}
    </span>
  );
}

/** Volba Dirwise jako výchozího správce souborů — jen HKCU, se zálohou. */
export function DefaultManagerDialog({ onClose, onStatusChange }: DefaultManagerDialogProps) {
  const t = useT();
  const [status, setStatus] = useState<DefaultManagerStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    let active = true;
    defaultFileManagerStatus()
      .then((next) => {
        if (!active) return;
        setStatus(next);
        onStatusChange?.(next.enabled);
      })
      .catch((err: unknown) => {
        if (active) setError(errorText(err));
      });
    return () => {
      active = false;
    };
  }, [onStatusChange]);

  const toggle = async () => {
    if (status === null || busy) return;
    setBusy(true);
    setError(null);
    try {
      const next = await setDefaultFileManager(!status.enabled);
      setStatus(next);
      onStatusChange?.(next.enabled);
    } catch (err: unknown) {
      setError(t("defaultManager.error") + " " + errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const actions = status
    ? [
        {
          label: busy
            ? t("defaultManager.working")
            : t(status.enabled ? "defaultManager.disable" : "defaultManager.enable"),
          onClick: toggle,
          kind: "primary" as const,
          disabled: busy,
        },
        { label: t("common.close"), onClick: onClose },
      ]
    : [{ label: t("common.close"), onClick: onClose }];

  return (
    <Dialog
      label={t("defaultManager.title")}
      width={580}
      onClose={onClose}
      actions={actions}
    >
      <div>
        <h2 className="text-[14px] font-semibold text-primary">{t("defaultManager.title")}</h2>
        <p className="mt-1 text-[12px] text-secondary">{t("defaultManager.subtitle")}</p>
      </div>

      {status === null ? (
        <p className="border-t border-line pt-3 text-[12px] text-secondary">
          {error ?? t("defaultManager.checking")}
        </p>
      ) : (
        <>
          <div className="flex flex-col gap-3 border-t border-line pt-3">
            <div className="flex items-center justify-between gap-4">
              <span className="text-[12px] text-primary">{t("defaultManager.folderOpen")}</span>
              <StatusBadge on={status.folder_open} />
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-[12px] text-primary">{t("defaultManager.winE")}</span>
              <StatusBadge on={status.win_e} />
            </div>
            <div className="flex items-center justify-between gap-4">
              <span className="text-[12px] text-primary">{t("defaultManager.winEHook")}</span>
              <StatusBadge on={status.win_e_hook} />
            </div>
          </div>

          <p
            className="rounded-lg border border-line p-2.5 text-[11px] leading-relaxed text-secondary"
            style={{ backgroundColor: "var(--bg-window)" }}
          >
            {t("defaultManager.winEHookNote")}
          </p>

          <p
            className="rounded-lg border border-line p-2.5 text-[11px] leading-relaxed text-secondary"
            style={{ backgroundColor: "var(--bg-window)" }}
          >
            {t("defaultManager.hkcuNote")}
          </p>

          <p className="text-[11px] leading-relaxed text-secondary">
            {t(status.managed ? "defaultManager.backupNote" : "defaultManager.unmanaged")}
          </p>

          <div className="flex flex-col gap-1">
            <span className="text-[11px] text-secondary">{t("defaultManager.exe")}</span>
            <code
              className="select-all break-all rounded-lg border border-line p-2 font-mono text-[11px] leading-relaxed text-primary"
              style={{ backgroundColor: "var(--bg-window)" }}
            >
              {status.exe}
            </code>
          </div>

          {error !== null && (
            <p className="text-[12px]" style={{ color: "var(--danger)" }}>
              {error}
            </p>
          )}
        </>
      )}
    </Dialog>
  );
}
