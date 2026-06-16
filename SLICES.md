# Стор-слайсы (`state.ts` → модули) — план и конвенция

`src/engine/state.ts` исторически — god-file (~3к строк): один `create()` со
множеством взаимозависимых замыканий (combat-ядро). Режем его на **доменные
слайсы** инкрементально, ради **стабильности разработки** (быстрые/безопасные
правки), не ради одержимости портабельностью.

> Чистая логика (combat/dice·damage·engine·floaters·vfx, engine/triggers·save,
> i18n, схемы данных) **уже** в отдельных файлах и переносима. Слайсы — это
> разрезание изменяемого СТОРА, а он по природе проектно-специфичен.

## Конвенция (проверена на UI-слайсе)
Слайс = файл в `src/engine/slices/<name>.ts`, экспортит интерфейс `XSlice` и
фабрику `createXSlice(set, get): XSlice`. Композиция — **спредом** в `state.ts`:

```ts
// slices/ui.ts
export interface UiSlice { … }
export function createUiSlice(set, get): UiSlice { return { …поля+экшены… }; }

// state.ts
export interface GameState extends UiSlice, /* …, */ { …остальное… }
return { ...createUiSlice(set, get), /* …остальные поля… */ };
```

Слайсы делят общий `get/set` над полным `GameState` (без DI/событий) — поэтому
кросс-вызовы (`get().damageHero(...)`) продолжают работать. Внутренние
замыкания-хелперы (`pushFloater`, `appendLog`, `damageHero`…) пока живут в
`state.ts`; их вынесем вместе с combat-ядром.

**Правило:** режем слайс тогда, когда и так заходим в его домен под контент —
один домен за один заход, каждый раз зелёный `tsc` + `npm run check` + `npm run sim`.

## Карта слайсов (target)
- [x] **ui** — scene / overlay / activeHeroIdx / lastLevelUp* + сеттеры. ✅ вынесен.
- [ ] **vfx** — floaters / pruneFloaters / specialBanners / dismissSpecialBanner / damageFx / pruneDamageFx (поля; `pushFloater` уедет с combat).
- [ ] **inventory** — inventory / gold / addItems / consume / loot-сводки.
- [ ] **quests** — quests / trackedQuestId / start·advance·complete·fail / трек.
- [ ] **npc-dialogue** — npcs / dialogue / interact·choose·close / applyDialogueEffects.
- [ ] **world** — logical/visual позиция, map / mapStates / currentMapId, движение, двери, triggers-wiring.
- [ ] **party/progression** — party, урон/лечение героя, XP, level-up.
- [ ] **combat** (ядро, последним) — combat-объект, turn-order, resolvePending,
      enemy-AI, слоты/строй + общие замыкания (pushVfx/appendLog/pushFloater).
- **save** — сериализация уже в `save.ts`; в сторе остаётся тонкая обвязка
      (loadFromSave/writeSave), выносим при вычистке combat/world.

## Риск
Самый критичный файл, сеть безопасности — `tsc` + sim + validator (ловят
сигнатуры/контент, НЕ wiring-регрессии). Юнит-тестов нет. Поэтому — по одному
слайсу, маленькими шагами, без big-bang.
