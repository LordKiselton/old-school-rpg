# vk-rpg

Tactical first-person grid CRPG в стиле Might & Magic + современные QoL.
Pixel-art, dark fantasy, party of 4, для VK Play + Steam.

**Формула проекта:**
```
vk-rpg = M&M по душе  +  Grimrock по scope  +  Skyrim по живости мира
       + современные QoL (journal / autosave / hover-info / smooth curve)
```

Главный differentiator — **living world в pixel-art first-person CRPG**.
Никто другой в жанре этого не делает (M&M статичен, Grimrock без мира,
Pillars/Pathfinder события authored крупные). Наш hook для streamer'ов
и press.

---

## 📚 Канонические документы — читать в этом порядке

| Документ | Что внутри | Когда читать |
|---|---|---|
| **[GDD.md](./GDD.md)** | Game Design Document — все design decisions, видение, механики, балансовая философия, архитектура мира | Сначала. Полная картина проекта |
| **[BACKLOG.md](./BACKLOG.md)** | Список задач по фазам A-J + I (endgame), bucket-приоритизация, calendar, статус | После GDD. Что делать прямо сейчас |
| **[art/README.md](./art/README.md)** | Pipeline генерации арт-ассетов | Когда нужно генерить арт |
| **[art/*-prompt.md](./art/)** | Каноничные промпты для Midjourney / PixelLab по категориям (sprite / portrait / tile / sky / props / items / vfx) | Когда нужно сгенерировать конкретный ассет |

---

## 🚀 Quick Start (для нового compьютера)

### Установка

```powershell
cd <path-to-project>/vk-rpg
npm install
```

### Запуск dev-сервера

```powershell
npm run dev
```

Откроется на `http://localhost:5173` (или 5174 если занят порт). HMR
работает — сохраняешь файл, страница обновляется.

### Проверка типов

```powershell
npm run typecheck
```

### Баланс-симулятор

```powershell
npm run sim
```

Headless Monte-Carlo: импортирует РЕАЛЬНУЮ боевую математику + карту, гоняет
эталонную партию (`src/data/reference-party.ts`) по энкаунтерам первого
данжа N раз и печатает метрики (win-rate, угроза, KO, промахи, вайп, кривая
сложности). Источник правды один — не расходится с игрой. ИИ играет
оптимально → числа это «пол» сложности (живой игрок теряет ~2× больше).
Файл: `sim/balance.ts`.

### Production билд

```powershell
npm run build
```

---

## 🛠 Tech Stack

- **Vite** + **TypeScript** — bundler + типы
- **React** — UI слой (overlays, HUD, menus)
- **Canvas raycaster** (in `src/engine/raycaster.ts`) — Wolf3D-style first-person grid renderer
- **Zustand** (`src/engine/state.ts`) — глобальное состояние через `useGame`
- **No backend** — всё статика, save в localStorage

---

## 📂 Структура проекта

```
vk-rpg/
├── GDD.md                  ← Game Design Document (читать первым)
├── BACKLOG.md              ← Список задач + статус
├── README.md               ← Этот файл
├── art/                    ← Промпты для AI-генерации арта
│   ├── README.md
│   ├── sprite-prompt.md    ← Враги (бестиарий)
│   ├── portrait-prompt.md  ← Портреты героев
│   ├── tile-prompt.md      ← Тайлы стен/полов + outdoor биомы + topper
│   ├── sky-prompt.md       ← Skybox панорамы (day/morning/evening/night)
│   ├── props-prompt.md     ← Сундуки, костры, двери, и т.п.
│   ├── items-prompt.md     ← Иконки предметов
│   └── vfx-prompt.md       ← Эффекты (если нужны не procedural)
├── src/
│   ├── engine/             ← Raycaster, state, save, sprites, particles
│   ├── party/              ← Character logic, class definitions
│   ├── combat/             ← Combat engine, VFX hooks
│   ├── world/              ← Map registry, biomes, transitions
│   ├── data/               ← Static registries (ENEMIES, ITEMS, SPELLS, PROPS)
│   ├── ui/                 ← React components (overlays, HUD, menus)
│   ├── App.tsx
│   ├── main.tsx
│   └── styles.css
├── public/
│   └── sprites/            ← PNG ассеты (tiles, enemies, props, portraits, sky)
├── package.json
├── tsconfig.json
├── vite.config.ts
└── index.html
```

---

## 🧭 Где смотреть что

| Хочешь | Смотри |
|---|---|
| Формулу видения / позиционирование | `GDD.md §1` |
| Архитектуру мира (карта + город + данж) | `GDD.md §8.5` |
| Save-систему (hybrid: quit-save + hard-save) | `GDD.md §8` |
| Боевую систему (status effects + elemental + multi-attack) | `GDD.md §5` |
| Прокачку (level cap 20 + endgame) | `GDD.md §17` |
| Design System / UI Consistency | `GDD.md §10` |
| Балансовую философию | `GDD.md §17` |
| Открытые стратегические вопросы | `GDD.md §18` |
| Что делать прямо сейчас (bucket A/B/C/D) | `BACKLOG.md` (шапка) |
| Calendar до qualified-демо | `BACKLOG.md` (Реалистичный календарь) |

---

## 🎯 Текущий статус (обновлено 2026-06-15)

**Стратегический фокус сместился** с overworld/города на **полный вертикальный срез вокруг первого подземелья**. Замкнут часовой контур: создание партии → бой → лут → экипировка → квесты → классовые скиллы → ловушки → босс → награда.

**Закрыто:**
- Phase A (campfire/save/gold) + **экономика пайков** (отдых тратит ресурс)
- Phase B + **полный RPG-редизайн**: роли статов (STR/INT/DEX/CON/FAITH), руки L/R, двуручка/дуал-вилд, фокусы кастеров (staff/wand/tome), Diablo-инвентарь с hover-сравнением, ~25 предметов, динамические attrBonus → HP/мана
- Phase C.8-9 (XP/level-up); **C.10 частично** — скилл плута (замки + ловушки)
- Phase D.12 (doors) + **D.13 полный** (замки + ловушки на сундуках) + **полное первое подземелье 30×26** (крипта, ветвление+ворота, узкие коридоры, зал с колоннами, охраняемые сундуки, боссовая арена)
- Phase F MVP (4 spells) + **VFX-апгрейд** (динамический свет, world-space пыль, 3D-полёт снарядов, слеши)
- **Движок квестов** (main+side, журнал [J], трекер, награды, лор) — большой кусок Phase E
- **Боевой UI** (HP-бары врагов, клик-таргет, силуэты, иконки действий, механика «прикрыть союзника», единый конвейер урона combat+ловушки)
- **UI-оболочка**: навбар, меню настроек, флоу поражения (вайп→сейв/меню), крупные шрифты, очередь тостов, использование расходников, оконная миникарта + полная карта [M] как вкладка
- **Экран загрузки** (прелоад текстур) + магический фон главного меню
- **Баланс-проход №1–3** + **balance-симулятор** (`npm run sim`) + **рекомендованная партия** (эталон для тюна)
- **Живые враги**: агро + преследование по подземелью (без анимаций ходьбы), строй в глубину со слайдом в формацию, сторонне-корректные слоты, чистый вход в бой (отложенный старт), LOS-преграда стен, фейд пропсов в бою
- **Инициатива d20+DEX + засада** (перехват со спины → враги ходят первыми, «ЗАСАДА!»)
- **Спец-атаки голема** (размах-AoE + оглушающий удар) + статус «оглушён» (пропуск хода), крит-рефактор (был 25%/удар → ~8-10% от шанса крита), боевые статы в листе героя (крит/уклонение/инициатива), рандомизация целей врагов
- **Свет и тьма**: факелы на стенах (глиф `*`), подземелье темнее + smoothstep-туман тьмы (близко, плавно раскрывается), реалистичное мерцание
- **Широкоэкранный рендер** (убраны pillarbox-полосы: внутреннее разрешение + FOV по аспекту окна; пыль/слоты синхронны)
- **Переделанное меню** (космо-фиолетовый фон частиц без рамки, подменю, плейсхолдер «Аркана») + настройки (тряска/пыль/числа/полноэкран)
- **UI игрового экрана — направление D** (единая нижняя полоса, статус-иконки на портретах, шрифты ≥14px)
- Биом-арх + skybox + Front/back row + Particle VFX + Procedural icons + Test Room (отдельная карта-песочница)

**Ближайшие крупные задачи (для демо):**
- **Phase E**: город / NPC / диалоги / нарратив главного квеста (движок квестов уже есть)
- **Phase F combat expansion**: +6 заклинаний, книги, status effects, elemental + resistances
- Остальные классовые скиллы (рыцарь/маг/жрец) + locked doors
- D.11 +2 типа врагов + механика босса (сейчас стат-блок)
- Phase G шипинг: звук, локализация EN, VK Play SDK

**🚨 Pending strategic decisions:**
- Tone & themes · Main quest нарратив (антагонист, цель, 3-5 миссий)
- D.16 Puzzle Infrastructure (Grimrock-style — yes/no)
- Точечный баланс после плейтеста · Рефактор ядра под переносимость (отложен)

---

## 🔄 Миграция на другой компьютер / аккаунт

### Что копировать

```
✅ Весь vk-rpg/ кроме node_modules/
✅ Опционально: PersonalProjects/.claude/launch.json (config для Preview MCP)
```

### Что НЕ копировать

```
❌ node_modules/        — npm install создаст заново
❌ dist/                — build artifact
❌ .vite/               — cache
❌ *.log                — логи
```

### Чек-лист на новом компьютере

1. Клонировать / скопировать `vk-rpg/` папку
2. `npm install` в папке проекта
3. `npm run dev` — проверить что запускается
4. Открыть Claude Code в этой папке
5. Сказать Claude: «Прочитай README.md, GDD.md и BACKLOG.md — это контекст проекта»
6. Claude восстановит стратегический контекст из этих 3 документов
7. (Опционально) Скопировать memory-файл если хочешь сохранить prior conversations: `~/.claude/projects/.../memory/project_vk_rpg.md` — но это не критично, GDD/BACKLOG self-contained

### git

Проект **под git** (инициализирован). `.gitignore` исключает node_modules,
dist, .vite, *.log. Для облачного бэкапа — push на GitHub/GitLab.

---

## 🎮 Управление в игре (для playtest)

| Клавиша | Действие |
|---|---|
| `↑↓→←` / `WASD` | Шаг вперёд/назад, strafe (←→/AD), повороты (Q/E) |
| `I` | Inventory · `C` Character Sheet · `B` Spellbook |
| `J` | Журнал квестов · `M` Полная карта |
| `Esc` | Закрыть overlay |
| Навбар (низ экрана) | Кнопки тех же оверлеев для мыши |
| Клик по врагу / сундуку / костру | Таргет / открыть / привал (в радиусе 1) |
| Кнопки в бою | Атака / Заклинание / Предмет / Прикрыть союзника |

Управление по `e.code` (физические клавиши) — работает на любой раскладке.

---

## 🤝 Контрибьюция / Workflow

Соло-разработка + Claude как пара. Подход milestone-based.

При возобновлении сессии — Claude должен прочитать **GDD.md** и
**BACKLOG.md** для стратегического контекста. Текущая «точка входа в
работу» — в bucket-приоритизации шапки BACKLOG.
