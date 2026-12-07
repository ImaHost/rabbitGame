import { Run } from '../src/game/run';
import { newMeta } from '../src/game/index';
import type { Difficulty, MetaState, Pos } from '../src/game/types';
import type { TuningOverride } from '../src/game/tuning';

export function metaWith(...owned: string[]): MetaState {
  const m = newMeta();
  m.owned = owned;
  return m;
}

export function mkRun(o: { seed?: number; difficulty?: Difficulty; meta?: MetaState; tuning?: TuningOverride; roll?: boolean } = {}): Run {
  const r = new Run({ stageId: 'forest', difficulty: o.difficulty ?? 'easy', seed: o.seed ?? 42, meta: o.meta ?? newMeta() }, { STARTER_UNIT: false, ...(o.tuning ?? {}) });
  if (o.roll !== false) { r.rollDice(); r.drainEvents(); }
  return r;
}
/** A run whose dice have been rolled (most economy tests need gold). */
export function mkRolled(o: Parameters<typeof mkRun>[0] = {}): Run {
  const r = mkRun(o); r.rollDice(); r.drainEvents(); return r;
}

export const board = (lane: number, row: number): Pos => ({ kind: 'board', lane, row });
export const bench = (slot: number): Pos => ({ kind: 'bench', slot });

/** Steps until pred() or max steps; returns steps taken. */
export function stepUntil(r: Run, pred: () => boolean, max = 2000): number {
  let n = 0;
  while (!pred() && n < max && r.s.phase === 'battle') { r.debugStep(); n++; }
  return n;
}
