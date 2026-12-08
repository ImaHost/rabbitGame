// v0.6: new skills, items, synergies, buildings / unit unlocks.
import { describe, expect, it } from 'vitest';
import { DIFFICULTY_MULT, ITEM_PRICE } from '../src/game/constants';
import { blockCount, unitBlock } from '../src/game/combat';
import { MEADOW_ASPD, VILLAGE_HP } from '../src/game/data/synergies';
import { MSG, type Run, type UnitRt } from '../src/game/run';
import {
  BUILDINGS, BUILDING_BY_ID, ITEMS, ITEM_BY_ID, STARTER_UNIT_IDS, SYNERGIES, UNIT_BY_ID, UPGRADES, UPGRADE_BY_ID,
  buyUpgrade, newMeta,
} from '../src/game/index';
import type { GameEvent } from '../src/game/types';
import { bench, board, metaWith, mkRun, stepUntil } from './helpers';

const TANKY = { tuning: { ENEMY_HP_MULT: 100 } };
const of = <K extends GameEvent['t']>(ev: GameEvent[], t: K) => ev.filter(e => e.t === t) as Extract<GameEvent, { t: K }>[];
const NO_ATTACK = 1e9;

/** A unit ready to cast on the next step, with basic attacks disabled. */
function caster(r: Run, defId: string, star: 1 | 2 | 3, pos = board(2, 4)): UnitRt {
  const u = r.debugAddUnit(defId, star, pos);
  return u;
}
function arm(u: UnitRt) { u.mana = u.maxMana; u.attackCooldown = NO_ATTACK; }
function castNow(r: Run, u: UnitRt) {
  arm(u);
  // keep the battle alive (an empty field ends the wave and resets statuses)
  if (!r.s.enemies.some(e => e.defId === 'kingSlime')) { const k = r.debugSpawn('kingSlime', 4, -3.4); k.hp = k.maxHp = 1e12; k.frozenUntil = 1e9; }
  r.drainEvents();
  r.debugStep();
  const ev = r.drainEvents();
  return { ev, skill: of(ev, 'skill').filter(s => s.uid === u.uid) };
}
/** Puts an item straight into the bag (no gold) and equips it. */
function give(r: Run, u: UnitRt, defId: string) {
  const it = { uid: r.uid(), defId };
  r.s.bag.push(it);
  const res = r.equipItem(it.uid, u.uid);
  expect(res).toEqual({ ok: true });
  return it;
}

describe('v0.6 skills', () => {
  it('groundStomp: enemies within 1.5 cells take atk×v and are stunned 0.8 s (3★ 1.5 s)', () => {
    for (const [star, stun] of [[1, 0.8], [3, 1.5]] as const) {
      const r = mkRun(TANKY);
      const u = caster(r, 'gamja', star);
      r.debugStartBattle([]);
      const a = r.debugSpawn('slime', 2, 3.0), b = r.debugSpawn('slime', 3, 3.5), far = r.debugSpawn('slime', 0, 4.0);
      const { skill } = castNow(r, u);
      expect(skill[0].skill).toBe('groundStomp');
      expect(skill[0].targets.sort()).toEqual([a.uid, b.uid].sort());
      for (const e of [a, b]) {
        expect(e.maxHp - e.hp).toBeCloseTo(u.atk * UNIT_BY_ID.gamja.skill.values[star - 1]);
        expect(e.frozenUntil).toBeCloseTo(r.s.time + stun);
      }
      expect(far.hp).toBe(far.maxHp);
      expect(skill[0].cells!.length).toBe(9);
    }
  });
  it('groundStomp keeps mana when nobody is close', () => {
    const r = mkRun(TANKY);
    const u = caster(r, 'gamja', 1);
    r.debugStartBattle([]);
    r.debugSpawn('slime', 0, 0);
    const { skill } = castNow(r, u);
    expect(skill.length).toBe(0);
    expect(u.mana).toBe(u.maxMana);
  });
  it('quickStab: 2 hits of atk×v on the current target (3★: 4)', () => {
    for (const [star, hits] of [[1, 2], [3, 4]] as const) {
      const r = mkRun(TANKY);
      const u = caster(r, 'jwinun', star);
      r.debugStartBattle([]);
      const t = r.debugSpawn('slime', 2, 3.0);
      const { ev, skill } = castNow(r, u);
      expect(skill[0].targets).toEqual([t.uid]);
      const dmg = of(ev, 'damage').filter(d => d.target === t.uid);
      expect(dmg.length).toBe(hits);
      expect(t.maxHp - t.hp).toBeCloseTo(hits * u.atk * UNIT_BY_ID.jwinun.skill.values[star - 1]);
    }
  });
  it('fortify: v less damage, reflects 30% of melee damage; 3★ holds one more enemy', () => {
    const r = mkRun(TANKY);
    const u = caster(r, 'hodu', 1, board(2, 3));
    r.debugStartBattle([]);
    const { skill } = castNow(r, u);
    expect(skill[0].targets).toEqual([u.uid]);
    expect(u.fortifyUntil).toBeCloseTo(r.s.time + 4);
    expect(unitBlock(r, u)).toBe(2);
    const orc = r.debugSpawn('orc', 2, 2.0);
    u.attackCooldown = NO_ATTACK;
    stepUntil(r, () => u.hp < u.maxHp, 200);
    const hit = 14 * DIFFICULTY_MULT.easy;
    expect(u.maxHp - u.hp).toBeCloseTo(hit * (1 - 0.3));
    expect(orc.maxHp - orc.hp).toBeCloseTo(hit * 0.3);

    const r3 = mkRun(TANKY);
    const u3 = caster(r3, 'hodu', 3, board(2, 3));
    r3.debugStartBattle([]);
    castNow(r3, u3);
    expect(u3.fortifyPct).toBeCloseTo(0.5);
    expect(unitBlock(r3, u3)).toBe(3);
    for (const y of [2.1, 1.75, 1.4, 1.05]) r3.debugSpawn('slime', 2, y);
    for (let i = 0; i < 20; i++) { u3.attackCooldown = NO_ATTACK; r3.debugStep(); }
    expect(blockCount(r3, u3.uid)).toBe(3);
    r3.s.time = u3.fortifyUntil + 1; // expired
    expect(unitBlock(r3, u3)).toBe(2);
  });
  it('snare: freezes the 2 enemies closest to the base for v s (3★: 4)', () => {
    const r = mkRun(TANKY);
    const u = caster(r, 'somsatang', 1, board(2, 6));
    r.debugStartBattle([]);
    const a = r.debugSpawn('slime', 0, 4.0), b = r.debugSpawn('bat', 4, 3.0), c = r.debugSpawn('slime', 2, 1.0);
    const { skill } = castNow(r, u);
    expect(skill[0].targets.sort()).toEqual([a.uid, b.uid].sort());
    expect(a.frozenUntil).toBeCloseTo(r.s.time + 1.5);
    expect(b.frozenUntil).toBeCloseTo(r.s.time + 1.5);
    expect(c.frozenUntil).toBe(0);
    const r3 = mkRun(TANKY);
    const u3 = caster(r3, 'somsatang', 3, board(2, 6));
    r3.debugStartBattle([]);
    for (let l = 0; l < 5; l++) r3.debugSpawn('slime', l, l * 0.5);
    expect(castNow(r3, u3).skill[0].targets.length).toBe(4);
  });
  it('pierceBolt: atk×v to every enemy in its lane incl. flying; 3★ adjacent lanes too', () => {
    const r = mkRun(TANKY);
    const u = caster(r, 'bangul', 1, board(2, 6));
    r.debugStartBattle([]);
    const a = r.debugSpawn('slime', 2, 1.0), bat = r.debugSpawn('bat', 2, -2.0), side = r.debugSpawn('slime', 3, 1.0);
    const { skill } = castNow(r, u);
    expect(skill[0].targets.sort()).toEqual([a.uid, bat.uid].sort());
    expect(a.maxHp - a.hp).toBeCloseTo(24 * 2);
    expect(side.hp).toBe(side.maxHp);
    expect(skill[0].cells!.every(c => c.lane === 2)).toBe(true);
    const r3 = mkRun(TANKY);
    const u3 = caster(r3, 'bangul', 3, board(2, 6));
    r3.debugStartBattle([]);
    r3.debugSpawn('slime', 2, 1.0); r3.debugSpawn('slime', 3, 1.0); r3.debugSpawn('slime', 1, 1.0);
    const far = r3.debugSpawn('slime', 0, 1.0);
    expect(castNow(r3, u3).skill[0].targets.length).toBe(3);
    expect(far.hp).toBe(far.maxHp);
  });
  it('pierceBolt with an empty own lane fires down its current target\'s lane', () => {
    const r = mkRun(TANKY);
    const u = caster(r, 'bangul', 1, board(0, 6));
    r.debugStartBattle([]);
    const t = r.debugSpawn('slime', 1, 3.0);
    expect(castNow(r, u).skill[0].targets).toEqual([t.uid]);
  });
  it('honeyBuff: allies within 2 cells get attack speed +v for 4 s; 3★ +20 mana', () => {
    const r = mkRun(TANKY);
    const u = caster(r, 'kkuldanji', 3, board(2, 5));
    const near = r.debugAddUnit('momo', 1, board(2, 4));
    const far = r.debugAddUnit('momo', 1, board(0, 0));
    r.debugStartBattle([]);
    r.debugSpawn('slime', 2, 1.0);
    const { skill } = castNow(r, u);
    expect(skill[0].targets.sort()).toEqual([u.uid, near.uid].sort());
    expect(near.hastePct).toBeCloseTo(0.5);
    expect(near.hasteUntil).toBeCloseTo(r.s.time + 4);
    expect(far.hasteUntil).toBe(0);
    expect(near.mana).toBe(10 + 20); // its own attack this step + 20
    expect(near.attackCooldown).toBeCloseTo(0.8 / (1.5 * (1 + MEADOW_ASPD[0]))); // 버프 직후 공격, 꿀단지·도토리 들판 시너지(SYS-003)도 곱해짐
  });
  it('shieldBash: every held enemy takes atk×v and is stunned 1.2 s; 3★ guards allies within 1.5 cells', () => {
    const r = mkRun(TANKY);
    const u = caster(r, 'bawi', 3, board(2, 3));
    const ally = r.debugAddUnit('momo', 1, board(3, 3));
    const farAlly = r.debugAddUnit('momo', 1, board(0, 3));
    r.debugStartBattle([]);
    arm(u); u.mana = 0;
    const held = [r.debugSpawn('slime', 2, 2.1), r.debugSpawn('slime', 2, 1.75)];
    for (let i = 0; i < 10; i++) { u.attackCooldown = NO_ATTACK; u.mana = 0; r.debugStep(); }
    expect(blockCount(r, u.uid)).toBe(2);
    const hp0 = held.map(e => e.hp);
    const { skill } = castNow(r, u);
    expect(skill[0].targets.sort()).toEqual(held.map(e => e.uid).sort());
    held.forEach((e, i) => {
      expect(hp0[i] - e.hp).toBeCloseTo(u.atk * 5);
      expect(e.frozenUntil).toBeCloseTo(r.s.time + 1.2);
    });
    expect(ally.guardPct).toBeCloseTo(0.4);
    expect(ally.guardUntil).toBeCloseTo(r.s.time + 3);
    expect(farAlly.guardUntil).toBe(0);
  });
  it('shieldBash keeps mana when nothing is held', () => {
    const r = mkRun(TANKY);
    const u = caster(r, 'bawi', 1, board(2, 3));
    r.debugStartBattle([]);
    r.debugSpawn('slime', 2, -2);
    expect(castNow(r, u).skill.length).toBe(0);
    expect(u.mana).toBe(u.maxMana);
  });
  it('bladeDance: up to 5 enemies within 3 cells (3★: 8, +10 mana per kill)', () => {
    const r = mkRun(TANKY);
    const u = caster(r, 'dalbit', 1, board(2, 4));
    r.debugStartBattle([]);
    const close = [0, 1, 2, 3, 4, 5].map(i => r.debugSpawn('slime', i % 5, 2.0 + i * 0.1));
    const out = r.debugSpawn('slime', 2, -1.5);
    const { skill } = castNow(r, u);
    expect(skill[0].targets.length).toBe(5);
    expect(skill[0].targets).not.toContain(close[0].uid); // lowest y of the six is skipped
    expect(out.hp).toBe(out.maxHp);
    const r3 = mkRun();
    const u3 = caster(r3, 'dalbit', 3, board(2, 4));
    r3.debugStartBattle([]);
    for (let i = 0; i < 3; i++) r3.debugSpawn('slime', i + 1, 2.5);
    const s3 = castNow(r3, u3);
    expect(s3.skill[0].targets.length).toBe(3);
    expect(of(s3.ev, 'enemyDied').length).toBe(3);
    expect(u3.mana).toBe(30);
  });
  it('arrowRain: 8 arrows into the busiest lane (3★: the two busiest lanes)', () => {
    const r = mkRun(TANKY);
    const u = caster(r, 'haneul', 1, board(2, 6));
    r.debugStartBattle([]);
    const busy = [1.0, 0.5, 0.0].map(y => r.debugSpawn('slime', 1, y));
    r.debugSpawn('slime', 3, 2.0);
    const { skill } = castNow(r, u);
    expect(skill[0].targets.length).toBe(8);
    expect(skill[0].targets.every(t => busy.some(b => b.uid === t))).toBe(true);
    const r3 = mkRun(TANKY);
    const u3 = caster(r3, 'haneul', 3, board(2, 6));
    r3.debugStartBattle([]);
    [1.0, 0.5, 0.0].forEach(y => r3.debugSpawn('slime', 1, y));
    const two = r3.debugSpawn('slime', 3, 2.0);
    const s3 = castNow(r3, u3).skill[0];
    expect(s3.targets.length).toBe(16);
    expect(s3.targets.filter(t => t === two.uid).length).toBe(8);
  });
  it('moonBlessing: all allies heal v×maxHp and take −30% damage for 3 s; 3★ revives one KO ally at 50%', () => {
    const r = mkRun(TANKY);
    const u = caster(r, 'dalqueen', 3, board(2, 5));
    const hurt = r.debugAddUnit('rina', 1, board(1, 3));
    const ko = r.debugAddUnit('momo', 2, board(3, 3));
    r.debugStartBattle([]);
    hurt.hp = 100;
    ko.hp = 0; ko.knockedOut = true;
    const { ev, skill } = castNow(r, u);
    expect(hurt.hp).toBeCloseTo(Math.min(260, 100 + 260 * 0.7));
    expect(hurt.guardPct).toBeCloseTo(0.3);
    expect(hurt.guardUntil).toBeCloseTo(r.s.time + 3);
    expect(ko.knockedOut).toBe(false);
    expect(ko.hp).toBe(Math.round(ko.maxHp * 0.5));
    expect(skill[0].targets).toContain(ko.uid);
    expect(of(ev, 'heal').some(h => h.uid === hurt.uid)).toBe(true);
    // 1★ does not revive
    const r1 = mkRun(TANKY);
    const u1 = caster(r1, 'dalqueen', 1, board(2, 5));
    const k1 = r1.debugAddUnit('rina', 1, board(1, 3));
    r1.debugStartBattle([]);
    k1.hp = 0; k1.knockedOut = true;
    castNow(r1, u1);
    expect(k1.knockedOut).toBe(true);
  });
  it('guard reductions stack multiplicatively on incoming hits', () => {
    const r = mkRun(TANKY);
    const u = r.debugAddUnit('rina', 1, board(2, 3));
    r.debugStartBattle([]);
    u.guardPct = 0.3; u.guardUntil = 1e9;
    u.attackCooldown = NO_ATTACK;
    r.debugSpawn('orc', 2, 2.0);
    stepUntil(r, () => u.hp < u.maxHp, 200);
    expect(u.maxHp - u.hp).toBeCloseTo(14 * DIFFICULTY_MULT.easy * 0.7);
  });
});

describe('v0.6 synergies', () => {
  it('six synergies, one per role', () => {
    expect(SYNERGIES.map(s => s.id)).toEqual(['guardian', 'hunter', 'arcane', 'healer', 'shadow', 'chrono', 'village', 'meadow', 'night', 'sky']);
    const r = mkRun();
    expect(r.getState().synergies.map(s => s.id)).toEqual(SYNERGIES.map(s => s.id));
  });
  it('guardian: guards get hp +30% and take −10% damage (tier 2: +60% / −20%)', () => {
    const r = mkRun(TANKY);
    const g = r.debugAddUnit('rina', 1, board(2, 3));
    r.debugAddUnit('gamja', 1, board(0, 3));
    const shooter = r.debugAddUnit('momo', 1, board(2, 6));
    expect(r.getState().synergies.find(s => s.id === 'guardian')).toMatchObject({ count: 2, tier: 1 });
    r.debugStartBattle([]);
    expect(g.maxHp).toBe(Math.round(260 * 1.3));
    expect(g.dmgTaken).toBeCloseTo(0.9);
    expect(shooter.dmgTaken).toBe(1);
    g.attackCooldown = NO_ATTACK;
    r.debugSpawn('orc', 2, 2.0);
    stepUntil(r, () => g.hp < g.maxHp, 200);
    expect(g.maxHp - g.hp).toBeCloseTo(14 * DIFFICULTY_MULT.easy * 0.9);
    const r4 = mkRun(TANKY);
    const g4 = r4.debugAddUnit('rina', 1, board(0, 3));
    ['gamja', 'hodu', 'bawi'].forEach((id, i) => r4.debugAddUnit(id, 1, board(i + 1, 3)));
    r4.debugStartBattle([]);
    expect(g4.dmgTaken).toBeCloseTo(0.8);
    expect(g4.maxHp).toBe(Math.round(260 * 1.6 * (1 + VILLAGE_HP[0]))); // 콩떡·호두·바위 = 마을 3마리(SYS-003)
  });
  it('shadow: assassins crit +20% and crit damage +0.3', () => {
    const r = mkRun(TANKY);
    const a = r.debugAddUnit('akane', 1, board(1, 4));
    r.debugAddUnit('jwinun', 1, board(2, 4));
    r.debugStartBattle([]);
    expect(a.crit).toBeCloseTo(0.1 + 0.2);
    expect(a.critDmg).toBeCloseTo(0.3);
  });
  it('healer tier 2 (4 supports): mana +50% and hp +15% for every unit', () => {
    const r = mkRun(TANKY);
    const m = r.debugAddUnit('momo', 1, board(0, 6));
    ['sora', 'noa', 'kkuldanji', 'dalqueen'].forEach((id, i) => r.debugAddUnit(id, 1, board(i + 1, 6)));
    r.debugStartBattle([]);
    expect(m.manaMult).toBeCloseTo(1.5);
    expect(m.maxHp).toBe(Math.round(100 * 1.15));
  });
  it('chrono: 2 control units slow every enemy by 15%', () => {
    const r = mkRun(TANKY);
    r.debugAddUnit('chrono', 1, board(0, 6));
    r.debugAddUnit('somsatang', 1, board(1, 6));
    expect(r.getState().synergies.find(s => s.id === 'chrono')!.tier).toBe(1);
    r.debugStartBattle([]);
    expect(r.enemySpeedMult).toBeCloseTo(0.85);
    const e = r.debugSpawn('slime', 4, -3);
    const y0 = e.y;
    r.debugStep();
    expect(e.y - y0).toBeCloseTo(0.5 * 0.85 * 0.05);
    // without the synergy
    const r2 = mkRun(TANKY);
    r2.debugAddUnit('chrono', 1, board(0, 6));
    r2.debugStartBattle([]);
    expect(r2.enemySpeedMult).toBe(1);
  });
});

describe('v0.6 items', () => {
  it('exactly the 8 items of the spec', () => {
    expect(ITEMS.map(i => [i.id, i.tier, i.price])).toEqual([
      ['carrotSword', 1, 3], ['acornHelm', 1, 3], ['featherBoots', 1, 3], ['honeyPotion', 2, 4],
      ['cloverCharm', 2, 4], ['stickyJam', 2, 4], ['thornVest', 3, 6], ['goldenCarrot', 3, 6],
    ]);
    expect(ITEM_PRICE).toEqual([3, 4, 6]);
  });
  it('buyItem: into the bag, spends gold, empties the offer; fails with no item / no gold / full bag', () => {
    const r = mkRun();
    const sh = r.s.shop;
    expect(sh.item).not.toBeNull();
    expect(ITEM_BY_ID[sh.item!.defId].tier).toBe(1);
    r.s.gold = 2;
    expect(r.buyItem()).toEqual({ ok: false, reason: MSG.noGold });
    r.s.gold = 20;
    const defId = sh.item!.defId, price = sh.item!.price;
    expect(r.buyItem()).toEqual({ ok: true });
    expect(r.s.gold).toBe(20 - price);
    expect(r.s.bag.map(i => i.defId)).toEqual([defId]);
    expect(of(r.drainEvents(), 'itemBought')).toEqual([{ t: 'itemBought', itemUid: r.s.bag[0].uid, defId }]);
    expect(sh.item).toBeNull();
    expect(r.buyItem()).toEqual({ ok: false, reason: MSG.noItem });
    expect(r.toggleItemLock()).toEqual({ ok: false, reason: MSG.noItem });
    for (let i = 0; i < 3; i++) r.s.bag.push({ uid: r.uid(), defId: 'carrotSword' });
    sh.item = { defId: 'acornHelm', price: 3, locked: false };
    expect(r.buyItem()).toEqual({ ok: false, reason: MSG.bagFull });
  });
  it('equipItem: stats apply at once (atk/hp % additive), max 3 per unit, prep only', () => {
    const r = mkRun();
    const u = r.debugAddUnit('rina', 1, bench(0)); // bench units can be equipped too
    give(r, u, 'carrotSword');
    expect(u.atk).toBe(12);
    give(r, u, 'carrotSword');
    expect(u.atk).toBe(14); // 10 × (1 + 0.2 + 0.2)
    give(r, u, 'acornHelm');
    expect(u.maxHp).toBe(325);
    expect(u.hp).toBe(325);
    const extra = { uid: r.uid(), defId: 'featherBoots' };
    r.s.bag.push(extra);
    expect(r.equipItem(extra.uid, u.uid)).toEqual({ ok: false, reason: MSG.itemsFull });
    expect(r.equipItem(9999, u.uid)).toEqual({ ok: false, reason: MSG.noBagItem });
    expect(r.equipItem(extra.uid, 9999)).toEqual({ ok: false, reason: MSG.noUnit });
    const ev = r.drainEvents();
    expect(of(ev, 'itemEquipped').length).toBe(3);
    r.debugStartBattle([]);
    expect(r.equipItem(extra.uid, u.uid)).toEqual({ ok: false, reason: MSG.notPrep });
    // v0.9: the shop stays open during the wave (equipping is still prep-only)
    expect((r.buyItem() as { reason?: string }).reason).not.toBe(MSG.notPrep);
  });
  it('item stats: block, crit on magic units, aspd × synergy, mana; kept through prep recompute', () => {
    const r = mkRun(TANKY);
    const g = r.debugAddUnit('rina', 1, board(2, 3));
    give(r, g, 'goldenCarrot');
    expect(g.block).toBe(3);
    expect(unitBlock(r, g)).toBe(3);
    expect(g.maxHp).toBe(Math.round(260 * 1.2));
    const mage = r.debugAddUnit('mio', 1, board(0, 6));
    expect(mage.crit).toBe(0);
    give(r, mage, 'cloverCharm');
    expect(mage.crit).toBeCloseTo(0.15);
    give(r, mage, 'honeyPotion');
    expect(mage.manaMult).toBeCloseTo(1.35);
    const m = r.debugAddUnit('momo', 1, board(1, 6));
    r.debugAddUnit('haru', 1, board(3, 6));
    give(r, m, 'featherBoots');
    expect(m.aspd).toBeCloseTo(1.2);
    r.debugStartBattle([]);
    expect(m.aspd).toBeCloseTo(1.2 * 1.25); // hunter stacks on top at battle start
    for (const y of [2.1, 1.75, 1.4, 1.05]) r.debugSpawn('slime', 2, y);
    for (let i = 0; i < 20; i++) { g.attackCooldown = NO_ATTACK; r.debugStep(); }
    expect(blockCount(r, g.uid)).toBe(3);
    // wave end → next prep recomputes: items stay applied, synergy buffs gone
    r.s.enemies = []; r.spawns = []; r.debugStep();
    expect(r.s.phase).toBe('prep');
    expect(m.aspd).toBeCloseTo(1.2);
    expect(g.block).toBe(3);
  });
  it('stickyJam slows on hit; thornVest reflects 35% of melee damage', () => {
    const r = mkRun(TANKY);
    const m = r.debugAddUnit('momo', 1, board(2, 5));
    give(r, m, 'stickyJam');
    const g = r.debugAddUnit('rina', 1, board(0, 3));
    give(r, g, 'thornVest');
    r.debugStartBattle([]);
    const t = r.debugSpawn('slime', 2, 3.0);
    r.debugStep();
    expect(t.slowPct).toBeCloseTo(0.25);
    expect(t.slowUntil).toBeCloseTo(r.s.time + 1);
    g.attackCooldown = NO_ATTACK;
    const orc = r.debugSpawn('orc', 0, 2.0);
    stepUntil(r, () => g.hp < g.maxHp, 200);
    expect(orc.maxHp - orc.hp).toBeCloseTo(14 * DIFFICULTY_MULT.easy * 0.35);
  });
  it('merge: consumed items move to the survivor; above 3 go to the bag (may overflow)', () => {
    const r = mkRun();
    const a = r.debugAddUnit('momo', 1, board(1, 5));
    const b = r.debugAddUnit('momo', 1, bench(0));
    const c = r.debugAddUnit('momo', 1, bench(1));
    give(r, a, 'carrotSword'); give(r, a, 'acornHelm');
    give(r, b, 'featherBoots'); give(r, b, 'stickyJam');
    give(r, c, 'cloverCharm');
    for (let i = 0; i < 4; i++) r.s.bag.push({ uid: r.uid(), defId: 'carrotSword' });
    r.resolveMerges();
    expect(r.s.units.length).toBe(1);
    expect(a.star).toBe(2);
    expect(a.items.length).toBe(3);
    expect(a.items.slice(0, 2).map(i => i.defId)).toEqual(['carrotSword', 'acornHelm']);
    expect(r.s.bag.length).toBe(6); // 4 + 2 overflow
    const all = [...a.items, ...r.s.bag].map(i => i.uid);
    expect(new Set(all).size).toBe(9);
    expect(a.atk).toBe(Math.round(12 * 1.8 * 1.2));
  });
  it('sell: the unit\'s items return to the bag, even past its cap', () => {
    const r = mkRun();
    const u = r.debugAddUnit('rina', 1, bench(0));
    give(r, u, 'carrotSword'); give(r, u, 'thornVest');
    for (let i = 0; i < 4; i++) r.s.bag.push({ uid: r.uid(), defId: 'acornHelm' });
    expect(r.sell(u.uid).ok).toBe(true);
    expect(r.s.bag.length).toBe(6);
    expect(r.s.bag.slice(4).map(i => i.defId)).toEqual(['carrotSword', 'thornVest']);
  });
  it('item offers are tiered by shop level', () => {
    const r = mkRun();
    const tiersAt = (lv: number) => {
      r.s.shop.level = lv; r.updateOdds();
      const seen = new Set<number>();
      for (let i = 0; i < 80; i++) { r.s.gold = 100; r.rerollShop(); seen.add(ITEM_BY_ID[r.s.shop.item!.defId].tier); }
      return [...seen].sort();
    };
    expect(tiersAt(1)).toEqual([1]);
    expect(tiersAt(2)).toEqual([1]);
    expect(tiersAt(3)).toEqual([1, 2]);
    expect(tiersAt(4)).toEqual([1, 2]);
    expect(tiersAt(5)).toEqual([1, 2, 3]);
    expect(tiersAt(6)).toEqual([1, 2, 3]);
  });
  it('item lock: survives shop rerolls and the next prep refresh (then unlocks)', () => {
    const r = mkRun();
    const offer = r.s.shop.item!;
    expect(r.toggleItemLock()).toEqual({ ok: true });
    expect(offer.locked).toBe(true);
    for (let i = 0; i < 5; i++) { r.s.gold = 100; r.rerollShop(); expect(r.s.shop.item).toBe(offer); }
    r.debugStartBattle([]); r.debugStep();
    expect(r.s.phase).toBe('prep');
    expect(r.s.shop.item).toBe(offer);
    expect(offer.locked).toBe(false);
    const seen = new Set<string>();
    for (let i = 0; i < 20; i++) { r.s.gold = 100; r.rerollShop(); seen.add(r.s.shop.item!.defId); }
    expect(seen.size).toBeGreaterThan(1);
  });
  it('item offers are deterministic per seed', () => {
    const seq = () => {
      const r = mkRun({ seed: 5 });
      const out: string[] = [];
      for (let i = 0; i < 10; i++) { r.s.gold = 100; r.rerollShop(); out.push(r.s.shop.item!.defId); }
      return out.join(',');
    };
    expect(seq()).toBe(seq());
  });
  it('market itemDiscount: −1 gold per item (min 1)', () => {
    const r = mkRun({ meta: metaWith('unseal', 'freeShopReroll', 'itemDiscount') });
    expect(r.s.shop.item!.price).toBe(ITEM_PRICE[ITEM_BY_ID[r.s.shop.item!.defId].tier - 1] - 1);
    expect(r.itemPrice('carrotSword')).toBe(2);
    const r2 = mkRun({ meta: metaWith('unseal', 'freeShopReroll', 'itemDiscount'), tuning: { ITEM_PRICE: [1, 1, 1] } });
    expect(r2.itemPrice('thornVest')).toBe(1);
  });
});

describe('v0.6 buildings and unit unlocks', () => {
  it('every UpgradeDef belongs to exactly one building; levels chain in order', () => {
    const ids = BUILDINGS.flatMap(b => b.levels);
    expect(ids.slice().sort()).toEqual(UPGRADES.map(u => u.id).sort());
    expect(new Set(ids).size).toBe(ids.length);
    expect(BUILDINGS.map(b => b.id)).toEqual(['townHall', 'carrotBarn', 'fence', 'trainingYard', 'market', 'cloverShrine', 'library', 'bunnySchool']);
    for (const b of BUILDINGS) {
      b.levels.forEach((id, i) => {
        const req = UPGRADE_BY_ID[id].requires;
        if (i > 0) expect(req).toEqual([b.levels[i - 1]]);
        else expect(req).toEqual(b.id === 'townHall' ? [] : ['unseal']);
      });
    }
    expect(BUILDING_BY_ID.bunnySchool.levels).toEqual(['school1', 'school2', 'school3', 'school4']);
  });
  it('buying follows the chain', () => {
    const m = newMeta();
    m.shards = 1000;
    expect(buyUpgrade(m, 'school1').ok).toBe(false);
    expect(buyUpgrade(m, 'unseal').ok).toBe(true);
    expect(buyUpgrade(m, 'school2').ok).toBe(false);
    expect(buyUpgrade(m, 'school1').ok).toBe(true);
    expect(buyUpgrade(m, 'school2').ok).toBe(true);
    expect(buyUpgrade(m, 'bagPlus').ok).toBe(false);
    expect(buyUpgrade(m, 'baseHp').ok).toBe(true); // fence no longer needs the carrot barn
    expect(buyUpgrade(m, 'baseHp2').ok).toBe(true);
  });
  it('unlockedUnits = starters + building unlocks; the shop only offers unlocked units', () => {
    const sample = (meta: ReturnType<typeof newMeta>) => {
      const r = mkRun({ meta });
      const seen = new Set<string>();
      for (let i = 0; i < 300; i++) { r.s.gold = 100; r.rerollShop(); r.s.shop.slots.forEach(o => o && seen.add(o.defId)); }
      return { r, seen };
    };
    const a = sample(newMeta());
    expect(a.r.s.unlockedUnits).toEqual(STARTER_UNIT_IDS);
    expect([...a.seen].every(id => STARTER_UNIT_IDS.includes(id))).toBe(true);
    expect(a.seen.has('rina') && a.seen.has('momo')).toBe(true);
    const b = sample(metaWith('unseal', 'school1'));
    expect(b.r.s.unlockedUnits).toContain('gamja');
    expect(b.r.s.unlockedUnits.length).toBe(12);
    expect(b.seen.has('gamja') && b.seen.has('jwinun')).toBe(true);
    expect(b.seen.has('hodu')).toBe(false);
  });
  it('the free starter unit is a common from the unlocked pool', () => {
    for (let seed = 1; seed <= 30; seed++) {
      const r = mkRun({ seed, tuning: { STARTER_UNIT: true } });
      expect(['rina', 'momo']).toContain(r.s.units[0].defId);
    }
    const seen = new Set<string>();
    for (let seed = 1; seed <= 60; seed++) seen.add(mkRun({ seed, meta: metaWith('unseal', 'school1'), tuning: { STARTER_UNIT: true } }).s.units[0].defId);
    expect([...seen].every(id => UNIT_BY_ID[id].rarity === 'common')).toBe(true);
    expect(seen.has('gamja') || seen.has('jwinun')).toBe(true);
  });
  it('meta bench/bag upgrades', () => {
    const r = mkRun({ meta: metaWith('unseal', 'deploy1', 'deploy2', 'benchPlus', 'freeShopReroll', 'itemDiscount', 'bagPlus') });
    expect(r.s.benchSlots).toBe(7);
    expect(r.s.bagSlots).toBe(5);
    expect(mkRun().s.bagSlots).toBe(4);
  });
});
