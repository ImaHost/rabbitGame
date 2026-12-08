import { DIFFICULTY_MULT } from '../src/game/constants';
import { describe, expect, it } from 'vitest';
import { damageEnemy } from '../src/game/combat';
import type { GameEvent } from '../src/game/types';
import { board, mkRun, stepUntil } from './helpers';

const TANKY = { tuning: { ENEMY_HP_MULT: 100 } };
const of = <K extends GameEvent['t']>(ev: GameEvent[], t: K) => ev.filter(e => e.t === t) as Extract<GameEvent, { t: K }>[];

describe('blocking and base damage', () => {
  it('a unit engages up to `block` ground enemies; the rest queue behind and never walk through', () => {
    const r = mkRun(TANKY);
    const g = r.debugAddUnit('rina', 2, board(2, 3)); // block 2 (2★: 400걸음 동안 쓰러지지 않게)
    r.debugStartBattle([]);
    const e1 = r.debugSpawn('slime', 2, 1.0);
    const e2 = r.debugSpawn('slime', 2, 0.6);
    const e3 = r.debugSpawn('slime', 2, 0.2);
    for (let i = 0; i < 400; i++) r.debugStep();
    expect(e1.blockedBy).toBe(g.uid);
    expect(e2.blockedBy).toBe(g.uid);
    expect(e3.blockedBy).toBeNull();
    for (const e of [e1, e2, e3]) expect(e.y).toBeLessThanOrEqual(3 - 0.85 + 1e-9); // nobody passed the wall
    expect(e2.y).toBeLessThanOrEqual(e1.y - 0.35 + 1e-9);                          // spacing kept
    expect(e3.y).toBeLessThanOrEqual(e2.y - 0.35 + 1e-9);
    const y3 = e3.y;
    r.debugStep(); r.debugStep();
    expect(e3.y).toBe(y3); // queued enemies wait
  });
  it('when an engaged enemy dies, the next one in the queue steps up and engages', () => {
    const r = mkRun(TANKY);
    const g = r.debugAddUnit('momo', 1, board(0, 4)); // block 1
    g.atk = 0; g.maxHp = g.hp = 1e6; // keep the test about movement, not damage
    r.debugStartBattle([]);
    const e1 = r.debugSpawn('slime', 0, 2.5);
    const e2 = r.debugSpawn('slime', 0, 1.5);
    for (let i = 0; i < 200; i++) r.debugStep();
    expect(e1.blockedBy).toBe(g.uid);
    expect(e2.blockedBy).toBeNull();
    e1.hp = 0; e1.dead = true; // removed at step end
    for (let i = 0; i < 200; i++) r.debugStep();
    expect(e2.blockedBy).toBe(g.uid);
  });
  it('the queue never freezes: after front deaths the next enemies walk up to the wall before they hit', () => {
    const r = mkRun(TANKY);
    const g = r.debugAddUnit('rina', 1, board(2, 4)); // block 2
    g.atk = 0; g.maxHp = g.hp = 1e9;
    r.debugStartBattle([]);
    const q = [3.0, 2.6, 2.2, 1.8, 1.4, 1.0].map(y => r.debugSpawn('goblin', 2, y));
    const stopY = 4 - 0.85;
    for (let k = 0; k < 4; k++) {
      for (let i = 0; i < 200; i++) {
        r.debugStep();
        // nobody hits the unit from a distance
        for (const ev of r.drainEvents()) if (ev.t === 'enemyAttack') {
          const e = r.s.enemies.find(x => x.uid === ev.src)!;
          expect(e.y).toBeGreaterThanOrEqual(stopY - 0.35 - 1e-6);
        }
      }
      const alive = q.filter(e => !e.dead).sort((a, b) => b.y - a.y);
      expect(alive[0].y).toBeCloseTo(stopY, 6);        // front enemy is at the wall
      expect(alive[1].y).toBeCloseTo(stopY - 0.35, 6); // second is right behind it
      alive[0].hp = 0; alive[0].dead = true;           // kill the front one
    }
  });
  it('enemies spawn in the enemy zone above row 0', () => {
    const r = mkRun(TANKY);
    r.debugStartBattle([{ enemyId: 'slime', lane: 1, at: 0 }]);
    r.debugStep();
    expect(r.s.enemies[0].y).toBeLessThan(-1.4);
  });
  it('blocked enemies attack the unit (mana +5 per hit) and KO releases them', () => {
    const r = mkRun(TANKY);
    const g = r.debugAddUnit('rina', 1, board(1, 2));
    r.debugStartBattle([]);
    const e = r.debugSpawn('orc', 1, 1.0);
    r.drainEvents();
    stepUntil(r, () => g.hp < g.maxHp);
    const ev = r.drainEvents();
    expect(of(ev, 'enemyAttack')[0]).toEqual({ t: 'enemyAttack', src: e.uid, dst: g.uid });
    expect(of(ev, 'damage').some(d => !d.toEnemy && d.target === g.uid && d.amount === Math.round(14 * DIFFICULTY_MULT.easy))).toBe(true);
    g.hp = 1;
    stepUntil(r, () => g.knockedOut);
    expect(g.knockedOut).toBe(true);
    expect(of(r.drainEvents(), 'unitKO')).toEqual([{ t: 'unitKO', uid: g.uid }]);
    expect(e.blockedBy).toBeNull();
    const y = e.y;
    r.debugStep();
    expect(e.y).toBeGreaterThan(y);
  });
  it('flying enemies are never blocked; melee units cannot hit them', () => {
    const r = mkRun(TANKY);
    const g = r.debugAddUnit('rina', 1, board(2, 3));
    r.debugStartBattle([]);
    const bat = r.debugSpawn('bat', 2, 2.0);
    stepUntil(r, () => bat.y > 3.5);
    expect(bat.blockedBy).toBeNull();
    expect(bat.hp).toBe(bat.maxHp);
    void g;
  });
  it('reaching y >= 6.8 deals baseDamage (elite 3), no split, no death event', () => {
    const r = mkRun();
    r.debugStartBattle([]);
    const a = r.debugSpawn('splitSlime', 0, 6.7);
    const b = r.debugSpawn('slime', 4, 6.7, true);
    r.drainEvents();
    const hp0 = r.s.baseHp;
    stepUntil(r, () => r.s.phase !== 'battle');
    const ev = r.drainEvents();
    // the elite slime (speed 0.5) arrives before the splitSlime (0.45)
    expect(of(ev, 'baseHit')).toEqual([
      { t: 'baseHit', amount: 3, hp: hp0 - 3, lane: 4 },
      { t: 'baseHit', amount: 1, hp: hp0 - 4, lane: 0 },
    ]);
    expect(of(ev, 'enemyDied')).toEqual([]);
    expect(of(ev, 'spawn')).toEqual([]);
    expect(r.s.baseHp).toBe(hp0 - 4);
    expect(of(ev, 'waveCleared').length).toBe(1);
    void a; void b;
  });
  it('base HP 0 → defeat + runEnd', () => {
    const r = mkRun();
    r.debugStartBattle([]);
    r.s.baseHp = 2;
    r.debugSpawn('slime', 0, 6.79, true);
    r.drainEvents();
    r.debugStep();
    expect(r.s.phase).toBe('defeat');
    expect(r.s.baseHp).toBe(0);
    expect(of(r.drainEvents(), 'runEnd')).toEqual([{ t: 'runEnd', cleared: false, shards: 0 }]);
    r.tick(1);
    expect(r.s.phase).toBe('defeat');
  });
  it('basic attack: largest y in range, physical reduced by armor', () => {
    const r = mkRun(TANKY);
    const m = r.debugAddUnit('momo', 1, board(2, 5));
    r.debugStartBattle([]);
    const near = r.debugSpawn('orc', 2, 3.0);
    r.debugSpawn('slime', 2, 2.5);
    r.drainEvents();
    r.debugStep();
    const ev = r.drainEvents();
    expect(of(ev, 'attack')[0]).toEqual({ t: 'attack', src: m.uid, dst: near.uid, ranged: true });
    expect(of(ev, 'damage').find(d => d.toEnemy)).toEqual({ t: 'damage', target: near.uid, amount: 6, toEnemy: true, magic: false });
    expect(m.mana).toBe(10);
  });
});

describe('splitting enemies', () => {
  it('splitSlime spawns 2 slimelets in the same lane on death with wave/difficulty-scaled hp', () => {
    const r = mkRun({ difficulty: 'normal' });
    r.debugStartBattle([]);
    const e = r.debugSpawn('splitSlime', 3, 2.0, true);
    r.drainEvents();
    damageEnemy(r, e, 1e6, 'magic');
    const ev = r.drainEvents();
    expect(of(ev, 'enemyDied')).toEqual([{ t: 'enemyDied', uid: e.uid, x: 3, y: 2.0 }]);
    const kids = r.s.enemies.filter(x => x.defId === 'slimelet');
    expect(kids.length).toBe(2);
    expect(of(ev, 'spawn').map(s => s.uid).sort()).toEqual(kids.map(k => k.uid).sort());
    expect(kids.map(k => k.y)).toEqual([2.0, 2.0 - 0.15]);
    expect(kids.every(k => k.lane === 3 && !k.elite && k.maxHp === Math.round(30 * DIFFICULTY_MULT.normal))).toBe(true);
  });
  it('kingSlime spawns 2 slimes at 75/50/25% and 4 on death', () => {
    const r = mkRun();
    r.debugStartBattle([]);
    const k = r.debugSpawn('kingSlime', 2, 1.0);
    const slimes = () => r.s.enemies.filter(x => x.defId === 'slime' && !x.dead).length;
    damageEnemy(r, k, k.maxHp * 0.2, 'magic'); // 80% (magic ignores armor)
    expect(slimes()).toBe(0);
    damageEnemy(r, k, k.maxHp * 0.1, 'magic'); // 70%
    expect(slimes()).toBe(2);
    damageEnemy(r, k, k.maxHp * 0.3, 'magic'); // 40%
    expect(slimes()).toBe(4);
    damageEnemy(r, k, k.maxHp, 'magic'); // dies: crosses 25% (+2) and splits (+4)
    expect(k.dead).toBe(true);
    expect(slimes()).toBe(10);
  });
  it('enemy hp scales with wave, difficulty and elite', () => {
    const r = mkRun({ difficulty: 'hard' });
    r.s.wave = 5;
    r.debugStartBattle([]);
    const e = r.debugSpawn('slime', 0, 0, true);
    expect(e.maxHp).toBe(Math.round(60 * 1.12 ** 4 * DIFFICULTY_MULT.hard * 5));
    expect(e.scale).toBeCloseTo(1.4);
  });
});

describe('skills (each does something observable)', () => {
  function setup(defId: string, star: 1 | 2 | 3, pos = board(2, 4)) {
    const r = mkRun(TANKY);
    const u = r.debugAddUnit(defId, star, pos);
    r.debugStartBattle([]);
    return { r, u };
  }
  const skillEvents = (ev: GameEvent[]) => of(ev, 'skill');

  it('shieldUp: self damage reduction; 3★ also lane±1 neighbours', () => {
    const { r, u } = setup('rina', 3, board(2, 3));
    const left = r.debugAddUnit('momo', 1, board(1, 3));
    const far = r.debugAddUnit('momo', 1, board(0, 3));
    r.debugSpawn('orc', 2, 2.5);
    u.mana = u.maxMana;
    r.drainEvents();
    r.debugStep();
    const s = skillEvents(r.drainEvents());
    expect(s[0].skill).toBe('shieldUp');
    expect(s[0].targets.sort()).toEqual([u.uid, left.uid].sort());
    expect(u.shieldUntil).toBeGreaterThan(r.s.time);
    expect(u.shieldPct).toBeCloseTo(0.6);
    expect(left.shieldUntil).toBeGreaterThan(r.s.time);
    expect(far.shieldUntil ?? 0).toBe(0);
    const hp = u.hp;
    stepUntil(r, () => u.hp < hp, 200);
    expect(hp - u.hp).toBeCloseTo(14 * 0.4 * DIFFICULTY_MULT.easy);
  });
  it('volley: 3 shots at the target; 3★ pierces the unit lane', () => {
    const a = setup('momo', 1);
    const t = a.r.debugSpawn('slime', 2, 2.0);
    a.u.mana = a.u.maxMana;
    a.r.drainEvents();
    a.r.debugStep();
    const ev = a.r.drainEvents();
    expect(skillEvents(ev)[0].skill).toBe('volley');
    expect(of(ev, 'damage').filter(d => d.target === t.uid).length).toBe(4); // basic + 3 shots
    const b = setup('momo', 3);
    const t1 = b.r.debugSpawn('slime', 2, 2.0);
    const t2 = b.r.debugSpawn('slime', 2, 1.5);
    b.u.mana = b.u.maxMana;
    b.r.drainEvents();
    b.r.debugStep();
    const ev2 = b.r.drainEvents();
    expect(of(ev2, 'damage').filter(d => d.target === t2.uid).length).toBe(3);
    expect(skillEvents(ev2)[0].targets.sort()).toEqual([t1.uid, t2.uid].sort());
  });
  it('poisonArrow: poisons (dps = atk×v) and ticks; 3★ spreads on death', () => {
    const { r, u } = setup('haru', 1);
    const t = r.debugSpawn('slime', 2, 1.5);
    u.mana = u.maxMana;
    r.debugStep();
    expect(t.poisonUntil).toBeCloseTo(r.s.time + 5);
    expect(t.poisonDps).toBeCloseTo(16 * 0.6);
    u.knockedOut = true; // stop basic attacks; only poison now
    const hp = t.hp;
    for (let i = 0; i < 20; i++) r.debugStep();
    expect(hp - t.hp).toBeCloseTo(16 * 0.6, 1);
    const b = setup('haru', 3);
    const v = b.r.debugSpawn('slime', 2, 1.5);
    const near = b.r.debugSpawn('slime', 3, 1.5);
    b.u.mana = b.u.maxMana;
    b.r.debugStep();
    expect(v.poisonSpread).toBe(true);
    expect(near.poisonUntil).toBe(0);
    damageEnemy(b.r, v, 1e9, 'magic');
    expect(near.poisonDps).toBeCloseTo(51 * 1.5);
    expect(near.poisonUntil).toBeGreaterThan(b.r.s.time);
  });
  it('heal: lowest hp% ally; 3★ first cast heals the base +1', () => {
    const { r, u } = setup('sora', 3);
    const hurt = r.debugAddUnit('rina', 1, board(1, 4));
    hurt.hp = 100;
    r.s.baseHp = 10;
    u.mana = u.maxMana;
    r.drainEvents();
    r.debugStep();
    const ev = r.drainEvents();
    expect(of(ev, 'heal')).toEqual([{ t: 'heal', uid: hurt.uid, amount: 160 }]);
    expect(hurt.hp).toBe(260);
    expect(r.s.baseHp).toBe(11);
    u.mana = u.maxMana;
    r.s.baseHp = 10;
    r.debugStep();
    expect(r.s.baseHp).toBe(10); // only the first cast per wave
    expect(u.mana).toBe(u.maxMana); // nobody to heal → keeps mana
  });
  it('frostNova: 3×3 area magic damage + 30% slow; 3★ freezes', () => {
    const { r, u } = setup('mio', 3);
    const t = r.debugSpawn('slime', 2, 2.0);
    const side = r.debugSpawn('slime', 3, 1.0);
    const out = r.debugSpawn('slime', 4, 2.0);
    u.mana = u.maxMana;
    r.debugStep();
    for (const e of [t, side]) {
      expect(e.slowPct).toBeCloseTo(0.3);
      expect(e.slowUntil).toBeGreaterThan(r.s.time);
      expect(e.frozenUntil).toBeGreaterThan(r.s.time);
      expect(e.hp).toBeLessThan(e.maxHp);
    }
    expect(out.slowUntil).toBe(0);
  });
  it('shadowStep: hits the enemy closest to the base anywhere; 3★ recasts on kill', () => {
    const { r, u } = setup('akane', 1, board(0, 0));
    r.debugSpawn('slime', 0, 0.5);
    const far = r.debugSpawn('slime', 4, 5.0);
    u.mana = u.maxMana;
    r.drainEvents();
    r.debugStep();
    const s = skillEvents(r.drainEvents());
    expect(s[0].targets).toEqual([far.uid]);
    expect(far.hp).toBeCloseTo(far.maxHp - 26 * 3);
    const b = mkRun();
    const a3 = b.debugAddUnit('akane', 3, board(0, 0));
    b.debugStartBattle([]);
    const tough = b.debugSpawn('orc', 1, 1.0);
    tough.hp = tough.maxHp = 1e6;
    b.debugSpawn('slime', 2, 4.0); b.debugSpawn('slime', 3, 3.0);
    a3.mana = a3.maxMana;
    b.drainEvents();
    b.debugStep();
    expect(skillEvents(b.drainEvents()).length).toBe(3);
  });
  it('chainLightning: 5 hits bouncing within 2.5 cells (10 at 3★)', () => {
    const { r, u } = setup('sera', 1);
    const es = [0, 1, 2, 3, 4, 5].map(i => r.debugSpawn('slime', 2, 2.0 - i * 0.5));
    u.mana = u.maxMana;
    r.drainEvents();
    r.debugStep();
    const s = skillEvents(r.drainEvents());
    expect(s[0].targets.length).toBe(5);
    expect(new Set(s[0].targets).size).toBe(5);
    expect(es[5].hp).toBe(es[5].maxHp);
  });
  it('invest: queues extra dice for the next prep (first cast per wave only)', () => {
    const { r, u } = setup('noa', 3);
    r.debugSpawn('slime', 2, 2.0);
    u.mana = u.maxMana;
    r.debugStep();
    expect(r.s.nextDiceBonus).toBe(2);
    r.s.enemies.forEach(e => damageEnemy(r, e, 1e9, 'magic'));
    stepUntil(r, () => r.s.phase !== 'battle');
    expect(r.s.phase).toBe('prep');
    expect(r.s.dice.values.length).toBe(5);
    expect(r.s.nextDiceBonus).toBe(0);
  });
  it('meteorShower: 8 meteors on random enemies (16 + freeze at 3★)', () => {
    const { r, u } = setup('astra', 3);
    const es = [0, 1, 2].map(l => r.debugSpawn('slime', l, 1.0));
    u.mana = u.maxMana;
    r.drainEvents();
    r.debugStep();
    const s = skillEvents(r.drainEvents());
    expect(s[0].targets.length).toBe(16);
    expect(es.some(e => e.frozenUntil > r.s.time)).toBe(true);
    const b = setup('astra', 1);
    b.r.debugSpawn('slime', 0, 1.0);
    b.u.mana = b.u.maxMana;
    b.r.drainEvents();
    b.r.debugStep();
    expect(skillEvents(b.r.drainEvents())[0].targets.length).toBe(8);
  });
  it('timeStop: freezes every enemy for v seconds; 3★ also makes them vulnerable (+50%)', () => {
    const { r, u } = setup('chrono', 3);
    const a = r.debugSpawn('slime', 0, 1.0);
    const b = r.debugSpawn('bat', 4, 0.0);
    u.mana = u.maxMana;
    r.debugStep();
    expect(a.frozenUntil).toBeCloseTo(r.s.time + 4);
    expect(b.vulnerableUntil).toBeCloseTo(r.s.time + 4);
    const y = b.y;
    r.debugStep();
    expect(b.y).toBe(y);
    const hp = a.hp;
    damageEnemy(r, a, 10, 'magic');
    expect(hp - a.hp).toBeCloseTo(15);
  });
  it('a skill without a valid target keeps mana full', () => {
    const { r, u } = setup('mio', 1);
    r.debugSpawn('slime', 0, 0.0); // out of range
    u.mana = u.maxMana;
    r.drainEvents();
    r.debugStep();
    expect(u.mana).toBe(u.maxMana);
    expect(skillEvents(r.drainEvents()).length).toBe(0);
  });
});

describe('synergies', () => {
  it('count distinct unit types on the board and buff only during battle', () => {
    const r = mkRun(TANKY);
    const a = r.debugAddUnit('mio', 1, board(1, 5));
    r.debugAddUnit('mio', 1, board(2, 5));          // copy: does not count twice
    expect(r.getState().synergies.find(s => s.id === 'arcane')!.tier).toBe(0);
    r.debugAddUnit('sera', 1, board(3, 5));
    expect(r.getState().synergies.find(s => s.id === 'arcane')).toMatchObject({ count: 2, tier: 1 });
    const baseAtk = a.atk;
    r.debugStartBattle([]);
    expect(a.atk).toBe(Math.round(baseAtk * 1.2));
  });
  it('hunter speeds up shooters', () => {
    const r = mkRun(TANKY);
    const m = r.debugAddUnit('momo', 1, board(1, 5));
    r.debugAddUnit('haru', 1, board(2, 5));
    r.debugStartBattle([]);
    expect(m.aspd).toBeCloseTo(1.25); // v0.6: hunter tier 1 = +25% (was +30%)
    expect(m.crit).toBeCloseTo(0.2);
  });
});
