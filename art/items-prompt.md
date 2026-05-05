# Промпты для иконок предметов (Phase B из BACKLOG)

Иконки для инвентаря. Используются в инвентарь-UI, шопах, drop-сообщениях. Render-цель — 64×64 в UI, генерация на 1024×1024 с последующим nearest-neighbor downsample.

## Workflow

1. Один PNG на предмет, 1024×1024.
2. Сгенерь первый из категории (например, short sword) — это **anchor** стиля.
3. Для остальных weapons прикрепи anchor + проси «match exact style/palette/lighting».
4. Так же для armors, consumables, magical отдельно — каждая категория со своим anchor.
5. Downsample до 64×64 nearest-neighbor (GIMP `Image → Scale → Interpolation: None`).

## Базовый промпт

```
Pixel-art inventory icon for a CRPG.

OUTPUT SPECS
- PNG, 1024×1024 (will be downscaled to 64×64 with nearest-neighbor).
- Fully transparent background — alpha channel only outside the object.
- Object centered, occupying ~80% of the canvas.
- Single static frame.

STYLE
- Late-1990s VGA dungeon-crawler — Might & Magic 4-5, Eye of the Beholder.
- Limited palette of 8–16 colors with deliberate dithering.
- Strong dark outline (1–2 px), high contrast, readable silhouette at 32px.
- Lit from upper-left at ~45° (consistent with bestiary).
- Crisp pixel edges. NO anti-aliasing, NO smooth gradients, NO bloom, NO glow.

POSE / ANGLE
- 3/4 isometric tilt (~30°) for 3D objects (weapons, armor, containers).
- Top-down for flat objects (potions, scrolls, books).
- Object should READ ICONIC at small scale — silhouette must be unambiguous.

FORBIDDEN
- No background, no shadow on ground, no border, no frame.
- No text, no labels, no numbers, no rune symbols (unless intrinsic to item).
- No animation frames, no multi-frame.
- No characters holding/wearing the object.
- No glow effects, no magic sparkles, no particles
  (unless explicitly part of subject).

SUBJECT
[вставь блок ниже]
```

---

## Pack 1: Базовое оружие — anchor `sword.png`

Структура: пробуем стиль на коротком мече. Удался — генерим остальные с привязкой к anchor. **Нейминг без `weapon-` префикса** — соглашение проекта (см. README).

### Short sword — `sword.png` ✅ ГОТОВО (anchor)

```
A simple medieval short sword. Steel double-edged blade about 60% of the
icon length, mirror-clean with very faint vertical highlight along the
fuller. Crossguard horizontal, dark steel. Brown leather-wrapped grip.
Round steel pommel. Lay diagonally upper-left to lower-right (3/4 view).
A faint nick on the blade edge welcome — used but cared for.
```

### Dagger — `dagger.png`

```
Short steel dagger, blade about 50% of icon length. Slightly curved tip.
Plain dark crossguard, dark wood-grip wrapped in worn leather.
Small octagonal pommel. Lay diagonally — same axis as the short sword.
```

### Long sword — `longsword.png`

```
A knight's long sword. Steel double-edged blade ~70% of the icon length,
slightly tapered. Wider crossguard, dark steel. Long grip wrapped in
deep red or dark brown leather (cross-binding visible). Heavy round pommel
with a small simple cross emblem. Same diagonal axis as short sword.
```

### Axe — `axe.png` ✅ ГОТОВО

```
A two-handed war axe. Steel head with a single broad blade, slight curve
to the cutting edge. Long wooden haft (medium brown wood), about 65% of
icon length. Dark iron banding where head meets haft, two visible iron
pegs. Same diagonal axis.
```

### Mace — `mace.png`

```
A flanged steel mace. Head about 25% of icon length — six visible flanges
in a star pattern, dark steel. Long wooden haft wrapped in dark leather.
Same diagonal axis. A small steel pommel cap.
```

### Staff — `staff.png`

```
A mage's wooden quarterstaff. Length spans the full diagonal of the icon.
Dark polished wood with subtle grain. A single bronze cap at one end,
a small unadorned crystal embedded at the top end (a hint, not glowing).
Otherwise utilitarian. Same diagonal axis.
```

### Short bow — `bow.png`

```
A simple wooden short bow. C-shape curve, the bow string from tip to tip
visible (taut). Wood is a warm honey color, with leather wrap at the grip
center. The curve fits the diagonal of the icon — string runs roughly
parallel to the curve direction. No arrows.
```

---

## Pack 2: Броня — anchor `armor-leather.png`

### Leather armor — `armor-leather.png`

(Конвенция: для брони используем `armor-` prefix потому что иначе `leather.png` неоднозначно — может означать материал или тип брони.)

```
A studded leather chest armor (cuirass). Front-facing 3/4 view, hung as
if displayed. Warm-brown tooled leather, matte finish. Visible iron studs
in horizontal rows across the chest and shoulders (about 20-30 studs total,
distributed evenly). Shoulder straps with iron buckles. Lower edge has
a hanging leather skirt fragment. Inside lining hint at the neckline.
```

### Chain mail — `armor-chain.png`

```
A chain mail hauberk. Front-facing 3/4 view, hung. Tightly interlocked
steel rings (visible mesh pattern, dithered). Dark iron color with subtle
highlights on raised rings. Has short sleeves to shoulder. A simple cord
at the neckline. Bottom edge frayed/uneven. NO shirt visible underneath.
```

### Plate armor — `armor-plate.png`

```
A steel breastplate (cuirass). Front-facing 3/4 view, hung. Polished
steel with deliberate hammered-pattern texture. A chain mail collar
visible at the neckline, padded leather edges at the arm holes. A small
sigil etched/embossed on the chest center (simple cross, faint).
Visible vertical center seam. Slight wear scuffs distributed.
```

### Helm — `armor-helm.png`

```
A medieval steel helm (kettle-hat or simple bascinet). Front 3/4 view.
Polished steel with hammered texture. A simple T-slot visor opening or a
plain face-plate with eye-slits. Padded leather lining visible at the
bottom edge. A small chain mail aventail hanging from the back rim.
A subtle dent in the side from past use.
```

### Wooden shield — `armor-shield-wood.png`

```
A round wooden shield, ~80% of icon diameter. Planks visible in vertical
banding, wood color medium-brown. Iron rim around the edge. A simple
iron boss in the center. Small nicks and a few scratches in the wood
distributed. Inside leather grip hint at one side.
```

### Robe — `armor-robe.png`

```
A mage's robe, displayed front. Deep indigo or charcoal cloth, full-length
(occupying the full vertical of the icon). High collar, silver clasp at
the throat. Long sleeves. A subtle pattern of stars/runes embroidered
along the hem (faint, not bright). Simple cord belt at the waist.
```

---

## Pack 3: Зелья и расходники — anchor `potion-health.png`

Эти **top-down или сильно фронтальные** — это плоские объекты-иконы.

### Health potion — `potion-health.png` ✅ ГОТОВО

```
A small glass vial, top-down 3/4 view. Round bulbous body, narrow neck.
Cork stopper at top, sealed with red wax. Liquid inside is rich blood-red,
slightly translucent (glass tint visible at the edges). A faint cross
emblem etched on the glass. Contents fill ~80% of the vial.
```

### Mana potion — `potion-mana.png` ✅ ГОТОВО

```
Identical glass vial shape to the health potion, but liquid is deep
indigo-blue with subtle violet tones. Cork stopper sealed with blue wax.
Faint star emblem etched on the glass. A small bubble suspended in the
liquid welcome. Contents fill ~80%.
```

### Antidote — `potion-antidote.png`

```
Smaller glass vial than health/mana. Liquid is murky pale green, less
translucent. Cork stopper, no wax seal — knotted twine instead. A faint
leaf emblem etched on the glass. Contents fill ~60% (less precious).
```

### Scroll — `scroll.png` ✅ ГОТОВО (не подключён в ITEMS, ждёт Phase F — книги/свитки заклинаний)

```
A rolled parchment scroll, horizontal orientation, top-down view. Aged
cream-yellow paper with darker edges. Tied with a thin red ribbon in the
middle. Both ends slightly frayed. A small wax seal hint near one end
(amber color). Visible faint lines of ink suggesting writing inside
(NOT readable text — just the impression of script).
```

### Bread / rations — `rations.png`

Используется как `rations` в `src/data/items.ts` — походный паёк. Сейчас в коде временно подцеплен к `potion-health.png` как placeholder, заменим когда сгенерим этот.

```
A round loaf of dark country bread, top-down 3/4 view. Rounded crust,
golden-brown surface with a few crust cracks. A dusting of flour on top.
A piece torn off one side (fresh edge showing pale interior crumb).
Sits flat as if on a table — but no table visible.
```

### Key — `key.png`

```
A simple iron key, lay diagonal. Round bow (handle) at top with a small
pierced cross or simple geometric pattern. Long shaft, simple bit at the
business end (3-4 teeth, flat). Dark iron with subtle wear-shine on the
ridges. Slight tarnish.
```

### Lockpick set — `lockpick.png`

```
Two slim metal lockpicks crossed in an X, top-down view. Both are bent
hooked steel — one with a deeper hook (the rake), one with a flat
L-bend (the tension wrench). Slightly tarnished steel. Faint leather wrap
at the handle ends.
```

---

## Pack 4: Магическое — anchor `accessory-ring.png`

### Ring — `accessory-ring.png`

```
A simple gold ring, top-down 3/4 view. Plain band with a single small
embedded gem at the top — gem is deep blue (sapphire). Subtle engraved
band of geometric pattern around the metal. Faint highlight on the gem
suggesting depth, but NO sparkle/glow.
```

### Amulet — `accessory-amulet.png`

```
A pendant amulet on a simple chain. The pendant hangs in the lower 60%
of the icon — bronze metal, shaped as a simple sun-disc (8-point star
inscribed). A single small red gem at the center of the disc. Chain
visible going off the top of the icon (cropped). Slight tarnish on the
bronze.
```

### Cloak — `accessory-cloak.png`

```
A traveler's cloak, displayed laid flat or hanging. Deep mottled green-
grey wool cloth, hooded. Visible folds and gather at the shoulder clasp
(simple iron disc). The hem has a small functional patch (sewn). Slight
fade and weather wear distributed. NO embroidery, NO heraldry.
```

### Spell book (generic) — `book-spell.png`

```
A leather-bound spell book, closed, 3/4 view. Dark brown leather cover,
worn at corners. Visible iron clasp lock (closed). A faded geometric
emblem embossed on the front (NOT a glowing rune — just impressed leather).
Pages visible at the side, edges slightly yellowed. A bookmark ribbon
hint sticking out the bottom edge.
```

### Gold pile — `gold-pile.png`

```
A small loose pile of gold coins, top-down 3/4 view. About 8-12 visible
coins overlapping, irregular stack — NOT a perfect cylinder. Coins are
warm gold with a simple stamped pattern (just a cross or circle —
not legible). Some visible tarnish. NO glow, NO sparkle.
```

---

## Сохранение

Папка: `vk-rpg/public/sprites/items/`

**Конвенция нейминга:**
- Оружие — без префикса (`sword`, `axe`, `mace`, `dagger`, `longsword`, `staff`, `bow`)
- Броня — `armor-` префикс (`armor-leather`, `armor-chain`, `armor-plate`, `armor-helm`, `armor-robe`)
- Щиты — `shield-` (`shield-wood`)
- Зелья — `potion-` (`potion-health`, `potion-mana`, `potion-antidote`)
- Аксессуары — `accessory-` (`accessory-ring`, `accessory-amulet`, `accessory-cloak`)
- Прочее — без префикса (`scroll`, `key`, `lockpick`, `rations`, `book-spell`, `gold-pile`)

```
sword.png ✅, dagger.png, longsword.png,
axe.png ✅, mace.png, staff.png, bow.png

armor-leather.png, armor-chain.png, armor-plate.png, armor-helm.png,
armor-robe.png, shield-wood.png

potion-health.png ✅, potion-mana.png ✅, potion-antidote.png,
scroll.png ✅, rations.png, key.png, lockpick.png

accessory-ring.png, accessory-amulet.png, accessory-cloak.png,
book-spell.png, gold-pile.png
```

**Phase B (инвентарь) — закрыт.** Базовые иконки (sword, axe, potion-health, potion-mana) используются. Остальные — по мере наполнения мира контентом и магазинов в Phase E.

**Phase F (магия) — потребует:** `book-spell.png` (книги для изучения), `scroll.png` (свитки разовых заклинаний — уже готов).

**Phase E (город) — потребует:** `mace`, `dagger`, `bow`, `staff` (разнообразие в магазине оружия), `armor-leather`, `armor-helm`, `shield-wood` (магазин брони), `key` (для D.12 + квестов), `rations`, `gold-pile` (магазин еды + UI), `accessory-ring/amulet/cloak` (магия-shop).

## Если иконки «не читаются на 64px»

ChatGPT часто рисует **слишком детализировано** — на даунскейле деталь сольётся в кашу. Просим:

> «The icon must be readable at 32×32 pixels. Maximize silhouette clarity — strong dark outline, simple shapes, contrast. NO fine textural detail that will mush at small scale.»

Тестируй сразу — после генерации 1024px **скали до 32-64 nearest-neighbor** и смотри. Если силуэт читается — берём.

## Будущие иконки (потом)

- Ботинки, перчатки (accessories расширение)
- Магические артефакты (orbs, wands, staves более экзотические)
- Расходники: зелья силы/ловкости, свитки заклинаний (отдельный визуал от обычного scroll)
- Книги заклинаний по школам (когда заведём школы)
- Уникальные quest-предметы
- Material компоненты (если будет крафт)
