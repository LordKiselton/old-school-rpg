/**
 * Lightweight localization seam.
 *
 * - `t(key)` / `useT()` resolve a UI string by key for the current language,
 *   falling back to RU, then to the key itself (so a missing key is visible,
 *   not blank).
 * - `tData(id, field, fallback)` overlays localized DATA strings (item/spell/
 *   enemy names & descriptions) by id WITHOUT moving them out of the data
 *   files: data keeps its RU text inline as the default; a locale only needs
 *   to provide overrides for the ids it translates. Untranslated → fallback.
 *
 * Policy (decided 2026-06-16): RU is the complete locale; EN is a partial
 * overlay that grows as copy finalizes. New content (lore / cutscenes /
 * dialogue) is authored through this seam from the start; existing strings
 * migrate opportunistically — no mass retrofit.
 */
import { useSettings } from '../engine/settings';
import { UI_STRINGS } from './strings';

export type Lang = 'ru' | 'en';
export const LANGS: Lang[] = ['ru', 'en'];
export const LANG_LABEL: Record<Lang, string> = { ru: 'Русский', en: 'English' };

/** Per-language UI dictionaries (key → string). RU is the source of truth. */
export type UiDict = Record<string, string>;

/** Per-language DATA overlays: `${id}.${field}` → localized string. */
const DATA_STRINGS: Record<Lang, UiDict> = {
  ru: {}, // RU lives inline in the data files (the default) — overlay stays empty
  en: {},
};

export function translate(key: string, lang: Lang): string {
  return UI_STRINGS[lang]?.[key] ?? UI_STRINGS.ru[key] ?? key;
}

/** Localized data string by id+field, else the inline (RU default) fallback. */
export function tData(id: string, field: string, fallback: string, lang?: Lang): string {
  const l = lang ?? useSettings.getState().lang;
  return DATA_STRINGS[l]?.[`${id}.${field}`] ?? fallback;
}

/** Non-reactive lookup (data getters, non-component code). */
export function t(key: string): string {
  return translate(key, useSettings.getState().lang);
}

/** Reactive translator for React components — re-renders on language change. */
export function useT(): (key: string) => string {
  const lang = useSettings((s) => s.lang);
  return (key: string) => translate(key, lang);
}
