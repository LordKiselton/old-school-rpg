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
  'iron-heart': {
    id: 'iron-heart',
    type: 'main',
    title: 'Железное сердце',
    summary:
      'В глубине подземелья бьётся Железное Сердце — артефакт, что оживил голема-стража и держит эти залы в плену. Спуститесь во тьму и оборвите его власть.',
    stages: [
      { objective: 'Спуститесь в подземелье и отыщите его стража.' },
      {
        objective: 'Уничтожьте Железного Голема.',
        lore: 'Залы дрожат от тяжёлой поступи. Страж пробудился — назад пути нет.',
      },
    ],
    reward: { gold: 80, xp: 40 },
    completionLore:
      'Голем оседает грудой остывающего металла. Железное Сердце смолкает — подземелье наконец спит.',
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
