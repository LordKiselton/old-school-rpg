# Главное меню — арт

Стиль — общий пиксель-канон, см. `art/STYLE.md` (TRUE pixel art, VGA, дизеринг; секрет —
downscale nearest-neighbor + квантизация палитры).

## Куда класть key-art
- **Файл:** `public/ui/menu-bg.png`
- Соотношение **16:9**, сцена БЕЗ текста/лого (лого и меню — поверх в UI).
- Движок рисует его на весь экран с `image-rendering: pixelated` + лёгкий Ken-Burns и
  параллакс. Если файла нет — меню падает на тёмный градиент (всё работает).

## Промпт key-art (пиксель, без кота)
```
Pixel-art title-screen key art for a retro fantasy RPG, in the style of early-1990s DOS
CRPG title screens — Heroes of Might & Magic II, Might & Magic / World of Xeen, Lands of
Lore. TRUE pixel art: limited VGA-style 256-color palette, visible chunky pixels,
hand-dithered gradients (especially the sky), hard edges, NO anti-aliasing, NO smooth
gradients, NO blur, low-resolution feel (~320x200), 16:9.
SUBJECT: a colossal crooked wizard's tower looming at dusk over a desolate land; a single
high window glows warm like a watching eye — the one warm accent in a cold, dithered
blue-grey, ominous palette. Detailed pixel rendering of stone, dithered clouds, foreground
ruins/rocks. Rich like a 90s box-cover rendered in pixels. Leave the upper area / one side
calmer and open for a logo and a menu list. No cat, no characters, no text, no logo.
```
Затем downscale до ~384px ширины nearest-neighbor + индексация палитры (см. STYLE.md).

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
