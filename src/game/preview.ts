// Wave preview for the UI: what comes down each lane in a given wave.
import { STAGES } from './data/stage1';
import { ENEMY_BY_ID } from './data/enemies';
import { LANES } from './types';

export interface LanePreviewItem { enemyId: string; count: number; elite: boolean; boss: boolean; }
export interface LanePreview { lane: number; total: number; items: LanePreviewItem[]; }

/** Per-lane composition of a wave (spawn order preserved within a lane; elites and bosses listed separately). */
export function wavePreview(stageId: string, wave: number): LanePreview[] {
  const stage = STAGES[stageId];
  const wd = stage?.waves[wave - 1];
  const lanes: LanePreview[] = Array.from({ length: LANES }, (_, lane) => ({ lane, total: 0, items: [] }));
  if (!wd) return lanes;
  for (const sp of wd.spawns) {
    const lp = lanes[sp.lane];
    if (!lp) continue;
    const boss = !!ENEMY_BY_ID[sp.enemyId]?.boss;
    const elite = !!sp.elite;
    let it = lp.items.find(x => x.enemyId === sp.enemyId && x.elite === elite && x.boss === boss);
    if (!it) { it = { enemyId: sp.enemyId, count: 0, elite, boss }; lp.items.push(it); }
    it.count++;
    lp.total++;
  }
  // bosses first, then elites, then by count
  for (const lp of lanes) lp.items.sort((a, b) => Number(b.boss) - Number(a.boss) || Number(b.elite) - Number(a.elite) || b.count - a.count);
  return lanes;
}
