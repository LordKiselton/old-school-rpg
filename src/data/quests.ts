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
    title: 'Уговор с котом',
    summary:
      'Баюн обещает ключ к Чертогу Колдуна Маски за рог минотавра из Ямы.',
    stages: [
      {
        objective: 'Добудьте рог минотавра в Яме Минотавра.',
      },
      {
        objective: 'Вернитесь к Баюну за ключом.',
        lore: 'Рог холодит ладонь. Кот ждёт.',
      },
      {
        objective: 'Откройте Чертог Колдуна Маски и свергните Багрового колдуна.',
        lore: 'Ключ Баюна у вас. За дверью — Багровый колдун и его стража.',
      },
    ],
    reward: { gold: 80, xp: 70, items: [{ itemId: 'elixir-revive', count: 1 }, { itemId: 'potion-health', count: 2 }, { itemId: 'potion-mana', count: 1 }] },
    completionLore:
      'Багровый колдун пал. Вы первые за век, кто дошёл так далеко.',
  },
  'hidden-cache': {
    id: 'hidden-cache',
    type: 'side',
    title: 'Тайник с ловушкой',
    summary:
      'Баюн указал на сундук в Залах Чешуйчатых — заперт и с ловушкой. Добыча ваша, если вскроете.',
    stages: [{ objective: 'Найдите и вскройте сундук с ловушкой в Залах Чешуйчатых.' }],
    reward: { gold: 40, xp: 20, items: [{ itemId: 'temple-mace', count: 1 }] },
    completionLore:
      'Среди добычи — истлевший дневник. Последняя запись обрывается: «…оно слышит шаги».',
  },
  'quiet-niche': {
    id: 'quiet-niche',
    type: 'side',
    title: 'Шёпот в нише',
    summary:
      'В Залах Чешуйчатых есть Тихая Ниша. Баюн предупреждает: тот, кто живёт там, питается кровью — бейте наверняка.',
    stages: [{ objective: 'Победите ту, что шепчет в Тихой Нише.' }],
    reward: {
      gold: 35,
      xp: 40,
      items: [{ itemId: 'serpent-fang', count: 1 }, { itemId: 'amulet-of-vigor', count: 1 }],
    },
    completionLore: 'Шёпот стих. В нише снова просто камень и пыль.',
  },
};
