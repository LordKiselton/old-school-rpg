# Промпт для портретов героев

Стиль — пересечение **Might & Magic 6/7** (полу-реалистичные нарисованные портреты с DOS-ной палитрой) и **Icewind Dale** (живописный, character-driven, «лицо с историей»). Свет и общий язык согласован с бестиарием (свет сверху-слева 45°).

## Workflow

1. **Anchor**: сгенерь по одному портрету на каждый класс×пол (8 anchor-PNG).
2. **Вариации**: для каждого anchor запроси 3 дополнительных в том же стиле, **прикрепив anchor как референс**. Меняй возраст, причёску, шрамы, выражение — но не палитру и не свет.
3. **Не делай гриды на старте** — каждая клетка получает только 512×512, дрейф между клетками всё равно бывает. Один 1024×1024 на портрет даёт куда более детальное лицо.

## Базовый промпт

```
Hand-painted character portrait for a CRPG, late-1990s style.

OUTPUT SPECS
- PNG, 512×512 (or 1024×1024 native, will downscale).
- Bust shot — head and shoulders/upper chest fill ~70% of the canvas.
- Head approximately in the upper third; shoulders fill the lower portion.
- Face turned slightly off-axis (about 15° three-quarter view), eyes meeting the viewer.
- Background: solid muted tone (deep slate blue-gray #2a3340 or stone gray).
  No scenery, no objects, no border, no insignia, no text, no signature.

STYLE
- Late-1990s CRPG portrait language — Might & Magic 6/7 portraits + Icewind Dale character paintings.
- Hand-painted, semi-realistic. Visible brushwork. NOT photorealistic, NOT anime, NOT 3D-render.
- Limited palette of ~24–32 colors with deliberate color sculpting.
- Lit from upper-left at ~45° (matches the bestiary).
- Strong dramatic shadow on the off-light cheek/jaw.
- Soft inner edges. Outline only on silhouette, not on internal features.
- Crisp at native resolution — no DoF, no bloom, no glow,
  no chromatic aberration, no film grain.

POSE / EXPRESSION
- Calm, alert. Eyes engaged with the viewer.
- Mouth closed or slightly parted — no smile, no scream, no laugh.
- A faint tension or character — determined, contemplative, sardonic.
  Not bland, not "model headshot".

FACE
- A face you'd want to play. Distinctive, memorable, "lived in".
  Avoid porcelain/generic features.
- Visible age: young (20s) / weathered (30s-40s) / aged (50s+).
- Plausible human anatomy. Eyes symmetric. No extra fingers/limbs in frame.
- Class-appropriate marks: scars, freckles, tattoos, jewelry, hair texture.

FORBIDDEN
- No background scenery, no glow, no anime style, no smooth photoreal CGI.
- No watermarks, no frames, no logos, no captions.
- No sprite-sheet, no multiple poses, no animation frames.
- No weapons drawn, no shields raised — bust shot only.

SUBJECT
[вставь блок описания героя ниже]
```

## Subject-блоки на 8 anchor-портретов

### Рыцарь — мужчина

```
Veteran knight, late 30s-40s. Weather-beaten face, broken nose,
short greying stubble. A pale scar across the brow.
Brown or black hair, roughly cut. Steel pauldron and chainmail collar visible,
plain dark tabard hint underneath. No helmet.
Determined, world-weary look — the face of someone who has held a shield wall.
```

### Рыцарь — женщина

```
Female knight, early-to-mid 30s. Strong jaw, intent eyes, dark hair pulled back tight
under a leather strap. A faint scar on the cheek.
Steel pauldron, mail collar, dark surcoat collar visible.
No helmet, no makeup. Stoic, focused. Quiet authority.
```

### Маг — мужчина

```
Scholar-mage, 50s-60s. Lean angular face, deep eye bags, a hawkish nose,
neat trimmed beard streaked grey-and-black.
Long white-grey hair, optionally a dark hood pulled back.
High collar of indigo or charcoal robe with a single silver clasp at the throat.
A glint of intelligence in the eyes; a faintly cynical mouth.
```

### Маг — женщина

```
Sorceress, 30s-40s. High cheekbones, pale skin, intense eyes
(one eye very subtly more luminous — hint, not glowing).
Long dark or auburn hair falling around the shoulders.
Indigo or charcoal robe with high collar, copper or silver clasp.
A small geometric tattoo on the temple.
Sharp, knowing, slightly dangerous expression.
```

### Плут — мужчина

```
Rogue, late 20s. Wiry, tanned, three-day stubble.
Dark hair, slightly unkempt, falling over one eye.
A wry half-smirk. Hooded cloak — hood down on shoulders —
in mottled dark green and brown.
Plain dark tunic visible underneath.
A small scar through one eyebrow. Eyes that miss nothing.
```

### Плут — женщина

```
Rogue, mid 20s. Sharp features, green or grey eyes,
dark hair in a short practical cut, an asymmetric strand falling forward.
Hood down on shoulders, mottled dark cloth.
A small silver earring or thin facial tattoo near the temple.
Slight side-glance, half-smirk — calculating, not hostile.
```

### Жрец — мужчина

```
Priest, 40s-50s. Kind heavy-browed face, calm eyes,
dark hair greying at the temples, a full neat beard.
Off-white or cream robe with a deep-red sash or stole over one shoulder.
A simple golden sun-pendant at the throat.
Compassionate but unflinching gaze — the face of someone who has stood with the dying.
```

### Жрец — женщина

```
Priestess, 30s-40s. Serene oval face, warm dark eyes,
hair partially covered with a soft cream wimple or hood.
Cream or off-white robe with red embroidered trim at the shoulder.
A simple golden sun-pendant.
Compassionate without being naive — quiet steel underneath the calm.
```

## Вариации после anchor (3 штуки на класс+пол)

После того как anchor одобрен — прикрепи его в чат и попроси:

```
Generate another portrait of the same archetype (same class, same gender)
in the EXACT SAME palette, lighting (upper-left 45°), brushwork, and background tone
as the attached portrait.

Differences this time:
- Age: [younger / older / about the same]
- Hair: [different colour / different cut / longer / shorter / covered]
- Marks: [different scar / freckles / clean face]
- Expression: [stoic / tired / amused / cold]
- Skin tone: [lighter / darker / same]

Keep the bust framing, the slight 3/4 angle, eye contact with viewer,
and the same shoulder/collar gear identical in cut.
```

Прокатывай 3 раза, фиксируй разные оси изменений.

## Сохранение

- `vk-rpg/public/sprites/portraits/knight-m-0.png` (anchor)
- `vk-rpg/public/sprites/portraits/knight-m-1.png`
- `vk-rpg/public/sprites/portraits/knight-m-2.png`
- `vk-rpg/public/sprites/portraits/knight-m-3.png`
- ... и так по всем 8 архетипам, всего **32 PNG**.

В коде `Portrait` будет проверять `/sprites/portraits/<class>-<m|f>-<id>.png` и
показывать его если есть, иначе fallback на текущий placeholder.

## Если фреймы плывут

- «Match the EXACT palette, brushwork density, and background tone of the attached portrait.»
- «Light source MUST come from upper-left at ~45°. The shadow on the off-light cheek must mirror the attached anchor.»
- «Same brush feel — semi-realistic hand-painted, not photoreal, not anime.»
- «No background scenery — solid muted tone only.»

---

# NPC — портреты для города (Phase E из BACKLOG)

Используй тот же базовый промпт что для героев. NPC должны выглядеть **в той же палитре и стиле** что партия — это создаёт ощущение единого мира. Прикрепи один из героев-anchor как референс для каждого NPC.

Сохранять как: `vk-rpg/public/sprites/portraits/npc-<role>-<n>.png`

## Innkeeper — `npc-innkeeper-0.png`

```
Innkeeper, 50s, M. Round face, ruddy cheeks, faded brown hair receding at
the temples. A grey-streaked beard kept trim. Warm but tired eyes — has
seen everything walk through his door. Cream undershirt visible under a
darker brown wool vest, slightly stained at the shoulder. A clean cloth
over the right shoulder (waiter's habit). Friendly half-smile, attentive.
```

## Priest — `npc-priest-0.png`

(Можно переиспользовать `cleric-m-0.png` из героев, или сгенерить
отдельно — версия более «сан-старший», 50-60 лет)

```
Senior priest, 60s. Gaunt ascetic face, deep-set eyes, white-grey hair
trimmed short, grey beard streaked with white. Cream robe with a thicker
red embroidered stole. Wooden prayer beads visible at the throat alongside
a simple golden sun-pendant. Kind but austere expression — has buried many.
```

## Blacksmith — `npc-blacksmith-0.png`

```
Blacksmith, 40s, F. Broad shoulders, sun-darkened skin, dark hair pulled
into a tight bun under a leather sweat-band. Soot smudges on cheek and
forearms. A heavy leather apron over a sleeveless undershirt. Scarred
forearms (burn marks, distributed). Strong jaw, level gaze — unimpressed
but not unfriendly. Possibly a tooth missing.
```

## Merchant — `npc-merchant-0.png`

```
Travelling merchant, 40s, M. Lean clever face, hooked nose, dark beard
neatly trimmed. Wears a dark green cloth tunic with thin gold embroidery
at the collar (just enough to suggest wealth, not flaunted). A simple
silver chain at the throat. A hint of a leather strap from a satchel
crossing his chest. Sharp, appraising eyes — sizing the viewer.
```

## Trainer — Knight (Капитан стражи) — `npc-trainer-knight-0.png`

```
Veteran captain of the guard, 50s, M. Steel-grey hair short-cropped,
a trimmed grey beard. A scar across the right cheek from temple to jaw.
Steel pauldron + chain coif + breastplate visible (full kit unlike a
standing knight — he's training mode). Plain blue tabard collar.
Stern, evaluating expression — testing the viewer's resolve.
```

## Trainer — Mage (Архивариус) — `npc-trainer-mage-0.png`

```
Elderly archivist-mage, 70s+, M. Bald top, long white wisps of hair from
the sides falling past shoulders, neat white beard down to mid-chest.
Pale dry skin, deep wrinkles. Wears charcoal robes with a high collar
and silver clasp shaped as an open book. Holds a slim quill or fingertip
to chin (gesture cropped at frame edge). Faint amused glint in pale grey
eyes — has seen students try to impress him.
```

## Trainer — Rogue (Старая воровка) — `npc-trainer-rogue-0.png`

```
Retired master rogue, 50s, F. Wiry, sun-tanned, sharp angular face. Grey-
streaked dark hair pulled tight back, one strand artfully escaping over
the brow. A thin diagonal scar across the lips. Dark mottled green-brown
cloth, hood down. A small dagger hilt visible at the collarbone.
Slight half-smirk — sizing up the viewer's pockets out of habit.
```

## Trainer — Cleric (Настоятельница) — `npc-trainer-cleric-0.png`

```
Senior priestess and master healer, 60s, F. Calm warm face, slightly
heavyset. Hair fully covered by a cream wimple. Cream robe with thick
red and gold embroidered trim. A larger golden sun-pendant. Reading
glasses (suggested by a chain at the throat) — small modern detail.
Compassionate, patient expression — the face of a teacher.
```

## Town Guard — `npc-guard-0.png`

```
Town guard, 30s, M. Functional plain face, short brown hair, three-day
stubble. Wears a chainmail coif over a padded coat, a steel cap (helmet)
either on or just visible behind shoulder. Plain blue tabard with a
simple sigil hint (just the embroidered border). Bored but professional
expression — has watched this gate for years.
```

## Common villager — `npc-villager-0.png`

```
Village woman, 30s, F. Plain warm-honest face, freckled, sun-tanned.
Brown hair in a simple braid over one shoulder. Plain rough linen blouse
the color of oatmeal, a darker brown shawl. No jewelry. A faint smudge
on cheek (worked outdoors today). Friendly, cautious — meeting a
stranger's eye for the first time.
```

## Beggar / rumor-monger — `npc-beggar-0.png`

```
Aged beggar, 60s+, M (or could be androgynous). Deeply weathered face,
sunken cheeks, white beard tangled. Tattered grey-brown cloak hood half
pulled up. One milky-white eye (cataract), the other piercing, knowing.
Layers of grimy clothing. A faint wry smile — knows things, sells them
cheap. Slight conspiratorial lean toward viewer.
```

## Mayor / Lord — `npc-mayor-0.png`

```
Town mayor, 50s, M. Well-fed, neat beard streaked grey. Burgundy velvet
overcoat with gold-thread trim at the collar (visibly wealthy). A heavy
gold chain of office at the throat with a small medallion. Smooth pale
hands suggesting little manual labor. Polite but distant expression —
cordial, not warm.
```

## Если NPC должен «вписаться»

После генерации каждого NPC прикрепи к ChatGPT один из героев и проси:

> «Match the EXACT palette, brushwork, lighting (upper-left 45°), and background tone of the attached hero portrait. The NPC should look like they belong in the same world — same painting language.»

---

# Approach-сцены (по ГДД §9.5, Phase E)

Полно-экранные painted illustration перед входом в большие здания (city-entrance, tavern-entrance, temple-entrance, castle-entrance, dungeon-entrance). Показываются как React-компонент-оверлей при шаге на trigger-tile. Дают **масштаб** который раскастер не может — ракурс снизу-вверх, художественная интерпретация.

**Сохранять в:** `public/sprites/scenes/<location>-entrance.png`

## Базовый промпт для approach-scenes

```
Hand-painted environment establishing illustration for a CRPG approach scene.

OUTPUT SPECS
- PNG, 1024×768 (or 1024×1024 native, will be cropped/letterboxed in code).
- Landscape composition — wider than tall.
- Single static image (no animation, no parallax).

STYLE
- Late-1990s CRPG painted backgrounds — Might & Magic 4-5 town entrances,
  Icewind Dale environment paintings, Lands of Lore wall paintings.
- Hand-painted, semi-realistic. Visible brushwork. NOT photorealistic,
  NOT anime, NOT 3D-render.
- Limited palette of ~28-40 colors with deliberate color sculpting.
- Lit from upper-left at ~45°, consistent with all other art.
- Atmospheric — sense of place, mood, scale.
- Crisp at native resolution — no DoF, no bloom, no lens flare,
  no chromatic aberration.

COMPOSITION
- Camera angle: low-three-quarter, looking UP at the structure.
  Building or location dominates the upper 60% of the frame.
- Foreground hint at ground / path / steps leading toward the structure.
- A small figure-or-prop in the foreground for SCALE
  (e.g. a wagon, a bench, a crate, a single torch — NOT characters).
- Sky / ceiling / atmosphere fills any negative space.

POSE / SUBJECT-FRAMING
- The structure is the protagonist of the painting.
- View must say: "this place is significant, larger than us".

FORBIDDEN
- No characters in scene (party arrives at empty doorstep).
- No text, no signage that's readable, no UI overlays, no menu hints.
- No anime style, no smooth CGI, no photorealism.
- No multiple frames / panels.
- No watermark, signature, frame border.

SUBJECT
[вставь блок ниже]
```

## City entrance — `city-entrance.png`

```
The main gate of a fortified medieval town at dusk. Two heavy stone
towers flanking a wooden double-gate (currently open, faint torchlight
warm-orange spilling from inside). Banner with simple sigil hangs from
one tower. Cobblestone road approaches from the foreground, slightly
muddy. A horse-cart abandoned at the road edge for SCALE — half the
height of the gate-arch. Sky is fading purple-orange of sunset.
Mood: arrival, anticipation.
```

## Tavern entrance — `tavern-entrance.png`

```
The front of a busy roadside tavern at evening. Two-story timbered
wood-and-plaster building with low-slung thatched roof. Hanging tavern
sign — wooden plaque with painted foaming-ale icon, swinging slightly
on its iron bracket. Warm yellow light spilling from the ground-floor
windows and the half-open front door. Cobblestone path lit by a single
lantern. A wooden bench by the door for SCALE. Smoke curling from a
chimney into a deep blue-purple sky. Mood: welcome, refuge.
```

## Temple entrance — `temple-entrance.png`

```
The grand stone entrance to a sun-cult temple at noon. Massive worn-stone
steps ascending up to a colonnaded portico. Tall fluted columns of pale
limestone, weathered. Carved sun-disc emblem above the doors (large but
not glowing). Bronze double-doors closed, ajar slightly. A stone basin
of holy water at the foot of the steps for SCALE. Bright clear sky.
Mood: solemn, ancient, sacred.
```

## Castle entrance — `castle-entrance.png`

```
The looming gatehouse of a fortified castle at overcast dawn. Towering
stone walls of dark grey granite. Massive iron portcullis half-raised
between the gatehouse towers. Murder-holes visible above. A drawbridge
across a deep moat (water visible below). Banners of crimson with a
simple wolf or dragon sigil hang from the gatehouse battlements. A
single guard's pike leaning against the gate-post for SCALE. Heavy
overcast sky. Mood: imposing, dangerous, formal.
```

## Dungeon entrance — `dungeon-entrance.png`

```
The dark mouth of an old mine or barrow entrance, cut into a hillside.
A timbered framework around a black aperture. Mossy wood, partially
collapsed support-beam. The interior is pure black — no detail visible.
A discarded pickaxe and a broken lantern at the threshold for SCALE.
Tangled overgrown grass and brambles partly reclaiming the entrance.
Grey overcast sky, drizzle hint. Mood: ominous, abandoned, forgotten.
```

## Workflow approach-scenes

1. Сгенерь первое (рекомендую `tavern-entrance` — самое частое использование, нужно к Phase E.18).
2. Прикрепи как anchor для следующих, проси «match palette, brushwork, lighting, atmosphere».
3. Сохраняй в `public/sprites/scenes/`.
4. В коде — React-компонент `ApproachScene.tsx` (Phase E) рендерит fullscreen overlay с illustration + текст-описание + [Войти]/[Уйти] buttons. После [Войти] → fade-transition → загружается новая карта здания.
