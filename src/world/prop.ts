import type { PropType } from '../data/props';

export interface Prop {
  id: string;
  type: PropType;
  x: number;
  y: number;
  opened?: boolean;
}

export function makeProp(type: PropType, x: number, y: number): Prop {
  return {
    id: Math.random().toString(36).slice(2, 10),
    type,
    x,
    y,
    opened: type === 'chest' ? false : undefined,
  };
}
