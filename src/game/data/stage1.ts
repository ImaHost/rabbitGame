import type { SpawnDef, StageDef, WaveDef, WaveKind } from '../types';

// Deterministic wave generator for Stage 1 "시작의 숲" (20 waves).
// Count = 6 + w. Lane patterns rotate: spread / focus / edges / rush.
// Elite waves: 5, 15. Boss waves: 10 (bigSlime), 20 (kingSlime).

type Pattern = 'spread' | 'focus' | 'edges' | 'rush';
const PATTERNS: Pattern[] = ['spread', 'focus', 'spread', 'edges', 'rush'];

function pool(w: number): string[] {
  const p = ['slime'];
  if (w >= 3) p.push('goblin');
  if (w >= 6) p.push('orc');
  if (w >= 8) p.push('bat');
  if (w >= 11) p.push('splitSlime');
  return p;
}

function laneFor(pattern: Pattern, i: number, w: number): number {
  switch (pattern) {
    case 'spread': return (i * 2 + w) % 5;          // walks across lanes
    case 'focus': return (w % 5 + (i % 3 === 0 ? 1 : 0)) % 5; // mostly one lane, some leak
    case 'edges': return i % 3 === 2 ? 2 : (i % 2 === 0 ? 0 : 4); // flanks, with a trickle down the middle
    case 'rush': return (i * 3 + w) % 5;
  }
}

function waveKind(w: number): WaveKind {
  if (w === 10 || w === 20) return 'boss';
  if (w === 5 || w === 15) return 'elite';
  return 'normal';
}

function buildWave(w: number): WaveDef {
  const kind = waveKind(w);
  const pattern = PATTERNS[(w - 1) % PATTERNS.length];
  const count = 6 + w;
  const enemies = pool(w);
  const gap = pattern === 'rush' ? 0.55 : 1.1;
  const spawns: SpawnDef[] = [];
  for (let i = 0; i < count; i++) {
    // pick enemy type deterministically, newest type appears more often in its intro wave
    const newest = enemies[enemies.length - 1];
    const id = (i % 3 === 2) ? newest : enemies[(i * 7 + w) % enemies.length];
    const enemyId = pattern === 'rush' && enemies.includes('goblin') && i % 2 === 0 ? 'goblin' : id;
    spawns.push({ enemyId, lane: laneFor(pattern, i, w), at: 1 + i * gap });
  }
  if (kind === 'elite') {
    spawns.push({ enemyId: w === 5 ? 'slime' : 'orc', lane: 2, at: 2 + count * gap * 0.5, elite: true });
  }
  if (kind === 'boss') {
    const boss = w === 10 ? 'bigSlime' : 'kingSlime';
    spawns.push({ enemyId: boss, lane: 2, at: 3 });
  }
  spawns.sort((a, b) => a.at - b.at);
  return { index: w, kind, spawns };
}

export const STAGE1: StageDef = {
  id: 'forest',
  name: '시작의 숲',
  waves: Array.from({ length: 20 }, (_, i) => buildWave(i + 1)),
};

export const STAGES: Record<string, StageDef> = { [STAGE1.id]: STAGE1 };
