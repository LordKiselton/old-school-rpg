# Промпты для skybox внешнего мира

Skybox — панорамная PNG, которой раскастер заливает верхнюю половину
экрана и крутит горизонтально по углу обзора игрока. Это «дальнее небо»,
не привязанное к параллаксу — поворачиваешь камеру → панорама прокручивается.

Один skybox = одно время суток + одна локация. Сейчас целимся на:

- `sky-overworld-day.png` ← делаем сейчас (стандартный пейзаж в полдень)
- `sky-overworld-morning.png` ← позже (рассвет, тёплые розовые тона)
- `sky-overworld-evening.png` ← позже (закат, оранжево-малиновый)
- `sky-overworld-night.png` ← позже (звёзды + луны / две луны)

Биомы со своим небом потом: `sky-desert-day.png`, `sky-mountain-day.png`,
`sky-swamp-night.png` и т.п. Регистрируются через `BIOMES.<biome>.sky` в
`src/world/maps.ts`.

## Жёсткие требования (общие для всех skybox-PNG)

- **Бесшовность по горизонтали** — левый край совпадает с правым (это 360°
  панорама, она «закольцована»). Если шов виден — skybox при повороте
  игрока через север делает skip-jump, который сразу заметен.
- **Вертикальное тайлирование НЕ нужно** — высота PNG равна верхней
  половине экрана.
- **Без фокусной точки в центре** — игрок будет кручиться, и любая
  «единственная фишка» будет крутиться вместе с ним. Хочешь планету?
  Хорошо, но **сделай две**, разнесённые горизонтально, или одну
  большую + россыпь мелких звёздных деталей. Никаких «единственная
  башня прямо посередине».
- **Нижняя кромка** — линия горизонта. Под ней при рендере встанет пол.
  Иначе текстура «свешивается» в зону пола и выглядит как порез.
- Палитра 24–48 цветов с дизерингом, late-90s VGA pixel-art эстетика
  (M&M3-5, Lands of Lore, Eye of the Beholder skies).
- Без motion blur, без bloom, без soft glow. Глубокие плотные цвета.
- Нативная генерация: **2048×512** (4:1 соотношение для 360° панорамы),
  потом downscale до **1024×256** или **1536×384** через nearest-neighbor.

### Соотношение сторон и поведение раскастера

Раскастер сейчас сэмплит skybox **с сохранением пропорций пикселя** —
никакого horizontal-stretch / vertical-squish, какое бы соотношение ты
ни сгенерил. Поведение зависит от соотношения:

- **8:1 и шире** (`2048×256`, `4096×512`) — true 360° панорама, ни одна
  деталь не повторяется в кадре.
- **4:1** (рекомендую как baseline, `2048×512`) — за один полный
  поворот игрока проходишь чуть больше половины панорамы; ~80%
  изображения видно одновременно. Хороший компромисс детализация ↔
  чистая панорама.
- **2:1** (`1024×512`) — ~1.6 копии изображения видно сразу, но на
  выпуклых фоновых элементах (звёзды, туманность) не считывается как
  «дубль».
- **1:1 (квадрат)** — ~3 копии в кадре одновременно. Подходит для
  «плотного звёздного неба» где повтор читается как ещё-больше-звёзд,
  но крупные одиночные объекты (большая планета) будут множиться по
  экрану. Для уникальной планеты лучше 4:1+.

Если генератор упорно даёт квадрат — это всё равно работает, просто
делай в промпте «multiple distributed planets and stars» вместо «one
big planet», чтобы дубликаты выглядели естественно.

---

## Стандартный днёвный skybox — `sky-overworld-day.png`

Целевая атмосфера: «фэнтези с лёгким научно-фантастическим уклоном» —
не реалистичное земное небо, а слегка «иномирное», но всё ещё
успокаивающее. Не киберпанк, не космооперa.

```
Late-1990s VGA pixel-art skybox panorama for a first-person dungeon-crawler
overworld. 360-degree horizontally-seamless wraparound view of the daytime
sky in a high-fantasy world with a faint sci-fi/cosmic flavor.

OUTPUT SPECS
- PNG, 2048×512 px, 4:1 aspect ratio (panoramic).
- Will be downscaled to 1024×256 or 1536×384 with nearest-neighbor.
- HORIZONTAL TILING REQUIRED: the left edge must continue seamlessly into
  the right edge with no visible vertical seam. Imagine the canvas wrapped
  into a cylinder around the viewer.
- Vertical does NOT tile — top is high sky, bottom is the horizon line.
- Square pixels, crisp edges, NO anti-aliasing, NO airbrush smoothness.

STYLE
- Late-1990s VGA pixel-art (Might & Magic 3-5, Lands of Lore 1, classic
  Wizardry sky panoramas). Limited palette of 24–48 colors with deliberate
  dithering for atmospheric gradients.
- Dreamy, slightly otherworldly fantasy mood with a subtle cosmic touch —
  the kind of sky a player would gaze at and feel "this is not Earth".
- Calm and inviting, not menacing. Daytime, midday-to-mid-afternoon
  feeling.
- NO bloom, NO soft glow, NO motion blur, NO lens flare. Crisp, plain
  pixel art.

ATMOSPHERIC GRADIENT (vertical)
- Top quarter: deep blue-violet, almost cosmic — hints that the sky bleeds
  into space.
- Middle: clean cerulean / soft teal sky-blue.
- Lower quarter (just above horizon): warmer, paler — soft peach, dusty
  rose, cream — atmospheric haze tint.
- Bottom edge: a faint band where distant mountains sit in cool blue-grey
  silhouette.

DISTRIBUTED FEATURES (spread evenly across the full 2048-px width — no
single feature should dominate the center, multiple of each kind so the
panorama doesn't betray a "this is the focal point" reveal when it scrolls)

- 2 PLANETS / MOONS, well separated horizontally, both far from the
  vertical center:
  - One LARGER (about 1/4 of canvas height) — pale ringed gas giant in
    soft cream / dusty blue with thin elliptical ring at a slight tilt.
    Place it roughly 1/4 of the way across.
  - One SMALLER (about 1/8 of canvas height) — soft peach-pink moon with
    faint crater dotting. Place it roughly 3/4 of the way across.
- 1 LARGE NEBULA SWATCH spanning maybe 1/3 of the panorama width, soft
  purple / magenta / teal cosmic gas, very faded so it reads as "distant
  background", not as a foreground object. Distribute it so it crosses
  the wrap seam smoothly OR keep it well clear of the seam.
- ~80–120 STARS scattered evenly across the upper half — tiny 1–2 pixel
  white / pale-blue / pale-yellow points. NO constellation patterns. NO
  bright star with a cross-flare.
- 4–6 SOFT CLOUD BANKS distributed across the panorama at different
  heights. Style: pixel-art puffy clouds with hard edges, warm cream
  tops, cooler blue-grey undersides (sun lit from upper-left at ~45°).
  Each cloud occupies maybe 1/8 to 1/6 of canvas width. NO single
  giant statement cloud.
- DISTANT MOUNTAIN SILHOUETTE along the bottom edge — gentle peaks and
  valleys in cool blue-grey, distributed unevenly across the full width.
  Heights vary, no single dominant peak. Reads as "very far horizon
  range", not "we're approaching mountains" — they're flat-shaded
  silhouettes, no detail.

LIGHTING
- Implied sunlight from the upper-left at ~45°. Cloud tops are warmer
  and brighter on their upper-left, undersides cooler and dimmer.
- Mountains are slightly brighter on their upper-left edge.
- The sun ITSELF is NOT in the panorama — too focal, would create a
  "where is the sun now" giveaway as the panorama scrolls. Just implied.

FORBIDDEN
- No text, no signature, no watermark, no UI, no border.
- No characters, no creatures, no birds, no airships, no balloons, no
  buildings, no banners.
- No single dominant feature in the center of the canvas.
- No hard vertical seam at the panorama edges — left and right pixels
  must match.
- No sun disk, no light rays, no lens flare, no bloom.
- No realistic photographic clouds — must be chunky pixel-art.

REMEMBER
The image will be wrapped horizontally into a cylinder around the player.
Whatever sits at x=0 must continue smoothly into x=2047. Imagine the
canvas as a strip of fabric stitched into a loop.
```

---

## Утренний skybox — `sky-overworld-morning.png` (заготовка)

```
[Same base prompt as sky-overworld-day, with these overrides:]
- Atmospheric gradient: cool indigo top → warm orange-pink middle →
  pale cream-yellow at horizon. Sun about to rise, soft.
- Cloud bottoms tinted warm peach / coral.
- Stars: only ~20 dimmer ones, mostly clinging to the upper part of the
  panorama (still fading out as morning advances).
- Planets: keep the ringed gas giant (now lit warm peach on its sunward
  side); fade the smaller moon to almost ghost-grey.
- Nebula: very faded, almost gone — daylight overwrites it.
- Mountains: warm-violet silhouettes with peach highlights on upper-left.
```

## Вечерний skybox — `sky-overworld-evening.png` (заготовка)

```
[Same base prompt, with these overrides:]
- Atmospheric gradient: deep magenta-violet top → fiery red-orange middle
  → smouldering amber at horizon.
- Clouds: dramatic — orange/pink tops, deep purple undersides.
- Stars: ~40 stars beginning to appear in the upper third only.
- Planets: ringed giant glows warm rose; smaller moon catches red light.
- Nebula: starting to emerge as the sun fades — slightly more visible
  than at noon.
- Mountains: silhouette in dark plum-violet, almost black.
```

## Ночной skybox — `sky-overworld-night.png` (заготовка)

```
[Same base prompt, with these overrides:]
- Atmospheric gradient: deep navy / inky violet top → midnight blue
  middle → very dark blue-grey at horizon.
- Stars: ~250 stars, brighter and more varied (white, pale blue, pale
  yellow, the occasional warm orange star). Distributed over the
  ENTIRE panorama including down near the horizon.
- Nebula: PROMINENT — vivid purple/cyan/magenta cosmic gas across 1/3
  of the panorama. This is the night-sky hero feature.
- 2 LARGE MOONS instead of planets (this world has twin moons): one
  warm-cream full moon (~1/4 canvas height), one smaller cool-blue
  crescent (~1/8). Well separated horizontally.
- Clouds: very few (3-4), thin wisps of cool grey-blue, mostly
  transparent.
- Mountains: near-black silhouettes against a faintly-lit horizon.
- A faint band of green-violet aurora along the upper-mid third,
  distributed (NOT one focal arc).
```

---

## Сохранение

Папка: `vk-rpg/public/sprites/sky/`

```
sky-overworld-day.png       # ← делаем сейчас
sky-overworld-morning.png   # позже
sky-overworld-evening.png   # позже
sky-overworld-night.png     # позже
```

## Подключение

Уже зашито. `BIOMES.grass.sky = '/sprites/sky/sky-overworld-day.png'` в
`src/world/maps.ts`. Раскастер сам подхватит при наличии файла. Hard-reload
в браузере (Ctrl+Shift+R), и при выходе на m2-overworld пол данжа сменится
травой (когда сохранишь grass-PNG), а потолок — небом.

Чтобы потом подключить time-of-day:

1. Положи 4 PNG в `public/sprites/sky/`.
2. В `src/world/maps.ts` храни не одну строку, а функцию-селектор:
   ```ts
   sky: () => {
     const t = useGame.getState().clockMinutes;
     if (t < 6*60) return '/sprites/sky/sky-overworld-night.png';
     if (t < 9*60) return '/sprites/sky/sky-overworld-morning.png';
     if (t < 18*60) return '/sprites/sky/sky-overworld-day.png';
     if (t < 21*60) return '/sprites/sky/sky-overworld-evening.png';
     return '/sprites/sky/sky-overworld-night.png';
   }
   ```
3. Раскастер вызывает `tileset.sky` по факту в каждом кадре —
   автоматически переключится с переходом времени суток.

(Альтернатива — кросс-фейд между двумя PNG в раскастере. Сделаем, если
снапшоты будут резкими.)

## Если бесшовность ломается

Самое частое — генератор кладёт уникальную деталь в центр или вблизи
правого края. Перегенерь с уточнением:
- «The left and right edges of the canvas must match pixel-for-pixel.
  Crucially, any feature near the right edge must continue onto the left
  edge as if the canvas wrapped into a cylinder.»

Постобработка в GIMP / Photoshop:
1. `Filter → Other → Offset (canvas/2, 0)` — переносит шов в центр.
2. Clone-stamp по центральному шву, аккуратно сшивая.
3. `Offset (canvas/2, 0)` обратно — возвращает шов на края (теперь
   они совпадают).

Не делай vertical offset — низ панорамы должен оставаться горизонтом,
верх — высоким небом.
