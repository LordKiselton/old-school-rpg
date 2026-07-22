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
      { cond: { flag: 'crimson-slain', questActive: 'cat-bargain' }, node: 'reward' },
      { cond: { flag: 'crimson-slain', questCompleted: 'cat-bargain' }, node: 'after-demo' },
      {
        cond: { flag: 'minotaur-slain', questActive: 'cat-bargain', notFlag: 'cat-gave-key', hasItem: 'minotaur-horn' },
        node: 'give-key',
      },
      { cond: { questActive: 'cat-bargain', flag: 'cat-gave-key' }, node: 'remind-crimson' },
      { cond: { questActive: 'cat-bargain' }, node: 'hub' },
      { cond: { questCompleted: 'cat-bargain' }, node: 'after-demo' },
    ],
    start: 'intro',
    nodes: {
      intro: {
        text:
          'Мрр. Живые… редкость. Я Баюн. Колдун сбросил вас вниз, как и прочих. Выхода сверху нет — только через Чертог Маски. Дверь туда на мой ключ. Ключ — за рог минотавра из Ямы. Берётесь?',
        options: [
          {
            text: 'Берусь.',
            effects: [{ kind: 'quest-start', quest: 'cat-bargain' }],
            to: 'accept',
          },
          { text: 'Что ещё знаешь?', to: 'sides-menu' },
          { text: 'Кто ты?', to: 'about-self' },
          { text: '(Отойти)', to: 'end' },
        ],
      },
      accept: {
        text:
          'Сырой Склон ведёт к Яме. Свали минотавра, принеси рог — получишь ключ. Перед Ямой и перед Чертогом есть костры: грейтесь с умом.',
        options: [
          { text: 'Что ещё знаешь?', to: 'sides-menu' },
          { text: 'Иду.', to: 'end' },
        ],
      },
      hub: {
        text: 'Ну? Рог ещё не пахнет камнем. Или хочешь слухов?',
        options: [
          { text: 'Напомни про Яму.', to: 'remind-horn' },
          { text: 'Что ещё знаешь?', to: 'sides-menu' },
          { text: '(Отойти)', to: 'end' },
        ],
      },
      'remind-horn': {
        text: 'Сырой Склон — вниз по развилке. Тролль, потом костёр, потом дверь в Яму. Рог — мне.',
        options: [
          { text: 'Что ещё знаешь?', to: 'sides-menu' },
          { text: 'Иду.', to: 'end' },
        ],
      },
      'sides-menu': {
        text: 'Чешуя полна чужих дел. Слушай.',
        options: [
          {
            text: 'Про тайник искателя.',
            cond: { questInactive: 'hidden-cache' },
            once: true,
            to: 'side-cache',
          },
          {
            text: 'Про Тихую Нишу.',
            cond: { questInactive: 'quiet-niche' },
            once: true,
            to: 'side-niche',
          },
          {
            text: 'Про тайник.',
            cond: { questActive: 'hidden-cache' },
            to: 'side-cache-remind',
          },
          {
            text: 'Про нишу.',
            cond: { questActive: 'quiet-niche' },
            to: 'side-niche-remind',
          },
          {
            text: 'Про тайник.',
            cond: { questCompleted: 'hidden-cache' },
            to: 'side-cache-done',
          },
          {
            text: 'Про нишу.',
            cond: { questCompleted: 'quiet-niche' },
            to: 'side-niche-done',
          },
          {
            text: 'Берусь за уговор.',
            cond: { questInactive: 'cat-bargain' },
            effects: [{ kind: 'quest-start', quest: 'cat-bargain' }],
            to: 'accept',
          },
          { text: 'Хватит.', to: 'end' },
        ],
      },
      'side-cache': {
        text:
          'В Залах Чешуи сундук погибшего. Замок злой, ловушка злее. Вскроете — добыча ваша.',
        options: [
          {
            text: 'Запомню.',
            effects: [{ kind: 'quest-start', quest: 'hidden-cache' }],
            to: 'sides-menu',
          },
          { text: 'Не сейчас.', to: 'sides-menu' },
        ],
      },
      'side-cache-remind': {
        text: 'Сундук всё ещё в Чешуе. Зубастый. Не торопись с отмычкой.',
        options: [{ text: 'Ясно.', to: 'sides-menu' }],
      },
      'side-cache-done': {
        text: 'Тайник пуст. Хорошо: меньше чужих костей под ногами.',
        options: [{ text: 'Ага.', to: 'sides-menu' }],
      },
      'side-niche': {
        text:
          'Ещё в Чешуе — Тихая Ниша. Там шепчет она. Не царапайте понемногу — она этим сыта. Бейте наверняка.',
        options: [
          {
            text: 'Запомню.',
            effects: [{ kind: 'quest-start', quest: 'quiet-niche' }],
            to: 'sides-menu',
          },
          { text: 'Не сейчас.', to: 'sides-menu' },
        ],
      },
      'side-niche-remind': {
        text: 'Ниша ждёт. Шёпот не для слабых ударов.',
        options: [{ text: 'Иду.', to: 'sides-menu' }],
      },
      'side-niche-done': {
        text: 'Тишина. Редко так бывает в Чешуе.',
        options: [{ text: 'Да.', to: 'sides-menu' }],
      },
      'about-self': {
        text: 'Кот Баюн. Сплю в щелях камня. Знаю двери, костры и тех, кто не вышел.',
        options: [
          { text: 'К делу.', to: 'intro' },
          { text: '(Отойти)', to: 'end' },
        ],
      },
      'give-key': {
        text:
          'Рог пахнет камнем и кровью. Кот держит слово. Ключ от Чертога — ваш. Перед дверью костёр: последний тёплый свет.',
        options: [
          {
            text: '(Отдать рог, взять ключ)',
            effects: [
              { kind: 'take-item', item: 'minotaur-horn', count: 1 },
              { kind: 'give-item', item: 'monster-door-key', count: 1 },
              { kind: 'set-flag', flag: 'cat-gave-key' },
              { kind: 'quest-advance', quest: 'cat-bargain', stage: 2 },
            ],
            to: 'end',
          },
        ],
      },
      'remind-crimson': {
        text: 'Ключ у вас. Чертог Маски — за клыкастой дверью у последнего костра. Стража, потом он.',
        options: [
          { text: 'Что ещё знаешь?', to: 'sides-menu' },
          { text: 'Иду.', to: 'end' },
        ],
      },
      reward: {
        text:
          'Маска пала. Выхода всё ещё нет — ярус ниже спит. Но вы первые за век, кто дошёл так далеко. Возьмите плату. Отдыхайте.',
        options: [
          {
            text: 'Спасибо, кот.',
            effects: [
              { kind: 'quest-complete', quest: 'cat-bargain' },
              { kind: 'set-flag', flag: 'demo-won' },
            ],
            to: 'demo-win',
          },
        ],
      },
      'demo-win': {
        speaker: 'narration',
        text: 'Демо пройдено. Нижний ярус — скоро.',
        options: [{ text: '(Кивнуть)', to: 'end' }],
      },
      'after-demo': {
        text: 'Спите у костра. Нижний ярус ещё не зовёт — но уже шевелится во сне.',
        options: [
          { text: 'Что ещё знаешь?', to: 'sides-menu' },
          { text: '(Отойти)', to: 'end' },
        ],
      },
    },
  },
};
