# Визуальный паспорт — Иконки предметов (inventory tiles)

> **Статус:** полный каталог предметов — тихий нейтральный фон; подключено  

## Полный набор файлов

Все `ItemId` (кроме shared `scroll.png` на свитки заклинаний) имеют
`public/sprites/items/<id>.png`. Свитки → `scroll.png`.
  
> **Стиль-якорь:** иконки заклинаний (`public/sprites/spells/fireball.png` и siblings)  
> **Технический контракт:** `.cursor/skills/game-sprite-generation/SKILL.md` (раздел Spell/Item icons)

---

## Контракт

| Spec | Value |
|------|--------|
| Size | 512×512 PNG |
| Path | `public/sprites/items/<item-id>.png` |
| Data | `ItemDef.spritePath` → `/sprites/items/<item-id>.png` |
| UI | `ItemIcon.tsx` — PNG first, glyph fallback |

## Стиль (обязательно)

- True pixel art, limited palette, crisp 1px outlines, dithering.
- **Полный квадрат** заполнен спокойным dark-fantasy plaque/stone фоном
  edge-to-edge — **не** прозрачность, **не** белый, **не** checkerboard.
- Фон **нейтральный и тихий**: тонкая рамка, лёгкие уголки максимум.
  **Запрещено** на фоне: черепа, самоцветы по углам, рога, плотный filigree,
  готические розетки — взгляд должен оставаться на предмете.
- Предмет крупно по центру (~55–65% тайла), читается на 28–40 px.
- Без текста, без UI chrome снаружи тайла.

## Ключевые для демо (этот проход)

`potion-health`, `potion-mana`, `rations`, `silver-key`, `monster-door-key`,
`minotaur-horn`, `sword`, `mace`, `kris-knife`, `oak-wand`, `leather-armor`,
`ring-of-might`.

Старые PNG не используем — генерим с нуля.
