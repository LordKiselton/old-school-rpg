import type { ItemId } from './items';
import { filterStarterSpellScrolls } from './items';

export type PropType = 'campfire' | 'chest' | 'door' | 'lever';

export interface PropDef {
  type: PropType;
  name: string;
  spritePath: string;
  spritePathOpen?: string;
  /** Open chest with loot already taken (empty interior). */
  spritePathEmpty?: string;
  /** Optional second idle frame (e.g. campfire flicker). */
  idle2?: string;
  /** Idle↔idle2 half-cycle length in ms. Default matches NPC breathe. */
  idle2CycleMs?: number;
  /** Billboard scale multiplier (1 = default). */
  spriteScale?: number;
  blocking: boolean;
  interactive: boolean;
}

export const PROPS: Record<PropType, PropDef> = {
  campfire: {
    type: 'campfire',
    name: 'Костёр',
    spritePath: '/sprites/props/campfire-idle.png',
    idle2: '/sprites/props/campfire-idle2.png',
    idle2CycleMs: 560,
    blocking: false,
    interactive: true,
  },
  chest: {
    type: 'chest',
    name: 'Сундук',
    spritePath: '/sprites/props/chest-closed.png',
    spritePathOpen: '/sprites/props/chest-open.png',
    spritePathEmpty: '/sprites/props/chest-open-empty.png',
    spriteScale: 0.8,
    blocking: false,
    interactive: true,
  },
  door: {
    type: 'door',
    name: 'Деревянная дверь',
    spritePath: '/sprites/props/door-wood-closed.png',
    blocking: false,
    interactive: true,
  },
  lever: {
    type: 'lever',
    name: 'Рычаг',
    spritePath: '/sprites/tiles/new-wall-lever-1.png',
    spritePathOpen: '/sprites/tiles/new-wall-lever-2.png',
    blocking: false,
    interactive: true,
  },
};

const DEFAULT_IDLE2_CYCLE_MS = 2400;

function hashPropId(id: string): number {
  let h = 0;
  for (let i = 0; i < id.length; i++) h = (h * 31 + id.charCodeAt(i)) | 0;
  return Math.abs(h);
}

/** Billboard URL for a prop at `now` (supports idle↔idle2 flicker). */
export function propSpriteUrl(
  def: PropDef,
  opts: { propId: string; now: number; opened?: boolean; looted?: boolean },
): string {
  if (opts.opened && opts.looted && def.spritePathEmpty) return def.spritePathEmpty;
  if (opts.opened && def.spritePathOpen) return def.spritePathOpen;
  if (!def.idle2) return def.spritePath;
  const cycle = def.idle2CycleMs ?? DEFAULT_IDLE2_CYCLE_MS;
  const phase = (opts.now + hashPropId(opts.propId) * 400) % cycle;
  return phase < cycle / 2 ? def.spritePath : def.idle2;
}

export interface ChestLoot {
  items: { itemId: ItemId; count: number }[];
  gold: [number, number];
}

/** Reward tier of a chest. Drives both gold and item quality, so the player's
 *  effort (fighting guards, picking a lock, disarming a trap, beating the
 *  boss) maps to a tangible payoff. */
export type ChestTier = 'common' | 'fine' | 'great';

// ── Weighted loot pools (one primary item per chest; fewer scroll dupes) ───

const SCROLL_T1: ItemId[] = [
  'scroll-fireball',
  'scroll-frost-shard',
  'scroll-smite',
  'scroll-bless',
  'scroll-venom-bolt',
  'scroll-holy-bolt',
];

const SCROLL_T2: ItemId[] = [
  'scroll-lightning',
  'scroll-ice-nova',
  'scroll-cure-wounds',
  'scroll-shield-of-faith',
  'scroll-arcane-blast',
  'scroll-prayer-of-healing',
];

const SCROLL_T3: ItemId[] = [
  'scroll-chain-lightning',
  'scroll-meteor',
  'scroll-greater-heal',
  'scroll-sanctuary',
  'scroll-disintegrate',
  'scroll-resurrection',
];

const CURIOS: ItemId[] = [
  'curio-antique-coin',
  'curio-carved-idol',
  'curio-silver-chalice',
  'curio-emerald-cluster',
  'curio-rune-tablet',
];

const FINE_GEAR: ItemId[] = [
  'steel-sword',
  'kris-knife',
  'rapier',
  'temple-mace',
  'runed-staff',
  'arcane-tome',
  'greatsword',
  'axe',
  'chainmail',
  'iron-flail',
  'brigandine',
  'crystal-wand',
  'silk-vestments',
  'shadow-dagger',
  'studded-leather',
  'sun-mace',
  'blessed-chain',
  'ring-of-might',
  'amulet-of-focus',
  'cloak-of-evasion',
];

const GREAT_CHASE: ItemId[] = [
  'plate-armor',
  'archmage-staff',
  'warhammer',
  'bone-crusher',
  'void-staff',
  'dawnbreaker',
  'serpent-fang',
  'bloodletter',
  'amulet-of-vigor',
  'pendant-of-faith',
  'circlet-of-intellect',
];

function randInt(min: number, max: number): number {
  return Math.floor(Math.random() * (max - min + 1)) + min;
}

function pickOne<T>(arr: T[]): T {
  return arr[Math.floor(Math.random() * arr.length)];
}

function rollCommonLoot(): ChestLoot {
  const gold: [number, number] = [randInt(12, 26), 0];
  const roll = Math.random();
  const items: { itemId: ItemId; count: number }[] = [];
  if (roll < 0.34) {
    const c = Math.random();
    if (c < 0.44) items.push({ itemId: 'potion-health', count: 1 + (Math.random() < 0.35 ? 1 : 0) });
    else if (c < 0.74) items.push({ itemId: 'potion-mana', count: 1 + (Math.random() < 0.3 ? 1 : 0) });
    else if (c < 0.88) items.push({ itemId: 'rations', count: 1 + (Math.random() < 0.5 ? 1 : 0) });
    else items.push({ itemId: 'potion-health-greater', count: 1 });
  } else if (roll < 0.48) {
    items.push({ itemId: pickOne(SCROLL_T1), count: 1 });
  } else if (roll < 0.64) {
    items.push({ itemId: pickOne(CURIOS), count: 1 });
    if (Math.random() < 0.25) items.push({ itemId: pickOne(SCROLL_T1), count: 1 });
  } else if (roll < 0.9) {
    items.push({ itemId: pickOne(FINE_GEAR), count: 1 });
  } else {
    items.push({ itemId: 'silver-key', count: 1 });
    if (Math.random() < 0.3) items.push({ itemId: pickOne(CURIOS), count: 1 });
  }
  return {
    items: filterStarterSpellScrolls(items),
    gold,
  };
}

function rollFineLoot(): ChestLoot {
  const gold: [number, number] = [randInt(28, 56), 0];
  const roll = Math.random();
  const items: { itemId: ItemId; count: number }[] = [];
  if (roll < 0.42) {
    items.push({ itemId: pickOne(FINE_GEAR), count: 1 });
    if (Math.random() < 0.18) items.push({ itemId: pickOne(CURIOS), count: 1 });
  } else if (roll < 0.68) {
    items.push({ itemId: pickOne(SCROLL_T2), count: 1 });
    if (Math.random() < 0.22) items.push({ itemId: pickOne(SCROLL_T1), count: 1 });
  } else if (roll < 0.8) {
    const p = Math.random();
    items.push({
      itemId: p < 0.55 ? 'potion-health-greater' : 'potion-mana-greater',
      count: 1 + (Math.random() < 0.25 ? 1 : 0),
    });
  } else if (roll < 0.9) {
    items.push({ itemId: pickOne(CURIOS), count: 1 });
    items.push({ itemId: pickOne(CURIOS), count: 1 });
  } else {
    items.push({ itemId: 'silver-key', count: 1 });
    if (Math.random() < 0.5) items.push({ itemId: pickOne(SCROLL_T2), count: 1 });
  }
  return {
    items: filterStarterSpellScrolls(items),
    gold,
  };
}

function rollGreatLoot(): ChestLoot {
  const gold: [number, number] = [randInt(65, 110), 0];
  const items: { itemId: ItemId; count: number }[] = [
    { itemId: pickOne(GREAT_CHASE), count: 1 },
  ];
  if (Math.random() < 0.65) {
    items.push({ itemId: pickOne(SCROLL_T3), count: 1 });
  } else if (Math.random() < 0.5) {
    items.push({ itemId: 'elixir-revive', count: 1 });
  } else {
    items.push({ itemId: 'potion-health-greater', count: 1 });
    items.push({ itemId: 'potion-mana-greater', count: 1 });
  }
  return {
    items: filterStarterSpellScrolls(items),
    gold,
  };
}

export function rollChestLoot(tier: ChestTier = 'common'): ChestLoot {
  switch (tier) {
    case 'fine':
      return rollFineLoot();
    case 'great':
      return rollGreatLoot();
    default:
      return rollCommonLoot();
  }
}
