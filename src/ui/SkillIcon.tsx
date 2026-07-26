/**
 * Character skill / class-skill UI icon — PNG from `/sprites/skills/<id>.png`
 * with glyph+color fallback if the asset fails to load.
 */
import { useEffect, useState } from 'react';
import { SKILLS, type SkillId } from '../data/character-skills';
import type { ClassId } from '../data/classes';
import { CLASSES } from '../data/classes';
import { assetUrl } from '../engine/asset-url';

/** Class exploration skills shown in the character sheet footer. */
export type ClassSkillIconId = 'athletics' | 'knowledge' | 'locks-traps' | 'healing';

export const CLASS_SKILL_ICON: Record<ClassId, ClassSkillIconId> = {
  knight: 'athletics',
  mage: 'knowledge',
  rogue: 'locks-traps',
  cleric: 'healing',
};

const SKILL_GLYPH: Record<SkillId, string> = {
  'dual-blades': '⚔⚔',
  'heavy-weapons': '⚒',
  arcana: '✦',
  divine: '✚',
};

const SKILL_COLOR: Record<SkillId, string> = {
  'dual-blades': '#5c8d6a',
  'heavy-weapons': '#7c8aa6',
  arcana: '#9b6dd1',
  divine: '#c8a64a',
};

const CLASS_SKILL_GLYPH: Record<ClassSkillIconId, string> = {
  athletics: '⚔',
  knowledge: '✦',
  'locks-traps': '♠',
  healing: '✚',
};

export function skillIconPath(id: SkillId | ClassSkillIconId): string {
  return `/sprites/skills/${id}.png`;
}

function TileIcon({
  url,
  size,
  label,
  fallbackColor,
  fallbackGlyph,
}: {
  url: string;
  size: number;
  label: string;
  fallbackColor: string;
  fallbackGlyph: string;
}) {
  const [failed, setFailed] = useState(false);
  useEffect(() => setFailed(false), [url]);

  if (!failed) {
    return (
      <img
        className="skill-icon skill-icon-img"
        src={assetUrl(url)}
        width={size}
        height={size}
        alt=""
        aria-label={label}
        draggable={false}
        onError={() => setFailed(true)}
      />
    );
  }

  const fontSize = Math.max(12, Math.floor(size * 0.55));
  return (
    <div
      className="skill-icon"
      style={{ width: size, height: size, background: fallbackColor, fontSize }}
      aria-label={label}
    >
      <span className="item-icon-glyph">{fallbackGlyph}</span>
    </div>
  );
}

export function SkillIcon({
  skillId,
  size = 32,
}: {
  skillId: SkillId;
  size?: number;
}) {
  const def = SKILLS[skillId];
  return (
    <TileIcon
      url={skillIconPath(skillId)}
      size={size}
      label={def.name}
      fallbackColor={SKILL_COLOR[skillId]}
      fallbackGlyph={SKILL_GLYPH[skillId]}
    />
  );
}

/** Featured class exploration skill (Athletics / Knowledge / …). */
export function ClassSkillIcon({
  classId,
  size = 32,
}: {
  classId: ClassId;
  size?: number;
}) {
  const iconId = CLASS_SKILL_ICON[classId];
  const cls = CLASSES[classId];
  return (
    <TileIcon
      url={skillIconPath(iconId)}
      size={size}
      label={cls.skill.name}
      fallbackColor={cls.color}
      fallbackGlyph={CLASS_SKILL_GLYPH[iconId]}
    />
  );
}
