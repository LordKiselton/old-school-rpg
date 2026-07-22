# Арт-промпты для vk-rpg

Промпты для генерации всего визуального контента, организованные по типу. Все используют единый стиль — **late-1990s VGA dungeon-crawler** (M&M 4-5, Eye of the Beholder, Wizardry) — с консистентным светом сверху-слева 45° и пиксельными спецификами.

## Что где лежит

| Файл | Что покрывает | Phase BACKLOG |
|---|---|---|
| [portrait-prompt.md](portrait-prompt.md) | Портреты героев + NPC. 8 героев-anchor + 11 NPC-архетипов. | M2 (готово) + E |
| [sprite-prompt.md](sprite-prompt.md) | Спрайты врагов (4 кадра: idle/hit/attack/death). Скелет, гоблин, зомби, kobold, orc, slime, ghost, bandit, rat. | M2 (скелет ✓), D |
| [tile-prompt.md](tile-prompt.md) | Текстуры стен/полов. Stone (✓), city (✓), plank (✓), crypt, wood, cave, ice, sewer. | M1 (stone ✓), D, E |
| [vfx-prompt.md](vfx-prompt.md) | VFX: slash, poof. Spell-проекции: Magic Arrow, Fireball, Lightning, Heal. | G.28, F |
| [items-prompt.md](items-prompt.md) | Иконки инвентаря — оружие, броня, зелья, аксессуары. ~25 штук. | B (sword/axe/потя ✓), будущее |
| [props-prompt.md](props-prompt.md) | Пропсы — двери, сундуки, факелы, алтари, мебель. ~20 штук. | A.1 (campfire ✓), D.13 (chest ✓), D.12, E |
| [wall-decals.md](wall-decals.md) | Настенный декор (wall twins). **Канон ✓** 7 шт. + факел. Wiring TBD. | декор данжа |
| [sound-brief.md](sound-brief.md) / [sound-brief.csv](sound-brief.csv) | Звук: **минимум** для композитора (~32 файла). Полный список — [sound-brief-full.csv](sound-brief-full.csv). | G.29 |

## Что уже готово (актуально на 2026-04-30)

### Враги
- ✅ skeleton: idle, hit, attack, death (4 кадра)

### Портреты
- ✅ 8 anchor-портретов героев (1 на класс×пол): knight-m/f-0, mage-m/f-0, rogue-m/f-0, cleric-m/f-0

### Тайлы
- ✅ wall-stone, floor-stone (dungeon — подключены в код)
- ✅ wall-stone-torch (глиф `*`, свет)
- ✅ **wall-decals канон (2026-07-22):** banner, skull, chains, weapons, shelf, grille, relief — файлы в `tiles/`, **ещё не в коде** (см. [wall-decals.md](wall-decals.md))
- ✅ wall-city, floor-city, floor-plank (есть файлы, **не подключены** — ждут Phase E)

### Props
- ✅ campfire (safe-tile, A.1) — паспорт `prop-campfire.md`
- ✅ chest-closed, chest-open (D.13) — паспорт `prop-chest.md`
- ✅ door-wood-closed + door-monster-closed (D.12) — паспорта `prop-door-wood.md`, `prop-door-monster.md`

### Items
- ✅ sword, axe (оружие, B.5)
- ✅ potion-health, potion-mana (зелья, B.4)
- ✅ scroll (есть файл, **не подключён** — пригодится для Phase F книг заклинаний)

## Очередь генерации (актуальный BACKLOG-приоритет)

### 🔴 P0 — Прямо сейчас (D.11 + G.28)

Перед/параллельно с D.11 — нужны 2 типа врагов и 2 VFX:

- [sprite-prompt.md](sprite-prompt.md) — **Goblin** (4 кадра) + **Zombie** (4 кадра) = **8 PNG**
- [vfx-prompt.md](vfx-prompt.md) — **slash.png** + **poof.png** = **2 PNG**

Без этого комбата надоест на 5-й минуте, а удар не «весит» визуально.

### 🟡 P1 — На подходе к Phase E (город)

Заранее, чтобы при старте Phase E не блокировались на ассетах:

- [portrait-prompt.md](portrait-prompt.md) — 8–10 NPC-портретов (innkeeper, priest, blacksmith, merchant, 4 trainer, guard, villager, beggar)
- [props-prompt.md](props-prompt.md) — `door-wood-closed`, `door-wood-open` (D.12), `torch-wall`, `bones-pile`, `sign-tavern`, `anvil`, `stall`, `lantern-post`
- [items-prompt.md](items-prompt.md) — расширение: `mace`, `dagger`, `bow`, `staff`, `armor-leather`, `armor-helm`, `shield-wood`, `key`, `bread`, `ring`, `gold-pile` — 11 штук
- **Approach-сцены** для Phase E (по ГДД §9.5) — 3 painting в стиле portrait (city-entrance, tavern-entrance, temple-entrance). Промпт-шаблон → дописать в portrait-prompt.md по необходимости

### 🟢 P2 — Phase F (магия)

- [vfx-prompt.md](vfx-prompt.md) — `spell-magic-arrow`, `spell-fireball`, `spell-lightning`, `spell-heal-sparkle` = **4 PNG**
- [items-prompt.md](items-prompt.md) — `book-spell` (книги заклинаний)

### 🟢 P2 — Расширение контента (D.14, D.15, поздний E)

- [tile-prompt.md](tile-prompt.md) — `wall-crypt` + `floor-crypt` (для 2-го уровня данжа D.14), опционально cave / ice
- [sprite-prompt.md](sprite-prompt.md) — `kobold`, `orc`, `slime`, `ghost`, `bandit`, `rat` (4 кадра каждый = 24 PNG для богатого бестиария)
- [props-prompt.md](props-prompt.md) — `door-iron-closed`, `chest-iron-closed`, `barrel`, `crate`, `altar`, `statue-warrior`, `lever-up/down`, `bookshelf`, `cauldron`, `sign-post`

### ⚪ P3 — Полировка (Phase G)

- [portrait-prompt.md](portrait-prompt.md) — вариации героев (3 на класс×пол = 24 дополнительных портрета, по ГДД §4 — 4 на класс минимум)
- UI иконки: gold-coin (заменить unicode ★), heart, mana-drop
- Title screen / logo
- Combat banner art

## Общие правила всех файлов

1. **Один anchor на категорию.** Сначала генерим один — это **stylistic anchor**. Остальные в той же категории прикрепляем anchor как референс с инструкцией «match palette, lighting, brushwork».
2. **1024×1024 → downscale nearest-neighbor.** ChatGPT даёт ~1024 нативно. Финальный размер в проекте меньше (512 для спрайтов, 64-128 для иконок). Скейлим без сглаживания.
3. **Свет сверху-слева 45°.** Везде. Это связывает весь визуал в один мир.
4. **Никакого soft glow, lens flare, bloom, кинематографичности.** Только жёсткий пиксель + дизеринг для тонов. (Соответствует [feedback_vk_rpg_visual_style](../../.claude/projects/...) — память «жёсткий 90s-CRPG»).
5. **Альфа — настоящая.** Если ChatGPT даёт цветной фон вместо прозрачности → перегенерим с инструкцией «alpha channel only outside the figure», или red/green/magenta фон + chroma-key в GIMP.

## Соглашения о наименовании файлов

Сейчас в коде используются короткие имена без префиксов категорий:

```
items/sword.png            ← НЕ weapon-sword.png
items/axe.png
items/potion-health.png    ← potion-* prefix остаётся (категория consumable)
items/potion-mana.png
items/scroll.png
sprites/skeleton-idle.png  ← {enemy}-{state} формат
props/campfire.png
props/chest-closed.png
props/chest-open.png       ← {prop}-{state} для props со стейтами
tiles/wall-stone.png       ← wall-{material} / floor-{material}
tiles/floor-stone.png
tiles/wall-stone-torch.png ← wall twin (свет), глиф *
tiles/wall-stone-banner.png / -skull / -chains / -weapons / -shelf / -grille / -relief
                           ← канон wall-decals (без света), wiring TBD — art/wall-decals.md
portraits/knight-m-0.png   ← {class}-{gender}-{N} для героев
```

При добавлении новых ассетов следуй этой же конвенции — это упрощает код и проще для пайплайна.

## Если ChatGPT соврал про альфу

Известная проблема: «transparent background» в промпте часто игнорируется и ChatGPT возвращает PNG со **сплошным чёрным** фоном. Движок такое не примет (рендер будет квадратом).

В консоли браузера увидишь предупреждение вида:
> [sprites] "/sprites/props/X.png" has an opaque dark background — will render as a square…

**Что делать (60 секунд):**

### Способ 1 — GIMP (рекомендую)

1. Открыть PNG в GIMP
2. `Color → Color to Alpha…`
3. В диалоге кликнуть на пипетку и выбрать чисто-чёрный пиксель из угла фона
4. `OK`
5. `File → Export As…` → перезаписать тот же файл

Это удалит **только тот конкретный оттенок чёрного**, не съест тёмные оттенки в фигуре. Корректнее любого автоматического алгоритма.

### Способ 2 — regenerate в ChatGPT

Перезапустить с явной инструкцией:
> «Output PNG with FULLY TRANSPARENT alpha channel — pixels outside the figure must have alpha = 0, not solid black or any other color. Verify the alpha channel before output.»

Иногда срабатывает с первого раза, иногда со второй-третьей попытки. GIMP-фикс быстрее.

### Способ 3 — онлайн tools

remove.bg / photopea / любой бесплатный keying — готово за минуту.

### Почему не делаем авто-key в движке

Подход «if RGB sum < threshold → alpha = 0» в loader-е выглядит удобно, но:
- Съедает тёмную броню / чёрные волосы / глубокие тени
- Один ассет работает, другой ломается → скрытый бронзовый бубен
- Тюн порогов превращается в вечный stat
- Прячет реальную проблему в пайплайне (плохой ассет)

Лучше fail fast + ручной фикс на источнике. Один раз, навсегда.

## Workflow прикрепления anchor для консистентности

```
[прикрепить anchor PNG]

Generate another <category>-item in the EXACT SAME style as the attached
reference: same palette, same lighting (upper-left 45°), same dithering
pattern, same outline weight, same brushwork.

This new item is: <subject block>
```

Это решает 80% проблем дрейфа стиля между ассетами одной категории.
