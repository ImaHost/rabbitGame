import { browserStore, loadMeta, C, type Difficulty, type MetaState, type RunController } from '../game';

const DIFF_KEY = 'dicedef.ui.difficulty';

/** Process-wide UI session state shared by scenes. */
export const session = {
  store: browserStore(),
  meta: null as MetaState | null,
  controller: null as RunController | null,
  difficulty: ((): Difficulty => {
    try {
      const d = localStorage.getItem(DIFF_KEY);
      if (d === 'easy' || d === 'normal' || d === 'hard') return d;
    } catch { /* ignore */ }
    return 'easy';
  })(),
};

export function getMeta(): MetaState {
  if (!session.meta) session.meta = loadMeta(session.store);
  return session.meta;
}

export function setDifficulty(d: Difficulty) {
  session.difficulty = d;
  try { localStorage.setItem(DIFF_KEY, d); } catch { /* ignore */ }
}

export const DIFF_LABEL: Record<Difficulty, string> = { easy: '쉬움', normal: '보통', hard: '어려움' };
export function diffDesc(d: Difficulty): string {
  return `적 체력 ×${+C.DIFFICULTY_MULT[d].toFixed(2)} · 클로버 ×${C.SHARD_DIFFICULTY_MULT[d]}`;
}
