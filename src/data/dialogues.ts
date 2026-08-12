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
      { cond: { questActive: 'echo-in-halls' }, node: 'stranger-found' },
      { cond: { flag: 'met-bayun', questInactive: 'cat-bargain' }, node: 'bargain-pitch' },
    ],
    start: 'bargain-pitch',
    nodes: {
      'stranger-found': {
        text:
          'Мрр. Живые. В этих залах это почти нарушение этикета… Вы спустились, вернее вас сбросили. ' +
          'Я — Баюн. Знаю такие байки, что даже эти стены стараются их забыть. Вы ищете выход, и Баюн ' +
          'тоже. Но сначала отдохните. Возьмите это: пригодится в пути.',
        options: [
          {
            text: 'Кто ты и что здесь происходит?',
            to: 'stranger-lore',
          },
          {
            text: 'Спасибо. Что дальше?',
            effects: [
              { kind: 'quest-complete', quest: 'echo-in-halls' },
              { kind: 'set-flag', flag: 'met-bayun' },
            ],
            to: 'bargain-pitch',
          },
        ],
      },
      'stranger-lore': {
        text:
          'Кот, который все помнит. Старый кот.. Башня всегда была обитаема. Колдун наверху не любит ' +
          'суету и гостей. Он «наводит порядок» — сбрасывает неугодных вниз. Вы не первые здесь. Но ' +
          'редкие доходят до меня... Остальные… останки в катакомбах расскажут больше, чем я.',
        options: [
          {
            text: 'Понял. Что дальше?',
            effects: [
              { kind: 'quest-complete', quest: 'echo-in-halls' },
              { kind: 'set-flag', flag: 'met-bayun' },
            ],
            to: 'bargain-pitch',
          },
        ],
      },
      'bargain-pitch': {
        text:
          'Есть дверь в Чертог Колдуна. Ключ кот даст. Но не даром. В северных казематах есть Яма; ' +
          'там Минотавр. Принесите его рог и путь откроется. На юге Залы Чешуйчатых. Исследуйте их ' +
          'в поисках добычи.',
        options: [
          {
            text: 'Берусь.',
            effects: [{ kind: 'quest-start', quest: 'cat-bargain' }],
            to: 'accept',
          },
          { text: 'Что у тебя продаётся?', effects: [{ kind: 'open-trade' }], to: 'end' },
          { text: 'Что ты ещё знаешь, Кот?', to: 'sides-menu' },
          { text: 'Кто ты?', to: 'about-self' },
          { text: '(Отойти)', to: 'end' },
        ],
      },
      accept: {
        text:
          'Северная дверь ведет в Казематы, там есть Яма. Одолейте Минотавра и принесите коту его рог. ' +
          'На юге Залы Чешуйчатых: там тайник и Тихая Ниша.',
        options: [
          { text: 'Что ты ещё знаешь, Кот?', to: 'sides-menu' },
          { text: 'Торговать.', effects: [{ kind: 'open-trade' }], to: 'end' },
          { text: 'Иду.', to: 'end' },
        ],
      },
      hub: {
        text: 'Ну? Рога у вас пока нет. Или хотите послушать байки?',
        options: [
          { text: 'Напомни про Яму.', to: 'remind-horn' },
          { text: 'Что ты ещё знаешь, Кот?', to: 'sides-menu' },
          { text: 'Торговать.', effects: [{ kind: 'open-trade' }], to: 'end' },
          { text: '(Отойти)', to: 'end' },
        ],
      },
      'remind-horn': {
        text:
          'Идите на север в казематы, там найдите Яму. Минотавр, его рог, потом обратно к коту. ' +
          'На юге Залы Чешуйчатых, там вас ждет добыча.',
        options: [
          { text: 'Что ты ещё знаешь, Кот?', to: 'sides-menu' },
          { text: 'Торговать.', effects: [{ kind: 'open-trade' }], to: 'end' },
          { text: 'Иду.', to: 'end' },
        ],
      },
      'sides-menu': {
        text: 'Это место полно тайн. Слушайте.',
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
          'В Залах Чешуйчатых есть сундук. Замок с ловушкой. Обезвредьте и добыча ваша.',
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
        text: 'Сундук всё ещё в Залах Чешуйчатых. Опасный.',
        options: [{ text: 'Ясно.', to: 'sides-menu' }],
      },
      'side-cache-done': {
        text: 'Тайник пуст. Хорошо: больше сундук никого не убьет.',
        options: [{ text: 'Ага.', to: 'sides-menu' }],
      },
      'side-niche': {
        text:
          'Ещё в Залах Чешуйчатых есть Тихая Ниша. Там шепчет она. Бейте наверняка, она питается кровью.',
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
        text: 'Ниша ждёт.',
        options: [{ text: 'Иду.', to: 'sides-menu' }],
      },
      'side-niche-done': {
        text: 'Тишина. Редко так бывает в Залах Чешуйчатых.',
        options: [{ text: 'Да.', to: 'sides-menu' }],
      },
      'about-self': {
        text:
          'Кот Баюн. Помню байки, имена и обещания.',
        options: [
          { text: 'К делу.', to: 'bargain-pitch' },
          { text: '(Отойти)', to: 'end' },
        ],
      },
      'give-key': {
        text:
          'Рог у вас. Кот держит слово. Ключ от Чертога Колдуна ваш. Перед дверью костёр, отдохните хорошо.',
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
        text: 'Ключ у вас. Чертог Колдуна за клыкастой дверью на востоке.',
        options: [
          { text: 'Что ты ещё знаешь, Кот?', to: 'sides-menu' },
          { text: 'Торговать.', effects: [{ kind: 'open-trade' }], to: 'end' },
          { text: 'Иду.', to: 'end' },
        ],
      },
      reward: {
        text:
          'Багровый Колдун пал. Это еще не все. Но вы первые, кто дошёл так далеко. Возьмите плату. Отдыхайте.',
        options: [
          {
            text: 'Спасибо, Кот.',
            effects: [{ kind: 'quest-complete', quest: 'cat-bargain' }],
            to: 'after-demo',
          },
        ],
      },
      'after-demo': {
        text: 'Спите у костра. Дальше путь уходит в нижние пределы башни.',
        options: [
          { text: 'Что ты ещё знаешь, Кот?', to: 'sides-menu' },
          { text: 'Торговать.', effects: [{ kind: 'open-trade' }], to: 'end' },
          { text: '(Отойти)', to: 'end' },
        ],
      },
    },
  },
};
