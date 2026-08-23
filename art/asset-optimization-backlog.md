# Asset optimization backlog

Чеклист на будущее. Не срочно — пройтись пакетами, каждый шаг проверять на слух / визуально.

**Снимок размеров (авг 2026):**

| Область | Размер |
|---|---|
| `public/` на деплое | ~116 MB |
| `public/audio/` (без `_inbox`) | ~68 MB |
| `public/` PNG prod | ~45 MB (231 файл) |
| Локально, не на Vercel | `_inbox` ~693 MB, `_candidates` ~125 MB |

---

## Аудио

### 1. Безопасно удалить (не используется в игре)

| Файл / папка | ~Размер | Почему |
|---|---|---|
| `public/audio/music/mus_menu.wav` | 39 MB | manifest уже на `mus_menu.ogg` |
| `public/audio/sfx/sfx_melee_swing.wav` | 50 KB | дубликат, в manifest `.ogg` |
| `public/audio/sfx/Первичка/` | ~4 MB | в `.gitignore`, старые исходники |
| `public/audio/_inbox/` | ~693 MB | в `.gitignore`, рабочая папка композитора |

**Экономия на деплое:** ~39 MB (если `mus_menu.wav` в git).

### 2. Конвертировать WAV → OGG + обновить manifest

9 слотов критов монстров всё ещё на WAV (~2.5 MB суммарно). OGG-версий нет — нужна конвертация, потом manifest → `.ogg`, WAV убрать.

- `sfx_monster_kobold_scavenger_crit.wav`
- `sfx_monster_gargoyle_crit.wav`
- `sfx_monster_black_slime_crit.wav`
- `sfx_monster_black_slime_small_crit.wav`
- `sfx_monster_flying_eye_crit.wav`
- `sfx_monster_cave_troll_crit.wav`
- `sfx_monster_black_knight_crit.wav`
- `sfx_monster_crimson_sorcerer_crit.wav`

Пример: `ffmpeg -i in.wav -c:a libvorbis -q:a 6 out.ogg`

**Экономия:** ~1–2 MB + быстрее decode в браузере.

### 3. Перекодировать существующие OGG (только на слух)

| Файл | ~Сейчас | Комментарий |
|---|---|---|
| `mus_campfire.ogg` | 5.5 MB | самый тяжёлый loop |
| `mus_menu.ogg` | 2.9 MB | |
| `mus_dungeon_explore.ogg` | 2.7 MB | |
| `mus_combat_loop.ogg` | 2.6 MB | |
| `sfx_monster_crimson_sorcerer_presence.ogg` | 1.15 MB | длинный one-shot |

Музыка: `-q:a 5–6`, проверить loop без щелчка. Presence: подрезать хвост тишины + `-q:a 6`.

**Потенциал:** ~5–8 MB (−30–40% на музыке).

### 4. Orphan SFX на диске (не в manifest)

Игра не вызывает — можно удалить или оставить как резерв (~3–5 MB):

- `sfx_melee_hit_02…07.ogg`
- `sfx_step_stone_01…03.ogg`
- `sfx_spell_cast.wav`, `sfx_spell_impact.ogg`
- `sfx_loot_gain_01.ogg`
- и прочие не привязанные в `manifest.json`

---

## Изображения

### 1. Безопасно удалить локально (не в игре)

| Папка | ~Размер |
|---|---|
| `public/ui/_candidates/` | 24 MB |
| `public/cutscenes/*/_candidates/` | ~43 MB |
| `public/sprites/props/_candidates/` | 8 MB |
| `public/sprites/portraits/_backup-pre-unify/` | 3.6 MB |

На Vercel не попадают, если не закоммичены.

### 2. Сжать prod PNG (проверить визуально)

**Item icons** — главный кандидат: на диске **1024×1024**, в UI **24–32 px**. ~17 файлов по 1.1–1.5 MB (~20 MB суммарно). Достаточно **256×256** (или 128×128) + pngquant/oxipng.

| Файл | Разрешение | ~Размер | Действие |
|---|---|---|---|
| `cutscenes/demo-outro/shot-1.png` | 1536×1024 | 3 MB | pngquant −20–40% |
| `ui/rest-camp.png` | 1024×1024 | 1.9 MB | то же |
| `sprites/sky/sky-overworld-day.png` | 1024×512 | 825 KB | умеренно |
| `sprites/items/*.png` (крупные) | 1024×1024 | 1.1–1.5 MB each | downscale + quant |

Спрайты героев/врагов (~48–64 px в игре) — обычно уже норм, **не трогать** без spot-check.

**Потенциал по icons + cutscene/UI:** ~15–18 MB.

---

## Рекомендуемый порядок

1. Удалить `mus_menu.wav` — сразу −39 MB, нулевой риск.
2. 9 crit WAV → OGG + `manifest.json`.
3. Orphan SFX (не в manifest) — по желанию.
4. Item icons 1024→256 — самый выгодный image-проход.
5. Музыка / presence re-encode — только на слух.
6. `_inbox` / `_candidates` — чистка локального диска, не деплоя.

**Итого на деплое реально:** ~50–60 MB вместо ~116 MB (−50%), без потери контента.

---

## Уже сделано (авг 2026)

- `manifest.json`: `menu` и `melee_swing` переведены с `.wav` на `.ogg`.
- Audio engine: пул прогретых элементов + `canplay`-fallback (фикс «тишина → залп»).
