# Синхронизация сессий (multi-chat)

> **Читать первым** при открытии нового чата по этому репо.  
> **Дата среза:** 2026-07-22  
> **Ветка:** local uncommitted (много изменений поверх `415dcb0`)  
> **Цель файла:** один источник «где мы сейчас», чтобы чаты не расходились.

---

## Вердикт дня

**Сильный день по combat-контенту и арту антуража.**  
Демо-ростер (10 типов) **играбелен в Test Room** с механиками, симом и (почти) полными 4-pack спрайтами.  
**Главный разрыв демо не закрыт:** New Game / основное подземелье всё ещё на legacy (скелет→голем→некро), а не на новом ростере.

Оценка готовности (грубо):

| Слой | ~% | Комментарий |
|---|---:|---|
| Combat core + новый ростер (тест-комната) | 85 | Механики + баланс v0.2 + UI-читаемость |
| Арт врагов (idle/attack/hit/idle2) | 80 | Канон на месте; часть idle ещё «ждёт визуального ОК |
| Антураж стен (wall twins) | 70 арт / 0 код | 7 декоров канон, wiring TBD |
| Звук | 20 доки / 0 код | MVP-бриф готов, ассеты не подобраны |
| Demo-данж / demo-win / квест | 35 | Legacy NG; заселение новым ростером — следующий крупный кусок |
| Меню / интро / loading polish | 60 | Правки в working tree (др. чаты) — не смешивать с crawl-core |

---

## Что считать каноном сейчас

### Документы направления

| Док | Роль |
|---|---|
| [DEMO-DIRECTION.md](./DEMO-DIRECTION.md) | Scope демо: crawl-first |
| [DEMO-ENEMY-ROSTER.md](./DEMO-ENEMY-ROSTER.md) | Утверждённый бестиарий (+ Night Lady как доп. цвет) |
| [DEMO-ENEMY-GAMEPLAY.md](./DEMO-ENEMY-GAMEPLAY.md) | Баланс v0.2 + читаемость боя |
| [BACKLOG.md](./BACKLOG.md) | Задачи / session log |
| [art/wall-decals.md](./art/wall-decals.md) | Канон настенного декора |
| [art/sound-brief.md](./art/sound-brief.md) | Звук: минимум для композитора |
| [art/sound-brief-full.csv](./art/sound-brief-full.csv) | Полный список на волну 2+ |
| Этот файл | Срез «где мы» для чатов |

### Враги в коде (`src/data/enemies.ts`)

Играбельны в **Test Room** (глифы в `m-test-room.txt`):

| Глиф | Тип | Механика (ядро) |
|---|---|---|
| `k` | kobold-scavenger | кража |
| `z` | snake-man | яд |
| `a` | gargoyle | оболочка → раскол |
| `s` | black-slime (+ small) | коррозия, split |
| `e` | flying-eye | manaTax, fear |
| `t` | cave-troll | реген / огонь стоп |
| `b` | black-knight | стойка / контр |
| `v` | night-lady | lifesteal, blood-bite, thirst |
| `m` | labyrinth-minotaur | charge, off-balance |
| `c` | crimson-sorcerer | curse, summon, storm, phase |

Спрайты: `public/sprites/monsters/<id>-{idle,idle2,attack,hit}.png`.

### Wall-decals (арт ✅, код ❌)

`public/sprites/tiles/wall-stone-{banner,skull,chains,weapons,shelf,grille,relief}.png`  
+ уже в игре: `wall-stone-torch.png` (`*`).  
См. [art/wall-decals.md](./art/wall-decals.md).

### Звук (доки ✅, код ❌)

Отдавать композитору: [art/sound-brief.md](./art/sound-brief.md) + CSV.  
Пакеты: 1 ядро → 2 спецы монстров/NPC → 3 мир/полировка.

### UI polish (в коде)

- Инвентарь: всегда `×N` (в т.ч. `×1`) — колонки не прыгают.
- Лист персонажа: портрет в той же рамке/размере, что HUD.

---

## Что НЕ трогать / не путать

1. **Legacy New Game** (скелет / голем / некро) — ещё жив; новый ростер пока **Test Room**.
2. **Living world / город / эпос** — вне scope демо ([DEMO-DIRECTION.md](./DEMO-DIRECTION.md)).
3. **Wall-decals** — не подключать «на глаз» без реестра глифов (как факел).
4. **Candidates** (`public/**/_candidates/`, recordings) — черновики, не канон.

---

## Ближайшие приоритеты (синхрон для всех чатов)

1. **Заселить основной данж / NG новым ростером** + demo-win.
2. **Wiring wall-decals** (глифы + раскастер, без света).
3. Утвердить / подчистить remaining idle visual QA по ростеру.
4. Звук: подобрать MVP из банка → G.29 hookup.
5. Упростить квест Баюна под crawl; длина демо 35–45+ мин.

---

## Правила обновления этого файла

После заметной сессии (код, арт-канон, баланс, scope):

1. Обновить **дату среза** и вердикт.
2. Добавить 3–8 буллетов «что изменилось».
3. Поправить таблицу приоритетов, если сдвинулась.
4. Зеркалить крупные факты в `README.md` (статус) и `BACKLOG.md` (session log).

Не дублировать весь GDD — только **операционный срез**.
