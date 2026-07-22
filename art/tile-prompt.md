# Промпты для тайлов стен и пола

Стиль — общий с бестиарием (свет сверху-слева 45°, M&M4-VGA-ретро). Главные жёсткие требования:

- **Стены** — бесшовность по **горизонтали** (вертикаль не важна — стена 1 тайл по высоте).
- **Полы** — бесшовность в **обе стороны**.
- **Никакой фокусной точки** в кадре — ни большой руны, ни одного факела, ни уникальной трещины. Иначе она повторится через каждый тайл по коридору и убьёт ощущение пространства.
- Низкоразрешённый «грубый» пиксель-арт — палитра 16–24 цвета, видимый дизеринг.

## Резолюшн и пайплайн

1. **Генерь на 1024×1024 нативно.**
2. **Проверь тайл** в любом редакторе: вставь 4 копии в 2×2 — швы видны?
3. Если шов — попроси перегенерить: «with strict horizontal/both-directions seamless tiling, no visible seam when copies placed adjacent».
4. **Если всё равно швы** — пост-обработка в GIMP: `Filters → Map → Tile`, потом `Filters → Map → Make Seamless` или offset+clone-stamp.
5. **Даунскейл** до **128×128** или **256×256** через nearest-neighbor (Image → Scale → Interpolation: None / Nearest). Это даст финальный пиксельный лук.
6. Сохрани как PNG. Альфа НЕ нужна — стены/полы непрозрачные.

---

## Базовый промпт для СТЕН

```
Pixel-art texture tile for a first-person dungeon-crawler wall.

OUTPUT SPECS
- PNG, 1024×1024 px (will be downscaled to 128 or 256 with nearest-neighbor).
- Tileable seamlessly in the HORIZONTAL direction.
  When two copies are placed side-by-side, the right edge of one
  must match the left edge of the next without ANY visible seam.
- Vertical does NOT need to tile (walls are one tile tall in the engine).
- Square aspect, head-on flat view of a wall surface.
  No perspective, no camera tilt, no vanishing lines.
- No floor or ceiling visible. No characters, no creatures, no props.

STYLE
- Late-1990s VGA dungeon-crawler aesthetic — Might & Magic 4-5,
  Eye of the Beholder, classic Wizardry.
- Limited palette of 16–24 colors with deliberate dithering for shading.
- Crisp pixel edges. NO anti-aliasing. No painterly brush, no airbrush,
  no smooth gradients.
- Lit from upper-left at ~45°. Tiny relief shadows fall to the lower-right.
- Even, consistent surface — looks uniform when tiled across a long corridor.
- No motion blur, no bloom, no specular highlights, no glow.

FORBIDDEN
- No text, no border, no signature, no watermark, no UI.
- No characters, no doors, no windows, no hieroglyphs, no banners.
- NO single eye-catching focal element (large rune / torch / sigil / portrait /
  damaged spot / unique crack) — destroys tileability.
- No "centered" composition — distribute features evenly.

SUBJECT
[вставь блок материала из секции ниже]
```

## Subject-блоки для разных локаций (стены)

### Каменный данж — `wall-stone.png`

```
Mortared stone wall. Roughly squared blocks of grey-tan limestone,
each block about 1/4 to 1/3 of the canvas height.
Mortar lines slightly recessed, a touch darker.
Subtle color variation between blocks — some bluish-grey, some warmer tan.
Faint moss in a couple of small cracks, distributed evenly.
Tiny chips and wear distributed all over, no single big damaged spot.
```

> **Wall twins (декор на той же кладке):** факел + 7 канонических декоров — см. [`wall-decals.md`](wall-decals.md). Не путать с бесшовным plain wall: twin — фокальный объект, ставится редко.
### Крипта / катакомбы — `wall-crypt.png`

```
Stone wall of an old burial vault. Cold dark grey stone, damper and rougher
than dungeon stone. Vertical streaks of black mildew running down at irregular
intervals. Some blocks irregular, almost natural-stone shaped.
Faint subtle skull-and-cross hint in two places — small, integrated,
NOT focal. Cobwebs in upper corners but distributed, never single decorative.
```

### Деревянный зал / постоялый двор — `wall-wood.png`

```
Vertical wooden planks of dark stained oak. Each plank about 1/8 of the canvas
wide. Subtle grain texture, knots scattered evenly across multiple planks.
Iron-rivet horizontal bands at the very top and very bottom hinting at framing.
Tiny variation in plank tone (some warmer, some cooler), kept uniform overall.
```

### Естественная пещера — `wall-cave.png`

```
Natural rough rock wall. Damp grey-brown stone, NO tooled blocks — organic
bumpy surface with relief. Cracks and crevices distributed evenly across
the canvas. Tiny mineral glints scattered. A few damp darker patches,
distributed (never single big wet spot). Reads as cave, not as cut stone.
```

### Ледяная пещера — `wall-ice.png`

```
Compacted ice and frost-covered stone. Translucent pale blue-white ice
crystals, small fissures running in different directions. Faint pale shadows
in deeper recesses. Dustings of frost. A few darker stone patches showing
through, distributed evenly. Cold-only palette — no warm tones at all.
```

### Канализация / клоака — `wall-sewer.png`

```
Dirty mossy brick. Olive-green and brown grime streaks running vertically.
Bricks slightly irregular, some chipped. A faint horizontal tide line near
the top suggesting old waterline (subtle, even all the way across the canvas
— not a single watermark). Damp sheen. Mortar nearly invisible under grime.
```

---

## Wall-toppers (силуэт горизонта)

Над каждой «стеной» внешнего биома раскастер рисует дополнительный
силуэт — кроны деревьев, силуэты крыш, гребни гор. Это превращает
плоскую верхнюю кромку стен в живую «линию горизонта». Прозрачные
просветы наверху позволяют небу проглядывать между пиками.

### Жёсткие требования (общие для всех topper-PNG)

- **Прозрачный фон сверху** — над силуэтом полная прозрачность, чтобы
  skybox дышал между кронами / зубцами / крышами.
- **Нижний край почти сплошной непрозрачный** — на стыке с верхушкой
  стены не должно быть просвета. Немного «зубчатости» вниз допустимо
  (отдельные ветки свешиваются за край стены).
- **Бесшовность по горизонтали** — same constraint as walls. Левый край
  должен совпадать с правым: silhouette continues seamlessly so the
  pattern repeats per-tile without "seam" artefacts.
- **Силуэт неравномерен** — НЕ ровный «гребень». Высокие пики чередуются
  с провалами, разные формы крон / крыш. Иначе просто сдвинутый плоский
  забор.
- **Без фокусной точки** — никаких «одного дерева-героя по центру»,
  «дозорной башни», «уникального пика». Распределённый шум форм.
- Палитра 16-24 цвета, дизеринг, late-90s VGA pixel-art стиль.
- Native res: **1024×512** или **2048×512** (2:1 или 4:1 — горизонталь
  длиннее), потом downscale через nearest-neighbor. Высокий topper
  (heightRatio ≥ 1.0) генерь 1:1, чтобы было место под высокие пики.

### Subject-блоки

#### Кроны деревьев — `topper-trees.png` (для grass-биома)

```
Pixel-art horizontal silhouette band of treetop canopies, seen in
profile from a first-person dungeon-crawler perspective. To be drawn
above a "grassy meadow edge" wall as a natural horizon-line silhouette.

OUTPUT SPECS
- PNG with alpha channel.
- 1024×512 px native (2:1 horizontal). Will be downscaled to 256×128 or
  512×256 with nearest-neighbor.
- Tileable seamlessly in the horizontal direction — left edge meets
  right edge with no visible seam.
- Vertical does NOT tile.

COMPOSITION
- BOTTOM 15% of canvas: solid dark green-brown band of dense foliage
  bases — this is where the canopy meets the wall top. Mostly opaque,
  slight irregularity along the very bottom edge OK (a few low-hanging
  branches drooping ~3-5 px below the band) but no big gaps at the
  bottom.
- MIDDLE 50% of canvas: irregular treetop shapes — rounded broadleaf
  canopies of varying height and width, distributed unevenly. Some
  trees taller (reach near top of canvas), some shorter (reach only
  to middle). Multiple species' implied silhouettes — wider rounded
  shapes, narrow tall conifer-ish shapes, lumpy bush masses.
- TOP 35% of canvas: mostly TRANSPARENT alpha, with only the tallest
  treetop tips poking through. The transparent region is what lets
  the skybox show between the trees — without it the silhouette is
  just a flat strip.

STYLE
- Late-1990s VGA pixel-art (M&M3-5, Lands of Lore tree silhouettes).
- 16-24 colors with dithering. Cool dark green base, warm yellow-green
  highlights on upper-left of each canopy (sun lit from upper-left
  ~45°). Brown trunk hints peeking through gaps near the bottom.
- Crisp pixel edges, NO anti-aliasing, NO airbrush, NO soft alpha
  feathering — alpha is binary or near-binary (1-2 px of softening
  at silhouette edge max).
- NO motion, NO bloom, NO glow.

DISTRIBUTION REQUIREMENTS (critical for tileability)
- Distribute tree heights across the FULL canvas width — no single
  "tallest tree center". The tallest tree in the LEFT half should
  have a near-twin somewhere in the RIGHT half so the wraparound
  doesn't reveal "this is the focal point".
- The leftmost ~5% of the canvas must continue the silhouette pattern
  smoothly into the rightmost ~5% (mentally: imagine the canvas
  wrapped around a cylinder — the seam must vanish).

FORBIDDEN
- No single dominant tree in the center.
- No characters, animals, birds, or other creatures perched in the
  trees.
- No buildings, no structures, no signs.
- No flat-topped silhouette (uniform height across) — must be jagged.
- No solid bottom edge cutting straight across (must read as foliage,
  not a green plank).
- No text, signature, watermark.
- NO realistic photography — must be chunky pixel-art with discrete
  pixels.
```

### Заготовки для будущих биомов

#### Хвойный лес — `topper-pines.png`

```
[Same base as topper-trees, with these overrides:]
- Conifer silhouettes: narrow triangular spires of varying heights,
  more uniform shape language but varied in height. Cool blue-green
  palette. Snow tips on the highest peaks (small, distributed).
- heightRatio recommendation: 1.0-1.2 (taller than the wall, mature pines).
```

#### Городские крыши — `topper-roofs.png`

```
[Same base, with overrides:]
- Skewed-perspective rooftop silhouettes — pitched gables, mansards,
  tower spires, chimneys. Warm terracotta and dark brown palette,
  hints of slate-grey roof tiles. Smoke wisps from a few chimneys
  (very faded, distributed). NO flat ridgeline — heights vary
  dramatically (2-storey houses, 3-storey townhouses, occasional
  spire poking up).
- heightRatio: 0.8-1.0.
```

#### Горный гребень — `topper-mountains.png`

```
[Same base, with overrides:]
- Distant rocky peaks in cool blue-violet — jagged uneven heights,
  multiple silhouette layers (faded back layer + sharper front layer).
  Snow caps on highest peaks (small, distributed). Hints of pine
  forest along the lower slopes.
- heightRatio: 1.5-2.0 (towering presence).
```

#### Болотные коряги — `topper-swamp.png`

```
[Same base, with overrides:]
- Dead twisted tree silhouettes — bare branches reaching upward in
  irregular tangles. Hanging strands of moss and vines. Murky green-
  brown to almost-black palette. Some snags only half-height, others
  reaching tall. Wisps of fog among the lower branches (very faint).
- heightRatio: 0.9-1.2.
```

### Сохранение

```
public/sprites/tiles/topper-trees.png       # ← делаем сейчас
public/sprites/tiles/topper-pines.png       # позже
public/sprites/tiles/topper-roofs.png       # позже
public/sprites/tiles/topper-mountains.png   # позже
public/sprites/tiles/topper-swamp.png       # позже
```

### Подключение

Зашито в `BIOMES.<biome>.wallTopper = { url, heightRatio }`. Раскастер
сам подхватит. heightRatio — высота силуэта в единицах тайла (0.7 = 70%
высоты стены, 1.5 = в полтора раза выше стены). После сохранения PNG —
hard-reload (Ctrl+Shift+R).

---

## Внешний мир — биомы (open-world)

Внешний мир (карта `m2-overworld` и далее) визуально должен ЯВНО отличаться
от данжа: тёплая палитра, природные материалы, ощущение «вышли наружу». Тут
«стены» — это не каменная кладка, а **вертикальный край ландшафта**: кромка
леса, скала, песчаная дюна, сугроб. Игрок видит их в первом лице как
вертикальную плоскость, поэтому визуально они должны читаться как «стена из
природного материала», а не как горизонтальная поверхность.

Стандарт всё тот же: бесшовность по горизонтали, без фокус-точки, 16–24
цвета, дизеринг, без AA, свет сверху-слева 45°.

### Травянистая равнина — `wall-grass-edge.png`

```
Wall-tile representing the dense edge of a grassy meadow seen head-on
from a first-person view. Tightly packed tall grass blades and small
shrubs forming a vertical green-brown wall. Mostly green with warm
yellow-green and olive variation, a few darker shadowed clumps low in
the tile, a few brighter sun-tipped blades higher up. Maybe a couple of
tiny earth-brown patches showing through, distributed evenly. Reads as
"impassable hedge / treeline edge", not as a manicured lawn. Late-90s
VGA pixel art, 16–24 colors with dithering. Tileable horizontally.
NO single bush / NO flower cluster / NO log / NO path opening — anything
distinctive will repeat down the corridor and ruin the illusion.
```

### Травянистая равнина — `floor-grass.png`

```
Top-down floor tile of grassland turf. Mottled green meadow grass with
warm olive and yellow-green variation, faint hint of dry brown straw
threaded through. Tiny dirt specks and pebbles distributed evenly.
A couple of micro-clumps of slightly taller grass scattered, never
concentrated. Soft ambient lighting, no directional shadow. Late-90s
VGA pixel art, 16–24 colors with dithering. Seamless in BOTH directions.
NO flowers, NO single rock, NO path, NO footprints — must read as
endless grass when tiled in a 3×3 grid.
```

### Лес (хвойный) — `wall-forest-edge.png`

```
Wall-tile representing the dense edge of a coniferous forest seen
head-on in first person. Tightly packed dark-green needles, brown
trunks half-hidden behind foliage, low underbrush at the bottom of the
tile. Cool muted greens with warm brown trunk hints, a few bluish
shadow clumps. Reads as "impenetrable wall of trees", NOT as one
landmark tree. Late-90s VGA pixel art, 16–24 colors. Tileable
horizontally. NO single trunk centered, NO single bright opening, NO
animals, NO mushroom cluster.
```

### Лес — `floor-forest.png`

```
Forest floor tile. Dark loamy soil dusted with pine needles and a
scatter of dry leaves. Mostly warm browns with cool green-brown moss
patches, distributed evenly. Tiny twigs and pebbles scattered across
the tile. Soft ambient light. Late-90s VGA pixel art, 16–24 colors,
dithering. Seamless in both directions. NO mushroom, NO single big
leaf, NO root, NO path, NO single bright spot.
```

### Пустыня — `wall-desert-dune.png`

```
Wall-tile representing a steep sand dune face seen head-on in first
person. Warm tan and cream sand with subtle wind-ripple striations
running mostly horizontally, even across the entire tile. A few
slightly darker sand-shadow bands, distributed. Possibly a couple of
tiny wind-blown grass tufts, distributed evenly, very small. Late-90s
VGA pixel art, 16–24 colors with dithering. Tileable horizontally. NO
single big tuft, NO bone, NO footprint, NO single rock — anything
distinctive ruins seamlessness.
```

### Пустыня — `floor-desert.png`

```
Top-down sand floor tile. Warm tan/cream desert sand with fine
wind-ripple striations in a soft repeating curl pattern, distributed
across the canvas. A few small darker grit specks scattered evenly.
Late-90s VGA pixel art, 16–24 colors. Seamless in both directions.
NO footprints, NO bones, NO single rock, NO oasis hint.
```

### Снежные пустоши — `wall-snow-bank.png`

```
Wall-tile representing a snow drift / snowbank face seen head-on in
first person. Cool blue-white snow with subtle ridges and wind-packed
striations running mostly horizontal. A few darker icy-blue shadow
hollows distributed evenly. Maybe a couple of tiny dark-stone tips
poking through, very small, distributed. Late-90s VGA pixel art,
16–24 colors. Tileable horizontally. NO single boulder, NO footprint,
NO icicle hanging — keep features distributed and small.
```

### Снежные пустоши — `floor-snow.png`

```
Top-down snow floor tile. Cool blue-white packed snow with fine
wind-ripple striations distributed across the canvas. A few subtle
shadow hollows and a few tiny exposed-grit specks (cool grey),
distributed evenly. Faint frost glints — never one single bright spot.
Late-90s VGA pixel art, 16–24 colors. Seamless in both directions. NO
footprints, NO single dark rock, NO single bright glint.
```

### Горный перевал — `wall-mountain-cliff.png`

```
Wall-tile representing a vertical rough cliff face of grey-brown rock
seen head-on in first person. Layered sediment stripes running mostly
horizontal, even across the canvas, with small chips and irregular
fractures distributed evenly. Cool grey base with warm tan accents.
Tiny moss patches in a couple of crevices, distributed. Late-90s VGA
pixel art, 16–24 colors with dithering. Tileable horizontally. NO
single big crack, NO single ledge, NO climbing handhold focus.
```

### Горный перевал — `floor-mountain.png`

```
Top-down rocky path floor tile. Loose grey scree and gravel with warm
tan dust between stones. Stones of varied size (small to medium) tightly
packed, NOT aligned to a grid. A few tiny moss patches distributed
evenly. Late-90s VGA pixel art, 16–24 colors. Seamless in both
directions. NO single big boulder, NO single bright stone.
```

### Болото — `wall-swamp-thicket.png`

```
Wall-tile representing the edge of a dense swamp thicket seen head-on
in first person. Tangled dark-green and brown reeds and twisted thin
trunks rising vertically, with hanging strands of pale moss distributed
evenly. Murky green-brown palette with cool shadow hollows. Late-90s
VGA pixel art, 16–24 colors with dithering. Tileable horizontally. NO
single big trunk, NO frog / snake / glowing eyes, NO single bright
opening.
```

### Болото — `floor-swamp.png`

```
Top-down swamp floor tile. Soggy mossy ground — dark olive-green moss
over wet brown peat. Small puddles of dark water distributed evenly
(many tiny, NEVER one big pond). A few reed stalks stub-cut at ground
level scattered evenly. Late-90s VGA pixel art, 16–24 colors. Seamless
in both directions. NO single lily pad, NO single big puddle, NO
footprint.
```

---

## Базовый промпт для ПОЛОВ

```
Pixel-art floor texture tile for a first-person dungeon-crawler.

OUTPUT SPECS
- PNG, 1024×1024 px (will be downscaled to 128 or 256 with nearest-neighbor).
- Tileable seamlessly in BOTH horizontal AND vertical directions.
  When placed in a 2×2 or 3×3 grid, NO visible seams.
- Top-down orthographic view of a flat floor surface.
  Straight-down camera, no perspective, no vanishing lines, no shadow of camera.
- Square aspect.

STYLE
- Late-1990s VGA dungeon-crawler — Might & Magic 4-5, Eye of the Beholder.
- Limited palette of 16–24 colors with deliberate dithering for shading.
- Crisp pixel edges. NO anti-aliasing. No painterly brush.
- Even, uniform surface — looks consistent when tiled across a large room.
- Soft ambient light, no strong directional shadows
  (floor texture should not "fight" the wall lighting).

FORBIDDEN
- No text, no border, no signature, no watermark.
- No characters, no objects (chests, weapons, bodies, drains, rugs, sigils).
- NO centered composition — distribute features evenly across the canvas.
- NO single decorative element (large crack / pentagram / drain / footprint).
```

## Subject-блоки для полов

### Каменный данж — `floor-stone.png`

```
Cobbled stone floor — irregular flagstones of grey-tan limestone,
each stone about 1/5 of the canvas. Interlocking pattern, NOT aligned to
a strict grid. Mortar gaps darker, slightly recessed.
Light wear distributed evenly across all stones.
Subtle tone variation between stones (warmer / cooler).
```

### Крипта — `floor-crypt.png`

```
Old slab floor. Large rectangular stones, darker than dungeon flagstones.
Black mildew streaks following some seams. Subtle scratches across the surface,
distributed evenly (not pointing toward a center). Faint dust collecting
in seams. Damp sheen in spots, distributed.
```

### Деревянный пол — `floor-wood.png`

```
Wooden plank floor. Dark stained planks running in one consistent direction,
each plank about 1/8 of the canvas wide. Visible grain, knots scattered evenly
across multiple planks. Subtle gap shadows between planks. Slight wear
along plank edges, distributed evenly.
```

### Пещерный пол — `floor-cave.png`

```
Damp natural rock floor. Uneven, rounded surface. Small cracks and pebbles
scattered evenly. A few damp darker patches and a few drier lighter patches,
distributed across the canvas. NO single central puddle. Tiny mineral grit.
```

### Ледяной пол — `floor-ice.png`

```
Icy stone floor. Pale bluish-white frost over darker stone underneath.
Cracks in the ice filled with even paler crystals. Faint frost dusting,
even coverage. Subtle bright glints scattered evenly — no single bright spot
suggesting a reflection of one source.
```

### Канализация — `floor-sewer.png`

```
Slimy stone floor. Greenish-brown algae and grime over uneven flagstones.
Trickling water marks crossing the canvas in irregular pattern, distributed.
Damp sheen, distributed staining. NO single drain or focal point.
```

---

## Городской тайлсет (Phase E из BACKLOG)

Используется для уличной части города. Внутренние интерьеры (таверна,
храм, магазины) пока берём из существующих `wall-wood` / `floor-wood`.

### Городская стена — `wall-city.png`

```
Mortared dressed stone wall of a city building. Larger, more regular blocks
than dungeon stone — about 1/3 to 1/2 of the canvas height per block, neatly
hewn. Warm sand-grey color with subtle warmer/cooler variation block to block.
Mortar lines slightly recessed, a touch darker. Light surface wear — a few
small chips and weathered seams, distributed evenly. NO windows, NO doors,
NO signs (those are separate sprites). NO ivy clusters concentrated in one
spot — a few faint moss strands welcome but distributed.
```

### Городская мостовая — `floor-city.png`

```
City cobblestone street. Smaller, rounder cobbles than dungeon flagstones —
each stone about 1/8 of the canvas. Tight-packed interlocking pattern, NOT
aligned to a strict grid. Mortar gaps darker. Cobble tones vary subtly
(some warmer tan, some cooler grey, some bluish). Subtle wear-grooves
where wheels and feet have passed, distributed (NOT concentrated in a
single track). Tiny dust and grit accents.
```

### Доска (для интерьера, опц.) — `floor-plank.png`

Если хочешь отдельный «лучший» интерьерный пол вместо `floor-wood`:

```
Polished plank flooring of an inn. Lighter wood than dungeon `wood` floor —
warm honey-tan tone. Each plank about 1/8 of the canvas wide. Visible grain,
small knots scattered evenly. Subtle scuffs and minor scratches across the
surface, distributed. Faint nail marks at plank ends. Tiny dust accents in
seams.
```

---

## Сохранение

Папка: `vk-rpg/public/sprites/tiles/`

```
# Подземелья / интерьеры
wall-stone.png
wall-crypt.png
wall-wood.png
wall-cave.png
wall-ice.png
wall-sewer.png

floor-stone.png
floor-crypt.png
floor-wood.png
floor-cave.png
floor-ice.png
floor-sewer.png

# Город (Phase E)
wall-city.png
floor-city.png

# Внешний мир (open-world биомы)
wall-grass-edge.png
wall-forest-edge.png
wall-desert-dune.png
wall-snow-bank.png
wall-mountain-cliff.png
wall-swamp-thicket.png

floor-grass.png
floor-forest.png
floor-desert.png
floor-snow.png
floor-mountain.png
floor-swamp.png
```

### Подключение биома в код

Биомы регистрируются в `src/world/maps.ts` в реестрах `BIOMES` и
`MAP_BIOMES`. Чтобы добавить новый биом:

1. Положи пару `wall-<biome>.png` + `floor-<biome>.png` в
   `public/sprites/tiles/`.
2. Добавь запись в `BIOMES`:
   ```ts
   forest: {
     wall: '/sprites/tiles/wall-forest-edge.png',
     floor: '/sprites/tiles/floor-forest.png',
     door: '/sprites/props/door-wood-closed.png',
   },
   ```
3. Привяжи карту в `MAP_BIOMES`: `'m3-deepwood': 'forest'`.
4. `Viewport.tsx` подхватит автоматически — он смотрит
   `BIOMES[MAP_BIOMES[currentMapId]]` каждый кадр.

`door` сейчас один и тот же (`door-wood-closed.png`) для всех биомов —
работает универсально. Когда захочется стилизованных дверей (железная
решётка для крепости, ледяной портал для снежной локации) — просто
поменяй путь в нужной записи `BIOMES`.

## Когда сгенеришь — что нужно от меня

Сейчас раскастер рисует стены как сплошной залитый цвет с дистанс-фейдом.
Для подключения текстур потребуется:

1. **Семплинг текстуры стены** — каждый вертикальный страйп раскастера
   подбирает столбец из текстуры по координате `texX = wallX % 1`. Уже почти
   готово в коде — нужно заменить `fillRect` на `drawImage` с одиночным
   столбцом из тайла.
2. **Семплинг пола** (опционально, дороже) — пер-пиксельная проекция
   floor-плоскости. Без него пол останется сплошным цветом.
3. **Биом-аттрибут карты** — добавить хедер вида `# tileset: stone`
   в `m1-test.txt`, движок выберет соответствующий wall-/floor- PNG.

Подключение делается за один проход после того, как у тебя в руках
хотя бы одна пара (`wall-stone.png` + `floor-stone.png`).

## Если бесшовность ломается

Самый частый паттерн от ChatGPT — вставить «характерный камень» по центру.
Он становится виден на каждом тайле как пунктир. Перегенерь с уточнением:
- «Distribute ALL features evenly across the canvas. Crucially:
  any feature must have a near-twin on the opposite edge — otherwise
  the tile will not be seamless.»
- «Imagine the canvas wraps around to itself. The right edge must continue
  smoothly into the left edge.»

Альтернатива — пост-обработка в GIMP:
1. `Filters → Map → Tile…` (генерит большой холст из 3×3 копий)
2. Вырежь центральный 1×1 из получившегося шва-уже-нет-ной плитки
3. Это и есть твой тайл

Или Photoshop: `Filter → Other → Offset (canvas/2, canvas/2)`, потом
clone-stamp швы посередине → инверсный offset.
