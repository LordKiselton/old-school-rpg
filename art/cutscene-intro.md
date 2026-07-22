# Интро-катсцена — сценарий + промпты генерации

Вступительная катсцена. 3 шота: иллюстрация 16:9 + печатающаяся подпись (текст
только в UI). Стиль — канон `art/STYLE.md` + key-art меню (`menu-bg`): TRUE pixel,
VGA-палитра, дизер, жёсткие края.

## Ассеты
- `public/cutscenes/intro/shot-1.png` — дорога к башне *(v1)*
- `public/cutscenes/intro/shot-2.png` — Багровый колдун *(v1)*
- `public/cutscenes/intro/shot-3.png` — падение в недра *(v2-portraits)*
- Кандидаты: `public/cutscenes/intro/_candidates/`

## Герои (рекомендованная партия)
| Герой | Класс | Портрет |
|---|---|---|
| Альрик | knight | `knight-m-0.png` |
| Майя | mage | `mage-f-0.png` |
| Рейн | rogue | `rogue-m-0.png` |
| Лира | cleric | `cleric-f-0.png` |

Колдун шота 2 = **Багровый колдун** (`crimson-sorcerer-idle.png`): золотая маска,
рогатая корона, багровый плащ, посох с зелёным ядром, зелёное пламя в когте.
Башня шота 1 = силуэт с `menu-bg.png`.

## Сценарий

**ШОТ 1 — дорога к башне**  
Сумерки/дождь; четверо крошечных силуэтов на тракте; во всё небо та же кривая
башня с одним тёплым окном.

**ШОТ 2 — колдун**  
Зал невозможной чистоты; в центре Багровый колдун; у края — грязная четвёрка
как пятно на полу.

**ШОТ 3 — падение**  
Провал; сверху сужается белый зал; снизу «неправильный» регион (молнии в клетках,
марширующие тени).

Подписи — в `src/data/cutscenes.ts` (без текста на картинке).

## Кандидаты (2026-07-22)

### Шот 1
| Файл | Заметка |
|---|---|
| `cutscene-intro-shot1-v1.png` | **default** — крошечные герои, башня как в меню |
| `cutscene-intro-shot1-v2.png` | ещё мельче / шире пейзаж |
| `cutscene-intro-shot1-v3-portraits.png` | вариация: герои читаемее по портретам |

### Шот 2
| Файл | Заметка |
|---|---|
| `cutscene-intro-shot2-v1.png` | **default** — колдун + четвёрка по краям |
| `cutscene-intro-shot2-v2.png` | герои читаемее, колдун в центре зала |
| `cutscene-intro-shot2-v3.png` | ближе к колдуну, герои спиной внизу |

### Шот 3
| Файл | Заметка |
|---|---|
| `cutscene-intro-shot3-v1.png` | **default** — белый зал сверху / бездна снизу |
| `cutscene-intro-shot3-v2-portraits.png` | падение, лица/костюмы читаемее |
| `cutscene-intro-shot3-v3.png` | шире, силуэты в шахте |

Чтобы сменить default: скопировать выбранный файл из `_candidates/` → `shot-N.png`.

## Промпт-преамбула
```
TRUE pixel art, early-1990s DOS CRPG (HoMM2 / Might & Magic / Lands of Lore), 16:9.
Limited VGA palette, visible chunky pixels, hand-dithered gradients, hard edges,
NO anti-aliasing, NO blur, NO text, NO logo. Match attached references for tower /
Crimson Sorcerer / party portraits.
```
