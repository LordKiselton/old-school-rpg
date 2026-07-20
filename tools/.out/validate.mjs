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

// src/data/items.ts
var BASE_ITEMS = {
  sword: {
    id: "sword",
    name: "\u041C\u0435\u0447",
    type: "weapon",
    slot: "hand",
    grip: "one-hand",
    category: "martial",
    spritePath: "/sprites/items/sword.png",
    description: "\u041F\u0440\u044F\u043C\u043E\u0439 \u043A\u043B\u0438\u043D\u043E\u043A. \u0421\u0431\u0430\u043B\u0430\u043D\u0441\u0438\u0440\u043E\u0432\u0430\u043D\u043D\u044B\u0439 \u0443\u0434\u0430\u0440, \u0441\u0440\u0435\u0434\u043D\u0438\u0439 \u0443\u0440\u043E\u043D. \u041C\u0430\u0441\u0448\u0442\u0430\u0431\u0438\u0440\u0443\u0435\u0442\u0441\u044F \u043E\u0442 \u0421\u0438\u043B\u044B.",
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
    spritePath: "/sprites/items/sword.png",
    description: "\u041B\u0451\u0433\u043A\u0438\u0439 \u043A\u043B\u0438\u043D\u043E\u043A. \u041C\u0430\u0441\u0448\u0442\u0430\u0431\u0438\u0440\u0443\u0435\u0442\u0441\u044F \u043E\u0442 \u041B\u043E\u0432\u043A\u043E\u0441\u0442\u0438. \u041F\u043B\u0443\u0442 \u043C\u043E\u0436\u0435\u0442 \u043D\u043E\u0441\u0438\u0442\u044C \u0434\u0432\u0430 \u2014 \u0434\u0432\u0435 \u0430\u0442\u0430\u043A\u0438 \u0437\u0430 \u0445\u043E\u0434.",
    damage: { n: 1, d: 4 },
    weaponSpeed: "fast",
    classes: ["rogue"],
    weight: 1
  },
  axe: {
    id: "axe",
    name: "\u0411\u043E\u0435\u0432\u043E\u0439 \u0442\u043E\u043F\u043E\u0440",
    type: "weapon",
    slot: "hand",
    grip: "two-hand",
    category: "martial",
    spritePath: "/sprites/items/axe.png",
    description: "\u0422\u044F\u0436\u0451\u043B\u044B\u0439 \u0434\u0432\u0443\u0440\u0443\u0447\u043D\u044B\u0439 \u0442\u043E\u043F\u043E\u0440. \u0412\u044B\u0441\u043E\u043A\u0438\u0439 \u0443\u0440\u043E\u043D, \u0437\u0430\u043D\u0438\u043C\u0430\u0435\u0442 \u043E\u0431\u0435 \u0440\u0443\u043A\u0438. \u0422\u043E\u043B\u044C\u043A\u043E \u0432\u043E\u0438\u043D\u044B.",
    damage: { n: 1, d: 12 },
    weaponSpeed: "slow",
    classes: ["knight"],
    weight: 6
  },
  mace: {
    id: "mace",
    name: "\u0411\u0443\u043B\u0430\u0432\u0430",
    type: "weapon",
    slot: "hand",
    grip: "one-hand",
    category: "blunt",
    spritePath: "/sprites/items/axe.png",
    description: "\u041E\u0434\u043D\u043E\u0440\u0443\u0447\u043D\u043E\u0435 \u0434\u0440\u043E\u0431\u044F\u0449\u0435\u0435 \u043E\u0440\u0443\u0436\u0438\u0435. \u041C\u0430\u0441\u0448\u0442\u0430\u0431\u0438\u0440\u0443\u0435\u0442\u0441\u044F \u043E\u0442 \u0421\u0438\u043B\u044B. \u0414\u043B\u044F \u0440\u044B\u0446\u0430\u0440\u0435\u0439 \u0438 \u0436\u0440\u0435\u0446\u043E\u0432.",
    damage: { n: 1, d: 8 },
    weaponSpeed: "medium",
    classes: ["knight", "cleric"],
    weight: 4
  },
  warhammer: {
    id: "warhammer",
    name: "\u0411\u043E\u0435\u0432\u043E\u0439 \u043C\u043E\u043B\u043E\u0442",
    type: "weapon",
    slot: "hand",
    grip: "two-hand",
    category: "blunt",
    spritePath: "/sprites/items/axe.png",
    description: "\u0422\u044F\u0436\u0451\u043B\u044B\u0439 \u0434\u0432\u0443\u0440\u0443\u0447\u043D\u044B\u0439 \u043C\u043E\u043B\u043E\u0442. \u0421\u043E\u043A\u0440\u0443\u0448\u0438\u0442\u0435\u043B\u044C\u043D\u044B\u0439 \u0443\u0440\u043E\u043D, \u0437\u0430\u043D\u0438\u043C\u0430\u0435\u0442 \u043E\u0431\u0435 \u0440\u0443\u043A\u0438. \u0422\u043E\u043B\u044C\u043A\u043E \u0440\u044B\u0446\u0430\u0440\u0438.",
    damage: { n: 2, d: 6 },
    weaponSpeed: "slow",
    classes: ["knight"],
    weight: 8
  },
  greatsword: {
    id: "greatsword",
    name: "\u0414\u0432\u0443\u0440\u0443\u0447\u043D\u044B\u0439 \u043C\u0435\u0447",
    type: "weapon",
    slot: "hand",
    grip: "two-hand",
    category: "martial",
    spritePath: "/sprites/items/sword.png",
    description: "\u041C\u0430\u0441\u0441\u0438\u0432\u043D\u044B\u0439 \u043A\u043B\u0438\u043D\u043E\u043A \u0432 \u0434\u0432\u0435 \u0440\u0443\u043A\u0438. \u0412\u044B\u0441\u043E\u043A\u0438\u0439 \u0441\u0442\u0430\u0431\u0438\u043B\u044C\u043D\u044B\u0439 \u0443\u0440\u043E\u043D. \u0422\u043E\u043B\u044C\u043A\u043E \u0440\u044B\u0446\u0430\u0440\u0438.",
    damage: { n: 2, d: 6 },
    weaponSpeed: "slow",
    classes: ["knight"],
    weight: 7
  },
  rapier: {
    id: "rapier",
    name: "\u0420\u0430\u043F\u0438\u0440\u0430",
    type: "weapon",
    slot: "hand",
    grip: "one-hand",
    category: "finesse",
    spritePath: "/sprites/items/sword.png",
    description: "\u041A\u043E\u043B\u044E\u0449\u0438\u0439 \u043A\u043B\u0438\u043D\u043E\u043A. \u041C\u0430\u0441\u0448\u0442\u0430\u0431\u0438\u0440\u0443\u0435\u0442\u0441\u044F \u043E\u0442 \u041B\u043E\u0432\u043A\u043E\u0441\u0442\u0438. \u0421\u0438\u043B\u044C\u043D\u0435\u0435 \u043A\u0438\u043D\u0436\u0430\u043B\u0430, \u043D\u043E \u043D\u0435 \u043F\u0430\u0440\u043D\u044B\u0439.",
    damage: { n: 1, d: 6 },
    weaponSpeed: "fast",
    classes: ["rogue"],
    weight: 2
  },
  "kris-knife": {
    id: "kris-knife",
    name: "\u0412\u043E\u043B\u043D\u0438\u0441\u0442\u044B\u0439 \u043A\u0440\u0438\u0436",
    type: "weapon",
    slot: "hand",
    grip: "light",
    category: "finesse",
    spritePath: "/sprites/items/sword.png",
    description: "\u041E\u0441\u0442\u0440\u044B\u0439 \u043B\u0451\u0433\u043A\u0438\u0439 \u043A\u043B\u0438\u043D\u043E\u043A. \u041F\u0430\u0440\u043D\u044B\u0439 \u2014 \u043E\u0442\u043B\u0438\u0447\u043D\u0430\u044F \u0432\u0442\u043E\u0440\u0430\u044F \u0440\u0443\u043A\u0430 \u0434\u043B\u044F \u043F\u043B\u0443\u0442\u0430.",
    damage: { n: 1, d: 4 },
    weaponSpeed: "fast",
    classes: ["rogue"],
    weight: 1
  },
  "apprentice-staff": {
    id: "apprentice-staff",
    name: "\u041F\u043E\u0441\u043E\u0445 \u0443\u0447\u0435\u043D\u0438\u043A\u0430",
    type: "weapon",
    slot: "hand",
    grip: "two-hand",
    category: "staff",
    spellPower: 2,
    spritePath: "/sprites/items/scroll.png",
    description: "\u0414\u0432\u0443\u0440\u0443\u0447\u043D\u044B\u0439 \u043F\u043E\u0441\u043E\u0445. +2 \u043A \u0441\u0438\u043B\u0435 \u0437\u0430\u043A\u043B\u0438\u043D\u0430\u043D\u0438\u0439. \u0414\u043B\u044F \u043C\u0430\u0433\u043E\u0432 \u0438 \u0436\u0440\u0435\u0446\u043E\u0432.",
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
    spellPower: 1,
    spritePath: "/sprites/items/scroll.png",
    description: "\u041E\u0434\u043D\u043E\u0440\u0443\u0447\u043D\u044B\u0439 \u0436\u0435\u0437\u043B. +1 \u043A \u0441\u0438\u043B\u0435 \u0437\u0430\u043A\u043B\u0438\u043D\u0430\u043D\u0438\u0439. \u0421\u043E\u0447\u0435\u0442\u0430\u0435\u0442\u0441\u044F \u0441 \u043A\u043D\u0438\u0433\u043E\u0439.",
    damage: { n: 1, d: 4 },
    classes: ["mage", "cleric"],
    weight: 1
  },
  "arcane-tome": {
    id: "arcane-tome",
    name: "\u041C\u0430\u0433\u0438\u0447\u0435\u0441\u043A\u0430\u044F \u043A\u043D\u0438\u0433\u0430",
    type: "accessory",
    slot: "hand",
    grip: "one-hand",
    category: "tome",
    spellPower: 2,
    armorDefense: 1,
    spritePath: "/sprites/items/scroll.png",
    description: "\u041A\u043D\u0438\u0433\u0430-\u0444\u043E\u043A\u0443\u0441\u0438\u0440\u043E\u0432\u043A\u0430 \u0434\u043B\u044F \u0432\u0442\u043E\u0440\u043E\u0439 \u0440\u0443\u043A\u0438. +2 \u043A \u0441\u0438\u043B\u0435 \u0437\u0430\u043A\u043B\u0438\u043D\u0430\u043D\u0438\u0439, +1 \u0437\u0430\u0449\u0438\u0442\u0430.",
    classes: ["mage", "cleric"],
    weight: 1
  },
  "archmage-staff": {
    id: "archmage-staff",
    name: "\u041F\u043E\u0441\u043E\u0445 \u0430\u0440\u0445\u0438\u043C\u0430\u0433\u0430",
    type: "weapon",
    slot: "hand",
    grip: "two-hand",
    category: "staff",
    spellPower: 4,
    spritePath: "/sprites/items/scroll.png",
    description: "\u0414\u0432\u0443\u0440\u0443\u0447\u043D\u044B\u0439 \u043F\u043E\u0441\u043E\u0445 \u0432\u044B\u0441\u0448\u0435\u0433\u043E \u043A\u0440\u0443\u0433\u0430. +4 \u043A \u0441\u0438\u043B\u0435 \u0437\u0430\u043A\u043B\u0438\u043D\u0430\u043D\u0438\u0439. \u0422\u043E\u043B\u044C\u043A\u043E \u043C\u0430\u0433\u0438.",
    damage: { n: 1, d: 8 },
    classes: ["mage"],
    weight: 3
  },
  "leather-armor": {
    id: "leather-armor",
    name: "\u041A\u043E\u0436\u0430\u043D\u0430\u044F \u0431\u0440\u043E\u043D\u044F",
    type: "armor",
    slot: "armor",
    spritePath: "/sprites/items/potion-mana.png",
    description: "\u041B\u0451\u0433\u043A\u0430\u044F \u043A\u043E\u0436\u0430\u043D\u0430\u044F \u0431\u0440\u043E\u043D\u044F. \u0411\u0430\u0437\u043E\u0432\u0430\u044F \u0437\u0430\u0449\u0438\u0442\u0430 \u0434\u043B\u044F \u043B\u044E\u0431\u043E\u0433\u043E \u0431\u043E\u0439\u0446\u0430.",
    armorDefense: 2,
    weight: 4
  },
  chainmail: {
    id: "chainmail",
    name: "\u041A\u043E\u043B\u044C\u0447\u0443\u0433\u0430",
    type: "armor",
    slot: "armor",
    spritePath: "/sprites/items/potion-mana.png",
    description: "\u0421\u0440\u0435\u0434\u043D\u044F\u044F \u043A\u043E\u043B\u044C\u0447\u0443\u0436\u043D\u0430\u044F \u0431\u0440\u043E\u043D\u044F. \u041D\u0430\u0434\u0451\u0436\u043D\u0430\u044F \u0437\u0430\u0449\u0438\u0442\u0430 \u0434\u043B\u044F \u0440\u044B\u0446\u0430\u0440\u0435\u0439 \u0438 \u0436\u0440\u0435\u0446\u043E\u0432.",
    armorDefense: 4,
    classes: ["knight", "cleric"],
    weight: 8
  },
  "plate-armor": {
    id: "plate-armor",
    name: "\u041B\u0430\u0442\u043D\u044B\u0439 \u0434\u043E\u0441\u043F\u0435\u0445",
    type: "armor",
    slot: "armor",
    spritePath: "/sprites/items/potion-mana.png",
    description: "\u0422\u044F\u0436\u0451\u043B\u0430\u044F \u043B\u0430\u0442\u043D\u0430\u044F \u0431\u0440\u043E\u043D\u044F. \u041C\u0430\u043A\u0441\u0438\u043C\u0430\u043B\u044C\u043D\u0430\u044F \u0437\u0430\u0449\u0438\u0442\u0430. \u0422\u043E\u043B\u044C\u043A\u043E \u0440\u044B\u0446\u0430\u0440\u0438.",
    armorDefense: 6,
    classes: ["knight"],
    weight: 14
  },
  "mage-robe": {
    id: "mage-robe",
    name: "\u041C\u0430\u043D\u0442\u0438\u044F \u043C\u0430\u0433\u0430",
    type: "armor",
    slot: "armor",
    spellPower: 1,
    spritePath: "/sprites/items/potion-mana.png",
    description: "\u041B\u0451\u0433\u043A\u0430\u044F \u043C\u0430\u043D\u0442\u0438\u044F. \u041D\u0435\u043C\u043D\u043E\u0433\u043E \u0437\u0430\u0449\u0438\u0442\u044B \u0438 +1 \u043A \u0441\u0438\u043B\u0435 \u0437\u0430\u043A\u043B\u0438\u043D\u0430\u043D\u0438\u0439. \u041C\u0430\u0433\u0438 \u0438 \u0436\u0440\u0435\u0446\u044B.",
    armorDefense: 1,
    classes: ["mage", "cleric"],
    weight: 2
  },
  "iron-shield": {
    id: "iron-shield",
    name: "\u0416\u0435\u043B\u0435\u0437\u043D\u044B\u0439 \u0449\u0438\u0442",
    type: "shield",
    slot: "hand",
    grip: "one-hand",
    category: "shield",
    spritePath: "/sprites/items/scroll.png",
    description: "\u0422\u044F\u0436\u0451\u043B\u044B\u0439 \u0449\u0438\u0442 \u0438\u0437 \u043A\u043E\u0432\u0430\u043D\u043E\u0433\u043E \u0436\u0435\u043B\u0435\u0437\u0430. \u041D\u043E\u0441\u0438\u0442\u0441\u044F \u0432 \u043E\u0434\u043D\u043E\u0439 \u0440\u0443\u043A\u0435. \u0414\u043B\u044F \u0440\u044B\u0446\u0430\u0440\u0435\u0439 \u0438 \u0436\u0440\u0435\u0446\u043E\u0432.",
    armorDefense: 3,
    classes: ["knight", "cleric"],
    weight: 5
  },
  "ring-of-might": {
    id: "ring-of-might",
    name: "\u041A\u043E\u043B\u044C\u0446\u043E \u043C\u043E\u0449\u0438",
    type: "accessory",
    slot: "accessory",
    attrBonus: { str: 2 },
    spritePath: "/sprites/items/scroll.png",
    description: "+2 \u043A \u0421\u0438\u043B\u0435. \u0423\u0441\u0438\u043B\u0438\u0432\u0430\u0435\u0442 \u0443\u0440\u043E\u043D \u0432 \u0431\u043B\u0438\u0436\u043D\u0435\u043C \u0431\u043E\u044E.",
    weight: 0
  },
  "amulet-of-focus": {
    id: "amulet-of-focus",
    name: "\u0410\u043C\u0443\u043B\u0435\u0442 \u0441\u043E\u0441\u0440\u0435\u0434\u043E\u0442\u043E\u0447\u0435\u043D\u0438\u044F",
    type: "accessory",
    slot: "accessory",
    spellPower: 2,
    spritePath: "/sprites/items/scroll.png",
    description: "+2 \u043A \u0441\u0438\u043B\u0435 \u0437\u0430\u043A\u043B\u0438\u043D\u0430\u043D\u0438\u0439. \u0414\u043B\u044F \u043C\u0430\u0433\u043E\u0432 \u0438 \u0436\u0440\u0435\u0446\u043E\u0432.",
    classes: ["mage", "cleric"],
    weight: 0
  },
  "cloak-of-evasion": {
    id: "cloak-of-evasion",
    name: "\u041F\u043B\u0430\u0449 \u0443\u043A\u043B\u043E\u043D\u0435\u043D\u0438\u044F",
    type: "accessory",
    slot: "accessory",
    attrBonus: { dex: 2 },
    spritePath: "/sprites/items/scroll.png",
    description: "+2 \u043A \u041B\u043E\u0432\u043A\u043E\u0441\u0442\u0438. \u0422\u043E\u0447\u043D\u043E\u0441\u0442\u044C, \u0443\u043A\u043B\u043E\u043D\u0435\u043D\u0438\u0435 \u0438 \u0438\u043D\u0438\u0446\u0438\u0430\u0442\u0438\u0432\u0430.",
    weight: 0
  },
  "amulet-of-vigor": {
    id: "amulet-of-vigor",
    name: "\u0410\u043C\u0443\u043B\u0435\u0442 \u0441\u0442\u043E\u0439\u043A\u043E\u0441\u0442\u0438",
    type: "accessory",
    slot: "accessory",
    attrBonus: { con: 2 },
    spritePath: "/sprites/items/scroll.png",
    description: "+2 \u043A \u0412\u044B\u043D\u043E\u0441\u043B\u0438\u0432\u043E\u0441\u0442\u0438. \u0411\u043E\u043B\u044C\u0448\u0435 HP \u0438 \u0444\u0438\u0437\u0438\u0447\u0435\u0441\u043A\u043E\u0433\u043E \u0441\u043E\u043F\u0440\u043E\u0442\u0438\u0432\u043B\u0435\u043D\u0438\u044F.",
    weight: 0
  },
  "circlet-of-intellect": {
    id: "circlet-of-intellect",
    name: "\u0412\u0435\u043D\u0435\u0446 \u0438\u043D\u0442\u0435\u043B\u043B\u0435\u043A\u0442\u0430",
    type: "accessory",
    slot: "accessory",
    attrBonus: { int: 2 },
    spritePath: "/sprites/items/scroll.png",
    description: "+2 \u043A \u0418\u043D\u0442\u0435\u043B\u043B\u0435\u043A\u0442\u0443. \u0411\u043E\u043B\u044C\u0448\u0435 \u043C\u0430\u043D\u044B \u0438 \u0441\u0438\u043B\u044B \u0437\u0430\u043A\u043B\u0438\u043D\u0430\u043D\u0438\u0439 \u043C\u0430\u0433\u0430.",
    classes: ["mage"],
    weight: 0
  },
  "pendant-of-faith": {
    id: "pendant-of-faith",
    name: "\u041F\u043E\u0434\u0432\u0435\u0441\u043A\u0430 \u0432\u0435\u0440\u044B",
    type: "accessory",
    slot: "accessory",
    attrBonus: { faith: 2 },
    spritePath: "/sprites/items/scroll.png",
    description: "+2 \u043A \u0412\u0435\u0440\u0435. \u0411\u043E\u043B\u044C\u0448\u0435 \u043C\u0430\u043D\u044B \u0438 \u0441\u0438\u043B\u044B \u0437\u0430\u043A\u043B\u0438\u043D\u0430\u043D\u0438\u0439 \u0436\u0440\u0435\u0446\u0430.",
    classes: ["cleric"],
    weight: 0
  },
  "potion-health": {
    id: "potion-health",
    name: "\u0417\u0435\u043B\u044C\u0435 \u0437\u0434\u043E\u0440\u043E\u0432\u044C\u044F",
    type: "consumable",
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
    spritePath: "/sprites/items/potion-mana.png",
    description: "\u0412\u043E\u0441\u0441\u0442\u0430\u043D\u0430\u0432\u043B\u0438\u0432\u0430\u0435\u0442 10 \u043C\u0430\u043D\u044B \u043E\u0434\u043D\u043E\u043C\u0443 \u0433\u0435\u0440\u043E\u044E.",
    stackable: true,
    consumeEffect: { kind: "heal-mana", amount: 10 },
    weight: 1
  },
  "elixir-revive": {
    id: "elixir-revive",
    name: "\u042D\u043B\u0438\u043A\u0441\u0438\u0440 \u0432\u043E\u0441\u043A\u0440\u0435\u0448\u0435\u043D\u0438\u044F",
    type: "consumable",
    spritePath: "/sprites/items/potion-health.png",
    // TODO: dedicated art
    description: "\u0412\u043E\u0437\u0432\u0440\u0430\u0449\u0430\u0435\u0442 \u0432 \u0441\u0442\u0440\u043E\u0439 \u0433\u0435\u0440\u043E\u044F \u0431\u0435\u0437 \u0441\u043E\u0437\u043D\u0430\u043D\u0438\u044F \u0441 20 HP. \u041D\u0435 \u043B\u0435\u0447\u0438\u0442 \u0437\u0434\u043E\u0440\u043E\u0432\u044B\u0445 \u2014 \u0442\u043E\u043B\u044C\u043A\u043E \u0432\u043E\u0441\u043A\u0440\u0435\u0448\u0430\u0435\u0442.",
    stackable: true,
    rarity: "rare",
    consumeEffect: { kind: "revive", amount: 20 },
    weight: 1
  },
  rations: {
    id: "rations",
    name: "\u041F\u043E\u0445\u043E\u0434\u043D\u044B\u0439 \u043F\u0430\u0451\u043A",
    type: "consumable",
    spritePath: "/sprites/items/potion-health.png",
    description: "\u0421\u0443\u0448\u0451\u043D\u043E\u0435 \u043C\u044F\u0441\u043E \u0438 \u043B\u0435\u043F\u0451\u0448\u043A\u0438. \u041D\u0443\u0436\u043D\u044B \u0434\u043B\u044F \u043F\u0440\u0438\u0432\u0430\u043B\u0430 \u0443 \u043A\u043E\u0441\u0442\u0440\u0430 (\u0432\u043E\u0441\u0441\u0442\u0430\u043D\u043E\u0432\u043B\u0435\u043D\u0438\u0435 + \u0441\u043E\u0445\u0440\u0430\u043D\u0435\u043D\u0438\u0435).",
    stackable: true,
    weight: 1
  },
  // --- Keys (misc) ---
  // TODO: dedicated key art. Reusing item sprites as placeholders for now.
  "silver-key": {
    id: "silver-key",
    name: "\u0421\u0435\u0440\u0435\u0431\u0440\u044F\u043D\u044B\u0439 \u043A\u043B\u044E\u0447",
    type: "misc",
    spritePath: "/sprites/items/potion-mana.png",
    description: "\u0423\u043D\u0438\u0432\u0435\u0440\u0441\u0430\u043B\u044C\u043D\u044B\u0439 \u043A\u043B\u044E\u0447 \u043E\u0442 \u0437\u0430\u043F\u0435\u0440\u0442\u044B\u0445 \u0434\u0432\u0435\u0440\u0435\u0439 \u043F\u043E\u0434\u0437\u0435\u043C\u0435\u043B\u044C\u044F. \u0420\u0430\u0441\u0445\u043E\u0434\u0443\u0435\u0442\u0441\u044F \u043F\u0440\u0438 \u0438\u0441\u043F\u043E\u043B\u044C\u0437\u043E\u0432\u0430\u043D\u0438\u0438.",
    stackable: true,
    weight: 0
  },
  "monster-door-key": {
    id: "monster-door-key",
    name: "\u041A\u043B\u044B\u043A-\u043A\u043B\u044E\u0447",
    type: "misc",
    spritePath: "/sprites/items/axe.png",
    description: "\u041A\u043E\u0441\u0442\u044F\u043D\u043E\u0439 \u043A\u043B\u044B\u043A \u043D\u0430 \u0446\u0435\u043F\u0438. \u041F\u043E\u0434\u0445\u043E\u0434\u0438\u0442 \u043B\u0438\u0448\u044C \u043A \u043E\u0434\u043D\u043E\u0439 \u0434\u0432\u0435\u0440\u0438 \u2014 \u0442\u043E\u0439, \u0447\u0442\u043E \u0441\u043A\u0430\u043B\u0438\u0442\u0441\u044F \u0432 \u0433\u043B\u0443\u0431\u0438\u043D\u0435.",
    stackable: false,
    weight: 0
  }
};
var SCROLL_ITEMS = Object.fromEntries(
  Object.keys(SPELLS).map((spellId) => {
    const sp = SPELLS[spellId];
    const id = `scroll-${spellId}`;
    return [id, {
      id,
      name: `\u0421\u0432\u0438\u0442\u043E\u043A: ${sp.name}`,
      type: "misc",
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
  skeleton: {
    type: "skeleton",
    name: "\u0421\u043A\u0435\u043B\u0435\u0442",
    hpMax: 22,
    damage: { n: 2, d: 4, bonus: 2 },
    defense: 2,
    dex: 8,
    accuracy: 4,
    vision: 9,
    moveEvery: 1,
    goldDrop: [4, 10],
    xpReward: 14,
    lootTable: [
      { itemId: "rations", count: 1, chance: 0.4 },
      { itemId: "potion-health", count: 1, chance: 0.25 },
      { itemId: "potion-mana", count: 1, chance: 0.12 },
      { itemId: "dagger", count: 1, chance: 0.08 },
      { itemId: "mace", count: 1, chance: 0.06 },
      { itemId: "leather-armor", count: 1, chance: 0.05 },
      { itemId: "oak-wand", count: 1, chance: 0.04 },
      { itemId: "silver-key", count: 1, chance: 0.06 },
      { itemId: "scroll-smite", count: 1, chance: 0.03 }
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
    damage: { n: 3, d: 6, bonus: 4 },
    defense: 7,
    dex: 8,
    accuracy: 5,
    vision: 10,
    moveEvery: 1,
    goldDrop: [40, 80],
    xpReward: 90,
    lootTable: [
      { itemId: "potion-health", count: 2, chance: 0.6 },
      { itemId: "iron-shield", count: 1, chance: 0.3 },
      { itemId: "warhammer", count: 1, chance: 0.18 },
      { itemId: "chainmail", count: 1, chance: 0.15 },
      { itemId: "amulet-of-vigor", count: 1, chance: 0.12 },
      { itemId: "archmage-staff", count: 1, chance: 0.08 },
      { itemId: "scroll-disintegrate", count: 1, chance: 0.1 },
      { itemId: "scroll-resurrection", count: 1, chance: 0.1 }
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
      { kind: "swing", chance: 0.35, heavy: true, telegraph: "\u0420\u0410\u0417\u041C\u0410\u0425" },
      { kind: "stun", chance: 0.23, heavy: true, telegraph: "\u041E\u0413\u041B\u0423\u0428\u0410\u042E\u0429\u0418\u0419 \u0423\u0414\u0410\u0420" }
    ]
  },
  necromancer: {
    type: "necromancer",
    name: "\u041D\u0435\u043A\u0440\u043E\u043C\u0430\u043D\u0442",
    hpMax: 84,
    damage: { n: 2, d: 6, bonus: 3 },
    defense: 4,
    dex: 12,
    accuracy: 6,
    vision: 9,
    moveEvery: 1,
    goldDrop: [30, 55],
    xpReward: 80,
    backRank: true,
    lootTable: [
      { itemId: "potion-mana", count: 1, chance: 0.45 },
      { itemId: "potion-health", count: 1, chance: 0.3 },
      { itemId: "oak-wand", count: 1, chance: 0.12 },
      { itemId: "scroll-venom-bolt", count: 1, chance: 0.18 },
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
      { kind: "summon", chance: 0.5, requires: "summon-space", heavy: true, telegraph: "\u041F\u0420\u0418\u0417\u042B\u0412" }
    ]
  },
  goblin: {
    type: "goblin",
    name: "\u0413\u043E\u0431\u043B\u0438\u043D",
    hpMax: 18,
    damage: { n: 1, d: 6, bonus: 1 },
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
      { itemId: "potion-health", count: 1, chance: 0.2 },
      { itemId: "kris-knife", count: 1, chance: 0.1 }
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
    damage: { n: 1, d: 4, bonus: 0 },
    defense: 0,
    dex: 14,
    accuracy: 3,
    vision: 6,
    moveEvery: 1,
    goldDrop: [1, 6],
    xpReward: 8,
    lootTable: [
      { itemId: "rations", count: 1, chance: 0.15 }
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
    sprite: "/sprites/bayun=cat=npc.png",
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
    spritePath: "/sprites/props/campfire.png",
    blocking: false,
    interactive: true
  },
  chest: {
    type: "chest",
    name: "\u0421\u0443\u043D\u0434\u0443\u043A",
    spritePath: "/sprites/props/chest-closed.png",
    spritePathOpen: "/sprites/props/chest-open.png",
    blocking: false,
    interactive: true
  },
  door: {
    type: "door",
    name: "\u0414\u0435\u0440\u0435\u0432\u044F\u043D\u043D\u0430\u044F \u0434\u0432\u0435\u0440\u044C",
    spritePath: "/sprites/props/door-wood-closed.png",
    blocking: false,
    interactive: true
  }
};

// src/data/dialogues.ts
var DIALOGUES = {
  bayun: {
    id: "bayun",
    entries: [
      // Necromancer dealt with → final payout.
      { cond: { flag: "necro-slain", questActive: "cat-bargain" }, node: "reward" },
      // Golem down, key not yet handed over → give the fang-key.
      { cond: { flag: "golem-slain", questActive: "cat-bargain", notFlag: "cat-gave-key" }, node: "give-key" },
      // Key given, necromancer still alive → nudge toward the bone door.
      { cond: { questActive: "cat-bargain", flag: "cat-gave-key" }, node: "remind-necro" },
      // Quest taken, golem still stomping → nudge toward the door.
      { cond: { questActive: "cat-bargain" }, node: "remind-golem" }
    ],
    start: "intro",
    nodes: {
      intro: {
        text: "\u041C\u0440\u0440\u0440\u0440\u2026 \u0436\u0438\u0432\u043E\u0435, \u0442\u0451\u043F\u043B\u043E\u0435. \u042F \u2014 \u0411\u0430\u044E\u043D, \u043A\u043E\u0442 \u044D\u0442\u0438\u0445 \u0437\u0430\u043B\u043E\u0432. \u0421\u043F\u0430\u043B \u0431\u044B \u0434\u0430 \u0432\u0438\u0434\u0435\u043B \u0441\u043D\u044B, \u043D\u043E \u0434\u0432\u0430 \u0433\u043E\u0440\u044F \u043D\u0435 \u0434\u0430\u044E\u0442: \u0436\u0435\u043B\u0435\u0437\u043D\u044B\u0439 \u0438\u0441\u0442\u0443\u043A\u0430\u043D \u0437\u0430 \u0434\u0432\u0435\u0440\u044C\u044E \u0442\u043E\u043F\u043E\u0447\u0435\u0442, \u0430 \u0432 \u0434\u0430\u043B\u044C\u043D\u0435\u043C \u0437\u0430\u043B\u0435, \u0437\u0430 \u043A\u043E\u0441\u0442\u044F\u043D\u043E\u0439 \u0441\u0442\u0432\u043E\u0440\u043A\u043E\u0439, \u0441\u043A\u0430\u043B\u0438\u0442\u0441\u044F \u0442\u043E\u0442, \u043A\u0442\u043E \u0431\u0443\u0434\u0438\u0442 \u043C\u0451\u0440\u0442\u0432\u044B\u0445. \u041F\u043E\u043C\u043E\u0436\u0435\u0448\u044C \u2014 \u043E\u0442\u043F\u043B\u0430\u0447\u0443\u0301.",
        options: [
          { text: "\u041A\u043E\u0441\u0442\u044F\u043D\u0430\u044F \u0441\u0442\u0432\u043E\u0440\u043A\u0430? \u041A\u0442\u043E \u0442\u0430\u043C?", to: "about-necro" },
          { text: "\u0410 \u0436\u0435\u043B\u0435\u0437\u043D\u044B\u0439?", to: "about-golem" },
          { text: "\u041A\u0442\u043E \u0442\u044B, \u043A\u043E\u0442?", to: "about-self" },
          { text: "(\u041E\u0442\u043E\u0439\u0442\u0438)", to: "end" }
        ]
      },
      "about-necro": {
        text: "\u041D\u0435\u043A\u0440\u043E\u043C\u0430\u043D\u0442. \u042D\u0442\u043E \u043E\u043D \u0442\u0440\u0435\u0432\u043E\u0436\u0438\u0442 \u043C\u043E\u0439 \u0441\u043E\u043D \u0438 \u043F\u043B\u043E\u0434\u0438\u0442 \u043A\u043E\u0441\u0442\u044F\u043A\u043E\u0432. \u0414\u0432\u0435\u0440\u044C \u043A \u043D\u0435\u043C\u0443 \u0437\u0430\u043F\u0435\u0440\u0442\u0430 \u043D\u0430 \u043A\u043B\u044B\u043A \u2014 \u0438 \u043A\u043B\u044B\u043A \u0442\u043E\u0442 \u0431\u0443\u0434\u0435\u0442 \u0443 \u043C\u0435\u043D\u044F, \u043A\u0430\u043A \u0443\u0439\u043C\u0451\u0448\u044C \u0436\u0435\u043B\u0435\u0437\u043D\u043E\u0433\u043E \u0441\u0442\u0440\u0430\u0436\u0430. \u0411\u0435\u0440\u0451\u0448\u044C\u0441\u044F \u0437\u0430 \u043E\u0431\u0430 \u0434\u0435\u043B\u0430?",
        options: [
          { text: "\u0411\u0435\u0440\u0443\u0441\u044C.", effects: [{ kind: "quest-start", quest: "cat-bargain" }], to: "accept" },
          { text: "\u041F\u043E\u0434\u0443\u043C\u0430\u044E.", to: "intro" }
        ]
      },
      "about-golem": {
        text: "\u0416\u0435\u043B\u0435\u0437\u043D\u044B\u0439 \u0433\u043E\u043B\u0435\u043C \u2014 \u0441\u0442\u0440\u0430\u0436. \u0421\u0435\u0440\u0434\u0446\u0435 \u0438\u0437 \u0436\u0435\u043B\u0435\u0437\u0430, \u043F\u043E\u0441\u0442\u0443\u043F\u044C \u043A\u0430\u043A \u0433\u0440\u043E\u043C. \u0421\u0432\u0430\u043B\u0438 \u0435\u0433\u043E \u0437\u0430 \u043E\u0431\u044B\u0447\u043D\u043E\u0439 \u0434\u0432\u0435\u0440\u044C\u044E \u2014 \u0438 \u044F \u043E\u0442\u0434\u0430\u043C \u0442\u0435\u0431\u0435 \u043A\u043B\u044B\u043A-\u043A\u043B\u044E\u0447 \u043E\u0442 \u043A\u043E\u0441\u0442\u044F\u043D\u043E\u0439 \u0434\u0432\u0435\u0440\u0438.",
        options: [{ text: "\u042F\u0441\u043D\u043E.", to: "intro" }]
      },
      "about-self": {
        text: "\u041A\u043E\u0442 \u0411\u0430\u044E\u043D. \u041F\u043E\u044E \u0441\u043D\u044B \u0442\u0435\u043C, \u043A\u0442\u043E \u0441\u043B\u0443\u0448\u0430\u0435\u0442, \u0438 \u0441\u043A\u0430\u0437\u043A\u0438 \u0442\u0435\u043C, \u043A\u0442\u043E \u043F\u043B\u0430\u0442\u0438\u0442. \u042F \u0431\u044B\u043B \u0437\u0434\u0435\u0441\u044C \u0435\u0449\u0451 \u0434\u043E \u044D\u0442\u043E\u0433\u043E \u043A\u0430\u043C\u043D\u044F\u2026 \u0438\u043B\u0438 \u043A\u0430\u043C\u0435\u043D\u044C \u0431\u044B\u043B \u043F\u0440\u0438 \u043C\u043D\u0435? \u041C\u0440\u0440, \u043D\u0435 \u0443\u043F\u043E\u043C\u043D\u044E.",
        options: [
          { text: "\u0412\u0435\u0440\u043D\u0451\u043C\u0441\u044F \u043A \u0434\u0435\u043B\u0443.", to: "intro" },
          { text: "(\u041E\u0442\u043E\u0439\u0442\u0438)", to: "end" }
        ]
      },
      accept: {
        text: "\u0421\u043F\u0435\u0440\u0432\u0430 \u0436\u0435\u043B\u0435\u0437\u043D\u044B\u0439 \u2014 \u0437\u0430 \u043E\u0431\u044B\u0447\u043D\u043E\u0439 \u0434\u0432\u0435\u0440\u044C\u044E. \u0421\u0432\u0430\u043B\u0438 \u0435\u0433\u043E \u0438 \u0432\u043E\u0437\u0432\u0440\u0430\u0449\u0430\u0439\u0441\u044F \u0437\u0430 \u043A\u043B\u044E\u0447\u043E\u043C. \u041A\u043E\u0442 \u043F\u043E\u0434\u043E\u0436\u0434\u0451\u0442.",
        options: [{ text: "\u0418\u0434\u0443.", to: "end" }]
      },
      "remind-golem": {
        text: "\u0416\u0435\u043B\u0435\u0437\u043D\u044B\u0439 \u0432\u0441\u0451 \u0442\u043E\u043F\u0447\u0435\u0442 \u0437\u0430 \u0434\u0432\u0435\u0440\u044C\u044E \u2014 \u0441\u043B\u044B\u0448\u0438\u0448\u044C \u044D\u0445\u043E? \u0421\u0432\u0430\u043B\u0438 \u0435\u0433\u043E, \u0438 \u043F\u043E\u043B\u0443\u0447\u0438\u0448\u044C \u043A\u043B\u044B\u043A-\u043A\u043B\u044E\u0447.",
        options: [
          { text: "\u0423\u0436\u0435 \u0438\u0434\u0443.", to: "end" },
          { text: "\u041D\u0430\u043F\u043E\u043C\u043D\u0438 \u043F\u0440\u043E \u0434\u0432\u0435\u0440\u044C.", to: "about-necro" }
        ]
      },
      "give-key": {
        text: "\u0421\u043B\u044B\u0448\u0443 \u2014 \u0436\u0435\u043B\u0435\u0437\u043D\u044B\u0439 \u0441\u043C\u043E\u043B\u043A. \u041A\u043E\u0442 \u0434\u0435\u0440\u0436\u0438\u0442 \u0441\u043B\u043E\u0432\u043E. \u0412\u043E\u0442 \u043A\u043B\u044B\u043A-\u043A\u043B\u044E\u0447: \u043A\u043E\u0441\u0442\u044F\u043D\u0430\u044F \u0434\u0432\u0435\u0440\u044C \u0432 \u0434\u0430\u043B\u044C\u043D\u0435\u043C \u0437\u0430\u043B\u0435 \u043E\u0442\u0432\u043E\u0440\u0438\u0442\u0441\u044F. \u0417\u0430 \u043D\u0435\u0439 \u2014 \u043D\u0435\u043A\u0440\u043E\u043C\u0430\u043D\u0442. \u041F\u043E\u043A\u043E\u043D\u0447\u0438 \u0441 \u043D\u0438\u043C.",
        options: [
          {
            text: "(\u0412\u0437\u044F\u0442\u044C \u043A\u043B\u044B\u043A-\u043A\u043B\u044E\u0447)",
            effects: [
              { kind: "give-item", item: "monster-door-key", count: 1 },
              { kind: "set-flag", flag: "cat-gave-key" },
              { kind: "quest-advance", quest: "cat-bargain" }
            ],
            to: "end"
          }
        ]
      },
      "remind-necro": {
        text: "\u041A\u043B\u044B\u043A \u0443 \u0442\u0435\u0431\u044F. \u041A\u043E\u0441\u0442\u044F\u043D\u0430\u044F \u0434\u0432\u0435\u0440\u044C \u0432 \u0434\u0430\u043B\u044C\u043D\u0435\u043C \u0437\u0430\u043B\u0435 \u0436\u0434\u0451\u0442. \u0411\u0435\u0437 \u043D\u0435\u043A\u0440\u043E\u043C\u0430\u043D\u0442\u0430 \u043D\u0435 \u0431\u0443\u0434\u0435\u0442 \u043C\u043D\u0435 \u0441\u043D\u0430.",
        options: [{ text: "\u0418\u0434\u0443.", to: "end" }]
      },
      reward: {
        text: "\u0422\u0438\u0445\u043E\u2026 \u043F\u043E-\u043D\u0430\u0441\u0442\u043E\u044F\u0449\u0435\u043C\u0443 \u0442\u0438\u0445\u043E. \u041D\u0438 \u0436\u0435\u043B\u0435\u0437\u043D\u043E\u0439 \u043F\u043E\u0441\u0442\u0443\u043F\u0438, \u043D\u0438 \u043C\u0451\u0440\u0442\u0432\u044B\u0445 \u0433\u043E\u043B\u043E\u0441\u043E\u0432. \u0422\u044B \u0432\u0435\u0440\u043D\u0443\u043B \u043C\u043D\u0435 \u0441\u043E\u043D, \u0438\u0441\u043A\u0430\u0442\u0435\u043B\u044C. \u041A\u043E\u0442 \u043D\u0435 \u0437\u0430\u0431\u044B\u0432\u0430\u0435\u0442 \u0434\u043E\u0431\u0440\u043E\u0442\u044B \u2014 \u043F\u0440\u0438\u043C\u0438, \u0438 \u0441\u0442\u0443\u043F\u0430\u0439 \u0441 \u043C\u0438\u0440\u043E\u043C.",
        options: [
          {
            text: "\u0420\u0430\u0434 \u0431\u044B\u043B \u043F\u043E\u043C\u043E\u0447\u044C.",
            effects: [{ kind: "quest-complete", quest: "cat-bargain" }, { kind: "leave" }],
            to: "end"
          }
        ]
      }
    }
  }
};

// src/data/quests.ts
var QUESTS = {
  "cat-bargain": {
    id: "cat-bargain",
    type: "main",
    title: "\u041A\u043E\u0448\u0430\u0447\u0438\u0439 \u0443\u0433\u043E\u0432\u043E\u0440",
    summary: "\u041A\u043E\u0442 \u0411\u0430\u044E\u043D \u043E\u0431\u0435\u0449\u0430\u0435\u0442 \u043F\u043E\u043A\u043E\u0439 \u0438 \u0442\u0430\u0439\u043D\u044B, \u0435\u0441\u043B\u0438 \u0438\u0437\u0431\u0430\u0432\u0438\u0442\u044C \u0437\u0430\u043B\u044B \u043E\u0442 \u0434\u0432\u0443\u0445 \u0431\u0435\u0434: \u0436\u0435\u043B\u0435\u0437\u043D\u043E\u0433\u043E \u0441\u0442\u0440\u0430\u0436\u0430 \u0437\u0430 \u0434\u0432\u0435\u0440\u044C\u044E \u0438 \u0442\u043E\u0433\u043E, \u043A\u0442\u043E \u0431\u0443\u0434\u0438\u0442 \u043C\u0451\u0440\u0442\u0432\u044B\u0445 \u0437\u0430 \u043A\u043E\u0441\u0442\u044F\u043D\u043E\u0439 \u0441\u0442\u0432\u043E\u0440\u043A\u043E\u0439. \u0421\u043F\u0435\u0440\u0432\u0430 \u2014 \u0433\u043E\u043B\u0435\u043C; \u0437\u0430 \u043D\u0435\u0433\u043E \u043A\u043E\u0442 \u043E\u0442\u0434\u0430\u0441\u0442 \u043A\u043B\u044B\u043A-\u043A\u043B\u044E\u0447.",
    stages: [
      {
        objective: "\u041E\u0434\u043E\u043B\u0435\u0439\u0442\u0435 \u0416\u0435\u043B\u0435\u0437\u043D\u043E\u0433\u043E \u0413\u043E\u043B\u0435\u043C\u0430 \u0437\u0430 \u043E\u0431\u044B\u0447\u043D\u043E\u0439 \u0434\u0432\u0435\u0440\u044C\u044E \u0438 \u0432\u0435\u0440\u043D\u0438\u0442\u0435\u0441\u044C \u043A \u0411\u0430\u044E\u043D\u0443 \u0437\u0430 \u043A\u043B\u044E\u0447\u043E\u043C."
      },
      {
        objective: "\u041E\u0442\u043A\u0440\u043E\u0439\u0442\u0435 \u043A\u043B\u044B\u043A-\u0434\u0432\u0435\u0440\u044C \u0438 \u043E\u0434\u043E\u043B\u0435\u0439\u0442\u0435 \u043D\u0435\u043A\u0440\u043E\u043C\u0430\u043D\u0442\u0430 \u0432 \u0434\u0430\u043B\u044C\u043D\u0435\u043C \u0437\u0430\u043B\u0435.",
        lore: "\u041A\u043B\u044B\u043A-\u043A\u043B\u044E\u0447 \u0445\u043E\u043B\u043E\u0434\u0438\u0442 \u043B\u0430\u0434\u043E\u043D\u044C. \u0417\u0430 \u043A\u043E\u0441\u0442\u044F\u043D\u043E\u0439 \u0434\u0432\u0435\u0440\u044C\u044E \u043A\u0442\u043E-\u0442\u043E \u043F\u043E\u0451\u0442 \u043C\u0451\u0440\u0442\u0432\u044B\u043C \u043A\u043E\u043B\u044B\u0431\u0435\u043B\u044C\u043D\u0443\u044E."
      }
    ],
    reward: { gold: 70, xp: 55, items: [{ itemId: "potion-health", count: 2 }] },
    completionLore: "\u0411\u0430\u044E\u043D \u0436\u043C\u0443\u0440\u0438\u0442\u0441\u044F \u0438 \u0441\u0432\u043E\u0440\u0430\u0447\u0438\u0432\u0430\u0435\u0442\u0441\u044F \u043A\u043B\u0443\u0431\u043A\u043E\u043C. \u041D\u0438 \u0436\u0435\u043B\u0435\u0437\u043D\u043E\u0439 \u043F\u043E\u0441\u0442\u0443\u043F\u0438, \u043D\u0438 \u043C\u0451\u0440\u0442\u0432\u044B\u0445 \u0433\u043E\u043B\u043E\u0441\u043E\u0432 \u2014 \u0432\u043F\u0435\u0440\u0432\u044B\u0435 \u0437\u0430 \u0432\u0435\u043A\u0430 \u0432 \u0435\u0433\u043E \u0437\u0430\u043B\u0430\u0445 \u0442\u0438\u0448\u0438\u043D\u0430."
  },
  "hidden-cache": {
    id: "hidden-cache",
    type: "side",
    title: "\u041B\u043E\u0432\u0443\u0448\u0435\u0447\u043D\u044B\u0439 \u0442\u0430\u0439\u043D\u0438\u043A",
    summary: "\u041F\u0440\u0435\u0436\u043D\u0438\u0439 \u0438\u0441\u043A\u0430\u0442\u0435\u043B\u044C \u043D\u0435 \u0432\u0435\u0440\u043D\u0443\u043B\u0441\u044F \u0438\u0437 \u044D\u0442\u0438\u0445 \u0437\u0430\u043B\u043E\u0432, \u043D\u043E \u043C\u043E\u043B\u0432\u0430 \u0445\u0440\u0430\u043D\u0438\u0442 \u0441\u043B\u0443\u0445 \u043E \u0435\u0433\u043E \u0442\u0430\u0439\u043D\u0438\u043A\u0435 \u2014 \u0437\u0430\u043F\u0435\u0440\u0442\u043E\u043C \u0438 \u0441 \u043B\u043E\u0432\u0443\u0448\u043A\u043E\u0439. \u041D\u0430\u0439\u0434\u0438\u0442\u0435 \u0435\u0433\u043E \u0438 \u0432\u0441\u043A\u0440\u043E\u0439\u0442\u0435.",
    stages: [{ objective: "\u041D\u0430\u0439\u0434\u0438\u0442\u0435 \u0438 \u0432\u0441\u043A\u0440\u043E\u0439\u0442\u0435 \u0441\u0443\u043D\u0434\u0443\u043A \u0441 \u043B\u043E\u0432\u0443\u0448\u043A\u043E\u0439." }],
    reward: { gold: 40 },
    completionLore: "\u0421\u0440\u0435\u0434\u0438 \u0434\u043E\u0431\u044B\u0447\u0438 \u2014 \u0438\u0441\u0442\u043B\u0435\u0432\u0448\u0438\u0439 \u0434\u043D\u0435\u0432\u043D\u0438\u043A. \u041F\u043E\u0441\u043B\u0435\u0434\u043D\u044F\u044F \u0437\u0430\u043F\u0438\u0441\u044C \u043E\u0431\u0440\u044B\u0432\u0430\u0435\u0442\u0441\u044F \u043D\u0430 \u043F\u043E\u043B\u0443\u0441\u043B\u043E\u0432\u0435: \xAB\u2026\u043E\u043D\u043E \u0441\u043B\u044B\u0448\u0438\u0442 \u0448\u0430\u0433\u0438\xBB."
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
