import { useMemo, useSyncExternalStore } from "react";

import { getSnapshot, setLanguage, subscribe as subscribeStorage } from "../lib/storage";
import { en } from "./en";
import { zhCN } from "./zh-CN";

/**
 * Překlady UI. Výchozí je angličtina, čeština a zjednodušená čínština se
 * zapnou podle jazyka systému (navigator.language) nebo ručně v menu Více.
 *
 * Slovníky jsou ploché (`"toolbar.sort"`), hodnota je buď text s parametry
 * `{name}`, nebo plurál `{ one, few, other }` vybraný přes Intl.PluralRules
 * podle `params.count`.
 *
 * Komponenty berou `t` z useT() — tím se při přepnutí jazyka překreslí.
 * Mimo React (callbacky, toasty) stačí obyčejné `t`, které čte aktuální locale.
 */

/** Kód jazyka (BCP-47), např. "en", "zh-CN", "cs". */
export type Locale = string;
export type LanguageSetting = "system" | Locale;
export type MessageKey = keyof typeof en;
export type Params = Record<string, string | number>;
export type Translate = (key: MessageKey, params?: Params) => string;

type Plural = { one?: string; few?: string; many?: string; other: string };
export type Message = string | Plural;
/** Jazykový balíček může být neúplný — chybějící klíče se berou z angličtiny. */
export type Dictionary = Partial<Record<MessageKey, Message>>;
/** Jeden jazyk do nabídky menu: kód a jméno v tom jazyce ("Čeština"). */
export type LocaleInfo = { code: string; name: string };

/** 核心语言：随应用发布，永远可用。其它语言由语言插件注册（每种语言一个插件）。 */
const CORE_LOCALES = new Set(["en", "zh-CN"]);

const dictionaries = new Map<string, Dictionary>([
  ["en", en as Dictionary],
  ["zh-CN", zhCN as Dictionary],
]);

const localeNames = new Map<string, string>([
  ["en", "English"],
  ["zh-CN", "简体中文"],
]);

/** Jazyk systému — přesná shoda, jinak první registrovaný jazyk se stejným
 *  základem ("cs-CZ" → "cs", "zh-TW" → "zh-CN"), jinak angličtina. */
export function systemLocale(): Locale {
  if (typeof navigator === "undefined") return "en";
  const candidates = [...(navigator.languages ?? []), navigator.language].filter(Boolean);
  for (const candidate of candidates) {
    const tag = candidate.toLowerCase();
    for (const code of dictionaries.keys()) {
      if (code.toLowerCase() === tag) return code;
    }
    const primary = tag.split("-")[0];
    for (const code of dictionaries.keys()) {
      if (code.toLowerCase().split("-")[0] === primary) return code;
    }
  }
  return "en";
}

export function resolveLocale(setting: LanguageSetting): Locale {
  if (setting === "system") return systemLocale();
  // 用户选过的语言插件被删掉时不要卡在空白语言上：直接回退英语。
  return dictionaries.has(setting) ? setting : "en";
}

/* ------------------------------ locale signál ------------------------------ */

let current: Locale = resolveLocale(getSnapshot().language);
const listeners = new Set<() => void>();

function applyDocumentLanguage(locale: Locale) {
  if (typeof document !== "undefined") document.documentElement.lang = locale;
}
applyDocumentLanguage(current);

/** 重新按设置算当前语言：语言插件注册/移除后当前语言可能变（例如从英语回退
 *  变成用户真正选中的插件语言），这时要通知所有组件重画。 */
function refreshCurrentLocale(): void {
  const next = resolveLocale(getSnapshot().language);
  const changed = next !== current;
  current = next;
  if (changed) applyDocumentLanguage(next);
  for (const listener of listeners) listener();
}

// Nastavení se načítá asynchronně a mění se z menu — locale jde za ním.
subscribeStorage(refreshCurrentLocale);

/** Aktuální jazyk UI ("en" | "cs" | "zh-CN"). Mění se jen přes languageSetting. */
export const localeSignal = {
  get value(): Locale {
    return current;
  },
  subscribe(listener: () => void): () => void {
    listeners.add(listener);
    return () => {
      listeners.delete(listener);
    };
  },
};

/** 设置里选的语言（"system" 或具体代码），随设置变化重画。 */
export function useLanguageSetting(): LanguageSetting {
  return useSyncExternalStore(
    subscribeStorage,
    () => getSnapshot().language,
    () => getSnapshot().language,
  );
}

/** Volba uživatele uložená v settings.json: podle systému, nebo napevno. */
export const languageSetting = {
  get value(): LanguageSetting {
    return getSnapshot().language;
  },
  set(value: LanguageSetting): Promise<void> {
    return setLanguage(value);
  },
};

export function getLocale(): Locale {
  return current;
}

/* --------------------------- jazyky z pluginů ---------------------------- */

/** 语言插件注册的菜单项：核心语言在前，插件语言按注册顺序追加。 */
let localeList: LocaleInfo[] = [...localeNames].map(([code, name]) => ({ code, name }));
const localeListeners = new Set<() => void>();

function bumpLocales(): void {
  localeList = [...localeNames].map(([code, name]) => ({ code, name }));
  for (const listener of localeListeners) listener();
}

function subscribeLocales(listener: () => void): () => void {
  localeListeners.add(listener);
  return () => {
    localeListeners.delete(listener);
  };
}

export function availableLocales(): LocaleInfo[] {
  return localeList;
}

/** 菜单用的语言列表，随语言插件加载/卸载刷新。 */
export function useAvailableLocales(): LocaleInfo[] {
  return useSyncExternalStore(subscribeLocales, availableLocales, availableLocales);
}

/**
 * 语言插件的 activate() 里调用：注册一个语言（一个插件只放一种语言）。
 * 返回 false 表示拒绝——核心语言不能被覆盖，代码或名字不合法也不收。
 */
export function registerLocale(pack: { code?: unknown; name?: unknown; messages?: unknown }): boolean {
  const code = typeof pack.code === "string" ? pack.code.trim() : "";
  const name = typeof pack.name === "string" ? pack.name.trim() : "";
  if (!/^[A-Za-z]{2,3}(?:-[A-Za-z0-9]{2,8})*$/.test(code)) return false;
  if (CORE_LOCALES.has(code)) return false;
  if (name === "" || pack.messages === null || typeof pack.messages !== "object") return false;
  dictionaries.set(code, pack.messages as Dictionary);
  localeNames.set(code, name);
  bumpLocales();
  refreshCurrentLocale();
  return true;
}

/** 重新加载插件前清掉插件注册的语言，核心语言留下（删掉的插件不能还留在菜单里）。 */
export function clearPluginLocales(): void {
  let changed = false;
  for (const code of [...localeNames.keys()]) {
    if (CORE_LOCALES.has(code)) continue;
    localeNames.delete(code);
    dictionaries.delete(code);
    changed = true;
  }
  if (!changed) return;
  bumpLocales();
  refreshCurrentLocale();
}

/* --------------------------------- překlad --------------------------------- */

const pluralRules = new Map<Locale, Intl.PluralRules>();
const numberFormats = new Map<Locale, Intl.NumberFormat>();

function pluralCategory(locale: Locale, count: number): Intl.LDMLPluralRule {
  let rules = pluralRules.get(locale);
  if (!rules) {
    rules = new Intl.PluralRules(locale);
    pluralRules.set(locale, rules);
  }
  return rules.select(count);
}

/** Celá čísla v parametrech dostanou oddělovač tisíců podle jazyka (1,234 / 1 234). */
export function formatNumber(value: number, locale: Locale = current): string {
  let format = numberFormats.get(locale);
  if (!format) {
    format = new Intl.NumberFormat(locale);
    numberFormats.set(locale, format);
  }
  return format.format(value);
}

function translate(locale: Locale, key: MessageKey, params?: Params): string {
  const message: Message | undefined = dictionaries.get(locale)?.[key] ?? en[key];
  if (message === undefined) return key;

  let text: string;
  if (typeof message === "string") {
    text = message;
  } else {
    const count = typeof params?.count === "number" ? params.count : 0;
    const category = pluralCategory(locale, count);
    text = (message as Record<string, string | undefined>)[category] ?? message.other;
  }

  if (!params) return text;
  return text.replace(/\{(\w+)\}/g, (match, name: string) => {
    const value = params[name];
    if (value === undefined) return match;
    return typeof value === "number" ? formatNumber(value, locale) : value;
  });
}

/** Překlad v aktuálním jazyce — pro kód mimo render (callbacky, chyby). */
export const t: Translate = (key, params) => translate(current, key, params);

/** Klíč poskládaný za běhu ("folder." + id) — ověří, že ve slovníku je. */
export function isMessageKey(key: string): key is MessageKey {
  return Object.prototype.hasOwnProperty.call(en, key);
}

/** Aktuální locale jako React stav — komponenta se při změně překreslí. */
export function useLocale(): Locale {
  return useSyncExternalStore(localeSignal.subscribe, getLocale, getLocale);
}

/** `t` vázané na aktuální jazyk; nová identita při přepnutí jazyka. */
export function useT(): Translate {
  const locale = useLocale();
  return useMemo<Translate>(() => (key, params) => translate(locale, key, params), [locale]);
}

/** Hláška o nepovedené akci: „Přejmenování selhalo — nemáte oprávnění". */
export function failure(action: MessageKey, err: unknown): string {
  return t("error.operation", { action: t(action), detail: errorText(err) });
}

/** Text chyby z backendu nebo JS — bez prefixu "Error: ". */
export function errorText(err: unknown): string {
  return err instanceof Error ? err.message : String(err);
}
