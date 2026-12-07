// Fixed-step battle simulation (SPEC §Coordinates, §Units, §Skills, §Enemies).
// One call to stepBattle() advances the battle by exactly TICK seconds.
import type { DamageType, GameEvent, UnitDef } from './types';
import { LANES } from './types';
import { ENEMY_BY_ID } from './data/enemies';
import { UNIT_BY_ID } from './data/units';
import type { EnemyRt, Run, UnitRt } from './run';

export const BASE_LINE = 6.8;           // enemy y >= this reaches the base
export const BLOCK_WINDOW = 0.85;       // a unit's front edge: enemies stop at unit.row - 0.85
export const QUEUE_GAP = 0.35;          // ground enemies keep this spacing in a lane (no overtaking)
export const SPAWN_Y = -3.4;            // v0.6: enemies walk through 3 approach rows (y -3..-1) before row 0
export const VULNERABLE_MULT = 1.5;
export const FROST_SLOW_PCT = 0.3;
export const CHAIN_BOUNCE_RANGE = 2.5;
export const POISON_SPREAD_RANGE = 1.5;
export const RANGED_THRESHOLD = 1.5;    // attack event 'ranged' when unit range > this
/** lowest row reported in skill `cells` (the top approach row; rows -3..-1 are above the board) */
export const MIN_CELL_ROW = -3;
// ---- v0.6 skill numbers (magnitudes per star live in UnitDef.skill.values) ----
export const STOMP_RANGE = 1.5, STOMP_STUN = 0.8, STOMP_STUN_3 = 1.5;
export const QUICKSTAB_HITS = 2, QUICKSTAB_HITS_3 = 4;
export const FORTIFY_REFLECT = 0.3;
export const SNARE_COUNT = 2, SNARE_COUNT_3 = 4;
export const HONEY_RANGE = 2, HONEY_MANA_3 = 20;
export const BASH_STUN = 1.2, BASH_GUARD_RANGE = 1.5, BASH_GUARD_PCT = 0.4, BASH_GUARD_SECONDS = 3;
export const BLADE_RANGE = 3, BLADE_TARGETS = 5, BLADE_TARGETS_3 = 8, BLADE_MANA_PER_KILL = 10;
export const ARROW_RAIN_ARROWS = 8;
export const MOON_GUARD_PCT = 0.3, MOON_REVIVE_HP = 0.5;
const POISON_EVENT_TICKS = 10;          // poison damage is reported in one 'damage' event per 0.5 s
const EPS = 1e-9;

type SkillEvent = Extract<GameEvent, { t: 'skill' }>;

// =============================================================================== step
export function stepBattle(r: Run): void {
  const s = r.s;
  r.stepNo++;
  s.time = r.stepNo * r.T.TICK;
  const time = s.time;

  // 1) scheduled spawns
  while (r.spawnIdx < r.spawns.length && r.spawns[r.spawnIdx].at <= time + EPS) {
    const sp = r.spawns[r.spawnIdx++];
    r.spawnEnemy(sp.enemyId, sp.lane, SPAWN_Y, !!sp.elite);
  }

  // 2) poison
  for (let i = 0; i < s.enemies.length; i++) {
    const e = s.enemies[i];
    if (e.dead) continue;
    if (e.poisonUntil > time + EPS && e.poisonDps > 0) {
      damageEnemy(r, e, e.poisonDps * r.T.TICK, 'magic', true);
    } else if (e.poisonAcc > 0) {
      flushPoison(r, e);
    }
  }

  // 3) enemies: move / block / attack / reach base
  for (let i = 0; i < s.enemies.length; i++) {
    const e = s.enemies[i];
    if (e.dead) continue;
    enemyAct(r, e);
    if (s.phase !== 'battle') return; // defeat
  }

  // 4) units (uid order == creation order of s.units)
  for (const u of s.units) {
    if (u.pos.kind !== 'board' || u.knockedOut) continue;
    unitAct(r, u);
  }

  // 5) cleanup + end check
  s.enemies = s.enemies.filter(e => !e.dead);
  s.enemiesRemaining = (r.spawns.length - r.spawnIdx) + s.enemies.length;
  if (r.spawnIdx >= r.spawns.length && s.enemies.length === 0) r.endWave();
}

// =============================================================================== enemies
function enemyAct(r: Run, e: EnemyRt): void {
  const s = r.s, time = s.time, T = r.T;
  if (e.frozenUntil > time + EPS) return;
  const def = ENEMY_BY_ID[e.defId];

  if (e.blockedBy !== null) {
    const u = r.unitByUid(e.blockedBy);
    if (!u || u.knockedOut || u.pos.kind !== 'board') e.blockedBy = null;
  }

  const slow = e.slowUntil > time + EPS ? e.slowPct : 0;
  const want = e.y + def.speed * (1 - slow) * r.enemySpeedMult * T.TICK;
  let ny = want;

  if (!e.flying) {
    // a standing unit is a wall: ground enemies can never walk through it
    const wall = nextWall(r, e);
    const stopY = wall ? (wall.pos as { row: number }).row - BLOCK_WINDOW : Infinity;
    if (ny > stopY) ny = Math.max(e.y, stopY);
    // no overtaking: keep QUEUE_GAP behind the nearest ground enemy ahead in this lane
    const ahead = enemyAhead(r, e);
    if (ahead && ny > ahead.y - QUEUE_GAP) ny = Math.max(e.y, ahead.y - QUEUE_GAP);
    e.y = ny;
    // engaged enemies keep closing in (the queue never freezes); they only swing while in contact:
    // touching the wall, or pressed against an enemy that is itself in contact with the same wall
    const atWall = !!wall && e.y >= stopY - EPS;
    const touching = !!(ahead && wall && ahead.blockedBy === wall.uid && ahead.inContact && e.y >= ahead.y - QUEUE_GAP - EPS);
    e.inContact = atWall || touching;
    if (e.blockedBy !== null && (!wall || wall.uid !== e.blockedBy)) e.blockedBy = null;
    if (wall && e.blockedBy === null && e.inContact && blockCount(r, wall.uid) < unitBlock(r, wall)) {
      e.blockedBy = wall.uid; e.atkTimer = 0;
    }
    if (e.blockedBy !== null && wall) {
      if (e.inContact) {
        e.atkTimer -= T.TICK;
        if (e.atkTimer <= EPS) {
          e.atkTimer = def.atkInterval;
          enemyHitsUnit(r, e, wall, def.atk * Math.pow(T.ATK_GROWTH, s.wave - 1) * (T.DIFFICULTY_MULT[s.difficulty] ?? 1) * (e.elite ? T.ELITE_ATK_MULT : 1));
        }
      }
      return;
    }
  } else {
    e.y = ny;
  }

  if (e.y >= BASE_LINE - EPS) {
    e.dead = true;
    e.blockedBy = null;
    s.baseHp = Math.max(0, s.baseHp - e.baseDamage);
    r.emit({ t: 'baseHit', amount: e.baseDamage, hp: s.baseHp, lane: e.lane });
    if (s.baseHp <= 0) r.defeat();
  }
}

/** First non-KO board unit at/below the enemy in its lane (the next wall it will meet). */
export function nextWall(r: Run, e: EnemyRt): UnitRt | null {
  let best: UnitRt | null = null;
  for (const u of r.s.units) {
    if (u.pos.kind !== 'board' || u.knockedOut || u.pos.lane !== e.lane) continue;
    if (u.pos.row < e.y - EPS) continue; // already passed
    if (!best || u.pos.row < (best.pos as { row: number }).row) best = u;
  }
  return best;
}

/** Compat: the wall that would block this enemy right now (inside the window, capacity left), else null. */
export function findBlocker(r: Run, e: EnemyRt): UnitRt | null {
  const w = nextWall(r, e);
  if (!w || w.pos.kind !== 'board') return null;
  if (e.y < w.pos.row - BLOCK_WINDOW - EPS) return null;
  return blockCount(r, w.uid) < unitBlock(r, w) ? w : null;
}

/** Effective number of enemies a unit holds: UnitDef.block + items, +1 while a 3★ fortify is active. */
export function unitBlock(r: Run, u: UnitRt): number {
  const base = u.block ?? UNIT_BY_ID[u.defId].block;
  return base + (u.fortifyUntil > r.s.time + EPS ? u.fortifyBlock : 0);
}

/** Nearest living ground enemy strictly ahead (larger y) in the same lane. */
function enemyAhead(r: Run, e: EnemyRt): EnemyRt | null {
  let best: EnemyRt | null = null;
  for (const o of r.s.enemies) {
    if (o === e || o.dead || o.flying || o.lane !== e.lane || o.y <= e.y + EPS) continue;
    if (!best || o.y < best.y) best = o;
  }
  return best;
}

export function blockCount(r: Run, uid: number): number {
  let n = 0;
  for (const e of r.s.enemies) if (!e.dead && e.blockedBy === uid) n++;
  return n;
}

/** Damage multiplier a unit applies to incoming damage right now (shield, fortify, guard, guardian synergy). */
export function damageTakenMult(r: Run, u: UnitRt): number {
  const t = r.s.time + EPS;
  let m = u.dmgTaken ?? 1;
  if ((u.shieldUntil ?? 0) > t) m *= 1 - u.shieldPct;
  if (u.fortifyUntil > t) m *= 1 - u.fortifyPct;
  if (u.guardUntil > t) m *= 1 - u.guardPct;
  return m;
}

function enemyHitsUnit(r: Run, e: EnemyRt, u: UnitRt, atk: number): void {
  const s = r.s;
  const dmg = atk * damageTakenMult(r, u);
  u.hp = Math.max(0, u.hp - dmg);
  u.mana = Math.min(u.maxMana, u.mana + r.T.MANA_PER_HIT * (u.manaMult ?? 1));
  r.emit({ t: 'enemyAttack', src: e.uid, dst: u.uid });
  r.emit({ t: 'damage', target: u.uid, amount: Math.round(dmg), toEnemy: false, magic: false });
  if (u.hp <= 0) {
    u.knockedOut = true;
    u.mana = 0;
    r.emit({ t: 'unitKO', uid: u.uid });
    for (const x of s.enemies) if (x.blockedBy === u.uid) x.blockedBy = null;
  }
  // thorns: items (thornVest) + an active fortify reflect a share of the incoming melee hit (magic, ignores armor)
  const reflect = (u.reflect ?? 0) + (u.fortifyUntil > s.time + EPS ? FORTIFY_REFLECT : 0);
  if (reflect > 0 && !e.dead) damageEnemy(r, e, atk * reflect, 'magic');
}

// =============================================================================== damage / death
function flushPoison(r: Run, e: EnemyRt): void {
  if (e.poisonAcc > 0) {
    r.emit({ t: 'damage', target: e.uid, amount: Math.round(e.poisonAcc), toEnemy: true, magic: true });
  }
  e.poisonAcc = 0;
  e.poisonTicks = 0;
}

/** Applies armor/vulnerability, emits a 'damage' event (poison is batched), handles boss splits and death. */
export function damageEnemy(r: Run, e: EnemyRt, raw: number, type: DamageType, poison = false, crit = false): number {
  if (e.dead || raw <= 0) return 0;
  const time = r.s.time;
  const def = ENEMY_BY_ID[e.defId];
  let amt = raw;
  if (type === 'physical') amt *= 1 - def.armor;
  if (e.vulnerableUntil > time + EPS) amt *= VULNERABLE_MULT;
  e.hp -= amt;
  if (poison) {
    e.poisonAcc += amt;
    if (++e.poisonTicks >= POISON_EVENT_TICKS) flushPoison(r, e);
  } else {
    r.emit({ t: 'damage', target: e.uid, amount: Math.round(amt), toEnemy: true, magic: type === 'magic', ...(crit ? { crit: true } : {}) });
  }
  if (def.boss === 'kingSlime') {
    while (e.bossThresholds < 3 && e.hp <= e.maxHp * (0.75 - 0.25 * e.bossThresholds) + EPS) {
      e.bossThresholds++;
      spawnChildren(r, e, 'slime', 2);
    }
  }
  if (e.hp <= 0) killEnemy(r, e);
  return amt;
}

function spawnChildren(r: Run, parent: EnemyRt, enemyId: string, count: number): void {
  for (let i = 0; i < count; i++) r.spawnEnemy(enemyId, parent.lane, parent.y - 0.15 * i, false);
}

function killEnemy(r: Run, e: EnemyRt): void {
  const time = r.s.time;
  flushPoison(r, e);
  e.dead = true;
  e.hp = 0;
  e.blockedBy = null;
  r.emit({ t: 'enemyDied', uid: e.uid, x: e.lane, y: e.y });
  r.onEnemyKilled(e.lane, e.y);
  const def = ENEMY_BY_ID[e.defId];
  if (def.splitInto) spawnChildren(r, e, def.splitInto.enemyId, def.splitInto.count);
  if (e.poisonSpread && e.poisonUntil > time + EPS && e.poisonDps > 0) {
    for (const o of r.s.enemies) {
      if (o.dead || o === e) continue;
      if (dist(o.lane, o.y, e.lane, e.y) <= POISON_SPREAD_RANGE + EPS) applyPoison(r, o, e.poisonDps, e.poisonUntil, true);
    }
  }
}

export function applyPoison(r: Run, e: EnemyRt, dps: number, until: number, spread: boolean): void {
  const time = r.s.time;
  if (e.poisonUntil > time + EPS) {
    e.poisonDps = Math.max(e.poisonDps, dps);
    e.poisonSpread = e.poisonSpread || spread;
  } else {
    e.poisonDps = dps;
    e.poisonSpread = spread;
  }
  e.poisonUntil = Math.max(e.poisonUntil, until);
}

// =============================================================================== units
const dist = (l1: number, y1: number, l2: number, y2: number) => Math.hypot(l1 - l2, y1 - y2);

function canHit(def: UnitDef, e: EnemyRt): boolean { return !e.dead && (!e.flying || def.canHitAir); }

function unitDist(u: UnitRt, e: EnemyRt): number {
  const p = u.pos as { lane: number; row: number };
  return dist(p.lane, p.row, e.lane, e.y);
}

/** Basic-attack / "current" target: in range, largest y, tie → lowest hp, then lowest uid. */
export function pickTarget(r: Run, u: UnitRt, def: UnitDef): EnemyRt | null {
  let best: EnemyRt | null = null;
  for (const e of r.s.enemies) {
    if (!canHit(def, e)) continue;
    if (unitDist(u, e) > def.range + EPS) continue;
    if (!best || e.y > best.y + EPS || (Math.abs(e.y - best.y) <= EPS && (e.hp < best.hp || (e.hp === best.hp && e.uid < best.uid)))) best = e;
  }
  return best;
}

/** Enemy with largest y anywhere on the field (tie → lowest hp, uid). */
function frontmost(r: Run, def: UnitDef): EnemyRt | null {
  let best: EnemyRt | null = null;
  for (const e of r.s.enemies) {
    if (!canHit(def, e)) continue;
    if (!best || e.y > best.y + EPS || (Math.abs(e.y - best.y) <= EPS && (e.hp < best.hp || (e.hp === best.hp && e.uid < best.uid)))) best = e;
  }
  return best;
}

function unitAct(r: Run, u: UnitRt): void {
  const def = UNIT_BY_ID[u.defId];
  u.attackCooldown = Math.max(0, (u.attackCooldown ?? 0) - r.T.TICK);
  if (u.attackCooldown <= EPS) {
    const tgt = pickTarget(r, u, def);
    if (tgt) {
      const haste = u.hasteUntil > r.s.time + EPS ? u.hastePct : 0;
      u.attackCooldown = def.atkInterval / ((u.aspd || 1) * (1 + haste));
      r.emit({ t: 'attack', src: u.uid, dst: tgt.uid, ranged: def.range > RANGED_THRESHOLD });
      const crit = u.crit > 0 && r.rng.chance(u.crit);
      damageEnemy(r, tgt, u.atk * (crit ? r.T.CRIT_MULT + (u.critDmg ?? 0) : 1), def.damageType, false, crit);
      if (u.slowOnHit > 0 && !tgt.dead) applySlow(tgt, u.slowOnHit, r.s.time + r.T.SLOW_ON_HIT_SECONDS, r.s.time);
      u.mana = Math.min(u.maxMana, u.mana + r.T.MANA_PER_ATTACK * (u.manaMult || 1));
    }
  }
  if (u.mana >= u.maxMana - EPS && !u.knockedOut) {
    u.manaAfterCast = 0;
    if (castSkill(r, u, def)) { u.mana = Math.min(u.maxMana, u.manaAfterCast); u.manaAfterCast = 0; }
  }
}

function applySlow(e: EnemyRt, pct: number, until: number, time: number): void {
  const slowed = e.slowUntil > time + EPS;
  e.slowPct = slowed ? Math.max(e.slowPct, pct) : pct;
  e.slowUntil = Math.max(e.slowUntil, until);
}

function skillEvent(r: Run, u: UnitRt, def: UnitDef): SkillEvent {
  const ev: SkillEvent = { t: 'skill', uid: u.uid, skill: def.skill.id, targets: [] };
  r.emit(ev);
  return ev;
}

function cellOf(e: EnemyRt) { return { lane: e.lane, row: Math.max(MIN_CELL_ROW, Math.min(6, Math.round(e.y))) }; }

/** Returns false when the skill had no valid target (mana stays full, retried next tick). */
export function castSkill(r: Run, u: UnitRt, def: UnitDef): boolean {
  const s = r.s, time = s.time;
  const v = def.skill.values[u.star - 1];
  const star3 = u.star === 3;
  switch (def.skill.id) {
    case 'shieldUp': {
      const dur = def.skill.duration ?? 3;
      const p = u.pos as { lane: number; row: number };
      const list: UnitRt[] = [u];
      if (star3) {
        for (const o of s.units) {
          if (o === u || o.knockedOut || o.pos.kind !== 'board') continue;
          if (o.pos.row === p.row && Math.abs(o.pos.lane - p.lane) === 1) list.push(o);
        }
      }
      for (const o of list) {
        const active = (o.shieldUntil ?? 0) > time + EPS;
        o.shieldPct = active ? Math.max(o.shieldPct, v) : v;
        o.shieldUntil = Math.max(o.shieldUntil ?? 0, time + dur);
      }
      const ev = skillEvent(r, u, def);
      ev.targets = list.map(o => o.uid);
      ev.cells = list.map(o => ({ lane: (o.pos as { lane: number }).lane, row: (o.pos as { row: number }).row }));
      return true;
    }
    case 'volley': {
      let tgt = pickTarget(r, u, def);
      if (!tgt) return false;
      const ev = skillEvent(r, u, def);
      const hit = new Set<number>();
      const p = u.pos as { lane: number; row: number };
      for (let shot = 0; shot < 3; shot++) {
        if (!tgt || tgt.dead) tgt = pickTarget(r, u, def);
        if (!tgt) break;
        const victims: EnemyRt[] = [tgt];
        if (star3) {
          for (const e of s.enemies) {
            if (e !== tgt && e.lane === p.lane && canHit(def, e) && unitDist(u, e) <= def.range + EPS) victims.push(e);
          }
        }
        for (const e of victims) { hit.add(e.uid); damageEnemy(r, e, u.atk * v, 'physical'); }
      }
      ev.targets = [...hit];
      return true;
    }
    case 'poisonArrow': {
      const tgt = pickTarget(r, u, def);
      if (!tgt) return false;
      const ev = skillEvent(r, u, def);
      ev.targets = [tgt.uid];
      ev.cells = [cellOf(tgt)];
      damageEnemy(r, tgt, u.atk, def.damageType);
      if (!tgt.dead) applyPoison(r, tgt, u.atk * v, time + (def.skill.duration ?? 5), star3);
      return true;
    }
    case 'heal': {
      let best: UnitRt | null = null;
      for (const o of s.units) {
        if (o.pos.kind !== 'board' || o.knockedOut || o.hp >= o.maxHp - EPS) continue;
        if (!best || o.hp / o.maxHp < best.hp / best.maxHp - EPS) best = o;
      }
      const baseHeal = star3 && !u.healBaseUsed;
      if (!best && !(baseHeal && s.baseHp < s.baseHpMax)) return false;
      const ev = skillEvent(r, u, def);
      if (best) {
        const amount = Math.min(v, best.maxHp - best.hp);
        best.hp += amount;
        ev.targets = [best.uid];
        ev.cells = [{ lane: (best.pos as { lane: number }).lane, row: (best.pos as { row: number }).row }];
        r.emit({ t: 'heal', uid: best.uid, amount: Math.round(amount) });
      }
      if (baseHeal) {
        u.healBaseUsed = true;
        s.baseHp = Math.min(s.baseHpMax, s.baseHp + 1);
      }
      return true;
    }
    case 'frostNova': {
      const tgt = pickTarget(r, u, def);
      if (!tgt) return false;
      const ev = skillEvent(r, u, def);
      const tl = tgt.lane, ty = tgt.y;
      const victims = s.enemies.filter(e => canHit(def, e) && Math.abs(e.lane - tl) <= 1 && Math.abs(e.y - ty) <= 1.5 + EPS);
      const dur = def.skill.duration ?? 2;
      for (const e of victims) {
        applySlow(e, FROST_SLOW_PCT, time + dur, time);
        if (star3) e.frozenUntil = Math.max(e.frozenUntil, time + 1);
      }
      ev.targets = victims.map(e => e.uid);
      const cr = Math.max(MIN_CELL_ROW, Math.min(6, Math.round(ty)));
      ev.cells = [];
      for (let l = tl - 1; l <= tl + 1; l++) for (let rr = cr - 1; rr <= cr + 1; rr++) {
        if (l >= 0 && l < 5 && rr >= MIN_CELL_ROW && rr < 7) ev.cells.push({ lane: l, row: rr });
      }
      for (const e of victims) damageEnemy(r, e, u.atk * v, 'magic');
      return true;
    }
    case 'shadowStep': {
      let tgt = frontmost(r, def);
      if (!tgt) return false;
      const maxCasts = star3 ? 3 : 1;
      for (let c = 0; c < maxCasts && tgt; c++) {
        const ev = skillEvent(r, u, def);
        ev.targets = [tgt.uid];
        ev.cells = [cellOf(tgt)];
        damageEnemy(r, tgt, u.atk * v, 'physical');
        if (!tgt.dead) break;
        tgt = frontmost(r, def);
      }
      return true;
    }
    case 'chainLightning': {
      const first = pickTarget(r, u, def);
      if (!first) return false;
      const ev = skillEvent(r, u, def);
      const hits = star3 ? 10 : 5;
      const done = new Set<number>();
      let cur: EnemyRt | null = first;
      for (let k = 0; k < hits && cur; k++) {
        done.add(cur.uid);
        ev.targets.push(cur.uid);
        const cl = cur.lane, cy = cur.y;
        damageEnemy(r, cur, u.atk * v, 'magic');
        let next: EnemyRt | null = null, nd = Infinity;
        for (const e of s.enemies) {
          if (!canHit(def, e) || done.has(e.uid)) continue;
          const d = dist(e.lane, e.y, cl, cy);
          if (d <= CHAIN_BOUNCE_RANGE + EPS && (d < nd - EPS || (Math.abs(d - nd) <= EPS && next && e.uid < next.uid))) { next = e; nd = d; }
        }
        cur = next;
      }
      return true;
    }
    case 'invest': {
      skillEvent(r, u, def);
      if (!u.investUsed) {
        u.investUsed = true;
        s.nextDiceBonus = Math.max(s.nextDiceBonus, v);
      }
      return true;
    }
    case 'meteorShower': {
      if (!s.enemies.some(e => canHit(def, e))) return false;
      const ev = skillEvent(r, u, def);
      ev.cells = [];
      const n = star3 ? 16 : 8;
      for (let k = 0; k < n; k++) {
        const alive = s.enemies.filter(e => canHit(def, e));
        if (!alive.length) break;
        const e = alive[r.rng.int(alive.length)];
        ev.targets.push(e.uid);
        ev.cells.push(cellOf(e));
        if (star3) e.frozenUntil = Math.max(e.frozenUntil, time + 1);
        damageEnemy(r, e, u.atk * v, 'magic');
      }
      return true;
    }
    case 'timeStop': {
      const alive = s.enemies.filter(e => !e.dead);
      if (!alive.length) return false;
      const ev = skillEvent(r, u, def);
      for (const e of alive) {
        e.frozenUntil = Math.max(e.frozenUntil, time + v);
        if (star3) e.vulnerableUntil = Math.max(e.vulnerableUntil, time + v);
      }
      ev.targets = alive.map(e => e.uid);
      return true;
    }
    // ------------------------------------------------------------------ v0.6 skills
    case 'groundStomp': {
      const victims = s.enemies.filter(e => canHit(def, e) && unitDist(u, e) <= STOMP_RANGE + EPS);
      if (!victims.length) return false;
      const ev = skillEvent(r, u, def);
      ev.targets = victims.map(e => e.uid);
      ev.cells = cellsAround(u, 1);
      const stun = star3 ? STOMP_STUN_3 : (def.skill.duration ?? STOMP_STUN);
      for (const e of victims) {
        e.frozenUntil = Math.max(e.frozenUntil, time + stun);
        damageEnemy(r, e, u.atk * v, 'physical');
      }
      return true;
    }
    case 'quickStab': {
      let tgt = pickTarget(r, u, def);
      if (!tgt) return false;
      const ev = skillEvent(r, u, def);
      const hits = star3 ? QUICKSTAB_HITS_3 : QUICKSTAB_HITS;
      const hit: number[] = [];
      for (let k = 0; k < hits; k++) {
        if (!tgt || tgt.dead) tgt = pickTarget(r, u, def);
        if (!tgt) break;
        if (!hit.includes(tgt.uid)) hit.push(tgt.uid);
        damageEnemy(r, tgt, u.atk * v, 'physical');
      }
      ev.targets = hit;
      return true;
    }
    case 'fortify': {
      const dur = def.skill.duration ?? 4;
      u.fortifyPct = u.fortifyUntil > time + EPS ? Math.max(u.fortifyPct, v) : v;
      u.fortifyUntil = Math.max(u.fortifyUntil, time + dur);
      u.fortifyBlock = star3 ? 1 : 0;
      const ev = skillEvent(r, u, def);
      ev.targets = [u.uid];
      ev.cells = [unitCell(u)];
      return true;
    }
    case 'snare': {
      const alive = s.enemies.filter(e => canHit(def, e));
      if (!alive.length) return false;
      // enemies closest to the base, preferring ones that are not already frozen
      alive.sort((a, b) => Number(a.frozenUntil > time + EPS) - Number(b.frozenUntil > time + EPS) || b.y - a.y || a.uid - b.uid);
      const picked = alive.slice(0, star3 ? SNARE_COUNT_3 : SNARE_COUNT);
      const ev = skillEvent(r, u, def);
      for (const e of picked) e.frozenUntil = Math.max(e.frozenUntil, time + v);
      ev.targets = picked.map(e => e.uid);
      ev.cells = picked.map(cellOf);
      return true;
    }
    case 'pierceBolt': {
      const p = u.pos as { lane: number; row: number };
      // its own lane; if that lane is empty, the lane of its current target
      let lane = p.lane;
      if (!s.enemies.some(e => !e.dead && e.lane === lane)) {
        const t = pickTarget(r, u, def);
        if (!t) return false;
        lane = t.lane;
      }
      const lanes = star3 ? [lane - 1, lane, lane + 1].filter(l => l >= 0 && l < LANES) : [lane];
      const victims = s.enemies.filter(e => !e.dead && lanes.includes(e.lane)); // flying included
      if (!victims.length) return false;
      const ev = skillEvent(r, u, def);
      ev.targets = victims.map(e => e.uid);
      ev.cells = [];
      for (const l of lanes) for (let rr = MIN_CELL_ROW; rr <= 6; rr++) ev.cells.push({ lane: l, row: rr });
      for (const e of victims) damageEnemy(r, e, u.atk * v, 'physical');
      return true;
    }
    case 'honeyBuff': {
      const dur = def.skill.duration ?? 4;
      const allies = s.units.filter(o => o.pos.kind === 'board' && !o.knockedOut && unitUnitDist(u, o) <= HONEY_RANGE + EPS);
      const ev = skillEvent(r, u, def);
      for (const o of allies) {
        o.hastePct = o.hasteUntil > time + EPS ? Math.max(o.hastePct, v) : v;
        o.hasteUntil = Math.max(o.hasteUntil, time + dur);
        if (star3 && o !== u) o.mana = Math.min(o.maxMana, o.mana + HONEY_MANA_3);
      }
      ev.targets = allies.map(o => o.uid);
      ev.cells = allies.map(unitCell);
      return true;
    }
    case 'shieldBash': {
      const held = s.enemies.filter(e => !e.dead && e.blockedBy === u.uid);
      if (!held.length) return false;
      const ev = skillEvent(r, u, def);
      ev.targets = held.map(e => e.uid);
      ev.cells = held.map(cellOf);
      const stun = def.skill.duration ?? BASH_STUN;
      for (const e of held) {
        e.frozenUntil = Math.max(e.frozenUntil, time + stun);
        damageEnemy(r, e, u.atk * v, 'physical');
      }
      if (star3) {
        for (const o of s.units) {
          if (o.pos.kind !== 'board' || o.knockedOut || unitUnitDist(u, o) > BASH_GUARD_RANGE + EPS) continue;
          o.guardPct = o.guardUntil > time + EPS ? Math.max(o.guardPct, BASH_GUARD_PCT) : BASH_GUARD_PCT;
          o.guardUntil = Math.max(o.guardUntil, time + BASH_GUARD_SECONDS);
        }
      }
      return true;
    }
    case 'bladeDance': {
      const inRange = s.enemies.filter(e => canHit(def, e) && unitDist(u, e) <= BLADE_RANGE + EPS);
      if (!inRange.length) return false;
      inRange.sort((a, b) => b.y - a.y || a.hp - b.hp || a.uid - b.uid);
      const victims = inRange.slice(0, star3 ? BLADE_TARGETS_3 : BLADE_TARGETS);
      const ev = skillEvent(r, u, def);
      ev.targets = victims.map(e => e.uid);
      ev.cells = victims.map(cellOf);
      let kills = 0;
      for (const e of victims) {
        damageEnemy(r, e, u.atk * v, 'physical');
        if (e.dead) kills++;
      }
      if (star3) u.manaAfterCast = kills * BLADE_MANA_PER_KILL;
      return true;
    }
    case 'arrowRain': {
      const counts = new Map<number, { n: number; front: number }>();
      for (const e of s.enemies) {
        if (!canHit(def, e)) continue;
        const c = counts.get(e.lane) ?? { n: 0, front: -Infinity };
        c.n++; c.front = Math.max(c.front, e.y);
        counts.set(e.lane, c);
      }
      if (!counts.size) return false;
      const lanes = [...counts.entries()].sort((a, b) => b[1].n - a[1].n || b[1].front - a[1].front || a[0] - b[0])
        .slice(0, star3 ? 2 : 1).map(x => x[0]);
      const ev = skillEvent(r, u, def);
      ev.cells = [];
      for (const lane of lanes) {
        for (let k = 0; k < ARROW_RAIN_ARROWS; k++) {
          const alive = s.enemies.filter(e => canHit(def, e) && e.lane === lane);
          if (!alive.length) break;
          const e = alive[r.rng.int(alive.length)];
          ev.targets.push(e.uid);
          ev.cells.push(cellOf(e));
          damageEnemy(r, e, u.atk * v, 'physical');
        }
      }
      return true;
    }
    case 'moonBlessing': {
      const dur = def.skill.duration ?? 3;
      const allies = s.units.filter(o => o.pos.kind === 'board' && !o.knockedOut);
      const ev = skillEvent(r, u, def);
      for (const o of allies) {
        o.guardPct = o.guardUntil > time + EPS ? Math.max(o.guardPct, MOON_GUARD_PCT) : MOON_GUARD_PCT;
        o.guardUntil = Math.max(o.guardUntil, time + dur);
        const amount = Math.min(o.maxHp * v, o.maxHp - o.hp);
        if (amount > 0) { o.hp += amount; r.emit({ t: 'heal', uid: o.uid, amount: Math.round(amount) }); }
      }
      ev.targets = allies.map(o => o.uid);
      ev.cells = allies.map(unitCell);
      if (star3) {
        // revive the strongest knocked-out ally on the board
        let best: UnitRt | null = null;
        for (const o of s.units) {
          if (o.pos.kind !== 'board' || !o.knockedOut) continue;
          if (!best || o.star > best.star || (o.star === best.star && (o.maxHp > best.maxHp || (o.maxHp === best.maxHp && o.uid < best.uid)))) best = o;
        }
        if (best) {
          best.knockedOut = false;
          best.hp = Math.round(best.maxHp * MOON_REVIVE_HP);
          best.mana = 0;
          best.attackCooldown = 0;
          ev.targets.push(best.uid);
          ev.cells.push(unitCell(best));
          r.emit({ t: 'heal', uid: best.uid, amount: best.hp });
        }
      }
      return true;
    }
  }
  return false;
}

function unitCell(u: UnitRt): { lane: number; row: number } {
  const p = u.pos as { lane: number; row: number };
  return { lane: p.lane, row: p.row };
}
function unitUnitDist(a: UnitRt, b: UnitRt): number {
  const p = a.pos as { lane: number; row: number }, q = b.pos as { lane: number; row: number };
  return dist(p.lane, p.row, q.lane, q.row);
}
/** Board cells within `rad` lanes/rows of a unit (square), clipped to the field. */
function cellsAround(u: UnitRt, rad: number): { lane: number; row: number }[] {
  const p = u.pos as { lane: number; row: number };
  const out: { lane: number; row: number }[] = [];
  for (let l = p.lane - rad; l <= p.lane + rad; l++) for (let rr = p.row - rad; rr <= p.row + rad; rr++) {
    if (l >= 0 && l < LANES && rr >= MIN_CELL_ROW && rr <= 6) out.push({ lane: l, row: rr });
  }
  return out;
}
