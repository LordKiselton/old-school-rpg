# Финальная катсцена демо — сценарий + промпты генерации

Два шота после победы над Багровым колдуном. Формат как у интро: 16:9 пиксель-панель +
печатающаяся подпись в UI (текст **не** на картинке). Стиль — `art/STYLE.md` +
`art/cutscene-intro.md` (VGA, дизер, жёсткие края, HoMM2 / Might & Magic).

**Кинематография:** не копировать фронтальную симметрию интро шот 2 — брать **разные
ракурсы** (низкий угол, over-shoulder, глубина перспективы), как интро шот 3
(bird's-eye). Зал, колдун и костюмы — тот же канон.

## Ассеты
- `public/cutscenes/demo-outro/shot-1.png` — бой, **низкий угол** *(v2)*
- `public/cutscenes/demo-outro/shot-2.png` — портал, **over-shoulder / глубина зала** *(v5, 2026-08-17)*
- Кандидаты: `public/cutscenes/demo-outro/_candidates/`

## Герои (рекомендованная партия)
| Герой | Класс | Портрет |
|---|---|---|
| Альрик | knight | `knight-m-0.png` |
| Майя | mage | `mage-f-0.png` |
| Рейн | rogue | `rogue-m-0.png` |
| Лира | cleric | `cleric-f-0.png` |

Колдун = **Багровый колдун** (`crimson-sorcerer-idle.png`): золотая маска, рогатая
корона, багровый плащ, посох с зелёным ядром.

## Сценарий

**ШОТ 1 — финальный бой (LOW ANGLE)**  
Камера у зеркального пола, взгляд **вверх**. Внизу кадра — рывок вверх по ступеням:
рыцарь (синий плащ, сталь) и разбойник (зелёный плащ); маг (фиолет) кастует сбоку.
Над ними, на капи — колоссальный колдун; зелёная молния и огонь **вниз** на героев.
Перспектива зала, колонны и баннеры уходят вверх. Масштаб: маленькие герои vs
великан на троне.

**ШОТ 2 — портал (OVER-SHOULDER, default 2026-08-17)**  
Лира в белом/золоте крупно слева спиной к камере. В глубине зала рыцарь, разбойник и маг
бегут к вертикальному порталу (багрово-зелёный огонь); колдун уже шагает внутрь. Зеркальный
пол, колонны, чёрные баннеры. Не bird's-eye.

Подписи — в `src/data/cutscenes.ts`.

## Промпт-преамбула
```
TRUE pixel art, early-1990s DOS CRPG (HoMM2 / Might & Magic / Lands of Lore), 16:9.
Limited VGA palette, visible chunky pixels, hand-dithered gradients, hard edges,
NO anti-aliasing, NO blur, NO text, NO logo. Match attached references for hall,
Crimson Sorcerer, and party costumes. Cinematic camera angle — NOT flat symmetrical frontal.
```

## Шот 1 — промпт (v2 low angle)
```
[Преамбула]
CINEMATIC LOW ANGLE from polished mirror floor: camera looks UP steeply. Foreground:
knight in blue steel and rogue in green cloak charge UP stone steps, foreshortened;
mage in purple casts upward. Background towering: Crimson Sorcerer on dais — gold mask,
crimson robes, green staff — forked green lightning downward. White gothic hall, black
gold banners, dramatic perspective. Small heroes vs giant sorcerer. NO text.
```

## Шот 2 — промпт (v2 over-shoulder)
```
[Преамбула]
CINEMATIC OVER-SHOULDER WIDE: foreground left — cleric silhouette (braid, white-gold).
Mid-ground: Crimson Sorcerer steps INTO massive vertical oval portal (crimson-green fire)
dominating right frame. Deep hall perspective, distant trio watching. Portal reflection
on mirror floor. Sorcerer half inside light. NO text.
```

## Шот 1 — промпт (v3 bird's-eye)
```
[Преамбула]
CINEMATIC HIGH ANGLE / BIRD'S-EYE diagonal down into white gothic hall. Four heroes
at edges surround central dais — knight, rogue, mage, cleric — all attacking inward.
Crimson Sorcerer center: gold mask, crimson robes, green staff, green lightning
starburst outward. Mirror floor reflections, black gold banners. Circular composition.
NO text.
```

## Шот 2 — промпт (v4 bird's-eye combat)
```
[Преамбула]
SAME bird's-eye composition as shot1-v3. Center dais: sorcerer stepping INTO vertical
oval portal (crimson-green fire). Four heroes at corners in ACTIVE COMBAT POSES — knight
charging sword+shield, rogue leaping daggers, mage casting purple bolt, cleric mace swing.
Mid-attack NOT watching. Mirror floor reflections. NO text.
```

## Кандидаты
| Файл | Ракурс | Заметка |
|---|---|---|
| `cutscene-outro-shot1-v1.png` | фронтальная симметрия | бой, все четверо в кадре |
| `cutscene-outro-shot1-v2.png` | **низкий угол** | **default** — рывок вверх, колдун сверху |
| `cutscene-outro-shot1-v3.png` | **bird's-eye** | кольцо вокруг колдуна, молния во все стороны |
| `cutscene-outro-shot2-v1.png` | фронтальная симметрия | портал, четвёрка снизу |
| `cutscene-outro-shot2-v2.png` | over-shoulder | Лира в FG, глубина зала |
| `cutscene-outro-shot2-v3.png` | профиль + партия FG | четверо сзади, колдун сбоку |
| `cutscene-outro-shot2-v4-birdseye-2026-08-17.png` | bird's-eye | прежний live shot-2 (backup) |
| `shot-2.png` (live) | **over-shoulder / глубина** | **default 2026-08-17** — Лира в FG, партия бежит, колдун в портал |

Смена default: копировать из `_candidates/` → `shot-N.png`.
