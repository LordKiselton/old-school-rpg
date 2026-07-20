# Промпт-шаблон для idle-спрайтов врагов

Цель — единый визуальный язык бестиария: одинаковый размер, угол, свет, палитра. Меняй только блок `[Subject:]`, остальное держи строго одинаковым.

## Базовый промпт (копируй как есть)

```
Pixel-art idle sprite of [SUBJECT — см. ниже].

OUTPUT SPECS
- PNG, 512×512 pixels.
- Background: solid flat **magenta #FF00FF** (RGB 255,0,255) filling the entire
  canvas outside the figure. The game engine keys this color out automatically
  (±52 per channel; pink drift like 240,0,210 is OK). Prefer RGB PNG with
  magenta fill over fake checkered “transparency”.
  Do NOT use checkered transparency, gray/white chessboard, black, or gradient.
- (Legacy assets may use real PNG alpha instead — both work.)
- Subject centered horizontally.
- Subject's feet aligned with the bottom edge of the canvas.
- Subject occupies 70–80% of the vertical height.
- Front-facing 3/4 view (slight angle, body turned ~15° to the side, head facing the viewer).

STYLE
- Late-1990s VGA dungeon-crawler aesthetic — Might & Magic 4: Clouds of Xeen,
  Eye of the Beholder, classic Wizardry portraits.
- Hand-pixeled feel: limited palette of 16–24 colors, deliberate dithering for shading.
- Strong dark outlines (1–2 px), high contrast, readable silhouette at small sizes.
- Lit from upper-left at ~45°. Cast no shadow on the ground (engine handles shadow).
- Crisp pixel edges — no anti-aliasing on outlines, no motion blur, no glow effects,
  no bloom, no painterly brush strokes.
- Do not use magenta (#FF00FF) anywhere on the character — it is reserved for the
  background key color.

POSE
- Idle: relaxed neutral standing stance, weight on both legs.
- Weapon (if any) held in rest position, point down or by the side — not raised.
- Calm posture, not attacking, not crouched.

FORBIDDEN
- No background, no ground tile, no scenery, no grass, no rocks, no shadow.
- No text, watermarks, frames, borders, signatures.
- No multiple poses, no sprite sheet, no animation frames, no 3D render look.

SUBJECT
[вставь сюда блок описания героя/монстра]
```

## Блок `[Subject:]` для скелета

```
Skeleton warrior. Yellowed bone, slightly mossy in the crevices.
Tattered linen wraps around the pelvis (faded gray-brown, frayed edges).
Holds a rusty short sword in the right hand, point down at the floor.
Empty left hand, fingers loose.
Hollow eye sockets with a faint dull red glow inside.
Lower jaw slightly open. Rib cage visible — one or two ribs missing.
No helmet, no shield. Bare bone feet.
```

## Анимационные кадры (hit / attack / death)

Каждый кадр генерится **в том же чате после idle**, чтобы ChatGPT помнил скелет.
Если возможно — приложи idle-PNG как референс, это резко уменьшает дрейф палитры.

Стандартный набор кадров для одного врага: **idle + hit + attack + death** (4 PNG).

### Hit (получает удар)

```
Same skeleton, exact same style / palette / view / light / canvas / alpha as the idle.
Pose change: HIT REACTION — body recoiling from a blow.

- Torso jerks back about 15°, head tilted up, jaw wide open in a silent gasp.
- Right arm with sword flung out to the side for balance, sword tip down, grip loose.
- Left arm thrown back behind the body.
- Feet remain planted at the same bottom-of-canvas line as in the idle.
- Eye sockets glow slightly brighter red (alarm).
- One rib visibly cracked or chipped at the impact point on the chest.

Single static frame. No motion lines, no impact effect, no flash, no blood —
the engine renders the hit flash separately.

Everything else (palette colors, outline weight, lighting direction, viewing angle,
character anatomy and gear) MUST be identical to the idle.
```

### Attack (mid-swing)

```
Same skeleton, exact same style / palette / view / light / canvas / alpha as the idle.
Pose change: ATTACK MID-SWING — overhead diagonal sword strike toward the viewer.

- Right arm raised high, sword arcing forward and slightly toward camera,
  blade catching the upper-left light along its edge.
- Body leaned forward, weight on the front foot.
- Left arm extended back for counter-balance, finger bones splayed.
- Jaw wide open in a silent yell, eye sockets glowing brighter red.
- Stance widened — one foot forward, one back. The rear foot still touches
  the original bottom-of-canvas ground line.

Single static frame. No motion lines, no swoosh, no afterimage, no impact effect.

Everything else (palette colors, outline weight, lighting direction, viewing angle,
character anatomy and gear) MUST be identical to the idle.
```

### Death (collapse)

```
Same skeleton, exact same style / palette / view / light / canvas / alpha as the idle.
Pose change: DEATH — mid-collapse, body losing structure.

- Body slumping forward and to the side, head dropped, jaw hanging open.
- Right arm gone limp; the rusty sword falling OUT of the hand,
  separated grip, mid-fall (still in frame).
- Left arm flopping at the side.
- Spine curved, knees buckling — one knee touching the ground,
  other foot still planted.
- Ribcage partially disarticulating — one or two ribs detached, mid-fall.
- Eye glow fading to a dim ember.

Anchor: the lowest part of the figure (knee + foot + falling sword)
aligns with the bottom edge of the canvas.

Single static frame. No motion lines, no dust cloud, no skull cracking effects.

Everything else (palette colors, outline weight, lighting direction, viewing angle,
bone color and cloth tones) MUST be identical to the idle.
```

### Если фреймы плывут

- Палитра уехала: «match the EXACT palette of the idle sprite — same bone color,
  same cloth tone, same outline weight, same red eye glow».
- Свет сменил направление: «light source MUST come from upper-left at ~45°,
  same as the idle».
- Размер фигуры скачет: «same scale as the idle — figure occupies 70–80% of the height
  with feet on the bottom edge».
- Ракурс перевернулся: «same 3/4 view, body turned ~15° to the side, head facing viewer».

### Сохранение

- `vk-rpg/public/sprites/skeleton-idle.png`
- `vk-rpg/public/sprites/skeleton-hit.png`
- `vk-rpg/public/sprites/skeleton-attack.png`
- `vk-rpg/public/sprites/skeleton-death.png`

---

## Workflow

1. Сгенерируй в ChatGPT (gpt-image-1 / DALL-E) или Midjourney (`--no background`).
2. Проверь альфу — открой в браузере на чёрном фоне или в GIMP/Photoshop.
3. Если альфа плохая (ободок цвета, белый halo) — попроси перегенерить
   «with fully transparent alpha and clean edges, no color halo around the figure».
4. Если фон всё равно цветной — попроси «render on solid pure magenta (#FF00FF) background»,
   потом убери magenta через Color → Color to Alpha в GIMP/Photoshop.
5. Обрежь до bounding box (можно оставить 512×512, движок сам отмасштабирует).
6. Сохрани как `vk-rpg/public/sprites/<name>-idle.png`.
   Скелет → `skeleton-idle.png`.

## Принципы для согласованного бестиария

- **Не трогай OUTPUT SPECS / STYLE / POSE** между монстрами — это и даёт «один арт-директор».
- **Свет всегда сверху-слева** — иначе при повороте монстра в данже он будет «светиться не оттуда».
- **3/4 ракурс** обязательно — фронтальный вид плоский, профиль ломает раскастер.
- **Палитра 16–24 цвета** — ChatGPT часто рисует слишком много полутонов;
  при нужде прогони через color quantize в GIMP (Image → Mode → Indexed, 24 colors).
- Когда сгенерил первого монстра — для следующих можно прикрепить его как референс
  с подписью «match exact palette, lighting and outline weight of this image».

## Размеры — почему 512×512

- ChatGPT/DALL-E генерят натурально на ~1024, у пиксель-арта 512 — комфортный апскейл-таргет.
- В рантайме раскастер берёт спрайт и масштабирует пропорционально расстоянию;
  512×512 даёт запас на ближний план (1 тайл = весь экран ~200 px высоты),
  далёкие враги (5+ тайлов) уменьшаются до 40 px без артефактов.
- Если арт занимает 70–80% по высоте → ~360 px чистого монстра в 512 кадре,
  что соответствует ~7 пиксель-арт-тайлам высоты (нормальный размер для фигуры).

## Chroma key (#FF00FF)

Движок (`src/engine/sprite-chroma.ts`) при загрузке вырезает **магенту #FF00FF**
(±52 Chebyshev; розовый дрейф ~240,0,210 тоже ок) и **1–2 px розовой каймы**
по контуру (anti-alias от генератора).

- **Новые ассеты:** фон = сплошная магента, без шашечек.
- **Старые ассеты:** прозрачный PNG alpha — работают как раньше, магента не трогается.
- **Не крась персонажа в #FF00FF** — цвет зарезервирован под фон.
- Шашечки «прозрачности» движок **не** распознаёт — проси генератор magenta background.

Опционально: после генерации можно всё равно прогнать через GIMP Color → Color to Alpha
и сохранить с настоящим alpha — оба варианта ок.

---

# Новые типы врагов (Phase D из BACKLOG)

Используй базовый промпт + workflow 4 кадров (idle / hit / attack / death) ровно как для скелета. Меняй только блок `[Subject:]`.

Куда сохранять (4 PNG на тип):
- `public/sprites/<type>-idle.png`
- `public/sprites/<type>-hit.png`
- `public/sprites/<type>-attack.png`
- `public/sprites/<type>-death.png`

Опционально — **idle 2** (дыхание / присед, чередуется с idle в покое):
- `public/sprites/<type>_idle_2.png` (или `<type>-idle2.png`)
- В `enemies.ts` поле `idle2: '/sprites/…'` — без него анимация не включается.

После генерации заведи новый тип в `src/data/enemies.ts` (баланс HP/atk/def/dex согласуется с текущим скелетом).

## Goblin — `goblin-*.png`

Быстрый слабый. DEX выше скелета, HP ниже, ATK ниже.

```
Small humanoid goblin, about 3 feet tall, wiry and quick.
Olive-green skin with darker mottled patches over forearms and shoulders.
Pointed bat-like ears, small yellowed tusks protruding from lower jaw.
Wide round yellow eyes with vertical slit pupils.
Wears scavenged leather wraps and a rough tunic of mismatched dark cloth.
Holds a rusty short sword in the right hand, pointed down at rest.
A small round hide shield strapped to the left forearm.
Mangy dark hair tied back with a strip of leather. Bare clawed feet.
Sneer-like expression, slightly hunched shoulders.
```

Для hit/attack/death — те же позы что у скелета, но с гоблинской анатомией (меньше ростом, худой, шкура а не кости).

## Zombie — `zombie-*.png`

Медленный сильный. DEX очень низкий, HP высокий, ATK высокий.

```
Shambling humanoid zombie. Adult man height, gaunt and stiff.
Greyish-green decaying flesh, blotches of darker decay on cheeks and forearms.
One eye missing (empty socket), the other clouded white-grey.
Lower jaw partially detached, yellowed teeth visible.
Wears tattered grave clothes — a faded brown shirt half rotted off,
torn trousers held by a leather cord. Bare feet, blackened toes.
No weapon — bare hands with broken fingernails.
Hands held forward chest-height, fingers splayed.
Mouth slightly open, dried blood at the corners.
Patches of exposed bone visible on the right forearm.
```

Hit/attack/death позы как у скелета. **На attack — обе руки тянутся вперёд (zombie-grab), не свинг оружия.** Death — тело валится **вперёд лицом**, не «сворачивается».

## Будущие враги (потом, по той же схеме)

- **Кобольд** (`kobold-*.png`) — мелкий чешуйчатый, как мини-дракон-человек
- **Орк** (`orc-*.png`) — крупный гуманоид, грубая мощь, грубое железо
- **Слизь** (`slime-*.png`) — без head/torso, просто масса с глазом или несколькими
- **Призрак** (`ghost-*.png`) — полу-прозрачный (просим белесый цвет вместо опасной частичной альфы)
- **Бандит** (`bandit-*.png`) — человеческий, разбойник в плаще
- **Гигантская крыса** (`rat-*.png`) — четвероногая, хвост, низкий профиль
