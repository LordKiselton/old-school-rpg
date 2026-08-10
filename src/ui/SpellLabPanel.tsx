/**
 * Spell Lab overlay — free-cast every spell in a frozen combat sandbox.
 * Uses the real performHeroSpell / VFX / SFX pipeline.
 */
import { useMemo } from 'react';
import { useGame } from '../engine/state';
import { playSfx } from '../engine/audio';
import { SPELLS, type SpellId } from '../data/spells';
import { DTYPE_LABEL } from '../combat/damage';

export function SpellLabPanel() {
  const combat = useGame((s) => s.combat);
  const party = useGame((s) => s.party);
  const enemies = useGame((s) => s.enemies);
  const performSpell = useGame((s) => s.performHeroSpell);
  const setLabCaster = useGame((s) => s.setLabCaster);
  const returnToMenu = useGame((s) => s.returnToMenu);

  const casters = useMemo(
    () => (party ?? []).filter((c) => c.status === 'ok' && (c.classId === 'mage' || c.classId === 'cleric')),
    [party],
  );

  const spells = useMemo(() => {
    const list = Object.values(SPELLS) as (typeof SPELLS)[SpellId][];
    return list.sort(
      (a, b) => a.school.localeCompare(b.school) || a.tier - b.tier || a.name.localeCompare(b.name, 'ru'),
    );
  }, []);

  if (!combat?.labMode || (combat.labKind && combat.labKind !== 'spell') || !party) return null;

  const activeRef = combat.turnOrder[combat.activeIdx];
  const activeHero = activeRef?.kind === 'hero'
    ? party.find((c) => c.id === activeRef.id)
    : null;
  const busy = !!combat.pending || !combat.awaitingHero;

  const cast = (spellId: SpellId) => {
    if (busy) return;
    const def = SPELLS[spellId];
    const caster = party.find((c) => c.status === 'ok' && c.spells.includes(spellId));
    if (!caster) return;

    setLabCaster(caster.id);

    let targetHeroId: string | undefined;
    let targetEnemyId: string | undefined;

    if (def.target === 'enemy') {
      const id = combat.frontSlots.find((sl) => {
        if (!sl.enemyId) return false;
        const e = enemies.find((x) => x.id === sl.enemyId);
        return !!e && e.hp > 0;
      })?.enemyId;
      targetEnemyId = id ?? undefined;
    } else if (def.target === 'ally' || def.target === 'self') {
      targetHeroId = caster.id;
    } else if (def.target === 'dead-ally') {
      let downed = party.find((c) => c.status === 'unconscious' || c.status === 'dead');
      if (!downed) {
        const victim = party.find((c) => c.id !== caster.id && c.status === 'ok');
        if (victim) {
          useGame.setState({
            party: party.map((c) =>
              c.id === victim.id ? { ...c, hp: 0, status: 'unconscious' as const } : c,
            ),
          });
          downed = { ...victim, hp: 0, status: 'unconscious' };
        }
      }
      if (!downed) return;
      targetHeroId = downed.id;
    }

    playSfx('ui_click');
    performSpell(spellId, targetHeroId, targetEnemyId);
  };

  return (
    <div className="spell-lab">
      <div className="spell-lab-top">
        <div className="spell-lab-brand">
          <strong>Лаборатория заклинаний</strong>
          <span>манекены · свободный каст · как в бою</span>
        </div>
        <button
          type="button"
          className="spell-lab-exit"
          onClick={() => { playSfx('ui_click'); returnToMenu(); }}
        >
          В меню
        </button>
      </div>

      <div className="spell-lab-casters">
        {casters.map((c) => (
          <button
            key={c.id}
            type="button"
            className={activeHero?.id === c.id ? 'is-on' : ''}
            disabled={busy}
            onClick={() => { playSfx('ui_click'); setLabCaster(c.id); }}
          >
            {c.name.replace('Тестовый ', '')}
          </button>
        ))}
        {busy ? <span className="spell-lab-busy">Каст…</span> : null}
      </div>

      <ul className="spell-lab-list">
        {spells.map((sp) => {
          const known = party.some((c) => c.spells.includes(sp.id));
          return (
            <li key={sp.id}>
              <button
                type="button"
                disabled={busy || !known}
                onClick={() => cast(sp.id)}
                title={sp.description}
              >
                <span className="spell-lab-name">{sp.name}</span>
                <span className="spell-lab-meta">
                  {sp.school === 'mage' ? 'маг' : 'жрец'}
                  {' · T'}
                  {sp.tier}
                  {sp.element ? ` · ${DTYPE_LABEL[sp.element] ?? sp.element}` : ''}
                </span>
              </button>
            </li>
          );
        })}
      </ul>
    </div>
  );
}
