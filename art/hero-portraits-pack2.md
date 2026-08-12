# Hero portraits — pack 2 (ids 4–7)

Расширение набора портретов для создания персонажа: **+4 варианта на каждый класс × пол** (файлы `*-4.png` … `*-7.png`).  
Стиль — как у текущих `*-0…3`: late-90s CRPG, Might & Magic / Lands of Lore, dithered pixel paint, bust 3/4, фон `#2a3340`.

## Workflow

1. Для каждой пары класс+пол: прикрепить **anchor** из pack 1 (`<class>-<m|f>-0.png` или `-1.png`).
2. Генерировать **4 → 5 → 6 → 7**, каждый раз прикрепляя anchor pack 1 + последний одобренный из pack 2.
3. Сохранять: `public/sprites/portraits/<class>-<m|f>-<4-7>.png`, 512×512 (или 1024, downscale).
4. В коде `PORTRAIT_COUNT = 8` в `CharacterCreation.tsx`.

## Базовый промпт (не менять между портретами)

```
Hand-painted pixel-art character portrait for a CRPG, late-1990s Might and Magic / Lands of Lore style.

512×512 PNG. Bust shot — head and shoulders fill ~70% of canvas.
Three-quarter view (~15°), eyes meet the viewer.
Background: solid muted slate blue-gray #2a3340 — no scenery, border, text.

STYLE: hand-painted semi-realistic pixel art with visible dithering.
Limited palette ~24–32 colors. Lit upper-left 45°. Strong shadow on off-light cheek.
NOT photoreal, NOT anime, NOT 3D CGI. No glow, no bloom.

POSE: calm, alert, closed or slightly parted mouth — character, not model.
No weapons drawn. Bust only.

Match EXACT palette density, brushwork, background tone, and lighting of the attached reference portrait(s).
```

---

## Knight — male

| ID | File | Раса / тип | Возраст | Суть |
|----|------|------------|---------|------|
| 4 | `knight-m-4.png` | half-orc | ~28 | Молодой ветеран, зеленовато-серая кожа, короткие клыки, короткая стрижка |
| 5 | `knight-m-5.png` | dwarf | ~42 | Крепкий, рыжая заплетённая борода, тяжёлый воротник лат |
| 6 | `knight-m-6.png` | human (dark skin) | ~32 | Бритый затылок, шрам у виска, ламелляр + тёмная накидка |
| 7 | `knight-m-7.png` | tiefling (subtle) | ~26 | Бронзовая кожа, малые рога, тёмный табард, усталый взгляд |

### knight-m-4
```
Half-orc male knight, late 20s. Green-gray weathered skin, short tusks barely visible,
broad jaw, short cropped black hair. Small old scar on the bridge of the nose.
Chain coif and steel pauldron, dark blue tabard collar with dull gold trim. No helmet.
Stoic, tired but dependable — front-line soldier face.
```

### knight-m-5
```
Dwarf male knight, early 40s. Broad ruddy face, thick braided auburn beard with a bronze ring braid.
Heavy steel gorget and pauldrons, fur-lined leather strap over one shoulder.
Bushy brows, calm evaluating gaze. Stocky neck visible in frame.
```

### knight-m-6
```
Human male knight, early 30s, dark brown skin. Shaved sides, short tight curls on top.
Thin scar from temple to cheekbone (healed). Lamellar shoulder piece over dark surcoat.
Gold stud earring in one ear. Focused, controlled anger — disciplined, not cruel.
```

### knight-m-7
```
Tiefling male knight, mid 20s. Warm bronze skin, small backward-curving horns,
dark amber eyes, short black hair. Plain steel collar, charcoal tabard with faded crimson edge.
Slight asymmetrical smirk — outsider who earned his place. No demonic glow.
```

---

## Knight — female

| ID | File | Раса / тип | Возраст | Суть |
|----|------|------------|---------|------|
| 4 | `knight-f-4.png` | half-orc | ~30 | Сильные черты, короткие волосы, шрам на брови |
| 5 | `knight-f-5.png` | dwarf | ~36 | Крепкая, косы, без бороды, боевой воротник |
| 6 | `knight-f-6.png` | human | ~27 | Рыжие косы, ожог на шее (старый), решительный взгляд |
| 7 | `knight-f-7.png` | half-elf | ~33 | Светло-серые глаза, серебристые пряди, эльфийские уши |

### knight-f-4
```
Half-orc female knight, early 30s. Gray-green skin, strong square jaw, short dark hair.
Old scar through left eyebrow. Steel pauldron, mail collar, dark surcoat.
No makeup, no helmet. Quiet authority — has held the line before.
```

### knight-f-5
```
Dwarf female knight, mid 30s. Broad honest face, auburn hair in two thick braids,
no beard. Heavy steel gorget, engraved pauldron hint. Freckles on nose.
Practical, stubborn warmth in the eyes.
```

### knight-f-6
```
Human female knight, late 20s. Copper-red hair in a tight warrior braid.
Faint old burn scar on the side of the neck (clothing covers most of it).
Steel collar, padded dark gambeson visible. Jaw set, young but not naive.
```

### knight-f-7
```
Half-elf female knight, early 30s. Pale skin, subtle pointed ears, silver-streaked dark hair
pulled back. Light gray-green eyes. Slim steel pauldron, high dark collar.
Reserved, watchful — knight who listens more than she speaks.
```

---

## Mage — male

| ID | File | Раса / тип | Возраст | Суть |
|----|------|------------|---------|------|
| 4 | `mage-m-4.png` | elf | ~80 looks 30 | Серебристые волосы, заострённые уши |
| 5 | `mage-m-5.png` | tiefling | ~38 | Пепельная кожа, рога, руническая тату на виске |
| 6 | `mage-m-6.png` | human | ~48 | Лысый, шрам-руна на черепе, суровый архивариус |
| 7 | `mage-m-7.png` | human (east-asian) | ~29 | Топкнот, спокойная уверенность |

### mage-m-4
```
High elf male mage, appears early 30s (older in the eyes). Silver-white hair to shoulders,
clear pointed ears, angular elegant face. Indigo robe high collar, silver clasp shaped like a crescent.
Cool intelligence, faint arrogance — scholar who has outlived peers.
```

### mage-m-5
```
Tiefling male mage, late 30s. Ash-gray skin, small dark horns swept back,
neat black goatee. Violet-gray eyes without glow. Charcoal robe, copper rune tattoo on temple.
Dry wit in the expression — deals in dangerous knowledge.
```

### mage-m-6
```
Human male mage, late 40s. Bald, weathered face, deep lines around mouth.
Faded blue ritual scar lines on scalp (partially visible). Heavy charcoal robe, bone toggle clasp.
Tired hawk eyes — archivist who has read too much.
```

### mage-m-7
```
Human male mage, late 20s, east-asian features. Black hair in a neat topknot,
clean-shaven, calm half-lidded eyes. Dark blue robe with subtle gold thread at collar.
Composed, patient — student who already understands more than he shows.
```

---

## Mage — female

| ID | File | Раса / тип | Возраст | Суть |
|----|------|------------|---------|------|
| 4 | `mage-f-4.png` | elf | ~45 looks 35 | Медная кожа, длинная коса |
| 5 | `mage-f-5.png` | tiefling | ~31 | Бордовые глаза без свечения, малые рога |
| 6 | `mage-f-6.png` | human | ~52 | Седые пряди, очки на цепочке (на груди) |
| 7 | `mage-f-7.png` | half-elf | ~24 | Растрёпанные волосы, разные серьги |

### mage-f-4
```
Wood-elf female mage, mid 30s appearance. Warm copper skin, pointed ears,
long dark braid over one shoulder. Moss-green and indigo robe layers, wooden leaf clasp.
Sharp knowing gaze — hedge-witch who became a court mage.
```

### mage-f-5
```
Tiefling female mage, early 30s. Lilac-ash skin, small horns, burgundy eyes (no glow).
Dark hair in a loose knot. High indigo collar, thin copper nose ring.
Controlled danger — smiles like she already cast the spell.
```

### mage-f-6
```
Human female mage, early 50s. Gray streaks in auburn hair, fine wrinkles,
reading spectacles on a chain resting on chest (not worn). Plum robe, silver clasp.
Patient teacher face — strict but fair.
```

### mage-f-7
```
Half-elf female mage, mid 20s. Wild chestnut hair, one pointed ear visible,
mismatched small earrings (silver + amber). Ink stain on fingers, indigo shawl over robe.
Bright curious eyes — talented and slightly reckless.
```

---

## Rogue — male

| ID | File | Раса / тип | Возраст | Суть |
|----|------|------------|---------|------|
| 4 | `rogue-m-4.png` | halfling | ~32 | Широкое лицо, хитрый взгляд, капюшон |
| 5 | `rogue-m-5.png` | human (dark skin) | ~26 | Бандана, золотой зуб, ухмылка |
| 6 | `rogue-m-6.png` | human | ~38 | Шрам через бровь, седина на висках |
| 7 | `rogue-m-7.png` | half-elf | ~28 | Острые скулы, серьга-кольцо |

### rogue-m-4
```
Halfling male rogue, early 30s. Rounder face proportions, curly brown hair,
quick clever eyes. Mottled dark green-brown hood down on shoulders, leather collar.
Charming half-smirk — talks his way out of trouble.
```

### rogue-m-5
```
Human male rogue, mid 20s, dark brown skin. Red bandana tied low on forehead,
short beard, one gold tooth when mouth slightly open. Dark leather jerkin, ear stud.
Confident street grin — knows every alley.
```

### rogue-m-6
```
Human male rogue, late 30s. Lean weathered face, gray at temples,
diagonal scar through right eyebrow. Hooded dark cloak, plain tunic.
Cold professional eyes — thief past his reckless years.
```

### rogue-m-7
```
Half-elf male rogue, late 20s. Sharp cheekbones, slight pointed ears,
dark hair swept back. Gold hoop earring, dark green cloak, thin scar on chin.
Amused sidelong glance — never fully trusts the viewer.
```

---

## Rogue — female

| ID | File | Раса / тип | Возраст | Суть |
|----|------|------------|---------|------|
| 4 | `rogue-f-4.png` | halfling | ~27 | Кудри, острый нос, озорной взгляд |
| 5 | `rogue-f-5.png` | human | ~24 | Ирокез под капюшоном, тату на шее |
| 6 | `rogue-f-6.png` | human | ~44 | Седина, утончённая воровка |
| 7 | `rogue-f-7.png` | human (east-asian) | ~29 | Две косы, лёгкий боевой грим |

### rogue-f-4
```
Halfling female rogue, late 20s. Curly auburn hair, bright hazel eyes,
slightly upturned nose. Dark hooded cloak, leather straps. Mischievous half-smile.
```

### rogue-f-5
```
Human female rogue, mid 20s. Shaved sides with short mohawk under hood,
thin black snake tattoo on side of neck. Dark eyes, silver stud in nose.
Defiant smirk — alley survivor.
```

### rogue-f-6
```
Human female rogue, mid 40s. Elegant aged face, gray streak in black hair
pulled into a low knot. Fine dark clothing, subtle jewelry. Cool appraising gaze.
Master thief, not a street kid.
```

### rogue-f-7
```
Human female rogue, late 20s, east-asian features. Two tight braids,
faint dark smudge under one eye (disguise makeup). Dark leather collar, hood down.
Focused, athletic calm — scout and infiltrator.
```

---

## Cleric — male

| ID | File | Раса / тип | Возраст | Суть |
|----|------|------------|---------|------|
| 4 | `cleric-m-4.png` | dwarf | ~45 | Седая борода, молот-подвеска |
| 5 | `cleric-m-5.png` | human (dark skin) | ~34 | Тёплые глаза, белая ряса |
| 6 | `cleric-m-6.png` | human | ~36 | Боевой жрец, короткие волосы, шрам |
| 7 | `cleric-m-7.png` | half-orc | ~30 | Мягкое лицо, клыки, солнечный символ |

### cleric-m-4
```
Dwarf male cleric, mid 40s. Salt-and-pepper braided beard, kind deep-set eyes.
Cream robe, red stole, small iron hammer pendant at throat. Weathered hands implied at frame edge.
Gentle strength — healer who has carried the wounded.
```

### cleric-m-5
```
Human male cleric, early 30s, dark brown skin. Short hair, neat beard,
warm brown eyes. Off-white robe, deep red sash, golden sun pendant.
Open compassionate face — faith without preaching.
```

### cleric-m-6
```
Human male battle cleric, mid 30s. Short cropped hair, old scar on cheek,
stubbled jaw. Cream gambeson under red-trimmed vestments, sun pendant.
Stern compassion — prayed and bled in the same week.
```

### cleric-m-7
```
Half-orc male cleric, late 20s. Gray-green skin, small tusks, kind eyes (unexpected softness).
Cream robe, red embroidered shoulder, wooden sun amulet.
Humble faithful gaze — gentle giant of the chapel.
```

---

## Cleric — female

| ID | File | Раса / тип | Возраст | Суть |
|----|------|------------|---------|------|
| 4 | `cleric-f-4.png` | elf | ~38 | Длинные уши, золотой ободок |
| 5 | `cleric-f-5.png` | human | ~41 | Практичная сестра, плотное сложение |
| 6 | `cleric-f-6.png` | human | ~23 | Молодая послушница, надежда и страх |
| 7 | `cleric-f-7.png` | tiefling | ~29 | Малые рога, добрый взгляд |

### cleric-f-4
```
Elf female cleric, late 30s. Pointed ears, serene oval face, golden thin circlet over
pale blond hair. Cream wimple partial, red trim at shoulder, sun pendant.
Quiet radiance — faith as still water.
```

### cleric-f-5
```
Human female cleric, early 40s. Sturdy practical face, brown hair in a tight bun,
no vanity. Thick cream robe, red sash, sun pendant. Calloused hands at frame bottom hint.
Field sister — competent, tired, kind.
```

### cleric-f-6
```
Human female cleric acolyte, early 20s. Young oval face, wide hopeful eyes,
auburn hair under simple cream hood. Plain robe, small sun pendant.
Nervous devotion — first real dungeon ahead.
```

### cleric-f-7
```
Tiefling female cleric, late 20s. Soft lavender-gray skin, small horns,
warm amber eyes. Cream robe with red stole, sun pendant at throat.
Gentle half-smile — mercy chosen, not inherited.
```

---

## Чеклист после генерации

- [ ] 32 файла `*-4.png` … `*-7.png` в `public/sprites/portraits/`
- [ ] Одинаковый фон и свет во всех 32
- [ ] `PORTRAIT_COUNT = 8` в `CharacterCreation.tsx`
- [ ] Проверка в создании персонажа: все 8 слотов грузятся
