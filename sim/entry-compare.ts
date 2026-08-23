/**
 * Compare m1-entry vs m2-entry walk costs on the gold path.
 * Run: npm run sim:entry
 */
import {
  compareEntryVariants,
  simulateExitFromPoint,
  simulateRushToExit,
  sumDeltaWalk,
  sumEncounterRouteWalk,
} from './route';

const TIME = {
  step: 0.7,
  explorePad: 4,
  door: 4,
  fightSec: 45,
};

function fmtSec(tiles: number, fights: number): string {
  const sec = Math.round(tiles * TIME.step + fights * TIME.explorePad);
  return `~${sec}с ходьба (${tiles} плиток + ${fights}×${TIME.explorePad} peek)`;
}

function fmtRushSec(pathTiles: number, fightsOnPath: number): string {
  const walk = Math.round(pathTiles * TIME.step);
  const peek = fightsOnPath * TIME.explorePad;
  const combat = fightsOnPath * TIME.fightSec;
  const total = walk + peek + combat;
  return `~${total}с (ходьба ${walk} + peek ${peek} + бои ~${combat})`;
}

function report(label: string, file: string, zone: ReturnType<typeof compareEntryVariants>['v1']) {
  const route = sumEncounterRouteWalk(zone);
  const delta = sumDeltaWalk(zone);
  const fights = zone.encounters.length;
  const approach = zone.encounters.reduce((s, e) => s + e.walkFromPrev, 0);
  console.log(`\n── ${label} (${file}) ──`);
  console.log(`  Бои: ${fights} · trusted entry: ${zone.entryOk ? 'ok' : 'FAIL'}`);
  console.log(`  Маршрут BFS (бой→бой→дверь): ${route} плиток · ${fmtSec(route, fights)}`);
  console.log(`  Модель Δdist (как balance sim): ${delta} плиток`);
  console.log(`    подход к боям (Δdist): ${approach}`);
  console.log(`    последний бой → дверь (31,10): ${zone.exitWalkFromLastFight}`);
}

function reportRush(
  label: string,
  file: string,
  zone: ReturnType<typeof compareEntryVariants>['v1'],
) {
  const rush = simulateRushToExit(zone);
  const totalFights = zone.encounters.length;
  console.log(`\n── ${label} · к выходу (${file}) ──`);
  if (!rush.pathReachable) {
    console.log('  ⚠ Кратчайший путь до двери не найден');
    return;
  }
  console.log(
    `  Кратчайший путь S→дверь: ${rush.pathTiles} плиток · ${fmtRushSec(rush.pathTiles, rush.fightsOnPath)}`,
  );
  console.log(
    `  Бои на пути: ${rush.fightsOnPath}/${totalFights} · пропущено: ${rush.skippedFights} · врагов: ${rush.enemiesOnPath}`,
  );

  // Exit from deepest fight still on the rush corridor (optional detour then leave).
  if (rush.fightIndices.length) {
    const deepest = rush.fightIndices.reduce((best, i) => {
      const enc = zone.encounters[i];
      const d = enc.dist;
      return d > zone.encounters[best].dist ? i : best;
    }, rush.fightIndices[0]);
    const anchor = zone.encounters[deepest].cells[0];
    const exit = simulateExitFromPoint(zone, anchor);
    console.log(
      `  После самого дальнего боя на коридоре (dist=${zone.encounters[deepest].dist}) → дверь: ${exit.pathTiles} плиток`,
    );
  }
}

const { v1, v2, rushV1, rushV2, delta } = compareEntryVariants();

console.log('=== Катакомбы entry: m1 vs m2 ===');
console.log('Изменение в m2: прорублен проход (строка 12) — можно не возвращаться к двери через старый коридор.');

report('v1 · полная зачистка', 'm1-entry.txt', v1);
report('v2 · полная зачистка', 'm2-entry.txt', v2);

reportRush('v1', 'm1-entry.txt', v1);
reportRush('v2', 'm2-entry.txt', v2);

const v1Route = sumEncounterRouteWalk(v1);
const v2Route = sumEncounterRouteWalk(v2);
const v1Delta = sumDeltaWalk(v1);
const v2Delta = sumDeltaWalk(v2);
const fights = v1.encounters.length;

console.log('\n── Выигрыш m2 · полная зачистка ──');
console.log(`  BFS-маршрут: −${delta.routeWalkTiles} плиток (${v1Route} → ${v2Route})`);
console.log(`  Δdist-модель: −${delta.deltaWalkTiles} плиток (${v1Delta} → ${v2Delta})`);
console.log(`  Только выход к двери: −${delta.exitWalkFromLastFight} плиток`);
console.log(`  Подход к боям (Δdist): ${delta.fightApproachTiles === 0 ? 'без изменений' : `−${delta.fightApproachTiles}`}`);

const savedSec = Math.round(delta.routeWalkTiles * TIME.step);
console.log(`  Экономия времени (BFS): ~${savedSec}с ходьбы в зоне entry`);
console.log(
  `  На полном gold-path (только entry): −${delta.routeWalkTiles} из ${v1Route} плиток зоны (~${((delta.routeWalkTiles / v1Route) * 100).toFixed(1)}%)`,
);

console.log('\n── Выигрыш m2 · к выходу (не зачищать) ──');
console.log(
  `  Кратчайший путь: −${delta.rushPathTiles} плиток (${rushV1.pathTiles} → ${rushV2.pathTiles})`,
);
console.log(
  `  Бои на пути: ${rushV1.fightsOnPath} → ${rushV2.fightsOnPath}` +
    (delta.rushFightsOnPath !== 0 ? ` (${delta.rushFightsOnPath > 0 ? '−' : '+'}${Math.abs(delta.rushFightsOnPath)})` : ' (без изменений)'),
);
console.log(
  `  Пропущено боёв: ${rushV1.skippedFights} → ${rushV2.skippedFights}` +
    (delta.rushSkippedFights !== 0 ? ` (+${delta.rushSkippedFights} можно не драться)` : ''),
);

const rushSavedWalk = Math.round(delta.rushPathTiles * TIME.step);
const rushSavedFights = delta.rushSkippedFights * TIME.fightSec;
const rushSavedTotal = rushSavedWalk + rushSavedFights;
console.log(
  `  Экономия vs v1 rush: ~${rushSavedWalk}с ходьбы` +
    (rushSavedFights > 0 ? ` + ~${rushSavedFights}с боёв ≈ ~${rushSavedTotal}с суммарно` : ''),
);
if (rushV1.pathTiles > 0) {
  console.log(
    `  Доля сэкономленного пути: −${delta.rushPathTiles} из ${rushV1.pathTiles} (~${((delta.rushPathTiles / rushV1.pathTiles) * 100).toFixed(1)}%)`,
  );
}

if (delta.routeWalkTiles === 0 && delta.exitWalkFromLastFight === 0 && delta.rushPathTiles === 0) {
  console.log('\n  ⚠ Карты дают одинаковые метрики — проверь, что m2-entry сохранён на диск.');
}
