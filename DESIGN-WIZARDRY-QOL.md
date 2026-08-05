# QoL из Wizardry PGMO remake — что берём

> **Зафиксировано:** 2026-08-05  
> **Референс:** *Wizardry: Proving Grounds of the Mad Overlord* (Digital Eclipse, 2023–24)  
> **Принцип:** сложность остаётся в мире; удобство — в интерфейсе. QoL ≠ easy mode.

## Вердикт

Remake успешен не тем, что «облегчил Wizardry», а тем что **сохранил кости crawl** и **убрал трение UI**. Нам подходит тот же контракт: пиксель / M&M+Grimrock вайб + современная читаемость.

## Уже есть у нас (не копировать заново)

- Recommended party + создание партии  
- Journal / objectives / track  
- Item tooltips + сравнение экипа  
- Front / back row  
- Combat log  
- Settings toggles  
- Campfire checkpoint  
- Явный выбор цели в бою (**лучше**, чем random targeting у Wizardry)

## Берём (приоритет)

### P0 — сильный ROI, вайб не ломает

| # | Фича | Как у нас | Сессий (грубо) |
|---|---|---|---|
| QW.1 | **Inspect → Bestiary** | ✅ **Спека зафиксирована 2026-08-05** в GDD §5. Кратко: окно над логом / под картой; имя+HP всегда; 5 строк `???`; маг, 1 ход, 0 маны, всегда успех; случайная закрытая строка; память навсегда по `EnemyType`; нельзя инспектить полностью известных; резисты = одна строка целиком; боссы = те же правила | 2–3 |
| QW.2 | **Repeat last action** | Кнопка/хоткей «атаковать снова» для trash; не full auto-battle | 0.5–1 |
| QW.3 | **Пресет Classic / Comfort** | Settings: пакет тогглов (скорость боя, подсказки, denser HUD…) | 1 |

### P1 — после демо / рядом

| # | Фича | Заметка |
|---|---|---|
| QW.4 | ~~Постепенное раскрытие резистов~~ | **Снято:** резисты открываются **одной строкой** целиком (GDD §5). Отдельный «сначала тег, потом %» не делаем |
| QW.5 | Скорость боя / skip VFX | 1× / 1.5× / skip — для фарма, не для боссов |
| QW.6 | Короткие party-hints | 1 строка у двери/ловушки, без стрелок «иди сюда» |
| QW.7 | Flee / retreat UX | Понятный риск отступления, без softlock |
| QW.8 | Town screen (painted hub) | Уже в GDD Phase E — совпадает с их моделью |

## Не берём

- Full auto-battle / «win button»  
- Soft death / бесплатное воскрешение как норма  
- Глянцевый AAA UI / Unreal chrome  
- Обязательный paper map без automap  
- 6 героев, bishop/identify-item экономика Wizardry  
- Random targeting  
- Apple II overlay ради мема  

## Правило дизайна (канон)

> **Сложность остаётся в мире. Удобство — в интерфейсе.**

Любая новая QoL-фича должна отвечать «да» на оба:

1. Убирает ли трение кликов / непонятности?  
2. Оставляет ли риск, разведку и тактический выбор?

## Связь с кодом (когда делать)

| Фича | Где трогать |
|---|---|
| Inspect | `CombatHud` + `state.performHeroAction` / spell-like action |
| Bestiary data | `src/data/bestiary.ts` (новый) + persist в save / worldFlags |
| Journal tab | `Journal.tsx` / `OverlayTabs` |
| Repeat last | `CombatHud` + store last action per hero |
| Classic/Comfort | `engine/settings.ts` + `SettingsControls` |

## Не в scope текущего демо-блокера

P0 из этого файла — **после** pre-public UI / level design / balance pass / звука (отдельная сессия). Не блокирует friends-playtest MVP, но усиливает коммерческий «современный олдскул».
