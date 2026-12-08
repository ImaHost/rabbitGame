import { describe, expect, it } from 'vitest';
import {
  applyRunResult, buyUpgrade, canBuyUpgrade, createRun, loadMeta, memoryStore, newMeta, saveMeta, META_STORAGE_KEY, UPGRADES,
} from '../src/game/index';
import type { GameEvent, RunController } from '../src/game/types';
import { playRun, prepTurn } from '../tools/bot';
import { metaWith, mkRun } from './helpers';

function scripted(seed: number) {
  const run = createRun({ stageId: 'forest', difficulty: 'normal', seed, meta: newMeta() });
  const log: GameEvent[] = [];
  for (let w = 0; w < 4 && run.getState().phase !== 'defeat'; w++) {
    prepTurn(run);
    run.startBattle();
    for (let i = 0; i < 4000 && run.getState().phase === 'battle'; i++) {
      run.tick(i % 3 === 0 ? 0.1 : 0.05);
      log.push(...run.drainEvents());
    }
    if (run.getState().phase === 'reward') run.chooseRelic(run.getState().relicChoices![0]);
  }
  log.push(...run.drainEvents());
  return { state: JSON.stringify(run.getState()), log: JSON.stringify(log) };
}

describe('run flow', () => {
  it('createRun starts in prep wave 1 with unrolled dice, a starter unit and a full shop', () => {
    const run = createRun({ stageId: 'forest', difficulty: 'easy', seed: 3, meta: newMeta() });
    const s = run.getState();
    expect(s.phase).toBe('prep');
    expect(s.wave).toBe(1);
    expect(s.totalWaves).toBe(20);
    expect(s.dice.values.length).toBe(3);
    expect(s.dice.rolled).toBe(false);
    expect(s.gold).toBe(0);
    expect(s.units.length).toBe(1);
    expect(s.shop.slots.every(o => o !== null)).toBe(true);
    expect(s.baseHp).toBe(20);
    const ev = run.drainEvents();
    expect(ev.map(e => e.t)).toEqual(['shopRolled']);
    expect(run.rollDice().ok).toBe(true);
    expect(run.getState().gold).toBe(s.dice.baseGold + s.dice.comboGold);
    expect(run.drainEvents().map(e => e.t)).toEqual(['diceRolled']);
  });
  it('meta effects are applied at createRun', () => {
    const meta = metaWith(...UPGRADES.map(u => u.id));
    const s = createRun({ stageId: 'forest', difficulty: 'easy', seed: 3, meta }).getState();
    expect(s.baseHpMax).toBe(25);       // fence L1 (SYS-006: L2는 출발 준비 선택지)
    expect(s.deployCap).toBe(8);
    expect(s.benchSlots).toBe(7);
    expect(s.bagSlots).toBe(5);
    expect(s.unlockedUnits.length).toBe(20);
    expect(s.dice.values.length).toBe(4);
    expect(s.gold).toBe(5 + s.dice.baseGold + s.dice.comboGold); // carrot barn L1 (SYS-006: L2는 출발 준비 선택지)
    expect(s.dice.freeRerollsLeft).toBe(2);
    expect(s.shop.freeRerollsLeft).toBeGreaterThanOrEqual(1);
  });
  it('unknown stage throws', () => {
    expect(() => createRun({ stageId: 'nope', difficulty: 'easy', seed: 1, meta: newMeta() })).toThrow();
  });
  it('wave clear: interest, elite bonus, shards and relic reward at wave 5', () => {
    const r = mkRun({ difficulty: 'normal' });
    r.s.wave = 5; r.s.waveKind = 'elite';
    r.s.gold = 47;
    r.debugStartBattle([]);
    r.drainEvents();
    r.debugStep();
    const ev = r.drainEvents();
    expect(ev[0]).toEqual({ t: 'waveCleared', wave: 5, interest: 4, bonusGold: 3, shards: 5 }); // round(3 × 1.5)
    expect(r.s.gold).toBe(54);
    expect(r.s.phase).toBe('reward');
    expect(r.s.relicChoices!.length).toBe(3);
    expect(ev[1]).toEqual({ t: 'relicOffered', choices: r.s.relicChoices });
    expect(r.chooseRelic('nope').ok).toBe(false);
    const pick = r.s.relicChoices!.includes('guardianBell') ? 'guardianBell' : r.s.relicChoices![0];
    const hp = r.s.baseHp;
    expect(r.chooseRelic(pick).ok).toBe(true);
    expect(r.s.phase).toBe('prep');
    expect(r.s.wave).toBe(6);
    expect(r.s.relics).toEqual([pick]);
    if (pick === 'guardianBell') expect(r.s.baseHp).toBe(hp + 5);
  });
  it('victory after wave 20 with stage-clear shards', () => {
    const r = mkRun({ difficulty: 'hard' });
    r.s.wave = 20; r.s.waveKind = 'boss';
    r.debugStartBattle([]);
    r.drainEvents();
    r.debugStep();
    expect(r.s.phase).toBe('victory');
    const ev = r.drainEvents();
    const end = ev.find(e => e.t === 'runEnd');
    expect(end && end.t === 'runEnd' && end.cleared).toBe(true);
    expect([16 + 20, 16 + 40]).toContain(r.s.shardsEarned); // boss 8×2 + clear (10 or 20)×2
  });
  it('tick with uneven dt steps in fixed TICKs', () => {
    const a = mkRun({ seed: 9 }), b = mkRun({ seed: 9 });
    a.startBattle(); b.startBattle();
    for (let i = 0; i < 40; i++) a.tick(0.05);
    b.tick(0.5); b.tick(1.5);
    expect(a.s.time).toBeCloseTo(b.s.time);
    expect(JSON.stringify(a.s.enemies)).toBe(JSON.stringify(b.s.enemies));
  });
});

describe('determinism', () => {
  it('same seed + same actions ⇒ same state and events', () => {
    const a = scripted(1234), b = scripted(1234);
    expect(a.state).toBe(b.state);
    expect(a.log).toBe(b.log);
    expect(scripted(1235).state).not.toBe(a.state);
  });
  it('bot runs are reproducible', () => {
    const mk = () => createRun({ stageId: 'forest', difficulty: 'easy', seed: 77, meta: newMeta() });
    expect(JSON.stringify(playRun(mk()))).toBe(JSON.stringify(playRun(mk())));
  });
});

describe('bot', () => {
  it('full runs driven by the bot finish without throwing', () => {
    for (const [difficulty, seed, full] of [['easy', 1, false], ['normal', 2, true], ['hard', 3, false]] as const) {
      const meta = full ? metaWith(...UPGRADES.map(u => u.id)) : newMeta();
      const run: RunController = createRun({ stageId: 'forest', difficulty, seed, meta });
      const res = playRun(run);
      expect(['victory', 'defeat']).toContain(run.getState().phase);
      expect(res.stuck).toBe(false);
      expect(res.waveReached).toBeGreaterThanOrEqual(1);
    }
  });
});

describe('meta', () => {
  it('buy rules: shards, prerequisites, once only', () => {
    const m = newMeta();
    expect(canBuyUpgrade(m, 'unseal')).toEqual({ ok: false, reason: '클로버가 부족합니다' });
    m.shards = 100;
    expect(canBuyUpgrade(m, 'unlockUnique').ok).toBe(false);
    expect(buyUpgrade(m, 'unlockUnique').ok).toBe(false);
    expect(canBuyUpgrade(m, 'nope').ok).toBe(false);
    expect(buyUpgrade(m, 'unseal').ok).toBe(true);
    expect(m.shards).toBe(99);
    expect(buyUpgrade(m, 'unseal').ok).toBe(false);
    expect(buyUpgrade(m, 'unlockUnique').ok).toBe(true);
    expect(m.shards).toBe(84);
    expect(buyUpgrade(m, 'unlockLegendary').ok).toBe(true);
    expect(m.shards).toBe(44);
    expect(buyUpgrade(m, 'fourthDie').ok).toBe(false);     // needs comboBonus
    expect(buyUpgrade(m, 'legendaryOdds').ok).toBe(true);  // 30
    expect(buyUpgrade(m, 'deploy2').ok).toBe(false);       // needs deploy1
    expect(buyUpgrade(m, 'deploy1').ok).toBe(true);        // 10
    expect(canBuyUpgrade(m, 'startGold')).toEqual({ ok: false, reason: '클로버가 부족합니다' }); // 4 left, costs 8
    expect(m.shards).toBe(4);
    expect(m.owned).toEqual(['unseal', 'unlockUnique', 'unlockLegendary', 'legendaryOdds', 'deploy1']);
  });
  it('save / load round-trip and corrupt data fallback', () => {
    const store = memoryStore();
    expect(loadMeta(store)).toEqual(newMeta());
    const m = newMeta();
    m.shards = 12; m.owned = ['unseal', 'startGold'];
    m.clears.push({ stageId: 'forest', difficulty: 'easy' });
    m.stats = { runs: 3, wins: 1, bestWave: 20 };
    saveMeta(store, m);
    expect(store.get(META_STORAGE_KEY)).toBeTruthy();
    expect(loadMeta(store)).toEqual(m);
    store.set(META_STORAGE_KEY, '{not json');
    expect(loadMeta(store)).toEqual(newMeta());
    store.set(META_STORAGE_KEY, JSON.stringify({ shards: -5, owned: ['unseal', 'bogus', 'unseal'], stats: 7 }));
    expect(loadMeta(store)).toEqual({ ...newMeta(), owned: ['unseal'] });
  });
  it('applyRunResult adds shards, stats and clears', () => {
    const m = newMeta();
    const lost = mkRun();
    lost.s.phase = 'defeat'; lost.s.wave = 7; lost.s.shardsEarned = 4;
    applyRunResult(m, lost.getState());
    expect(m).toMatchObject({ shards: 4, stats: { runs: 1, wins: 0, bestWave: 7 }, clears: [] });
    const won = mkRun({ difficulty: 'normal' });
    won.s.phase = 'victory'; won.s.wave = 20; won.s.shardsEarned = 30;
    applyRunResult(m, won.getState());
    applyRunResult(m, won.getState());
    expect(m.shards).toBe(64);
    expect(m.stats).toEqual({ runs: 3, wins: 2, bestWave: 20 });
    expect(m.clears).toEqual([{ stageId: 'forest', difficulty: 'normal' }]);
  });
});
