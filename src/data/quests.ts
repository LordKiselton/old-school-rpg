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
      'Баюн обещает ключ к Чертогу Маски — единственному пути глубже — за рог минотавра из Ямы. Колдун сбросил вас вниз; выход ищут через Маску.',
    stages: [
      {
        objective: 'Добудьте рог минотавра в Яме Минотавра (Сырой Склон).',
      },
      {
        objective: 'Вернитесь к Баюну в Приют за стеной за ключом.',
        lore: 'Рог холодит ладонь. Кот ждёт в Приюте.',
      },
      {
        objective: 'Откройте Чертог Маски и свергните Багрового колдуна.',
        lore: 'Ключ Баюна тяжёл. За дверью — багровый свет и стража.',
      },
    ],
    reward: { gold: 80, xp: 70, items: [{ itemId: 'elixir-revive', count: 1 }, { itemId: 'potion-health', count: 2 }, { itemId: 'potion-mana', count: 1 }] },
    completionLore:
      'Маска пала. Ярус ниже ещё спит — но вы первые за век, кто дошёл так далеко.',
  },
  'hidden-cache': {
    id: 'hidden-cache',
    type: 'side',
    title: 'Ловушечный тайник',
    summary:
      'Баюн указал на сундук прежнего искателя в Залах Чешуи — запертый и с зубами. Добыча ваша, если вскроете.',
    stages: [{ objective: 'Найдите и вскройте сундук с ловушкой в Залах Чешуи.' }],
    reward: { gold: 40, xp: 20, items: [{ itemId: 'temple-mace', count: 1 }] },
    completionLore:
      'Среди добычи — истлевший дневник. Последняя запись обрывается: «…оно слышит шаги».',
  },
  'quiet-niche': {
    id: 'quiet-niche',
    type: 'side',
    title: 'Шёпот в нише',
    summary:
      'В Залах Чешуи есть Тихая Ниша. Баюн предупреждает: она кормится царапинами — бейте наверняка.',
    stages: [{ objective: 'Победите ту, что шепчет в Тихой Нише.' }],
    reward: {
      gold: 35,
      xp: 40,
      items: [{ itemId: 'serpent-fang', count: 1 }, { itemId: 'amulet-of-vigor', count: 1 }],
    },
    completionLore: 'Шёпот стих. В нише снова просто камень и пыль.',
  },
};
