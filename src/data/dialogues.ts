/**
 * Branching dialogue data + helpers. A dialogue is a graph of nodes; each node
 * is an NPC line plus player options. Options can be gated by world state
 * (`cond`), fire `effects` (quests / items / flags / turn hostile / leave), and
 * — laid in for Phase 2 — carry a Disco-style skill `check`.
 */
import type { ItemId } from './items';
import type { Attribute } from './classes';
import type { QuestProgress } from './quests';

export type DialogueSpeaker = 'npc' | 'narration';

/** All listed conditions must hold (AND) for the option/entry to apply. */
export interface DialogueCond {
  questActive?: string;
  questCompleted?: string;
  questInactive?: string;
  flag?: string;
  notFlag?: string;
  hasItem?: ItemId;
}

export interface DialogueEffect {
  kind:
    | 'quest-start' | 'quest-advance' | 'quest-complete' | 'quest-fail'
    | 'give-item' | 'take-item' | 'set-flag'
    | 'go-hostile' | 'leave' | 'open-trade';
  quest?: string;
  stage?: number;
  item?: ItemId;
  count?: number;
  flag?: string;
}

/** Disco-style skill check (data laid in now; resolution UI lands in Phase 2). */
export interface DialogueCheck {
  attr: Attribute;
  dc: number;
  success: string;
  fail: string;
  /** White check (retry after growth) vs red (one-shot). */
  retryable?: boolean;
}

export interface DialogueOption {
  text: string;
  /** Next node id, or 'end' to close the conversation. */
  to?: string | 'end';
  cond?: DialogueCond;
  effects?: DialogueEffect[];
  check?: DialogueCheck;
  /** Hidden after being picked once (exhausted topic). */
  once?: boolean;
}

export interface DialogueNode {
  speaker?: DialogueSpeaker;
  text: string;
  onEnter?: DialogueEffect[];
  options: DialogueOption[];
}

export interface Dialogue {
  id: string;
  /** Pick the opening node by world state; first matching wins, else `start`. */
  entries?: { cond?: DialogueCond; node: string }[];
  start: string;
  nodes: Record<string, DialogueNode>;
}

export interface CondContext {
  quests: Record<string, QuestProgress>;
  flags: Set<string>;
  hasItem: (id: ItemId) => boolean;
}

export function condMet(cond: DialogueCond | undefined, ctx: CondContext): boolean {
  if (!cond) return true;
  if (cond.questActive && ctx.quests[cond.questActive]?.status !== 'active') return false;
  if (cond.questCompleted && ctx.quests[cond.questCompleted]?.status !== 'completed') return false;
  if (cond.questInactive) {
    const st = ctx.quests[cond.questInactive]?.status;
    if (st && st !== 'inactive') return false;
  }
  if (cond.flag && !ctx.flags.has(cond.flag)) return false;
  if (cond.notFlag && ctx.flags.has(cond.notFlag)) return false;
  if (cond.hasItem && !ctx.hasItem(cond.hasItem)) return false;
  return true;
}

export const DIALOGUES: Record<string, Dialogue> = {
  bayun: {
    id: 'bayun',
    entries: [
      // Necromancer dealt with → final payout.
      { cond: { flag: 'necro-slain', questActive: 'cat-bargain' }, node: 'reward' },
      // Golem down, key not yet handed over → give the fang-key.
      { cond: { flag: 'golem-slain', questActive: 'cat-bargain', notFlag: 'cat-gave-key' }, node: 'give-key' },
      // Key given, necromancer still alive → nudge toward the bone door.
      { cond: { questActive: 'cat-bargain', flag: 'cat-gave-key' }, node: 'remind-necro' },
      // Quest taken, golem still stomping → nudge toward the door.
      { cond: { questActive: 'cat-bargain' }, node: 'remind-golem' },
    ],
    start: 'intro',
    nodes: {
      intro: {
        text:
          'Мрррр… живое, тёплое. Я — Баюн, кот этих залов. Спал бы да видел сны, но два горя не дают: железный истукан за дверью топочет, а в дальнем зале, за костяной створкой, скалится тот, кто будит мёртвых. Поможешь — отплачу́.',
        options: [
          { text: 'Костяная створка? Кто там?', to: 'about-necro' },
          { text: 'А железный?', to: 'about-golem' },
          { text: 'Кто ты, кот?', to: 'about-self' },
          { text: '(Отойти)', to: 'end' },
        ],
      },
      'about-necro': {
        text:
          'Некромант. Это он тревожит мой сон и плодит костяков. Дверь к нему заперта на клык — и клык тот будет у меня, как уймёшь железного стража. Берёшься за оба дела?',
        options: [
          { text: 'Берусь.', effects: [{ kind: 'quest-start', quest: 'cat-bargain' }], to: 'accept' },
          { text: 'Подумаю.', to: 'intro' },
        ],
      },
      'about-golem': {
        text:
          'Железный голем — страж. Сердце из железа, поступь как гром. Свали его за обычной дверью — и я отдам тебе клык-ключ от костяной двери.',
        options: [{ text: 'Ясно.', to: 'intro' }],
      },
      'about-self': {
        text:
          'Кот Баюн. Пою сны тем, кто слушает, и сказки тем, кто платит. Я был здесь ещё до этого камня… или камень был при мне? Мрр, не упомню.',
        options: [
          { text: 'Вернёмся к делу.', to: 'intro' },
          { text: '(Отойти)', to: 'end' },
        ],
      },
      accept: {
        text: 'Сперва железный — за обычной дверью. Свали его и возвращайся за ключом. Кот подождёт.',
        options: [{ text: 'Иду.', to: 'end' }],
      },
      'remind-golem': {
        text: 'Железный всё топчет за дверью — слышишь эхо? Свали его, и получишь клык-ключ.',
        options: [
          { text: 'Уже иду.', to: 'end' },
          { text: 'Напомни про дверь.', to: 'about-necro' },
        ],
      },
      'give-key': {
        text:
          'Слышу — железный смолк. Кот держит слово. Вот клык-ключ: костяная дверь в дальнем зале отворится. За ней — некромант. Покончи с ним.',
        options: [
          {
            text: '(Взять клык-ключ)',
            effects: [
              { kind: 'give-item', item: 'monster-door-key', count: 1 },
              { kind: 'set-flag', flag: 'cat-gave-key' },
              { kind: 'quest-advance', quest: 'cat-bargain' },
            ],
            to: 'end',
          },
        ],
      },
      'remind-necro': {
        text: 'Клык у тебя. Костяная дверь в дальнем зале ждёт. Без некроманта не будет мне сна.',
        options: [{ text: 'Иду.', to: 'end' }],
      },
      reward: {
        text:
          'Тихо… по-настоящему тихо. Ни железной поступи, ни мёртвых голосов. Ты вернул мне сон, искатель. Кот не забывает доброты — прими, и ступай с миром.',
        options: [
          {
            text: 'Рад был помочь.',
            effects: [{ kind: 'quest-complete', quest: 'cat-bargain' }, { kind: 'leave' }],
            to: 'end',
          },
        ],
      },
    },
  },
};
