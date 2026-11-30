import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from "react";
import { createPortal } from "react-dom";
import { Check, ChevronRight } from "lucide-react";

import { useT } from "../i18n";
import { TAG_COLORS, TAG_HEX, tagLabel } from "../lib/tags";
import type { TagColor } from "../types";

type ActionItem = {
  type: "item";
  label: string;
  shortcut?: string;
  danger?: boolean;
  disabled?: boolean;
  /** Přepínač (režim zobrazení, řazení). undefined = obyčejná položka bez háčku. */
  checked?: boolean;
  /** Barevný puntík před názvem (menu Štítky). */
  dot?: string;
  /** Ikona před názvem (16 px) — menu Nový. */
  icon?: React.ReactNode;
  /** Bublina s vysvětlením po najetí (Styl průhlednosti: rozmazaná). */
  tooltip?: string;
  onSelect: () => void;
  /** Shift+klik (Shift+Enter) položku místo spuštění rozbalí na podmenu s těmito
   *  volbami — „Otevřít v terminálu" → všechny dostupné terminály. */
  shiftItems?: SubmenuEntry[];
};

/** Položka podmenu: akce, oddělovač, nebo další podmenu (Zobrazit ▸ Přípony souborů ▸). */
type SubmenuEntry =
  | { type: "separator" }
  | ActionItem
  | { type: "submenu"; label: string; items: SubmenuEntry[] };

export type MenuItem =
  | { type: "separator" }
  /** Šedý popisek nahoře v menu ("3 položky") — nedá se na něj kliknout. */
  | { type: "header"; label: string }
  | ActionItem
  /** Řádek s paletou barev v podmenu. Klik na barvu menu nezavírá. */
  | {
      type: "tags";
      label: string;
      active: TagColor[];
      onToggle: (color: TagColor) => void;
    }
  /** Řádek, který po najetí rozbalí další seznam (Zobrazit ▸, Seřadit podle ▸). */
  | { type: "submenu"; label: string; disabled?: boolean; items: SubmenuEntry[] };

type ContextMenuProps = {
  x: number;
  y: number;
  items: MenuItem[];
  onClose: () => void;
  /** Prvky, které menu otevírají a zavírají samy (tlačítka toolbaru). Klik
   *  na ně menu nezavře — jinak by ho posluchač zavřel a klik hned otevřel. */
  triggerSelector?: string;
};

const MARGIN = 8;
/** Puntíky tagů 18 px s mezerou 8 (gap-2), odsazení 10 (px-2.5) a rámeček 1. */
const PALETTE_WIDTH = TAG_COLORS.length * 18 + (TAG_COLORS.length - 1) * 8 + 2 * 10 + 2;
// Vejde se i „Síla průhlednosti: střední" / „Transparency Strength: Medium".
const SUBMENU_WIDTH = 248;

/* ------------------------------ paleta tagů ------------------------------- */

type TagRowProps = {
  label: string;
  active: TagColor[];
  onToggle: (color: TagColor) => void;
  /** Podmenu se u pravého okraje musí vyklopit doleva. */
  flip: boolean;
  open: boolean;
  onHover: () => void;
};

function TagRow({ label, active, onToggle, flip, open, onHover }: TagRowProps) {
  const t = useT();
  return (
    <div className="relative" onMouseEnter={onHover}>
      <div className={`fw-menu-item ${open ? "is-highlighted" : ""}`}>
        <span className="min-w-0 flex-1 truncate">{label}</span>
        <ChevronRight size={13} strokeWidth={2} className="fw-menu-shortcut shrink-0" />
      </div>

      {open && (
        <div
          className="fw-popover absolute z-10 flex items-center gap-2 rounded-[8px] px-2.5 py-2"
          style={{
            top: -5,
            [flip ? "right" : "left"]: "100%",
            width: PALETTE_WIDTH,
          }}
        >
          {TAG_COLORS.map((color) => {
            const isActive = active.includes(color);

            return (
              <button
                key={color}
                type="button"
                data-tooltip={tagLabel(color)}
                aria-pressed={isActive}
                aria-label={t("menu.tagButton", { tag: tagLabel(color) })}
                // Menu po kliknutí schválně zůstává — tagů jde přidat víc najednou.
                onClick={() => onToggle(color)}
                className="flex h-[18px] w-[18px] shrink-0 items-center justify-center rounded-full fw-t-transform hover:scale-110"
                style={{
                  border: isActive ? "2px solid var(--text-primary)" : "2px solid transparent",
                }}
              >
                <span
                  className="rounded-full"
                  style={{
                    width: 14,
                    height: 14,
                    backgroundColor: TAG_HEX[color],
                    boxShadow: "var(--swatch-edge)",
                  }}
                />
              </button>
            );
          })}
        </div>
      )}
    </div>
  );
}

/* ------------------------------- položky ---------------------------------- */


function ActionRow({
  item,
  onDone,
  onHover,
  onExpand,
  highlighted = false,
}: {
  item: ActionItem;
  onDone: () => void;
  onHover?: () => void;
  /** Shift+klik na položku se `shiftItems` — rozbalit podmenu, nezavírat. */
  onExpand?: () => void;
  /** Kurzor klávesnice stojí na téhle položce. */
  highlighted?: boolean;
}) {
  return (
    <button
      type="button"
      role={item.checked === undefined ? "menuitem" : "menuitemcheckbox"}
      aria-checked={item.checked}
      disabled={item.disabled}
      data-tooltip={item.tooltip}
      onMouseEnter={onHover}
      onClick={(event) => {
        if (event.shiftKey && item.shiftItems && onExpand) {
          onExpand();
          return;
        }
        item.onSelect();
        onDone();
      }}
      className={`fw-menu-item ${highlighted ? "is-highlighted" : ""} ${
        item.danger ? "is-danger" : ""
      } disabled:pointer-events-none`}
    >
      {item.checked !== undefined && (
        <span className="-ml-1 -mr-2 flex w-3.5 shrink-0 justify-center">
          {item.checked && <Check size={13} strokeWidth={2.5} />}
        </span>
      )}
      {item.dot && (
        <span
          aria-hidden
          className="-mr-2 shrink-0 rounded-full"
          style={{
            width: 10,
            height: 10,
            background: item.dot,
            boxShadow: "var(--swatch-edge)",
          }}
        />
      )}
      {item.icon && (
        <span aria-hidden className="fw-menu-icon">
          {item.icon}
        </span>
      )}
      <span className="min-w-0 flex-1 truncate">{item.label}</span>
      {item.shortcut && <span className="fw-menu-shortcut shrink-0">{item.shortcut}</span>}
    </button>
  );
}

type SubmenuRowProps = {
  label: string;
  disabled?: boolean;
  items: SubmenuEntry[];
  flip: boolean;
  open: boolean;
  highlighted?: boolean;
  onHover: () => void;
  onDone: () => void;
};

function SubmenuRow({
  label,
  disabled,
  items,
  flip,
  open,
  highlighted = false,
  onHover,
  onDone,
}: SubmenuRowProps) {
  const rowRef = useRef<HTMLDivElement>(null);
  const panelRef = useRef<HTMLDivElement>(null);
  // 主菜单为了超高时可滚动套了一层 overflow 容器，绝对定位的子菜单会被它
  // 剪掉；子菜单因此挂到 body（createPortal），用 fixed 定位贴着这一行放。
  const [place, setPlace] = useState<{ left: number; top: number } | null>(null);
  // Vnořené podmenu (jen myší, najetím) — otevřené je nejvýš jedno. Po
  // zavření tohohle podmenu se zapomene, jinak by se příště otevřelo samo.
  const [openChild, setOpenChild] = useState<number | null>(null);
  useEffect(() => {
    if (!open) {
      setOpenChild(null);
      setPlace(null);
    }
  }, [open]);

  // 先渲染到屏幕外量高度，再决定位置：右边缘不够就翻到左侧，上下夹在窗口内。
  useLayoutEffect(() => {
    if (!open) return;
    const row = rowRef.current;
    const panel = panelRef.current;
    if (!row || !panel) return;
    const anchor = row.getBoundingClientRect();
    const height = panel.offsetHeight;
    const left =
      anchor.right + SUBMENU_WIDTH + MARGIN > window.innerWidth
        ? anchor.left - SUBMENU_WIDTH
        : anchor.right;
    const top = Math.min(
      Math.max(MARGIN, anchor.top - 5),
      Math.max(MARGIN, window.innerHeight - height - MARGIN),
    );
    setPlace({ left, top });
  }, [open]);

  return (
    <div ref={rowRef} className="relative" onMouseEnter={disabled ? undefined : onHover}>
      <div
        className={`fw-menu-item ${!disabled && (open || highlighted) ? "is-highlighted" : ""} ${
          disabled ? "opacity-40" : ""
        }`}
      >
        <span className="min-w-0 flex-1 truncate">{label}</span>
        <ChevronRight size={13} strokeWidth={2} className="fw-menu-shortcut shrink-0" />
      </div>

      {open && !disabled &&
        createPortal(
        <div
          ref={panelRef}
          data-fw-submenu=""
          className="fw-popover fixed rounded-[8px] p-1"
          style={{
            left: place?.left ?? -9999,
            top: place?.top ?? -9999,
            width: SUBMENU_WIDTH,
            zIndex: 70,
            visibility: place ? "visible" : "hidden",
            // 和主菜单一样：比窗口高时自己滚动，不再溢出到窗口外。
            maxHeight: `calc(100vh - ${MARGIN * 2}px)`,
            overflowY: "auto",
            overscrollBehavior: "contain",
          }}
        >
          {items.map((entry, index) =>
            entry.type === "separator" ? (
              <div key={`separator-${index}`} className="fw-menu-separator" />
            ) : entry.type === "submenu" ? (
              <SubmenuRow
                key={entry.label}
                label={entry.label}
                items={entry.items}
                flip={flip}
                open={openChild === index}
                onHover={() => setOpenChild(index)}
                onDone={onDone}
              />
            ) : (
              <ActionRow key={entry.label} item={entry} onDone={onDone} onHover={() => setOpenChild(null)} />
            ),
          )}
        </div>,
          document.body,
      )}
    </div>
  );
}

/* -------------------------------- menu ------------------------------------ */

export function ContextMenu({ x, y, items: given, onClose, triggerSelector }: ContextMenuProps) {
  const menuRef = useRef<HTMLDivElement>(null);
  /** Položka rozbalená Shift+klikem na podmenu ze svých `shiftItems`. */
  const [expanded, setExpanded] = useState<number | null>(null);
  const items = useMemo(
    () =>
      given.map((item, index): MenuItem =>
        index === expanded && item.type === "item" && item.shiftItems
          ? { type: "submenu", label: item.label, items: item.shiftItems }
          : item,
      ),
    [given, expanded],
  );
  const [position, setPosition] = useState({ left: x, top: y });
  const [flip, setFlip] = useState(false);
  const [openSubmenu, setOpenSubmenu] = useState<number | null>(null);
  /** Kurzor klávesnice (index v `items`), -1 = nikde. */
  const [cursor, setCursor] = useState(-1);

  // Klávesový posluchač je jeden po celou dobu života menu — položky
  // a kurzor si čte z refů, ať se kvůli každému posunu nepřevěšuje.
  const itemsRef = useRef(items);
  itemsRef.current = items;
  const cursorRef = useRef(cursor);
  cursorRef.current = cursor;

  // Zavírá se okamžitě — menu, které po výběru ještě chvíli dohasíná, působí
  // líně a kurzor pod ním už míří jinam.
  const requestClose = useCallback(() => onClose(), [onClose]);

  // Pravý klik jinam, když je menu otevřené: mousedown ho zavře a rodič hned
  // pošle nové do téže instance — stav kurzoru a podmenu patří tomu starému.
  useEffect(() => {
    setOpenSubmenu(null);
    setCursor(-1);
    setExpanded(null);
  }, [x, y]);

  // 键盘在菜单里移动时，高亮项始终滚到可见区域（菜单超高会内部滚动）。
  useEffect(() => {
    if (cursor < 0) return;
    const row = menuRef.current?.children[cursor];
    if (row instanceof HTMLElement) row.scrollIntoView({ block: "nearest" });
  }, [cursor]);

  // Po vykreslení se menu posune dovnitř okna, kdyby přetékalo.
  useLayoutEffect(() => {
    const menu = menuRef.current;
    if (!menu) return;

    // Měřit layout, ne getBoundingClientRect: ten je při úvodní animaci
    // zmenšený transformem, takže menu se posadilo moc nízko a jeho konec
    // přetekl pod okraj okna (dlouhé menu „Více“).
    const width = menu.offsetWidth;
    const height = menu.offsetHeight;
    const left = Math.max(MARGIN, Math.min(x, window.innerWidth - width - MARGIN));
    const top = Math.max(MARGIN, Math.min(y, window.innerHeight - height - MARGIN));

    setPosition({ left, top });
    // Menu vyroste z místa kliknutí, i když se kvůli okraji okna posunulo.
    menu.style.transformOrigin = `${x - left}px ${y - top}px`;
    setFlip(left + width + Math.max(PALETTE_WIDTH, SUBMENU_WIDTH) + MARGIN > window.innerWidth);
  }, [x, y]);

  useEffect(() => {
    function onPointerDown(event: MouseEvent) {
      const target = event.target as Element | null;
      if (menuRef.current?.contains(target)) return;
      // 子菜单是 portal，不在 menuRef 里；点它不算「点外面」。
      if (target?.closest?.("[data-fw-submenu]")) return;
      if (triggerSelector && target?.closest?.(triggerSelector)) return;
      requestClose();
    }
    function onKeyDown(event: KeyboardEvent) {
      const list = itemsRef.current;
      // Na co se dá kurzorem stoupnout: akce, podmenu, paleta tagů.
      const reachable = list
        .map((item, index) => ({ item, index }))
        .filter(({ item }) =>
          item.type === "tags" || ((item.type === "item" || item.type === "submenu") && !item.disabled),
        )
        .map(({ index }) => index);
      const position = reachable.indexOf(cursorRef.current);

      let handled = true;
      switch (event.key) {
        case "Escape":
          // Escape patří menu, ne tomu, co je pod ním — jinak by s menu
          // zavřel i Quick Look nebo zrušil rozepsané přejmenování.
          requestClose();
          break;
        case "ArrowDown":
          setCursor(reachable[position < 0 ? 0 : (position + 1) % reachable.length] ?? -1);
          setOpenSubmenu(null);
          break;
        case "ArrowUp":
          setCursor(
            reachable[position < 0 ? reachable.length - 1 : (position - 1 + reachable.length) % reachable.length] ?? -1,
          );
          setOpenSubmenu(null);
          break;
        case "Home":
          setCursor(reachable[0] ?? -1);
          break;
        case "End":
          setCursor(reachable[reachable.length - 1] ?? -1);
          break;
        case "Enter":
        case "ArrowRight": {
          const item = list[cursorRef.current];
          if (!item) break;
          if (item.type === "item" && event.key === "Enter") {
            if (event.shiftKey && item.shiftItems) {
              setExpanded(cursorRef.current);
              setOpenSubmenu(cursorRef.current);
              break;
            }
            item.onSelect();
            requestClose();
          } else if (item.type === "submenu" || item.type === "tags") {
            setOpenSubmenu(cursorRef.current);
          }
          break;
        }
        case "ArrowLeft":
          setOpenSubmenu(null);
          break;
        default:
          handled = false;
      }

      // Klávesy menu nesmí propadnout dolů (šipky by posouvaly výběr ve
      // výpisu, Enter by otevřel soubor).
      if (handled) {
        event.preventDefault();
        event.stopPropagation();
      }
    }
    function onScroll(event: Event) {
      if (!menuRef.current?.contains(event.target as Node)) requestClose();
    }

    // Vše v capture fázi: Quick Look i řádky volají stopPropagation, takže
    // v bubble fázi by klik mimo menu do window vůbec nedorazil. Scroll
    // nebublá, zachytit se dá jen tak.
    window.addEventListener("mousedown", onPointerDown, true);
    window.addEventListener("keydown", onKeyDown, true);
    window.addEventListener("scroll", onScroll, true);
    window.addEventListener("resize", requestClose);
    window.addEventListener("blur", requestClose);
    return () => {
      window.removeEventListener("mousedown", onPointerDown, true);
      window.removeEventListener("keydown", onKeyDown, true);
      window.removeEventListener("scroll", onScroll, true);
      window.removeEventListener("resize", requestClose);
      window.removeEventListener("blur", requestClose);
    };
  }, [requestClose, triggerSelector]);

  return createPortal(
    <div
      ref={menuRef}
      // Podle atributu tooltipy poznají, že je otevřené menu, a neukážou se.
      data-fw-menu=""
      role="menu"
      className={
        "fw-popover fw-menu fixed z-[60] rounded-[8px] p-1 text-[13px]" +
        // Dlouhé menu se zhustí, aby se do běžného okna vešlo celé.
        (items.length >= 18 ? " is-dense" : "")
      }
      style={{
        left: position.left,
        top: position.top,
        minWidth: 200,
        // 菜单不可能比窗口更高：超出的部分在菜单里滚动，否则底部会被
        // 窗口边缘裁掉（长菜单曾经只能看到上半截）。
        maxHeight: `calc(100vh - ${MARGIN * 2}px)`,
        overflowY: "auto",
        overscrollBehavior: "contain",
      }}
    >
      {items.map((item, index) => {
        if (item.type === "separator") {
          return (
            <div key={`separator-${index}`} className="fw-menu-separator" />
          );
        }

        if (item.type === "header") {
          return (
            <div
              key={`header-${index}`}
              role="presentation"
              className="px-3 pt-1 pb-0.5 text-[11px] font-medium text-secondary"
            >
              {item.label}
            </div>
          );
        }

        if (item.type === "tags") {
          return (
            <TagRow
              key={item.label}
              label={item.label}
              active={item.active}
              onToggle={item.onToggle}
              flip={flip}
              open={openSubmenu === index}
              onHover={() => {
                setOpenSubmenu(index);
                setCursor(index);
              }}
            />
          );
        }

        if (item.type === "submenu") {
          return (
            <SubmenuRow
              key={item.label}
              label={item.label}
              disabled={item.disabled}
              items={item.items}
              flip={flip}
              open={openSubmenu === index}
              highlighted={cursor === index}
              onHover={() => {
                setOpenSubmenu(index);
                setCursor(index);
              }}
              onDone={requestClose}
            />
          );
        }

        return (
          <ActionRow
            key={item.label}
            item={item}
            onDone={requestClose}
            onExpand={() => {
              setExpanded(index);
              setOpenSubmenu(index);
            }}
            highlighted={cursor === index}
            // Přejezd na obyčejnou položku zavře rozbalené podmenu.
            onHover={() => {
              setOpenSubmenu(null);
              setCursor(index);
            }}
          />
        );
      })}
    </div>,
    document.body,
  );
}
