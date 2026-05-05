# Промпты для пропсов и окружения (Phase D и E из BACKLOG)

Спрайты которые **рендерятся в 3D-вьюпорте** как биллборды (как враги), но не двигаются и не бьют. Двери, сундуки, рычаги, декорации.

Те же спеки что у врагов — 512×512 PNG с альфой, ноги к нижнему краю, свет сверху-слева 45°. Раскастер сам определяет feet-anchor по альфе.

## Базовый промпт

```
Pixel-art prop sprite for a first-person dungeon-crawler.

OUTPUT SPECS
- PNG, 512×512 px.
- Fully transparent background — alpha channel only outside the prop.
- Prop centered horizontally, base aligned to the bottom edge.
- Prop occupies 60–80% of the vertical height.
- Single static frame.

STYLE
- Late-1990s VGA dungeon-crawler — Might & Magic 4-5, Eye of the Beholder.
- Limited palette of 16–24 colors with deliberate dithering for shading.
- Strong dark outlines (1–2 px), high contrast, readable silhouette.
- Lit from upper-left at ~45°.
- Crisp pixel edges. NO anti-aliasing, NO smooth gradients, NO bloom.
- Prop reads from a head-on first-person perspective at distance ~1-3 tiles.

POSE / ANGLE
- Slight 3/4 angle (~10° tilt) so the prop has 3D presence, not flat.

FORBIDDEN
- No background, no ground tile, no shadow.
- No characters, no creatures interacting with the prop.
- No text, no labels, no border.
- No glow effects (unless explicitly part of subject).
- No animation frames.

SUBJECT
[вставь блок ниже]
```

---

## Pack 1: Двери (Phase D из BACKLOG)

Двери трактуются как world-spawn спрайт — рендерятся в раскастере на конкретном тайле. Закрытая блокирует движение, открытая — не блокирует. Состояния — отдельные спрайты.

### Wooden door (closed) — `door-wood-closed.png`

```
A heavy wooden plank door, head-on view, closed. Vertical wooden planks
(4-5 of them, dark stained oak), bound by two horizontal iron straps with
visible iron studs. A round iron door-knocker or pull-ring at chest
height (single ring, simple). A dark keyhole below the ring. The door
fills the full vertical of the icon, its width about 70% of the canvas.
Wood grain visible, slightly worn at the bottom edge.
```

### Wooden door (open) — `door-wood-open.png`

```
Same wooden door as the closed version, now ajar — swung inward at about
45°. Most of the canvas shows the doorway opening (dark interior beyond).
The door itself visible on the left side, edge-on, showing thickness.
Same iron straps and studs visible from this angle.
A glimpse of darkness past the door — pure black, no detail behind.
```

### Iron door (closed) — `door-iron-closed.png`

```
A heavy iron door, head-on view, closed. Riveted steel plates with
visible bolt-heads in a regular grid. A small grated viewing slot at
eye height (rectangular, with vertical iron bars). Massive iron lock
plate with a keyhole at chest height. Slightly tarnished, distributed
rust spots. Edges hint at heavy hinges (visible only as iron bands).
```

---

## Pack 2: Контейнеры (Phase D из BACKLOG)

### Wooden chest (closed) — `chest-wood-closed.png`

```
A medium wooden chest, sitting on the ground, closed. 3/4 view from the
front-right. Body of dark stained oak planks bound by iron straps and
corner caps. A heavy curved iron lid hinged at the back. A single iron
clasp lock on the front center (closed). A keyhole below the clasp.
Slightly weathered wood, distributed scuffs. The base of the chest
sits flush with the bottom edge of the canvas (ground line).
```

### Wooden chest (open) — `chest-wood-open.png`

```
Same wooden chest, now open — lid swung up at about 100°, hinged at
back. Inside reveals a few coins (gold and silver) scattered on red
or maroon cloth lining. A small bundle hint at the back. Lid interior
shows the same dark wood with minor scratches. Same body and base as
the closed version.
```

### Iron-bound chest (closed) — `chest-iron-closed.png`

```
A larger heavily-fortified chest. Same structure as the wooden one but
with much more iron — wider iron bands across body and lid, multiple
rivet rows, a heavier lock plate. The lock has TWO keyholes (suggesting
high security). Wood is darker, almost black-stained. Same 3/4 view,
same base alignment.
```

### Barrel — `barrel.png`

```
A wooden barrel standing upright. Vertical staves of medium-brown wood,
two wide iron hoops (one near top, one near bottom). Top has a circular
plank lid sitting flat. Slightly weathered, faint water stains running
down the sides. About 70% of the icon height. Sits on the ground line.
```

### Crate — `crate.png`

```
A wooden crate, square-ish. Plain plank construction with visible nails
at the corners. Light-brown wood, lighter than the chests. A simple
diagonal X-brace pattern visible on the front face. Some sawdust /
splinters at the base. Sits flat on the ground line.
```

---

## Pack 3: Окружение / декорации

### Campfire (safe-tile) — `campfire.png` ⭐ PHASE A БЛОКЕР

Самый приоритетный пропс — это safe-tile для Phase A.1. Игрок наступает → HP/мана полные. Нужен заметный, тёплый, читаемый-издалека.

```
A small campfire on the dungeon floor. Crossed wooden logs (3-4 logs of
medium-brown wood, slightly charred), arranged in a teepee pattern.
On top, a chunky pixel flame — warm orange-red core fading through
yellow-orange to pale yellow at the tips. Flame is about 50% of the
total prop height. Pixel-stylized flame shape — flat color blocks,
visible dithering, NOT smooth gradient.
A few small embers/sparks rising from the fire (3-4 tiny dots).
At the base — a faint warm-orange glow on the surrounding stones
(suggested via slightly warmer tile color, NOT a soft halo).
A thin line of grey-blue smoke rising from the top of the flame
(pixel-stylized, fades upward into transparency).
The campfire sits flat on the bottom edge of the canvas (ground line).
NO surrounding scenery, NO characters, NO spit/cookware.
```

**Animation hook:** позже сделаем 2-3 кадра пламени для лёгкого мерцания
(`campfire-1.png`, `campfire-2.png`, `campfire-3.png`). На Phase A
достаточно одного статического кадра.

### Wall torch (lit) — `torch-wall.png`

```
A wall-mounted iron sconce holding a lit torch. The sconce bracket is
dark iron, attached to the wall surface (cropped at top of canvas).
The torch itself is a wooden shaft wrapped in oil-soaked cloth at the
top, currently burning with a small warm-orange flame (chunky pixel
flame — flat shapes, NOT smooth glow). Very faint warm orange spillover
on the wall above (subtle, NOT bloom).
```

### Altar — `altar.png`

```
A small stone altar. Simple rectangular block of pale grey stone,
~70% of icon width, ~50% of icon height (squat). Top is flat with a
shallow basin carved into the center. A short red cloth running across
the top, hanging slightly off the front edge. A single golden sun-disc
icon (simple, the same as priest-pendant) embossed on the front face.
Sits on the ground line.
```

### Statue (generic warrior) — `statue-warrior.png`

```
A weathered stone statue of a warrior with a sword pointed downward in
front. Pale grey stone, badly worn — the face is partially eroded
(features barely readable). Wears stone-carved armor (chest plate,
shoulder spaulders). Full height of the icon, base sits on a small
square plinth at the bottom. Distributed moss and lichen patches.
```

### Skeleton pile (decoration) — `bones-pile.png`

```
A small pile of bones on the ground — femur, ribcage fragment, skull
on top. Yellowed bones, stained with patches of dirt and old blood.
The pile is loose, NOT arranged — bones lay where they fell. Width
about 60% of the icon, height about 40% (low pile). Sits on the
ground line. NO weapon, NO clothing remnants — pure bones.
```

### Lever (up position) — `lever-up.png`

```
A wall-mounted iron lever in the UP (off) position. A small dark iron
plate fastened to the wall (background dark, no visible wall texture
on the prop itself). A wooden lever-shaft with iron cap, angled upward
~30° from vertical. Polished metal where hand contact happens.
Cropped at the top edge (lever extends out of frame slightly).
```

### Lever (down position) — `lever-down.png`

```
Same lever, now in the DOWN (on) position — angled downward ~30° from
vertical. Otherwise identical to the up version. Used for activated
state.
```

### Bookshelf — `bookshelf.png`

```
A wooden bookshelf, head-on view. Dark wood, three or four shelves
visible. Books packed on the shelves — varying sizes, some upright,
some leaning, some lying flat. Book spines in mute reds, browns,
deep greens (NO bright colors). A few scrolls poking out. Bottom of
the shelf sits on the ground line. Cropped at top (extends above frame).
```

### Cauldron — `cauldron.png`

```
A black iron cauldron on a small stone hearth, three short iron legs.
The pot is rounded, ~60% of icon width. A faint wisp of steam from the
top (chunky pixel — single curling shape, NOT smooth gradient). NO fire
visible underneath (just the iron legs and stone). Sits on the ground line.
```

### Sign / signpost — `sign-post.png`

```
A wooden signpost — a vertical wooden post with a horizontal wooden
plank attached at chest height. The plank face shows abstracted writing
hint (just rough pixel rows suggesting text — NOT readable letters).
Sits on the ground line, full height of icon.
```

---

## Pack 4: Город-специфичные пропсы (Phase E из BACKLOG)

### Tavern sign — `sign-tavern.png`

```
A hanging tavern sign. Wooden plaque with a simple painted icon — a foaming
mug of ale (chunky paint, dark beer with white foam). Hangs from a black
iron bracket attached to the building (cropped at top). The plaque is
slightly weathered, paint faded at the edges. About 60% of the canvas
fills the sign and the bracket.
```

### Smithy anvil — `anvil.png`

```
A blacksmith's anvil on a thick wooden block. The anvil itself is dark
iron with wear shine on the working face. Distinctive horn shape on one
side, a single hardy hole on the top. Sits squarely on a worn dark
wood block. Sits on the ground line.
```

### Market stall (front of) — `stall.png`

```
The front of a wooden market stall. A countertop of unfinished planks
extending the full width of the icon, supported by visible posts. A
striped awning hint at the top of the canvas (red and cream stripes,
cropped). On the counter: a basket of generic produce (pixel-shapes,
no specific items), a stack of cloth bolts. Sits on the ground line.
```

### Lantern post — `lantern-post.png`

```
A street lantern on an iron post. Tall (full height of canvas).
Black iron post with a small base plate at the bottom. At the top, an
iron-framed glass lantern enclosure with a small orange flame inside
(chunky pixel flame). Subtle warm orange tint on the glass.
Base sits on the ground line.
```

---

## Сохранение

Папка: `vk-rpg/public/sprites/props/`

```
door-wood-closed.png, door-wood-open.png, door-iron-closed.png

chest-wood-closed.png, chest-wood-open.png, chest-iron-closed.png,
barrel.png, crate.png

torch-wall.png, altar.png, statue-warrior.png, bones-pile.png,
lever-up.png, lever-down.png, bookshelf.png, cauldron.png, sign-post.png

sign-tavern.png, anvil.png, stall.png, lantern-post.png
```

## Архитектура подключения (для memory)

Когда дойдём до D (двери/сундуки) — заведём:
- `src/data/props.ts` — registry пропсов с типом, спрайтом, interactable-флагами
- Map-символы: `+` дверь закр., `'` дверь откр., `c` сундук, `T` факел, итд (расширим map.ts)
- `src/world/prop.ts` — Prop interface (kind, x, y, state, flags)
- В `state.ts.init` — парсим props из `map.propSpawns`
- В Viewport — рендерим props как биллборды (как enemies)
- Interaction: walking into prop тайл → action menu (open chest, talk to NPC, etc.)

## Минимум для Phase A

**Phase A.1 (костёр-safe-tile):** `campfire.png` — критичный блокер ⭐

Один спрайт. Без него можно начать с placeholder (CSS-квадрат), но реальный sprite сильно поднимает feel.

## Минимум для Phase D

**Phase D.12 (двери):** door-wood-closed + door-wood-open
**Phase D.13 (сундуки):** chest-wood-closed + chest-wood-open
**Phase D окружение (декор данжа):** torch-wall + bones-pile

Этих 6 хватит для играбельной демо-локации. Остальные пропсы — по мере наполнения мира контентом.

## Если пропсы «не вписываются»

После генерации первого пропса (например, door-wood-closed) — прикрепи его к ChatGPT и для следующих проси:

> «Match the EXACT palette, lighting, dithering pattern, and outline weight of the attached prop. Same world.»

Особенно критично для пары closed/open — если стили разъедутся, переключение тайла будет читаться как «другая дверь».
