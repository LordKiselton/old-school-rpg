export type VfxKind = 'number' | 'shake' | 'vignette';

export type NumberTone = 'dmg' | 'crit' | 'miss';

export interface VfxNumber {
  kind: 'number';
  id: string;
  text: string;
  tone: NumberTone;
  target: { kind: 'enemy' } | { kind: 'hero'; partyIdx: number };
  t0: number;
}

export interface VfxShake {
  kind: 'shake';
  id: string;
  magnitude: number;
  t0: number;
}

export interface VfxVignette {
  kind: 'vignette';
  id: string;
  magnitude: number;
  t0: number;
}

export type VfxEffect = VfxNumber | VfxShake | VfxVignette;

export const VFX_NUMBER_DURATION = 850;
export const VFX_SHAKE_DURATION = 280;
export const VFX_VIGNETTE_DURATION = 360;

export const DEATH_HOLD_MS = 2500;

export function vfxDuration(v: VfxEffect): number {
  switch (v.kind) {
    case 'number':
      return VFX_NUMBER_DURATION;
    case 'shake':
      return VFX_SHAKE_DURATION;
    case 'vignette':
      return VFX_VIGNETTE_DURATION;
  }
}

let nextId = 1;
export function vfxId(): string {
  return `vfx-${nextId++}`;
}
