# VK Play RPG — Game Design Document (v1)

> Живой документ. v1 собран через discovery 2026-04-29. Дополняем по мере прототипирования и плейтеста.

> **Демо (2026-07-20):** для **играбельного демо** действует отдельный scope —
> dungeon crawler, минимум сюжета, без тематических актов. Этот GDD описывает **полную
> игру**; см. **[DEMO-DIRECTION.md](./DEMO-DIRECTION.md)**.

---

## 1. Видение и тон

**Питч.** Ретро-RPG в стиле M&M с живым миром как у Skyrim — мир живёт
сам, реагирует на игрока, не «спит» между визитами. Игрок создаёт свои
уникальные ретро-RPG истории через тактический бой и осмысленные
выборы. Современные QoL-конвенции скрывают шероховатости 1992-го,
оставляя ретро-эстетику как стилистическую ценность, а не как
«дев не умеет в современный UX».

**Формула проекта (зафиксировано 2026-05-01):**

```
vk-rpg = M&M по душе  +  Grimrock по scope  +  Skyrim по живости мира
       + современные QoL (journal / autosave / hover-info / smooth curve)
```

- **M&M (World of Xeen, M&M3-7) — эмоциональный референс.** Тон, феел,
  видение «правильной игры». НЕ scope-референс — недостижимо
  (10 человек × 3 года = 30 человеко-лет).
- **Legend of Grimrock 1 (2012) — scope ceiling.** Доказанная формула
  «4 человека × 2 года → 600k копий, ~$5M revenue» в первой-перcонной
  grid-CRPG. Realистичный потолок нашего full release = **60–80% от
  Grimrock 1** (25–30 монстров, 30–40 заклинаний, 60–80 предметов,
  6–10 часов, 4–6 этажей).
- **Skyrim/Witcher 3/BG3 — банк GD-решений.** Living world (NPC
  schedules, dynamic events, persistent consequences) + modern QoL
  (journal, autosave, hover-info, smooth difficulty).

**Главные пилары** (в порядке приоритета):

1. **🌍 Живой мир** — динамические события, расписания NPC, персистентные
   следы действий игрока. **Это наш главный differentiator** — никто
   не делает living world в pixel-art first-person CRPG жанре. M&M
   статичен между визитами, Grimrock не имеет мира за пределами данжа,
   Pillars/Pathfinder события крупные авторские, Wartales события через
   popups. **Наш hook для streamer'ов и press.** См. §9.
2. **⚔️ Тактический бой** — turn-based на сетке, front/back row,
   slot-positioning, particle VFX. Должен ощущаться современнее, чем
   M&M (там бой был cluттерным). См. §5.
3. **📖 Свои истории** — Skyrim-вариант: authored main quest + radiant
   побочки + эмерджентные ситуации.
4. **🎨 Ретро-эстетика** — как стилистическая ценность, не как
   ограничение. AI-pipeline позволяет полировать стиль до cohesion.
5. **🔧 Современные QoL** — save anywhere, journal, hover-info,
   tooltips с breakdown формул. Без них retro-look читается как «дев
   не умеет в UX 2026», а не как «олдскул».

**Daggerfall — НЕ наш ориентир.** Другая парадигма (real-time, solo,
procedural-everything). Просто «другая ветка эволюции жанра», которая
потом стала Skyrim. Не путать.

**Целевой игрок.**
- Олдфаги M&M / Wizardry → находят родное в тоне и сетке
- Skyrim-фанаты → находят знакомую «жизнь мира» в новой обёртке
- Indie CRPG community (Pillars / Pathfinder / Solasta) → ценят
  полишёные QoL поверх ретро-эстетики
- VK Play casual → low entry barrier, retro-style nostalgia
- Streamers → living world даёт shareable moments

**Открытое стратегическое решение:** Phase D.16 Puzzle Infrastructure —
добавляем à la Grimrock 1 или остаёмся pure tactical-combat-CRPG. См.
§17 + BACKLOG D.16.

---

## 2. Перспектива и управление

- **Чистый first-person grid** (как M&M4 / Eye of the Beholder / Wizardry).
- Сетка, повороты 90°, шаги по тайлам.
- Дискретные «виды» с анимированным сдвигом между тайлами (M&M4-стиль), а не плавный free-look.

**Управление (минимум):**
- Стрелки/WASD — шаг вперёд/назад/strafe-влево/вправо
- Q/E — поворот 90°
- Пробел/Enter — взаимодействие/атака
- I — инвентарь, C — лист персонажа, M — карта, R — отдых/ждать

---

## 3. Баланс procedural / authored

| Слой | Authored | Procedural |
|---|---|---|
| Мир-каркас (регионы, города, ключевые локации) | ✅ | — |
| Главный сюжет | ✅ | — |
| Важные NPC, авторские диалоги | ✅ | — |
| Большинство данжей | — | ✅ |
| Побочные квесты | частично templates | ✅ |
| Энкаунтеры / radiant контент | — | ✅ |

**Истории — Skyrim-вариант:** authored main quest + radiant генератор побочек + эмерджентные ситуации из взаимодействия систем (расписание × событие × игрок).

---

## 4. Партия и создание персонажа

- Партия из **4 героев**, создаются игроком.
- На старте — **класс** только. Расы добавятся позже.
- **4 базовых класса:** Рыцарь, Маг, Плут, Жрец. Архитектура расширяемая (M&M-семёрка как ориентир для будущих).
- **Атрибуты:** STR / INT / DEX / CON / LUCK (расширяемо до M&M-семёрки позже).
- **Распределение статов:** M&M-roll — система кидает **3d6 на каждый стат**, кнопка «Перебросить» бросает все 5 заново. Кидаешь до тех пор, пока не понравится.
- **Имена:** генератор из placeholder-списка (мужские/женские по полу), поле редактируемо.
- **Гендер:** мужской / женский. Влияет на список имён и оттенок плейсхолдер-портрета.
- **Портреты:** на этапе M2 — **плейсхолдеры** (цветной квадрат с глифом класса). Реальный пиксель-арт-набор расширяется по мере генерации в `public/sprites/portraits/<classId>-<gender>-<n>.png`. Целевой объём — 4 портрета × 2 пола на класс минимум.

**Формулы (стартовые):**
- HP_max = baseHp[class] + hpPerCon[class] × CON
- Mana_max = baseMana[class] + manaPerInt[class] × INT (0 для рыцаря/плута)

**Non-combat скиллы — по одному на класс:**
- **Рыцарь → Атлетика** — вышибает запертые двери силой, плавает, лазает
- **Маг → Знание (Lore / Identify)** — определяет магические предметы и слабости монстров
- **Плут → Замки и ловушки** — отмычки, обезвреживание ловушек
- **Жрец → Лечение** — ускоренное восстановление HP, диагностика болезней/проклятий

Скиллы дают «ширину» — гейтят контент и создают межклассовые комбо.

---

## 5. Бой

- **Пошаговый прямо на сетке.** Без отдельного combat-экрана.
- **Расположение партии:** M&M-классика — все 4 героя на одном тайле, абстрактные **front row / back row** (по 2 в каждом). Front-row героев бьёт ближний враг, back-row — только дистанционные атаки и магию.
- **Очерёдность ходов:** **индивидуальная инициатива по DEX**. Все участники (партия + враги) сортируются по DEX (выше → раньше); ходят в этом порядке, цикл повторяется каждый раунд.
- **Триггер боя:** враг видит партию (line-of-sight) **И** партия наступила на соседний тайл / враг подошёл вплотную → переход в turn-mode. **Автоповорот** партии лицом к врагу при триггере.
- **Бежать:** в M2 нельзя; флаг для M5+.
- **Группы врагов:** один энкаунтер может содержать несколько врагов (типично 2–3).

**Действия героя за ход:**
- **Attack** — ближний/дистанционный (зависит от ряда + оружия)
- **Defend** — половина урона до следующего хода
- **Cast** — disabled до M4
- **Run** — disabled до M5+
- (позже — Use Item / Throw / Trade weapons)

**Формула урона (демо-минимум):**
- Базовый: `damage = max(1, ATK − DEF + d4)`
- **Промах:** `d20 + DEX_attacker ≤ 10 + DEX_target` → промах, урон 0
- **Крит:** при выпадении **max-d4 (=4)** в формуле урона → `damage × 2`
- ATK = `baseAttack[class] + STR_bonus + weapon`. DEF = `baseDefense[class] + armor + DEX_bonus`.
- *Точные коэффициенты подбираются в плейтесте.*

**Состояние героя:**
- HP > 0 — `ok`
- HP ≤ 0 — `unconscious` (на земле, не действует; может быть добит врагом → `dead`)
- Все 4 `unconscious`/`dead` — **wipe партии**: телепорт в ближайший храм, штраф золотом и временем

**Combat log:** простая текстовая полоса внизу экрана.

### Combat Expansion — статусы и стихии (зафиксировано 2026-05-01)

Базовый бой выше — это **MVP**. Без расширения каждый бой ощущается как
«swing-swing-swing». Combat Expansion превращает его в **тактическое
противостояние** — выбираешь правильную атаку под правильного врага,
управляешь debuff'ами, бережёшь ману. Это **ядро нашего ответа на «Каждый
бой = challenge»** из §17.

#### Status Effects (статусные эффекты)

Базовый набор для демо (5 эффектов):

| Эффект | Что делает | Длительность |
|---|---|---|
| **🟢 Poison** | Tick-damage в начале хода, не stack'ает | 3-5 ходов |
| **🔥 Burn** | Tick-damage + слабая вероятность missed action | 2-3 хода |
| **❄️ Freeze** | Действие пропускается; -50% DEF | 1-2 хода |
| **💫 Stun** | Действие пропускается на 1 ход | 1 ход |
| **😴 Sleep** | Действие пропускается, снимается на любой урон | 2-4 хода |

Расширение для full release (+7 эффектов): Blind / Charm / Slow / Regen /
Shield / Silence / Curse. Архитектура поддерживает добавление одной
строкой в реестр `STATUS_EFFECTS`.

**UI surfacing:** иконки status effects под портретом героя и над спрайтом
врага. Hover-tooltip с описанием и оставшимися ходами.

#### Elemental Damage Types

8 типов урона:

| Тип | Источники | Кому уязвимо | Кто сопротивляется |
|---|---|---|---|
| **⚔️ Physical** | Оружие, melee | большинство | bone-creatures, golems |
| **🔥 Fire** | Fireball, Burn-effect | undead, plants, ice creatures | demons, fire elementals |
| **❄️ Cold** | Freeze, ice spells | plants, snakes, demons | undead, ice creatures |
| **⚡ Lightning** | Lightning, electric | water creatures, golems | dragons |
| **🟢 Poison** | Poison-effect, dagger crit | living creatures | undead, plants, demons |
| **✨ Holy** | Cleric spells, holy weapons | undead, demons | celestials |
| **🌑 Dark** | Dark magic, curse | celestials | undead, demons |
| **🌀 Arcane** | Magic Arrow, pure-spell | most | mind flayers, beholders |

**Per-enemy resistance profile** (immune / resist / normal / vulnerable):
- Skeleton — vulnerable к Holy, resist к Poison/Cold
- Banshee — immune к Physical (incorporeal), vulnerable к Holy/Lightning
- Beholder — resist к Arcane (его родная стихия), normal к остальным
- Basilisk — vulnerable к Lightning, resist к Cold

**UI feedback:** combat-log говорит «🔥 уязвим к огню! (×1.5)» или
«🛡 сопротивление огню (×0.5)». Hover-info на враге показывает known
resistances после первого hit того типа (lore-discovery).

#### Enemy Multi-Attack AI

Каждый враг имеет **2-3 атаки**:
- **Default** — базовая атака, любой контекст
- **Special 1** — ranged / AOE / debuff, кулдаун 2-3 хода
- **Special 2** — heavy attack или signature ability, кулдаун 4-5 ходов

AI выбирает по контексту:
- Если в radius'е только back-row герои → special ranged
- Если HP врага < 30% → special debuff / heavy attack
- Иначе → default attack

Это уничтожает «swing-swing-swing» паттерн. Каждый враг ощущается как
**отдельный тактический puzzle**, а не «HP-bag с базовой атакой».

#### Зачем это критично для нашего проекта

- **Tactical depth** — заявленный differentiator vs Grimrock (мы сильнее в тактике)
- **Streamer-content** — «оу, он же горит!» / «использовал лёд против огненного демона!» = shareable moments
- **«Любая партия живая»** усиливается — партия из 4 магов имеет шанс если кастует правильные стихии
- **Reduces grind monotony** — даже filler-бои интересны, потому что 8 типов урона + 5+ статусов = много комбинаций

См. BACKLOG Phase F тикеты F.28 (Status Effects) / F.29 (Elemental) / F.30 (Multi-Attack AI).

---

## 6. Магия

**Демо-минимум:** 10–15 заклинаний, простые тиры, единый spellbook (без школ). Школы магия/жречество добавим позже.

**Изучение:** заклинания учатся из книг, найденных или купленных (M&M-классика). Уровень тира заклинания гейтится уровнем героя.

**Пример набора для демо:**
- **Атака:** Magic Arrow, Fireball, Lightning
- **Защита:** Shield, Bless, Cure Light Wounds
- **Утилити:** Light, Detect Magic, Identify
- **Сильные (тир-3):** Heal, Fire Storm, Resurrection (только в храме)

---

## 7. Прогрессия и время

### XP
- Поровну за **бой / квесты / исследование** (открытие новых тайлов, тайники, лор-тексты).
- Конкретные коэффициенты подбираются в плейтесте.

### Тренировка у мастеров (M&M-классика)
- Накопил XP → не получаешь уровень автоматически.
- Идёшь к классовому тренеру в город, платишь золото и **тратишь игровое время** (1–2 дня).
- Гарантирует возврат игрока в города → даёт сюжетные триггеры.

### Время — ресурс действий, не реал-таймер ⭐

Real-time clock не подходит из-за пошагового боя и пауз. Используем M&M/Wizardry-схему:

| Действие | Игровое время |
|---|---|
| Шаг по тайлу | 1 мин |
| Поворот 90° | 10 сек |
| Раунд боя | 0 (мгновенно в фикшене) |
| Диалог / инвентарь | 0 |
| Кнопка «Ждать 1ч / 8ч / до утра» | соответственно |
| Сон в таверне | 8ч, авто-восстановление HP/маны и сейв |

**Цель:** при активной игре ~30 шагов в реал-минуту → игровые сутки за ~45–50 реал-минут. Близко к референсу «24 мин = сутки» если игрок бежит активно.

**Tick:** расписания NPC и dynamic events продвигаются на game-clock. Бой не ломает ничего.

---

## 8. Сохранения и смерть (зафиксировано 2026-05-01)

**Модель — Hybrid Quick-Save + Hard-Save.** Средний путь между Pure
Save-Anywhere (BG3, нивелирует угрозу) и Pure Checkpoint-Only
(Darkest Dungeon, ломает modern QoL). Берёт лучшее из обоих:
modern «quit anytime» + сохранение значимости смерти и
resurrection-экономики.

### 🌙 Quit-Save (везде, через Esc → Save & Quit)

- В любой момент игрок жмёт Esc → **«Сохранить и выйти»** → игра
  записывает текущее состояние в `vk-rpg:save:session:v1`
- При следующем запуске — игра автоматически загружает session-save
  → игрок ровно там же, где остановился
- **После загрузки session-save удаляется** — он одноразовый, **не slot
  для reload'а**
- Если игра запущена и session уже загружен, нет UI «load session» —
  только «save & quit»

**Что это даёт:** modern QoL «прерви сессию когда нужно, вернись где
остановился». Ноль frustration от потери прогресса при выходе.

**Что НЕ даёт:** возможность «reload до плохого решения». Session-save
исчезает в момент загрузки.

### 🔥 Hard-Save (только на safe points)

Hard-save — **настоящий checkpoint**. Только в `vk-rpg:save:hard:v1`.

Места сохранения:
- **Костёр** (текущая механика) → write hard-save + full rest (HP/mana
  restored)
- **Таверна / сон** (Phase E.18) → write hard-save + full rest
- **Опционально:** редкие save-shrines в подземельях (1-2 на крупный
  данж, balance-tuning)

Игрок может **в любой момент удалить session-save и вернуться к
last hard-save** через меню паузы: «Откатиться к последнему отдыху»
— c подтверждением. Это **аналог Darkest Dungeon-style retreat**:
доступно если игрок понимает что эта вылазка пошла плохо.

### ☠️ Смерть и Wipe

| Сценарий | Последствие |
|---|---|
| Один герой павший в бою | Тело носится в инвентаре. Воскрешение в храме = золото (см. §18 - подвешено) + время (1 день). Игра продолжается с уцелевшими |
| Несколько героев павших | Continue с выжившими. Если survive до safe-point → revive всех в храме |
| **Полный wipe (все мёртвые)** | **Revert to last hard-save + штраф** (потеря части gold / дня времени / random item). Session-save игнорируется — нет save-scumming через quit |

**Critical:** игрок **не может save-scum**. Quit-save это «закладка для
выхода», Hard-save это «прогресс checkpoint». Wipe всегда возвращает к
hard-save, минуя quit-save.

### ⚙️ Casual Mode (опционально, Settings toggle)

Для тех, кто прямо требует BG3-уровень accessibility:

> **Settings → Difficulty → «Allow Quick-Reload»**
> Default: **OFF** — наш hybrid mode (wipe → hard-save + penalty)
> Toggled ON — Esc меню получает «Load Quick-Save» опцию (BG3-style)

Achievement-locked в hardcore mode (player gets achievement for
finishing demo/full release without enabling Casual Mode). Toggle
можно переключить только в безопасной локации, не в данже.

### Психологический эффект (почему hybrid правильный)

Парадокс: в pure save-anywhere играх **большинство игроков НЕ save-scum'ят**,
психологически это «нечестно». НО они *знают* что могут — и это **базово
снижает tension** даже когда reload не используется.

Hybrid убирает саму возможность по дефолту. Игрок знает «wipe = реальный
setback». Tension базово выше. При этом QoL для прерывания сессии
сохраняется (quit-save). **Это правильная психология для CRPG нашего
типа.**

### Совместимость с GDD §17 балансовой философией

- ✅ **«Каждый бой = challenge»** — несовместимо с save-scumming; hybrid сохраняет напряжение
- ✅ **«Manageable single-hero loss»** — death в одного героя осмыслена (revival cost)
- ✅ **«Зелья rare+expensive (emergency-only)»** — реально emergency, не «расходовать перед каждым save»
- ✅ **Resource economy: мана беречь** — нет «всегда full mana через reload»

### Архитектурные референсы

Эту модель используют (в разных вариациях):
- **Diablo 2 Hardcore** — quit-save anytime + permadeath. Жёстче нашего, но та же логика
- **Этрианский Одиссей** — bookmark-save + town hard-save
- **Wizardry 8** — близкая модель
- **Wartales** — auto-save on travel + town hard-save

### Открытые вопросы (см. §18)

- **Цена воскрешения в храме** — конкретный GP per hero per level
- **Штраф за wipe** — что теряет игрок при revert (% gold? day? random item?)
- **Casual Mode UX** — где разместить toggle, как назвать, какой ачивмент за hardcore mode

---

## 8.5 Архитектура мира — три режима (зафиксировано 2026-05-01)

**Walkable open world в первом-лице (через raycaster) отбракован**
как архитектурно неподходящий: движок построен для тесных пространств,
на открытых полях деградирует до «коробки с деревьями». Walkable open
world — это AAA-задача (Skyrim, Witcher, Kingdom Come), не наш бюджет.

Вместо этого — **три режима**, между которыми игрок переключается
через явные transitions:

### Режим 1 — Overworld Map (стратегический слой)

Top-down рисованная карта региона **в пиксельном стиле** (визуально
целостно с raycaster-данжами). На карте:

- ✦ Города / деревни — node-points
- ⛰ Данжи — node-points
- 🌲 Encounter-nodes — короткие данжи на пути между городами
- ✱ Special locations — святилища, легендарные руины, разовый контент
- 🔥 Dynamic event icons — раиды, события, countdown'ы (пульсируют,
  требуют внимания)
- 👥 NPC/army icons — двигающиеся армии и караваны
- 🚇 Roads — связи между nodes (дороги быстрее, тропы медленнее)

**Перемещение:** **instant teleport** — клик в destination → переход
с N часов игрового времени затратой. Не token-marker, не walking
simulation. Living world тикает между перемещениями.

**Fog of war:** новые node-ы раскрываются через слухи / квесты / случайные
открытия в городах и данжах. Game-progression engine.

### Режим 2 — Town Screen (функциональный hub)

Painted full-screen иллюстрация города **в пиксель-арт стиле**.
**Не walkable** — функциональные click-zones поверх картинки.
(Эволюция концепта «approach scene» из §9.5 — она поглощает её и
становится самой городской интеракцией, без дополнительной walkable
прослойки.)

Стандартные зоны:
- 🍺 **Tavern** → диалоги, rumors-board, sleep (save), recruit
- ⚔️ **Smith** → weapon/armor shop
- 💉 **Alchemist** → potion/scroll shop
- ⛪ **Temple** → cleric services, resurrection, blessings
- 📜 **Trainer / Guild** → level-up (см. §7), class skills
- 🏠 **Quest-NPC houses** → individual dialog
- ⛲ **Square** → ambient events, общая зона
- 🌳 **Exit** → обратно на overworld map

**Time mechanic:** каждое действие в городе = N минут. Сон в таверне
= 8 часов.

**Living world surfacing:** NPC спрайты появляются в разных зонах в
зависимости от игрового часа. Видно при визите в каждую зону. NPC
schedules становятся **гарантированно видимыми**, а не «может игрок
заметит». Это сильно усиливает living world (§9) по сравнению с
walkable-подходом.

### Режим 3 — First-person grid (наш raycaster)

Существующий движок остаётся как есть. Используется для:

- **Данжи** — основное использование (как сейчас)
- **Encounter-maps** — короткие 4-6-tile outdoor сцены на дорогах
  между городами (засады, поляны, развалины). Тот же raycaster +
  outdoor биомы (grass / forest / cave). То что уже сгенерировано
  для outdoor-биома (grass tiles, skybox) — **остаётся**, переходит
  в encounter-maps
- **Внутренности зданий** (опционально) — НПС-дом с диалогом, тронный
  зал, и т.д. По желанию, не обязательно для демо

### Demo scope (закрепляем)

| Тип | Количество | Замечания |
|---|---|---|
| Town | 1 | Greenhaven (рабочее) — 6-8 NPC, все функциональные зоны |
| Dungeons | 2 | m1 (текущий стартовый) + 1 финальный (location for main boss) |
| Encounter-nodes | 3-4 | Короткие outdoor / cave встречи на дорогах |
| Special locations | 1 | Реликвия / святилище / памятный гем (~5-15 мин) |
| Dynamic events | 1 active | Раид / угроза с countdown — игрок вмешивается или допускает последствия |

Это **плотный, насыщенный 1-час демо** без пустых пространств.

### Encounters: authored vs random

В демо — **только authored** на фиксированных node-ах. Random spawn —
после демо, когда увидим как масштабируется. Authored безопаснее по
балансу и pacing'у.

### Стиль карты

**Hand-drawn pixel-art** — рисованная painted-pixel карта, не
tile-grid-стиль Heroes 3. Сохраняет визуальную целостность с
raycaster-данжами и town-screen иллюстрациями.

### Архитектурные референсы

Эта модель — **доминирующая** в нашем поджанре:

- **Heroes of Might & Magic 3** (1999) — overworld map + town screens + tactical battles
- **King's Bounty (1990)** — overworld map + town UI + tactical battles
- **Darkest Dungeon** — estate hub + node-map + side-scroll dungeons
- **Battle Brothers** — overworld + tactical hex
- **Pillars of Eternity 1-2** — region map + zone instances
- **Pathfinder Kingmaker** — overworld + region zones

Только M&M 3-5 + Skyrim делают walkable open world, и им для этого
нужно 10-30 человеко-лет. Не наш бюджет.

### Что НЕ делаем

- ❌ Walkable open world (raycaster open-field)
- ❌ m2-overworld в текущем виде — превращается в node-on-map
- ❌ Wall-topper для outdoor — encounter-maps короткие, дальний горизонт
  не нужен (архитектура остаётся в коде на случай возврата)
- ❌ Walking simulation между городами — instant teleport с time-cost

### Open questions (на потом)

- Token-marker партии на карте (анимация перемещения) vs чистый instant
  jump — пока instant. Если будет ощущаться «бесплатно» — добавим
  visual progress-bar времени перехода
- Random encounters при перемещении (M&M-style «на дороге») — после демо
- Дополнительные города (full release: 3-5) — после демо
- Открытие data-зоны на карте через quest vs через автономное
  «discovered while travelling» — комбо-подход вероятнее всего

---

## 9. Живой мир — оси симуляции

### В скоупе демо
- **Расписания NPC** — день/ночь, занятия (трактирщик ночью спит, кузнец на работе с 8 до 18).
- **Реакция на действия игрока** — последствия персистентны (сожжённая деревня остаётся сожжённой, убитый NPC мёртв).
- **Динамические события** — нашествия / эпидемии / культы по триггерам времени и состояния мира.

### Вне скоупа сейчас (могут вернуться)
- Глубокая экономика (цены, дефицит)
- Фракционные войны
- Погода и сезоны
- Репутация и слухи в тавернах

### Архитектурный набросок (draft, дорабатываем перед M3)

> Эскиз. **Не финал.** Зафиксирован как стартовая точка обсуждения,
> чтобы при подходе к M3 не начинать с нуля.

**3 слоя.** Не симуляция актёров — машина состояний с авторскими событиями
(паттерн CK3 / Stellaris / Caves of Qud).

**Слой 1 — `WorldState`:** простой struct с фактами.
```ts
{
  time: { day, hour, season }
  factions: { [id]: { power, mood, alliances } }
  events: { [id]: { active, daysActive, intensity } }
  flags: Set<string>            // одноразовые boolean-ивенты
  npcs: { [id]: { alive, mood, location, schedule } }
  locations: { [id]: { state: 'normal' | 'burned' | 'plague' | 'cult' } }
}
```

**Слой 2 — heartbeat:** action-cost-time у нас уже есть (1 шаг = 1 мин).
Поверх — `hourTick` (раз в 60 мин) и `dayTick` (раз в 24 часа). Тики
продвигают расписания NPC, тикают активные события, чекают триггеры
авторских событий. Не симуляция в реалтайме — десяток тиков в день.

**Слой 3 — registry авторских событий.** Атом контента — пара `cond` + `fire`:
```ts
{
  id: 'cult-uprising',
  cond: (s) => s.time.day > 5 && !s.flags.has('cult-defeated'),
  fire: (s) => {
    s.events.cult = { active: true, daysActive: 0, intensity: 1 }
    s.npcs.priest.mood = 'frantic'
    s.locations.eastDistrict.state = 'cult'
    addRumor(s, 'eastDistrict-overrun')
  }
}
```
Соло-дев пишет 10–20 атомов = у игры есть living-world.

### Ключевой паттерн — «world turns» между вылазками

Не симулируй мир ВО ВРЕМЯ данжа. Партия в подземелье 2 часа реал-времени
≈ 2 игровых дня. На это время мир «замораживается» (только глобальные
фоновые тики).

Возврат в город → **пакетный апдейт мира за прошедшее время** → события
произошли разом → игрок ВИДИТ изменения. NPC говорят про новое, лавки
закрыты, ворота другие, есть свежие слухи. Каждое возвращение в город =
мини-перезапуск мира. Огромный эмоциональный вес при ноль-CPU стоимости.

### Surfacing — без видимости сим бесполезен

Главный риск living-world — игрок не замечает изменений. 5 каналов:

1. **Слухи в тавернах** — текстовый лист, обновляется по флагам/событиям.
2. **Реплики NPC** — диалог-строки привязаны к world flags.
3. **Визуальные тайл-стейты** — сожжённая деревня = другой тайлсет, мёртвые NPC = пустые слоты.
4. **Журнал** — авторекорд `dayTick` событий: «День 23. Чума достигла третьего района.»
5. **Карта мира с маркерами** — чума → красный крест над городом, культ → тёмный знак.

Без этих 5 каналов сим невидим.

### Персистентность игрока

Каждое значимое действие — мутация `WorldState`:
- Убил культ-лидера → `flags.add('cult-leader-dead')` → событие завершается → лавки открываются → новые слухи
- Сжёг деревню → `locations.deerfield.state = 'burned'` → NPC становятся беженцами в соседнем городе → появляется квест восстановления
- Спас принца → `npcs.prince.alive = true` → дворец открыт

Сейв = сериализация `WorldState`. Загрузка = восстановление + опционально один `dayTick` для отыгрывания пропущенного времени.

### Минимум для демо (M3–M4)

- 1 город, 8–10 NPC с базовыми день/ночь расписаниями
- 2 одновременно-возможных авторских события: «культ» + «бандиты-на-тракте»
- 1 главный квест с 3–4 ветками через флаги
- Tavern rumor board: 12–15 слухов привязанных к флагам/событиям
- Таверна-сейв = world-tick на N дней при сне
- Журнал — автозапись `dayTick` событий

### NPC — перемещение внутри города

**Не делаем walking-симуляцию.** Дискретные перескоки по расписанию (паттерн M&M / BG / Skyrim):

```ts
schedule: [
  { hours: [6, 22], tile: { x: 12, y: 8 } },   // работа
  { hours: [22, 6], tile: { x: 14, y: 8 } },   // спальня
]
```

На `hourTick` для каждого NPC резолвим текущую активность, мутируем `npc.tile`. Игрок просто видит NPC на новом тайле. В 95% случаев момент перехода вне видимости.

**Polish (опционально):** если игрок видит обе позиции (старую и новую) одновременно — fade-out 200ms на старой + fade-in на новой. Используем существующий код fade-in промоушна врагов.

### NPC — перемещение между городами

Тоже state-машина, никакой live-симуляции:

```ts
// dayTick:
for (const npc of npcs) {
  if (npc.travel) {
    npc.travel.daysLeft--
    if (npc.travel.daysLeft === 0) {
      npc.location = npc.travel.destination
      npc.travel = null
    }
  }
}
```

3 канала чтобы игрок видел движение мира:
1. **Диалог в исходном городе** — «Кузнец уехал в столицу позавчера»
2. **Encounter на дороге** во время transit-окна — встреча с караваном NPC
3. **Повторный визит в город назначения** — NPC уже там

### NPC vs монстры — паттерн dynamic events

**Не симулируем real-time бой между NPC и монстрами.** Spawn-зоны не пересекаются (city tiles ≠ dungeon tiles).

Вмешательство в мир делается через **авторские события**, как CK3:

- Событие «налёт бандитов на деревню» триггерится день N, длится 3 дня
- В пределах события деревня помечена `state: 'raid-ongoing'`
- Если игрок зашёл в деревню в эти 3 дня → encounter, можно драться
- Если проигнорил → событие резолвится: 30% NPC помечены `dead`, деревня → `state: 'raided'`, появляются беженцы в соседнем городе, обновляются слухи

Эффект: NPC реально умирают, мир меняется, **без AI-симуляции**. Player agency через выбор «вмешаться или наблюдать», последствия в любом случае реальны.

### Минимум для демо (M3–M4)

- 1 город, 8–10 NPC с базовыми день/ночь расписаниями
- 2 одновременно-возможных авторских события: «культ» + «бандиты-на-тракте»
- 1 главный квест с 3–4 ветками через флаги
- Tavern rumor board: 12–15 слухов привязанных к флагам/событиям
- Таверна-сейв = world-tick на N дней при сне
- Журнал — автозапись `dayTick` событий

### Открытые вопросы / решения позже

- Как именно будет выглядеть rumor-pool: чистый текст, или с генерацией шаблонов?
- NPC-расписание — статичное (declared) или может ломаться от событий (innkeeper эвакуирован при чуме)?
- Сколько одновременных событий допустимо (риск шума)?
- Trigger-priority при конфликтах: какое событие выигрывает если активны несовместимые условия?
- Soft-lock защита: что делать если игрок пропустил окно ивента?

---

## 9.5 Большие строения — замки и храмы

> **Update 2026-05-01:** после ввода трёх-режимной архитектуры мира
> (§8.5), концепция «approach-scene перед входом в здание» эволюционировала
> в **Town Screen** как основной формат интеракции с городом — игрок
> не «подходит» к зданию first-person, а сразу видит painted-illustration
> города и кликает в нужную зону. Эта секция (Слои A/B/C) остаётся
> актуальной для **finely-detailed dungeons** и **интерьеров значимых
> зданий** (тронный зал, святыня в данже, и т.д.), но НЕ для общей
> городской навигации.

В тайл-раскастере «замок» сам по себе — просто регион стен на сетке. Чтобы передать **масштаб** (это не дом, это крепость), используем 3 слоя, смешиваемых:

### Слой A — отдельный тайлсет на тип здания

Каждый «значимый» тип строения имеет свой `wall-*` и `floor-*`:
- `wall-castle.png` — крупнее блоки, тёмно-серый, тиснёный герб
- `wall-temple.png` — светлее блоки, золотые акценты
- `wall-tavern.png` (interior) — деревянные доски, балки
- и т.д.

Игрок идёт по городу → поворачивает за угол → видит стену замка визуально иную (тяжелее, темнее) → понятно «это другое здание». Передача **на уровне фактуры**, не геометрии.

### Слой B — approach scene при входе

Перед входом в большое здание — **полно-экранная painted иллюстрация** в нашем portrait-стиле, как M&M3-5 town-entrance.

> «Вы стоите перед воротами замка Багровой Стражи. Каменная громада уходит ввысь.»
> [Войти] / [Уйти]

Иллюстрация даёт **масштаб** через ракурс снизу-вверх и художественную интерпретацию — раскастер сам этого не может.

Реализация: специальный тип «trigger-tile» на карте → при входе показывается React-компонент с фоном+текстом+кнопками поверх viewport. После [Войти] → fade-transition → загружается новая карта здания.

Каждое значимое здание имеет одну approach-art. Готовится в art-pipeline:

```
public/sprites/scenes/castle-redguard-entrance.png
public/sprites/scenes/temple-sun-entrance.png
public/sprites/scenes/dungeon-old-mines-entrance.png
```

### Слой C — отдельная внутренняя карта

Замок / храм = **own map file** (`.txt` карта в нашем существующем формате):

```
maps/
  city-greenfield.txt
  castle-redguard.txt
  temple-sun.txt
  dungeon-test.txt
```

Загружается через `loadMap()` при transition. Может быть многоэтажным (через лестницы между картами).

В коде структура локаций:
```ts
{
  city: { mapPath, npcs, exits: [{ to: 'castle-redguard', tile: {x,y}, scene: 'castle-redguard-entrance' }] }
}
```

### Опционально: skybox для outdoor (Phase G)

Дорогой апгрейд — заменить сплошной цветной потолок на **parallax sky-image**:
- Силуэт далёких башен / крыш по горизонту
- Облака / звёзды по времени суток
- Силуэт замка на N если он там есть

Реализация ~50-100 строк в раскастере. Архитектурно делаем сразу разделение `outdoor scene → has skybox / indoor → solid ceiling color`. Сам skybox-арт и логика отображения — на Phase G (полировка).

---

## 10. Визуал и пайплайн

### Визуальный стиль

- **Пиксель-арт как M&M4** (digitised-look ретро). См. формулу проекта (§1)
- **Референсы:** Might and Magic World of Xeen sprites, AD&D 2nd Edition Monster Manual illustrations, Keith Parkinson / Larry Elmore D&D cover art, Magic the Gathering Alpha set
- **Не делаем:** chunky-MS-DOS pixel-art (Wizardry 6 level), Battle Brothers oil-painted look, modern slick D&D 5e art
- **Палитра:** 24-48 colors per asset, VGA-инспирированная

### Pipeline

- **Пре-генерация** всех портретов / спрайтов / UI-элементов в пайплайне до билда
- Бэкенд для рантайм-генерации **не нужен**
- Pipeline: AI-инструменты (Midjourney `--sref` mood-boards для consistency / PixelLab / Flux LoRA) → ручная подчистка в Photopea/GIMP → chroma-key прозрачности → atlas/sprite-sheet → импорт в проект
- Промпты сохранены в `art/` (bestiary-prompt.md / portrait-prompt.md / tile-prompt.md / sky-prompt.md / item-prompt.md и т.д.)

### Design System и UI Consistency (зафиксировано 2026-05-01)

К концу разработки UI растёт **органически** — каждый экран строится
отдельно по мере добавления механики. Это нормально для итерации, но
результат — рваный visual language: разные паддинги, шрифты, цвета,
кнопочные стили, анимации.

**Phase J — UI Consistency Pass** (BACKLOG, ~7-12 сессий) делает
дисциплинарный возврат: все экраны под единой дизайн-системой ДО релиза.

#### Design System spec

| Категория | Что фиксируется | Источник |
|---|---|---|
| **Palette** | 5-7 ключевых цветов (primary / secondary / accent / surface / text / muted / danger) | match retro-CRPG mood, dark fantasy |
| **Typography** | 3 шрифта (display / body / mono); 4-5 размеров; line-heights | pixel-friendly, читаемо в 320×200 logical |
| **Spacing scale** | 4px / 8px / 16px / 32px (4-кратная сетка) | consistent padding/margin |
| **Component library** | Button (primary/secondary/danger/ghost), Modal, Tooltip, Card, ListItem, Icon, Tab, Toast | reusable React components |
| **Iconography** | Unicode glyphs + procedural color blocks (как сейчас в ItemIcon/SpellIcon) | consistent across UI |
| **Animation** | hover (50ms), active (100ms), modal in/out (150ms), toast (250ms) | unified timing |
| **Sound feedback** | UI click (короткий), hover (тихий), error (negative), success (positive) | Phase G integration |

#### Refactor target экранов

Все экраны должны быть свдены к design system **до Phase J**:
- StartMenu
- Combat UI (actions panel, party HUD, enemy slots)
- Inventory / Sheet / Spells (3-tab overlay)
- DoorPrompt
- GoldHud / LootToast / RestToast / LevelUpToast
- PartyHud (портреты + HP/mana bars)
- Quest Journal (Tier-1 Q2)
- Town Screen (Phase E)
- Overworld Map UI (Phase H)
- Settings menu (Phase G)
- Combat hover-info tooltips (Tier-1 Q3)

#### Accessibility

В Phase J включается accessibility minimum:
- **Font size scaling** (3 уровня: normal / large / extra-large)
- **Colorblind options** — palette toggle для нарушений цветовосприятия
- **Key remap** — пользователь меняет hotkeys в Settings
- **Focus states** — visible keyboard navigation outlines

Без accessibility в 2026 indie теряет до 10% potential audience и попадает
в негативные обзоры. Дёшево, обязательно.

### Почему UI Consistency Pass критичен

Modern игроки судят UI **первыми 5 минутами**. Refund risk без consistency
высокий. Steam Next Fest top-pick требует visible polish. Streamers
замечают UI глюки и упоминают их в обзорах.

**Без UI pass — не попадаем в commercial-viability threshold.** См.
обоснование в Phase J BACKLOG.

---

## 11. Звук

Демо — **без звука**. Добавим после первого плейтеста, когда поймём ритм.

---

## 12. Скоуп демо

Цель play-time — **~1 час на прохождение**.

| Элемент | Объём |
|---|---|
| Город (хаб) | 1 — ~10 NPC, 2–3 шопа, таверна, храм, тренеры классов |
| Ручной «рассказывающий» данж | 1 — связан с main-квестом |
| Procedural данжи | 2–3 |
| Радиант-квест-генератор | 3–5 типов («убей босса», «принеси предмет», «зачисти лагерь» и т.п.) |
| Региональное событие | 1 — нашествие/культ с реакцией мира |
| Главный квест | 1 ветка, 3–5 миссий |
| Классы | 4 |
| Заклинания | 10–15 |
| Враги | 8–12 типов |

Цель — потрогать **все ключевые механики**: бой, магия, прокачка, тренировка, расписания, динамическое событие, ручной vs proc-контент.

---

## 13. Технологии

- **Стек:** Vite + TypeScript.
- **UI:** React (для меню/инвентаря/диалогов/листа персонажа — там React удобен).
- **Игровой viewport:** Canvas + raycaster (Wolf3D-style, грид-дискретный с анимацией перехода между тайлами).
- **State:** простой глобальный store + подписка для React-панелей (Zustand или собственный).
- **Сохранения:** `localStorage` / `IndexedDB`.
- **Платформа:** VK Play (HTML5).

### Стратегическое решение: остаёмся в вебе для демо и первого ship-релиза

**Зафиксировано 2026-04-30.** Не переключаемся на Unity/Godot/native. Web-стек покрывает все наши нужды до релиза включительно.

**Почему web достаточен для нашего жанра:**

- Раскастер O(width × steps) ≈ 30k оп/кадр + floor-cast 16k pixel writes/кадр — **на порядок-два от лимитов** JS-движка. Headroom большой.
- Жанр (turn-based, retro-pixel, single-player, 1 локация в кадре) **не имеет претензий** к веб-производительности. Не требует hi-fi shaders, real-time multiplayer, тысяч актёров, console-port.
- VK Play — **профильная платформа** для HTML5-игр.
- Steam-релиз через **Electron-обёртку** (~100MB бинарь) — стандартный путь для инди-CRPG (Stoneshard и др. так и шипятся).
- itch.io — нативный HTML5.
- Mobile — браузерная поддержка + touch UI overlay (отложено до post-демо).
- Консоли — не цель v1.

**Что мы теряем при переходе на движок (и зачем):**

| Преимущество web | Что теряем при переходе |
|---|---|
| HMR, F5 → видишь изменение | Unity цикл 30-90с компиляции |
| URL-шаринг плейтеста (5 сек) | Build → upload → install для каждой сессии |
| AI-арт seamless (drop PNG в `public/`) | Engine asset-import pipeline на каждую итерацию |
| Bundle 1-3MB | Unity-WebGL ~30-50MB на ровном месте |
| 60% engine work уже готов | Перепиывать combat, raycaster, UI, save → 3-6 мес |

В контексте «соло-dev + AI velocity» **web — главный stat-multiplier**.

**Когда web БЫ причинил боль (наши кейсы):**

| Условие | Наш кейс |
|---|---|
| Нужны hi-fi graphics + шейдеры | ❌ retro pixel-art |
| Real-time multiplayer / netcode | ❌ single-player |
| Консольный port обязателен | ❌ VK Play + Steam достаточно |
| Тысячи актёров одновременно | ❌ turn-based, 4-7 в кадре |
| Огромные текстурные атласы | ❌ пиксель-арт |
| Driver-level integration | ❌ |

Все условия болевые **не применимы**.

### Чек-лист дистрибуции (Phase G)

1. **Electron-build pipeline** — упаковка демо в Steam-ready бинарь. ~2 дня настройки + auto-build script. **Сделать тестовый build после Phase B**, чтобы открыть проблемы заранее, не в релиз.
2. **Save-пайплайн валидация** — `localStorage` (~5MB лимит) хватит, IndexedDB резервно. Electron получает full filesystem.
3. **Audio production** — Web Audio API + pre-decoded WAV/OGG. Multi-channel, sfx-pool. Не упрётся.
4. **Window/fullscreen** — Electron + Fullscreen API в браузере. Тестируем оба режима.
5. **Cross-OS test** — Win + macOS + Linux через Electron build CI.

### Когда МОЖЕТ потребоваться смена движка (после первого ship'а)

- Если конкретный сценарий упрётся в производительность (не предвижу — но если 100+ NPC будут одновременно рендериться в одном кадре, мы пересмотрим)
- Если потребуется консольный port (PS/Xbox/Switch) — Godot реалистичен поскольку GDScript похож на TS-стиль логики
- Если делаем sequel с **другим** жанром (real-time action, hi-fi 3D)

В пределах этого продукта: **web, web, web**. Engine-switch — стратегия для следующих игр, не для шипа этой.

### Архитектура (черновик)
```
src/
  engine/
    raycaster.ts      рендер first-person
    grid.ts           сетка, столкновения, видимость
    time.ts           игровые часы + tick расписаний
    input.ts
    state.ts          глобальный store
  world/
    map.ts            тайл-карта (стены, двери, объекты)
    generator.ts      процедурные данжи
    schedule.ts       расписания NPC
    events.ts         dynamic events
  party/
    character.ts
    classes.ts
    skills.ts
  combat/
    encounter.ts      turn-mode
    actions.ts
  magic/
    spells.ts
    spellbook.ts
  ui/                 React-компоненты
    Hud.tsx
    Inventory.tsx
    CharacterSheet.tsx
    Dialog.tsx
    TownMenu.tsx
  data/
    classes.json
    spells.json
    monsters.json
    quests/           authored quest scripts
    quest-templates/  proc quest templates
  main.tsx
  App.tsx
```

---

## 14. VK Play — отложено

Специфика платформы (формат загрузки, SDK, авторизация, лидерборды, монетизация) — **отложено до момента, когда демо пощупаем**. Перед публикацией сделать research-задачу.

---

## 15. Темп и команда

- **Соло** разработчик + Claude как пара.
- Часы в неделю — гибко, без жёстких сроков.
- Подход — milestone-based, не deadline-based.

---

## 16. Roadmap демо (milestone-based)

### M1 — Скелет рендера (~1–2 недели)
- Raycaster в Canvas
- Один статический данж (hand-drawn ASCII-карта → парсинг)
- Движение (вперёд/назад/strafe), повороты, анимация перехода
- Компас и мини-карта

### M2 — Партия и базовый бой

**Phase 1 (текущая)** — создание партии и HUD
- Экран создания партии: класс / пол / портрет / имя / 3d6-roll статов / перебросить
- Плейсхолдер-портреты (цветные блоки с глифом класса)
- Сцена-роутер: `creation` → `dungeon`
- Party HUD в данже: 4 портрета + HP/mana бары

**Phase 2** — враг в данже
- Тип данных Enemy + размещение скелета на тестовой карте
- Раскастер с биллбордами для спрайтов
- Подключение `skeleton-idle.png` (уже сгенерирован)
- Line-of-sight детекция

**Phase 3** — бой
- Combat state machine
- Инициатива по DEX, очерёдность ходов
- Автоповорот к врагу при триггере
- Меню действий: Attack / Defend (Cast/Run disabled)
- Формула урона + промахи + криты
- Combat log
- Состояния `unconscious` / `dead`
- Спрайты hit/attack/death через анимацию (используем сгенерированные кадры)
- Wipe партии → текущий ход к храму отложен в M3

**Скоуп врагов в M2:** только скелет. Остальные типы — после плейтеста.

### M3 — Время и мир
- Game-clock + action-cost
- Сон/ждать
- Город-хаб с одним NPC по расписанию
- Таверна (сейв + сон)
- Храм (воскрешение)

### M4 — Магия и инвентарь
- 10–15 заклинаний
- Инвентарь, лут с врагов, зелья
- Spellbook, изучение из книг

### M5 — Контент и симуляция
- Тренеры классов
- 1 ручной «рассказывающий» данж
- 1 процедурный генератор данжей
- 1 главная квест-ветка (3–5 миссий)
- Радиант-генератор побочек
- 1 динамическое событие

### M6 — Полировка
- Пре-генерация всех портретов/спрайтов в финальном стиле
- Балансировка
- Плейтест → итерации

---

## 17. Балансовая философия (зафиксировано 2026-05-01)

Этот раздел — рамки, под которые проектируется контент демо (монстры,
заклинания, предметы, встречи). Все цифры впервые верифицируются на
этапе balance-pass после M3-M4 (см. §16).

### Целевой контент демо (1 час play-time)

- **Монстры:** 8 типов
  - 3 слабых (волк / гоблин / паук) — пушечное мясо
  - 3 средних (зомби / скелет-воин / орк) — требуют тактики
  - 2 сильных (тролль или огр + 1 уникальный мини-босс)
  - Финальный босс (см. ниже) — отдельный 9-й слот
- **Заклинания:** 10
  - Маг 6: Magic Arrow, Fireball, Lightning, Sleep, Shield, Magic Missile
  - Жрец 4: Cure Light Wounds, Bless, Smite, Protection
- **Предметы:** ~25
  - 8 weapons (sword/axe/staff/dagger × 2 уровня)
  - 4 armor, 4 shields, 3 accessories
  - 4 consumables (potions/scrolls)
  - 2 quest items

### Встречи и pacing

- **70% challenge / 30% filler.** Каждая «challenge»-встреча требует
  активного ресурс-менеджмента; каждая «filler» — простой grind для XP
  без напряжения. В демо это даёт ~30 серьёзных боёв + ~15 лёгких.
  Гриндинг разрешён, но потолок естественный (filler-зоны конечны).
- **Все встречи static** (демо). Spawn-зоны и random-encounters —
  Phase E+ при подходе к outdoor-картам.
- **Длина боя варьируется**: слабые враги падают за 2–3 раунда,
  средние 4–6, сильные/боссы 8–12. Утомлять не должны — ритм важнее
  глубины.

### Resource economy

- **Мана:** беречь, не «играй магией свободно». На rest у костра
  восстанавливается полностью (как HP), но **между костровыми точками
  пройти можно только с экономным расходом**. Spell costs калибруются
  так, чтобы за рейд между костровыми зонами маг успевал кастануть
  ~6–10 заклинаний на full pool. Конкретные cost-tier в spell-list.
- **Зелья:** редкие и дорогие. Emergency-only, не daily-driver.
  Drop chance низкий (5–15% per encounter), цена в магазине высокая
  (50–200 GP за HP-pot). Лечение в основном через жреца / костёр.
- **HP:** на уровне «manageable single-hero loss». Если 1 герой
  падает, бой продолжается; калибровка damage / pool такая, что
  3-херойная партия выживает в типичной встрече без серьёзной
  угрозы wipe (но heavy-encounter всё равно опасен).

### Партия и классы

- **«Любая партия живая»** — нет обязательных классов. Партия из
  4 магов должна проходить демо (через debuff/AOE-стратегию), партия
  из 4 рыцарей тоже (HP-стенка + потионы), классическая 1+1+1+1
  работает прямолинейно. **Никаких механик «без жреца партия
  не выживет».** Это сильное design-constraint:
  - Heal должен быть доступен через расходники / костёр / магию /
    регенерацию по уровню — несколько каналов.
  - Каждый класс должен иметь свою «answer» к общим угрозам
    (например, бой с группой слабых: knight = AOE-удар, rogue =
    multi-target, mage = fireball, cleric = smite).
  - Бой не должен требовать конкретной стат-комбинации (например,
    «нужен >15 INT иначе fireball не пробивает»).
- **Death penalty:** воскрешение в храме в Phase E.21. Цена смерти
  — **подвешено**, обсудим перед Phase E. Калибровка зависит:
  если воскрешение дешёвое и быстрое, бои могут быть пиковее.
- **Level desync** между героями (мёртвые не получают XP) —
  **подвешено**, мониторим по плейтесту.

### Финальный босс

- В демо **есть** финальный босс — culmination 1 главной квест-ветки.
  3–5-фазная встреча, требует использования всех 4 классов в их
  ролях (или эквивалентной альт-стратегии при alt-партии). Мана
  должна быть истощена к концу боя — это пик ресурс-кривой демо.

### Difficulty scaling — на потом

- Для демо: **fixed-tier** по биому/уровню данжа. Этаж 1 = level 1–3,
  этаж 2 = level 3–5 и т.д.
- В перспективе **полной игры**: смотрим в сторону Skyrim/Oblivion
  scaling (враги масштабируются с уровнем партии) — окончательное
  решение после остальных механик и первого playtest данных.

### Retreat-механика — подвешено

Не выбрана модель retreat. Опции:
- A: Free retreat (M&M).
- B: Retreat costs a turn / item / chance of opportunity-attack.
- C: % шанс fail → enemies free hit.
- D: Cannot retreat (Eye of the Beholder, Lands of Lore).

Решим после первого playtest нескольких серьёзных встреч.

### Кривая уровней и эндгейм (зафиксировано 2026-05-01)

Целостный дизайн объединяет **4 источника вдохновения**: M&M (core feel)
+ D&D (статы и progression) + Diablo (loot rarities + named uniques) +
**JRPG-spirit endgame** (опциональное супер-сложное содержание + true
ending). 3 первые — натурально совместимы. JRPG-спирит требует
компрессии: literal 100-level curve работает только для 50+ часов
контента (FF, Persona, DQ), у нас 6-10 часов full release — нужна
компактная кривая.

#### Level cap = **20**

| Этап | Уровни | Время в full release | Контент |
|---|---|---|---|
| Стартовая зона | 1-3 | 0-1 ч | Tutorial-зона, m1 floor 1 |
| Раннее приключение | 4-7 | 1-3 ч | m1 deeper, первый город |
| Середина игры | 8-12 | 3-6 ч | 2-3 region dungeons, main quest peaks |
| Финал main quest | 13-16 | 6-8 ч | Final dungeon, main final boss |
| **🌟 Heroic / Endgame** | **17-20** | **+1-3 ч (опционально)** | **3-5 super-dungeons, hidden bosses** |

Каждый level-up значим (HP +4, mana +2; на уровнях 3/6/9/12/15/18 —
+1 атрибут). За 20 уровней игрок ощущает чёткую дельту силы; калибровать
20 тиров реалистично; эндгейм имеет смысл (level 17+ требует тактики +
правильного билда + лучшего снаряжения).

**Демо (1 час play):** партия достигает level 4-6, заканчивается на
m1 demo-boss. Endgame не разблокируется (это full release feature).

#### Endgame Structure — Phase I (full release only)

После завершения main quest **открываются 3-5 опциональных супер-данжей**
в карте региона, каждый с уникальной темой, super-boss и named legendary
артефактом.

Рабочий концепт (рабочие названия):

| Данж | Тема | Super-Boss | Reward |
|---|---|---|---|
| ⛓ **Костяная Цитадель** | Undead | Lich | 2 named uniques |
| 🔥 **Кратер Демона** | Fire / chaos | Balor | 1 legendary артефакт |
| ❄️ **Ледяной Шпиль** | Frost | Frost Giant Lord | Уникальный класс-spell |
| 🌑 **Бездна** | Cosmic horror | Mind Flayer Elder | Secret class trait |
| 👁 **Пирамида Тысячи Глаз** | True final | True Beholder | TRUE ENDING unlock |

Каждый требует **level 17-20** + хороший базовый шмот. Игрок encourage'd
сначала фармить экипировку, потом идти.

#### True Ending hook

Если игрок пройдёт **3+ из 5** super-данжей → разблокируется финальная
встреча «Behind The Veil». Главный антагонист main quest был
марионеткой — настоящая угроза в другой плоскости. Final-final boss
+ True Ending cinematic.

Это классический JRPG-хук — даёт причину играть дальше, не делая
literal 100 levels.

#### Лут в эндгейме (Diablo-стиль вместо paragon-leveling'а)

Уровни capped at 20, но **прогресс не останавливается**:
- Каждый super-данж дроп уникальный **named legendary item**
- Эти артефакты меняют билд (не +stats, а механика — «caster тратит
  HP вместо mana» / «при крите воскрешает павшего на 1 ход» / «удвоенный
  AOE радиус»)
- Полная коллекция = perfect build chase
- Эквивалент JRPG «Pandemonium Warden / Absolute Virtue» и Diablo
  paragon endgame, но через предметы а не уровни

#### Контентные цели — обновлены

| Категория | Демо | Full release | Доп. за эндгейм |
|---|---|---|---|
| Монстры | 8 + 1 boss | 25-30 | 5 super-bosses (часто apgrade существующих архетипов) |
| Заклинания | 10 | 30-40 | + 1-2 unlockable через super-dungeon |
| Предметы | 25 base + 4-6 uniques | 60-80 + 12-15 uniques | + 5-8 **legendary** артефактов |

**Tier 5 — Legendary** добавляется к loot-системе только в эндгейме (поверх
common/fine/rare/unique, см. design-discussion 2026-05-01).

### Совместимость с уже зафиксированной балансовой философией

- ✅ **70/30 challenge/filler** — super-dungeons = 100% challenge
- ✅ **«Каждый бой = challenge»** — эндгейм усиливает
- ✅ **Resource economy: мана беречь** — в super-dungeons mana critically
- ✅ **Зелья rare+expensive** — endgame потребует точного расхода
- ✅ **«Любая партия живая»** — endgame items сделают alt-партии viable
- ✅ **Финальный босс есть** — main final (level 15) + True ending finale (level 18-20)
- ✅ **Difficulty scaling fixed-tier** — super-dungeons fixed-tier при level 17-20

Никаких конфликтов. Эндгейм-структура аккуратно встраивается.

### Риски при реализации (для дисциплины)

1. **Соблазн добавить уровни** — «давайте 30». Размывает прогресс. **Держим 20**
2. **Соблазн копи-пейстить super-dungeons** — каждый ДОЛЖЕН иметь
   уникальную тему, механику, награду. Иначе эндгейм = grind
3. **Соблазн дать legendaries в main quest** — убивает power curve.
   **Legendaries только из эндгейма**
4. **Соблазн скейлить врагов по уровню партии** — super-dungeons
   **fixed-tier** на level 17-20, не подстраиваются

---

### Стоимость баланса (оценка)

- Контент-разработка (монстры/заклинания/предметы до целевых цифр):
  **~12 сессий**.
- Чистый balance-pass для 2–3-этажного финального подземелья:
  **8–15 сессий = 25–40 часов**. Включает 5–10 итераций
  «playtest → tune → playtest».
- Удешевление: внешние playtester'ы (друзья) дают +1–2 параллельные
  итерации на каждое касание.

---

## Modern GD wins — обязательно в демо (зафиксировано 2026-05-01)

Без следующих 4 пунктов современный игрок воспринимает retro-эстетику
как «разработчик не умеет в QoL», а не как «олдскул». Это критично для
коммерческой жизнеспособности на VK Play / Steam.

### Tier 1 — must-have для демо

| QoL | Откуда | Сессий | Зачем |
|---|---|---|---|
| **Save anywhere** (autosave каждые 5 мин + manual) | все совр. RPG | 1 | M&M-style «save in tavern only» убивает retention в 2026. Костёр оставляем как «full rest», но manual save доступен везде |
| **Quest journal с active highlight** | Skyrim, Witcher 3 | 2 | После недели возврата игрок не бросит — сразу видит «куда идти». Список objectives с current focus |
| **Hover-info на враге в бою** | Witcher 3, BG3 | 1 | HP-bar + статусы под спрайтом. Игрок знает «остался 1 удар» — это тактика, а не интуиция |
| **Smooth difficulty curve** | непрерывно | в balance-pass | Никогда не упереться в стену; всегда есть «следующая возможность» (alt-маршрут, легче-враг, новая локация) |

**Итого: ~5 сессий + balance-pass.** Включить в Phase A overflow (Game-clock + остальные блокеры) и Phase G (полировка перед релизом).

### Tier 2 — сильное добавление, но после V1 демо

| QoL | Стоимость | Когда |
|---|---|---|
| Dialogue choices с personality (BG3-style) | 3–4 сессии | После Phase E.17 NPC dialog, если main quest нарратив принят с разветвлениями |
| Environmental storytelling — книги в локациях, lore в item descriptions | непрерывно, тонким слоем | По мере добавления контента |
| Dynamic music — combat / town / exploration темы | 2 сессии | После Phase G.29 Sound |
| Bestiary с лорой — разблокируется по убитым | 2 сессии | После demo, в full release |
| Achievement system | 2 сессии | В Phase G перед публикацией |
| Tutorial via doing (не manual) | 3 сессии | В Phase G перед публикацией |

### Tier 3 — НЕ для нашего проекта

- Crafting (alchemy / blacksmithing) — overkill для скоупа демо, может в full release
- Multiple endings — требует разветвлённого квеста
- Romances — не работает с slot-based party без individual portraits в диалоге
- Cinematic cutscenes — AAA-fluff
- Voice acting — бюджет огромный
- Procedural radiant quests — после демо, Skyrim-style

### Living world — главный differentiator (см. §9)

Tier-1 plus Tier-2 modern QoL — это «обязательная гигиена». Реальный
hook для маркетинга — **living world**. См. §9 (draft) и §1 (пилар №1).

---

## 18. Открытые вопросы / решения позже

**🚨 Стратегические (блокируют ~30% оставшегося scope):**
- **Phase D.16 — Puzzle Infrastructure**: добавляем à la Grimrock 1
  (pressure plates / levers / hidden walls / item-on-pedestal) или
  остаёмся pure tactical-combat-CRPG (Wizardry-like). Решить **ДО**
  начала Phase E. Cost = 10–12 сессий. См. BACKLOG D.16
- **Main quest нарратив для демо** — кто антагонист, цель партии, 3–5
  миссий. Блокирует Phase E.22, E.23 и финального босса
- **C.10 Non-combat скиллы** — какие 4 скилла? Формула dice-roll? Какой
  контент даёт checks (locked doors, hidden passages, lore-runes)?

**Балансовые (см. §17):**
- **Цена воскрешения в храме** (см. §8 hybrid save)
- **Штраф за wipe** — что теряет игрок при revert к last hard-save (% gold? день? random item?) (см. §8)
- **Casual Mode UX** — где toggle, какой ачивмент за hardcore (см. §8)
- **Retreat-механика** (A free / B cost / C %fail / D nope)
- **Допустимый level desync** между героями
- **Difficulty scaling: fixed vs Skyrim-style** для полной игры

**Системные:**
- Конкретные формулы инициативы и урона в бою
- Точные коэффициенты XP за разные источники
- **E.22 quest-структура** — linear или branching? Формат journal?
- **E.20 магазины** — динамика инвентаря? Ротация?
- **E.19 trainers** — стоимость уровня в GP по уровням?
- **D.15 procedural dungeon** — алгоритм (BSP / cave-automaton / template-based)?
- **D.12 keys+locks** — типы ключей? Lockpick skill-check vs brute-force?
- **E.17 NPC dialogue** — branching tree или linear?
- **E.16 city layout** — квартал / улица / hub?

**Отложено за пределы демо:**
- Расы и их модификаторы (после демо)
- Школы магии (после демо)
- Расширение до M&M-семёрки атрибутов (после демо)
- Звук (после первого плейтеста)
- VK Play SDK и монетизация (перед публикацией)
- Локализация (RU обязательно, EN — опционально)

---

## Принципы решения спорных вопросов

1. **Глубина через простые системы, взаимодействующие друг с другом** — не через число фич.
2. **Игрок в драйверском кресле** — последствия его действий персистентны и заметны.
3. **Ретро не маскирует мелкость, а формирует язык** — пиксельные ограничения = дизайн-инструмент.
4. **Демо доказывает механики, а не размер** — лучше 1 час с глубиной, чем 3 часа коридора.
