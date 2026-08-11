import type { ItemId } from './items';
import { filterStarterSpellScrolls } from './items';

export type PropType = 'campfire' | 'chest' | 'door' | 'lever';

export interface PropDef {
  type: PropType;
  name: string;
  spritePath: string;
  spritePathOpen?: string;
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
  opts: { propId: string; now: number; opened?: boolean },
): string {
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

/** Cheap chests — curiosity over pantry: scrolls, light gear, rare supply. */
const COMMON_LOOT: ChestLoot[] = [
  // ── Scrolls (tier 1) ───────────────────────────────────────────────────
  { items: [{ itemId: 'scroll-fireball', count: 1 }, { itemId: 'scroll-frost-shard', count: 1 }], gold: [10, 18] },
  { items: [{ itemId: 'scroll-smite', count: 1 }, { itemId: 'scroll-bless', count: 1 }], gold: [10, 18] },
  { items: [{ itemId: 'scroll-smite', count: 1 }, { itemId: 'oak-wand', count: 1 }], gold: [12, 20] },
  { items: [{ itemId: 'scroll-venom-bolt', count: 1 }, { itemId: 'dagger', count: 1 }], gold: [12, 22] },
  { items: [{ itemId: 'scroll-fireball', count: 1 }], gold: [14, 24] },
  { items: [{ itemId: 'scroll-holy-bolt', count: 1 }], gold: [14, 24] },
  // ── Light gear / keys ──────────────────────────────────────────────────
  { items: [{ itemId: 'oak-wand', count: 1 }, { itemId: 'scroll-venom-bolt', count: 1 }], gold: [12, 20] },
  { items: [{ itemId: 'silver-key', count: 1 }, { itemId: 'scroll-bless', count: 1 }], gold: [10, 18] },
  { items: [{ itemId: 'leather-armor', count: 1 }, { itemId: 'scroll-bless', count: 1 }], gold: [12, 22] },
  { items: [{ itemId: 'mage-robe', count: 1 }, { itemId: 'scroll-frost-shard', count: 1 }], gold: [12, 22] },
  // ── Sparse supplies (not the default payoff) ───────────────────────────
  { items: [{ itemId: 'potion-health', count: 1 }, { itemId: 'scroll-smite', count: 1 }], gold: [8, 16] },
  { items: [{ itemId: 'rations', count: 1 }, { itemId: 'scroll-frost-shard', count: 1 }], gold: [8, 14] },
];

/** Guarded / locked / trapped — fine gear + mid scrolls; supplies as garnish. */
const FINE_LOOT: ChestLoot[] = [
  { items: [{ itemId: 'steel-sword', count: 1 }, { itemId: 'scroll-smite', count: 1 }], gold: [22, 40] },
  { items: [{ itemId: 'kris-knife', count: 1 }, { itemId: 'rapier', count: 1 }], gold: [20, 36] },
  { items: [{ itemId: 'temple-mace', count: 1 }, { itemId: 'scroll-cure-wounds', count: 1 }], gold: [22, 40] },
  { items: [{ itemId: 'runed-staff', count: 1 }, { itemId: 'arcane-tome', count: 1 }], gold: [24, 42] },
  { items: [{ itemId: 'greatsword', count: 1 }, { itemId: 'scroll-holy-bolt', count: 1 }], gold: [24, 44] },
  { items: [{ itemId: 'axe', count: 1 }, { itemId: 'scroll-shield-of-faith', count: 1 }], gold: [22, 40] },
  { items: [{ itemId: 'chainmail', count: 1 }, { itemId: 'scroll-bless', count: 1 }], gold: [28, 48] },
  { items: [{ itemId: 'iron-shield', count: 1 }, { itemId: 'scroll-cure-wounds', count: 1 }], gold: [24, 42] },
  { items: [{ itemId: 'ring-of-might', count: 1 }, { itemId: 'scroll-lightning', count: 1 }], gold: [25, 45] },
  { items: [{ itemId: 'amulet-of-focus', count: 1 }, { itemId: 'scroll-frost-shard', count: 1 }], gold: [25, 45] },
  { items: [{ itemId: 'cloak-of-evasion', count: 1 }, { itemId: 'scroll-ice-nova', count: 1 }], gold: [25, 45] },
  { items: [{ itemId: 'scroll-lightning', count: 1 }, { itemId: 'silver-key', count: 1 }], gold: [20, 36] },
  { items: [{ itemId: 'scroll-frost-shard', count: 1 }, { itemId: 'scroll-venom-bolt', count: 1 }], gold: [18, 34] },
  { items: [{ itemId: 'scroll-cure-wounds', count: 1 }, { itemId: 'scroll-prayer-of-healing', count: 1 }], gold: [18, 34] },
  { items: [{ itemId: 'scroll-shield-of-faith', count: 1 }, { itemId: 'scroll-arcane-blast', count: 1 }], gold: [20, 38] },
  { items: [{ itemId: 'scroll-fireball', count: 1 }, { itemId: 'potion-mana', count: 1 }], gold: [20, 36] },
];

/** Boss-tier hoard — rare/unique; one supply stack max, more scrolls. */
const GREAT_LOOT: ChestLoot[] = [
  {
    items: [
      { itemId: 'plate-armor', count: 1 },
      { itemId: 'scroll-sanctuary', count: 1 },
    ],
    gold: [60, 100],
  },
  {
    items: [
      { itemId: 'archmage-staff', count: 1 },
      { itemId: 'scroll-meteor', count: 1 },
    ],
    gold: [60, 100],
  },
  {
    items: [
      { itemId: 'warhammer', count: 1 },
      { itemId: 'amulet-of-vigor', count: 1 },
      { itemId: 'scroll-holy-bolt', count: 1 },
    ],
    gold: [60, 100],
  },
  {
    items: [
      { itemId: 'bone-crusher', count: 1 },
      { itemId: 'elixir-revive', count: 1 },
      { itemId: 'scroll-greater-heal', count: 1 },
    ],
    gold: [70, 110],
  },
  {
    items: [
      { itemId: 'void-staff', count: 1 },
      { itemId: 'scroll-disintegrate', count: 1 },
    ],
    gold: [70, 110],
  },
  {
    items: [
      { itemId: 'dawnbreaker', count: 1 },
      { itemId: 'pendant-of-faith', count: 1 },
      { itemId: 'scroll-resurrection', count: 1 },
    ],
    gold: [70, 110],
  },
  {
    items: [
      { itemId: 'serpent-fang', count: 1 },
      { itemId: 'cloak-of-evasion', count: 1 },
      { itemId: 'scroll-venom-bolt', count: 1 },
    ],
    gold: [65, 100],
  },
  {
    items: [
      { itemId: 'bloodletter', count: 1 },
      { itemId: 'ring-of-might', count: 1 },
      { itemId: 'scroll-chain-lightning', count: 1 },
    ],
    gold: [65, 100],
  },
  {
    items: [
      { itemId: 'scroll-meteor', count: 1 },
      { itemId: 'scroll-greater-heal', count: 1 },
      { itemId: 'scroll-sanctuary', count: 1 },
    ],
    gold: [60, 100],
  },
];

const TIER_TABLES: Record<ChestTier, ChestLoot[]> = {
  common: COMMON_LOOT,
  fine: FINE_LOOT,
  great: GREAT_LOOT,
};

export function rollChestLoot(tier: ChestTier = 'common'): ChestLoot {
  const tables = TIER_TABLES[tier] ?? COMMON_LOOT;
  const t = tables[Math.floor(Math.random() * tables.length)];
  const [min, max] = t.gold;
  return {
    items: filterStarterSpellScrolls(t.items.map((i) => ({ ...i }))),
    gold: [Math.floor(Math.random() * (max - min + 1)) + min, 0],
  };
}
