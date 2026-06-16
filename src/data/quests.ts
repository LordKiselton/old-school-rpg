import type { ItemId } from './items';

export type QuestType = 'main' | 'side';
export type QuestStatus = 'inactive' | 'active' | 'completed' | 'failed';

/** Runtime progress for one quest. */
export interface QuestProgress {
  status: QuestStatus;
  stageIdx: number;
}

export interface QuestStage {
  /** Current-objective line shown in the journal. */
  objective: string;
  /** Optional lore revealed when this stage becomes active. */
  lore?: string;
}

export interface QuestReward {
  gold?: number;
  xp?: number;
  items?: { itemId: ItemId; count: number }[];
}

export interface QuestDef {
  id: string;
  type: QuestType;
  title: string;
  /** Lore intro shown when the quest is taken. */
  summary: string;
  stages: QuestStage[];
  reward?: QuestReward;
  /** Lore payoff shown on completion. */
  completionLore?: string;
}

export const QUESTS: Record<string, QuestDef> = {
  'cat-bargain': {
    id: 'cat-bargain',
    type: 'main',
    title: 'Кошачий уговор',
    summary:
      'Кот Баюн обещает покой и тайны, если избавить залы от двух бед: железного стража за дверью и того, кто будит мёртвых за костяной створкой. Сперва — голем; за него кот отдаст клык-ключ.',
    stages: [
      {
        objective: 'Одолейте Железного Голема за обычной дверью и вернитесь к Баюну за ключом.',
      },
      {
        objective: 'Откройте клык-дверь и одолейте некроманта в дальнем зале.',
        lore: 'Клык-ключ холодит ладонь. За костяной дверью кто-то поёт мёртвым колыбельную.',
      },
    ],
    reward: { gold: 70, xp: 55, items: [{ itemId: 'potion-health', count: 2 }] },
    completionLore:
      'Баюн жмурится и сворачивается клубком. Ни железной поступи, ни мёртвых голосов — впервые за века в его залах тишина.',
  },
  'hidden-cache': {
    id: 'hidden-cache',
    type: 'side',
    title: 'Ловушечный тайник',
    summary:
      'Прежний искатель не вернулся из этих залов, но молва хранит слух о его тайнике — запертом и с ловушкой. Найдите его и вскройте.',
    stages: [{ objective: 'Найдите и вскройте сундук с ловушкой.' }],
    reward: { gold: 40 },
    completionLore:
      'Среди добычи — истлевший дневник. Последняя запись обрывается на полуслове: «…оно слышит шаги».',
  },
};
