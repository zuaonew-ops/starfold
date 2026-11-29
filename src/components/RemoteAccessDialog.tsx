import { useCallback, useEffect, useMemo, useState } from "react";
import { writeText } from "@tauri-apps/plugin-clipboard-manager";

import {
  openRemoteUrl,
  regenerateRemoteToken,
  remoteAccessEnsure,
  setRemoteAccessEnabled,
  setRemoteAccessLan,
  setRemoteAccessPort,
  setRemoteAccessPublicUrl,
  setRemoteAccessRoots,
  type RemoteRoot,
  type RemoteStatus,
} from "../fileops";
import { formatSize } from "../format";
import { errorText, useT } from "../i18n";

import { Dialog } from "./Dialog";

const PUBLIC_URL_EXAMPLE = "https://files.example.com"; // i18n-ignore

type RemoteAccessDialogProps = {
  onClose: () => void;
  /** Stav pro zaškrtnutí v menu Více; setter z App je stabilní. */
  onStatusChange?: (enabled: boolean) => void;
};

function StatusBadge({ running }: { running: boolean }) {
  const t = useT();
  return (
    <span
      className="inline-flex shrink-0 items-center gap-1.5 rounded-full px-2 py-0.5 text-[11px]"
      style={{
        backgroundColor: running ? "var(--accent-bg)" : "var(--bg-window)",
        color: running ? "var(--accent)" : "var(--text-secondary)",
      }}
    >
      <span
        className="h-1.5 w-1.5 rounded-full"
        style={{ backgroundColor: running ? "var(--accent)" : "var(--border)" }}
      />
      {t(running ? "remoteAccess.running" : "remoteAccess.stopped")}
    </span>
  );
}

function labelForRoot(root: RemoteRoot, t: ReturnType<typeof useT>): string {
  switch (root.kind) {
    case "home":
      return t("remoteAccess.root.home");
    case "desktop":
      return t("remoteAccess.root.desktop");
    case "documents":
      return t("remoteAccess.root.documents");
    case "downloads":
      return t("remoteAccess.root.downloads");
    case "pictures":
      return t("remoteAccess.root.pictures");
    case "music":
      return t("remoteAccess.root.music");
    case "videos":
      return t("remoteAccess.root.videos");
    case "drive":
      return t("remoteAccess.root.drive", { letter: root.letter ?? "" });
    default:
      return root.label || t("remoteAccess.root.custom");
  }
}

function FieldButton({
  children,
  onClick,
  disabled,
}: {
  children: React.ReactNode;
  onClick: () => void;
  disabled?: boolean;
}) {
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

/**
 * Vzdálený přístup: malý HTTP server v Dirwise a responzivní webové rozhraní.
 * Dialog jen ukazuje stav a mění konfiguraci; server běží na pozadí.
 */
export function RemoteAccessDialog({ onClose, onStatusChange }: RemoteAccessDialogProps) {
  const t = useT();
  const [status, setStatus] = useState<RemoteStatus | null>(null);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [portText, setPortText] = useState("");
  const [publicUrl, setPublicUrl] = useState("");
  const [selectedRoots, setSelectedRoots] = useState<string[]>([]);
  const [showToken, setShowToken] = useState(false);
  const [confirmRegenerate, setConfirmRegenerate] = useState(false);
  const [copied, setCopied] = useState<string | null>(null);

  const applyStatus = useCallback(
    (next: RemoteStatus) => {
      setStatus(next);
      setPortText(String(next.port));
      setPublicUrl(next.public_url);
      setSelectedRoots(next.roots.filter((root) => root.enabled && !root.missing).map((root) => root.path));
      setError(next.error);
      setConfirmRegenerate(false);
      onStatusChange?.(next.enabled);
    },
    [onStatusChange],
  );

  useEffect(() => {
    let active = true;
    remoteAccessEnsure()
      .then((next) => {
        if (active) applyStatus(next);
      })
      .catch((err: unknown) => {
        if (active) setError(errorText(err));
      });
    return () => {
      active = false;
    };
  }, [applyStatus]);

  const run = async (action: () => Promise<RemoteStatus>) => {
    if (busy) return;
    setBusy(true);
    setError(null);
    try {
      applyStatus(await action());
    } catch (err: unknown) {
      setError(errorText(err));
    } finally {
      setBusy(false);
    }
  };

  const toggleService = () => {
    if (status === null) return;
    if (!status.enabled) {
      void run(() => setRemoteAccessEnabled(true));
    } else if (!status.running) {
      void run(() => remoteAccessEnsure());
    } else {
      void run(() => setRemoteAccessEnabled(false));
    }
  };

  const applyPort = () => {
    const port = Number(portText);
    if (!Number.isInteger(port) || port < 1024 || port > 65535) {
      setError(t("remoteAccess.portInvalid"));
      return;
    }
    void run(() => setRemoteAccessPort(port));
  };

  const toggleRoot = (root: RemoteRoot, checked: boolean) => {
    const next = checked
      ? [...selectedRoots, root.path]
      : selectedRoots.filter((path) => path.toLowerCase() !== root.path.toLowerCase());
    if (next.length === 0) {
      setError(t("remoteAccess.rootsEmpty"));
      return;
    }
    void run(() => setRemoteAccessRoots(next));
  };

  const copyValue = (value: string, key: string) => {
    void writeText(value)
      .then(() => {
        setCopied(key);
        window.setTimeout(() => setCopied((current) => (current === key ? null : current)), 1600);
      })
      .catch((err: unknown) => setError(errorText(err)));
  };

  const webUrl = status === null ? "" : status.public_url || status.urls[0] || "";

  const openWeb = (signedIn: boolean) => {
    if (status === null || !webUrl || !status.running) return;
    const url = signedIn ? `${webUrl}#token=${status.token}` : webUrl;
    void openRemoteUrl(url).catch((err: unknown) => setError(errorText(err)));
  };

  const regenerate = () => {
    if (!confirmRegenerate) {
      setConfirmRegenerate(true);
      setError(null);
      return;
    }
    void run(() => regenerateRemoteToken());
  };

  const actions = useMemo(() => {
    if (status === null) return [{ label: t("common.close"), onClick: onClose }];
    const label = busy
      ? t("remoteAccess.working")
      : !status.enabled
        ? t("remoteAccess.start")
        : !status.running
          ? t("remoteAccess.retry")
          : t("remoteAccess.stop");
    return [
      { label, onClick: toggleService, kind: "primary" as const, disabled: busy },
      { label: t("common.close"), onClick: onClose },
    ];
  }, [status, busy, t, onClose]); // eslint-disable-line react-hooks/exhaustive-deps

  const shownError = error;
  const tokenMask = "•".repeat(Math.max(16, status?.token.length ?? 24));

  return (
    <Dialog label={t("remoteAccess.title")} width={720} onClose={onClose} actions={actions}>
      <div>
        <h2 className="text-[14px] font-semibold text-primary">{t("remoteAccess.title")}</h2>
        <p className="mt-1 text-[12px] leading-relaxed text-secondary">{t("remoteAccess.subtitle")}</p>
      </div>

      {status === null ? (
        <p className="border-t border-line pt-3 text-[12px] text-secondary">
          {shownError ?? t("remoteAccess.checking")}
        </p>
      ) : (
        <div className="flex max-h-[62vh] flex-col gap-3 overflow-y-auto pr-0.5">
          <div
            className="flex items-center justify-between gap-4 rounded-lg border border-line px-3 py-2"
            style={{ backgroundColor: "var(--bg-window)" }}
          >
            <span className="text-[12px] text-primary">{t("remoteAccess.status")}</span>
            <StatusBadge running={status.running} />
          </div>

          {shownError !== null && (
            <p className="rounded-lg border border-line p-2.5 text-[11px] leading-relaxed" style={{ color: "var(--danger)" }}>
              {t("remoteAccess.error")} {shownError}
            </p>
          )}

          <section className="flex flex-col gap-2 border-t border-line pt-3">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="text-[12px] font-semibold text-primary">{t("remoteAccess.addresses")}</h3>
              {!status.running && <span className="text-[11px] text-secondary">{t("remoteAccess.notRunning")}</span>}
            </div>

            {status.public_url !== "" && (
              <div className="flex items-center gap-2">
                <span className="w-[112px] shrink-0 text-[11px] text-secondary">{t("remoteAccess.publicUrl")}</span>
                <code className="min-w-0 flex-1 select-all truncate rounded-md border border-line px-2 py-1 font-mono text-[11px] text-primary" style={{ backgroundColor: "var(--bg-window)" }}>
                  {status.public_url}
                </code>
                <FieldButton onClick={() => copyValue(status.public_url, "public")}>
                  {copied === "public" ? t("remoteAccess.copied") : t("remoteAccess.copy")}
                </FieldButton>
              </div>
            )}

            {status.urls.map((url) => (
              <div key={url} className="flex items-center gap-2">
                <span className="w-[112px] shrink-0 text-[11px] text-secondary">
                  {url.includes("127.0.0.1") ? t("remoteAccess.localAddress") : t("remoteAccess.lanAddress")}
                </span>
                <code className="min-w-0 flex-1 select-all truncate rounded-md border border-line px-2 py-1 font-mono text-[11px] text-primary" style={{ backgroundColor: "var(--bg-window)" }}>
                  {url}
                </code>
                <FieldButton onClick={() => copyValue(url, url)}>
                  {copied === url ? t("remoteAccess.copied") : t("remoteAccess.copy")}
                </FieldButton>
              </div>
            ))}

            <div className="mt-1 flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={() => openWeb(false)}
                disabled={!status.running || webUrl === ""}
                className="fw-button is-primary"
              >
                {t("remoteAccess.open")}
              </button>
              <button
                type="button"
                onClick={() => openWeb(true)}
                disabled={!status.running || webUrl === ""}
                className="fw-button"
              >
                {t("remoteAccess.openSigned")}
              </button>
              <button
                type="button"
                onClick={() => copyValue(`${webUrl}#token=${status.token}`, "login")}
                disabled={webUrl === ""}
                className="fw-button"
              >
                {copied === "login" ? t("remoteAccess.copied") : t("remoteAccess.copyLogin")}
              </button>
            </div>
          </section>

          <section className="flex flex-col gap-2 border-t border-line pt-3">
            <h3 className="text-[12px] font-semibold text-primary">{t("remoteAccess.serverSection")}</h3>

            <div className="flex items-center gap-2">
              <span className="w-[112px] shrink-0 text-[11px] text-secondary">{t("remoteAccess.port")}</span>
              <input
                type="number"
                min={1024}
                max={65535}
                value={portText}
                disabled={busy}
                onChange={(event) => setPortText(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    applyPort();
                  }
                }}
                className="w-[110px] rounded-md border border-line bg-transparent px-2 py-1 text-[11px] text-primary outline-none focus:border-accent"
              />
              <FieldButton onClick={applyPort} disabled={busy || portText === String(status.port)}>
                {t("remoteAccess.apply")}
              </FieldButton>
            </div>

            <div className="flex items-center gap-2">
              <span className="w-[112px] shrink-0 text-[11px] text-secondary">{t("remoteAccess.publicUrl")}</span>
              <input
                type="text"
                value={publicUrl}
                disabled={busy}
                spellCheck={false}
                placeholder={PUBLIC_URL_EXAMPLE}
                onChange={(event) => setPublicUrl(event.target.value)}
                onKeyDown={(event) => {
                  if (event.key === "Enter") {
                    event.preventDefault();
                    void run(() => setRemoteAccessPublicUrl(publicUrl));
                  }
                }}
                className="min-w-0 flex-1 rounded-md border border-line bg-transparent px-2 py-1 font-mono text-[11px] text-primary outline-none focus:border-accent"
              />
              <FieldButton onClick={() => void run(() => setRemoteAccessPublicUrl(publicUrl))} disabled={busy || publicUrl === status.public_url}>
                {t("remoteAccess.apply")}
              </FieldButton>
            </div>
            <p className="pl-[120px] text-[10px] leading-relaxed text-secondary">{t("remoteAccess.publicUrlHint")}</p>

            <label className="flex items-start gap-2 pl-[112px] text-[11px] text-primary">
              <input
                type="checkbox"
                checked={status.allow_lan}
                disabled={busy}
                onChange={(event) => void run(() => setRemoteAccessLan(event.target.checked))}
                className="mt-0.5"
              />
              <span className="flex flex-col gap-0.5">
                <span>{t("remoteAccess.lan")}</span>
                <span className="text-[10px] leading-relaxed text-secondary">{t("remoteAccess.lanHint")}</span>
              </span>
            </label>
          </section>

          <section className="flex flex-col gap-2 border-t border-line pt-3">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="text-[12px] font-semibold text-primary">{t("remoteAccess.token")}</h3>
              <span className="text-[10px] text-secondary">{t("remoteAccess.tokenHint")}</span>
            </div>
            <div className="flex items-center gap-2">
              <code className="min-w-0 flex-1 overflow-hidden text-ellipsis whitespace-nowrap rounded-md border border-line px-2 py-1 font-mono text-[11px] tracking-wide text-primary" style={{ backgroundColor: "var(--bg-window)" }}>
                {showToken ? status.token : tokenMask}
              </code>
              <FieldButton onClick={() => setShowToken(!showToken)}>
                {t(showToken ? "remoteAccess.hideToken" : "remoteAccess.showToken")}
              </FieldButton>
              <FieldButton onClick={() => copyValue(status.token, "token")}>
                {copied === "token" ? t("remoteAccess.copied") : t("remoteAccess.copy")}
              </FieldButton>
              <FieldButton onClick={regenerate} disabled={busy}>
                {t(confirmRegenerate ? "remoteAccess.regenerateConfirm" : "remoteAccess.regenerate")}
              </FieldButton>
            </div>
            <p className="text-[10px] leading-relaxed text-secondary">{t("remoteAccess.regenerateHint")}</p>
          </section>

          <section className="flex flex-col gap-2 border-t border-line pt-3">
            <div className="flex items-baseline justify-between gap-3">
              <h3 className="text-[12px] font-semibold text-primary">{t("remoteAccess.roots")}</h3>
              <span className="text-[10px] text-secondary">{t("remoteAccess.rootsHint")}</span>
            </div>
            <div className="flex max-h-[24vh] flex-col overflow-y-auto rounded-lg border border-line">
              {status.roots.map((root, index) => (
                <label
                  key={root.path}
                  className={"flex items-center gap-2 px-2.5 py-1.5 text-[11px] " + (index > 0 ? "border-t border-line" : "")}
                >
                  <input
                    type="checkbox"
                    checked={selectedRoots.some((path) => path.toLowerCase() === root.path.toLowerCase())}
                    disabled={busy || root.missing}
                    onChange={(event) => toggleRoot(root, event.target.checked)}
                  />
                  <span className="min-w-0 flex-1 truncate text-primary">{labelForRoot(root, t)}</span>
                  {root.missing ? (
                    <span className="shrink-0 text-[10px] text-secondary">{t("remoteAccess.missing")}</span>
                  ) : (
                    root.kind === "drive" && root.total_bytes !== null && root.free_bytes !== null && (
                      <span className="shrink-0 text-[10px] text-secondary">
                        {formatSize(root.free_bytes, false)} / {formatSize(root.total_bytes, false)}
                      </span>
                    )
                  )}
                  <span className="min-w-0 max-w-[45%] shrink-0 truncate text-[10px] text-secondary" title={root.path}>
                    {root.path}
                  </span>
                </label>
              ))}
            </div>
          </section>

          <p className="rounded-lg border border-line p-2.5 text-[10px] leading-relaxed text-secondary" style={{ backgroundColor: "var(--bg-window)" }}>
            {t("remoteAccess.security")}
          </p>
        </div>
      )}
    </Dialog>
  );
}
