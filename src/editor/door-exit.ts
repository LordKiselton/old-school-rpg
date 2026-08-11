/** Helpers for zone-door exit placement in the map editor. */

import { getCell } from './map-grid';
import type { Facing } from '../engine/state';

const WALLISH = new Set('#H*^@&%|~:!_D=');

/** Party should step onto floor facing into the room (away from the nearest wall). */
export function inferExitFacing(lines: string[], x: number, y: number): Facing {
  if (WALLISH.has(getCell(lines, x - 1, y))) return 1;
  if (WALLISH.has(getCell(lines, x + 1, y))) return 3;
  if (WALLISH.has(getCell(lines, x, y - 1))) return 2;
  if (WALLISH.has(getCell(lines, x, y + 1))) return 0;
  return 1;
}

export function isValidExitCell(ch: string): boolean {
  return ch === '.';
}
