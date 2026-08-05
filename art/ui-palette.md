# UI palette — направления (2026-08-05)

Решения игрока:
- Настроение: **магическое** (аметист / аркан + холодный металл)
- UI = **отдельный слой** от коричнево-жёлтого данжа
- Акценты должны быть **читаемыми** и работать для редкости / level-up / статусов
- Допустимо: VGA dither, 1px bevel · **Запрещено:** glassmorphism, blur, soft bloom
- Объём: **полный chrome** (меню, HUD, бой, журнал, тултипы, модалки)

## Проблема сейчас

Панели `#1d1c14` + текст `#c8b88a` + «золото» `#ffd76b` сидят в той же тёплой грязи, что и камень данжа → акцент не читается.

## Семантическая карта (общая для всех вариантов)

| Роль | Где | Правило |
|---|---|---|
| **Primary** | заголовки, активная вкладка, focus, CTA | один яркий «магический» |
| **Metal** | рамки, bevel, иконки chrome | холодный серебристый / сталь |
| **Body text** | основной текст | светлый холодный (не хаки) |
| **Muted** | подписи, disabled | приглушённый холодный серо-синий |
| **Gold** | валюта, XP, level-up flash | чистое золото (не оливковое) |
| **HP / heal** | бары, хил | изумруд |
| **Mana** | бары, каст | сапфир / циан |
| **Danger** | wipe, крит врага, trap | багрянец (отсылка к колдуну) |
| **Rarity** | common→unique | нейтраль → металл → сапфир → аметист → золото |

---

## Вариант A — «Arcane Steel» ✅ **выбран / внедрён** (2026-08-05)

Холодный уголь + сталь + аметист. Максимальный контраст с данжем.
Токены в `src/styles.css` `:root`; legacy `--accent-gold*` → `--accent*`.

| Token | Hex | Use |
|---|---|---|
| `--ui-bg` | `#0e1018` | фон панелей |
| `--ui-bg-raised` | `#161a26` | вкладки, карточки |
| `--ui-border` | `#3a4258` | рамка |
| `--ui-bevel-hi` | `#7a849c` | верх bevel |
| `--ui-bevel-lo` | `#1a1e2a` | низ bevel |
| `--ui-text` | `#e4e8f2` | основной текст |
| `--ui-muted` | `#8b93a8` | вторичный |
| `--accent` | `#b58cff` | primary (аметист) |
| `--accent-bright` | `#d4b8ff` | hover / title |
| `--accent-dim` | `#6e4fa8` | inset / inactive |
| `--metal` | `#c5cedd` | chrome / icons |
| `--gold` | `#f0c14a` | золото / XP |
| `--hp` | `#3ecf8e` | HP |
| `--mana` | `#5eb0ff` | mana |
| `--danger` | `#e06070` | wipe / alert |

**Вайб:** M&M spellbook + HoMM2 UI, но холоднее. Пиксель-bevel читается.

## Вариант B — «Moon Sanctum»

Глубже индиго, акцент ближе к сапфиру; аметист — только rarity/unique.

| Token | Hex |
|---|---|
| `--ui-bg` | `#0c1220` |
| `--ui-bg-raised` | `#141c30` |
| `--ui-border` | `#3d4a6a` |
| `--ui-text` | `#e8eef8` |
| `--ui-muted` | `#7e8aa8` |
| `--accent` | `#6eb6ff` |
| `--accent-bright` | `#a8d4ff` |
| `--gold` | `#f2c85a` |
| `--hp` | `#4ad9a0` |
| `--mana` | `#7ec8ff` |
| `--danger` | `#e07080` |
| `--arcane` | `#c49bff` (rarity unique / spell) |

**Вайб:** ночной храм / карта мага. Очень читаемо; чуть «чище», меньше «колдун».

## Вариант C — «Crimson Arcana»

Тёмный фиолетово-угольный + багровый акцент (перекличка с боссом), сталь на рамках.

| Token | Hex |
|---|---|
| `--ui-bg` | `#120e14` |
| `--ui-bg-raised` | `#1c151c` |
| `--ui-border` | `#4a3848` |
| `--ui-text` | `#f0e8ef` |
| `--ui-muted` | `#9a8896` |
| `--accent` | `#e07090` |
| `--accent-bright` | `#ff9bb0` |
| `--metal` | `#b8b0c0` |
| `--gold` | `#f0c14a` |
| `--hp` | `#3ecf8e` |
| `--mana` | `#9b7aff` |
| `--danger` | `#ff5060` |

**Вайб:** драматичнее, ближе к Багровому колдуну. Риск: UI и «опасность» смешиваются — CTA и wipe близки по цвету.

## Вариант D — «Emerald Reliquary»

Холодный уголь + изумрудный акцент (реже в fantasy UI, сильный контраст к коричневому данжу).

| Token | Hex |
|---|---|
| `--ui-bg` | `#0c1210` |
| `--ui-bg-raised` | `#141c18` |
| `--ui-border` | `#3a4a42` |
| `--ui-text` | `#e6f0ea` |
| `--ui-muted` | `#849690` |
| `--accent` | `#4ecf9a` |
| `--accent-bright` | `#8aefc4` |
| `--gold` | `#f0c14a` |
| `--mana` | `#6eb6ff` |
| `--danger` | `#e06070` |
| `--arcane` | `#b58cff` |

**Вайб:** реликварий / природа-магия. HP и accent конкурируют — нужно развести яркость.

---

## Рarity remap (предложение под A)

| Rarity | Сейчас (ощущение) | Новое |
|---|---|---|
| common | серый | `#9aa3b5` |
| fine | зеленоватый | `#6ecf9a` |
| rare | синий | `#5eb0ff` |
| unique | фиолет / золото | `#b58cff` → `#f0c14a` для legendary later |

## Old-school chrome (для любого варианта)

```
panel border:
  outer 2px metal mid
  inner 1px bevel-hi (top/left)
  inner 1px bevel-lo (bottom/right)
title underline: 2px accent dither strip (checker 2×2)
active tab: raised bg + accent bottom bar (no glow)
```

Нет blur, нет soft shadow stacks, нет glass.

## Статус

Интерактивный превью (как шрифты): [`/ui-palette-preview.html`](../public/ui-palette-preview.html)

Ожидает выбор направления → CSS `:root` tokens + полный chrome pass.
