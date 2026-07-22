# Главное меню — арт

Стиль — общий пиксель-канон, см. `art/STYLE.md` (TRUE pixel art, VGA, дизеринг; секрет —
downscale nearest-neighbor + квантизация палитры).

## Куда класть key-art
- **База:** `public/ui/menu-bg.png` — сцена без молний.
- **Вспышка:** `public/ui/menu-bg-lightning.png` — тот же кадр с болтами и холодными отблесками.
- Соотношение **16:9**, сцена БЕЗ текста/лого (лого и меню — поверх в UI).
- Движок рисует фон через `MenuKeyArt` (full-bleed `object-fit: cover`, без параллакса;
  редкий double-strike flash ~каждые 7–18 с, первая вспышка ~3 с). Если базы нет —
  тёмный градиент. Loading → меню: crossfade хрома на общем фоне. Меню → игра:
  шторка через чёрный (`menu-flow` / `scene-curtain`).

## Канон композиции (текущий)
- **Слева крупно:** Кот Баюн сидит на камне с лютней (референс личности —
  `public/sprites/npcs/bayun-idle.png` + `bayun=cat=npc.png`).
- **Справа:** эпическая тёмная башня под тяжёлыми тучами; одно тёплое окно.
- **Центр:** спокойнее / темнее — под вертикальный список меню.
- **Акценты тепла:** только фонарь Баюна + окно башни + янтарные глаза.
- **Гроза:** базовый кадр без молний (`menu-bg.png`); вспышка —
  `menu-bg-lightning.png` (болты + холодные отблески). `MenuKeyArt` иногда
  проигрывает двойной strike (~7–18 с).
- **Палитра:** сильная — насыщенные indigo/violet/charcoal + янтарь.
- **Текущий установленный:** `menu-bayun-tower-v2-hires` (16:9 → `menu-bg.png`).
- Кандидаты / бэкап: `public/ui/_candidates/` (`menu-bayun-tower-v*`, `menu-bg-prev.png`).

## Промпт key-art (Баюн + башня)
```
TRUE pixel art title-screen key art, early-1990s DOS CRPG (HoMM2 / Might & Magic /
Lands of Lore). 16:9. Limited rich VGA palette, visible chunky pixels, hand-dithered
sky, hard edges, NO anti-aliasing, NO blur, NO text, NO logo.

LEFT foreground: LARGE Cat Bayun — anthropomorphic upright black cat bard sitting on
a stone boulder (~40-50% of frame height). Hooded tattered cloak, fur mantle, ears
through hood, pale ash-gray muzzle/chin, solid amber-orange eyes (no soft bloom),
thick bushy tail, round dark-wood lute on his lap, belt lantern with warm amber core,
small skull amulet. Serious Slavic myth bard — not cute, not chibi. Match attached
Bayun reference identity.

RIGHT background: colossal crooked dark gothic wizard tower on a rocky hill under
HEAVY storm clouds (indigo/charcoal/deep violet dither). NO lightning. One high window
glows warm amber. Winding path up the slope. Center of frame darker/calmer for UI.

Dual warm accents only: lantern + tower window (+ amber eyes). Rich saturated storm
palette. Box-cover epic mood as authentic 90s pixel art.
```
Референсы при генерации: `bayun-idle.png`, опц. `bayun=cat=npc.png`.
Затем подгон под 16:9 и лёгкая индексация палитры (см. STYLE.md).

## Заметки по UI меню (готово в коде)
- Каменная панель меню + курсор-наводка ►, пиксель-рамка по краю, версия в углу.
- Заголовок — плейсхолдер `Аркана` (поменять в `StartMenu.tsx`, когда выберем имя).
- Под заголовком — ротация безымянной ехидной строки (нарратор-голос), список в
  `TAGLINES` в `StartMenu.tsx`.
- 🔜 Пиксель/битмап-шрифт заголовка (положить .woff в `public/fonts/`, подключить во
  `@font-face`) — добьёт ретро-вид. Сейчас — дисплейный шрифт + жёсткая пиксель-тень.

## Курсор «рука колдуна» (на будущее — код в styles.css закомментирован)
Положить `public/ui/cursor.png` (32×32, прозрачный, хотспот = кончик пальца), затем
раскомментировать блок курсора в `styles.css` (заменить SVG на
`cursor: url("/ui/cursor.png") <Hx> <Hy>, default;`).
```
Pixel-art mouse CURSOR icon: a wizard's pointing hand. TRUE pixel art, designed to read at
~32x32 (make it large ~512px, then downscale). Transparent background, isolated icon only.
BOLD solid black outline, limited palette, hard pixels, NO anti-aliasing, NO glow/blur.
A gaunt pale sorcerer's hand from a dark robe cuff, INDEX FINGER extended pointing toward
the UP-LEFT corner (fingertip = cursor tip/hotspot), other fingers curled. Pale bone-white
skin, cold grey shading, small dark sleeve cuff, one tiny gem ring as the single accent
(faint crimson/gold). Strong simple silhouette, instantly readable as a cursor at tiny size
on BOTH dark and bright backgrounds. No text.
```
Опц. «активный» (клик): тот же, но на кончике пальца 1–2 ярких пикселя-искры (без glow) →
`public/ui/cursor-click.png`.
