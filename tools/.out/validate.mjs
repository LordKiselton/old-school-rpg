// tools/validate-content.ts
import { existsSync } from "node:fs";
import { resolve } from "node:path";

// src/data/spells.ts
var ARROW_SPRITE = "/sprites/vfx/spell-magic-arrow.png";
var FIRE_SPRITE = "/sprites/vfx/spell-fireball.png";
var BOLT_SPRITE = "/sprites/vfx/spell-lightning.png";
var HEAL_SPRITE = "/sprites/vfx/spell-heal-sparkle.png";
var SPELLS = {
  // ── MAGE ──────────────────────────────────────────────────────────────────
  "magic-arrow": {
    id: "magic-arrow",
    element: "dark",
    name: "\u041C\u0430\u0433\u0438\u0447\u0435\u0441\u043A\u0430\u044F \u0441\u0442\u0440\u0435\u043B\u0430",
    school: "mage",
    tier: 1,
    manaCost: 3,
    target: "enemy",
    effect: "damage",
    damage: { n: 1, d: 6 },
    description: "\u0421\u0433\u0443\u0441\u0442\u043E\u043A \u0444\u0438\u043E\u043B\u0435\u0442\u043E\u0432\u043E\u0439 \u044D\u043D\u0435\u0440\u0433\u0438\u0438 \u2014 \u0434\u0435\u0448\u0451\u0432\u044B\u0439 \u043D\u0430\u0434\u0451\u0436\u043D\u044B\u0439 \u0443\u0440\u043E\u043D.",
    vfx: "arrow",
    vfxPath: ARROW_SPRITE,
    classes: ["mage"]
  },
  "frost-shard": {
    id: "frost-shard",
    element: "ice",
    name: "\u041B\u0435\u0434\u044F\u043D\u043E\u0439 \u043E\u0441\u043A\u043E\u043B\u043E\u043A",
    school: "mage",
    tier: 1,
    manaCost: 4,
    target: "enemy",
    effect: "damage",
    damage: { n: 1, d: 8 },
    description: "\u041E\u0441\u0442\u0440\u044B\u0439 \u0448\u0438\u043F \u043B\u044C\u0434\u0430. \u041C\u043E\u0436\u0435\u0442 \u043E\u0433\u043B\u0443\u0448\u0438\u0442\u044C \u0432\u0440\u0430\u0433\u0430 \u043D\u0430 \u0440\u0430\u0443\u043D\u0434.",
    vfx: "arrow",
    vfxPath: ARROW_SPRITE,
    classes: ["mage"],
    rider: { status: "stun", chance: 0.25, turns: 1 }
  },
  fireball: {
    id: "fireball",
    element: "fire",
    name: "\u041E\u0433\u043D\u0435\u043D\u043D\u044B\u0439 \u0448\u0430\u0440",
    school: "mage",
    tier: 1,
    manaCost: 6,
    target: "aoe-enemies",
    effect: "damage",
    damage: { n: 2, d: 6 },
    description: "\u0412\u0437\u0440\u044B\u0432 \u043F\u043B\u0430\u043C\u0435\u043D\u0438 \u043D\u0430\u043A\u0440\u044B\u0432\u0430\u0435\u0442 \u0432\u0441\u0435\u0445 \u0432\u0440\u0430\u0433\u043E\u0432 \u0432 \u0431\u043E\u044E.",
    vfx: "fireball",
    vfxPath: FIRE_SPRITE,
    classes: ["mage"]
  },
  lightning: {
    id: "lightning",
    element: "lightning",
    name: "\u041C\u043E\u043B\u043D\u0438\u044F",
    school: "mage",
    tier: 2,
    manaCost: 5,
    target: "enemy",
    effect: "damage",
    damage: { n: 2, d: 8 },
    description: "\u0423\u0434\u0430\u0440 \u043C\u043E\u043B\u043D\u0438\u0438 \u0432 \u043E\u0434\u043D\u043E\u0433\u043E \u0432\u0440\u0430\u0433\u0430. \u0412\u044B\u0441\u043E\u043A\u0438\u0439 \u043E\u0434\u0438\u043D\u043E\u0447\u043D\u044B\u0439 \u0443\u0440\u043E\u043D.",
    vfx: "lightning",
    vfxPath: BOLT_SPRITE,
    classes: ["mage"]
  },
  "venom-bolt": {
    id: "venom-bolt",
    element: "poison",
    name: "\u042F\u0434\u043E\u0432\u0438\u0442\u0430\u044F \u0441\u0442\u0440\u0435\u043B\u0430",
    school: "mage",
    tier: 2,
    manaCost: 5,
    target: "enemy",
    effect: "damage",
    damage: { n: 1, d: 4 },
    description: "\u0421\u043B\u0430\u0431\u044B\u0439 \u0443\u0434\u0430\u0440, \u043D\u043E \u0432\u043F\u0440\u044B\u0441\u043A\u0438\u0432\u0430\u0435\u0442 \u044F\u0434 \u2014 \u0443\u0440\u043E\u043D \u043A\u0430\u0436\u0434\u044B\u0439 \u0445\u043E\u0434.",
    vfx: "arrow",
    vfxPath: ARROW_SPRITE,
    classes: ["mage"],
    rider: { status: "poison", chance: 1, turns: 3, power: 3 }
  },
  "ice-nova": {
    id: "ice-nova",
    element: "ice",
    name: "\u041B\u0435\u0434\u044F\u043D\u0430\u044F \u0432\u0441\u043F\u044B\u0448\u043A\u0430",
    school: "mage",
    tier: 2,
    manaCost: 8,
    target: "aoe-enemies",
    effect: "damage",
    damage: { n: 2, d: 4 },
    description: "\u0412\u043E\u043B\u043D\u0430 \u0445\u043E\u043B\u043E\u0434\u0430 \u043F\u043E \u0432\u0441\u0435\u043C \u0432\u0440\u0430\u0433\u0430\u043C \u2014 \u0448\u0430\u043D\u0441 \u043E\u0433\u043B\u0443\u0448\u0438\u0442\u044C \u043A\u0430\u0436\u0434\u043E\u0433\u043E.",
    vfx: "fireball",
    vfxPath: FIRE_SPRITE,
    classes: ["mage"],
    rider: { status: "stun", chance: 0.3, turns: 1 }
  },
  "arcane-blast": {
    id: "arcane-blast",
    element: "dark",
    name: "\u0427\u0430\u0440\u043E\u0434\u0435\u0439\u0441\u043A\u0438\u0439 \u0437\u0430\u043B\u043F",
    school: "mage",
    tier: 2,
    manaCost: 8,
    target: "enemy",
    effect: "damage",
    damage: { n: 3, d: 6 },
    description: "\u041A\u043E\u043D\u0446\u0435\u043D\u0442\u0440\u0438\u0440\u043E\u0432\u0430\u043D\u043D\u044B\u0439 \u0440\u0430\u0437\u0440\u044F\u0434 \u0447\u0438\u0441\u0442\u043E\u0439 \u043C\u0430\u0433\u0438\u0438 \u0432 \u043E\u0434\u043D\u0443 \u0446\u0435\u043B\u044C.",
    vfx: "lightning",
    vfxPath: BOLT_SPRITE,
    classes: ["mage"]
  },
  "chain-lightning": {
    id: "chain-lightning",
    element: "lightning",
    name: "\u0426\u0435\u043F\u043D\u0430\u044F \u043C\u043E\u043B\u043D\u0438\u044F",
    school: "mage",
    tier: 3,
    manaCost: 11,
    target: "aoe-enemies",
    effect: "damage",
    damage: { n: 2, d: 6 },
    description: "\u041C\u043E\u043B\u043D\u0438\u044F \u043F\u0440\u044B\u0433\u0430\u0435\u0442 \u043C\u0435\u0436\u0434\u0443 \u0432\u0441\u0435\u043C\u0438 \u0432\u0440\u0430\u0433\u0430\u043C\u0438 \u0432 \u0441\u0442\u0440\u043E\u044E.",
    vfx: "lightning",
    vfxPath: BOLT_SPRITE,
    classes: ["mage"]
  },
  meteor: {
    id: "meteor",
    element: "fire",
    name: "\u041C\u0435\u0442\u0435\u043E\u0440",
    school: "mage",
    tier: 3,
    manaCost: 14,
    target: "aoe-enemies",
    effect: "damage",
    damage: { n: 3, d: 8 },
    description: "\u041F\u044B\u043B\u0430\u044E\u0449\u0430\u044F \u0433\u043B\u044B\u0431\u0430 \u043E\u0431\u0440\u0443\u0448\u0438\u0432\u0430\u0435\u0442\u0441\u044F \u043D\u0430 \u0432\u0435\u0441\u044C \u0432\u0440\u0430\u0436\u0435\u0441\u043A\u0438\u0439 \u043E\u0442\u0440\u044F\u0434.",
    vfx: "fireball",
    vfxPath: FIRE_SPRITE,
    classes: ["mage"]
  },
  disintegrate: {
    id: "disintegrate",
    element: "dark",
    name: "\u0420\u0430\u0441\u043F\u0430\u0434",
    school: "mage",
    tier: 3,
    manaCost: 15,
    target: "enemy",
    effect: "damage",
    damage: { n: 5, d: 8 },
    description: "\u041B\u0443\u0447 \u0430\u043D\u043D\u0438\u0433\u0438\u043B\u044F\u0446\u0438\u0438 \u2014 \u0441\u043E\u043A\u0440\u0443\u0448\u0438\u0442\u0435\u043B\u044C\u043D\u044B\u0439 \u0443\u0440\u043E\u043D \u043F\u043E \u043E\u0434\u043D\u043E\u0439 \u0446\u0435\u043B\u0438.",
    vfx: "lightning",
    vfxPath: BOLT_SPRITE,
    classes: ["mage"]
  },
  // ── CLERIC ────────────────────────────────────────────────────────────────
  "cure-light-wounds": {
    id: "cure-light-wounds",
    name: "\u041B\u0435\u0447\u0435\u043D\u0438\u0435 \u043B\u0451\u0433\u043A\u0438\u0445 \u0440\u0430\u043D",
    school: "cleric",
    tier: 1,
    manaCost: 4,
    target: "ally",
    effect: "heal",
    damage: { n: 2, d: 4 },
    description: "\u0412\u043E\u0441\u0441\u0442\u0430\u043D\u0430\u0432\u043B\u0438\u0432\u0430\u0435\u0442 HP \u043E\u0434\u043D\u043E\u043C\u0443 \u0441\u043E\u044E\u0437\u043D\u0438\u043A\u0443.",
    vfx: "heal",
    vfxPath: HEAL_SPRITE,
    classes: ["cleric"]
  },
  bless: {
    id: "bless",
    name: "\u0411\u043B\u0430\u0433\u043E\u0441\u043B\u043E\u0432\u0435\u043D\u0438\u0435",
    school: "cleric",
    tier: 1,
    manaCost: 5,
    target: "all-allies",
    effect: "buff-attack",
    description: "\u0412\u0441\u044F \u043F\u0430\u0440\u0442\u0438\u044F \u0431\u044C\u0451\u0442 \u0442\u043E\u0447\u043D\u0435\u0435 \u0438 \u0441\u0438\u043B\u044C\u043D\u0435\u0435 \u043D\u0430 3 \u0440\u0430\u0443\u043D\u0434\u0430 (+2 \u043A \u0430\u0442\u0430\u043A\u0435).",
    vfx: "heal",
    vfxPath: HEAL_SPRITE,
    classes: ["cleric"],
    buffAttack: 2,
    duration: 3
  },
  smite: {
    id: "smite",
    element: "light",
    name: "\u041A\u0430\u0440\u0430",
    school: "cleric",
    tier: 1,
    manaCost: 4,
    target: "enemy",
    effect: "damage",
    damage: { n: 1, d: 8 },
    description: "\u0423\u0434\u0430\u0440 \u0441\u0432\u044F\u0449\u0435\u043D\u043D\u043E\u0439 \u0441\u0438\u043B\u044B \u043F\u043E \u043E\u0434\u043D\u043E\u043C\u0443 \u0432\u0440\u0430\u0433\u0443.",
    vfx: "arrow",
    vfxPath: ARROW_SPRITE,
    classes: ["cleric"]
  },
  "cure-wounds": {
    id: "cure-wounds",
    name: "\u041B\u0435\u0447\u0435\u043D\u0438\u0435 \u0440\u0430\u043D",
    school: "cleric",
    tier: 2,
    manaCost: 7,
    target: "ally",
    effect: "heal",
    damage: { n: 3, d: 6 },
    description: "\u0421\u0443\u0449\u0435\u0441\u0442\u0432\u0435\u043D\u043D\u043E\u0435 \u0438\u0441\u0446\u0435\u043B\u0435\u043D\u0438\u0435 \u043E\u0434\u043D\u043E\u0433\u043E \u0441\u043E\u044E\u0437\u043D\u0438\u043A\u0430.",
    vfx: "heal",
    vfxPath: HEAL_SPRITE,
    classes: ["cleric"]
  },
  "shield-of-faith": {
    id: "shield-of-faith",
    name: "\u0429\u0438\u0442 \u0432\u0435\u0440\u044B",
    school: "cleric",
    tier: 2,
    manaCost: 6,
    target: "ally",
    effect: "shield",
    damage: { n: 2, d: 6 },
    description: "\u041E\u043A\u0443\u0442\u044B\u0432\u0430\u0435\u0442 \u0441\u043E\u044E\u0437\u043D\u0438\u043A\u0430 \u0431\u0430\u0440\u044C\u0435\u0440\u043E\u043C, \u043F\u043E\u0433\u043B\u043E\u0449\u0430\u044E\u0449\u0438\u043C \u0443\u0440\u043E\u043D.",
    vfx: "heal",
    vfxPath: HEAL_SPRITE,
    classes: ["cleric"]
  },
  "holy-bolt": {
    id: "holy-bolt",
    element: "light",
    name: "\u0421\u0432\u044F\u0449\u0435\u043D\u043D\u044B\u0439 \u0440\u0430\u0437\u0440\u044F\u0434",
    school: "cleric",
    tier: 2,
    manaCost: 7,
    target: "enemy",
    effect: "damage",
    damage: { n: 2, d: 6 },
    description: "\u041B\u0443\u0447 \u0441\u0432\u0435\u0442\u0430 \u0436\u0436\u0451\u0442 \u0432\u0440\u0430\u0433\u0430 \u2014 \u043E\u0441\u043E\u0431\u0435\u043D\u043D\u043E \u043D\u0435\u0436\u0438\u0442\u044C. \u041C\u043E\u0436\u0435\u0442 \u043E\u0433\u043B\u0443\u0448\u0438\u0442\u044C.",
    vfx: "lightning",
    vfxPath: BOLT_SPRITE,
    classes: ["cleric"],
    rider: { status: "stun", chance: 0.2, turns: 1 }
  },
  "prayer-of-healing": {
    id: "prayer-of-healing",
    name: "\u041C\u043E\u043B\u0438\u0442\u0432\u0430 \u0438\u0441\u0446\u0435\u043B\u0435\u043D\u0438\u044F",
    school: "cleric",
    tier: 2,
    manaCost: 10,
    target: "all-allies",
    effect: "heal-all",
    damage: { n: 2, d: 6 },
    description: "\u0412\u043E\u0441\u0441\u0442\u0430\u043D\u0430\u0432\u043B\u0438\u0432\u0430\u0435\u0442 HP \u0432\u0441\u0435\u0439 \u0436\u0438\u0432\u043E\u0439 \u043F\u0430\u0440\u0442\u0438\u0438.",
    vfx: "heal",
    vfxPath: HEAL_SPRITE,
    classes: ["cleric"]
  },
  sanctuary: {
    id: "sanctuary",
    name: "\u0421\u0432\u044F\u0442\u0438\u043B\u0438\u0449\u0435",
    school: "cleric",
    tier: 3,
    manaCost: 13,
    target: "all-allies",
    effect: "shield",
    damage: { n: 2, d: 6 },
    description: "\u0411\u0430\u0440\u044C\u0435\u0440 \u0432\u0435\u0440\u044B \u043E\u043A\u0443\u0442\u044B\u0432\u0430\u0435\u0442 \u0432\u0441\u044E \u043F\u0430\u0440\u0442\u0438\u044E.",
    vfx: "heal",
    vfxPath: HEAL_SPRITE,
    classes: ["cleric"]
  },
  "greater-heal": {
    id: "greater-heal",
    name: "\u0412\u0435\u043B\u0438\u043A\u043E\u0435 \u0438\u0441\u0446\u0435\u043B\u0435\u043D\u0438\u0435",
    school: "cleric",
    tier: 3,
    manaCost: 12,
    target: "ally",
    effect: "heal",
    damage: { n: 5, d: 6 },
    description: "\u041C\u043E\u0449\u043D\u043E\u0435 \u0438\u0441\u0446\u0435\u043B\u0435\u043D\u0438\u0435, \u043F\u043E\u0434\u043D\u0438\u043C\u0430\u044E\u0449\u0435\u0435 \u0441\u043E\u044E\u0437\u043D\u0438\u043A\u0430 \u043F\u043E\u0447\u0442\u0438 \u0438\u0437 \u043B\u044E\u0431\u043E\u0433\u043E \u0441\u043E\u0441\u0442\u043E\u044F\u043D\u0438\u044F.",
    vfx: "heal",
    vfxPath: HEAL_SPRITE,
    classes: ["cleric"]
  },
  resurrection: {
    id: "resurrection",
    name: "\u0412\u043E\u0441\u043A\u0440\u0435\u0448\u0435\u043D\u0438\u0435",
    school: "cleric",
    tier: 3,
    manaCost: 16,
    target: "dead-ally",
    effect: "revive",
    damage: { n: 3, d: 8 },
    description: "\u0412\u043E\u0437\u0432\u0440\u0430\u0449\u0430\u0435\u0442 \u043F\u0430\u0432\u0448\u0435\u0433\u043E \u0441\u043E\u044E\u0437\u043D\u0438\u043A\u0430 \u0432 \u0441\u0442\u0440\u043E\u0439 \u0441 \u0447\u0430\u0441\u0442\u044C\u044E \u0437\u0434\u043E\u0440\u043E\u0432\u044C\u044F.",
    vfx: "heal",
    vfxPath: HEAL_SPRITE,
    classes: ["cleric"]
  }
};
var STARTER_SPELLS = {
  knight: [],
  rogue: [],
  mage: ["magic-arrow"],
  cleric: ["cure-light-wounds"]
};
var STARTER_SPELL_ID_SET = new Set(
  Object.values(STARTER_SPELLS).flat()
);

// src/data/items.ts
var BASE_ITEMS = {
  // ── Starter / common weapons ───────────────────────────────────────────
  sword: {
    id: "sword",
    name: "\u041C\u0435\u0447",
    type: "weapon",
    slot: "hand",
    grip: "one-hand",
    category: "martial",
    rarity: "common",
    spritePath: "/sprites/items/sword.png",
    description: "\u0421\u0442\u0430\u0440\u0442\u043E\u0432\u044B\u0439 \u043A\u043B\u0438\u043D\u043E\u043A \u0440\u044B\u0446\u0430\u0440\u044F.",
    damage: { n: 1, d: 8 },
    weaponSpeed: "medium",
    classes: ["knight", "rogue"],
    weight: 3
  },
  dagger: {
    id: "dagger",
    name: "\u041A\u0438\u043D\u0436\u0430\u043B",
    type: "weapon",
    slot: "hand",
    grip: "light",
    category: "finesse",
    rarity: "common",
    spritePath: "/sprites/items/dagger.png",
    description: "\u0421\u0442\u0430\u0440\u0442\u043E\u0432\u044B\u0439 \u043B\u0451\u0433\u043A\u0438\u0439 \u043A\u043B\u0438\u043D\u043E\u043A. \u041F\u0430\u0440\u043D\u044B\u0439.",
    damage: { n: 1, d: 4 },
    weaponSpeed: "fast",
    classes: ["rogue"],
    weight: 1
  },
  mace: {
    id: "mace",
    name: "\u0411\u0443\u043B\u0430\u0432\u0430",
    type: "weapon",
    slot: "hand",
    grip: "one-hand",
    category: "blunt",
    rarity: "common",
    spritePath: "/sprites/items/mace.png",
    description: "\u0421\u0442\u0430\u0440\u0442\u043E\u0432\u043E\u0435 \u0434\u0440\u043E\u0431\u044F\u0449\u0435\u0435 \u043E\u0440\u0443\u0436\u0438\u0435.",
    damage: { n: 1, d: 8 },
    weaponSpeed: "medium",
    classes: ["knight", "cleric"],
    weight: 4
  },
  "apprentice-staff": {
    id: "apprentice-staff",
    name: "\u041F\u043E\u0441\u043E\u0445 \u0443\u0447\u0435\u043D\u0438\u043A\u0430",
    type: "weapon",
    slot: "hand",
    grip: "two-hand",
    category: "staff",
    rarity: "common",
    spellPower: 2,
    spritePath: "/sprites/items/apprentice-staff.png",
    description: "\u0421\u0442\u0430\u0440\u0442\u043E\u0432\u044B\u0439 \u043F\u043E\u0441\u043E\u0445. +2 \u043A \u0441\u0438\u043B\u0435 \u0437\u0430\u043A\u043B\u0438\u043D\u0430\u043D\u0438\u0439.",
    damage: { n: 1, d: 6 },
    classes: ["mage", "cleric"],
    weight: 3
  },
  "oak-wand": {
    id: "oak-wand",
    name: "\u0414\u0443\u0431\u043E\u0432\u044B\u0439 \u0436\u0435\u0437\u043B",
    type: "weapon",
    slot: "hand",
    grip: "one-hand",
    category: "wand",
    rarity: "common",
    spellPower: 1,
    spritePath: "/sprites/items/oak-wand.png",
    description: "\u041B\u0451\u0433\u043A\u0438\u0439 \u0436\u0435\u0437\u043B. +1 \u043A \u0441\u0438\u043B\u0435 \u0437\u0430\u043A\u043B\u0438\u043D\u0430\u043D\u0438\u0439. \u0421\u043E\u0447\u0435\u0442\u0430\u0435\u0442\u0441\u044F \u0441 \u043A\u043D\u0438\u0433\u043E\u0439.",
    damage: { n: 1, d: 4 },
    classes: ["mage", "cleric"],
    weight: 1
  },
  // ── Fine upgrades (strictly better than starter of the same niche) ─────
  "steel-sword": {
    id: "steel-sword",
    name: "\u0421\u0442\u0430\u043B\u044C\u043D\u043E\u0439 \u043C\u0435\u0447",
    type: "weapon",
    slot: "hand",
    grip: "one-hand",
    category: "martial",
    rarity: "fine",
    spritePath: "/sprites/items/sword.png",
    description: "\u0417\u0430\u043A\u0430\u043B\u0451\u043D\u043D\u044B\u0439 \u043A\u043B\u0438\u043D\u043E\u043A.",
    damage: { n: 1, d: 10 },
    weaponSpeed: "medium",
    classes: ["knight", "rogue"],
    weight: 3
  },
  "kris-knife": {
    id: "kris-knife",
    name: "\u0412\u043E\u043B\u043D\u0438\u0441\u0442\u044B\u0439 \u043A\u0440\u0438\u0436",
    type: "weapon",
    slot: "hand",
    grip: "light",
    category: "finesse",
    rarity: "fine",
    spritePath: "/sprites/items/kris-knife.png",
    description: "30% \u0448\u0430\u043D\u0441 \u043E\u0442\u0440\u0430\u0432\u0438\u0442\u044C \u043D\u0430 2 \u0445\u043E\u0434\u0430 (2 \u0443\u0440\u043E\u043D\u0430/\u0445\u043E\u0434). \u041F\u0430\u0440\u043D\u044B\u0439.",
    damage: { n: 1, d: 6 },
    weaponSpeed: "fast",
    classes: ["rogue"],
    onHitRider: { status: "poison", chance: 0.3, turns: 2, power: 2 },
    weight: 1
  },
  rapier: {
    id: "rapier",
    name: "\u0420\u0430\u043F\u0438\u0440\u0430",
    type: "weapon",
    slot: "hand",
    grip: "one-hand",
    category: "finesse",
    rarity: "fine",
    spritePath: "/sprites/items/rapier.png",
    description: "\u041A\u043E\u043B\u044E\u0449\u0438\u0439. \u041D\u0435 \u043F\u0430\u0440\u043D\u0430\u044F.",
    damage: { n: 1, d: 8 },
    weaponSpeed: "fast",
    classes: ["rogue"],
    weight: 2
  },
  "temple-mace": {
    id: "temple-mace",
    name: "\u0425\u0440\u0430\u043C\u043E\u0432\u0430\u044F \u0431\u0443\u043B\u0430\u0432\u0430",
    type: "weapon",
    slot: "hand",
    grip: "one-hand",
    category: "blunt",
    rarity: "fine",
    spritePath: "/sprites/items/mace.png",
    description: "\u041E\u0441\u0432\u044F\u0449\u0451\u043D\u043D\u0430\u044F \u0431\u0443\u043B\u0430\u0432\u0430. +1 \u043A \u0441\u0438\u043B\u0435 \u0437\u0430\u043A\u043B\u0438\u043D\u0430\u043D\u0438\u0439.",
    damage: { n: 1, d: 10 },
    spellPower: 1,
    weaponSpeed: "medium",
    classes: ["knight", "cleric"],
    weight: 4
  },
  axe: {
    id: "axe",
    name: "\u0411\u043E\u0435\u0432\u043E\u0439 \u0442\u043E\u043F\u043E\u0440",
    type: "weapon",
    slot: "hand",
    grip: "two-hand",
    category: "martial",
    rarity: "fine",
    spritePath: "/sprites/items/axe.png",
    description: "\u0414\u0432\u0443\u0440\u0443\u0447\u043D\u044B\u0439.",
    damage: { n: 1, d: 12 },
    weaponSpeed: "slow",
    classes: ["knight"],
    weight: 6
  },
  greatsword: {
    id: "greatsword",
    name: "\u0414\u0432\u0443\u0440\u0443\u0447\u043D\u044B\u0439 \u043C\u0435\u0447",
    type: "weapon",
    slot: "hand",
    grip: "two-hand",
    category: "martial",
    rarity: "fine",
    attrBonus: { str: 1 },
    spritePath: "/sprites/items/greatsword.png",
    description: "\u0414\u0432\u0443\u0440\u0443\u0447\u043D\u044B\u0439. +1 \u043A \u0421\u0438\u043B\u0435.",
    damage: { n: 2, d: 6 },
    weaponSpeed: "slow",
    classes: ["knight"],
    weight: 7
  },
  "runed-staff": {
    id: "runed-staff",
    name: "\u0420\u0443\u043D\u043D\u044B\u0439 \u043F\u043E\u0441\u043E\u0445",
    type: "weapon",
    slot: "hand",
    grip: "two-hand",
    category: "staff",
    rarity: "fine",
    spellPower: 3,
    spritePath: "/sprites/items/apprentice-staff.png",
    description: "\u041F\u043E\u0441\u043E\u0445. +3 \u043A \u0441\u0438\u043B\u0435 \u0437\u0430\u043A\u043B\u0438\u043D\u0430\u043D\u0438\u0439.",
    damage: { n: 1, d: 6 },
    classes: ["mage", "cleric"],
    weight: 3
  },
  "arcane-tome": {
    id: "arcane-tome",
    name: "\u041C\u0430\u0433\u0438\u0447\u0435\u0441\u043A\u0430\u044F \u043A\u043D\u0438\u0433\u0430",
    type: "accessory",
    slot: "hand",
    grip: "one-hand",
    category: "tome",
    rarity: "fine",
    spellPower: 2,
    armorDefense: 1,
    spritePath: "/sprites/items/arcane-tome.png",
    description: "\u0412\u0442\u043E\u0440\u0430\u044F \u0440\u0443\u043A\u0430 \u0437\u0430\u043A\u043B\u0438\u043D\u0430\u0442\u0435\u043B\u044F: +2 \u0441\u0438\u043B\u0430 \u0437\u0430\u043A\u043B., +1 \u0437\u0430\u0449\u0438\u0442\u0430.",
    classes: ["mage", "cleric"],
    weight: 1
  },
  // ── Rare mid/late ──────────────────────────────────────────────────────
  warhammer: {
    id: "warhammer",
    name: "\u0411\u043E\u0435\u0432\u043E\u0439 \u043C\u043E\u043B\u043E\u0442",
    type: "weapon",
    slot: "hand",
    grip: "two-hand",
    category: "blunt",
    rarity: "rare",
    spritePath: "/sprites/items/warhammer.png",
    description: "25% \u0448\u0430\u043D\u0441 \u043E\u0433\u043B\u0443\u0448\u0438\u0442\u044C \u043D\u0430 1 \u0445\u043E\u0434.",
    damage: { n: 2, d: 6 },
    weaponSpeed: "slow",
    classes: ["knight"],
    onHitRider: { status: "stun", chance: 0.25, turns: 1 },
    weight: 8
  },
  "archmage-staff": {
    id: "archmage-staff",
    name: "\u041F\u043E\u0441\u043E\u0445 \u0430\u0440\u0445\u0438\u043C\u0430\u0433\u0430",
    type: "weapon",
    slot: "hand",
    grip: "two-hand",
    category: "staff",
    rarity: "rare",
    spellPower: 4,
    attrBonus: { int: 1 },
    spritePath: "/sprites/items/archmage-staff.png",
    description: "\u0422\u043E\u043B\u044C\u043A\u043E \u0434\u043B\u044F \u043C\u0430\u0433\u0430. +4 \u0441\u0438\u043B\u0430 \u0437\u0430\u043A\u043B. \u0438 +1 \u0418\u043D\u0442\u0435\u043B\u043B\u0435\u043A\u0442.",
    damage: { n: 1, d: 8 },
    classes: ["mage"],
    weight: 3
  },
  chainmail: {
    id: "chainmail",
    name: "\u041A\u043E\u043B\u044C\u0447\u0443\u0433\u0430",
    type: "armor",
    slot: "armor",
    rarity: "fine",
    spritePath: "/sprites/items/chainmail.png",
    description: "\u0423\u043B\u0443\u0447\u0448\u0435\u043D\u043D\u0430\u044F \u0437\u0430\u0449\u0438\u0442\u0430. +4 \u0437\u0430\u0449\u0438\u0442\u0430.",
    armorDefense: 4,
    classes: ["knight", "cleric"],
    weight: 8
  },
  "plate-armor": {
    id: "plate-armor",
    name: "\u041B\u0430\u0442\u043D\u044B\u0439 \u0434\u043E\u0441\u043F\u0435\u0445",
    type: "armor",
    slot: "armor",
    rarity: "rare",
    spritePath: "/sprites/items/plate-armor.png",
    description: "\u041B\u0443\u0447\u0448\u0430\u044F \u0437\u0430\u0449\u0438\u0442\u0430. +6 \u0437\u0430\u0449\u0438\u0442\u0430.",
    armorDefense: 6,
    classes: ["knight"],
    weight: 14
  },
  "iron-shield": {
    id: "iron-shield",
    name: "\u0416\u0435\u043B\u0435\u0437\u043D\u044B\u0439 \u0449\u0438\u0442",
    type: "shield",
    slot: "hand",
    grip: "one-hand",
    category: "shield",
    rarity: "fine",
    spritePath: "/sprites/items/iron-shield.png",
    description: "\u0429\u0438\u0442. +3 \u0437\u0430\u0449\u0438\u0442\u0430.",
    armorDefense: 3,
    classes: ["knight", "cleric"],
    weight: 5
  },
  // ── Armor starters ─────────────────────────────────────────────────────
  "leather-armor": {
    id: "leather-armor",
    name: "\u041A\u043E\u0436\u0430\u043D\u0430\u044F \u0431\u0440\u043E\u043D\u044F",
    type: "armor",
    slot: "armor",
    rarity: "common",
    spritePath: "/sprites/items/leather-armor.png",
    description: "\u0421\u0442\u0430\u0440\u0442\u043E\u0432\u0430\u044F \u0431\u0440\u043E\u043D\u044F. +2 \u0437\u0430\u0449\u0438\u0442\u0430.",
    armorDefense: 2,
    weight: 4
  },
  "mage-robe": {
    id: "mage-robe",
    name: "\u041C\u0430\u043D\u0442\u0438\u044F \u043C\u0430\u0433\u0430",
    type: "armor",
    slot: "armor",
    rarity: "common",
    spellPower: 1,
    spritePath: "/sprites/items/mage-robe.png",
    description: "\u0421\u0442\u0430\u0440\u0442\u043E\u0432\u0430\u044F \u043C\u0430\u043D\u0442\u0438\u044F. +1 \u0437\u0430\u0449\u0438\u0442\u0430 \u0438 +1 \u0441\u0438\u043B\u0430 \u0437\u0430\u043A\u043B.",
    armorDefense: 1,
    classes: ["mage", "cleric"],
    weight: 2
  },
  // ── Fine class gear (loot / shop) ──────────────────────────────────────
  "iron-flail": {
    id: "iron-flail",
    name: "\u0416\u0435\u043B\u0435\u0437\u043D\u044B\u0439 \u0446\u0435\u043F",
    type: "weapon",
    slot: "hand",
    grip: "one-hand",
    category: "blunt",
    rarity: "fine",
    spritePath: "/sprites/items/iron-flail.png",
    description: "20% \u0448\u0430\u043D\u0441 \u043E\u0433\u043B\u0443\u0448\u0438\u0442\u044C \u043D\u0430 1 \u0445\u043E\u0434.",
    damage: { n: 1, d: 10 },
    weaponSpeed: "medium",
    classes: ["knight"],
    onHitRider: { status: "stun", chance: 0.2, turns: 1 },
    weight: 4
  },
  brigandine: {
    id: "brigandine",
    name: "\u0411\u0440\u0438\u0433\u0430\u043D\u0442\u0438\u043D\u0430",
    type: "armor",
    slot: "armor",
    rarity: "fine",
    spritePath: "/sprites/items/brigandine.png",
    description: "\u0414\u0430\u0435\u0442 \u0441\u043E\u043F\u0440\u043E\u0442\u0438\u0432\u043B\u0435\u043D\u0438\u0435 \u0440\u0435\u0436\u0443\u0449\u0435\u043C\u0443 \u0443\u0440\u043E\u043D\u0443. +5 \u0437\u0430\u0449\u0438\u0442\u0430.",
    armorDefense: 5,
    resists: { slashing: 50 },
    classes: ["knight"],
    weight: 10
  },
  "crystal-wand": {
    id: "crystal-wand",
    name: "\u041A\u0440\u0438\u0441\u0442\u0430\u043B\u044C\u043D\u044B\u0439 \u0436\u0435\u0437\u043B",
    type: "weapon",
    slot: "hand",
    grip: "one-hand",
    category: "wand",
    rarity: "fine",
    spellPower: 2,
    attrBonus: { int: 1 },
    spritePath: "/sprites/items/crystal-wand.png",
    description: "\u0422\u043E\u043B\u044C\u043A\u043E \u0434\u043B\u044F \u043C\u0430\u0433\u0430. +2 \u0441\u0438\u043B\u0430 \u0437\u0430\u043A\u043B. \u0438 +1 \u0418\u043D\u0442\u0435\u043B\u043B\u0435\u043A\u0442.",
    damage: { n: 1, d: 4 },
    classes: ["mage", "cleric"],
    weight: 1
  },
  "silk-vestments": {
    id: "silk-vestments",
    name: "\u0428\u0451\u043B\u043A\u043E\u0432\u044B\u0435 \u043E\u0431\u043B\u0430\u0447\u0435\u043D\u0438\u044F",
    type: "armor",
    slot: "armor",
    rarity: "fine",
    spellPower: 2,
    spritePath: "/sprites/items/silk-vestments.png",
    description: "\u0414\u0430\u0435\u0442 \u0441\u043E\u043F\u0440\u043E\u0442\u0438\u0432\u043B\u0435\u043D\u0438\u0435 \u0442\u044C\u043C\u0435. +3 \u0437\u0430\u0449\u0438\u0442\u0430, +2 \u0441\u0438\u043B\u0430 \u0437\u0430\u043A\u043B.",
    armorDefense: 3,
    resists: { dark: 50 },
    classes: ["mage"],
    weight: 2
  },
  "shadow-dagger": {
    id: "shadow-dagger",
    name: "\u0422\u0435\u043D\u0435\u0432\u043E\u0439 \u043A\u0438\u043D\u0436\u0430\u043B",
    type: "weapon",
    slot: "hand",
    grip: "light",
    category: "finesse",
    rarity: "fine",
    spritePath: "/sprites/items/shadow-dagger.png",
    description: "\u041F\u0430\u0440\u043D\u044B\u0439. 25% \u0448\u0430\u043D\u0441 \u043E\u0442\u0440\u0430\u0432\u0438\u0442\u044C \u043D\u0430 2 \u0445\u043E\u0434\u0430 (2 \u0443\u0440\u043E\u043D\u0430/\u0445\u043E\u0434).",
    damage: { n: 1, d: 5 },
    weaponSpeed: "fast",
    classes: ["rogue"],
    onHitRider: { status: "poison", chance: 0.25, turns: 2, power: 2 },
    weight: 1
  },
  "studded-leather": {
    id: "studded-leather",
    name: "\u041A\u043B\u0451\u043F\u0430\u043D\u0430\u044F \u043A\u043E\u0436\u0430",
    type: "armor",
    slot: "armor",
    rarity: "fine",
    spritePath: "/sprites/items/studded-leather.png",
    description: "\u0423\u0434\u043E\u0431\u043D\u0430\u044F. +3 \u0437\u0430\u0449\u0438\u0442\u0430 \u0438 +1 \u041B\u043E\u0432\u043A\u043E\u0441\u0442\u044C.",
    armorDefense: 3,
    attrBonus: { dex: 1 },
    classes: ["rogue"],
    weight: 5
  },
  "sun-mace": {
    id: "sun-mace",
    name: "\u0421\u043E\u043B\u043D\u0435\u0447\u043D\u0430\u044F \u0431\u0443\u043B\u0430\u0432\u0430",
    type: "weapon",
    slot: "hand",
    grip: "one-hand",
    category: "blunt",
    rarity: "fine",
    spellPower: 1,
    spritePath: "/sprites/items/sun-mace.png",
    description: "\u0414\u0440\u043E\u0431\u044F\u0449\u0435\u0435. +1 \u0441\u0438\u043B\u0430 \u0437\u0430\u043A\u043B. 15% \u0448\u0430\u043D\u0441 \u043E\u0433\u043B\u0443\u0448\u0435\u043D\u0438\u044F.",
    weaponSpeed: "medium",
    classes: ["cleric"],
    onHitRider: { status: "stun", chance: 0.15, turns: 1 },
    weight: 4
  },
  "blessed-chain": {
    id: "blessed-chain",
    name: "\u0411\u043B\u0430\u0433\u043E\u0441\u043B\u043E\u0432\u0435\u043D\u043D\u0430\u044F \u043A\u043E\u043B\u044C\u0447\u0443\u0433\u0430",
    type: "armor",
    slot: "armor",
    rarity: "fine",
    spritePath: "/sprites/items/blessed-chain.png",
    description: "\u0414\u043B\u044F \u0436\u0440\u0435\u0446\u0430. +4 \u0437\u0430\u0449\u0438\u0442\u0430. \u0421\u043E\u043F\u0440. \u0442\u044C\u043C\u0435.",
    armorDefense: 4,
    resists: { dark: 50 },
    classes: ["cleric"],
    weight: 8
  },
  // ── Accessories (fine attr sticks) ─────────────────────────────────────
  "ring-of-might": {
    id: "ring-of-might",
    name: "\u041A\u043E\u043B\u044C\u0446\u043E \u043C\u043E\u0449\u0438",
    type: "accessory",
    slot: "accessory",
    rarity: "fine",
    attrBonus: { str: 2 },
    spritePath: "/sprites/items/ring-of-might.png",
    description: "+2 \u0421\u0438\u043B\u0430. \u0417\u0430\u043C\u0435\u0442\u043D\u044B\u0439 \u043F\u0440\u0438\u0440\u043E\u0441\u0442 \u0443\u0440\u043E\u043D\u0430 \u0432\u0431\u043B\u0438\u0437\u0438.",
    weight: 0
  },
  "amulet-of-focus": {
    id: "amulet-of-focus",
    name: "\u0410\u043C\u0443\u043B\u0435\u0442 \u0441\u043E\u0441\u0440\u0435\u0434\u043E\u0442\u043E\u0447\u0435\u043D\u0438\u044F",
    type: "accessory",
    slot: "accessory",
    rarity: "fine",
    spellPower: 2,
    spritePath: "/sprites/items/amulet-of-focus.png",
    description: "+2 \u0441\u0438\u043B\u0430 \u0437\u0430\u043A\u043B\u0438\u043D\u0430\u043D\u0438\u0439.",
    classes: ["mage", "cleric"],
    weight: 0
  },
  "cloak-of-evasion": {
    id: "cloak-of-evasion",
    name: "\u041F\u043B\u0430\u0449 \u0443\u043A\u043B\u043E\u043D\u0435\u043D\u0438\u044F",
    type: "accessory",
    slot: "accessory",
    rarity: "fine",
    attrBonus: { dex: 2 },
    spritePath: "/sprites/items/cloak-of-evasion.png",
    description: "+2 \u041B\u043E\u0432\u043A\u043E\u0441\u0442\u044C. \u0422\u043E\u0447\u043D\u043E\u0441\u0442\u044C, \u0443\u043A\u043B\u043E\u043D\u0435\u043D\u0438\u0435, \u0438\u043D\u0438\u0446\u0438\u0430\u0442\u0438\u0432\u0430.",
    weight: 0
  },
  "amulet-of-vigor": {
    id: "amulet-of-vigor",
    name: "\u0410\u043C\u0443\u043B\u0435\u0442 \u0441\u0442\u043E\u0439\u043A\u043E\u0441\u0442\u0438",
    type: "accessory",
    slot: "accessory",
    rarity: "fine",
    attrBonus: { con: 2 },
    spritePath: "/sprites/items/amulet-of-vigor.png",
    description: "+2 \u0412\u044B\u043D\u043E\u0441\u043B\u0438\u0432\u043E\u0441\u0442\u044C. \u0411\u043E\u043B\u044C\u0448\u0435 HP \u0438 \u0444\u0438\u0437. \u0441\u0442\u043E\u0439\u043A\u043E\u0441\u0442\u0438.",
    weight: 0
  },
  "circlet-of-intellect": {
    id: "circlet-of-intellect",
    name: "\u0412\u0435\u043D\u0435\u0446 \u0438\u043D\u0442\u0435\u043B\u043B\u0435\u043A\u0442\u0430",
    type: "accessory",
    slot: "accessory",
    rarity: "fine",
    attrBonus: { int: 2 },
    spritePath: "/sprites/items/circlet-of-intellect.png",
    description: "+2 \u0418\u043D\u0442\u0435\u043B\u043B\u0435\u043A\u0442. \u041C\u0430\u043D\u0430 \u0438 \u0441\u0438\u043B\u0430 \u0437\u0430\u043A\u043B. \u043C\u0430\u0433\u0430.",
    classes: ["mage"],
    weight: 0
  },
  "pendant-of-faith": {
    id: "pendant-of-faith",
    name: "\u041F\u043E\u0434\u0432\u0435\u0441\u043A\u0430 \u0432\u0435\u0440\u044B",
    type: "accessory",
    slot: "accessory",
    rarity: "fine",
    attrBonus: { faith: 2 },
    spritePath: "/sprites/items/pendant-of-faith.png",
    description: "+2 \u0412\u0435\u0440\u0430. \u041C\u0430\u043D\u0430 \u0438 \u0441\u0438\u043B\u0430 \u0437\u0430\u043A\u043B. \u0436\u0440\u0435\u0446\u0430.",
    classes: ["cleric"],
    weight: 0
  },
  // ── Uniques (demo toys) ────────────────────────────────────────────────
  "serpent-fang": {
    id: "serpent-fang",
    name: "\u0417\u043C\u0435\u0438\u043D\u044B\u0439 \u043A\u043B\u044B\u043A",
    type: "weapon",
    slot: "hand",
    grip: "light",
    category: "finesse",
    rarity: "unique",
    spritePath: "/sprites/items/kris-knife.png",
    description: "\u041F\u0430\u0440\u043D\u044B\u0439. 45% \u0448\u0430\u043D\u0441 \u043E\u0442\u0440\u0430\u0432\u0438\u0442\u044C (3 \u0445\u043E\u0434\u0430, 3 \u0443\u0440\u043E\u043D\u0430/\u0445\u043E\u0434).",
    damage: { n: 1, d: 6 },
    weaponSpeed: "fast",
    classes: ["rogue"],
    onHitRider: { status: "poison", chance: 0.45, turns: 3, power: 3 },
    weight: 1
  },
  bloodletter: {
    id: "bloodletter",
    name: "\u041A\u0440\u043E\u0432\u043E\u043F\u0438\u0439\u0446\u0430",
    type: "weapon",
    slot: "hand",
    grip: "one-hand",
    category: "martial",
    rarity: "unique",
    aspect: "vampirism",
    spritePath: "/sprites/items/sword.png",
    description: "1d10. \u0412\u0430\u043C\u043F\u0438\u0440\u0438\u0437\u043C: \u0443\u0434\u0430\u0440 \u043B\u0435\u0447\u0438\u0442 \u224825% \u0443\u0440\u043E\u043D\u0430.",
    damage: { n: 1, d: 10 },
    weaponSpeed: "medium",
    classes: ["knight", "rogue"],
    weight: 3
  },
  "bone-crusher": {
    id: "bone-crusher",
    name: "\u041A\u043E\u0441\u0442\u043E\u043B\u043E\u043C",
    type: "weapon",
    slot: "hand",
    grip: "two-hand",
    category: "blunt",
    rarity: "unique",
    attrBonus: { str: 1 },
    spritePath: "/sprites/items/warhammer.png",
    description: "\u0414\u0440\u043E\u0431\u044F\u0449\u0435\u0435. +1 \u0421\u0438\u043B\u0430. 35% \u0448\u0430\u043D\u0441 \u043E\u0433\u043B\u0443\u0448\u0438\u0442\u044C \u043D\u0430 1 \u0445\u043E\u0434.",
    damage: { n: 2, d: 8 },
    weaponSpeed: "slow",
    classes: ["knight"],
    onHitRider: { status: "stun", chance: 0.35, turns: 1 },
    weight: 9
  },
  "void-staff": {
    id: "void-staff",
    name: "\u041F\u043E\u0441\u043E\u0445 \u043F\u0443\u0441\u0442\u043E\u0442\u044B",
    type: "weapon",
    slot: "hand",
    grip: "two-hand",
    category: "staff",
    rarity: "unique",
    spellPower: 5,
    attrBonus: { int: 2 },
    spritePath: "/sprites/items/archmage-staff.png",
    description: "\u0422\u043E\u043B\u044C\u043A\u043E \u0434\u043B\u044F \u043C\u0430\u0433\u0430. +5 \u0441\u0438\u043B\u0430 \u0437\u0430\u043A\u043B. \u0438 +2 \u0418\u043D\u0442\u0435\u043B\u043B\u0435\u043A\u0442.",
    damage: { n: 1, d: 8 },
    classes: ["mage"],
    weight: 3
  },
  dawnbreaker: {
    id: "dawnbreaker",
    name: "\u0420\u0430\u0441\u0441\u0432\u0435\u0442\u043D\u044B\u0439 \u0443\u0434\u0430\u0440",
    type: "weapon",
    slot: "hand",
    grip: "one-hand",
    category: "blunt",
    rarity: "unique",
    spellPower: 2,
    attrBonus: { faith: 1 },
    spritePath: "/sprites/items/mace.png",
    description: "\u0414\u0440\u043E\u0431\u044F\u0449\u0435\u0435. +2 \u0441\u0438\u043B\u0430 \u0437\u0430\u043A\u043B., +1 \u0412\u0435\u0440\u0430. 20% \u0448\u0430\u043D\u0441 \u043E\u0433\u043B\u0443\u0448\u0438\u0442\u044C.",
    damage: { n: 1, d: 10 },
    weaponSpeed: "medium",
    classes: ["cleric"],
    onHitRider: { status: "stun", chance: 0.2, turns: 1 },
    weight: 4
  },
  // ── Consumables / quest / currency ─────────────────────────────────────
  "potion-health": {
    id: "potion-health",
    name: "\u0417\u0435\u043B\u044C\u0435 \u0437\u0434\u043E\u0440\u043E\u0432\u044C\u044F",
    type: "consumable",
    rarity: "common",
    spritePath: "/sprites/items/potion-health.png",
    description: "\u0412\u043E\u0441\u0441\u0442\u0430\u043D\u0430\u0432\u043B\u0438\u0432\u0430\u0435\u0442 15 HP \u043E\u0434\u043D\u043E\u043C\u0443 \u0433\u0435\u0440\u043E\u044E.",
    stackable: true,
    consumeEffect: { kind: "heal-hp", amount: 15 },
    weight: 1
  },
  "potion-mana": {
    id: "potion-mana",
    name: "\u0417\u0435\u043B\u044C\u0435 \u043C\u0430\u043D\u044B",
    type: "consumable",
    rarity: "common",
    spritePath: "/sprites/items/potion-mana.png",
    description: "\u0412\u043E\u0441\u0441\u0442\u0430\u043D\u0430\u0432\u043B\u0438\u0432\u0430\u0435\u0442 10 \u043C\u0430\u043D\u044B \u043E\u0434\u043D\u043E\u043C\u0443 \u0433\u0435\u0440\u043E\u044E.",
    stackable: true,
    consumeEffect: { kind: "heal-mana", amount: 10 },
    weight: 1
  },
  "potion-health-greater": {
    id: "potion-health-greater",
    name: "\u0411\u043E\u043B\u044C\u0448\u043E\u0435 \u0437\u0435\u043B\u044C\u0435 \u0437\u0434\u043E\u0440\u043E\u0432\u044C\u044F",
    type: "consumable",
    rarity: "fine",
    spritePath: "/sprites/items/potion-health-greater.png",
    description: "\u0412\u043E\u0441\u0441\u0442\u0430\u043D\u0430\u0432\u043B\u0438\u0432\u0430\u0435\u0442 30 HP \u043E\u0434\u043D\u043E\u043C\u0443 \u0433\u0435\u0440\u043E\u044E.",
    stackable: true,
    consumeEffect: { kind: "heal-hp", amount: 30 },
    weight: 1
  },
  "potion-mana-greater": {
    id: "potion-mana-greater",
    name: "\u0411\u043E\u043B\u044C\u0448\u043E\u0435 \u0437\u0435\u043B\u044C\u0435 \u043C\u0430\u043D\u044B",
    type: "consumable",
    rarity: "fine",
    spritePath: "/sprites/items/potion-mana-greater.png",
    description: "\u0412\u043E\u0441\u0441\u0442\u0430\u043D\u0430\u0432\u043B\u0438\u0432\u0430\u0435\u0442 20 \u043C\u0430\u043D\u044B \u043E\u0434\u043D\u043E\u043C\u0443 \u0433\u0435\u0440\u043E\u044E.",
    stackable: true,
    consumeEffect: { kind: "heal-mana", amount: 20 },
    weight: 1
  },
  "elixir-revive": {
    id: "elixir-revive",
    name: "\u042D\u043B\u0438\u043A\u0441\u0438\u0440 \u0432\u043E\u0441\u043A\u0440\u0435\u0448\u0435\u043D\u0438\u044F",
    type: "consumable",
    spritePath: "/sprites/items/elixir-revive.png",
    description: "\u0412\u043E\u0437\u0432\u0440\u0430\u0449\u0430\u0435\u0442 \u0432 \u0441\u0442\u0440\u043E\u0439 \u0433\u0435\u0440\u043E\u044F \u0431\u0435\u0437 \u0441\u043E\u0437\u043D\u0430\u043D\u0438\u044F \u0441 20 HP.",
    stackable: true,
    rarity: "rare",
    consumeEffect: { kind: "revive", amount: 20 },
    weight: 1
  },
  rations: {
    id: "rations",
    name: "\u041F\u043E\u0445\u043E\u0434\u043D\u044B\u0439 \u043F\u0430\u0451\u043A",
    type: "consumable",
    rarity: "common",
    spritePath: "/sprites/items/rations.png",
    description: "\u041D\u0443\u0436\u043D\u044B \u0434\u043B\u044F \u043F\u0440\u0438\u0432\u0430\u043B\u0430 \u0443 \u043A\u043E\u0441\u0442\u0440\u0430 (\u0432\u043E\u0441\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D\u0438\u0435 + \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u0438\u0435).",
    stackable: true,
    weight: 1
  },
  "silver-key": {
    id: "silver-key",
    name: "\u0421\u0435\u0440\u0435\u0431\u0440\u044F\u043D\u044B\u0439 \u043A\u043B\u044E\u0447",
    type: "misc",
    rarity: "common",
    spritePath: "/sprites/items/silver-key.png",
    description: "\u041A\u043B\u044E\u0447 \u043E\u0442 \u0437\u0430\u043F\u0435\u0440\u0442\u044B\u0445 \u0434\u0432\u0435\u0440\u0435\u0439. \u0420\u0430\u0441\u0445\u043E\u0434\u0443\u0435\u0442\u0441\u044F.",
    stackable: true,
    weight: 0
  },
  "curio-antique-coin": {
    id: "curio-antique-coin",
    name: "\u0410\u043D\u0442\u0438\u0447\u043D\u0430\u044F \u043C\u043E\u043D\u0435\u0442\u0430",
    type: "misc",
    rarity: "common",
    spritePath: "/sprites/items/curio-antique-coin.png",
    description: "\u0420\u0435\u0434\u043A\u0430\u044F \u0447\u0435\u043A\u0430\u043D\u043A\u0430. \u0411\u0430\u044E\u043D \u043E\u0446\u0435\u043D\u0438\u0442.",
    stackable: true,
    value: 48,
    weight: 0
  },
  "curio-carved-idol": {
    id: "curio-carved-idol",
    name: "\u0420\u0435\u0437\u043D\u043E\u0439 \u0438\u0434\u043E\u043B",
    type: "misc",
    rarity: "common",
    spritePath: "/sprites/items/curio-carved-idol.png",
    description: "\u0414\u0440\u0435\u0432\u043D\u0438\u0439 \u0442\u043E\u0442\u0435\u043C. \u041C\u043E\u0436\u0435\u0442 \u0438\u043C\u0435\u0442\u044C \u0446\u0435\u043D\u043D\u043E\u0441\u0442\u044C \u0434\u043B\u044F \u043A\u043E\u043B\u043B\u0435\u043A\u0446\u0438\u043E\u043D\u0435\u0440\u0430.",
    stackable: true,
    value: 58,
    weight: 1
  },
  "curio-silver-chalice": {
    id: "curio-silver-chalice",
    name: "\u0421\u0435\u0440\u0435\u0431\u0440\u044F\u043D\u044B\u0439 \u043A\u0443\u0431\u043E\u043A",
    type: "misc",
    rarity: "fine",
    spritePath: "/sprites/items/curio-silver-chalice.png",
    description: "\u041F\u043E\u0442\u0451\u0440\u0442\u044B\u0439 \u0440\u0438\u0442\u0443\u0430\u043B\u044C\u043D\u044B\u0439 \u043A\u0443\u0431\u043E\u043A. \u041C\u043E\u0436\u0435\u0442 \u043F\u0440\u043E\u0434\u0430\u0442\u044C \u043A\u043E\u0442\u0443?",
    stackable: true,
    value: 72,
    weight: 1
  },
  "curio-emerald-cluster": {
    id: "curio-emerald-cluster",
    name: "\u0418\u0437\u0443\u043C\u0440\u0443\u0434\u044B",
    type: "misc",
    rarity: "fine",
    spritePath: "/sprites/items/curio-emerald-cluster.png",
    description: "\u0417\u0430\u043C\u0430\u043D\u0447\u0438\u0432\u043E \u0431\u043B\u0435\u0441\u0442\u044F\u0442.",
    stackable: true,
    value: 88,
    weight: 0
  },
  "curio-rune-tablet": {
    id: "curio-rune-tablet",
    name: "\u0420\u0443\u043D\u0438\u0447\u0435\u0441\u043A\u0430\u044F \u0442\u0430\u0431\u043B\u0438\u0447\u043A\u0430",
    type: "misc",
    rarity: "common",
    spritePath: "/sprites/items/curio-rune-tablet.png",
    description: "\u041E\u0431\u043B\u043E\u043C\u043E\u043A \u0441 \u043D\u0435\u0447\u0438\u0442\u0430\u0435\u043C\u044B\u043C\u0438 \u0437\u043D\u0430\u043A\u0430\u043C\u0438. \u041A\u043E\u0442 \u043B\u044E\u0431\u0438\u0442 \u0442\u0430\u043A\u0438\u0435.",
    stackable: true,
    value: 62,
    weight: 1
  },
  "monster-door-key": {
    id: "monster-door-key",
    name: "\u041A\u043B\u044E\u0447 \u0411\u0430\u044E\u043D\u0430",
    type: "misc",
    rarity: "rare",
    spritePath: "/sprites/items/monster-door-key.png",
    description: "\u041A\u043B\u044E\u0447 \u043E\u0442 \u0427\u0435\u0440\u0442\u043E\u0433\u0430 \u041A\u043E\u043B\u0434\u0443\u043D\u0430. \u041D\u0430\u0433\u0440\u0430\u0434\u0430 \u0437\u0430 \u0440\u043E\u0433 \u043C\u0438\u043D\u043E\u0442\u0430\u0432\u0440\u0430.",
    stackable: false,
    weight: 0
  },
  "minotaur-horn": {
    id: "minotaur-horn",
    name: "\u0420\u043E\u0433 \u043C\u0438\u043D\u043E\u0442\u0430\u0432\u0440\u0430",
    type: "misc",
    rarity: "rare",
    spritePath: "/sprites/items/minotaur-horn.png",
    description: "\u041A\u0432\u0435\u0441\u0442\u043E\u0432\u044B\u0439 \u0442\u0440\u043E\u0444\u0435\u0439 \u0434\u043B\u044F \u0411\u0430\u044E\u043D\u0430.",
    stackable: false,
    weight: 1
  },
  gold: {
    id: "gold",
    name: "\u0417\u043E\u043B\u043E\u0442\u043E",
    type: "misc",
    rarity: "common",
    spritePath: "/sprites/items/gold.png",
    description: "\u041C\u043E\u043D\u0435\u0442\u044B \u0438\u0437 \u043F\u043E\u0434\u0437\u0435\u043C\u0435\u043B\u044C\u044F. \u041A\u043E\u0431\u043E\u043B\u044C\u0434\u044B \u043C\u043E\u0433\u0443\u0442 \u0441\u0442\u0430\u0449\u0438\u0442\u044C \u0447\u0430\u0441\u0442\u044C.",
    stackable: true,
    value: 1,
    weight: 0
  }
};
var SCROLL_ITEMS = Object.fromEntries(
  Object.keys(SPELLS).map((spellId) => {
    const sp = SPELLS[spellId];
    const id = `scroll-${spellId}`;
    const rarity = sp.tier <= 1 ? "common" : sp.tier <= 2 ? "fine" : "rare";
    return [id, {
      id,
      name: `\u0421\u0432\u0438\u0442\u043E\u043A: ${sp.name}`,
      type: "misc",
      rarity,
      spritePath: "/sprites/items/scroll.png",
      description: `\u0418\u0437\u0443\u0447\u0438\u0442\u044C \xAB${sp.name}\xBB (${sp.school === "mage" ? "\u043C\u0430\u0433" : "\u0436\u0440\u0435\u0446"}). ${sp.description}`,
      stackable: false,
      weight: 0,
      teachesSpell: spellId,
      classes: sp.classes
    }];
  })
);
var ITEMS = { ...BASE_ITEMS, ...SCROLL_ITEMS };

// src/combat/damage.ts
var RESIST = 50;
var STRONG_RESIST = 75;
var IMMUNE = 100;
var WEAK = -50;

// src/data/enemies.ts
var ENEMIES = {
  "kobold-scavenger": {
    type: "kobold-scavenger",
    name: "\u041A\u043E\u0431\u043E\u043B\u044C\u0434-\u043F\u0430\u0434\u0430\u043B\u044C\u0449\u0438\u043A",
    hpMax: 20,
    // Raw must clear early armor (knight ~6 def) — old 1d6+2 often floored at 1.
    damage: { n: 2, d: 6, bonus: 4 },
    defense: 1,
    dex: 14,
    accuracy: 4,
    vision: 8,
    moveEvery: 1,
    goldDrop: [3, 8],
    xpReward: 12,
    lootTable: [
      { itemId: "rations", count: 1, chance: 0.08 },
      { itemId: "potion-health", count: 1, chance: 0.05 },
      { itemId: "curio-antique-coin", count: 1, chance: 0.07 },
      { itemId: "scroll-fireball", count: 1, chance: 0.03 },
      { itemId: "silver-key", count: 1, chance: 0.02 }
    ],
    spritePaths: {
      idle: "/sprites/monsters/kobold-scavenger-idle.png",
      hit: "/sprites/monsters/kobold-scavenger-hit.png",
      attack: "/sprites/monsters/kobold-scavenger-attack.png"
    },
    idle2: "/sprites/monsters/kobold-scavenger-idle2.png",
    spriteScale: 1.3,
    meleeType: "piercing",
    actions: [
      {
        kind: "steal",
        chance: 0.4,
        maxUses: 1,
        requires: "has-loot",
        telegraph: "\u041A\u0420\u0410\u0416\u0410"
      }
    ]
  },
  "snake-man": {
    type: "snake-man",
    name: "\u0417\u043C\u0435\u0435\u043B\u044E\u0434",
    hpMax: 32,
    damage: { n: 2, d: 6, bonus: 4 },
    defense: 3,
    dex: 13,
    accuracy: 4,
    vision: 9,
    moveEvery: 1,
    goldDrop: [5, 12],
    xpReward: 22,
    lootTable: [
      { itemId: "potion-health", count: 1, chance: 0.09 },
      { itemId: "kris-knife", count: 1, chance: 0.08 },
      { itemId: "shadow-dagger", count: 1, chance: 0.06 },
      { itemId: "curio-carved-idol", count: 1, chance: 0.07 },
      { itemId: "scroll-venom-bolt", count: 1, chance: 0.08 }
    ],
    spritePaths: {
      idle: "/sprites/monsters/snake-man-idle.png",
      hit: "/sprites/monsters/snake-man-hit.png",
      attack: "/sprites/monsters/snake-man-attack.png"
    },
    idle2: "/sprites/monsters/snake-man-idle2.png",
    spriteScale: 1.08,
    meleeType: "slashing",
    resists: { poison: STRONG_RESIST, ice: WEAK },
    actions: [
      {
        kind: "venom",
        chance: 0.3,
        cooldown: 2,
        damageMult: 0.75,
        statusChance: 1,
        statusTurns: 2,
        statusPower: 2,
        telegraph: "\u042F\u0414\u041E\u0412\u0418\u0422\u042B\u0419 \u0423\u041A\u0423\u0421"
      }
    ]
  },
  gargoyle: {
    type: "gargoyle",
    name: "\u0413\u0430\u0440\u0433\u0443\u043B\u044C\u044F",
    hpMax: 52,
    damage: { n: 2, d: 8, bonus: 5 },
    defense: 6,
    dex: 10,
    accuracy: 4,
    vision: 7,
    moveEvery: 1,
    goldDrop: [0, 4],
    xpReward: 37,
    lootTable: [
      { itemId: "potion-mana", count: 1, chance: 0.1 },
      { itemId: "potion-mana-greater", count: 1, chance: 0.05 },
      { itemId: "amulet-of-vigor", count: 1, chance: 0.06 },
      { itemId: "iron-shield", count: 1, chance: 0.06 },
      { itemId: "scroll-shield-of-faith", count: 1, chance: 0.05 }
    ],
    spritePaths: {
      idle: "/sprites/monsters/gargoyle-idle.png",
      hit: "/sprites/monsters/gargoyle-hit.png",
      attack: "/sprites/monsters/gargoyle-attack.png"
    },
    idle2: "/sprites/monsters/gargoyle-idle2.png",
    spriteScale: 1.18,
    meleeType: "slashing",
    resists: { poison: IMMUNE },
    shell: {
      breakType: "bludgeoning",
      defenseAfterBreak: 3,
      resistsWhileIntact: { slashing: RESIST, piercing: RESIST },
      breakText: "\u041A\u0410\u041C\u0415\u041D\u042C \u0420\u0410\u0421\u041A\u041E\u041B\u041E\u0422"
    },
    actions: [
      {
        kind: "stun",
        chance: 0.2,
        cooldown: 2,
        damageMult: 1,
        statusChance: 0.3,
        statusTurns: 1,
        telegraph: "\u041A\u0410\u041C\u0415\u041D\u041D\u042B\u0419 \u0417\u0410\u0425\u0412\u0410\u0422"
      }
    ]
  },
  "black-slime": {
    type: "black-slime",
    name: "\u0427\u0451\u0440\u043D\u0430\u044F \u0441\u043B\u0438\u0437\u044C",
    hpMax: 40,
    damage: { n: 1, d: 8, bonus: 4 },
    defense: 2,
    dex: 8,
    accuracy: 4,
    vision: 6,
    moveEvery: 1,
    goldDrop: [2, 10],
    xpReward: 24,
    lootTable: [
      { itemId: "potion-health", count: 1, chance: 0.1 },
      { itemId: "scroll-venom-bolt", count: 1, chance: 0.06 },
      { itemId: "curio-rune-tablet", count: 1, chance: 0.08 }
    ],
    spritePaths: {
      idle: "/sprites/monsters/black-slime-idle.png",
      hit: "/sprites/monsters/black-slime-hit.png",
      attack: "/sprites/monsters/black-slime-attack.png"
    },
    idle2: "/sprites/monsters/black-slime-idle2.png",
    spriteScale: 0.95,
    meleeType: "poison",
    ignoreDefense: true,
    resists: {
      slashing: RESIST,
      piercing: STRONG_RESIST,
      poison: IMMUNE,
      fire: WEAK
    },
    corrosion: { defensePenalty: 2, turns: 2 },
    split: {
      hpRatio: 0.5,
      offspringType: "black-slime-small",
      count: 2,
      parentHpCost: 12,
      banner: "\u0414\u0415\u041B\u0415\u041D\u0418\u0415",
      log: "\u0427\u0451\u0440\u043D\u0430\u044F \u0441\u043B\u0438\u0437\u044C \u0434\u0435\u043B\u0438\u0442\u0441\u044F!"
    }
  },
  "black-slime-small": {
    type: "black-slime-small",
    name: "\u041C\u0430\u043B\u0430\u044F \u0441\u043B\u0438\u0437\u044C",
    hpMax: 12,
    damage: { n: 1, d: 6, bonus: 3 },
    defense: 1,
    dex: 9,
    accuracy: 3,
    vision: 5,
    moveEvery: 1,
    goldDrop: [0, 2],
    xpReward: 8,
    spritePaths: {
      idle: "/sprites/monsters/black-slime-idle.png",
      hit: "/sprites/monsters/black-slime-hit.png",
      attack: "/sprites/monsters/black-slime-attack.png"
    },
    idle2: "/sprites/monsters/black-slime-idle2.png",
    spriteScale: 0.65,
    meleeType: "poison",
    ignoreDefense: true,
    resists: {
      slashing: RESIST,
      piercing: STRONG_RESIST,
      poison: IMMUNE,
      fire: WEAK
    },
    corrosion: { defensePenalty: 2, turns: 2 }
  },
  "flying-eye": {
    type: "flying-eye",
    name: "\u041B\u0435\u0442\u0430\u044E\u0449\u0435\u0435 \u043E\u043A\u043E",
    hpMax: 24,
    damage: { n: 1, d: 8, bonus: 4 },
    defense: 0,
    dex: 15,
    accuracy: 5,
    vision: 10,
    moveEvery: 1,
    goldDrop: [6, 14],
    xpReward: 26,
    backRank: true,
    manaTax: 2,
    ignoreDefense: true,
    lootTable: [
      { itemId: "potion-mana", count: 1, chance: 0.12 },
      { itemId: "scroll-lightning", count: 1, chance: 0.07 },
      { itemId: "scroll-frost-shard", count: 1, chance: 0.05 },
      { itemId: "crystal-wand", count: 1, chance: 0.06 }
    ],
    spritePaths: {
      idle: "/sprites/monsters/flying-eye-idle.png",
      hit: "/sprites/monsters/flying-eye-hit.png",
      attack: "/sprites/monsters/flying-eye-attack.png"
    },
    idle2: "/sprites/monsters/flying-eye-idle2.png",
    spriteScale: 0.9,
    meleeType: "dark",
    resists: { dark: RESIST, light: WEAK },
    actions: [
      {
        kind: "fear",
        chance: 0.2,
        maxUses: 1,
        telegraph: "\u0423\u0416\u0410\u0421"
      }
    ]
  },
  "cave-troll": {
    type: "cave-troll",
    name: "\u041F\u0435\u0449\u0435\u0440\u043D\u044B\u0439 \u0442\u0440\u043E\u043B\u043B\u044C",
    hpMax: 88,
    damage: { n: 3, d: 8, bonus: 4 },
    defense: 4,
    dex: 8,
    accuracy: 5,
    vision: 8,
    moveEvery: 1,
    goldDrop: [8, 18],
    xpReward: 68,
    lootTable: [
      { itemId: "potion-health", count: 1, chance: 0.24 },
      { itemId: "potion-health-greater", count: 1, chance: 0.13 },
      { itemId: "warhammer", count: 1, chance: 0.12 },
      { itemId: "greatsword", count: 1, chance: 0.09 },
      { itemId: "curio-silver-chalice", count: 1, chance: 0.1 }
    ],
    spritePaths: {
      idle: "/sprites/monsters/cave-troll-idle.png",
      hit: "/sprites/monsters/cave-troll-hit.png",
      attack: "/sprites/monsters/cave-troll-attack.png"
    },
    idle2: "/sprites/monsters/cave-troll-idle2.png",
    spriteScale: 1.18,
    meleeType: "bludgeoning",
    resists: { poison: RESIST, fire: WEAK },
    regeneration: {
      amount: 6,
      blockedBy: ["fire"],
      blockTurns: 2
    },
    actions: [
      {
        kind: "swing",
        chance: 0.25,
        cooldown: 2,
        damageMult: 0.5,
        telegraph: "\u0420\u0410\u0417\u041C\u0410\u0428\u0418\u0421\u0422\u042B\u0419 \u0423\u0414\u0410\u0420"
      }
    ]
  },
  "black-knight": {
    type: "black-knight",
    name: "\u0427\u0451\u0440\u043D\u044B\u0439 \u0440\u044B\u0446\u0430\u0440\u044C",
    hpMax: 72,
    damage: { n: 3, d: 8, bonus: 4 },
    defense: 7,
    dex: 11,
    accuracy: 5,
    vision: 9,
    moveEvery: 1,
    goldDrop: [20, 35],
    xpReward: 64,
    uniqueLootPool: ["bloodletter", "dawnbreaker"],
    lootTable: [
      { itemId: "potion-health", count: 1, chance: 0.1 },
      { itemId: "potion-health-greater", count: 1, chance: 0.1 },
      { itemId: "chainmail", count: 1, chance: 0.12 },
      { itemId: "steel-sword", count: 1, chance: 0.1 },
      { itemId: "iron-flail", count: 1, chance: 0.09 },
      { itemId: "scroll-shield-of-faith", count: 1, chance: 0.08 }
    ],
    spritePaths: {
      idle: "/sprites/monsters/black-knight-idle.png",
      hit: "/sprites/monsters/black-knight-hit.png",
      attack: "/sprites/monsters/black-knight-attack.png"
    },
    idle2: "/sprites/monsters/black-knight-idle2.png",
    spriteScale: 1.1,
    meleeType: "slashing",
    resists: { dark: RESIST, slashing: 25, lightning: WEAK },
    actions: [
      {
        kind: "guard",
        chance: 0.25,
        cooldown: 2,
        defenseBonus: 4,
        counterDamageMult: 0.5,
        telegraph: "\u0427\u0401\u0420\u041D\u0410\u042F \u0421\u0422\u041E\u0419\u041A\u0410"
      },
      {
        kind: "heavy-strike",
        chance: 0.2,
        cooldown: 2,
        damageMult: 1.5,
        heavy: true,
        telegraph: "\u041A\u0410\u0417\u041D\u042F\u0429\u0418\u0419 \u0423\u0414\u0410\u0420"
      }
    ]
  },
  "night-lady": {
    type: "night-lady",
    name: "\u041D\u043E\u0447\u043D\u0430\u044F \u043B\u0435\u0434\u0438",
    hpMax: 72,
    damage: { n: 2, d: 8, bonus: 6 },
    defense: 4,
    dex: 14,
    accuracy: 6,
    vision: 9,
    moveEvery: 1,
    goldDrop: [18, 32],
    xpReward: 58,
    lifesteal: 0.55,
    uniqueLootPool: ["serpent-fang", "bloodletter"],
    lootTable: [
      { itemId: "potion-mana", count: 1, chance: 0.1 },
      { itemId: "potion-mana-greater", count: 1, chance: 0.1 },
      { itemId: "cloak-of-evasion", count: 1, chance: 0.12 },
      { itemId: "scroll-holy-bolt", count: 1, chance: 0.08 },
      { itemId: "scroll-prayer-of-healing", count: 1, chance: 0.08 }
    ],
    spritePaths: {
      idle: "/sprites/monsters/night-lady-idle.png",
      hit: "/sprites/monsters/night-lady-hit.png",
      attack: "/sprites/monsters/night-lady-attack.png"
    },
    idle2: "/sprites/monsters/night-lady-idle2.png",
    spriteScale: 1.05,
    meleeType: "piercing",
    resists: { dark: RESIST, poison: RESIST, light: WEAK },
    actions: [
      {
        kind: "blood-bite",
        chance: 0.3,
        cooldown: 2,
        damageOverride: { n: 2, d: 8, bonus: 7 },
        damageType: "piercing",
        lifesteal: 1,
        telegraph: "\u041A\u0420\u041E\u0412\u0410\u0412\u042B\u0419 \u0423\u041A\u0423\u0421"
      }
    ],
    milestones: [
      {
        hpRatio: 0.5,
        banner: "\u0416\u0410\u0416\u0414\u0410",
        log: "\u041D\u043E\u0447\u043D\u0430\u044F \u043B\u0435\u0434\u0438 \u0432\u043F\u0430\u0434\u0430\u0435\u0442 \u0432 \u0436\u0430\u0436\u0434\u0443 \u2014 \u0432\u0430\u043C\u043F\u0438\u0440\u0438\u0437\u043C \u0443\u0441\u0438\u043B\u0438\u0432\u0430\u0435\u0442\u0441\u044F!",
        thirst: { lifesteal: 0.85, accuracyBonus: 1 }
      }
    ]
  },
  "labyrinth-minotaur": {
    type: "labyrinth-minotaur",
    name: "\u041C\u0438\u043D\u043E\u0442\u0430\u0432\u0440 \u041B\u0430\u0431\u0438\u0440\u0438\u043D\u0442\u0430",
    hpMax: 118,
    damage: { n: 3, d: 8, bonus: 6 },
    defense: 6,
    dex: 10,
    accuracy: 5,
    vision: 9,
    moveEvery: 1,
    goldDrop: [40, 70],
    xpReward: 100,
    maxStunTurns: 1,
    uniqueLootPool: ["bone-crusher", "bloodletter", "dawnbreaker"],
    lootTable: [
      { itemId: "potion-health", count: 1, chance: 0.22 },
      { itemId: "potion-health-greater", count: 1, chance: 0.16 },
      { itemId: "warhammer", count: 1, chance: 0.15 },
      { itemId: "ring-of-might", count: 1, chance: 0.11 },
      { itemId: "curio-emerald-cluster", count: 1, chance: 0.11 }
    ],
    spritePaths: {
      idle: "/sprites/monsters/labyrinth-minotaur-idle.png",
      hit: "/sprites/monsters/labyrinth-minotaur-hit.png",
      attack: "/sprites/monsters/labyrinth-minotaur-attack.png"
    },
    idle2: "/sprites/monsters/labyrinth-minotaur-idle2.png",
    spriteScale: 1.1,
    meleeType: "slashing",
    actions: [
      {
        kind: "swing",
        chance: 0.27,
        cooldown: 2,
        damageMult: 0.48,
        telegraph: "\u041A\u0420\u0423\u0413\u041E\u0412\u041E\u0419 \u0423\u0414\u0410\u0420"
      },
      {
        kind: "charge",
        chance: 0.31,
        cooldown: 2,
        heavy: true,
        damageOverride: { n: 3, d: 8, bonus: 8 },
        damageType: "bludgeoning",
        ignoreDefense: false,
        offBalancePenalty: 3,
        telegraph: "\u0420\u0410\u0417\u0411\u0415\u0413"
      }
    ]
  },
  "crimson-sorcerer": {
    type: "crimson-sorcerer",
    name: "\u0411\u0430\u0433\u0440\u043E\u0432\u044B\u0439 \u043A\u043E\u043B\u0434\u0443\u043D",
    hpMax: 120,
    damage: { n: 2, d: 8, bonus: 4 },
    defense: 5,
    dex: 12,
    accuracy: 5,
    vision: 10,
    moveEvery: 1,
    goldDrop: [60, 100],
    xpReward: 125,
    backRank: true,
    ignoreDefense: true,
    lootTable: [
      { itemId: "potion-mana", count: 2, chance: 0.55 },
      { itemId: "archmage-staff", count: 1, chance: 0.2 },
      { itemId: "void-staff", count: 1, chance: 0.24 },
      { itemId: "circlet-of-intellect", count: 1, chance: 0.15 },
      { itemId: "scroll-disintegrate", count: 1, chance: 0.16 }
    ],
    spritePaths: {
      idle: "/sprites/monsters/crimson-sorcerer-idle.png",
      hit: "/sprites/monsters/crimson-sorcerer-hit.png",
      attack: "/sprites/monsters/crimson-sorcerer-attack.png"
    },
    idle2: "/sprites/monsters/crimson-sorcerer-idle2.png",
    spriteScale: 1.05,
    meleeType: "lightning",
    resists: { dark: RESIST, poison: STRONG_RESIST },
    actions: [
      {
        kind: "curse",
        chance: 0.22,
        cooldown: 3,
        atkDebuff: 3,
        statusTurns: 2,
        telegraph: "\u041F\u0415\u0427\u0410\u0422\u042C \u0421\u041B\u0410\u0411\u041E\u0421\u0422\u0418"
      }
    ],
    milestones: [
      {
        hpRatio: 0.7,
        banner: "\u041F\u0420\u0418\u0417\u042B\u0412 \u041F\u0410\u0414\u0410\u041B\u042C\u0429\u0418\u041A\u041E\u0412",
        log: "\u0411\u0430\u0433\u0440\u043E\u0432\u044B\u0439 \u043A\u043E\u043B\u0434\u0443\u043D \u043F\u0440\u0438\u0437\u044B\u0432\u0430\u0435\u0442 \u043F\u0430\u0434\u0430\u043B\u044C\u0449\u0438\u043A\u043E\u0432!",
        summon: { type: "kobold-scavenger", count: 2 }
      },
      {
        hpRatio: 0.5,
        banner: "\u041F\u0410\u041D\u0426\u0418\u0420\u042C \u0420\u0410\u0421\u041A\u0420\u042B\u0422",
        log: "\u0417\u043E\u043B\u043E\u0442\u0430\u044F \u043C\u0430\u0441\u043A\u0430 \u0440\u0430\u0441\u043A\u0440\u044B\u0432\u0430\u0435\u0442\u0441\u044F \u2014 \u043F\u0430\u043D\u0446\u0438\u0440\u044C \u043E\u0442\u043A\u0440\u044B\u0442!",
        phase: {
          defense: 2,
          resists: { dark: RESIST, poison: STRONG_RESIST, light: WEAK },
          damage: { n: 2, d: 8, bonus: 5 },
          stormEvery: 3,
          stormDamage: { n: 2, d: 6, bonus: 3 },
          stormType: "dark",
          stormTelegraph: "\u0411\u0410\u0413\u0420\u041E\u0412\u0410\u042F \u0411\u0423\u0420\u042F"
        }
      }
    ]
  },
  skeleton: {
    type: "skeleton",
    name: "\u0421\u043A\u0435\u043B\u0435\u0442",
    hpMax: 22,
    damage: { n: 2, d: 6, bonus: 3 },
    defense: 2,
    dex: 8,
    accuracy: 4,
    vision: 9,
    moveEvery: 1,
    goldDrop: [4, 10],
    xpReward: 14,
    lootTable: [
      { itemId: "rations", count: 1, chance: 0.14 },
      { itemId: "potion-health", count: 1, chance: 0.16 },
      { itemId: "potion-mana", count: 1, chance: 0.11 },
      { itemId: "potion-health-greater", count: 1, chance: 0.05 },
      { itemId: "silver-key", count: 1, chance: 0.08 },
      { itemId: "scroll-smite", count: 1, chance: 0.05 },
      { itemId: "curio-antique-coin", count: 1, chance: 0.08 }
    ],
    spritePaths: {
      idle: "/sprites/skeleton-idle.png",
      hit: "/sprites/skeleton-hit.png",
      attack: "/sprites/skeleton-attack.png"
    },
    // Bones: arrows slip between ribs (resist piercing), shatter under blunt
    // force (weak to bludgeoning); undead → immune to poison, seared by light.
    resists: { piercing: RESIST, bludgeoning: WEAK, poison: IMMUNE, light: WEAK },
    meleeType: "slashing"
    // rusty blade
  },
  golem: {
    type: "golem",
    name: "\u0416\u0435\u043B\u0435\u0437\u043D\u044B\u0439 \u0413\u043E\u043B\u0435\u043C",
    hpMax: 135,
    damage: { n: 3, d: 8, bonus: 6 },
    defense: 7,
    dex: 8,
    accuracy: 5,
    vision: 10,
    moveEvery: 1,
    goldDrop: [40, 80],
    xpReward: 90,
    lootTable: [
      { itemId: "potion-health", count: 2, chance: 0.4 },
      { itemId: "potion-health-greater", count: 1, chance: 0.18 },
      { itemId: "iron-shield", count: 1, chance: 0.24 },
      { itemId: "plate-armor", count: 1, chance: 0.13 },
      { itemId: "bone-crusher", count: 1, chance: 0.2 },
      { itemId: "amulet-of-vigor", count: 1, chance: 0.13 },
      { itemId: "scroll-disintegrate", count: 1, chance: 0.1 },
      { itemId: "scroll-resurrection", count: 1, chance: 0.09 }
    ],
    spritePaths: {
      idle: "/sprites/golem-idle.png",
      hit: "/sprites/golem-hit.png",
      attack: "/sprites/golem-attack.png"
    },
    // Iron hide turns blades aside (resist slashing/piercing), but conducts a
    // shock (weak to lightning); a construct → immune to poison.
    resists: { slashing: RESIST, piercing: RESIST, lightning: WEAK, poison: IMMUNE },
    meleeType: "bludgeoning",
    // massive iron fists
    actions: [
      { kind: "swing", chance: 0.35, damageMult: 0.5, telegraph: "\u0420\u0410\u0417\u041C\u0410\u0425" },
      { kind: "stun", chance: 0.23, statusChance: 0.3, statusTurns: 1, telegraph: "\u041E\u0413\u041B\u0423\u0428\u0410\u042E\u0429\u0418\u0419 \u0423\u0414\u0410\u0420" }
    ]
  },
  necromancer: {
    type: "necromancer",
    name: "\u041D\u0435\u043A\u0440\u043E\u043C\u0430\u043D\u0442",
    hpMax: 84,
    damage: { n: 2, d: 8, bonus: 4 },
    defense: 4,
    dex: 12,
    accuracy: 6,
    vision: 9,
    moveEvery: 1,
    goldDrop: [30, 55],
    xpReward: 80,
    backRank: true,
    lootTable: [
      { itemId: "potion-mana", count: 1, chance: 0.28 },
      { itemId: "potion-mana-greater", count: 1, chance: 0.14 },
      { itemId: "potion-health", count: 1, chance: 0.18 },
      { itemId: "runed-staff", count: 1, chance: 0.14 },
      { itemId: "dawnbreaker", count: 1, chance: 0.1 },
      { itemId: "scroll-arcane-blast", count: 1, chance: 0.1 },
      { itemId: "scroll-chain-lightning", count: 1, chance: 0.09 },
      { itemId: "silver-key", count: 1, chance: 0.08 }
    ],
    spritePaths: {
      idle: "/sprites/necromancer-idle.png",
      hit: "/sprites/necromancer-hit.png",
      attack: "/sprites/necromancer-attack.png"
    },
    // Steeped in death magic — shrugs off the dark, scorched by the light.
    resists: { dark: RESIST, light: WEAK, poison: STRONG_RESIST },
    actions: [
      { kind: "summon", chance: 0.5, requires: "summon-space", summonType: "skeleton", summonCount: 2, telegraph: "\u041F\u0420\u0418\u0417\u042B\u0412" }
    ]
  },
  goblin: {
    type: "goblin",
    name: "\u0413\u043E\u0431\u043B\u0438\u043D",
    hpMax: 18,
    damage: { n: 2, d: 6, bonus: 3 },
    defense: 1,
    dex: 16,
    // high DEX → wins initiative and dodges a lot
    accuracy: 4,
    vision: 9,
    moveEvery: 1,
    goldDrop: [6, 16],
    xpReward: 16,
    lootTable: [
      { itemId: "silver-key", count: 1, chance: 0.1 },
      { itemId: "potion-health", count: 1, chance: 0.16 },
      { itemId: "kris-knife", count: 1, chance: 0.08 },
      { itemId: "curio-rune-tablet", count: 1, chance: 0.07 }
    ],
    spritePaths: {
      idle: "/sprites/goblin-idle.png",
      hit: "/sprites/goblin-hit.png",
      attack: "/sprites/goblin-attack.png"
    },
    meleeType: "piercing",
    // kris knife
    actions: [
      { kind: "steal", chance: 0.4, requires: "has-loot", telegraph: "\u041A\u0420\u0410\u0416\u0410" }
    ]
  },
  rat: {
    type: "rat",
    name: "\u041A\u0440\u044B\u0441\u0430-\u0431\u0430\u043D\u0434\u0438\u0442",
    hpMax: 12,
    damage: { n: 2, d: 4, bonus: 3 },
    defense: 0,
    dex: 14,
    accuracy: 3,
    vision: 6,
    moveEvery: 1,
    goldDrop: [1, 6],
    xpReward: 8,
    lootTable: [
      { itemId: "rations", count: 1, chance: 0.14 },
      { itemId: "curio-antique-coin", count: 1, chance: 0.05 },
      { itemId: "scroll-venom-bolt", count: 1, chance: 0.03 }
    ],
    spritePaths: {
      idle: "/sprites/ratgangster_idle.png",
      hit: "/sprites/ratgangster_hit.png",
      attack: "/sprites/ratgangster_attack.png"
    },
    idle2: "/sprites/ratgangster_idle_2.png",
    meleeType: "piercing",
    resists: { bludgeoning: WEAK }
  }
};

// src/data/npcs.ts
var NPCS = {
  bayun: {
    id: "bayun",
    name: "\u041A\u043E\u0442 \u0411\u0430\u044E\u043D",
    sprite: "/sprites/npcs/bayun-idle.png",
    idle2: "/sprites/npcs/bayun-idle2.png",
    dialogueId: "bayun",
    // No combat sprites yet → no enemyType, so he can't be fought for now.
    behavior: "approach",
    afterTalk: "stay"
  }
};

// src/data/props.ts
var PROPS = {
  campfire: {
    type: "campfire",
    name: "\u041A\u043E\u0441\u0442\u0451\u0440",
    spritePath: "/sprites/props/campfire-idle.png",
    idle2: "/sprites/props/campfire-idle2.png",
    idle2CycleMs: 560,
    blocking: false,
    interactive: true
  },
  chest: {
    type: "chest",
    name: "\u0421\u0443\u043D\u0434\u0443\u043A",
    spritePath: "/sprites/props/chest-closed.png",
    spritePathOpen: "/sprites/props/chest-open.png",
    spriteScale: 0.8,
    blocking: false,
    interactive: true
  },
  door: {
    type: "door",
    name: "\u0414\u0435\u0440\u0435\u0432\u044F\u043D\u043D\u0430\u044F \u0434\u0432\u0435\u0440\u044C",
    spritePath: "/sprites/props/door-wood-closed.png",
    blocking: false,
    interactive: true
  },
  lever: {
    type: "lever",
    name: "\u0420\u044B\u0447\u0430\u0433",
    spritePath: "/sprites/tiles/new-wall-lever-1.png",
    spritePathOpen: "/sprites/tiles/new-wall-lever-2.png",
    blocking: false,
    interactive: true
  }
};

// src/data/dialogues.ts
var DIALOGUES = {
  bayun: {
    id: "bayun",
    entries: [
      { cond: { flag: "crimson-slain", questActive: "cat-bargain" }, node: "reward" },
      { cond: { flag: "crimson-slain", questCompleted: "cat-bargain" }, node: "after-demo" },
      {
        cond: { flag: "minotaur-slain", questActive: "cat-bargain", notFlag: "cat-gave-key", hasItem: "minotaur-horn" },
        node: "give-key"
      },
      { cond: { questActive: "cat-bargain", flag: "cat-gave-key" }, node: "remind-crimson" },
      { cond: { questActive: "cat-bargain" }, node: "hub" },
      { cond: { questCompleted: "cat-bargain" }, node: "after-demo" },
      { cond: { questActive: "echo-in-halls" }, node: "stranger-found" },
      { cond: { flag: "met-bayun", questInactive: "cat-bargain" }, node: "bargain-pitch" }
    ],
    start: "bargain-pitch",
    nodes: {
      "stranger-found": {
        text: "\u041C\u0440\u0440. \u0416\u0438\u0432\u044B\u0435. \u0412 \u044D\u0442\u0438\u0445 \u0437\u0430\u043B\u0430\u0445 \u044D\u0442\u043E \u043F\u043E\u0447\u0442\u0438 \u043D\u0430\u0440\u0443\u0448\u0435\u043D\u0438\u0435 \u044D\u0442\u0438\u043A\u0435\u0442\u0430\u2026 \u0412\u044B \u0441\u043F\u0443\u0441\u0442\u0438\u043B\u0438\u0441\u044C, \u0432\u0435\u0440\u043D\u0435\u0435 \u0432\u0430\u0441 \u0441\u0431\u0440\u043E\u0441\u0438\u043B\u0438. \u042F \u2014 \u0411\u0430\u044E\u043D. \u0417\u043D\u0430\u044E \u0442\u0430\u043A\u0438\u0435 \u0431\u0430\u0439\u043A\u0438, \u0447\u0442\u043E \u0434\u0430\u0436\u0435 \u044D\u0442\u0438 \u0441\u0442\u0435\u043D\u044B \u0441\u0442\u0430\u0440\u0430\u044E\u0442\u0441\u044F \u0438\u0445 \u0437\u0430\u0431\u044B\u0442\u044C. \u0412\u044B \u0438\u0449\u0435\u0442\u0435 \u0432\u044B\u0445\u043E\u0434, \u0438 \u0411\u0430\u044E\u043D \u0442\u043E\u0436\u0435. \u041D\u043E \u0441\u043D\u0430\u0447\u0430\u043B\u0430 \u043E\u0442\u0434\u043E\u0445\u043D\u0438\u0442\u0435. \u0412\u043E\u0437\u044C\u043C\u0438\u0442\u0435 \u044D\u0442\u043E: \u043F\u0440\u0438\u0433\u043E\u0434\u0438\u0442\u0441\u044F \u0432 \u043F\u0443\u0442\u0438.",
        options: [
          {
            text: "\u041A\u0442\u043E \u0442\u044B \u0438 \u0447\u0442\u043E \u0437\u0434\u0435\u0441\u044C \u043F\u0440\u043E\u0438\u0441\u0445\u043E\u0434\u0438\u0442?",
            to: "stranger-lore"
          },
          {
            text: "\u0421\u043F\u0430\u0441\u0438\u0431\u043E. \u0427\u0442\u043E \u0434\u0430\u043B\u044C\u0448\u0435?",
            effects: [
              { kind: "quest-complete", quest: "echo-in-halls" },
              { kind: "set-flag", flag: "met-bayun" }
            ],
            to: "bargain-pitch"
          }
        ]
      },
      "stranger-lore": {
        text: "\u041A\u043E\u0442, \u043A\u043E\u0442\u043E\u0440\u044B\u0439 \u0432\u0441\u0435 \u043F\u043E\u043C\u043D\u0438\u0442. \u0421\u0442\u0430\u0440\u044B\u0439 \u043A\u043E\u0442.. \u0411\u0430\u0448\u043D\u044F \u0432\u0441\u0435\u0433\u0434\u0430 \u0431\u044B\u043B\u0430 \u043E\u0431\u0438\u0442\u0430\u0435\u043C\u0430. \u041A\u043E\u043B\u0434\u0443\u043D \u043D\u0430\u0432\u0435\u0440\u0445\u0443 \u043D\u0435 \u043B\u044E\u0431\u0438\u0442 \u0441\u0443\u0435\u0442\u0443 \u0438 \u0433\u043E\u0441\u0442\u0435\u0439. \u041E\u043D \xAB\u043D\u0430\u0432\u043E\u0434\u0438\u0442 \u043F\u043E\u0440\u044F\u0434\u043E\u043A\xBB \u2014 \u0441\u0431\u0440\u0430\u0441\u044B\u0432\u0430\u0435\u0442 \u043D\u0435\u0443\u0433\u043E\u0434\u043D\u044B\u0445 \u0432\u043D\u0438\u0437. \u0412\u044B \u043D\u0435 \u043F\u0435\u0440\u0432\u044B\u0435 \u0437\u0434\u0435\u0441\u044C. \u041D\u043E \u0440\u0435\u0434\u043A\u0438\u0435 \u0434\u043E\u0445\u043E\u0434\u044F\u0442 \u0434\u043E \u043C\u0435\u043D\u044F... \u041E\u0441\u0442\u0430\u043B\u044C\u043D\u044B\u0435\u2026 \u043E\u0441\u0442\u0430\u043D\u043A\u0438 \u0432 \u043A\u0430\u0442\u0430\u043A\u043E\u043C\u0431\u0430\u0445 \u0440\u0430\u0441\u0441\u043A\u0430\u0436\u0443\u0442 \u0431\u043E\u043B\u044C\u0448\u0435, \u0447\u0435\u043C \u044F.",
        options: [
          {
            text: "\u041F\u043E\u043D\u044F\u043B. \u0427\u0442\u043E \u0434\u0430\u043B\u044C\u0448\u0435?",
            effects: [
              { kind: "quest-complete", quest: "echo-in-halls" },
              { kind: "set-flag", flag: "met-bayun" }
            ],
            to: "bargain-pitch"
          }
        ]
      },
      "bargain-pitch": {
        text: "\u0415\u0441\u0442\u044C \u0434\u0432\u0435\u0440\u044C \u0432 \u0427\u0435\u0440\u0442\u043E\u0433 \u041A\u043E\u043B\u0434\u0443\u043D\u0430. \u041A\u043B\u044E\u0447 \u043A\u043E\u0442 \u0434\u0430\u0441\u0442. \u041D\u043E \u043D\u0435 \u0434\u0430\u0440\u043E\u043C. \u0412 \u0441\u0435\u0432\u0435\u0440\u043D\u044B\u0445 \u043A\u0430\u0437\u0435\u043C\u0430\u0442\u0430\u0445 \u0435\u0441\u0442\u044C \u042F\u043C\u0430; \u0442\u0430\u043C \u041C\u0438\u043D\u043E\u0442\u0430\u0432\u0440. \u041F\u0440\u0438\u043D\u0435\u0441\u0438\u0442\u0435 \u0435\u0433\u043E \u0440\u043E\u0433 \u0438 \u043F\u0443\u0442\u044C \u043E\u0442\u043A\u0440\u043E\u0435\u0442\u0441\u044F. \u041D\u0430 \u044E\u0433\u0435 \u0417\u0430\u043B\u044B \u0427\u0435\u0448\u0443\u0439\u0447\u0430\u0442\u044B\u0445. \u0418\u0441\u0441\u043B\u0435\u0434\u0443\u0439\u0442\u0435 \u0438\u0445 \u0432 \u043F\u043E\u0438\u0441\u043A\u0430\u0445 \u0434\u043E\u0431\u044B\u0447\u0438.",
        options: [
          {
            text: "\u0411\u0435\u0440\u0443\u0441\u044C.",
            effects: [{ kind: "quest-start", quest: "cat-bargain" }],
            to: "accept"
          },
          { text: "\u0427\u0442\u043E \u0443 \u0442\u0435\u0431\u044F \u043F\u0440\u043E\u0434\u0430\u0451\u0442\u0441\u044F?", effects: [{ kind: "open-trade" }], to: "end" },
          { text: "\u0427\u0442\u043E \u0442\u044B \u0435\u0449\u0451 \u0437\u043D\u0430\u0435\u0448\u044C, \u041A\u043E\u0442?", to: "sides-menu" },
          { text: "\u041A\u0442\u043E \u0442\u044B?", to: "about-self" },
          { text: "(\u041E\u0442\u043E\u0439\u0442\u0438)", to: "end" }
        ]
      },
      accept: {
        text: "\u0421\u0435\u0432\u0435\u0440\u043D\u0430\u044F \u0434\u0432\u0435\u0440\u044C \u0432\u0435\u0434\u0435\u0442 \u0432 \u041A\u0430\u0437\u0435\u043C\u0430\u0442\u044B, \u0442\u0430\u043C \u0435\u0441\u0442\u044C \u042F\u043C\u0430. \u041E\u0434\u043E\u043B\u0435\u0439\u0442\u0435 \u041C\u0438\u043D\u043E\u0442\u0430\u0432\u0440\u0430 \u0438 \u043F\u0440\u0438\u043D\u0435\u0441\u0438\u0442\u0435 \u043A\u043E\u0442\u0443 \u0435\u0433\u043E \u0440\u043E\u0433. \u041D\u0430 \u044E\u0433\u0435 \u0417\u0430\u043B\u044B \u0427\u0435\u0448\u0443\u0439\u0447\u0430\u0442\u044B\u0445: \u0442\u0430\u043C \u0442\u0430\u0439\u043D\u0438\u043A \u0438 \u0422\u0438\u0445\u0430\u044F \u041D\u0438\u0448\u0430.",
        options: [
          { text: "\u0427\u0442\u043E \u0442\u044B \u0435\u0449\u0451 \u0437\u043D\u0430\u0435\u0448\u044C, \u041A\u043E\u0442?", to: "sides-menu" },
          { text: "\u0422\u043E\u0440\u0433\u043E\u0432\u0430\u0442\u044C.", effects: [{ kind: "open-trade" }], to: "end" },
          { text: "\u0418\u0434\u0443.", to: "end" }
        ]
      },
      hub: {
        text: "\u041D\u0443? \u0420\u043E\u0433\u0430 \u0443 \u0432\u0430\u0441 \u043F\u043E\u043A\u0430 \u043D\u0435\u0442. \u0418\u043B\u0438 \u0445\u043E\u0442\u0438\u0442\u0435 \u043F\u043E\u0441\u043B\u0443\u0448\u0430\u0442\u044C \u0431\u0430\u0439\u043A\u0438?",
        options: [
          { text: "\u041D\u0430\u043F\u043E\u043C\u043D\u0438 \u043F\u0440\u043E \u042F\u043C\u0443.", to: "remind-horn" },
          { text: "\u0427\u0442\u043E \u0442\u044B \u0435\u0449\u0451 \u0437\u043D\u0430\u0435\u0448\u044C, \u041A\u043E\u0442?", to: "sides-menu" },
          { text: "\u0422\u043E\u0440\u0433\u043E\u0432\u0430\u0442\u044C.", effects: [{ kind: "open-trade" }], to: "end" },
          { text: "(\u041E\u0442\u043E\u0439\u0442\u0438)", to: "end" }
        ]
      },
      "remind-horn": {
        text: "\u0418\u0434\u0438\u0442\u0435 \u043D\u0430 \u0441\u0435\u0432\u0435\u0440 \u0432 \u043A\u0430\u0437\u0435\u043C\u0430\u0442\u044B, \u0442\u0430\u043C \u043D\u0430\u0439\u0434\u0438\u0442\u0435 \u042F\u043C\u0443. \u041C\u0438\u043D\u043E\u0442\u0430\u0432\u0440, \u0435\u0433\u043E \u0440\u043E\u0433, \u043F\u043E\u0442\u043E\u043C \u043E\u0431\u0440\u0430\u0442\u043D\u043E \u043A \u043A\u043E\u0442\u0443. \u041D\u0430 \u044E\u0433\u0435 \u0417\u0430\u043B\u044B \u0427\u0435\u0448\u0443\u0439\u0447\u0430\u0442\u044B\u0445, \u0442\u0430\u043C \u0432\u0430\u0441 \u0436\u0434\u0435\u0442 \u0434\u043E\u0431\u044B\u0447\u0430.",
        options: [
          { text: "\u0427\u0442\u043E \u0442\u044B \u0435\u0449\u0451 \u0437\u043D\u0430\u0435\u0448\u044C, \u041A\u043E\u0442?", to: "sides-menu" },
          { text: "\u0422\u043E\u0440\u0433\u043E\u0432\u0430\u0442\u044C.", effects: [{ kind: "open-trade" }], to: "end" },
          { text: "\u0418\u0434\u0443.", to: "end" }
        ]
      },
      "sides-menu": {
        text: "\u042D\u0442\u043E \u043C\u0435\u0441\u0442\u043E \u043F\u043E\u043B\u043D\u043E \u0442\u0430\u0439\u043D. \u0421\u043B\u0443\u0448\u0430\u0439\u0442\u0435.",
        options: [
          {
            text: "\u041F\u0440\u043E \u0442\u0430\u0439\u043D\u0438\u043A \u0438\u0441\u043A\u0430\u0442\u0435\u043B\u044F.",
            cond: { questInactive: "hidden-cache" },
            once: true,
            to: "side-cache"
          },
          {
            text: "\u041F\u0440\u043E \u0422\u0438\u0445\u0443\u044E \u041D\u0438\u0448\u0443.",
            cond: { questInactive: "quiet-niche" },
            once: true,
            to: "side-niche"
          },
          {
            text: "\u041F\u0440\u043E \u0442\u0430\u0439\u043D\u0438\u043A.",
            cond: { questActive: "hidden-cache" },
            to: "side-cache-remind"
          },
          {
            text: "\u041F\u0440\u043E \u043D\u0438\u0448\u0443.",
            cond: { questActive: "quiet-niche" },
            to: "side-niche-remind"
          },
          {
            text: "\u041F\u0440\u043E \u0442\u0430\u0439\u043D\u0438\u043A.",
            cond: { questCompleted: "hidden-cache" },
            to: "side-cache-done"
          },
          {
            text: "\u041F\u0440\u043E \u043D\u0438\u0448\u0443.",
            cond: { questCompleted: "quiet-niche" },
            to: "side-niche-done"
          },
          {
            text: "\u0411\u0435\u0440\u0443\u0441\u044C \u0437\u0430 \u0443\u0433\u043E\u0432\u043E\u0440.",
            cond: { questInactive: "cat-bargain" },
            effects: [{ kind: "quest-start", quest: "cat-bargain" }],
            to: "accept"
          },
          { text: "\u0425\u0432\u0430\u0442\u0438\u0442.", to: "end" }
        ]
      },
      "side-cache": {
        text: "\u0412 \u0417\u0430\u043B\u0430\u0445 \u0427\u0435\u0448\u0443\u0439\u0447\u0430\u0442\u044B\u0445 \u0435\u0441\u0442\u044C \u0441\u0443\u043D\u0434\u0443\u043A. \u0417\u0430\u043C\u043E\u043A \u0441 \u043B\u043E\u0432\u0443\u0448\u043A\u043E\u0439. \u041E\u0431\u0435\u0437\u0432\u0440\u0435\u0434\u044C\u0442\u0435 \u0438 \u0434\u043E\u0431\u044B\u0447\u0430 \u0432\u0430\u0448\u0430.",
        options: [
          {
            text: "\u0417\u0430\u043F\u043E\u043C\u043D\u044E.",
            effects: [{ kind: "quest-start", quest: "hidden-cache" }],
            to: "sides-menu"
          },
          { text: "\u041D\u0435 \u0441\u0435\u0439\u0447\u0430\u0441.", to: "sides-menu" }
        ]
      },
      "side-cache-remind": {
        text: "\u0421\u0443\u043D\u0434\u0443\u043A \u0432\u0441\u0451 \u0435\u0449\u0451 \u0432 \u0417\u0430\u043B\u0430\u0445 \u0427\u0435\u0448\u0443\u0439\u0447\u0430\u0442\u044B\u0445. \u041E\u043F\u0430\u0441\u043D\u044B\u0439.",
        options: [{ text: "\u042F\u0441\u043D\u043E.", to: "sides-menu" }]
      },
      "side-cache-done": {
        text: "\u0422\u0430\u0439\u043D\u0438\u043A \u043F\u0443\u0441\u0442. \u0425\u043E\u0440\u043E\u0448\u043E: \u0431\u043E\u043B\u044C\u0448\u0435 \u0441\u0443\u043D\u0434\u0443\u043A \u043D\u0438\u043A\u043E\u0433\u043E \u043D\u0435 \u0443\u0431\u044C\u0435\u0442.",
        options: [{ text: "\u0410\u0433\u0430.", to: "sides-menu" }]
      },
      "side-niche": {
        text: "\u0415\u0449\u0451 \u0432 \u0417\u0430\u043B\u0430\u0445 \u0427\u0435\u0448\u0443\u0439\u0447\u0430\u0442\u044B\u0445 \u0435\u0441\u0442\u044C \u0422\u0438\u0445\u0430\u044F \u041D\u0438\u0448\u0430. \u0422\u0430\u043C \u0448\u0435\u043F\u0447\u0435\u0442 \u043E\u043D\u0430. \u0411\u0435\u0439\u0442\u0435 \u043D\u0430\u0432\u0435\u0440\u043D\u044F\u043A\u0430, \u043E\u043D\u0430 \u043F\u0438\u0442\u0430\u0435\u0442\u0441\u044F \u043A\u0440\u043E\u0432\u044C\u044E.",
        options: [
          {
            text: "\u0417\u0430\u043F\u043E\u043C\u043D\u044E.",
            effects: [{ kind: "quest-start", quest: "quiet-niche" }],
            to: "sides-menu"
          },
          { text: "\u041D\u0435 \u0441\u0435\u0439\u0447\u0430\u0441.", to: "sides-menu" }
        ]
      },
      "side-niche-remind": {
        text: "\u041D\u0438\u0448\u0430 \u0436\u0434\u0451\u0442.",
        options: [{ text: "\u0418\u0434\u0443.", to: "sides-menu" }]
      },
      "side-niche-done": {
        text: "\u0422\u0438\u0448\u0438\u043D\u0430. \u0420\u0435\u0434\u043A\u043E \u0442\u0430\u043A \u0431\u044B\u0432\u0430\u0435\u0442 \u0432 \u0417\u0430\u043B\u0430\u0445 \u0427\u0435\u0448\u0443\u0439\u0447\u0430\u0442\u044B\u0445.",
        options: [{ text: "\u0414\u0430.", to: "sides-menu" }]
      },
      "about-self": {
        text: "\u041A\u043E\u0442 \u0411\u0430\u044E\u043D. \u041F\u043E\u043C\u043D\u044E \u0431\u0430\u0439\u043A\u0438, \u0438\u043C\u0435\u043D\u0430 \u0438 \u043E\u0431\u0435\u0449\u0430\u043D\u0438\u044F.",
        options: [
          { text: "\u041A \u0434\u0435\u043B\u0443.", to: "bargain-pitch" },
          { text: "(\u041E\u0442\u043E\u0439\u0442\u0438)", to: "end" }
        ]
      },
      "give-key": {
        text: "\u0420\u043E\u0433 \u0443 \u0432\u0430\u0441. \u041A\u043E\u0442 \u0434\u0435\u0440\u0436\u0438\u0442 \u0441\u043B\u043E\u0432\u043E. \u041A\u043B\u044E\u0447 \u043E\u0442 \u0427\u0435\u0440\u0442\u043E\u0433\u0430 \u041A\u043E\u043B\u0434\u0443\u043D\u0430 \u0432\u0430\u0448. \u041F\u0435\u0440\u0435\u0434 \u0434\u0432\u0435\u0440\u044C\u044E \u043A\u043E\u0441\u0442\u0451\u0440, \u043E\u0442\u0434\u043E\u0445\u043D\u0438\u0442\u0435 \u0445\u043E\u0440\u043E\u0448\u043E.",
        options: [
          {
            text: "(\u041E\u0442\u0434\u0430\u0442\u044C \u0440\u043E\u0433, \u0432\u0437\u044F\u0442\u044C \u043A\u043B\u044E\u0447)",
            effects: [
              { kind: "take-item", item: "minotaur-horn", count: 1 },
              { kind: "give-item", item: "monster-door-key", count: 1 },
              { kind: "set-flag", flag: "cat-gave-key" },
              { kind: "quest-advance", quest: "cat-bargain", stage: 2 }
            ],
            to: "end"
          }
        ]
      },
      "remind-crimson": {
        text: "\u041A\u043B\u044E\u0447 \u0443 \u0432\u0430\u0441. \u0427\u0435\u0440\u0442\u043E\u0433 \u041A\u043E\u043B\u0434\u0443\u043D\u0430 \u0437\u0430 \u043A\u043B\u044B\u043A\u0430\u0441\u0442\u043E\u0439 \u0434\u0432\u0435\u0440\u044C\u044E \u043D\u0430 \u0432\u043E\u0441\u0442\u043E\u043A\u0435.",
        options: [
          { text: "\u0427\u0442\u043E \u0442\u044B \u0435\u0449\u0451 \u0437\u043D\u0430\u0435\u0448\u044C, \u041A\u043E\u0442?", to: "sides-menu" },
          { text: "\u0422\u043E\u0440\u0433\u043E\u0432\u0430\u0442\u044C.", effects: [{ kind: "open-trade" }], to: "end" },
          { text: "\u0418\u0434\u0443.", to: "end" }
        ]
      },
      reward: {
        text: "\u0411\u0430\u0433\u0440\u043E\u0432\u044B\u0439 \u041A\u043E\u043B\u0434\u0443\u043D \u043F\u0430\u043B. \u042D\u0442\u043E \u0435\u0449\u0435 \u043D\u0435 \u0432\u0441\u0435. \u041D\u043E \u0432\u044B \u043F\u0435\u0440\u0432\u044B\u0435, \u043A\u0442\u043E \u0434\u043E\u0448\u0451\u043B \u0442\u0430\u043A \u0434\u0430\u043B\u0435\u043A\u043E. \u0412\u043E\u0437\u044C\u043C\u0438\u0442\u0435 \u043F\u043B\u0430\u0442\u0443. \u041E\u0442\u0434\u044B\u0445\u0430\u0439\u0442\u0435.",
        options: [
          {
            text: "\u0421\u043F\u0430\u0441\u0438\u0431\u043E, \u041A\u043E\u0442.",
            effects: [{ kind: "quest-complete", quest: "cat-bargain" }],
            to: "after-demo"
          }
        ]
      },
      "after-demo": {
        text: "\u0421\u043F\u0438\u0442\u0435 \u0443 \u043A\u043E\u0441\u0442\u0440\u0430. \u0414\u0430\u043B\u044C\u0448\u0435 \u043F\u0443\u0442\u044C \u0443\u0445\u043E\u0434\u0438\u0442 \u0432 \u043D\u0438\u0436\u043D\u0438\u0435 \u043F\u0440\u0435\u0434\u0435\u043B\u044B \u0431\u0430\u0448\u043D\u0438.",
        options: [
          { text: "\u0427\u0442\u043E \u0442\u044B \u0435\u0449\u0451 \u0437\u043D\u0430\u0435\u0448\u044C, \u041A\u043E\u0442?", to: "sides-menu" },
          { text: "\u0422\u043E\u0440\u0433\u043E\u0432\u0430\u0442\u044C.", effects: [{ kind: "open-trade" }], to: "end" },
          { text: "(\u041E\u0442\u043E\u0439\u0442\u0438)", to: "end" }
        ]
      }
    }
  }
};

// src/data/quests.ts
var QUESTS = {
  "echo-in-halls": {
    id: "echo-in-halls",
    type: "main",
    title: "\u042D\u0445\u043E \u0432 \u0437\u0430\u043B\u0430\u0445",
    summary: "\u0412\u044B \u043E\u0447\u043D\u0443\u043B\u0438\u0441\u044C \u043D\u0430 \u0441\u0430\u043C\u043E\u043C \u0434\u043D\u0435 \u0431\u0430\u0448\u043D\u0438. \u0417\u0430\u043B\u044B \u0432\u043E\u043A\u0440\u0443\u0433 \u043E\u043F\u0440\u0435\u0434\u0435\u043B\u0435\u043D\u043D\u043E \u043D\u0435 \u043F\u0443\u0441\u0442\u044B. \u0423\u0437\u043D\u0430\u0439\u0442\u0435, \u0447\u0442\u043E \u0437\u0434\u0435\u0441\u044C \u043F\u0440\u043E\u0438\u0441\u0445\u043E\u0434\u0438\u0442, \u0438 \u043D\u0430\u0439\u0434\u0438\u0442\u0435 \u043A\u043E\u0433\u043E-\u043D\u0438\u0431\u0443\u0434\u044C \u0436\u0438\u0432\u043E\u0433\u043E.",
    stages: [{
      objective: "\u0423\u0437\u043D\u0430\u0439\u0442\u0435, \u0447\u0442\u043E \u043F\u0440\u043E\u0438\u0441\u0445\u043E\u0434\u0438\u0442 \u2014 \u0438 \u043D\u0430\u0439\u0434\u0438\u0442\u0435 \u043A\u043E\u0433\u043E-\u0442\u043E \u0436\u0438\u0432\u043E\u0433\u043E."
    }],
    reward: { items: [{ itemId: "elixir-revive", count: 1 }] },
    completionLore: "\u0412\u044B \u0432\u0441\u0442\u0440\u0435\u0442\u0438\u043B\u0438 \u0441\u0442\u0440\u0430\u043D\u043D\u043E\u0433\u043E \u041A\u043E\u0442\u0430. \u041D\u043E \u043E\u043D \u043F\u043E\u0445\u043E\u0436\u0435 \u043D\u0435 \u0430\u0433\u0440\u0435\u0441\u0441\u0438\u0432\u0435\u043D \u0438 \u0447\u0442\u043E-\u0442\u043E \u0437\u043D\u0430\u0435\u0442."
  },
  "cat-bargain": {
    id: "cat-bargain",
    type: "main",
    title: "\u0423\u0433\u043E\u0432\u043E\u0440 \u0441 \u043A\u043E\u0442\u043E\u043C",
    summary: "\u0411\u0430\u044E\u043D \u043E\u0431\u0435\u0449\u0430\u0435\u0442 \u043A\u043B\u044E\u0447 \u043A \u0427\u0435\u0440\u0442\u043E\u0433\u0443 \u041A\u043E\u043B\u0434\u0443\u043D\u0430 \u0437\u0430 \u0440\u043E\u0433 \u041C\u0438\u043D\u043E\u0442\u0430\u0432\u0440\u0430.",
    stages: [
      {
        objective: "\u0414\u043E\u0431\u0443\u0434\u044C\u0442\u0435 \u0440\u043E\u0433 \u041C\u0438\u043D\u043E\u0442\u0430\u0432\u0440\u0430 \u0432 \u042F\u043C\u0435.",
        mapPin: { mapId: "m1-minotaur", x: 10, y: 5, label: "\u041C\u0438\u043D\u043E\u0442\u0430\u0432\u0440" }
      },
      {
        objective: "\u0412\u0435\u0440\u043D\u0438\u0442\u0435\u0441\u044C \u043A \u0411\u0430\u044E\u043D\u0443 \u0437\u0430 \u043A\u043B\u044E\u0447\u043E\u043C.",
        lore: "\u0420\u043E\u0433 \u0443 \u043D\u0430\u0441. \u041A\u043E\u0442 \u0436\u0434\u0451\u0442.",
        mapPin: { mapId: "m1-bayun", x: 13, y: 8, label: "\u0411\u0430\u044E\u043D" }
      },
      {
        objective: "\u041E\u0442\u043A\u0440\u043E\u0439\u0442\u0435 \u0427\u0435\u0440\u0442\u043E\u0433 \u0438 \u0441\u0432\u0435\u0440\u0433\u043D\u0438\u0442\u0435 \u0411\u0430\u0433\u0440\u043E\u0432\u043E\u0433\u043E \u041A\u043E\u043B\u0434\u0443\u043D\u0430.",
        lore: "\u041A\u043B\u044E\u0447 \u0411\u0430\u044E\u043D\u0430 \u0443 \u043D\u0430\u0441. \u0417\u0430 \u0434\u0432\u0435\u0440\u044C\u044E \u0411\u0430\u0433\u0440\u043E\u0432\u044B\u0439 \u041A\u043E\u043B\u0434\u0443\u043D \u0438 \u0435\u0433\u043E \u0441\u0442\u0440\u0430\u0436\u0430.",
        mapPin: { mapId: "m1-crimson", x: 8, y: 15, label: "\u0411\u0430\u0433\u0440\u043E\u0432\u044B\u0439 \u041A\u043E\u043B\u0434\u0443\u043D" }
      }
    ],
    reward: { gold: 80, xp: 70, items: [{ itemId: "elixir-revive", count: 1 }, { itemId: "potion-health", count: 2 }, { itemId: "potion-mana", count: 1 }] },
    completionLore: "\u0411\u0430\u0433\u0440\u043E\u0432\u044B\u0439 \u041A\u043E\u043B\u0434\u0443\u043D \u043F\u0430\u043B. \u041C\u044B \u043F\u0435\u0440\u0432\u044B\u0435 \u0437\u0430 \u0432\u0435\u043A\u0430, \u043A\u0442\u043E \u0434\u043E\u0448\u0451\u043B \u0442\u0430\u043A \u0434\u0430\u043B\u0435\u043A\u043E."
  },
  "hidden-cache": {
    id: "hidden-cache",
    type: "side",
    title: "\u0422\u0430\u0439\u043D\u0438\u043A \u0441 \u043B\u043E\u0432\u0443\u0448\u043A\u043E\u0439",
    summary: "\u0411\u0430\u044E\u043D \u0443\u043A\u0430\u0437\u0430\u043B \u043D\u0430 \u0441\u0443\u043D\u0434\u0443\u043A \u0432 \u0417\u0430\u043B\u0430\u0445 \u0427\u0435\u0448\u0443\u0439\u0447\u0430\u0442\u044B\u0445. \u041E\u043D \u0437\u0430\u043F\u0435\u0440\u0442 \u0438 \u0441 \u043B\u043E\u0432\u0443\u0448\u043A\u043E\u0439.",
    stages: [{
      objective: "\u041D\u0430\u0439\u0434\u0438\u0442\u0435 \u0438 \u0432\u0441\u043A\u0440\u043E\u0439\u0442\u0435 \u0441\u0443\u043D\u0434\u0443\u043A \u0441 \u043B\u043E\u0432\u0443\u0448\u043A\u043E\u0439 \u0432 \u0417\u0430\u043B\u0430\u0445 \u0427\u0435\u0448\u0443\u0439\u0447\u0430\u0442\u044B\u0445.",
      mapPin: { mapId: "m1-scales", x: 25, y: 4, label: "\u0422\u0430\u0439\u043D\u0438\u043A" }
    }],
    reward: { gold: 40, xp: 20, items: [{ itemId: "temple-mace", count: 1 }] },
    completionLore: "\u0421\u0440\u0435\u0434\u0438 \u0434\u043E\u0431\u044B\u0447\u0438 \u0438\u0441\u0442\u043B\u0435\u0432\u0448\u0438\u0439 \u0434\u043D\u0435\u0432\u043D\u0438\u043A. \u041F\u043E\u0441\u043B\u0435\u0434\u043D\u044F\u044F \u0437\u0430\u043F\u0438\u0441\u044C \u043E\u0431\u0440\u044B\u0432\u0430\u0435\u0442\u0441\u044F: \xAB\u2026\u043E\u043D\u043E \u0441\u043B\u044B\u0448\u0438\u0442 \u043C\u043E\u0438 \u0448\u0430\u0433\u0438\u2026\xBB."
  },
  "quiet-niche": {
    id: "quiet-niche",
    type: "side",
    title: "\u0428\u0451\u043F\u043E\u0442 \u0432 \u043D\u0438\u0448\u0435",
    summary: "\u0412 \u0417\u0430\u043B\u0430\u0445 \u0427\u0435\u0448\u0443\u0439\u0447\u0430\u0442\u044B\u0445 \u0435\u0441\u0442\u044C \u0422\u0438\u0445\u0430\u044F \u041D\u0438\u0448\u0430. \u0411\u0430\u044E\u043D \u043F\u0440\u0435\u0434\u0443\u043F\u0440\u0435\u0436\u0434\u0430\u0435\u0442: \u0442\u0430, \u043A\u0442\u043E \u0436\u0438\u0432\u0451\u0442 \u0442\u0430\u043C, \u043F\u0438\u0442\u0430\u0435\u0442\u0441\u044F \u043A\u0440\u043E\u0432\u044C\u044E.",
    stages: [{
      objective: "\u041F\u043E\u0431\u0435\u0434\u0438\u0442\u0435 \u0442\u0443, \u0447\u0442\u043E \u043E\u0431\u0438\u0442\u0430\u0435\u0442 \u0432 \u0422\u0438\u0445\u043E\u0439 \u041D\u0438\u0448\u0435.",
      mapPin: { mapId: "m1-scales", x: 35, y: 26, label: "\u0422\u0438\u0445\u0430\u044F \u041D\u0438\u0448\u0430" }
    }],
    reward: {
      gold: 35,
      xp: 40,
      items: [{ itemId: "serpent-fang", count: 1 }, { itemId: "amulet-of-vigor", count: 1 }]
    },
    completionLore: "\u0428\u0451\u043F\u043E\u0442 \u0441\u0442\u0438\u0445. \u0412 \u043D\u0438\u0448\u0435 \u0441\u043D\u043E\u0432\u0430 \u043F\u0440\u043E\u0441\u0442\u043E \u043A\u0430\u043C\u0435\u043D\u044C \u0438 \u043F\u044B\u043B\u044C."
  },
  /** Sandbox-only — auto-started in the test room for journal / reward tooltip QA. */
  "sandbox-loot": {
    id: "sandbox-loot",
    type: "side",
    title: "\u041F\u0435\u0441\u043E\u0447\u043D\u0438\u0446\u0430 \u043D\u0430\u0433\u0440\u0430\u0434",
    summary: "\u0422\u0435\u0441\u0442\u043E\u0432\u044B\u0439 \u043A\u0432\u0435\u0441\u0442 \u043A\u043E\u043C\u043D\u0430\u0442\u044B \u0438\u0441\u043F\u044B\u0442\u0430\u043D\u0438\u0439. \u041E\u0442\u043A\u0440\u043E\u0439\u0442\u0435 \u0436\u0443\u0440\u043D\u0430\u043B (J) \u0438 \u043D\u0430\u0432\u0435\u0434\u0438\u0442\u0435 \u043D\u0430 \u043D\u0430\u0433\u0440\u0430\u0434\u044B \u2014 UI \u043A\u0430\u043A \u043D\u0430 \u044D\u043A\u0440\u0430\u043D\u0435 \u043F\u043E\u0431\u0435\u0434\u044B.",
    stages: [{
      objective: "\u041E\u0442\u043A\u0440\u043E\u0439\u0442\u0435 \u0436\u0443\u0440\u043D\u0430\u043B \u0438 \u043F\u0440\u043E\u0441\u043C\u043E\u0442\u0440\u0438\u0442\u0435 \u043D\u0430\u0433\u0440\u0430\u0434\u044B (J).",
      mapPin: { mapId: "test-room", x: 4, y: 1, label: "\u041A\u043E\u0441\u0442\u0451\u0440" }
    }],
    reward: {
      gold: 99,
      xp: 50,
      items: [
        { itemId: "potion-health", count: 2 },
        { itemId: "potion-mana", count: 1 },
        { itemId: "ring-of-might", count: 1 },
        { itemId: "bloodletter", count: 1 },
        { itemId: "elixir-revive", count: 1 }
      ]
    },
    completionLore: "\u041D\u0430\u0433\u0440\u0430\u0434\u044B \u043D\u0430 \u043C\u0435\u0441\u0442\u0435. \u041C\u043E\u0436\u043D\u043E \u0432\u043E\u0437\u0432\u0440\u0430\u0449\u0430\u0442\u044C\u0441\u044F \u043A \u043D\u0430\u0441\u0442\u043E\u044F\u0449\u0435\u0439 \u0431\u0430\u0448\u043D\u0435."
  }
};

// src/engine/triggers.ts
var TRIGGERS = [];

// tools/validate-content.ts
var errors = [];
var err = (msg) => errors.push(msg);
var PUBLIC = resolve(process.cwd(), "public");
var checked = /* @__PURE__ */ new Set();
function sprite(path, where) {
  if (!path || checked.has(path)) return;
  checked.add(path);
  const abs = resolve(PUBLIC, path.replace(/^\//, ""));
  if (!existsSync(abs)) err(`[sprite] ${where}: missing file "${path}"`);
}
for (const it of Object.values(ITEMS)) sprite(it.spritePath, `item ${it.id}`);
for (const e of Object.values(ENEMIES)) {
  for (const s of Object.values(e.spritePaths)) sprite(s, `enemy ${e.type}`);
  if (e.idle2) sprite(e.idle2, `enemy ${e.type} idle2`);
}
for (const n of Object.values(NPCS)) sprite(n.sprite, `npc ${n.id}`);
for (const p of Object.values(PROPS)) {
  sprite(p.spritePath, `prop ${p.type}`);
  if (p.spritePathOpen) sprite(p.spritePathOpen, `prop ${p.type} (open)`);
}
for (const n of Object.values(NPCS)) {
  if (!DIALOGUES[n.dialogueId]) err(`[npc] ${n.id}: dialogueId "${n.dialogueId}" not in DIALOGUES`);
}
var questIds = new Set(Object.keys(QUESTS));
for (const d of Object.values(DIALOGUES)) {
  const nodeIds = new Set(Object.keys(d.nodes));
  const node = (id, where) => {
    if (id !== "end" && !nodeIds.has(id)) err(`[dialogue ${d.id}] ${where}: node "${id}" missing`);
  };
  node(d.start, "start");
  for (const e of d.entries ?? []) {
    node(e.node, "entry");
    questRef(e.cond?.questActive, d.id, "entry.cond");
    questRef(e.cond?.questCompleted, d.id, "entry.cond");
    questRef(e.cond?.questInactive, d.id, "entry.cond");
  }
  for (const [nid, n] of Object.entries(d.nodes)) {
    for (const eff of n.onEnter ?? []) questRef(eff.quest, d.id, `node ${nid}.onEnter`);
    for (const o of n.options) {
      if (o.to) node(o.to, `node ${nid} option`);
      questRef(o.cond?.questActive, d.id, `node ${nid}.cond`);
      questRef(o.cond?.questCompleted, d.id, `node ${nid}.cond`);
      questRef(o.cond?.questInactive, d.id, `node ${nid}.cond`);
      for (const eff of o.effects ?? []) questRef(eff.quest, d.id, `node ${nid}.effect`);
    }
  }
}
function questRef(id, dialogueId, where) {
  if (id && !questIds.has(id)) err(`[dialogue ${dialogueId}] ${where}: quest "${id}" not in QUESTS`);
}
var trigIds = /* @__PURE__ */ new Set();
for (const t of TRIGGERS) {
  if (trigIds.has(t.id)) err(`[trigger] duplicate id "${t.id}"`);
  trigIds.add(t.id);
}
if (errors.length) {
  console.error(`
\u2717 Content validation failed (${errors.length}):`);
  for (const e of errors) console.error("  " + e);
  process.exit(1);
} else {
  console.log("\u2713 Content OK \u2014 no dangling references.");
}
