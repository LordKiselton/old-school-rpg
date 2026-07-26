---
name: game-sprite-generation
description: Generates consistent Old School RPG character/enemy sprites and spell UI icons. Use automatically when creating or regenerating game heroes, enemies, idle/attack/hit frames, or spell icons for this project.
---
# Old School RPG Sprite Generation

## Spell icons (UI)

Approved look: **pixel-art spell tiles** like classic Might & Magic / Baldur's Gate inventory icons.

| Spec | Value |
|------|--------|
| Size | 512×512 PNG |
| Path | `public/sprites/spells/<spell-id>.png` (e.g. `fireball.png`) |
| Data | `SpellDef.iconPath` → `/sprites/spells/<spell-id>.png` |
| UI | `SpellIcon.tsx` loads PNG; glyph placeholder is fallback only |

**Style (mandatory):**
- True **pixel art**: limited palette (~16–24 colors), crisp 1px black outlines, deliberate dithering, hand-pixeled feel.
- Full **square tile** filled edge-to-edge with a beautiful dark-fantasy decorative background (charcoal stone, ember stone, storm stone, holy gold plaque, etc.) — **never white, never empty transparency, never checkerboard**.
- Background tint should echo the spell element/school (purple arcane, orange fire, cyan lightning, gold holy, green poison, ice blue…).
- One large centered readable spell symbol; still clear at 28–40 px UI size.
- No text, no outer card chrome beyond the tile itself.

**Canonical style refs** (match these when generating more):
- `public/sprites/spells/magic-arrow.png`
- `public/sprites/spells/fireball.png`
- `public/sprites/spells/lightning.png`
- `public/sprites/spells/cure-light-wounds.png`

**Prompt snippet for spell icons:**
```
512x512 PIXEL ART spell icon, old-school RPG inventory tile (Might & Magic / Baldur's Gate).
Full square filled with a beautiful dark fantasy decorative stone/plaque background — NOT white, NOT transparent, NOT checkerboard.
Crisp 1px black outlines, limited palette, dithering, hand-pixeled. One large readable centered spell symbol. No text.
```

## Inventory item icons (UI)

Same tile family as spell icons. Passport: `art/prop-item-icons.md`.

| Spec | Value |
|------|--------|
| Size | 512×512 PNG |
| Path | `public/sprites/items/<item-id>.png` |
| Data | `ItemDef.spritePath` → `/sprites/items/<item-id>.png` |
| UI | `ItemIcon.tsx` loads PNG; glyph placeholder is fallback only |

**Style:** quiet neutral stone/plaque square (thin border, minimal corners —
no busy ornaments), large centered item, readable at 28–40 px, no transparency, no text.

**Demo / full set:** all `ItemId` icons under `public/sprites/items/`; spell scrolls share `scroll.png`.

**Prompt snippet for item icons:**
```
512x512 PIXEL ART inventory item icon, old-school RPG tile (Might & Magic / Baldur's Gate).
Full square filled with a beautiful dark fantasy decorative stone/plaque background — NOT white, NOT transparent, NOT checkerboard.
Match attached spell/item icon frame family. Crisp 1px black outlines, limited palette, dithering. Large centered item. No text.
```

---

# Monster / character sprites

## Standard 4-pack

From one supplied reference (usually a full-color idle sketch or canonical `idle`), produce **four game-ready PNGs** for the same character:

| File | Role |
|------|------|
| `<name>_idle.png` or `<name>-idle.png` | Canonical standing pose; scale/placement reference for all other frames |
| `<name>_idle_2.png` or `<name>-idle2.png` | Second idle loop frame — subtle breathe/bob (exhale: knees bent, torso/weapon slightly lower) |
| `<name>_attack.png` or `<name>-attack.png` | Clear attack toward the player |
| `<name>_hit.png` or `<name>-hit.png` | Clear damage reaction / recoil |

**Generation order:** `idle` → `idle_2` → `attack` → `hit`. Each later frame must use the project's `idle` as the primary reference.

**Naming:** inspect `C:\old-school-rpg\public\sprites` first and match the convention already used for that character (`ratgangster_idle.png` vs `goblin-idle.png`). Do not overwrite existing files unless requested.

**Output location:** save enemy 4-packs to `C:\old-school-rpg\public\sprites\monsters\` (preferred for new bestiary). Legacy enemies may still live in `public\sprites\` root — match the path already used in `enemies.ts`.

**Engine hookup:** in `src/data/enemies.ts`, map `idle`, `hit`, `attack`, and optional `idle2` to the new paths (e.g. `/sprites/monsters/<name>-idle.png`).

## Asset contract

- **1024×1024 PNG** per pose or animation frame.
- **True PNG alpha transparency** — this is mandatory for all new assets.
- Pixels outside the figure must have **alpha = 0** (fully transparent).
- Character pixels must be **fully opaque** (alpha = 255), except never use partial alpha at the silhouette edge.

### Transparency — required

- Export a real RGBA PNG with an alpha channel.
- All four corners of the canvas must be **alpha 0**.
- The file must look correct on both black and white backgrounds in a viewer.

### Transparency — forbidden

- **Never draw a checkerboard, chessboard, or gray/white grid** into the image. That is fake transparency, not alpha.
- Never use a solid colored background as a substitute: no magenta `#FF00FF`, black, white, or gradients.
- No ground shadow, scenery, UI, text, or watermark outside the figure.
- No semi-transparent pixels along the outer contour (no soft fringe, glow, or color halo into transparency).

> Viewers may show a checkerboard **behind** transparent areas — that is fine. The PNG itself must contain only transparent exterior pixels, not painted checker tiles.

> Legacy magenta-key sprites still load via `src/engine/sprite-chroma.ts`, but **do not generate new assets that way**.

## Visual style (pixel-engine safe)

The game downscales sprites in a pixel raycaster. Art must survive that, not mimic final pixel size.

- Use the supplied idle as the primary reference. Preserve silhouette, front-facing camera, apparent scale, palette, armor, weapons, and distinguishing features.
- Keep the full character, weapon, tail, and other protrusions in-frame, centered with consistent margins across all four files.
- **Bold clean black contours**, large readable material/color shapes, restricted palette, light texture only.
- Avoid fine crosshatching, dense micro-detail, painterly noise, tiny filigree, and low-contrast clutter.
- **Hard cutout silhouette** with a continuous dark charcoal/black **1–2 px outer outline**.
- No anti-aliasing, blur, bloom, glow, or soft blending into transparent pixels.
- Avoid pink/magenta tones anywhere on the character.

## Pose rules

1. **`idle`** — stable front-facing combat-ready stance; canonical scale and canvas occupancy.
2. **`idle_2`** — same design and framing; only a subtle downbeat for a 2-frame breathe loop.
3. **`attack`** — obvious lunge or strike; same facing, identity, and overall scale as idle.
4. **`hit`** — clear recoil; no gore unless explicitly requested.

## Handoff checklist

Before saving to `public\sprites`, verify every file:

- [ ] 1024×1024
- [ ] Real alpha channel; corners are alpha 0
- [ ] No painted checkerboard or colored background in the file
- [ ] No semi-transparent outer halo
- [ ] Crisp dark silhouette edge
- [ ] Full body in frame; same scale/placement as canonical idle
- [ ] Correct filename matches folder convention
- [ ] All four files present when delivering a full pack

## Prompt snippet (embed in every generation)

```
1024x1024 PNG game sprite. Real RGBA transparency: alpha 0 outside the figure.
Do NOT draw a checkerboard, gray grid, magenta, black, or white background.
Hard opaque dark 2px outer outline. No anti-aliasing, glow, blur, or semi-transparent edge pixels.
Simplified old-school dark fantasy illustration for pixel downscaling: bold black contours, large flat color shapes, minimal texture.
```
