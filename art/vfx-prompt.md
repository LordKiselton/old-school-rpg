# Промпты для VFX-спрайтов

## Стратегия

**Один статичный PNG на эффект, анимация в коде** (scale + opacity + drift через JS). Причины:
- ChatGPT плохо держит консистентность между кадрами в strip — frame-to-frame дрейф убивает эффект.
- Один кадр + код-анимация даёт идеально гладкое движение и масштабируется на любую дистанцию.
- Перегенерить один кадр дёшево.

**Если позже понадобятся multi-frame strip-ы** — для этого отдельный workflow.

## SLASH (взмах меча)

Используется как overlay поверх врага в момент удара героя. Также основа для будущих заклинаний (recolor через CSS filter).

```
Pixel-art VFX overlay sprite — single-frame sword slash arc.

OUTPUT SPECS
- PNG, 512×512 px.
- Fully transparent background — alpha channel only outside the slash.
- Slash centered in the canvas, occupying ~80% of the canvas diagonal.
- Single static frame (will be animated in code with scale + fade).

STYLE
- Late-1990s VGA dungeon-crawler / classic CRPG VFX language.
- Limited palette of 6–10 colors:
  - Bright white core (the leading edge).
  - Pale yellow inner glow.
  - Warm light-grey outer trail.
  - Fading to fully transparent at the edges.
- Crisp pixel edges. NO anti-aliasing.
- NO smooth airbrush gradients — use deliberate dithering for the falloff.
- Bold readable shape — readable at small scales.

POSE / SHAPE
- Diagonal arc going from upper-right down to lower-left, ~45° tilt.
  Leading edge in the upper-right corner area.
- Crescent-curve shape: thicker "head" (leading edge) tapering to a
  thinner trailing tail. Like a clean motion-blur of a sword swing.
- 2–4 small spark pixels along the leading edge are welcome.

FORBIDDEN
- No sword visible. No hand, no arm, no character, no wielder.
- No background scenery, no ground, no shadow.
- No text, no border, no signature, no watermark.
- No multi-frame strip, no animation frames — single frame only.
- No 3D-render look, no painterly brushwork, no photorealistic glow,
  no lens flare, no chromatic aberration.
```

Сохранить как: `vk-rpg/public/sprites/vfx/slash.png`

## DEATH-POOF (облако пыли)

Используется когда враг исчезает после `state='death'` через 2.5с.

```
Pixel-art VFX overlay sprite — single-frame dust burst.

OUTPUT SPECS
- PNG, 512×512 px.
- Fully transparent background — alpha channel only outside the cloud.
- Cloud centered, occupying ~70% of the canvas.
- Single static frame (will be animated in code with scale + fade + drift).

STYLE
- Late-1990s VGA dungeon-crawler — Might & Magic 4-5, Eye of the Beholder.
- Limited palette of 8–12 colors:
  - Dirty bone-white / pale grey core (brightest).
  - Warm grey-tan mid-tones.
  - Darker brown-grey at the cloud edges.
  - Fading to fully transparent.
- Crisp pixel edges. NO smooth gradients —
  deliberate dithering for the alpha falloff.
- Irregular billowy outline — NOT a perfect circle, NOT symmetrical.
- Reads as "puff of dust / disintegrating bones" —
  NOT smoke (too dark), NOT fire (too warm).

SHAPE
- Cumulus-like cloud with 4–6 distinct rounded billows of varied size.
- Slightly asymmetric — wider at the bottom (where the body collapsed)
  than at the top.
- A few tiny darker specks scattered around (bone fragments, debris).

FORBIDDEN
- No skull, no bones explicitly drawn — abstract dust only.
- No background scenery, no ground, no shadow.
- No text, no border, no signature, no watermark.
- No multi-frame strip.
- No fire, no flame, no warm yellow/orange tones.
- No glow, no bloom, no halo around the cloud.
```

Сохранить как: `vk-rpg/public/sprites/vfx/poof.png`

## Workflow

1. Сгенерь один PNG для `slash`, проверь — должна читаться и силуэтом, и при scale 0.5×.
2. То же для `poof` — должна читаться как «пыль», не как огонь и не как взрыв.
3. Положи в `vk-rpg/public/sprites/vfx/`.
4. Phase B подключит их в раскастер — slash рисуется поверх врага в момент удара (scale 0.5→1.4, opacity 1→0, ~250ms), poof рисуется на месте врага после смерти (scale 1.0→1.6, opacity 1→0 + drift вверх 6px, ~600ms).

## Если slash «слишком абстрактный»

Если ChatGPT нарисует какой-то сгусток вместо ярко выраженной арки, добавь:
- «The arc must read as a single curved sweep, NOT as a blob or an explosion.»
- «Imagine motion blur of a fast horizontal sword swing — that's the shape.»
- «Inspired by classic 2D fighting-game slash VFX (Street Fighter, Castlevania).»

## Spell projectiles / effects (Phase F)

Та же схема — один статичный PNG, 512×512, transparent, single frame, центрировано. Анимация (полёт от кастера к цели, scale-pulse) — в коде. Сохранять в `public/sprites/vfx/spell-*.png`.

### Magic Arrow — `spell-magic-arrow.png`

```
Pixel-art VFX projectile sprite — single-frame magic arrow.

OUTPUT SPECS
- PNG, 512×512 px.
- Fully transparent background — alpha channel only outside the arrow.
- Arrow centered, oriented diagonally upper-right to lower-left at ~30° tilt
  (will be rotated in code for direction).
- Arrow occupies ~70% of canvas diagonal.

STYLE
- Late-1990s VGA — same world as slash/poof.
- Limited palette of 6–8 colors:
  - Bright violet-white core (the arrow shaft).
  - Pale magenta inner glow.
  - Deep purple outer trail.
  - Fades to transparent.
- Crisp pixel edges, NO anti-aliasing.
- Deliberate dithering for falloff.

SHAPE
- Slim arrow-like crystalline shaft, thicker at one end (the "head" leading the flight).
- A short trailing wisp of magic energy behind, fading out.
- 2-3 small spark pixels along the body, suggesting motion.

FORBIDDEN
- No bow visible, no character, no hand.
- No background scenery, no shadow.
- No text, no border.
- No multi-frame strip.
- No painterly glow / lens flare / bloom.
```

### Fireball — `spell-fireball.png`

```
Pixel-art VFX projectile sprite — single-frame fireball.

OUTPUT SPECS
- PNG, 512×512 px.
- Fully transparent background.
- Fireball centered, occupying ~65% of canvas.

STYLE
- Late-1990s VGA, palette 8–10 colors:
  - Bright white-yellow core.
  - Warm orange middle.
  - Deep red-orange outer flame.
  - Fades to transparent edges.
- Dithered shading, NO smooth gradients.
- Crisp pixel edges.

SHAPE
- Roughly spherical fireball with chaotic "tail" of trailing flame
  pointing one direction (suggesting motion).
- Irregular flame outline — NOT a perfect circle, asymmetric blobs.
- 3-5 small ember sparks scattered around outside the main mass.

FORBIDDEN
- No background, no character.
- No smoke trail (fireball is pure flame).
- No text, no border.
- No painterly bloom or soft glow halo.
```

### Lightning — `spell-lightning.png`

```
Pixel-art VFX sprite — single-frame lightning bolt.

OUTPUT SPECS
- PNG, 512×512 px.
- Fully transparent background.
- Bolt centered, oriented vertically (top-to-bottom),
  occupying ~85% of canvas height.

STYLE
- Late-1990s VGA, palette 5–7 colors:
  - Bright white core (the brightest center stroke).
  - Pale yellow inner glow.
  - Cyan-blue outer glow.
  - Fades to transparent.
- Crisp pixel edges, NO anti-aliasing.
- Deliberate dithering for the falloff.

SHAPE
- Jagged zig-zag lightning bolt with 3-4 sharp angle changes.
- 1-2 small branching forks coming off the main stroke.
- Slightly thicker at the top (origin) than the bottom (impact).

FORBIDDEN
- No clouds, no sky, no background.
- No character, no caster.
- No text, no border.
- No soft photographic blur.
```

### Heal sparkle — `spell-heal-sparkle.png`

```
Pixel-art VFX overlay — single-frame healing sparkles.

OUTPUT SPECS
- PNG, 512×512 px.
- Fully transparent background.
- Sparkles centered, occupying ~60% of canvas (will overlay a portrait).

STYLE
- Late-1990s VGA, palette 5–8 colors:
  - Bright golden-white core highlights.
  - Warm yellow main glow.
  - Pale cream outer fade.
  - Fades to transparent.
- Crisp pixel edges, dithered shading.

SHAPE
- 4-7 four-pointed star sparkles distributed in a loose cluster
  around the center, varied sizes (3 large, 4 small).
- A faint warm glow/halo behind suggesting the cluster is active.
- Asymmetric distribution — NOT a perfect ring or grid.

FORBIDDEN
- No character, no body part visible.
- No background.
- No text, no border.
- No soft photographic glow / lens flare.
- No religious iconography (cross, ankh) — pure abstract sparkles.
```

## Workflow для spell projectiles

Те же правила что для slash/poof:
1. Сначала генерируем один (рекомендую начать с `magic-arrow` — простейшая форма).
2. Прикрепляем как anchor для следующих, проси «match style/palette/dithering».
3. Сохраняем в `public/sprites/vfx/spell-*.png`.
4. Phase F подключит:
   - Magic Arrow / Fireball / Lightning — projectile-анимация: спавн у кастера → лет к цели → scale + opacity → impact + slash / fireball-poof.
   - Heal sparkle — overlay поверх портрета союзника, scale 0.6→1.2 + opacity 0→1→0 за ~700ms.

## Будущие VFX (отложено)

- **frost-bolt.png** — синий ледяной осколок (если введём школу холода)
- **smoke-poof.png** — серый дым (отличается от dust-poof — более плотный, для каста?)
- **slash-recolor variations** — slash.png через CSS filter может стать огненным (orange tint) или ледяным (cyan), переиспользуем без новых ассетов.
