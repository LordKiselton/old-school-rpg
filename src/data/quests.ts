import type { ItemId } from './items';
import type { MapId } from '../world/maps';

export type QuestType = 'main' | 'side';
export type QuestStatus = 'inactive' | 'active' | 'completed' | 'failed';

/** Runtime progress for one quest. */
export interface QuestProgress {
  status: QuestStatus;
  stageIdx: number;
}

/** Pin on the full map for the active stage (same map or via linking door). */
export interface QuestMapPin {
  mapId: MapId;
  x: number;
  y: number;
  /** Short tip under the map / on hover. */
  label: string;
}

export interface QuestStage {
  /** Current-objective line shown in the journal. */
  objective: string;
  /** Optional lore revealed when this stage becomes active. */
  lore?: string;
  /** Optional map pin for the full-map overlay (tracked quest). */
  mapPin?: QuestMapPin;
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
  'echo-in-halls': {
    id: 'echo-in-halls',
    type: 'main',
    title: 'Эхо в залах',
    summary:
      'Вы очнулись на самом дне башни. Залы вокруг определенно не пусты. ' +
      'Узнайте, что здесь происходит, и найдите кого-нибудь живого.',
    stages: [{
      objective: 'Узнайте, что происходит — и найдите кого-то живого.',
    }],
    reward: { items: [{ itemId: 'elixir-revive', count: 1 }] },
    completionLore:
      'Вы встретили странного Кота. Но он похоже не агрессивен и что-то знает.',
  },
  'cat-bargain': {
    id: 'cat-bargain',
    type: 'main',
    title: 'Уговор с котом',
    summary:
      'Баюн обещает ключ к Чертогу Колдуна за рог Минотавра.',
    stages: [
      {
        objective: 'Добудьте рог Минотавра в Яме.',
        mapPin: { mapId: 'm1-minotaur', x: 10, y: 5, label: 'Минотавр' },
      },
      {
        objective: 'Вернитесь к Баюну за ключом.',
        lore: 'Рог у нас. Кот ждёт.',
        mapPin: { mapId: 'm1-bayun', x: 13, y: 8, label: 'Баюн' },
      },
      {
        objective: 'Откройте Чертог и свергните Багрового Колдуна.',
        lore: 'Ключ Баюна у нас. За дверью Багровый Колдун и его стража.',
        mapPin: { mapId: 'm1-crimson', x: 8, y: 15, label: 'Багровый Колдун' },
      },
    ],
    reward: { gold: 80, xp: 70, items: [{ itemId: 'elixir-revive', count: 1 }, { itemId: 'potion-health', count: 2 }, { itemId: 'potion-mana', count: 1 }] },
    completionLore:
      'Багровый Колдун пал. Мы первые за века, кто дошёл так далеко.',
  },
  'hidden-cache': {
    id: 'hidden-cache',
    type: 'side',
    title: 'Тайник с ловушкой',
    summary:
      'Баюн указал на сундук в Залах Чешуйчатых. Он заперт и с ловушкой.',
    stages: [{
      objective: 'Найдите и вскройте сундук с ловушкой в Залах Чешуйчатых.',
      mapPin: { mapId: 'm1-scales', x: 25, y: 4, label: 'Тайник' },
    }],
    reward: { gold: 40, xp: 20, items: [{ itemId: 'temple-mace', count: 1 }] },
    completionLore:
      'Среди добычи истлевший дневник. Последняя запись обрывается: «…оно слышит мои шаги…».',
  },
  'quiet-niche': {
    id: 'quiet-niche',
    type: 'side',
    title: 'Шёпот в нише',
    summary:
      'В Залах Чешуйчатых есть Тихая Ниша. Баюн предупреждает: та, кто живёт там, питается кровью.',
    stages: [{
      objective: 'Победите ту, что обитает в Тихой Нише.',
      mapPin: { mapId: 'm1-scales', x: 35, y: 26, label: 'Тихая Ниша' },
    }],
    reward: {
      gold: 35,
      xp: 40,
      items: [{ itemId: 'serpent-fang', count: 1 }, { itemId: 'amulet-of-vigor', count: 1 }],
    },
    completionLore: 'Шёпот стих. В нише снова просто камень и пыль.',
  },
  /** Sandbox-only — auto-started in the test room for journal / reward tooltip QA. */
  'sandbox-loot': {
    id: 'sandbox-loot',
    type: 'side',
    title: 'Песочница наград',
    summary:
      'Тестовый квест комнаты испытаний. Откройте журнал (J) и наведите на награды — UI как на экране победы.',
    stages: [{
      objective: 'Откройте журнал и просмотрите награды (J).',
      mapPin: { mapId: 'test-room', x: 4, y: 1, label: 'Костёр' },
    }],
    reward: {
      gold: 99,
      xp: 50,
      items: [
        { itemId: 'potion-health', count: 2 },
        { itemId: 'potion-mana', count: 1 },
        { itemId: 'ring-of-might', count: 1 },
        { itemId: 'bloodletter', count: 1 },
        { itemId: 'elixir-revive', count: 1 },
      ],
    },
    completionLore: 'Награды на месте. Можно возвращаться к настоящей башне.',
  },
};
