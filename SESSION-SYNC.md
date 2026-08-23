# Синхронизация сессий (multi-chat)

> **Читать первым** при открытии нового чата по этому репо.  
> **Дата среза:** 2026-08-20  
> **Ветка:** `master`  
> **Цель файла:** один источник «где мы сейчас», чтобы чаты не расходились.  
> **Плейтест / воронка:** [PLAYTEST-ANALYTICS.md](./PLAYTEST-ANALYTICS.md) — SQL-ритуал, снимок когорты, гипотезы.

---

## Вердикт дня

**Демо-путь играбелен end-to-end** на zone-split картах.  
New Game → intro → `m1-entry` → Баюн → (сайды в `m1-scales`) → `m1-garrison` → минотавр → ключ → Q → колдун → Баюн → `demo-win`.

**От публичного / friends-demo отделяет не архитектура, а опыт:** плотность и ритм карт, финальный beat (outro), звук P0, menu leaks (Test Room / Exit), честный проход 35–45 мин.

Оценка готовности (грубо):

| Слой | ~% | Комментарий |
|---|---:|---|
| Combat core + demo-ростер | 90 | 10 типов; механики + UI-читаемость |
| Demo-путь (логика / win) | 85 | Zone-split + `cat-bargain` + `demo-won` |
| Demo-путь (опыт / level design) | 55 | Карты живые, но расстановка ещё не «демо-качество» |
| UI / оболочка | 80 | Партия full-height, квест у миникарты; wipe/settings ок |
| Арт врагов / антураж | 80 | Канон на месте; точечный visual QA |
| Звук | 55–60 | Music beds ок; SFX по брифу ~половина |
| Demo framing (outro) | 40 | Только диалог «Демо пройдено» — нет катсцены конца |
| Friends playtest / публичный релиз | 60 | Телеметрия в Neon жива; cohort ~14; 1 clear; Test Room ещё в меню |

---

## Demo-путь (канон для NG)

1. **Меню** → «Начать игру» → рекомендованная партия или создание (4 героя).
2. **Старт:** `DEMO_START_MAP = m1-entry` + intro-катсцена (`CUTSCENES.intro`).
3. **Баюн** (`m1-bayun`) → main `cat-bargain` (+ sides: `hidden-cache`, `quiet-niche` в `m1-scales`).
4. **Казематы** (`m1-garrison`) → **Яма минотавра** (`m1-minotaur`) → рог → ключ у Баюна.
5. **Q-дверь** → **Чертог** (`m1-crimson`) → Багровый колдун (`crimson-slain`).
6. **Demo-win:** диалог Баюна → флаг `demo-won` → узел `demo-win` (пока текст, **без outro-катсцены**).

**Двери (live `*.meta.json` / `DOOR_LINKS`):**

| От | Куда |
|---|---|
| `m1-entry` @ 31,10 | → `m1-bayun` |
| `m1-bayun` @ 13,17 | → `m1-scales` (сайды) |
| `m1-bayun` @ 13,1 | → `m1-garrison` (main) |
| `m1-bayun` @ 26,8 | → `m1-crimson` (ключ) |
| `m1-garrison` @ 37,15 | → `m1-minotaur` |

Схема зон: [art/dungeon-zones-v1.md](./art/dungeon-zones-v1.md).

**Legacy (на диске, не NG):** монолит `m1-dungeon` / `m1-test.txt`, `m1-golem`, `m1-necro`, `m2-overworld`.  
**Dev:** «Test Room» → `test-room` (спрятать перед внешним линком).

---

## Что считать каноном сейчас

### Документы направления

| Док | Роль |
|---|---|
| [DEMO-DIRECTION.md](./DEMO-DIRECTION.md) | Scope демо: crawl-first |
| [DEMO-ENEMY-ROSTER.md](./DEMO-ENEMY-ROSTER.md) | Утверждённый бестиарий |
| [DEMO-ENEMY-GAMEPLAY.md](./DEMO-ENEMY-GAMEPLAY.md) | Баланс v0.2 (числа в коде могли уехать — сверять playtest’ом) |
| [BACKLOG.md](./BACKLOG.md) | Задачи / session log |
| [PLAYTEST-ANALYTICS.md](./PLAYTEST-ANALYTICS.md) | Воронка Neon: SQL, выводы, гипотезы |
| [art/dungeon-zones-v1.md](./art/dungeon-zones-v1.md) | Зоны + двери |
| [art/sound-brief.md](./art/sound-brief.md) | Звук: бриф + MVP |
| [art/font-pairs.md](./art/font-pairs.md) | UI-шрифты (Forum + Alegreya; Handjet только лого) |
| Этот файл | Срез «где мы» для чатов |

### Враги в коде (`src/data/enemies.ts`)

| Глиф | Тип | Где |
|---|---|---|
| `k` | kobold-scavenger | entry / mid |
| `z` | snake-man | scales |
| `a` | gargoyle | mid |
| `s` | black-slime | mid |
| `e` | flying-eye | mid |
| `t` | cave-troll | garrison |
| `b` | black-knight | почти только crimson |
| `v` | night-lady | scales (side) |
| `m` | labyrinth-minotaur | `m1-minotaur` |
| `c` | crimson-sorcerer | `m1-crimson` |

### Звук

- Движок: `src/engine/audio.ts` + `MusicDirector`.
- Music: `mus_menu`, `mus_dungeon_explore`, `mus_combat_loop`, stingers.
- **Не закрыто по брифу:** combat start, enemy death, level-up, loot, campfire, spell cast/impact, miss (файл есть — проверить wiring), вариации hit/step.

### UI (актуально 2026-08-04)

- Party HUD: колонка слева **на всю высоту**, портреты растягиваются; класс · ур. в одну строку.
- Quest tracker: **слева от миникарты** (внутри `Hud`), не top-left поверх партии.
- Wipe: очнуться у костра / начать заново / меню; hard-save только у костра.
- Шрифты: Forum (display) + Alegreya (body); Handjet — лого меню.

---

## Что НЕ трогать / не путать

1. **Living world / город / эпос / overworld** — вне scope демо.
2. **`test-room` в меню** — dev; убрать или DEV-only перед VK/itch.
3. **Candidates** (`public/**/_candidates/`, `recordings`, `*.7z`) — не в git / не в dist.
4. **Пазлы (D.16), trade, class skills C.10** — не блокеры демо; не раздувать scope.
5. **Legacy карты** `m1-golem` / `m1-necro` / монолит — не путать с NG-путём.

---

## Ближайшие приоритеты (синхрон для всех чатов)

> Обновлено 2026-08-04 после аудита «что отделяет от демо».

**P0 — перед любым внешним глазом**
1. Спрятать Test Room; починить/убрать Exit в браузере.
2. Убрать видимые «Phase C.10 / позже» из листов героя/заклинаний.
3. Один полный проход золотого пути с таймером и заметками.

**P1 — сердце демо**
4. **Level design:** монстры, объекты, лут, ритм комнат по всем живым зонам.
5. Баланс **как следствие** прохода (не в вакууме); цель длины 35–45 мин.
6. **Outro-катсцена** после победы над колдуном + ясный конец демо.
7. **Звук P0** по `art/sound-brief.md` (бой + прогрессия + лут/костёр).

**P2**
8. Visual QA idle/VFX; narrative polish Баюна без новых систем.
9. Smoke checklist + production URL без debug-кнопок.

**P3 — после друзей / по данным**
10. По [PLAYTEST-ANALYTICS.md](./PLAYTEST-ANALYTICS.md): навигация/pacing `m1-entry` (H1/H3); не баффать бой по топу (H2). Тонкая UI-полировка; D.16 / trade — только если данные кричат.

---

## Что изменилось с 2026-07-27

- ✅ Zone-split канон: старт `m1-entry`, двери через `*.meta.json` (не монолит `m1-dungeon`).
- ✅ Defeat/campfire cycle: wipe UI + `restartRunWithParty` / сейв у костра.
- ✅ Settings: панели как в StartMenu; shared `ControlsHelp`; confirm выхода без сейва у костра.
- ✅ UI: Forum/Alegreya; party full-height; quest tracker у карты; floaters/HP-chrome правки.
- ✅ Enemy damage buff pass (ранний armor съедал урон — числа в `enemies.ts` уехали от doc v0.2).
- 🟡 Карты заселены, но **не финальный level-design pass**.
- ✅ Outro-катсцена + playtest modal.
- ✅ Friends telemetry → Neon (`/api/playtest`); pending/retry; Continue пишет сессию. Срез: [PLAYTEST-ANALYTICS.md](./PLAYTEST-ANALYTICS.md).
- 🟡 Звук P0 бриф — не закрыт.
- 🟡 Плейтест: 1 clear (~176 мин), мало кто доходит до Баюна; цель 35–45 мин не подтверждена.

---

## Правила обновления этого файла

После заметной сессии:

1. Обновить **дату среза** и вердикт.
2. Добавить буллеты «что изменилось».
3. Поправить таблицу приоритетов.
4. Зеркалить крупные факты в `README.md` и `BACKLOG.md`.

Не дублировать весь GDD — только **операционный срез**.
