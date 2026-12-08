// Battle presentation for the prototype: drives a real Run and turns its event stream into rig motion.
//
// Sync rule: the logic resolves an attack instantly, the view shows it at the STRIKE moment of the clip.
// When an 'attack' / 'skill' / 'enemyAttack' event arrives, the actor starts its clip now and every damage
// event that belongs to it (the events that follow it in the same batch) is scheduled for
// strike time (+ projectile flight). Deaths / KOs wait for the last scheduled hit on that target.
// Displayed HP bars only move when a hit is shown, so bars, numbers and the strike always agree.
import Phaser from 'phaser';
import type { GameEvent } from '../game/types';
import type { Run, EnemyRt } from '../game/run';
import { UNIT_BY_ID } from '../game/data/units';
import { createProtoRun } from './scenario';
import { RigActor } from '../ui/rig/RigActor';
import { rigFor } from '../ui/rig/characters';
import { Fx } from './fx';
import { FX_TEX } from '../ui/rig/art/fxTex';
import { RES } from '../ui/rig/art/paint';
import { rowX, laneGround, UNIT_SCALE, ENEMY_SCALE, FENCE_X } from './layout';

interface UnitView {
  uid: number; actor: RigActor; lane: number; row: number; ranged: boolean;
  hp: number; maxHp: number; bars: Phaser.GameObjects.Graphics; stars: Phaser.GameObjects.Image[]; ko: boolean;
}
interface EnemyView {
  uid: number; actor: RigActor; lane: number; hp: number; maxHp: number; elite: boolean;
  bars: Phaser.GameObjects.Graphics; dead: boolean; gone: boolean; contact: number; jitter: number;
  lastX: number; speed: number; lastHitAt: number;
  /** render interpolation between logic steps (the logic moves in fixed 0.05 s steps) */
  curY: number; vel: number; stepAt: number;
}

const ACORN_SPEED = 1100; // px / s (game time)
const TICK = 0.05;        // logic step (constants.TICK)
const SKILL_COLOR: Record<string, number> = { shieldUp: 0xfff0a0, volley: 0xffc070 };

export class BattleView {
  run!: Run;
  speed = 1;
  viewTime = 0;
  private queue: { at: number; fn: () => void }[] = [];
  private units = new Map<number, UnitView>();
  private enemies = new Map<number, EnemyView>();
  /** last scheduled presentation time per target uid (deaths / KOs wait for it) */
  private lastHit = new Map<number, number>();
  readonly fx: Fx;
  private layer: Phaser.GameObjects.Container;
  onBaseHit?: (hp: number, lane: number) => void;
  onWaveEnd?: (cleared: boolean) => void;
  ended = false;
  paused = false;
  /** game seconds fed to run.tick() — (fed - s.time) / TICK is the interpolation alpha */
  private fed = 0;

  constructor(private scene: Phaser.Scene) {
    this.fx = new Fx(scene, 3000);
    this.layer = scene.add.container(0, 0).setDepth(100);
    this.restart();
  }

  setVisible(v: boolean) { this.layer.setVisible(v); }

  restart() {
    for (const u of this.units.values()) { u.actor.destroy(); u.bars.destroy(); u.stars.forEach(s => s.destroy()); }
    for (const e of this.enemies.values()) { e.actor.destroy(); e.bars.destroy(); }
    this.units.clear(); this.enemies.clear(); this.lastHit.clear(); this.queue = [];
    this.fx.clear();
    this.viewTime = 0; this.ended = false; this.fed = 0;
    this.run = createProtoRun();
    this.run.drainEvents();
    // units hop onto the board one after another
    let i = 0;
    for (const u of this.run.s.units) {
      if (u.pos.kind !== 'board') continue;
      const def = UNIT_BY_ID[u.defId];
      const actor = new RigActor(this.scene, rigFor(u.defId), rowX(u.pos.row), laneGround(u.pos.lane), UNIT_SCALE, 1);
      this.layer.add(actor.container);
      const bars = this.scene.add.graphics();
      this.layer.add(bars);
      const stars: Phaser.GameObjects.Image[] = [];
      for (let k = 0; k < u.star; k++) { const s = this.scene.add.image(0, 0, FX_TEX.starSmall).setScale(0.8 / RES); stars.push(s); this.layer.add(s); }
      const v: UnitView = { uid: u.uid, actor, lane: u.pos.lane, row: u.pos.row, ranged: def.range > 1.5, hp: u.maxHp, maxHp: u.maxHp, bars, stars, ko: false };
      this.units.set(u.uid, v);
      actor.setAlpha(0);
      this.at(0.15 + i * 0.18, () => { actor.setAlpha(1); actor.play('place', { onMark: m => { if (m === 'land') this.fx.puff(actor.x, actor.y, 0.6); } }); });
      i++;
    }
  }

  private at(delay: number, fn: () => void) { this.queue.push({ at: this.viewTime + delay, fn }); }
  private schedule(target: number, delay: number, fn: () => void) {
    const t = this.viewTime + delay;
    this.lastHit.set(target, Math.max(this.lastHit.get(target) ?? 0, t));
    this.queue.push({ at: t, fn });
  }
  private waitFor(target: number) { return Math.max(0, (this.lastHit.get(target) ?? 0) - this.viewTime); }

  update(dtReal: number) {
    const dt = this.paused ? 0 : dtReal * this.speed;
    this.viewTime += dt;
    if (!this.paused && this.run.s.phase === 'battle') {
      this.fed += dt;
      this.run.tick(dt);
      this.handle(this.run.drainEvents());
    } else this.run.drainEvents();
    // timed presentation
    this.queue.sort((a, b) => a.at - b.at);
    while (this.queue.length && this.queue[0].at <= this.viewTime) this.queue.shift()!.fn();
    this.syncEnemies(dt);
    for (const u of this.units.values()) { u.actor.update(dt); this.drawUnitBars(u); }
    for (const e of this.enemies.values()) { e.actor.update(dt); this.drawEnemyBars(e); }
    // depth: lower on screen = in front
    this.layer.sort('depth');
    this.fx.update(dt, dtReal);
    if (!this.ended && this.run.s.phase !== 'battle' && this.queue.length === 0) {
      this.ended = true;
      this.onWaveEnd?.(this.run.s.phase !== 'defeat');
    }
  }

  // ------------------------------------------------------------------ events
  private handle(events: GameEvent[]) {
    // context for the damage events that follow an attack / skill / enemyAttack
    let ctx: { kind: 'attack'; src: UnitView; ranged: boolean; delay: number } | { kind: 'skill'; src: UnitView; skill: string; shots: number[]; n: number; delay: number }
      | { kind: 'bite'; src: EnemyView; delay: number } | null = null;
    for (const ev of events) {
      switch (ev.t) {
        case 'spawn': this.spawnEnemy(ev.uid); ctx = null; break;
        case 'attack': {
          const u = this.units.get(ev.src), e = this.enemies.get(ev.dst);
          if (!u) { ctx = null; break; }
          const rt = this.run.s.units.find(x => x.uid === ev.src);
          const interval = rt ? UNIT_BY_ID[rt.defId].atkInterval / (rt.aspd || 1) : 1;
          const clipDur = u.actor.def.clips.attack.dur;
          const rate = Math.max(1, clipDur / (interval * 0.92));
          u.actor.play('attack', { rate });
          const strike = u.actor.markDelay('attack', 'strike', rate);
          let delay = strike;
          if (ev.ranged && e) {
            const flight = this.flightTime(u, e, strike);
            this.at(strike, () => this.launchAcorn(u, e, flight));
            delay = strike + flight;
          } else if (e) {
            this.at(strike, () => { const p = e.actor.pointOf('body', 10, -22); this.fx.spark(p.x - 6, p.y, 0xfff2c0, 50); this.fx.puff(e.actor.x - 10, e.actor.y, 0.45, 0.3); });
          }
          ctx = { kind: 'attack', src: u, ranged: ev.ranged, delay };
          break;
        }
        case 'skill': {
          const u = this.units.get(ev.uid);
          if (!u) { ctx = null; break; }
          u.actor.play('skill');
          const clip = u.actor.def.clips.skill;
          const cast = clip.marks?.cast ?? 0.4;
          const shots = ['shot1', 'shot2', 'shot3'].map(m => clip.marks?.[m]).filter((v): v is number => v !== undefined);
          const color = SKILL_COLOR[ev.skill] ?? 0xfff0a0;
          this.at(cast, () => {
            const p = u.actor.pointOf('prop', 2, -4);
            this.fx.glowBurst(p.x, p.y, color, 70);
            if (ev.skill === 'shieldUp') {
              for (const tid of ev.targets) { const t = this.units.get(tid); if (t) this.fx.ring(t.actor.x + 4, t.actor.y - 40, color, 62, 0.6); }
            }
          });
          ctx = { kind: 'skill', src: u, skill: ev.skill, shots, n: 0, delay: cast };
          break;
        }
        case 'enemyAttack': {
          const e = this.enemies.get(ev.src);
          if (!e || e.dead) { ctx = null; break; }
          e.actor.play('attack');
          ctx = { kind: 'bite', src: e, delay: e.actor.markDelay('attack', 'strike') };
          break;
        }
        case 'damage': this.onDamage(ev, ctx); break;
        case 'enemyDied': {
          const e = this.enemies.get(ev.uid);
          if (e) { e.dead = true; this.at(this.waitFor(ev.uid) + 0.02, () => this.killEnemy(e)); }
          break;
        }
        case 'unitKO': {
          const u = this.units.get(ev.uid);
          if (u) this.at(this.waitFor(ev.uid) + 0.02, () => { u.ko = true; u.actor.play('ko'); u.actor.setStance(null); });
          break;
        }
        case 'baseHit': this.onBase(ev); break;
        default: break;
      }
    }
  }

  private onDamage(ev: Extract<GameEvent, { t: 'damage' }>, ctx: any) {
    if (ev.toEnemy) {
      const e = this.enemies.get(ev.target);
      if (!e) return;
      let delay = 0;
      if (ctx?.kind === 'attack') delay = ctx.delay;
      else if (ctx?.kind === 'skill') {
        const u: UnitView = ctx.src;
        if (ctx.shots.length) {
          const shot = ctx.shots[Math.min(ctx.n, ctx.shots.length - 1)];
          ctx.n++;
          const flight = this.flightTime(u, e, shot);
          this.at(shot, () => this.launchAcorn(u, e, flight, true));
          delay = shot + flight;
        } else delay = ctx.delay;
      }
      this.schedule(ev.target, delay, () => {
        e.hp = Math.max(0, e.hp - ev.amount);
        e.lastHitAt = this.viewTime;
        const p = e.actor.headTop();
        this.fx.number(p.x, p.y - 10, String(ev.amount), { crit: ev.crit, color: ev.crit ? '#ffb35c' : ev.magic ? '#d8b8ff' : '#fff6e2' });
        if (!e.dead && !e.actor.busy) e.actor.play('hurt'); else e.actor.flash(0.07);
      });
    } else {
      const u = this.units.get(ev.target);
      if (!u) return;
      const delay = ctx?.kind === 'bite' ? ctx.delay : 0;
      this.schedule(ev.target, delay, () => {
        u.hp = Math.max(0, u.hp - ev.amount);
        const p = u.actor.headTop();
        this.fx.number(p.x + 6, p.y - 16, String(ev.amount), { color: '#ff8a8a', size: 24 });
        const b = u.actor.pointOf('body', 14, -24);
        this.fx.spark(b.x + 8, b.y, 0xffb0a0, 40);
        if (u.ko) return;
        // a guard mid-shove keeps going (just flashes); otherwise the hurt clip plays
        if (u.actor.busy && u.actor.clipName !== 'hurt') u.actor.flash(0.08);
        else u.actor.play('hurt');
      });
    }
  }

  private flightTime(u: UnitView, e: EnemyView, after: number) {
    const from = u.actor.muzzle();
    const ex = e.actor.x - e.speed * after; // where the target will roughly be
    return Math.min(0.45, Math.max(0.12, Math.abs(ex - from.x) / ACORN_SPEED));
  }

  private launchAcorn(u: UnitView, e: EnemyView, flight: number, big = false) {
    const from = u.actor.muzzle();
    this.fx.spark(from.x, from.y, big ? 0xffc070 : 0xfff2c0, big ? 26 : 20);
    this.fx.acorn(from, () => e.actor.pointOf('body', 10, -22), flight, big ? 1.25 : 1, () => {
      const p = e.actor.pointOf('body', 10, -22);
      this.fx.spark(p.x, p.y, big ? 0xffc070 : 0xfff2c0, big ? 54 : 40);
    });
  }

  private onBase(ev: Extract<GameEvent, { t: 'baseHit' }>) {
    // the enemy that reached the fence: the frontmost live view in that lane
    let best: EnemyView | null = null;
    for (const e of this.enemies.values()) if (!e.dead && e.lane === ev.lane && (!best || e.actor.x < best.actor.x)) best = e;
    if (best) { best.dead = true; best.gone = true; const b = best; this.fx.puff(b.actor.x, b.actor.y, 0.8); b.actor.setAlpha(0); b.bars.clear(); }
    this.fx.floatIcon(FX_TEX.heart, FENCE_X - 20, laneGround(ev.lane) - 60, 1.4);
    this.fx.number(FENCE_X - 20, laneGround(ev.lane) - 84, `-${ev.amount}`, { color: '#ff8a8a' });
    this.scene.cameras.main.shake(140, 0.003);
    this.onBaseHit?.(ev.hp, ev.lane);
  }

  // ------------------------------------------------------------------ enemies
  private spawnEnemy(uid: number) {
    const e = this.run.s.enemies.find(x => x.uid === uid);
    if (!e) return;
    const scale = ENEMY_SCALE * e.scale;
    const jitter = (uid % 2 ? 1 : -1) * (3 + (uid % 3) * 2);
    const actor = new RigActor(this.scene, rigFor(e.defId), rowX(e.y), laneGround(e.lane) + jitter, scale, -1);
    actor.setLoop('walk');
    if (e.elite) actor.setAura(0xb8306e);
    this.layer.add(actor.container);
    const bars = this.scene.add.graphics();
    this.layer.add(bars);
    actor.setAlpha(0);
    this.enemies.set(uid, { uid, actor, lane: e.lane, hp: e.maxHp, maxHp: e.maxHp, elite: e.elite, bars, dead: false, gone: false, contact: 0, jitter, lastX: rowX(e.y), speed: 0, lastHitAt: -9, curY: e.y, vel: 0, stepAt: Math.round(this.run.s.time / TICK) });
  }

  private killEnemy(e: EnemyView) {
    if (e.gone) return;
    e.gone = true;
    e.bars.clear();
    e.actor.play('die');
    this.at(0.5, () => this.fx.puff(e.actor.x + 10, e.actor.y, 0.7));
    this.at(1.05, () => { e.actor.destroy(); e.bars.destroy(); this.enemies.delete(e.uid); });
  }

  private syncEnemies(dt: number) {
    const stepNow = Math.round(this.run.s.time / TICK);
    const alpha = Math.max(0, Math.min(1, (this.fed - this.run.s.time) / TICK));
    const live = new Map<number, EnemyRt>();
    for (const e of this.run.s.enemies) live.set(e.uid, e as EnemyRt);
    for (const v of this.enemies.values()) {
      const e = live.get(v.uid);
      if (v.gone) continue;
      // fade in out of the forest
      if (v.actor.alpha < 1 && !v.dead) v.actor.setAlpha(Math.min(1, v.actor.alpha + dt * 3));
      if (!e) { v.actor.setMoveSpeed(0); continue; } // dead in logic: hold position until the death is shown
      // engaged enemies are drawn a little closer so bites and shield shoves visibly connect
      const engaged = e.blockedBy !== null || e.inContact;
      v.contact += ((engaged ? 1 : 0) - v.contact) * Math.min(1, dt * 8);
      // the logic moves in 0.05 s steps: draw one step behind and interpolate (no stutter, no lag build-up)
      if (e.y !== v.curY) { v.vel = (e.y - v.curY) / Math.max(1, stepNow - v.stepAt); v.curY = e.y; v.stepAt = stepNow; }
      else if (stepNow - v.stepAt >= 2) v.vel = 0;
      const yDraw = v.curY - v.vel * (1 - alpha);
      const x = rowX(yDraw) - 10 * v.contact;
      const vx = dt > 0 ? (v.lastX - x) / dt : 0;
      v.speed = v.speed + (vx - v.speed) * Math.min(1, dt * 8);
      v.lastX = x;
      v.actor.setPosition(x, laneGround(e.lane) + v.jitter);
      v.actor.setMoveSpeed(Math.max(0, v.speed) / v.actor.scale);
      v.actor.container.setDepth(v.actor.y + 0.5);
    }
    // guard stance: raise the shield while holding enemies
    const holding = new Set<number>();
    for (const e of this.run.s.enemies) if (e.blockedBy !== null) holding.add(e.blockedBy);
    for (const u of this.units.values()) {
      u.actor.container.setDepth(u.actor.y);
      if (u.ko) continue;
      u.actor.setStance(holding.has(u.uid) && u.actor.def.stances?.block ? 'block' : null);
      u.actor.calm = this.run.s.enemies.length === 0;
    }
  }

  // ------------------------------------------------------------------ bars
  private drawUnitBars(u: UnitView) {
    const g = u.bars;
    g.clear();
    const show = !u.ko && u.actor.alpha > 0;
    u.stars.forEach(s => s.setVisible(show));
    if (!show) return;
    const rt = this.run.s.units.find(x => x.uid === u.uid);
    const x = u.actor.x - 26, y = laneGround(u.lane) - 120;
    const w = 52;
    g.setDepth(9000);
    g.fillStyle(0x3a2214, 0.85); g.fillRoundedRect(x - 2, y - 2, w + 4, 13, 4);
    g.fillStyle(0x6b4a36, 1); g.fillRoundedRect(x, y, w, 6, 2);
    const k = Math.max(0, u.hp / u.maxHp);
    g.fillStyle(k > 0.35 ? 0x8cd45a : 0xffb35c, 1); g.fillRoundedRect(x, y, Math.max(2, w * k), 6, 2);
    const mk = rt ? rt.mana / rt.maxMana : 0;
    g.fillStyle(0x4a3a5a, 1); g.fillRect(x, y + 7, w, 3);
    g.fillStyle(0x8fd3ff, 1); g.fillRect(x, y + 7, w * mk, 3);
    u.stars.forEach((s, i) => s.setPosition(u.actor.x + (i - (u.stars.length - 1) / 2) * 12, y - 10).setDepth(9001));
    u.bars.setDepth(9000);
  }

  private drawEnemyBars(e: EnemyView) {
    const g = e.bars;
    g.clear();
    if (e.gone || e.hp >= e.maxHp || e.hp <= 0) return;
    const p = e.actor.headTop();
    const w = e.elite ? 60 : 40;
    const x = e.actor.x - w / 2, y = p.y - 16;
    g.fillStyle(0x3a2214, 0.85); g.fillRoundedRect(x - 2, y - 2, w + 4, 9, 3);
    g.fillStyle(0x6b4a36, 1); g.fillRect(x, y, w, 5);
    g.fillStyle(0xe8505b, 1); g.fillRect(x, y, w * (e.hp / e.maxHp), 5);
    g.setDepth(9000);
  }

  get unitCount() { return this.units.size; }
  get enemiesLeft() { return this.run.s.enemiesRemaining; }
}
