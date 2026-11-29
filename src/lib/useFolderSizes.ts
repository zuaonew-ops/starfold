import { useEffect, useMemo, useRef, useState } from "react";

import { cancelFolderSizes, folderSizes as fetchFolderSizes, isCancelled } from "../fileops";
import { folderSizeKey } from "../format";
import { isRemotePath } from "./remote";
import type { FileEntry } from "../types";

/** Víc než tohle najednou nemá smysl počítat — velký adresář by jen čekal. */
const MAX_TARGETS = 120;

let lastRequestId = 0;

/**
 * Velikosti podsložek aktuálního výpisu pro sloupec Velikost. Počítají se jen
 * na vyžádání (nastavení folderSizes) a po dokončení každé složky se doplní;
 * při změně adresáře se předchozí výpočet zruší.
 */
export function useFolderSizes(
  entries: FileEntry[],
  enabled: boolean,
): ReadonlyMap<string, number> {
  const dirs = useMemo(
    () =>
      enabled
        ? entries
            .filter((entry) => entry.is_dir && !isRemotePath(entry.path))
            .slice(0, MAX_TARGETS)
            .map((entry) => entry.path)
        : [],
    [entries, enabled],
  );
  const signature = dirs.join("\n");
  const [sizes, setSizes] = useState<ReadonlyMap<string, number>>(() => new Map());
  const currentRequest = useRef(0);

  useEffect(() => {
    if (!enabled || dirs.length === 0) {
      setSizes((previous) => (previous.size === 0 ? previous : new Map()));
      return;
    }

    let active = true;
    const requestId = (lastRequestId += 1);
    currentRequest.current = requestId;
    setSizes(new Map());

    fetchFolderSizes(dirs, requestId, (entry) => {
      if (!active || currentRequest.current !== requestId) return;
      setSizes((previous) => {
        const next = new Map(previous);
        next.set(folderSizeKey(entry.path), entry.bytes);
        return next;
      });
    }).catch((err: unknown) => {
      if (active && !isCancelled(err)) console.warn("folder sizes:", err);
    });

    return () => {
      active = false;
      void cancelFolderSizes(requestId).catch(() => {});
    };
    // dirs se mění s entries; signature drží efekt stabilní při stejném výběru.
    // eslint-disable-next-line react-hooks/exhaustive-deps
  }, [enabled, signature]);

  return sizes;
}
