# Настенный декор (wall twins, как факел)

> **Статус:** ✅ **канон (2026-07-22)** — арт утверждён, используем эти 7 + факел.  
> Wiring глифов в движок — ✅ (2026-07-22).

> **Модель:** как `wall-stone-torch.png` — **полная** текстура стены `wall-stone` + один декор по центру.  
> **Не** отдельный alpha-биллборд. Раскастер подменяет текстуру стены на этот twin.  
> **Свет:** только у факела. Эти ассеты **не** светят (у полки — только painted flame, не light source).

## Глифы (ASCII-карта)

| Глиф | ID | Файл | Свет |
|---|---|---|---|
| `*` | torch | `wall-stone-torch.png` | да |
| `^` | banner | `wall-stone-banner.png` | нет |
| `@` | skull | `wall-stone-skull.png` | нет |
| `&` | chains | `wall-stone-chains.png` | нет |
| `%` | weapons | `wall-stone-weapons.png` | нет |
| `:` | shelf | `wall-stone-shelf.png` | нет |
| `\|` | grille | `wall-stone-grille.png` | нет |
| `~` | relief | `wall-stone-relief.png` | нет |

## Канонический набор (утверждён)

Все файлы: `public/sprites/tiles/`, **1254×1254** RGB (как `wall-stone.png`).

| ID | Файл | Что | Свет в движке |
|---|---|---|---|
| torch | `wall-stone-torch.png` | Факел в скобе (уже в игре, глиф `*`) | да |
| banner | `wall-stone-banner.png` | Порванное знамя | нет |
| skull | `wall-stone-skull.png` | Череп на крюке/цепи | нет |
| chains | `wall-stone-chains.png` | Цепи + кандалы | нет |
| weapons | `wall-stone-weapons.png` | Щит + скрещённые мечи | нет |
| shelf | `wall-stone-shelf.png` | Полка со свечами | нет |
| grille | `wall-stone-grille.png` | Тюремная решётка | нет |
| relief | `wall-stone-relief.png` | Каменный рельеф-лицо | нет |

Промпты ниже — для регенерации / новых биомов. Не менять канон без явного решения.

## Референс

| Файл | Роль |
|---|---|
| `public/sprites/tiles/wall-stone.png` | Базовая стена (обязательный референс) |
| `public/sprites/tiles/wall-stone-torch.png` | Образец twin: та же кладка + объект по центру |

## OUTPUT SPECS (общие)

```
Pixel-art WALL TEXTURE TILE for a first-person dungeon-crawler.

OUTPUT SPECS
- PNG, 1024×1024 px (project files are 1254×1254 to match wall-stone).
- OPAQUE — no alpha. Full wall fills the canvas.
- Head-on flat wall view. No perspective, no camera tilt, no floor, no ceiling.
- Same stone masonry language as the attached wall-stone reference:
  grey-tan limestone blocks, mortar, upper-left 45° light, moss in cracks.
- ONE decorative prop mounted ON the wall, centered horizontally,
  mid-to-upper vertical placement (readable at corridor distance).
- The stone around the prop continues to the edges (this is a full wall tile,
  not a cutout prop on transparent BG).
- Horizontal tileability of the STONE pattern still matters at left/right edges;
  the prop itself is a deliberate focal (OK — these tiles are placed sparsely,
  not tiled in a row like plain walls).

STYLE
- Late-1990s VGA dungeon-crawler — Might & Magic 4–5, Eye of the Beholder.
- Limited palette 16–24 colors, dithering, crisp pixels, NO anti-aliasing,
  NO bloom, NO soft glow (except tiny painted candle warm spots if specified).
- Strong readable silhouette for the mounted object.

FORBIDDEN
- No characters, no living creatures, no UI, no text/watermarks.
- No second competing focal object.
- Do NOT invent a different stone style — match wall-stone.
- Do NOT make the prop fill the whole tile; leave stone visible around it.

REFERENCE
- Attach wall-stone.png as style/layout reference.
- Optionally attach wall-stone-torch.png as "how a wall twin looks".

SUBJECT
[блок ниже]
```

**Имена файлов:** `public/sprites/tiles/wall-stone-<id>.png`

---

## SUBJECT-блоки (канон)

### Факел — `wall-stone-torch.png` (уже в игре)

См. существующий ассет / `props-prompt.md` wall torch. Глиф `*`.

### Порванное знамя — `wall-stone-banner.png`

```
Same stone wall as reference. Centered: a hanging vertical cloth banner /
tapestry on a dark iron rod with two wall brackets. Deep faded crimson or
dull burgundy fabric, torn at the bottom edge into ragged strips. Simple
abstract emblem suggestion (geometric blotch, NOT readable heraldry letters).
Fabric hangs flat against the wall with slight folds. No flame, no glow.
```

### Череп на крюке — `wall-stone-skull.png`

```
Same stone wall as reference. Centered upper-mid: a dark iron wall hook /
bracket bolted to stone. From it hangs one yellowed human skull (empty
sockets, cracked cheek optional). Optional: one short iron chain link
between hook and skull. No pile of bones on the floor — wall-mounted only.
No glow.
```

### Цепи — `wall-stone-chains.png`

```
Same stone wall as reference. Centered: two or three heavy iron chains hanging
from dark iron rings/bolts set into the stone near the top third of the tile.
Chains drape downward, slightly uneven lengths, rusty dark metal. One chain
may end in an empty manacle. No body, no blood puddle. No glow.
```

### Оружейная стойка — `wall-stone-weapons.png`

```
Same stone wall as reference. Centered: a dark iron wall rack / crossed-weapons
mount. Two weathered swords (or sword + axe) crossed behind a small round
rusty shield, OR two swords on horizontal brackets. Blades dull grey steel,
wood/leather grips worn. Everything bolted to the wall — not freestanding.
No glow.
```

### Полка со свечами — `wall-stone-shelf.png`

```
Same stone wall as reference. Centered mid-height: a narrow dark wood or stone
shelf on two iron brackets. On the shelf: 2–3 stubby candles (one lit with a
tiny chunky pixel flame + very subtle warm paint on nearby stone — NOT bloom),
plus a small clay shard or empty bottle. Shelf is shallow; does not stick out
in perspective — keep flat head-on. Sparse, readable.
```

### Тюремная решётка — `wall-stone-grille.png`

```
Same stone wall as reference. Centered: a small recessed prison grille /
arrow-slit window. Dark rectangular niche cut into the stone with vertical
iron bars (3–5 bars). Behind the bars: deep black void (no room visible).
Heavy iron frame bolted around the opening. Looks sealed/decorative, not a
passable door. No glow.
```

### Каменный рельеф — `wall-stone-relief.png`

```
Same stone wall as reference. Centered: a carved stone relief set into the
wall — weathered face/mask OR abstract runic disc (NOT readable modern letters).
Same stone material as the wall, slightly protruding blocks, eroded edges,
faint moss in carved grooves. Feels ancient and integrated, not a painting.
No metal, no cloth, no glow.
```

---

## Wiring (TODO)

Сейчас в коде только один twin — факел (`*` → `BiomeTileset.wallTorch` + свет).

Нужно:
1. Реестр wall-декоров (id → texture path, `emitsLight: boolean`).
2. Глифы или meta на карте для каждого типа (без света).
3. Раскастер: подмена текстуры стены по типу декора (как torch).
4. Расставить на демо-картах для антуража.
