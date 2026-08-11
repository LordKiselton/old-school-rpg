/** Cell inspector — human-readable properties for map editor selection. */

import { GLYPH_BY_CHAR } from './glyphs';
import type { MapMetaFile } from './map-meta';
import { FACING_LABELS } from './map-meta';

export interface InspectProperty {
  key: string;
  value: string;
}

export interface CellInspect {
  glyph: string;
  label: string;
  category?: string;
  hint?: string;
  properties: InspectProperty[];
}

const CHEST_PROPS: Record<string, InspectProperty[]> = {
  C: [
    { key: 'Тир лута', value: 'common (обычный)' },
    { key: 'Замок', value: 'нет' },
    { key: 'Ловушка', value: 'нет' },
    { key: 'Лут', value: 'случайный при открытии' },
  ],
  L: [
    { key: 'Тир лута', value: 'fine (хороший)' },
    { key: 'Замок', value: 'да — взлом / ключ' },
    { key: 'Ловушка', value: 'нет' },
    { key: 'Лут', value: 'случайный при открытии' },
  ],
  T: [
    { key: 'Тир лута', value: 'fine (хороший)' },
    { key: 'Замок', value: 'да — взлом / ключ' },
    { key: 'Ловушка', value: 'да' },
    { key: 'Лут', value: 'случайный при открытии' },
  ],
  X: [
    { key: 'Тир лута', value: 'great (клад)' },
    { key: 'Замок', value: 'нет' },
    { key: 'Ловушка', value: 'нет' },
    { key: 'Лут', value: 'случайный при открытии' },
  ],
};

const DOOR_BUILTIN: Record<string, InspectProperty[]> = {
  '=': [
    { key: 'Тип', value: 'Запертая дверь' },
    { key: 'Ключ', value: 'серебряный ключ / взлом' },
  ],
  Q: [
    { key: 'Тип', value: 'Квестовая дверь' },
    { key: 'Ключ', value: 'monster-door-key (ключ Баюна)' },
  ],
};

export function describeCell(
  ch: string,
  x: number,
  y: number,
  meta: MapMetaFile,
  mapLabels: Record<string, string>,
): CellInspect {
  const def = GLYPH_BY_CHAR[ch];
  const properties: InspectProperty[] = [
    { key: 'Позиция', value: `${x}, ${y}` },
    { key: 'Символ', value: ch === '.' ? '· (пол)' : ch },
  ];

  if (def?.category) {
    properties.push({ key: 'Категория', value: def.category });
  }

  if (ch === 'D') {
    const link = meta.doors[`${x},${y}`];
    if (link) {
      const dest = mapLabels[link.to] ?? link.to;
      properties.push(
        { key: 'Тип', value: 'Дверь зоны (переход)' },
        { key: 'Карта', value: `${dest} (${link.to})` },
        { key: 'Выход X', value: String(link.exitX) },
        { key: 'Выход Y', value: String(link.exitY) },
        { key: 'Взгляд', value: FACING_LABELS[link.exitFacing] },
      );
    } else {
      properties.push(
        { key: 'Тип', value: 'Дверь зоны (переход)' },
        { key: 'Связь', value: 'не настроена' },
      );
    }
  } else if (ch === '!') {
    const link = meta.levers?.[`${x},${y}`];
    properties.push({ key: 'Тип', value: 'Рычаг (механика)' });
    if (link) {
      properties.push(
        { key: 'Тайная стена', value: `${link.wallX}, ${link.wallY}` },
      );
    } else {
      properties.push({ key: 'Связь', value: 'не настроена' });
    }
  } else if (ch === '_') {
    properties.push(
      { key: 'Тип', value: 'Тайная стена' },
      { key: 'Поведение', value: 'пока обычная стена (runtime позже)' },
    );
  } else if (DOOR_BUILTIN[ch]) {
    properties.push(...DOOR_BUILTIN[ch]!);
  } else if (CHEST_PROPS[ch]) {
    properties.push(...CHEST_PROPS[ch]!);
  } else if (def?.category === 'monsters') {
    properties.push({ key: 'Тип', value: 'Враг (спавн при входе)' }, { key: 'Имя', value: def.label });
  } else if (def?.category === 'npc') {
    properties.push({ key: 'Тип', value: 'NPC' }, { key: 'Имя', value: def.label });
  } else if (ch === 'S') {
    properties.push({ key: 'Тип', value: 'Старт партии' }, { key: 'Playtest', value: 'партия появляется здесь' });
  } else if (ch === 'F') {
    properties.push({ key: 'Тип', value: 'Костёр (объект)' });
  } else if (def?.category === 'decor') {
    properties.push({ key: 'Тип', value: 'Декор стены' }, { key: 'Имя', value: def.label });
  } else if (ch === '#') {
    properties.push({ key: 'Тип', value: 'Стена (блокирует)' });
  } else if (ch === 'H') {
    properties.push({ key: 'Тип', value: 'Высокая стена (2 этажа)' });
  } else if (ch === '.') {
    properties.push({ key: 'Тип', value: 'Пол (проходимо)' });
  }

  return {
    glyph: ch,
    label: def?.label ?? (ch === '.' ? 'Пол' : `«${ch}»`),
    category: def?.category,
    hint: def?.hint,
    properties,
  };
}
