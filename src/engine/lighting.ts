export interface LightSource {
  x: number;        // world tile center X
  y: number;        // world tile center Y
  radius: number;   // influence radius in tiles
  r: number;        // color 0-255
  g: number;
  b: number;
  intensity: number; // 0-1
  flicker: boolean;  // animated flicker
}

/** Campfire warm glow */
export function campfireLight(x: number, y: number): LightSource {
  return { x: x + 0.5, y: y + 0.5, radius: 3.5, r: 255, g: 130, b: 40, intensity: 0.35, flicker: true };
}

/** Brief white flash when a spell fires, placed at a screen fraction offset */
export function spellFlashLight(x: number, y: number, r: number, g: number, b: number): LightSource {
  return { x, y, radius: 3, r, g, b, intensity: 1.0, flicker: false };
}
