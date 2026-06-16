/**
 * Character skills (Навыки) — formalised proficiencies/abilities. Classes start
 * with some; later levels will let the player pick new ones. Gameplay rules
 * (casting, dual-wield, …) read these instead of hard-coded class flags.
 */
export type SkillId = 'dual-blades' | 'heavy-weapons' | 'arcana' | 'divine';

export interface SkillDef {
  id: SkillId;
  name: string;
  description: string;
}

export const SKILLS: Record<SkillId, SkillDef> = {
  'dual-blades': {
    id: 'dual-blades',
    name: 'Парные клинки',
    description: 'Два лёгких клинка дают вторую атаку в ход.',
  },
  'heavy-weapons': {
    id: 'heavy-weapons',
    name: 'Тяжёлое оружие',
    description: 'Владение тяжёлым двуручным оружием.',
  },
  arcana: {
    id: 'arcana',
    name: 'Владение магией',
    description: 'Позволяет читать и творить заклинания мага.',
  },
  divine: {
    id: 'divine',
    name: 'Владение жречеством',
    description: 'Позволяет творить жреческие молитвы.',
  },
};
