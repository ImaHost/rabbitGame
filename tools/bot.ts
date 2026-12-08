// Headless balance bot. Plays a run using ONLY the RunController API.
import type { Pos, RunController, RunSnapshot, UnitInstance } from '../src/game/types';
import { UNIT_BY_ID } from '../src/game/data/units';
import { ITEM_BY_ID } from '../src/game/data/items';
import { ITEMS_PER_UNIT } from '../src/game/constants';
import { RARITY_RANK } from '../src/game/shop';

const RANK: Record<string, number> = { common: 1, rare: 2, magic: 3, unique: 4, legendary: 5 };
const GUARD_LANES = [2, 1, 3, 0, 4];
const BACK_LANES = [2, 1, 3, 0, 4];

export interface BotResult {
  cleared: boolean;
  waveReached: number;        // 20 on clear, else the wave that was lost
  goldEarned: number;         // dice (after rerolls) + interest + wave bonus gold
  shopLevel: number;
  stars: [number, number, number]; // count of owned units by star at the end
  shards: number;
  battleSeconds: number;
  stuck: boolean;             // battle safety cap hit
}

export interface BotOptions { maxBattleSeconds?: number; dt?: number }

const strength = (u: { defId: string; star: number }) => RANK[UNIT_BY_ID[u.defId].rarity] * u.star;
const isGuard = (u: { defId: string }) => UNIT_BY_ID[u.defId].block >= 2;

export function playRun(run: RunController, opts: BotOptions = {}): BotResult {
  const maxBattle = opts.maxBattleSeconds ?? 900;
  const dt = opts.dt ?? 0.05;
  let goldEarned = 0;
  let battleSeconds = 0;
  let stuck = false;
  const st = () => run.getState();

  for (let guard = 0; guard < 1000; guard++) {
    const s = st();
    if (s.phase === 'victory' || s.phase === 'defeat') break;
    if (s.phase === 'reward') {
      run.chooseRelic(s.relicChoices![0]);
      run.drainEvents();
      continue;
    }
    if (s.phase === 'prep') {
      prepTurn(run);
      goldEarned += st().dice.baseGold + st().dice.comboGold;
      run.startBattle();
      run.drainEvents();
      continue;
    }
    // battle
    const wave = s.wave;
    let t = 0;
    while (st().phase === 'battle' && t < maxBattle) {
      run.tick(dt);
      t += dt;
      useVillageSkills(run);
      for (const e of run.drainEvents()) {
        if (e.t === 'waveCleared') goldEarned += e.interest + e.bonusGold;
      }
    }
    battleSeconds += t;
    if (st().phase === 'battle') { stuck = true; break; }
    void wave;
  }

  const s = st();
  const stars: [number, number, number] = [0, 0, 0];
  for (const u of s.units) stars[u.star - 1]++;
  return {
    cleared: s.phase === 'victory',
    waveReached: s.phase === 'victory' ? s.totalWaves : s.wave,
    goldEarned,
    shopLevel: s.shop.level,
    stars,
    shards: s.shardsEarned,
    battleSeconds,
    stuck,
  };
}

// ----------------------------------------------------------------------------- prep
export function prepTurn(run: RunController): void {
  const st = () => run.getState();

  // 1) dice: roll, then spend free rerolls on the lowest die (a reroll only ever raises income)
  if (!st().dice.rolled) run.rollDice();
  for (let i = 0; i < 20; i++) {
    const d = st().dice;
    if (d.locked || d.freeRerollsLeft <= 0) break;
    let idx = -1;
    d.values.forEach((v, k) => { if (v <= 4 && (idx < 0 || v < d.values[idx])) idx = k; });
    if (idx < 0) break;
    if (!run.rerollDie(idx).ok) break;
  }
  // 1b) SYS-005: 보스·정예 웨이브엔 가장 큰 주사위를 공격력으로 바침
  if (st().waveKind !== 'normal') {
    const v = st().dice.values;
    run.channelDie(v.indexOf(Math.max(...v)));
  }

  // 2) shop level
  for (let i = 0; i < 6; i++) {
    const s = st();
    const c = s.shop.levelUpCost;
    if (c === null || s.gold < c + 6 || s.wave < 2 * s.shop.level) break;
    if (!run.levelUpShop().ok) break;
  }

  // 3) buy (+ up to 3 rerolls while nothing useful was bought)
  place(run);
  let useful = buyPass(run);
  let rerolls = 0;
  while (!useful && rerolls < 3) {
    const s = st();
    if (!(s.gold >= 10 || s.shop.rerollCost === 0)) break;
    if (!run.rerollShop().ok) break;
    rerolls++;
    useful = buyPass(run);
  }

  // 4) placement
  place(run);

  // 4b) SYS-002: spare gold gambles 1★ board units up (highest rarity first). 2★ gambles risk a drop, so the bot skips them.
  for (let i = 0; i < 10; i++) {
    const s = st();
    const u = s.units.filter(x => x.pos.kind === 'board' && x.star === 1)
      .sort((a, b) => RARITY_RANK[UNIT_BY_ID[b.defId].rarity] - RARITY_RANK[UNIT_BY_ID[a.defId].rarity])[0];
    const q = u && run.enhanceQuote(u.uid);
    if (!u || !q || s.gold < q.cost + 6) break;
    if (!run.enhance(u.uid).ok) break;
  }

  // 5) items: spare gold after units buys the item offer; every bag item is equipped right away
  itemTurn(run);
}

const DEFENSIVE = (defId: string) => {
  const st = ITEM_BY_ID[defId]?.stats ?? {};
  return !!(st.block || st.reflectPct || (st.hpPct && !st.atkPct));
};

/** Buys the shop's item when gold allows, then equips bag items onto the strongest fitting board unit. */
export function itemTurn(run: RunController): void {
  const st = () => run.getState();
  const s0 = st();
  const it = s0.shop.item;
  if (it && s0.gold >= it.price && s0.bag.length < s0.bagSlots) run.buyItem();
  for (const item of st().bag.slice()) {
    const s = st();
    const free = s.units.filter(u => u.pos.kind === 'board' && (u.items?.length ?? 0) < ITEMS_PER_UNIT)
      .sort((a, b) => strength(b) - strength(a) || a.uid - b.uid);
    if (!free.length) break;
    const want = DEFENSIVE(item.defId) ? free.filter(isGuard) : free.filter(u => !isGuard(u));
    const target = (want[0] ?? free[0]);
    run.equipItem(item.uid, target.uid);
  }
}

/** Buys by priority until nothing more is worth buying. Returns true if a merge-completer or copy was bought. */
function buyPass(run: RunController): boolean {
  const st = () => run.getState();
  let useful = false;
  for (let iter = 0; iter < 10; iter++) {
    const s = st();
    const freeBench = benchFree(s);
    type Cand = { slot: number; tier: number; rank: number; price: number; defId: string };
    const cands: Cand[] = [];
    s.shop.slots.forEach((o, slot) => {
      if (!o || o.price > s.gold) return;
      const ones = s.units.filter(u => u.defId === o.defId && u.star === 1).length;
      const any = s.units.some(u => u.defId === o.defId && u.star < 3);
      const tier = ones >= 2 ? 3 : any ? 2 : 1;
      cands.push({ slot, tier, rank: RANK[UNIT_BY_ID[o.defId].rarity], price: o.price, defId: o.defId });
    });
    cands.sort((a, b) => b.tier - a.tier || b.rank - a.rank || a.slot - b.slot);
    let bought = false;
    for (const c of cands) {
      if (c.tier === 3) { if (run.buy(c.slot).ok) { bought = true; useful = true; } break; }
      if (freeBench > 0) {
        if (run.buy(c.slot).ok) { bought = true; if (c.tier === 2) useful = true; place(run); break; }
        continue;
      }
      // need space: sell the weakest unit if it is weaker than the candidate (copies: not weaker-or-equal)
      const weakest = weakestUnit(s, c.defId);
      if (!weakest) continue;
      const ws = strength(weakest);
      const okToSell = c.tier === 2 ? ws <= c.rank : ws < c.rank;
      if (!okToSell) continue;
      if (!run.sell(weakest.uid).ok) continue;
      if (run.buy(c.slot).ok) { bought = true; if (c.tier === 2) useful = true; place(run); }
      break;
    }
    if (!bought) break;
  }
  return useful;
}

function benchFree(s: Readonly<RunSnapshot>): number {
  const used = new Set(s.units.filter(u => u.pos.kind === 'bench').map(u => (u.pos as { slot: number }).slot));
  let n = 0;
  for (let i = 0; i < s.benchSlots; i++) if (!used.has(i)) n++;
  return n;
}

function weakestUnit(s: Readonly<RunSnapshot>, exceptDefId: string): UnitInstance | null {
  let best: UnitInstance | null = null;
  for (const u of s.units) {
    if (u.defId === exceptDefId) continue;
    if (!best) { best = u; continue; }
    const a = strength(u), b = strength(best);
    const ca = s.units.filter(x => x.defId === u.defId).length, cb = s.units.filter(x => x.defId === best!.defId).length;
    if (a < b || (a === b && (ca < cb || (ca === cb && u.uid < best.uid)))) best = u;
  }
  return best;
}

// ----------------------------------------------------------------------------- placement
export function place(run: RunController): void {
  const s = run.getState();
  const units = s.units.slice().sort((a, b) => strength(b) - strength(a) || a.uid - b.uid);
  const chosen = units.slice(0, s.deployCap);
  const chosenSet = new Set(chosen.map(u => u.uid));

  // targets
  const target = new Map<number, Pos>();
  const guardCells: Pos[] = [];
  for (const row of [2, 3, 1]) for (const lane of GUARD_LANES) guardCells.push({ kind: 'board', lane, row });
  const backCells: Pos[] = [];
  for (const row of [5, 6, 4]) for (const lane of BACK_LANES) backCells.push({ kind: 'board', lane, row });
  let gi = 0, bi = 0;
  for (const u of chosen) target.set(u.uid, isGuard(u) ? guardCells[gi++] : backCells[bi++]);

  // 1) non-chosen board units -> bench
  for (const u of s.units) {
    if (u.pos.kind !== 'board' || chosenSet.has(u.uid)) continue;
    let slot = -1;
    const cur = run.getState();
    const used = new Set(cur.units.filter(x => x.pos.kind === 'bench').map(x => (x.pos as { slot: number }).slot));
    for (let i = 0; i < cur.benchSlots; i++) if (!used.has(i)) { slot = i; break; }
    if (slot < 0) {
      const swap = cur.units.find(x => x.pos.kind === 'bench' && chosenSet.has(x.uid));
      if (!swap) continue;
      slot = (swap.pos as { slot: number }).slot;
    }
    run.move(u.uid, { kind: 'bench', slot });
  }
  // 2) chosen -> target cells
  for (const u of chosen) {
    const t = target.get(u.uid)!;
    run.move(u.uid, t);
  }
}

/** SYS-004: 적이 많아지면 응원, 적이 가까이 오면 가장 위험한 줄에 당근 폭탄. */
function useVillageSkills(run: RunController): void {
  const s = run.getState();
  const live = s.enemies.filter(e => e.hp > 0);
  if (s.villageSkills.cheer > 0 && live.length >= 5) run.useVillageSkill('cheer');
  if (s.villageSkills.carrotBomb > 0) {
    const hpByLane = [0, 0, 0, 0, 0];
    for (const e of live) if (e.y >= 3) hpByLane[e.lane] += e.hp;
    const lane = hpByLane.indexOf(Math.max(...hpByLane));
    if (hpByLane[lane] > 0) run.useVillageSkill('carrotBomb', lane);
  }
}
