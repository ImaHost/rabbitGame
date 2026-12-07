// Prototype battle scenario: a real Run (fixed seed) with a hand-placed board and a custom weasel wave.
// Pure logic (no Phaser) so it can be tuned headlessly (see NOTES-proto.md).
import { Run } from '../game/run';
import { freshMeta } from '../game/progression';
import type { SpawnDef, Star } from '../game/types';

export const PROTO_SEED = 20261207;
/** Wave number used for enemy scaling: wave 5 makes the guards sweat (2★ guard dips to ~20% hp) without a KO. */
export const PROTO_WAVE = 5;

/** Board: two 콩떡 (rina, guard) in the front column, two 도토리 (momo, shooter) behind. */
export const PROTO_UNITS: { defId: string; star: Star; lane: number; row: number }[] = [
  { defId: 'rina', star: 1, lane: 1, row: 1 },
  { defId: 'rina', star: 2, lane: 3, row: 1 },
  { defId: 'momo', star: 2, lane: 2, row: 3 },
  { defId: 'momo', star: 1, lane: 4, row: 4 },
];

/** ~14 weasels over ~25 s across the lanes, one elite in the middle lane. */
export function protoSpawns(): SpawnDef[] {
  const lanes = [1, 3, 2, 1, 3, 0, 2, 1, 3, 4, 1, 3, 0];
  const out: SpawnDef[] = lanes.map((lane, i) => ({ enemyId: 'slime', lane, at: 0.6 + i * 1.75 }));
  out.push({ enemyId: 'slime', lane: 3, at: 11.5, elite: true });
  out.push({ enemyId: 'slime', lane: 0, at: 21.4 });
  return out.sort((a, b) => a.at - b.at);
}

export function createProtoRun(seed = PROTO_SEED): Run {
  const run = new Run({ stageId: 'forest', difficulty: 'easy', seed, meta: freshMeta() });
  run.s.units.length = 0;               // drop the free starter unit
  for (const u of PROTO_UNITS) run.debugAddUnit(u.defId, u.star, { kind: 'board', lane: u.lane, row: u.row });
  run.s.wave = PROTO_WAVE;             // enemy hp/atk scale with the wave number (set before spawns)
  run.refreshSynergies();
  run.drainEvents();
  run.debugStartBattle(protoSpawns());
  return run;
}
