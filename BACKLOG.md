# vk-rpg — приоритизированный backlog

> Кор-фичи в порядке приоритета. Living-world мета **отложена** —
> вернёмся при подходе к M3, см. [GDD §9](./GDD.md).
>
> Эстимейты грубые, в часах работы. **art:** = требует генерации
> ассетов пользователем (пользуйся сохранёнными промптами в `art/`).

> **Реалистичный референс scope: Legend of Grimrock 1** (4 чел × 2 года =
> ~8 человеко-лет, ~30 монстров, 30 заклинаний, 100 предметов, 14 этажей,
> 10–15 часов). Не M&M Xeen (10 чел × 3 года, недостижимо), не Daggerfall
> (другая парадигма). Реалистичный потолок full release ≈ 60–80% от
> Grimrock 1.

## 🎯 Формула проекта (зафиксировано 2026-05-01)

```
vk-rpg = M&M по душе  +  Grimrock по scope  +  Skyrim по живости мира
       + современные QoL (journal / autosave / hover-info / smooth curve)
```

Главный differentiator — **living world** (см. GDD §9). M&M статичен между
визитами, Grimrock не имеет мира, Pillars/Pathfinder события authored
крупные, Wartales через popups. **Никто не делает living world в pixel-art
first-person CRPG жанре** — наш hook для streamer'ов и press.

## 🎯 Bucket-приоритизация (читать перед началом сессии)

- 🟢 **A — Понятно + без генерации (~22 сессии)** — можем делать прямо сейчас:
  Game-clock · F.26 +6 заклинаний · F.27 spell books · D.13 ловушки/замки ·
  D.14 лестницы+2-й этаж · E.18 таверна · E.21 храм (после решения цены) ·
  G.32 settings · G.31 EN · world-state persistence
- 🟡 **B — Понятно + нужна генерация (~10 сессий + генерация)** — ждут ассеты:
  sky 4:1 · D.11 +2 врагов (goblin/zombie) · 2-й биом (cave/crypt) ·
  time-of-day skybox · G.29 sound · G.30 портреты ×24
- 🟠 **C — Нужны ответы + без генерации (~15 сессий после Q&A)** — блокированы решениями:
  C.10 non-combat скиллы · E.22 quest система · E.23 main quest нарратив ·
  E.20 магазины · E.19 trainers · D.15 procedural · D.12 keys+locks ·
  E.17 NPC dialogue · G.33 VK Play SDK · цена воскрешения · retreat · level desync
- 🔴 **D — Нужны ответы + генерация (~15 сессий)** — самые долгие:
  Final boss · E.16 town illustration · NPC спрайты · Quest items уникальные · **overworld map illustration (H.1)**
- 🟦 **Tier-1 Modern QoL (~5-7 сессий)** — must-have для коммерческой жизнеспособности (GDD §17):
  Hybrid save (quit-save + hard-save, GDD §8) · Quest journal · Hover-info на враге · Smooth difficulty (внутри balance-pass)
- 🗺 **Phase H Strategic Layer (~14-19 сессий)** — overworld map + node system + transitions + dynamic events (GDD §8.5):
  H.1 map UI · H.2 node system · H.3 transitions · H.4 fog of war · H.5 event icons · H.6 encounter-maps
- ⚔ **Combat Expansion (~10-15 сессий)** — status effects + elemental system + multi-attack AI (внутри Phase F расширения, GDD §5):
  F.28 status effects (5+ MVP) · F.29 elemental damage types + resistances · F.30 enemy multi-attack patterns
- 🎨 **Phase J UI Consistency Pass (~7-12 сессий)** — дисциплинарный pass перед релизом (GDD §10):
  J.1 design system · J.2 refactor экранов · J.3 animations · J.4 accessibility
- 🌟 **Phase I Endgame Content (~30-37 сессий, ПОСЛЕ ДЕМО)** — level cap 20 + 5 super-dungeons + Tier-5 legendary loot + True Ending (GDD §17):
  I.1 level cap · I.2 legendary tier · I.3-7 super-dungeons (Lich/Balor/Frost Giant/Mind Flayer/True Beholder) · I.8 True Ending

**🚨 Стратегические решения pending:**
1. **D.16 Puzzle Infrastructure** — добавляем пазлы à la Grimrock или остаёмся pure tactical-combat. Cost 10-12 сессий. Решить ДО Phase E
2. **Main quest нарратив** — кто антагонист, цель партии, 3-5 миссий? Блокирует E.22/E.23, Final Boss, NPC дизайн, Quest items
3. **C.10 Non-combat skill formula** — какие 4 скилла, формула dice-roll

## Phase A — Закрыть базовый цикл (БЛОКЕРЫ)

Без этого нельзя адекватно тестировать ничего: каждый wipe = restart всего.

| # | Фича | Часы | Зависит от |
|---|---|---|---|
| 1 | **Костёр / safe-tile** — наступил → HP/мана полные | 1–2 | — |
| 2 | **Save / Load в localStorage** — кнопка «Сохранить» в меню + auto-load на старте | 3–4 | — |
| 3 | **Лут: золото** — враги дропают, есть счётчик золота в HUD | 2–3 | — |

## Phase B — Инвентарь и шмот

Создаёт мотивацию **зачем убивать врагов**, кроме XP.

| # | Фича | Часы | Зависит от |
|---|---|---|---|
| 4 | **Inventory data + UI экран** — list предметов, открытие на `I` | 5–7 | A.3 |
| 5 | **Equipment slots** — оружие/броня/щит/аксессуар × 4 героя | 3–4 | B.4 |
| 6 | **Stat effects от шмота** — `ATK_total = baseAtk + str/4 + weapon.atk` итд | 2–3 | B.5 |
| 7 | **Лут: предметы из врагов** — drop tables с шансами, иконки | 4–5 | B.6, **art:** иконки |

## Phase C — Прогрессия

| # | Фича | Часы | Зависит от |
|---|---|---|---|
| 8 | **XP формула + накопление** — за бой, исследование, квесты | 1–2 | — |
| 9 | **Level-up механика** — рост HP/mana/atk + увеличение атрибутов | 2–3 | C.8 |
| 10 | **Non-combat скиллы** — Athletics/Lore/Lockpicking/Healing | 3–4 | — |

## Phase D — Ширина контента

| # | Фича | Часы | Зависит от |
|---|---|---|---|
| 11 | **2 новых типа врагов** — каждый с **3 атаками** (default + special1 + special2) и AI-логикой выбора. Без этого враги «swing-swing-swing» однообразны | 5–7 | **art:** 2× по 4 спрайта, требует elemental system из Phase F |
| 12 | **Двери + ключи / замки** — gate-механика | 2–3 | C.10 (Lockpicking осмыслен) |
| 13 | **Сундуки** — лут + ловушки | 2–3 | D.12 |
| 14 | **Лестницы + 2-й уровень данжа** — переход вниз, новый тайлсет | 4–5 | A (recovery), **art:** 2-й тайлсет |
| 15 | **Procedural dungeon generator** — алгоритм + ручные «боссовые» этажи | 6–8 | D.14 |
| 16 | **🚨 PROPOSED: Puzzle Infrastructure** — pressure plates / levers / hidden walls / item-on-pedestal / tile-trigger system + 3–5 пазлов в финальном данже | 10–12 | D.14, **решение pending** |

> **D.16 контекст:** Grimrock 1 — наш realistic reference — построил
> карьеру на пазлах (40% контента). Без них мы «маленький M&M» (combat-only).
> С ними мы «маленький Grimrock» — позиционируемся сильнее. Базовая инфра
> = 5–7 сессий, 3–5 пазлов = 3–5 сессий. **Решение пользователя ещё не
> принято** — добавляем или нет. Решить ДО планирования Phase E.

## Phase E — Город (M3 в ГДД) **— переработано под Town Screen архитектуру (GDD §8.5)**

Большой блок. Закрывает loop полностью.

**Архитектурное изменение (2026-05-01):** «Карта города» больше не
walkable first-person локация. Город = **painted full-screen
illustration с click-zones** (Heroes 3 / King's Bounty / Darkest
Dungeon style). См. GDD §8.5 «Архитектура мира — три режима».

| # | Фича | Часы | Зависит от |
|---|---|---|---|
| 16 | **Town Screen UI** — painted illustration + click-zones (tavern/smith/temple/trainer/houses/exit), переключение зон, integration с NPC system | 4–5 | **art:** town illustration + zone icons |
| 17 | **NPC dialog system** — список NPC в зоне, dialog tree UI, condition flags | 4–5 | — |
| 18 | **Таверна** — sleep → save + restore HP/mana, rumors-board, recruit | 2 | A.1, A.2, E.16, E.17 |
| 19 | **Тренеры классов** — XP → level (через NPC за деньги) | 3 | C.8, E.17 |
| 20 | **Магазины** — оружие/броня/зелья за золото | 4 | B, E.17 |
| 21 | **Храм** — воскрешение мёртвых героев | 2 | E.17 |
| 22 | **Quest система** — objective, journal с active highlight, reward | 5–7 | E.17 + Tier-1 Q2 |
| 23 | **1 главная квест-ветка** — 3–5 миссий | 5–7 | E.22, **D — нарратив pending** |

## Phase H — Strategic Layer (Overworld Map) **— новая фаза (2026-05-01)**

Под архитектурное решение «три режима мира» (GDD §8.5). Глобальная карта
региона как hub: с неё игрок попадает в города (E) и данжи (D). Walkable
overworld отбракован — карта top-down рисованная pixel-art.

| # | Фича | Часы | Зависит от |
|---|---|---|---|
| H.1 | **Overworld map illustration + UI** — painted pixel-art карта региона + canvas-overlay для интерактивных элементов | 3–4 | **art:** карта региона |
| H.2 | **Map node system** — types: town / dungeon / encounter / special / event-icon; state per node (visited, available, revealed, etc.) | 2–3 | H.1 |
| H.3 | **Map → location transition** — клик в node → переход в town screen / dungeon / encounter map + time-cost N часов advance | 2 | H.2, E.16, D-data |
| H.4 | **Fog of war + revelation** — node-ы скрыты до рассказа в диалоге / quest unlock / random discovery | 2 | H.2, E.17, E.22 |
| H.5 | **Dynamic event icons на карте** — раиды, угрозы с countdown; пульсирующие индикаторы; интеграция с GDD §9 living world | 3–4 | H.2, §9-living-world MVP |
| H.6 | **Encounter-map type** — короткие (4-6 tile) outdoor first-person сцены, используют raycaster + outdoor биом. На node-ах между городами | 2–3 | H.3, m2-overworld биом готов ✅ |

**Phase H total: ~14-19 сессий.** Сильно облегчает Phase E (town
screen быстрее walkable city) и упраздняет walkable overworld полностью.

> **Что отменено / меняется:**
> - ❌ m2-overworld walkable map в текущем виде — становится node на global map (если в её локации должна быть encounter — это encounter-map type, см. H.6)
> - ❌ Wall-topper для outdoor — encounter-maps короткие, дальний горизонт не нужен; архитектура остаётся в коде на случай возврата
> - ❌ Walking simulation между городами — instant teleport с time-cost
> - ✅ Outdoor биом-ассеты (grass tiles, skybox) — **используются в Phase H.6 encounter-maps**

## Phase F — Магия, заклинания и Combat Expansion

GDD M4. Включает мага и жреца в боевую систему **+ статусные эффекты + стихии**.

| # | Фича | Часы | Зависит от |
|---|---|---|---|
| 24 | **Spellbook UI** — список заклинаний у мага/жреца | 3 | B.4 |
| 25 | **Cast действие в бою** — отдельная кнопка вместо disabled | 2 | F.24 |
| 26 | **10–15 заклинаний** — Magic Arrow, Heal, Light, итд | 6–8 | F.25 |
| 27 | **Изучение из книг** — лут-предмет «Книга заклинания» | 2 | F.26 |
| 28 | **🌶 Status Effects система** — StatusEffect data model + tick logic + 5 базовых эффектов (poison/burn/freeze/stun/sleep) + UI icons на портретах + combat-log integration | 4–6 | F.25 |
| 29 | **🔥 Elemental damage types** — DamageType enum (Physical/Fire/Cold/Lightning/Poison/Holy/Dark/Arcane) + per-enemy resistance profile + per-spell+per-weapon damage type + UI feedback («уязвим к огню!» / «сопротивление!»). Hover-info на враге показывает known resistances | 3–5 | F.26, F.28 |
| 30 | **⚔ Enemy AI: multi-attack patterns** — каждый враг имеет 2-3 атаки (default / special / heavy-cooldown), AI выбирает по контексту. Расширяется на всех существующих и новых врагов | 2–3 | F.28, F.29 |

**Phase F total: ~22-29 сессий** (раньше было 13-15 без combat expansion).
Это значительное расширение, **но это то что превращает «swing-swing-swing» в тактический бой**.

> **MVP границы для демо:** F.28 — 5 статусных эффектов (минимум). F.29 — full
> elemental system обязательна. F.30 — все 8 demo-монстров получают 2-3 атаки
> минимум. Расширение до 12 статусов и более сложных AI — full release.

## Phase G — Полировка и шипинг

| # | Фича | Часы | Зависит от |
|---|---|---|---|
| 28 | **VFX Phase B** — slash overlay при ударе + poof при смерти | 2–3 | **art:** slash, poof |
| 29 | **Звук + музыка** — ambient тема + sfx ударов/каста/шагов | 6–10 | поиск ассетов или генерация |
| 30 | **Расширение портретов до 32** — 4 на класс×пол | по мере поступления | **art:** 24 портрета |
| 31 | **EN локализация** — все строки в i18n | 3–4 | финализация копи |
| 32 | **Settings + меню паузы** — громкость, фуллскрин, выход | 2–3 | — |
| 33 | **VK Play SDK** — research + integration | 5–10 | — |
| 34 | **Балансировка через playtest** — 5–10 сессий с друзьями + правки | непрерывно | — |

## Phase I — Endgame Content (full release only) **— новая фаза (2026-05-01)**

После завершения main quest (level ~15) открываются опциональные
super-dungeons. Эндгейм-структура для long-tail engagement,
build-optimization, true ending. См. GDD §17 «Кривая уровней и эндгейм».

**НЕ для демо.** Демо заканчивается на m1 demo-boss (level 4-6).
Phase I — после publishable release, как content update или часть
полного релиза.

| # | Фича | Часы | Зависит от |
|---|---|---|---|
| I.1 | **Level cap = 20 + endgame XP curve** — XP-таблица 1-20, балансовая калибровка от main quest до endgame | 1–2 | C.9 |
| I.2 | **Tier 5 legendary loot** — пятая редкость поверх common/fine/rare/unique; named artifact items с build-defining механиками | 3–4 | B+ Loot expansion |
| I.3 | **Super-dungeon #1 «Костяная Цитадель»** — 3-4 этажа, Lich super-boss, 2 named uniques | 4–5 | I.1, I.2 |
| I.4 | **Super-dungeon #2 «Кратер Демона»** — 3-4 этажа, Balor super-boss, 1 legendary | 4–5 | I.1, I.2 |
| I.5 | **Super-dungeon #3 «Ледяной Шпиль»** — 3-4 этажа, Frost Giant Lord, unique class-spell unlock | 4–5 | I.1, I.2 |
| I.6 | **Super-dungeon #4 «Бездна»** — cosmic horror, Mind Flayer Elder, secret class trait | 4–5 | I.1, I.2 |
| I.7 | **Super-dungeon #5 «Пирамида Тысячи Глаз»** — true final, True Beholder, unlocks True Ending | 5–6 | I.1, I.2, I.3-6 |
| I.8 | **True Ending cinematic + outro** — разблокируется при clear 3+ super-dungeons | 2–3 | I.3-7 |

**Phase I total: ~30-37 сессий** (full release only).

> **Phase I — НЕ для демо.** Демо нацелено на «1 час до уровня 4-6,
> заканчивается m1 demo-boss». Endgame появляется только в full release
> или как post-demo content drop. Контентные цели full release:
> 25-30 monsters + 5 super-bosses, 30-40 spells, 60-80 items + 12-15
> uniques + 5-8 legendaries.

## Phase J — UI Consistency Pass **— новая фаза (2026-05-01)**

После того как все механики добавлены (Phase A-H закрыты, все экраны
существуют — inventory / sheet / spells / combat / town / map / journal /
settings), требуется **дисциплинарный pass** свести разрозненный UI к
единой дизайн-системе. Без этого финальный продукт ощущается как
«дев-сборка», а не «production-ready indie».

Делается **в конце разработки демо**, ПЕРЕД Phase G полишингом и
balance-pass. См. GDD §10.

| # | Фича | Часы | Зависит от |
|---|---|---|---|
| J.1 | **Design System definition** — палитра (5-7 цветов), типографика (3 шрифта/размера), spacing scale, button styles, modal patterns, iconography | 2–3 | все UI экраны существуют |
| J.2 | **Refactor существующих экранов под Design System** — StartMenu / Inventory / Sheet / Spells / Combat / DoorPrompt / GoldHud / LootToast / PartyHud / Journal / Town Screen / Map UI / Settings | 3–5 | J.1 |
| J.3 | **Animations + micro-interactions pass** — унифицированные hover/active/transition feedback, click-sounds (минимум), focus states | 1–2 | J.2 |
| J.4 | **Accessibility additions** — font size scaling, colorblind options (palette toggle), key remap | 1–2 | J.2 |

**Phase J total: ~7-12 сессий.**

> **Зачем это критично:** modern игроки судят UI первыми 5 минутами.
> Refund risk высокий без consistency. Steam Next Fest top-pick требует
> visible polish. Streamers замечают UI глюки и упоминают их в обзорах.
> Без UI pass — не попадаем в commercial-viability threshold.

## Phase QoL — Modern Game Design wins (Tier 1, must-have)

Без этих 4 пунктов современный игрок воспринимает retro-эстетику как
«дев не умеет в QoL», а не как «олдскул». Критично для VK Play / Steam
коммерческой жизнеспособности. См. GDD §17 «Modern GD wins».

| # | Фича | Часы | Зависит от |
|---|---|---|---|
| Q1 | **Hybrid save: Quit-save + Hard-save** — Esc → «Save & Quit» пишет session-save (загружается одноразово, не reload-slot); костёр/таверна пишут hard-save (checkpoint). Wipe = revert to hard-save + штраф (без save-scumming). Casual Mode toggle в Settings опц. См. GDD §8 | 2–3 | A.2 (save infra) |
| Q2 | **Quest journal с active highlight** — список objectives, current focus highlighted, tracker в HUD | 2–3 | E.22 quest system |
| Q3 | **Hover-info на враге в бою** — HP-bar + статусы под спрайтом цели | 1 | — |
| Q4 | **Smooth difficulty curve** — никогда не упереться в стену, всегда есть «следующая возможность» | непрерывно | внутри balance-pass |

Tier-2 QoL (после демо или поздний полиш): dialogue choices с personality,
environmental storytelling, dynamic music, bestiary, achievements, tutorial
via doing — см. GDD §17.

## Phase Z — Отложено

- **Living-world мета** — schedules NPC, dynamic events, persistent player consequences. Архитектурный набросок есть в [GDD §9](./GDD.md). Возвращаемся при M3.
- **Расы партии** — добавляются после демо.
- **Школы магии** — после демо, когда обкатаем базовую магию.
- **Стрелковая атака для back-row** — когда заведём ряды партии.
- **Multiplayer / coop** — никогда.

---

## Ключевые наблюдения

- **Phase A — БЛОКЕРЫ.** Делаем первыми. ~6–9 часов суммарно. Без них дальнейшие тесты болезненны.
- **B + C** распараллеливаются — пока генерится арт под D, можно делать инвентарь и прогрессию.
- **D и E** имеют **зависимость от арта** (тайлсет города, новые враги, иконки предметов). Можно начать генерацию заранее.
- **F (магия)** — отложить до окончания базового цикла A+B+C+E. Раньше — преждевременно балансить.
- **G (полировка)** — последняя миля. **Звук критичен** перед public-релизом, без него retro-CRPG ощущается пустым.

## Реалистичный календарь (пересмотрено 2026-05-01 после vs-Grimrock анализа)

| Фаза | Сессий | Статус |
|---|---|---|
| **Phase A** (костёр + save + золото) | 1–2 | ✅ closed |
| **Phase B** (инвентарь + шмот + лут) | 5–7 | ✅ closed |
| **Phase C.8/9** (XP + level-up) | 2 | ✅ closed |
| **Phase F MVP** (4 заклинания + cast UI) | 3 | ✅ closed |
| **Phase D.12** (двери + transition между картами) | 2 | ✅ closed |
| **Биом-арх + skybox** (день 2) | 1 | ✅ closed |
| **Done to date** | **~14 сессий** | ✅ |
| Phase D.11 (+2 врагов) + sky 4:1 | 3 | 🟡 готово к работе |
| Phase A overflow: game-clock + F.26 расширение + D.13/14/15 + world-state | 12–15 | 🟢 ready |
| **Phase D.16 Puzzles** (если decided yes) | 10–12 | 🚨 pending decision |
| Phase E (town screen + NPC + dialog + quest + main branch) — **облегчён town-screen архитектурой** | 14–20 | 🟠 нужны ответы |
| **🗺 Phase H Strategic Layer** (overworld map + nodes + transitions + events) — **новая фаза** | 14–19 | mix |
| Phase F расширение (10 spells + books) | 4 | 🟢 ready |
| **⚔ Combat Expansion** (F.28 status effects + F.29 elemental + F.30 enemy multi-attacks) — **новое расширение Phase F** | 10–15 | 🟢 ready |
| **🟦 Tier-1 Modern QoL** (hybrid save + journal + hover-info) | 5–7 | embedded в фазы |
| **🎨 Phase J UI Consistency Pass** (design system + refactor + animations + accessibility) — **новая фаза** | 7–12 | в конце разработки демо |
| Phase G (VFX polish + sound + EN + settings + VK Play SDK) | 12–18 | mix |
| **Balance pass** (2–3-этажное финальное подземелье + smooth curve) | 8–15 | в конце |
| **Final boss demo** (дизайн + спрайты + бой главного main quest босса) | 5–8 | 🔴 |
| **Итого до qualified-демо** | **~85–120 сессий** | (20-35 → 60-80 → 65-87 → 70-95 → теперь 85-120) |
| **🌟 Phase I Endgame (full release after demo)** | **+30-37 сессий** | post-demo content (5 super-dungeons + Tier-5 legendaries + True Ending) |
| **Full Release Total** | **~115-160 сессий** | demo + endgame |

Эволюция оценки:
- **20–35** (первая, апрель) — недооценивала Phase E (был «6–10», на деле 18–25), balance pass не выделялся
- **60–80** (после vs-Grimrock анализа) — добавили balance pass 8–15, потенциальный D.16 puzzles 10–12, final boss 5–8
- **65–87** (после рефрейминга формулы) — добавили Tier-1 Modern QoL ~5 сессий
- **70–95** (2026-05-01, после World Architecture decision) — Phase E облегчён (-4 сессии) town-screen архитектурой, но добавлен Phase H Strategic Layer (+14-19 сессий)
- **85–120** (2026-05-01, после Combat Expansion + Phase J UI Consistency) — Combat Expansion (+10-15 сессий: status effects + elemental + multi-attack AI) превращает «swing-swing-swing» в тактический бой. Phase J UI Consistency Pass (+7-12 сессий) — дисциплинарный рефакторинг под единую дизайн-систему перед релизом. Без этих двух блоков — не попадаем в commercial-viability threshold

Текущая оценка реалистична и сравнима с Grimrock 1 (4 человека × 2 года =
~8 человеко-лет; у нас 1×2 года + AI-pipeline ускоряет арт ×3-4 +
modular архитектура).

## Принципы

- **Любая новая combat-полировка откладывается** до закрытия базового цикла A+B+C.
- **Каждая фаза = playtest opportunity.** После A — попробовать с другом 1–2 боя. После C — с прогрессией. После E — целиковый цикл.
- **Не добавлять зависимости до завершения предыдущей фазы.** Соблазн «начать второе подземелье» до сейва — путь к багам.
- **Скоуп всегда меньше, чем кажется.** Каждый пункт расширяй внутри (балансы, edge-cases) — это выплёскивает таблицу часов в полтора раза.

---

## Текущий статус

> **СВОДКА на 2026-06-15.** Стратегический фокус сместился с overworld/города
> на **полный вертикальный срез вокруг первого подземелья**. Подробные
> исторические записи ниже (до 2026-05-01) сохранены; этот блок — актуальная
> картина. Полный текущий лог разработки — в memory `project_state.md`.

### Сессии 2026-06-14/15 — крупные вехи (НЕ в старом роадмапе)

- ✅ **Полный RPG-редизайн (расширение Phase B/C)** — роли статов (STR/INT/DEX/CON/FAITH, LUCK убран, FAITH добавлен), руки `leftHand`/`rightHand` вместо weapon/shield, двуручка + дуал-вилд (плут = 2 атаки), фокусы кастеров (staff/wand/tome со spellPower), классовые combat-правила, Diablo-инвентарь (`inventory-v3`) с hover-тултипом-сравнением (дельты атака/защита/резист/HP/мана), ~25 предметов под классы, динамические `attrBonus` → effective-статы → HP/мана (`recomputeMaxes`). Миграция старых сейвов (`migrateEquipment`).
- ✅ **C.10 (частично) Классовые скиллы** — формула d20+стат vs DC (`data/skills.ts`). **Плут: замки и ловушки на сундуках** готов: глифы L (locked→fine), T (locked+trapped→fine); клик-взаимодействие; взлом — один шанс (провал ломает замок навсегда); фамбл на траплёном → ловушка; `springTrap` через единый `damageHero`. Рыцарь/маг/жрец-скиллы + locked doors — не сделано.
- ✅ **D.13 полный (ЗАКРЫТ блокер)** — замки + ловушки + обезвреживание + тиры лута сундуков (common/fine/great, боссовый глиф X).
- ✅ **Полное первое подземелье m1-test 30×26** — крипта, ветвление+ворота, узкие коридоры со скелетами, зал с колоннами, неквадратные комнаты, охраняемые сундуки, боссовая арена (голем + 2 стража в чокпоинте у колонн, великий сундук за ними). Связность через flood-fill.
- ✅ **Движок квестов (Phase E частично)** — `data/quests.ts` (QuestDef main/side, stages, reward, lore), state quests/trackedQuestId, start/advance/complete/fail, журнал [J], `QuestTracker`-виджет, тосты. 1 main (Железное сердце) + 1 side (Ловушечный тайник). Город/NPC/диалоги — нет.
- ✅ **Боевой UI переработан** — HP-бары врагов над головой, клик-таргет (радиус 1), силуэт-обводка при наведении, иконки действий, **«Прикрыть союзника»** (танк перехватывает удары, `guarding`), **единый конвейер урона** `damageHero` (бой + ловушки, числа/виньетка/KO работают и вне боя).
- ✅ **Флоу поражения** — модалка вайпа → [Загрузить сейв] / [Главное меню] (`returnToMenu`), сейв на диске не трогается.
- ✅ **UI-оболочка** — навбар (низ, dungeon), меню настроек (Продолжить/Главное меню/Загрузить/Настройки/Управление), крупные шрифты (×2 проходом), очередь тостов (max 3, подавляется в бою), использование расходников с окном подтверждения + VFX, стабильная высота слотов, 2-колоночное создание партии.
- ✅ **Карта** — LOS-вскрытие миникарты (только виденные враги), оконная миникарта (радиус 6) + полная карта по [M] как вкладка единого окна (фикс-размер, не растёт с данжем).
- ✅ **Экран загрузки** — `engine/assets.ts` прелоадит все текстуры с прогрессом, `LoadingScreen` (лоадбар) до готовности; **магический фон частиц** в меню/загрузке (`MenuBackdrop`, чёткие пиксельные потоки, аддитив).
- ✅ **VFX/свет** — динамический свет (костёр + вспышки заклинаний world-flash), world-space пыль, тинт спрайтов врагов по альфе, 3D-перспективный полёт снарядов + уникальные импакты, читаемые слеши ближнего боя.
- ✅ **Баланс-проход №1** — тюн под партию 4 класса L1 (умеренная сложность): стартовый набор (его не было!), скелет/голем перебалансированы, мана мага, ловушки, тиры сундуков, расстановка врагов-стражей. Детали в memory `project_state.md`.
- 📋 **Переносимость** — оценено (web→exe/apk через Tauri/Capacitor; ядро портируемо; Godot ближе Unity). Рефактор ядра из `state.ts` — осознанно ОТЛОЖЕН.

### Сессия 2026-06-15 (вечер) — живые враги и фид боя
- ✅ **Баланс-симулятор** (`npm run sim`) — headless Монте-Карло на РЕАЛЬНЫХ модулях + карте; эталонная партия (`data/reference-party.ts`, кнопка «Рекомендованная партия»); метрики/вердикты; учитывает уровни, **лут** (берёт лучшее из сундука), **cap на 3 цели**, **матрицу ошибок игрока** (идеал/опытный/обычный/слабый). ИИ оптимальный → числа = «пол» сложности.
- ✅ **Баланс-проход №2/№3** — меньше промахов (HIT_BASE 10→7; промахи героев 35%→8%), HP героев −30%, урон врагов вверх, **точность врагов** (`accuracy`, промахи врагов 45%→25%), больше групп на карте, тиры сундуков. Профиль: босс-климакс, вайп редок (обычный игрок ~3.5%).
- ✅ **Агро + преследование** — `EnemyDef.vision/moveEvery`; враги видят (LOS) → охотятся, шагают по BFS к партии; голем через ход. **Без анимаций ходьбы** (дискретный слайд позиции + рост спрайта). Радиус подтягивания 4 кл.
- ✅ **Строй в глубину** — задние ряды видимы (`computeStagingTiles`), вход в бой слайдом из реальных позиций, подкрепления подъезжают вперёд. **Сторонне-корректное** назначение слотов (левый враг→левый слот). Дальние враги в бою видны для масштаба.
- ✅ **Чистый вход в бой** — отложенный старт (`pendingEngage`, срабатывает по завершении шага партии → игрок видит, как вошёл); шаг преследования и завязка не в один ход (нет «залетел не доделав»).
- ✅ **LOS-преграда** — стена жёстко блокирует видимость на диагонали (нет боя/агро сквозь угол/стену).
- ✅ **Фейд пропсов в бою** — близкие к партии костры/сундуки гаснут (нет наложения врага), дальние видны для антуража.
- ✅ **Инициатива d20+DEX + засада** — бросок инициативы (вариативность); перехват со спины → враги +6 иниц., баннер «ЗАСАДА!». Награда за внимательность, срастается с охотой.
- 💡 **Отложено на подумать:** ход подкреплений ВНУТРИ боя (дальние вступают по мере гибели передних); «пропущенное возвращается» (скип → подкрепление к боссу).

### Сессия 2026-06-15 (продолжение) — бой, свет, меню, широкоэкран, UI
- ✅ **Спец-атаки голема + стан** — РАЗМАХ (AoE по всем, ~35% ходов) + ОГЛУШАЮЩИЙ УДАР (~15%, шанс стана); `Character.stunned` (оглушённый пропускает ход). Босс стал настоящим климаксом. Смоделировано в симуляторе.
- ✅ **Крит-рефактор** — был `d4===4` = 25% на КАЖДЫЙ удар (и у врагов!); теперь отдельный бросок от шанса крита (DEX-based ~8-10%). Снизило общую сложность, выровняло в умеренную.
- ✅ **Боевые статы в листе героя** — Шанс крита %, Уклонение %, Инициатива (от эфф. DEX) с тултипами.
- ✅ **Рандомизация целей** — враги не дог-пайлят жреца (взвешенный рандом: раненые чаще, но не детерминированно).
- ✅ **Факелы на стенах** — глиф `*` = стена-с-факелом (биом объявляет `wallTorch`-двойник), свет как от костра, авто-расстановка у проходов. **Подземелье темнее** (AMBIENT) + **туман тьмы** (smoothstep FOG_NEAR/FAR/MIN: тьма близко, раскрывается плавно, дальние стены в дымке а не void). Мерцание факелов/костра реалистичное.
- ✅ **Широкоэкранный рендер** — убраны pillarbox-полосы: внутреннее разрешение canvas по аспекту окна + FOV расширяется по аспекту (раскастер и projectToView синхронны). На 16:9 экран заполнен, без растяжения, видно больше по бокам. Пыль и боевые слоты — тоже широкоэкранные.
- ✅ **Главное меню переделано** — космо-фиолетовый фон частиц (хаос, без рамки), кнопки Начать игру(→подменю)/Загрузить/Тест.комната/Настройки/Выход, плейсхолдер-заголовок «Аркана» (имя не выбрано). **Настройки** (`engine/settings.ts`, localStorage): тряска/пыль/числа урона + полноэкранный режим.
- ✅ **Тестовая комната — отдельная карта-песочница** (`m-test-room.txt`): хаб + 4 комнаты (сундуки всех тиров / костёр / группа врагов / голем) для прогона механик.
- ✅ **UI игрового экрана — направление D** (гибрид): единая нижняя полоса под партию+навбар, статус-иконки на портретах (стан/защита/KO/мёртв), компактнее навбар, миникарта/золото/квест по углам. Шрифты ≥14px.
- ✅ **Куча фиксов фида:** числа урона/слеши точно на враге (была привязка к центру + object-fit:contain рассинхрон), формация чуть дальше (центр 1.25 / фланги 2.0), убрано красное low-hp-марево (как баг), оба стартовых квест-тоста, заголовок меню не прыгает, мёртвые портреты бесцветные а не прозрачные, тултип статусов героя.
- 💡 **Не сделано (план UI):** единый контекст-промпт (сундук/дверь/костёр), индикатор активного хода в бою. **Имя игры** — не выбрано (плейсхолдер «Аркана»).

### Сессия 2026-06-16 — двери, заклинания, некромант, редизайн подземелья
Плотная сессия: продвинули сразу 4–5 «дорогих» статей роадмапа частично-к-полностью.
- ✅ **Сундуки** — фикс: ловушка срабатывает при ЛЮБОМ открытии без обезвреживания (единый `revealChest`); добавлено **«выломать силой»** (воин, STR-чек) — сундук больше не теряется навсегда.
- ✅ **Двери = порталы** (Phase D.13/14) — обычная (открыть), запертая (серебряный ключ / взлом плутом с клином / выломать воином), **квест-дверь** (уникальный ключ, спрайт двери-чудовища). Открытие всегда ведёт в другую локацию (никаких «дырок в стене»). LOS блокируется закрытой дверью.
- ✅ **Заклинания: система эффектов + 10 мага / 10 жреца** (Phase F расширение + Combat Expansion F.28) — движок: урон + ридеры (оглушение/яд), heal, AoE-heal, щит, бафф-атаки, воскрешение; статусы у героев (shield/atkBuff/poison) и врагов (stunned/poison) с потактовым тиком; бейджи + тултипы. Мага: cold/стихии; жрец: золото-святое + зелёный хил.
- ✅ **Свитки заклинаний** («books») — `scroll-<spellId>` на каждое заклинание, чтение обучает подходящего кастера (расходуется). Серебряные ключи и свитки разложены в лут (сундуки + дроп).
- ✅ **Уникальные VFX на каждое заклинание** (data-driven `playSpellVfx`) — снаряд/доставка/удар/world-light под каждое; масштаб как у исходных 4. Помечено: ещё сыро, будет проход.
- ✅ **Некромант** (D.11, 1 из 2 новых врагов) — ядовитая атака (3/ход×3) + **призыв 2 скелетов** на свободные тайлы с зелёным некро-VFX (если есть слоты, потолок 6), `backRank`-поведение (каста из тыла, неуязвим за миньонами), анти-фарм (призванные = 0 XP/лута).
- ✅ **Редизайн подземелья** — туннель→зал скелетов→хаб с костром→2 комнаты с сундуками (C/L→T)→**обычная дверь к голему**, **квест-дверь к некру**. Голем и некромант — **отдельные локации** (`m1-golem`/`m1-necro`), **ключ от квест-двери гарантированно с голема**. Великие сундуки (X) — награды боссов. Карты генерятся `tmp/gen-maps.cjs` с BFS-валидацией.
- ✅ **Новая тестовая комната** — компактный хаб со всем контентом (сундуки всех тиров, костёр, скелеты, голем, некромант, 3 двери → камера `door-test` и обратно). Фикс `currentMapId` при входе/новой игре/загрузке.
- 📊 **Оценка геймплея 1-го подземелья:** механический каркас почти демо-готов (петля исследование→бой→лут→гейт→ключ→босс, тактика выросла скачком, некромант как мини-головоломка). **Проседает:** баланс не проверен эмпирически (боссы в саб-картах → симулятор видит только скелетов), тело данжа «худое» (почти один тип врага), нет телеграфов спецатак, разнообразие врагов тонкое (3 типа), VFX утилитарных бафов едва заметны.
- 💡 **Не хватает для вкусного демо:** лор-идентичность (планка «2 абзаца» не взята, имя плейсхолдер), звук, +1 не-боссовый враг, телеграфы намерений, баланс-проход с учётом статусов/призыва/мультилокаций.

### Level-design: расстановка врагов (чек-лист)
С агро+преследованием (враги видят на ~5 кл + LOS и шагают к партии) обход стал
трудным, но геометрия усиливает:
- **Перекрывай единственный путь.** Ставь пачку в коридоре/проёме, а не в углу
  широкой комнаты — её не объехать по дуге.
- **Сундук — за врагами.** Лут только через бой (тиры C/L/T/X уже гейтятся).
- **Глубина зрения = длина коридора.** В прямых коридорах vision 5 ловит рано;
  в залах добавляй колонны/изломы, чтобы LOS не простреливал всё насквозь.
- **Босс — чокпоинт.** Голем+стражи у входа, награда за ними (сделано в m1).
- **Не ставь одиночек у дальних стен** — даже с агро они читаются как «болваны»,
  если игрок проскакивает раньше, чем они дойдут. Группа в проходе > одиночка в углу.

### Что осталось до демо (приоритет)
1. **Лор-идентичность** — взять планку «2 абзаца, сразу интересно», выбрать имя игры (плейсхолдер «Аркана»). Без этого подземелье безликое. Блокирует осмысленные квесты/имена.
2. **Баланс-проход 1-го подземелья** — по-энкаунтерно или расширить симулятор (статусы/призыв/мультилокации; сейчас он видит только скелетов основного зала). Сделать честно сложным, без слогов от призыва.
3. **D.11 — ещё +1 тип врага** (некромант есть) + **телеграфы спецатак** (замах голема/призыв/яд для контрплея) + разбить скелет-монотонность тела данжа.
4. ~~Phase F combat expansion: +6 заклинаний, книги, status effects~~ — **сделано** (20 заклинаний + свитки + оглушение/яд/щит/баф/воскрешение). Осталось: **elemental + resistances**.
5. **Phase E**: город / NPC / диалоги / нарратив главного квеста (антагонист, 3-5 миссий).
6. Остальные классовые скиллы (рыцарь/маг/жрец).
7. **Phase G шипинг**: звук (большой выигрыш в game-feel), локализация EN, VK Play SDK.
8. **VFX-проход №2** — добить эффекты заклинаний (особенно утилитарные бафы/щит едва заметны).

### 🚨 Pending decisions
- D.16 Puzzle Infrastructure (yes/no) · Tone & themes · Main-quest нарратив.

---

### Исторический лог (до 2026-05-01)

- ✅ **Готово до начала Phase A:** M1 (раскастер), M2 (партия + бой), V-формация, multi-enemy + waves, VFX Phase A (numbers/shake/vignette/haze/crit-pause), banner «БОЙ!», fade-in/fade-out на спрайтах, proximity-trigger радиус 1, текстуры стен и пола, портреты 8 anchor.
- ✅ **A.1 Костёр / safe-tile** — спрайт + биллборд + метка на мини-карте + restParty (HP/mana/unconscious→ok, мёртвых не трогает) + RestToast + золотистый flash на портретах. Multi-use, мгновенный.
- ✅ **A.2 Save/Load в localStorage** — сейв пишется при шаге на костёр (savepoint = safe-tile), сериализуем party / logical / enemies / props / visited / gold. Стартовая сцена `start` со StartMenu: [Продолжить] (с таймштампом сейва) / [Новая игра]. Очистка сейва только при финализации новой партии (`init`), не при клике «Новая игра» — защита от случайной потери. Schema v1 в `src/engine/save.ts`.
- ✅ **A.3 Золото-лут** — `goldDrop: [min,max]` в ENEMIES (скелет 5–15), drop на смерти врага в `applyDamageToEnemy`, GoldHud top-left со значком ★ + значение, gain-flash `+N` сбоку (1.4с). Лог боя: «Скелет повержен. +N золота». Персистится в сейв.
- ✅ **B.4 Inventory data + UI** — `src/data/items.ts` (ItemType, ITEMS registry: sword/axe/potion-health/potion-mana/rations); общий рюкзак `inventory: InventoryStack[]` в стейте; `addItems()` action; overlay по `I`, закрытие `I`/`Esc`/клик по фону; LootToast «Найдено: …» 2.4с; персистится в сейв; работает в combat в режиме view-only.
- ✅ **B.5+B.6 Equipment slots + Stat effects** — `Character.equipment: { weapon?, armor?, shield?, accessory? }`; helpers `baseAttack/baseDefense/effectiveStats/canEquip` в [src/party/character.ts](vk-rpg/src/party/character.ts); combat engine использует `effectiveStats(c).attack/defense` (бонусы оружия применяются в бою); `equipItem(heroId, itemId)` swap-логика (если слот занят — старое в рюкзак); `unequipSlot(heroId, slot)`; class-restriction через `item.classes`. Inventory UI переделан: hero-strip сверху (4 героя, клик/[1-4] переключает), панель снаряжения активного героя (4 слота, клик по занятому = снять), stats-панель с base/+bonus/=effective и preview-delta при ховере, detail-panel с «Надеть на: [hero +N или ✗]» по каждому герою. Персистится в сейв (часть Character).
- ✅ **D.13 (досрочно) Сундуки минимально** — `chest` PropType с двумя спрайтами (closed/open), `opened: boolean` на инстансе, лут-таблицы `CHEST_LOOT_TABLES` в `src/data/props.ts`, шаг на сундук открывает + даёт айтемы и золото, повторный шаг ничего не даёт; маркер на минимапке (■ → □ для открытых); персистится в сейв. Замки/ловушки — позже на полный D.13.
- ✅ **B.7 Лут предметов из врагов** — `LootEntry { itemId, count, chance }` + `lootTable?: LootEntry[]` в EnemyDef; helper `rollEnemyLoot(def)` независимым роллом по каждой записи; в `applyDamageToEnemy` после смерти врага дёргаются gold + items, items идут через `addItems()` → ↦ LootToast «Найдено: …» + апдейт inventory; combat-log строка расширена: «Скелет повержен. +N золота, Походный паёк, Зелье здоровья.». Скелет: rations 40%, potion-health 25%, potion-mana 12%, sword 8%.
- ✅ **C.8 XP накопление** — `EnemyDef.xpReward` (skeleton: 10), `awardPartyXp(amount)` распределяет fairly среди ok-героев (floor split + остаток первым по индексу), не-ok героям XP не идёт. Триггер: смерть врага. Combat-log: «X повержен. … (+N XP)». Combat-end haul: «↑ Опыт +N».
- ✅ **C.9 Auto level-up** — `XP_FOR_LEVEL[level]` кривая `[_, 0, 10, 30, 80, 200, 500, 1100, 2400]`, `applyLevelUp()` бампит уровень, hpMax/manaMax по формуле `+4×(level-1)` HP / `+2×(level-1)` mana, на уровнях кратных 3 → primary attribute +1. Promotions трекаются в `combat.loot.promotions`, отображаются в haul + `appendLog`. LevelUpToast вне боя. Trainer-gating отложен (по ГДД §7) — добавим флаг при имплементации Phase E.
- ✅ **Character Sheet (`C` overlay)** — `src/ui/CharacterSheet.tsx`. Hero-strip вверху (как в Inventory), 3-колоночный body: портрет/identity/XP-bar / атрибуты+скилл / боевые показатели+снаряжение. Заглушки под Phase F (заклинания), статусы, достижения. `activeHeroIdx` лифтован в глобальный store, разделяется между Inventory и Sheet.
- ✅ **Portrait popup в PartyHud** — клик на портрет → меню «Инвентарь / Характеристики», открывает соответствующий overlay с этим героем как активным. Закрывается клик-вне / Esc. Мёртвых не открывает.
- ✅ **Phase F MVP (магия)** — `src/data/spells.ts` с 4 заклинаниями: Magic Arrow / Fireball / Lightning (mage) + Cure Light Wounds (cleric). Старт: маг знает Magic Arrow, жрец знает Cure Light Wounds. Cast button активна если есть spells + хватает маны. Submenu выбора заклинания → submenu выбора цели (для targeted). AOE и self кастуются сразу. Resolution: `damage = base + d4 + INT/4`, crit на d4=4 (×1.5). Heal с тем же базисом. Mana списывается при коммите каста. Combat-log: «Эльга → Магическая стрела. → Скелет: 16. КРИТ!». Spellbook section в Character Sheet.
- ✅ **Front/Back row** — `Character.row: 'front' | 'back'`, default по классу: knight+cleric → front, mage+rogue → back. `defaultRow(classId)` helper. `pickEnemyTarget` фильтрует ALIVE front-row first, fallback на back только если все front-row нокаут/мертвы. Save backcompat через `c.row ?? defaultRow(c.classId)`. UI: значок `▣` (front, золотой) / `▢` (back, синий) перед именем в PartyHud + строка «Боевой ряд» в Character Sheet derived stats. Без UI-свапа на v1 (добавим если попросит игрок).
- ✅ **Particle VFX system (Quake-style)** — `src/engine/particles.ts` core (emit/update/render с гравитацией, drag, fade-out, integer-pixel positions); `src/ui/ParticleOverlay.tsx` отдельный canvas overlay с RAF loop и DPR-aware scaling; `src/data/spell-vfx.ts` эмиттеры на 4 заклинания (magic-arrow трассер→burst, fireball flame+core+smoke + screen-wave, lightning thick bolt+forks, heal sparkle waterfall+ring); `src/data/melee-vfx.ts` curved slashes per class (knight diagonal arc 320px, rogue 3 quick curved cuts, cleric horizontal arc + 8 sun-rays, mage violet vortex). Particles крупные (3-7px) + хаос. Слот-positioning через `viewportRect()` — координаты слотов фракции от ширины раскастер-canvas, попадают в зону перспективно-отрисованных врагов. Можно делать неограниченное число VFX через config — никаких больше PNG для эффектов.
- ✅ **Test Room** — кнопка «Тестовая комната» в StartMenu. `initTestRoom(map)` строит партию из всех 4 классов с дефолт-stats (13/13/13/13/13), grants все class-spells (mage: magic-arrow + fireball + lightning, cleric: cure-light-wounds, knight/rogue: empty). Используется для playtest VFX/combat/spells без проходжения creation-flow. Внешне — синяя кнопка под «Новая игра».
- ✅ **Overlay 3-tab system + procedural icons + UI polish (2026-05-01)** — Inventory / Лист персонажа / Заклинания как 3 таба единого окна (одна ширина 1080×640). `OverlayTabs` shared header. Spellbook вынесен из CharacterSheet в отдельный `SpellsSheet` (`B` ключ): grid карточек spell-card с procedural SpellIcon (mage=violet, cleric=gold), описание + tags + cost. CharacterSheet: equipment list убран, **class skill featured-блок** под body с глифом класса, derived stats имеют **title tooltips** с breakdown формулы (HP пул = base+CON*x+lvl*4, ATK = baseAttack+STR/4+бонус). Hero-strip slim text-only без портретов. **Procedural item/spell icons**: `src/ui/ItemIcon.tsx` + `SpellIcon.tsx` — solid color block + unicode glyph, color-by-type (weapon=steel, potion-h=red, potion-m=blue, etc.). PNG в `/public/sprites/items/` остаются в registry для будущего polish, в коде не используются. Освобождает art-gen pipeline для критичных ассетов (враги, NPC, approach-сцены).
- ✅ **D.12: Двери в стене + переход между картами** (2026-05-01) — Door — это **wall-tile** (`Tile = 'door'`), блокирующий, с overlay door-текстурой в раскастере поверх wall-stone (poster-on-wall эффект). Глиф `D` в map.ts ставит `tile = 'door'` (не floor). Шаг **в** дверь = DoorPrompt модалка (партия не двигается). Door prompt exclusive — блокирует movement + I/C/B. **Реальный transition**: `src/world/maps.ts` MAPS_REGISTRY (m1-dungeon, m2-overworld) + DOOR_LINKS (по `${mapId}|${x},${y}` → destination), `buildMap(id)`, `doorTargetFor()`. `openDoor` строит destination карту, переставляет партию на exitTile с правильным facing, сбрасывает enemies/props/visited. **Сейчас:** дверь m1(5,4) → m2(7,6) south, m2(7,5) → m1(4,4) west. **Известное ограничение**: world state не персистится между картами — убитые враги/открытые сундуки сбрасываются при переходе. Решим через Phase 9 living-world.
- ✅ **Биом-система + skybox + door-fix + travmaty grass** (2026-05-01, день 2) —
  - `BiomeTileset` + `BIOMES` registry в `src/world/maps.ts` (stone, grass), `MAP_BIOMES['m2-overworld']='grass'`. Каждый биом — `{wall, floor, door, sky?, wallTopper?}`. Раскастер выбирает tileset по `MAP_BIOMES[currentMapId]` каждый кадр, fallback на 'stone' при опечатке.
  - Pre-load в `Viewport.tsx` подтягивает все биом-ассеты заранее, чтобы переход через дверь не давал flash-of-missing-texture.
  - Двери теперь рендерятся **независимо от wallReady**: дверной overlay вынесен из ветки `wallReady` в раскастере. До этого если стенная текстура биома не загружена — дверь была невидима в fallback-fill. Теперь дверь видна в любом биоме сразу.
  - **Skybox архитектура**: `BiomeTileset.sky?: string` — опциональная панорамная PNG. Раскастер рендерит её в верхней половине экрана, прокручивая по `angle` игрока (360° wrap, blit двумя кусками через стык). Aspect-preserving sampling: `scale = halfH/skyH`, `sampW = width/scale` — пропорции пикселей сохраняются на любом аспекте источника, нет горизонтального растягивания. Square источник тайлится горизонтально (~3 копии на экране для 1:1), 4:1+ панорамы видны как один цельный кадр без повторов.
  - **Wall-topper архитектура** (под будущее): `BiomeTileset.wallTopper?: { url, heightRatio }` — силуэт PNG над каждой стенной колонкой, с прозрачностью наверху (для крон/крыш/гребней). Раскастер рендерит сверху от стены, тилизуется по тому же `wallHit`, fade по дистанции в union с стеной. **Ассет на сегодня не сделан** — отложено, архитектура готова.
  - **Промпты в art/**: `tile-prompt.md` расширен outdoor-биомами (grass / forest / desert / snow / mountain / swamp — wall+floor каждый), секцией wall-toppers (treetops / pines / roofs / mountains / swamp). `sky-prompt.md` создан с baseline `sky-overworld-day` + заготовки morning/evening/night под time-of-day-cycle.
  - **Текущие ассеты в проекте**: `wall-grass-edge.png`, `floor-grass.png` сохранены, m2-overworld визуально травянистая. `sky-overworld-day.png` ещё не сохранён (генерация планируется на 4:1, ждём). Topper не используется.
- ⏳ **(УСТАРЕЛО, оставлено для истории)** Старая точка входа была: sky 4:1 / D.11 +2 врага / game-clock / наполнение m2-overworld. **Фокус сместился** на доведение первого подземелья до играбельного среза (см. сводку 2026-06-15 вверху раздела). Актуальная точка входа: **Phase E (город/NPC/диалоги/нарратив) ИЛИ Phase F combat expansion**.

## Открытые вопросы (зафиксированы 2026-05-01)

1. **Skybox 4:1**: дневной skybox генерится, нужен формат именно 4:1 (2048×512). Promo и инструкции в `art/sky-prompt.md`. Текущий output генератора (квадрат) визуально хороший, но при повороте игрока тайлится 3× — повтор планет/туманности виден. После генерации 4:1 — проверить шов на стыке 0/2π.
2. **Wall-topper PNG**: архитектура сделана, ассет нет. Когда будет готов: `topper-trees.png` 2:1 с прозрачностью наверху, в `BIOMES.grass.wallTopper` раскомментировать строчку. Альтернатива — отказаться от топпера в пользу высоких 1:2 wall-текстур (грасс снизу + кроны сверху одним PNG); решим, когда будет аппетит к outdoor-полировке.
3. **World-state persistence между картами**: убитые враги / открытые сундуки сбрасываются при `openDoor`-переходе. Сейчас m1↔m2 — fresh slate каждый раз. Решение в Phase 9 living-world (per-map state snapshots в save).
4. **Time-of-day для skybox**: архитектурно `BIOMES.<x>.sky` — статическая строка. Когда заведём game-clock, переделать в функцию-селектор (см. `sky-prompt.md` внизу). 4 PNG за сутки — morning/day/evening/night. Кросс-фейд между ними — опционально.
5. **Outdoor контент**: m2-overworld пока пустая — 16×11 травы с одной дверью назад. Нужны: NPC / события / переход в город / переход в пещеру / pre-procedural «лес». Ждёт Phase D.14+E.
6. **Door UX в open-world**: после выхода из подземелья игрок стоит на (7,6) `facing south` — спиной к двери. Решено по дизайну («только что вышел»), но если playtester жалуется — поменять на `facing north` или повернуть автоматически на повторный шаг к двери.
7. **Topper vs full-height wall**: альтернативная архитектура — wall-текстуры 1:2 (низ — кромка поля, верх — кроны с прозрачностью). Проще для художника, тяжелее по поддержке (каждый биом → высокая wall-png). Откладываем выбор.
