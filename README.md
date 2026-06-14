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

## 🎯 Текущий статус

**Закрыто:** Phase A (campfire/save/gold) · Phase B (inventory/equipment/loot) · Phase C.8-9 (XP/level-up) · Phase F MVP (4 spells) · Phase D.12 (doors + map transition) · Биом-арх + skybox + door-fix · Front/back row · Particle VFX · 3-tab overlay · Procedural icons · Test Room

**Ближайшие 🟢 ready задачи:**
- Game-clock минимум (1-2 сессии, мост к Phase E)
- F.26 +6 заклинаний (Sleep / Shield / Magic Missile / Bless / Smite / Protection)
- F.27 Книги заклинаний
- F.28 Status Effects system MVP (5 эффектов)
- F.29 Elemental damage types + resistances
- D.13 полный — ловушки + замки на сундуках
- Sky 4:1 panorama (генерится)

**🚨 Pending strategic decisions:**
- Tone & themes (что игра «об этом»)
- Main quest нарратив (антагонист, цель, 3-5 миссий)
- D.16 Puzzle Infrastructure (Grimrock-style — yes/no)
- C.10 Non-combat skills (какие 4, формула)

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

### Если хочешь git

Проект **ещё не под git**. Рекомендую инициализировать перед миграцией:

```powershell
cd vk-rpg
git init
git add .
git commit -m "Initial commit: vk-rpg project"
# Push на GitHub/GitLab/etc. для облачного бэкапа
```

`.gitignore` уже настроен (исключает node_modules, dist, .vite, *.log).

---

## 🎮 Управление в игре (для playtest)

| Клавиша | Действие |
|---|---|
| `↑↓→←` / `WASD` | Шаг вперёд/назад, повороты 90° |
| `I` | Inventory overlay |
| `C` | Character Sheet overlay |
| `B` | Spellbook overlay |
| `Esc` | Закрыть overlay |
| Клик на портрет в HUD | Меню действий для героя |
| Кнопки на экране в бою | Attack / Cast / Item / Run |

---

## 🤝 Контрибьюция / Workflow

Соло-разработка + Claude как пара. Подход milestone-based.

При возобновлении сессии — Claude должен прочитать **GDD.md** и
**BACKLOG.md** для стратегического контекста. Текущая «точка входа в
работу» — в bucket-приоритизации шапки BACKLOG.
