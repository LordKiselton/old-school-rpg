# Интро-катсцена — сценарий + промпты генерации

> **Примечание (2026-07-20):** полный сценарий (Контора, башня, колдун) — **архив full
> game**. Для демо возможен **укороченный cold open** или пропуск → [DEMO-DIRECTION.md](../DEMO-DIRECTION.md).

Вступительная катсцена игры. Играется **после создания/выбора партии, до старта
игры**. 3 «картинных» шота: иллюстрация + печатающаяся подпись. Голос —
кот-нарратор (тёплая ирония + дред; см. memory `lore-direction`).

## Ожидаемые ассеты
Складывать сюда (16:9, без текста на картинке — подпись накладываем в игре):
- `public/cutscenes/intro/shot-1.png` — дорога к башне
- `public/cutscenes/intro/shot-2.png` — колдун
- `public/cutscenes/intro/shot-3.png` — падение в недра

## Сценарий (визуал + подпись)

**ШОТ 1 — дорога к башне**
*Картина:* сумерки, дождь; четыре крошечных разномастных силуэта на тракте, перед
ними во всё небо кривая башня колдуна с единственным горящим окном.
> «В каждом краю есть Контора, что нанимает тех, кого не жалко, на дела, до которых
> никому нет дела. Дело было пустяковое: осмотреть заброшенную башню колдуна и
> составить опись — по бумагам он мёртв уже сто лет. Откликнулись четверо: не герои,
> просто те, у кого кончились варианты получше. Так и собрались — не судьбой, а
> пустыми кошельками.»

**ШОТ 2 — колдун**
*Картина:* зал невозможной чистоты и симметрии; в центре — колдун, фигура идеальной
неподвижности, смотрит на грязную с дороги четвёрку, как на пятно на ковре.
> «Бумаги, как водится, врали. Дверь закрылась сама, и башня вздохнула — так вздыхают
> не пустые дома. Колдун был очень даже жив — насколько это слово к нему применимо, —
> и очень не любил беспорядок. „Грязь,“ — сказал он, разглядывая их. „Дышите,
> кровоточите, наследили. Что ж — наведём порядок.“»

**ШОТ 3 — падение в недра**
*Картина:* провал; четверо летят вниз — над ними сужается идеальный белый зал, под
ними распахивается яркий, неправильный регион (закупоренные молнии, марширующие тени).
> «Пол ушёл из-под ног. Падение было долгим, а дно — глубоко в его владениях, где всё
> давно разложено по местам. Всё, кроме них. А что было дальше — пусть расскажут сами.»

→ дальше геймплей в регионе; нарратор смолкает, слово берут барки героев.

### Альтернативные строки (для тонкой настройки)
- Шот 2, мрачнее: «…„Грязь,“ — сказал он почти ласково. „Ничего. Я приберу.“»
- Шот 2, смешнее: «…„Опись?“ — переспросил он. „Чудно. Начнём с вас. Не дёргайтесь —
  портите линию.“»

---

## Промпты для ChatGPT (image gen)
Слать одним тредом: сначала «Сообщение 0», затем шоты по очереди. 16:9, без текста.

### Сообщение 0 — стиль и персонажи
```
I'm creating a 3-panel intro cutscene for an old-school dark-fantasy RPG.
Generate cinematic illustrations, 16:9, and keep the SAME style and SAME four
characters across all of them.

ART STYLE: hand-painted retro dark-fantasy illustration in the spirit of late-1980s /
early-1990s CRPG box art and AD&D cover paintings — dramatic chiaroscuro lighting,
moody muted palette with a single selective accent color, visible brushwork and a subtle
canvas grain, atmospheric and cinematic. Tone: grim and ominous but with a faint wry,
underdog undercurrent. No text, no letters, no logos, no watermark. Leave the lower
portion a bit darker/calmer for a caption overlay.

THE FOUR HEROES (ragtag, road-worn, broke — NOT shining heroes):
- KNIGHT: tall and broad, weary kind face, dented worn plate armor, a big battered shield.
- MAGE: young, lean, anxious, dark robe with a singed/burned hem and soot smudges,
  gripping a plain staff, eyebrows singed off.
- ROGUE: a sharp-eyed woman in hooded worn leather, twin daggers, a sly smirk, a small
  magpie trinket.
- PRIEST: an older, stooped, tired man in simple robes, a humble holy symbol, doubtful
  but kind eyes.

Reply "ready" and I'll describe panel 1.
```

### Panel 1 — road to the tower
```
PANEL 1. Wide cinematic establishing shot at rainy dusk. The four ragtag heroes, small
and dwarfed, trudge along a muddy road (seen from behind / three-quarter) toward a
colossal crooked wizard's tower that fills the sky. A single high window glows like a
watching eye — the one warm, sickly accent in a cold, rain-soaked blue-grey palette.
Lonely and ominous; the tiny heroes against the looming tower. Same style, same characters.
```

### Panel 2 — the wizard
```
PANEL 2. Interior of a vast hall of impossible cleanliness and rigid, obsessive symmetry —
everything in perfect order under cold sterile light. In the center stands the WIZARD: a
tall figure of unnatural, immaculate stillness, pale creaseless robes, an expressionless
cold serene face. He regards the four mud-spattered, ragged heroes (small, out of place,
at the edge of frame) as if they were a stain daring to fall on his pristine floor. Stark
contrast between pristine order and the dirty intruders; cold palette, one unsettling
accent, heavy tension and quiet dread. Same style, same characters.
```

### Panel 3 — the fall
```
PANEL 3. Dynamic vertical plunge composition. The four heroes tumble and fall downward
through a collapsing trapdoor. Above them the perfect white hall shrinks into a tidy
square of receding light; below them yawns a vivid, WRONG region — caged crackling
lightning, marching shadowy figures, surreal saturated color. Sterile cold order above,
chaotic vivid danger below. Vertigo, plunging, no escape; the colorful depths are the
accent against the pale order. Same style, same characters.
```

### Заметки
- Тред держит стиль/лица; если плывёт — добавляй `Same painterly style and same four characters as the previous images.`
- Влез текст → `remove all text and letters from the image.`
- Комикс-инк вместо «масла»: заменить строку ART STYLE на `gritty old-school
  graphic-novel ink illustration, heavy blacks, cross-hatching, limited muted palette
  with one accent color`.
