/** Game-wide constants. */
import type { Lang } from './i18n';

/** Display titles. Shown on the loading screen and main menu as text for now
 *  (bitmap logos live in /ui/logo-ru.png / logo-en.png when we switch back). */
export const GAME_TITLE_RU = 'Багровая Башня';
export const GAME_TITLE_EN = 'The Crimson Tower';

/** Default / RU title — most call sites; language-aware UI uses `gameTitle()`. */
export const GAME_TITLE = GAME_TITLE_RU;

export function gameTitle(lang: Lang = 'ru'): string {
  return lang === 'en' ? GAME_TITLE_EN : GAME_TITLE_RU;
}
