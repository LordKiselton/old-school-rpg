# Синхронизация сессий (multi-chat)

> **Читать первым** при открытии нового чата по этому репо.  
> **Дата среза:** 2026-07-27  
> **Ветка:** `master` (`a5ebadd`)  
> **Цель файла:** один источник «где мы сейчас», чтобы чаты не расходились.

---

## Вердикт дня

**Демо-путь играбелен end-to-end.** New Game ведёт в основной данж с новым ростером, квестом Баюна, минотавром, Багровым колдуном и узлом `demo-win`.  
**Веб-билд на Vercel живой** после фиксов деплоя и boot (PNG ~29 MB tracked, `dist` ~37 MB).

Оценка готовности (грубо):

| Слой | ~% | Комментарий |
|---|---:|---|
| Combat core + demo-ростер | 90 | 10 типов в коде; механики + sim + UI-читаемость |
| Demo-данж / NG / demo-win | 85 | `m1-dungeon` → `m1-minotaur` / `m1-crimson`; квест `cat-bargain` + флаг `demo-won` |
| Арт врагов (4-pack) | 80 | Канон на месте; точечный visual QA по idle |
| Антураж стен (wall twins) | 85 | Арт + wiring в `BIOMES` / глифы карты / раскастер |
| Звук | 60 код / итерации | OGG в репо; music + core SFX подключены; бриф не закрыт полностью |
| Меню / boot / web deploy | 85 | Меню сразу; Vercel ок; loading-gate убран |
| Friends playtest / публичный релиз | 50 | Нет телеметрии; Test Room в меню; `Exit` = no-op в браузере |

---

## Demo-путь (канон для NG)

1. **Меню** → «Начать игру» → рекомендованная партия или создание (4 героя).
2. **Старт:** `m1-dungeon` + intro-катсцена.
3. **Баюн** → main-квест `cat-bargain` (+ side: `hidden-cache`, `quiet-niche`).
4. **Данж:** новый ростер на карте (`k z s e t b v …` в `m1-test.txt`).
5. **Яма минотавра** (`m1-dungeon|9,36` → `m1-minotaur`) → рог → ключ у Баюна.
6. **Чертог Колдуна Маски** (`m1-dungeon|5,25` → `m1-crimson`) → Багровый колдун.
7. **Demo-win:** диалог Баюна после `crimson-slain` → узел `demo-win`.

**Legacy (на диске, не в основном флоу):** `m1-golem`, `m1-necro`, старые флаги `golem-slain` / `necro-slain` в `state.ts`.  
**Dev-only:** кнопка «Тестовая комната» → `test-room` (весь ростер в витрине).

---

## Что считать каноном сейчас

### Документы направления

| Док | Роль |
|---|---|
| [DEMO-DIRECTION.md](./DEMO-DIRECTION.md) | Scope демо: crawl-first |
| [DEMO-ENEMY-ROSTER.md](./DEMO-ENEMY-ROSTER.md) | Утверждённый бестиарий |
| [DEMO-ENEMY-GAMEPLAY.md](./DEMO-ENEMY-GAMEPLAY.md) | Баланс v0.2 + читаемость боя |
| [BACKLOG.md](./BACKLOG.md) | Задачи / session log |
| [art/wall-decals.md](./art/wall-decals.md) | Настенный декор |
| [art/sound-brief.md](./art/sound-brief.md) | Звук: бриф + MVP-список |
| Этот файл | Срез «где мы» для чатов |

### Враги в коде (`src/data/enemies.ts`)

| Глиф | Тип | Где встречается |
|---|---|---|
| `k` | kobold-scavenger | данж, test-room |
| `z` | snake-man | данж, test-room |
| `a` | gargoyle | данж, test-room |
| `s` | black-slime | данж, test-room |
| `e` | flying-eye | данж, test-room |
| `t` | cave-troll | данж, test-room |
| `b` | black-knight | данж, test-room |
| `v` | night-lady | данж (side), test-room |
| `m` | labyrinth-minotaur | `m1-minotaur` |
| `c` | crimson-sorcerer | `m1-crimson` |

Спрайты: `public/sprites/monsters/<id>-{idle,idle2,attack,hit}.png`.

### Звук (код ✅, полировка 🟡)

- Движок: `src/engine/audio.ts` — music beds, `playSfx`, autoplay unlock.
- Ассеты: `public/audio/` — OGG (`mus_*`, `sfx_*`).
- **Не закрыто по брифу:** spell cast/impact, combat start, enemy death, loot, level-up и др. — см. `art/sound-brief.md`.

### Web / deploy

- `npm run build` — ок (~440 KB JS + public).
- Vercel preview: `*-git-master-*-team.vercel.app` (может быть Deployment Protection / SSO).
- Boot: меню без гейта на прелоад; фоновый `loadAllAssets`; фикс autoplay-retry storm.

---

## Что НЕ трогать / не путать

1. **Living world / город / эпос** — вне scope демо.
2. **`test-room` в меню** — для dev/playtest; убрать или спрятать перед VK/itch.
3. **Candidates** (`public/**/_candidates/`, `recordings`) — не в git / не в dist.
4. **Legacy карты** `m1-golem` / `m1-necro` — не путать с demo-путём.

---

## Ближайшие приоритеты (синхрон для всех чатов)

1. **Friends playtest:** отдельная ветка/URL + минимальная телеметрия (воронка до `demo_win`).
2. **Pre-public polish:** спрятать Test Room; починить/убрать `Exit` в браузере.
3. **Balance & length:** прогон demo-пути 35–45 мин; тюн по фидбеку.
4. **Звук:** добить P0 из брифа (без блокера на playtest).
5. **Visual QA:** оставшиеся idle/иконки по паспортам.

---

## Что изменилось с 2026-07-22

- ✅ Основной данж заселён **новым ростером** (не legacy скелет→голем→некро).
- ✅ **Demo-win** в диалогах и квестовой цепочке (`cat-bargain` → `crimson-slain` → `demo-won`).
- ✅ **Wall-decals** подключены в движке и расставлены на `m1-dungeon`.
- ✅ **Звук MVP** в коде (OGG, music, core SFX).
- ✅ **Web deploy:** даунскейл PNG, boot/autoplay фиксы, `dist` ~37 MB.
- 🟡 Квест Баюна обновлён, но длина/ясность — на плейтест.
- ❌ Телеметрия playtest — не начата.
- ❌ Публичный release checklist (VK/itch) — не закрыт.

---

## Правила обновления этого файла

После заметной сессии:

1. Обновить **дату среза** и вердикт.
2. Добавить буллеты «что изменилось».
3. Поправить таблицу приоритетов.
4. Зеркалить крупные факты в `README.md` и `BACKLOG.md`.

Не дублировать весь GDD — только **операционный срез**.
