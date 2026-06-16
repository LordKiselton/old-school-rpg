/** Unified trigger/event layer.
 *
 *  A trigger is `event + conditions → effects`. The engine fires named events
 *  (game-start / enter-tile / combat-end / flag-set); each fire is matched
 *  against the registry, gated by world-flag conditions and a once-guard, and
 *  the matching triggers' effects are applied by the store.
 *
 *  This is the single home for scripted moments — cutscenes, auto-greets,
 *  zone reveals, quest nudges — so content authors add data, not engine code.
 *  Map-local triggers (sidecar metadata, see foundation п.5) register into the
 *  same `TRIGGERS` list, so the matcher treats them identically.
 *
 *  Fired-state lives in `worldFlags` under `trigger.<id>.fired`, so it persists
 *  in saves for free and survives reload. */

export type TriggerEventKind = 'game-start' | 'enter-tile' | 'combat-end' | 'flag-set';

export interface TriggerEvent {
  kind: TriggerEventKind;
  /** Map the event happened on (enter-tile / combat-end). */
  mapId?: string;
  /** Tile (enter-tile). */
  x?: number;
  y?: number;
  /** Flag that was just set (flag-set). */
  flag?: string;
}

export interface TriggerEffect {
  /** Set a world flag (namespaced — see state `worldFlags`). */
  setFlag?: string;
  /** Queue a cutscene by id (consumed by the cutscene overlay — Этап 2). */
  cutscene?: string;
}

export interface TriggerDef {
  id: string;
  on: TriggerEventKind;
  /** Restrict to a map (enter-tile / combat-end). */
  mapId?: string;
  /** Tile to match (enter-tile). */
  at?: { x: number; y: number };
  /** Flag to match (flag-set). */
  flag?: string;
  /** All of these world-flags must be set. */
  requireFlags?: string[];
  /** None of these world-flags may be set. */
  forbidFlags?: string[];
  /** Fire at most once (default true). One-shot state stored as a world-flag. */
  once?: boolean;
  effects: TriggerEffect[];
}

/** Global trigger registry. Content + map sidecars push into this. */
export const TRIGGERS: TriggerDef[] = [];

/** World view the matcher needs (just flag lookup). */
export interface TriggerWorld {
  has: (flag: string) => boolean;
}

/** World-flag key recording that trigger `id` has fired. */
export function firedKey(id: string): string {
  return `trigger.${id}.fired`;
}

/** Triggers that match this event right now (kind + params + conditions +
 *  not-already-fired). The store applies their effects and marks them fired. */
export function matchTriggers(ev: TriggerEvent, w: TriggerWorld): TriggerDef[] {
  return TRIGGERS.filter((t) => {
    if (t.on !== ev.kind) return false;
    if (t.mapId && t.mapId !== ev.mapId) return false;
    if (ev.kind === 'enter-tile' && t.at && (t.at.x !== ev.x || t.at.y !== ev.y)) return false;
    if (ev.kind === 'flag-set' && t.flag && t.flag !== ev.flag) return false;
    if ((t.once ?? true) && w.has(firedKey(t.id))) return false;
    if (t.requireFlags && !t.requireFlags.every((f) => w.has(f))) return false;
    if (t.forbidFlags && t.forbidFlags.some((f) => w.has(f))) return false;
    return true;
  });
}
