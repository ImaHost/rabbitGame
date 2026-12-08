import Phaser from 'phaser';
import { ART } from '../../art';
import {
  COMBO_LABEL, ITEM_BY_ID, ITEMS_PER_UNIT, RELIC_BY_ID, UNIT_BY_ID, applyRunResult, createRun, saveMeta,
  type ComboKind, type Difficulty, type GameEvent, type Pos, type RunController, type RunOptions, type RunSnapshot, type StartPerkId, type UnitInstance,
} from '../../game';
import { COL, TXT, INK_STROKE, deepen, style, text } from '../theme';
import { Button, Toaster, slice } from '../widgets';
import { getMeta, session } from '../session';
import { BASE, BENCH, BOARD, CAVE, BW, BX, CELL, CELL_W, DICE, FIELD, H, RIGHT, SHOP, W, ZONE, benchSlots, cellAt, cellCenter, fieldX, fieldY, shopCardX, shopCardY } from '../game/layout';
import { BOARD_MID_X, BOARD_MID_Y, Fx } from '../game/fx';
import { EnemyView, UnitView } from '../game/views';
import { ActionBar, BenchFrame, DiceTray, FieldFrame, ITEM_TIER_COL, ITEM_TIER_LABEL, ShopPanel, TopBar, comboReward, itemStatText, type BagToken, type HudActions } from '../game/hud';
import { EnemyZone } from '../game/zone';
import { VillageSkills } from '../game/villageSkills';
import { ComboGuide, InfoPanel, OddsPopup, RelicOverlay, guideSeen, sellRefund } from '../game/panels';
import type { ResultData } from './ResultScene';
import { sfx } from '../../audio/sfx';
import { rigEnabled } from '../rig/battleVisual';
import { FX_TEX } from '../rig/art/fxTex';

interface DragState {
  uid: number;
  pointerId: number;
  view: UnitView;
  sx: number; sy: number;
  dragging: boolean;
}

type DropTarget = { kind: 'pos'; pos: Pos; mode: 'ok' | 'swap' | 'bad' } | { kind: 'sell' } | null;

interface ItemDragState {
  tok: BagToken;
  pointerId: number;
  sx: number; sy: number;
  dragging: boolean;
}

type DamageEvent = Extract<GameEvent, { t: 'damage' }>;
type DeathEvent = Extract<GameEvent, { t: 'enemyDied' }>;

interface DmgBucket { amount: number; last: number; color: string; toEnemy: boolean; target: number; }

const COMBO_RANK: Record<ComboKind, number> = { none: 0, pair: 1, straight: 2, triple: 3 };
const TOAST_Y = 650;

export class GameScene extends Phaser.Scene {
  private ctl: RunController | null = null;
  private difficulty: Difficulty = 'normal';
  private speed = 1;
  private unitViews = new Map<number, UnitView>();
  private enemyViews = new Map<number, EnemyView>();
  private fx!: Fx;
  private top!: TopBar;
  private field!: FieldFrame;
  private zone!: EnemyZone;
  private guide!: ComboGuide;
  private dice!: DiceTray;
  private bench!: BenchFrame;
  private shop!: ShopPanel;
  private action!: ActionBar;
  private villageSkills!: VillageSkills;
  private info!: InfoPanel;
  private relic!: RelicOverlay;
  private odds!: OddsPopup;
  private toaster!: Toaster;
  private hl!: Phaser.GameObjects.Graphics;
  private drag: DragState | null = null;
  private itemDrag: ItemDragState | null = null;
  private itemTip: Phaser.GameObjects.Container | null = null;
  private finished = false;
  private lastPhase = '';
  private buckets = new Map<string, DmgBucket>();
  private pendingHits = new Map<number, number>();
  private pendingKOs = new Set<number>();
  private pendingDeaths = new Map<number, DeathEvent>();
  private hitDelay = new Map<number, number>();
  private spawnFrom: { x: number; y: number } | null = null;
  private emptyStartWarnAt = 0;
  private lastBaseHp = -1;
  private diceSig = '';
  private prevCombo: ComboKind = 'none';
  private guideQueued = false;

  constructor() { super('Game'); }

  private startPerk?: StartPerkId;

  init(data: { difficulty?: Difficulty; startPerk?: StartPerkId }) {
    this.difficulty = data?.difficulty ?? session.difficulty;
    this.startPerk = data?.startPerk;
  }

  create() {
    this.input.on('pointerdown', () => sfx.unlock());
    {
      const t = text(this, RIGHT.x1 - 70, RIGHT.y1 - 30, sfx.muted ? '소리 끔' : '소리 켬', 20, TXT.dim, { bold: true }).setDepth(250).setInteractive({ useHandCursor: true });
      t.on('pointerup', () => { sfx.unlock(); sfx.setMuted(!sfx.muted); t.setText(sfx.muted ? '소리 끔' : '소리 켬'); if (!sfx.muted) sfx.click(); });
    }
    // reset per-run state (scene instances are reused between runs)
    this.ctl = null; this.speed = 1; this.drag = null; this.itemDrag = null; this.itemTip = null; this.finished = false; this.lastPhase = '';
    this.unitViews = new Map(); this.enemyViews = new Map(); this.buckets = new Map(); this.hitDelay = new Map();
    this.pendingHits.clear(); this.pendingKOs.clear(); this.pendingDeaths.clear();
    this.spawnFrom = null; this.emptyStartWarnAt = 0; this.lastBaseHp = -1;
    this.diceSig = ''; this.prevCombo = 'none'; this.guideQueued = false; this.lowGoldArmed = null;

    const actions: HudActions = {
      rollDice: () => this.act(c => c.rollDice()),
      rerollDie: i => this.act(c => c.rerollDie(i)),
      channelDie: i => this.act(c => c.channelDie(i)),
      buy: slot => {
        this.spawnFrom = { x: shopCardX(slot), y: shopCardY };
        if (!this.act(c => c.buy(slot))) this.spawnFrom = null;
      },
      toggleLock: slot => this.act(c => c.toggleLock(slot)),
      rerollShop: () => {
        const sh = this.ctl?.getState().shop;
        if (sh && !this.confirmLowGold('reroll', sh.rerollCost)) return;
        this.act(c => c.rerollShop());
      },
      levelUp: () => {
        const sh = this.ctl?.getState().shop;
        if (sh && sh.levelUpCost !== null && !this.confirmLowGold('level', sh.levelUpCost)) return;
        if (this.act(c => c.levelUpShop())) {
          const st = this.ctl!.getState();
          this.fx.banner(`상점 Lv.${st.shop.level}`, '#d6ccff', 40, 500, 1000);
        }
      },
      showOdds: () => { if (this.ctl) this.odds.toggle(this.ctl.getState()); },
      startBattle: () => this.tryStartBattle(),
      toggleSpeed: () => { this.speed = this.speed >= 3 ? 1 : this.speed + 1; this.action.setSpeed(this.speed); },
      relicInfo: id => { const r = RELIC_BY_ID[id]; if (r) this.toaster.show(`${r.name} — ${r.desc}`, TXT.gold, 2200); },
      openGuide: () => this.openGuide(),
      buyItem: () => {
        const st = this.ctl?.getState();
        if (st && st.bag.length >= st.bagSlots && st.phase === 'prep') { this.toaster.show('가방이 가득 찼어요\n아이템을 토끼에게 먼저 장착하세요', TXT.bad, 2000); this.field.bag.shake(); return; }
        this.act(c => c.buyItem());
      },
      toggleItemLock: () => this.act(c => c.toggleItemLock()),
      itemInfo: (defId, x, y) => this.showItemTip(defId, x, y),
    };

    this.add.rectangle(0, 0, W, H, 0x5c3519, 1).setOrigin(0).setDepth(-10);
    this.fx = new Fx(this);
    this.field = new FieldFrame(this, actions);
    this.zone = new EnemyZone(this, (_lane, msg) => this.toaster.show(msg, TXT.main, 2200));
    this.top = new TopBar(this, this.fx);
    this.dice = new DiceTray(this, actions, this.fx);
    this.bench = new BenchFrame(this);
    this.shop = new ShopPanel(this, actions);
    this.action = new ActionBar(this, actions);
    this.villageSkills = new VillageSkills(this, (id, lane) => this.act(c => c.useVillageSkill(id, lane)), () => {
      this.cancelDrag();
      this.info.close();
      this.odds.close();
      this.hideItemTip();
    });
    this.info = new InfoPanel(this, uid => this.sellUnit(uid),
      uid => this.act(c => c.enhance(uid)), uid => this.ctl?.enhanceQuote(uid) ?? null);
    this.relic = new RelicOverlay(this);
    this.odds = new OddsPopup(this);
    this.guide = new ComboGuide(this, () => this.field.hintGuide(false));
    this.field.hintGuide(!guideSeen());
    this.toaster = new Toaster(this, TOAST_Y);
    this.toaster.cx = W / 2;
    this.hl = this.add.graphics().setDepth(15);

    this.field.bag.onTokenDown = (tok, p) => this.onItemDown(tok, p);
    this.input.on('pointerdown', () => this.hideItemTip());
    this.input.on('pointermove', (p: Phaser.Input.Pointer) => this.onPointerMove(p));
    this.input.on('pointerup', (p: Phaser.Input.Pointer) => this.onPointerUp(p));
    this.input.on('pointerupoutside', (p: Phaser.Input.Pointer) => {
      this.villageSkills.cancel();
      this.onPointerUp(p);
    });
    const cancelSkillPick = () => this.villageSkills.cancel();
    this.input.keyboard?.on('keydown-ESC', cancelSkillPick);
    this.events.once('shutdown', () => this.input.keyboard?.off('keydown-ESC', cancelSkillPick));
    this.events.once('shutdown', () => { session.controller = null; this.ctl = null; });

    const opts: RunOptions = {
      stageId: 'forest', difficulty: this.difficulty, seed: Date.now() % 2 ** 31,
      meta: getMeta(), startPerk: this.startPerk,
    };
    try {
      this.attach(createRun(opts));
    } catch (err) {
      console.error(err);
      this.showFatal('게임 로직을 시작할 수 없습니다', String((err as Error)?.message ?? err));
    }
  }

  private attach(ctl: RunController) {
    this.ctl = ctl;
    session.controller = ctl;
    this.field.showStartPerk(ctl.getState().startPerk);
  }

  private showFatal(title: string, detail: string) {
    const c = this.add.container(0, 0).setDepth(2000);
    c.add(this.add.rectangle(0, 0, W, H, 0x000000, 0.8).setOrigin(0).setInteractive());
    c.add(text(this, W / 2, 420, title, 32, TXT.bad, { serif: true }));
    c.add(text(this, W / 2, 480, detail, 20, TXT.dim, { wordWrap: { width: 600 }, align: 'center' }));
    c.add(new Button(this, W / 2, 600, 320, 76, '타이틀로', { skin: 'dark', onClick: () => this.scene.start('Title') }));
  }

  /** Run a controller action; toast the failure reason. */
  private act(f: (c: RunController) => { ok: boolean; reason?: string }): boolean {
    if (!this.ctl || this.finished) return false;
    const r = f(this.ctl) as { ok: true } | { ok: false; reason: string };
    if (!r.ok) { this.toaster.show(r.reason, TXT.bad); return false; }
    return true;
  }

  /** Warn once (second tap within 3 s proceeds) when spending would leave too little gold to buy any unit. */
  private lowGoldArmed: { kind: string; at: number } | null = null;
  private confirmLowGold(kind: string, cost: number): boolean {
    if (!this.ctl || cost <= 0) return true;
    const st = this.ctl.getState();
    if (st.gold < cost) return true; // can't afford anyway: let the logic say so
    const cheapest = Math.min(...st.shop.slots.filter(o => o).map(o => o!.price), 3);
    const roomToGrow = st.units.filter(u => u.pos.kind === 'board').length < st.deployCap;
    if (st.gold - cost >= cheapest || !roomToGrow) return true;
    const now = this.time.now;
    if (this.lowGoldArmed && this.lowGoldArmed.kind === kind && now - this.lowGoldArmed.at < 3000) { this.lowGoldArmed = null; return true; }
    this.lowGoldArmed = { kind, at: now };
    this.toaster.show('이걸 쓰면 유닛을 살 골드가 부족해져요\n한 번 더 누르면 진행합니다', TXT.accent, 2600);
    return false;
  }

  private tryStartBattle() {
    if (!this.ctl) return;
    const st = this.ctl.getState();
    if (!st.dice.rolled) {
      this.toaster.show('먼저 주사위를 굴려서 골드를 받으세요', TXT.accent, 2000);
      this.dice.nudge();
      return;
    }
    const onBoard = st.units.filter(u => u.pos.kind === 'board').length;
    const now = this.time.now;
    if (onBoard === 0 && now - this.emptyStartWarnAt > 2500) {
      this.emptyStartWarnAt = now;
      this.toaster.show('보드에 배치된 유닛이 없습니다!\n한 번 더 누르면 그대로 시작합니다', TXT.accent, 2200);
      return;
    }
    if (this.act(c => c.startBattle())) {
      this.info.close(); this.odds.close(); this.guide.close(); this.cancelDrag();
    }
  }

  private openGuide() {
    if (this.finished || this.relic.isOpen) return;
    this.info.close(); this.odds.close(); this.cancelDrag();
    this.guide.open();
    this.field.hintGuide(false);
  }

  /** Dice result shown (real roll, or a state change without an event such as debugSetDice). */
  private onDiceRoll(st: Readonly<RunSnapshot>, values: readonly number[], combo: ComboKind, gold: number) {
    const fx = this.fx;
    this.dice.update(st);
    this.top.holdGold(1500);
    this.dice.tumble(values.map((_, i) => i), st.dice.values);
    this.after(600, () => {
      const p = this.dice.comboPos;
      fx.burst(p.x, p.y, 0xf3c84a, 8, 40, 14);
      fx.floatText(this.dice.diePos(Math.floor(values.length / 2)).x, DICE.y0 - 26, `+${gold} 골드`, TXT.gold, 32, 40, 1000);
      this.flyCoins(values.map((_, i) => this.dice.diePos(i)), Math.min(12, 3 + Math.floor(gold / 3)));
      if (combo !== 'none') this.comboFx(combo);
    });
    // first roll ever: explain 족보 once the celebration is over
    if (!guideSeen() && !this.guideQueued) {
      this.guideQueued = true;
      this.time.delayedCall(combo === 'none' ? 1400 : combo === 'triple' ? 2700 : 2300, () => {
        const s = this.ctl?.getState();
        if (s && s.phase === 'prep' && !this.finished && !this.relic.isOpen && !guideSeen()) { this.info.close(); this.openGuide(); }
      });
    }
  }

  /** Delay synced with the dice tumble tween (Phaser's Clock fired the first delayedCall of a scene seconds late). */
  private after(ms: number, fn: () => void) {
    this.tweens.addCounter({ from: 0, to: 1, duration: ms, onComplete: () => { if (this.scene.isActive()) fn(); } });
  }

  private comboFx(kind: ComboKind) {
    if (kind === 'none' || !this.ctl) return;
    const d = this.ctl.getState().dice;
    if (d.combo !== kind) return; // changed again meanwhile
    this.dice.celebrate(d.comboDice ?? [], kind);
    this.fx.combo(kind, `${COMBO_LABEL[kind]}!`, comboReward(kind, d.comboGold));
    if (kind === 'straight') this.time.delayedCall(450, () => this.toaster.show('상점 무료 새로고침!', '#8fe6ff', 1800));
    if (kind === 'triple') this.time.delayedCall(450, () => this.toaster.show('상점에 최고 등급 유닛이 확정 등장!', TXT.gold, 2000));
  }

  /** Gold coins fly from the dice to the gold counter; the counter updates when they land. */
  private flyCoins(from: { x: number; y: number }[], n: number) {
    const to = this.top.goldIconPos;
    for (let i = 0; i < n; i++) {
      const src = from[i % from.length];
      // below the combo banner (depth 410) so coins never cover the combo name
      const c = this.add.image(src.x + (Math.random() - 0.5) * 30, src.y + (Math.random() - 0.5) * 20, ART.icon.gold).setDisplaySize(30, 30).setDepth(405);
      const midX = (c.x + to.x) / 2 + (Math.random() - 0.5) * 160;
      const midY = Math.min(c.y, to.y) + (c.y - to.y) * 0.45;
      const o = { t: 0 }, x0 = c.x, y0 = c.y;
      this.tweens.add({
        targets: o, t: 1, duration: 520, delay: i * 45, ease: 'Sine.in',
        onUpdate: () => {
          const t = o.t, u = 1 - t;
          c.setPosition(u * u * x0 + 2 * u * t * midX + t * t * to.x, u * u * y0 + 2 * u * t * midY + t * t * to.y);
        },
        onComplete: () => c.destroy(),
      });
    }
  }

  private sellUnit(uid: number) {
    if (this.act(c => c.sell(uid))) this.info.close();
  }

  // ------------------------------------------------------------------ frame loop
  update(_time: number, deltaMs: number) {
    const ctl = this.ctl;
    if (!ctl) return;
    const dt = Math.min(deltaMs, 100) / 1000;
    let st = ctl.getState();
    if (st.phase === 'battle' && !this.finished) {
      ctl.tick(dt * this.speed);
      st = ctl.getState();
    }
    const events = ctl.drainEvents();
    const damaged = new Set<number>();
    if (rigEnabled) for (const e of events) if (e.t === 'damage') damaged.add(e.target);
    const seenE = this.syncViews(st, dt, damaged);
    const diceEvent = events.some(e => e.t === 'diceRolled' || e.t === 'dieRerolled');
    this.presentEvents(events, st);
    // dice changed without an event (e.g. debugSetDice): present it like a roll
    const ds = `${st.wave}|${st.dice.rolled}|${st.dice.values.join(',')}`;
    if (ds !== this.diceSig) {
      const prev = this.diceSig;
      this.diceSig = ds;
      if (prev && !diceEvent && st.phase === 'prep' && st.dice.rolled) {
        this.onDiceRoll(st, st.dice.values, st.dice.combo, st.dice.baseGold + st.dice.comboGold);
      }
    }
    this.prevCombo = st.dice.combo;
    this.removeStale(st, seenE, dt);
    this.flushDamage(false);

    if (this.lastBaseHp >= 0 && st.baseHp > this.lastBaseHp) {
      this.fx.floatText(BASE.cx, BASE.cy - 40, `+${st.baseHp - this.lastBaseHp}`, '#7dffa8', 30, 44, 900);
      this.fx.sparkles(BASE.cx, BASE.cy, 0x9dffb8, 6);
    }
    this.lastBaseHp = st.baseHp;
    this.top.update(st);
    this.field.update(st);
    this.zone.update(st);
    this.dice.update(st);
    this.bench.update(st);
    this.shop.update(st);
    this.action.update(st);
    this.villageSkills.update(st);
    this.info.update(st);
    this.handlePhase(st);
  }

  private posOf(u: UnitInstance, st: Readonly<RunSnapshot>) {
    if (u.pos.kind === 'board') return cellCenter(u.pos.lane, u.pos.row);
    const s = benchSlots(st.benchSlots)[u.pos.slot];
    return s ? { x: s.x, y: s.y } : { x: -200, y: BENCH.y0 };
  }

  private syncViews(st: Readonly<RunSnapshot>, dt: number, damaged: Set<number>): Set<number> {
    const now = this.time.now;
    const battle = st.phase === 'battle';
    for (const u of st.units) {
      let v = this.unitViews.get(u.uid);
      const p = this.posOf(u, st);
      if (!v) {
        v = new UnitView(this, u.uid, u.defId);
        const from = this.spawnFrom ?? p;
        v.setPosition(from.x, from.y);
        this.spawnFrom = null;
        const view = v;
        v.hit.on('pointerdown', (ptr: Phaser.Input.Pointer) => this.onUnitDown(view, ptr));
        this.unitViews.set(u.uid, v);
      }
      v.tx = p.x; v.ty = p.y;
      v.sync(u, st.time, now, damaged.has(u.uid) || this.pendingHits.has(u.uid));
      v.step(dt, battle, this.speed);
    }
    const seenE = new Set<number>();
    for (const e of st.enemies) {
      seenE.add(e.uid);
      let v = this.enemyViews.get(e.uid);
      if (!v) {
        v = new EnemyView(this, e.uid, e);
        // painted scene: fresh spawns run out of the cave mouth to the start of their lane
        if (this.textures.exists('wcsrc_bg_scene') && e.y < -3) { v.setPosition(CAVE.x, CAVE.y); v.emerge(); }
        else v.setPosition(fieldX(e.y), fieldY(e.lane) + v.jitter * 0.8);
        this.enemyViews.set(e.uid, v);
      }
      // py(y) = 296 + (y + 0.5) × 80; queued enemies get a small stable x offset so they don't merge into one blob
      v.tx = fieldX(e.y); v.ty = fieldY(e.lane) + v.jitter * 0.8;
      v.sync(e, st.time, now, damaged.has(e.uid) || this.pendingHits.has(e.uid));
      v.step(dt, e.frozenUntil > st.time, this.speed);
    }
    return seenE;
  }

  private removeStale(st: Readonly<RunSnapshot>, seenE: Set<number>, dt: number) {
    if (this.unitViews.size !== st.units.length) {
      const alive = new Set(st.units.map(u => u.uid));
      for (const [uid, v] of this.unitViews) {
        if (alive.has(uid)) continue;
        v.visual.settle();
        this.unitViews.delete(uid);
        if (this.drag?.uid === uid) this.cancelDrag();
        this.tweens.add({ targets: v, alpha: 0, scale: 0.5, duration: 200, onComplete: () => v.destroy() });
      }
    }
    for (const [uid, v] of this.enemyViews) {
      if (seenE.has(uid)) continue;
      if (!v.scene) { this.enemyViews.delete(uid); continue; }
      if (this.pendingDeaths.has(uid)) continue;
      if (v.dying) { v.step(dt, false, this.speed); continue; }
      v.vanish();
      if (!rigEnabled) this.enemyViews.delete(uid);
    }
  }

  // ------------------------------------------------------------------ events → effects
  private unitPos(uid: number) { const v = this.unitViews.get(uid); return v ? { x: v.x, y: v.y - 20 } : null; }
  private enemyPos(uid: number) { const v = this.enemyViews.get(uid); return v ? { x: v.x, y: v.y + v.sprite.y * 0.5 } : null; }

  private presentEvents(events: GameEvent[], st: Readonly<RunSnapshot>) {
    const consumed = new Set<GameEvent>();
    const bombs = new Set<GameEvent>();
    if (rigEnabled) {
      // 폭탄은 피해와 사망 이벤트를 먼저 내보낸다.
      for (let i = 0; i < events.length; i++) {
        const e = events[i];
        if (e.t !== 'villageSkill' || e.id !== 'carrotBomb') continue;
        const targets = new Set(e.targets);
        for (let j = i - 1; j >= 0; j--) {
          const next = events[j];
          if (next.t === 'killGold' || (next.t === 'enemyDied' && targets.has(next.uid))) continue;
          if (next.t !== 'damage' || !next.toEnemy || !targets.delete(next.target)) break;
          bombs.add(next);
        }
      }
    }
    for (let i = 0; i < events.length; i++) {
      const e = events[i];
      if (consumed.has(e)) continue;
      try {
        if (rigEnabled && this.presentRigAction(e, events, i, consumed, st)) continue;
        if (rigEnabled && e.t === 'damage') {
          if (bombs.has(e)) this.cueHits([e], true)(190);
          else this.onDamage(e.target, e.amount, e.toEnemy, e.magic, !!e.crit);
          continue;
        }
        if (rigEnabled && e.t === 'unitKO' && this.pendingHits.has(e.uid)) {
          this.pendingKOs.add(e.uid);
          continue;
        }
        if (rigEnabled && e.t === 'enemyDied' && this.pendingHits.has(e.uid)) {
          this.pendingDeaths.set(e.uid, e);
          continue;
        }
        this.handleEvent(e, st);
      } catch (err) { console.error('event fx failed', e.t, err); }
    }
  }

  private presentRigAction(
    e: GameEvent, events: GameEvent[], index: number, consumed: Set<GameEvent>, st: Readonly<RunSnapshot>,
  ) {
    if (e.t !== 'attack' && e.t !== 'enemyAttack' && e.t !== 'skill') return false;
    const source = e.t === 'enemyAttack' ? this.enemyViews.get(e.src) : this.unitViews.get(e.t === 'skill' ? e.uid : e.src);
    const rig = source?.visual.rig;
    if (!rig || !source || rig.holding) {
      if (e.t === 'enemyAttack' && source instanceof EnemyView && source.boss) this.cameras.main.shake(85, 0.002);
      if (e.t === 'skill') {
        for (const hit of this.followingHits(events, index, new Set(e.targets), true)) {
          consumed.add(hit);
          this.impactDamage(hit, true);
        }
      }
      return false;
    }
    const clip = e.t === 'skill' ? 'skill' : 'attack';
    const targets = new Set(e.t === 'skill' ? e.targets : [e.dst]);
    const hits = this.followingHits(events, index, targets, e.t !== 'enemyAttack');
    for (const hit of hits) consumed.add(hit);
    const marks = new Map<string, () => void>();
    if (e.t === 'skill' && e.skill === 'volley') {
      const batches: DamageEvent[][] = [[], [], []];
      const spread = source instanceof UnitView && source.star === 3;
      let shot = 0;
      for (const hit of hits) {
        if (batches[shot].length && (!spread || batches[shot].some(h => h.target === hit.target))) shot = Math.min(shot + 1, 2);
        batches[shot].push(hit);
      }
      batches.forEach((batch, i) => {
        if (!batch.length) return;
        const land = this.cueHits(batch, true);
        marks.set(`shot${i + 1}`, () => {
          if (i === 0) sfx.skill(); else sfx.shoot();
          land(this.launchAcorns(rig.muzzle(), batch));
        });
      });
      if (!marks.size) marks.set('cast', () => {});
    } else {
      const land = this.cueHits(hits, e.t === 'skill');
      marks.set(e.t === 'skill' ? 'cast' : 'strike', () => {
        this.playSfx(e);
        if (e.t === 'skill') { this.skillFx(e, st); land(); return; }
        if (e.t === 'attack' && e.ranged) { land(this.launchAcorns(rig.muzzle(), hits)); return; }
        const p = e.t === 'attack' ? this.enemyPos(e.dst) : this.unitPos(e.dst);
        if (p) this.fx.puff(ART.fx.slash, p.x, p.y, 46, { dur: 190, grow: 1.15, angle: e.t === 'attack' ? 20 : 200 });
        land();
      });
    }
    const duration = rig.def.clips[clip].dur;
    const interval = source instanceof UnitView ? source.def.atkInterval : duration;
    source.visual.play(clip, Math.max(1, duration / interval), marks);
    return true;
  }

  private followingHits(events: GameEvent[], index: number, targets: Set<number>, toEnemy: boolean) {
    const hits: DamageEvent[] = [];
    for (let i = index + 1; i < events.length; i++) {
      const next = events[i];
      if (next.t === 'killGold' || next.t === 'enemyDied' || next.t === 'unitKO') continue;
      if (next.t !== 'damage' || next.toEnemy !== toEnemy || !targets.has(next.target)) break;
      hits.push(next);
      if (events[index].t !== 'skill') break;
    }
    return hits;
  }

  private launchAcorns(from: { x: number; y: number }, hits: DamageEvent[]) {
    const points = [...new Set(hits.map(hit => hit.target))].map(uid => this.enemyPos(uid)).filter(p => p !== null);
    const distance = Math.max(0, ...points.map(p => Math.hypot(p.x - from.x, p.y - from.y)));
    const flight = Math.min(215, 60 + distance * 0.35) / this.speed;
    for (const p of points) this.fx.projectile(FX_TEX.acorn, from.x, from.y, p.x, p.y, flight, { size: 19, rotate: true, arc: 9 });
    return flight;
  }

  private cueHits(hits: DamageEvent[], skill: boolean) {
    for (const hit of hits) this.pendingHits.set(hit.target, (this.pendingHits.get(hit.target) ?? 0) + 1);
    const apply = () => {
      for (const hit of hits) {
        const pending = (this.pendingHits.get(hit.target) ?? 1) - 1;
        try {
          this.impactDamage(hit, skill);
        } finally {
          if (pending > 0) this.pendingHits.set(hit.target, pending);
          else {
            this.pendingHits.delete(hit.target);
            const death = this.pendingDeaths.get(hit.target);
            if (death) { this.pendingDeaths.delete(hit.target); this.showEnemyDeath(death); }
            if (this.pendingKOs.delete(hit.target)) this.showUnitKO(hit.target);
          }
        }
      }
    };
    return (flight = 0) => { if (flight > 0) this.time.delayedCall(flight, apply); else apply(); };
  }

  private impactDamage(e: DamageEvent, skill: boolean) {
    const p = e.toEnemy ? this.enemyPos(e.target) : this.unitPos(e.target);
    const target = e.toEnemy ? this.enemyViews.get(e.target) : this.unitViews.get(e.target);
    if (!p || !target?.scene) return;
    target.flash(this.time.now);
    if (e.crit || skill || e.amount >= 60) {
      target.visual.impact();
      this.fx.burst(p.x, p.y, e.crit ? COL.gold : COL.goldLight, 4, 24, 6, 220);
    }
    const color = e.crit ? '#ffcc33' : !e.toEnemy ? '#ff7a8a' : e.magic ? TXT.magic : '#ffffff';
    if (e.crit) this.fx.floatText(p.x + 10, p.y - 34, `치명! ${Math.round(e.amount)}`, color, 27, 56, 820, '#3a0a00');
    else this.emitDamage(e.target, e.toEnemy, e.amount, color);
  }

  private showUnitKO(uid: number) {
    const p = this.unitPos(uid);
    if (!p) return;
    this.fx.burst(p.x, p.y, 0x9a94b0, 8, 36, 12);
    this.fx.floatText(p.x, p.y - 40, '기절!', '#ff9aa8', 22, 30, 800);
  }

  private showEnemyDeath(e: DeathEvent) {
    const v = this.enemyViews.get(e.uid);
    const x = v?.x ?? fieldX(e.y), y = v?.y ?? fieldY(e.x);
    this.fx.burst(x, y, 0xfff0b0, 9, 44, 14, 380);
    if (rigEnabled) sfx.enemyDie();
    if (v?.scene) v.die();
    if (!rigEnabled) this.enemyViews.delete(e.uid);
  }

  private playSfx(e: GameEvent) {
    switch (e.t) {
      case 'diceRolled': sfx.diceRoll(); window.setTimeout(() => { if (e.combo !== 'none') sfx.combo(e.combo); for (let i = 0; i < 5; i++) sfx.coin(i); }, 600); break;
      case 'dieRerolled': sfx.diceRoll(); if (e.kept) window.setTimeout(() => { if (e.combo !== 'none') sfx.combo(e.combo); sfx.coin(); }, 600); break;
      case 'bought': sfx.buy(); break;
      case 'itemBought': sfx.buy(); break;
      case 'itemEquipped': sfx.merge(); break;
      case 'enhanced': if (e.ok) sfx.merge(); else sfx.error(); break;
      case 'merged': sfx.merge(); break;
      case 'dieChanneled': sfx.skill(); break;
      case 'sold': sfx.sell(); break;
      case 'battleStart': sfx.waveStart(); break;
      case 'attack': if (e.ranged) sfx.shoot(); else sfx.hit(); break;
      case 'enemyAttack': sfx.hit(); break;
      case 'skill': sfx.skill(); break;
      case 'enemyDied': if (!rigEnabled) sfx.enemyDie(); break;
      case 'killGold': sfx.coin(); break;
      case 'baseHit': sfx.baseHit(); break;
      case 'waveCleared': sfx.waveClear(); break;
      case 'runEnd': if (e.cleared) sfx.victory(); else sfx.defeat(); break;
      default: break;
    }
  }

  private handleEvent(e: GameEvent, st: Readonly<RunSnapshot>) {
    try { this.playSfx(e); } catch { /* audio must never break the game */ }
    const fx = this.fx;
    switch (e.t) {
      case 'diceRolled':
        this.onDiceRoll(st, e.values, e.combo, e.gold);
        break;
      case 'dieRerolled': {
        this.dice.update(st);
        if (e.kept) this.top.holdGold(1300);
        this.dice.tumble([e.index], st.dice.values);
        const upgraded = e.kept && e.combo !== 'none' && COMBO_RANK[e.combo] > COMBO_RANK[this.prevCombo];
        this.after(600, () => {
          const p = this.dice.diePos(e.index);
          if (e.kept) {
            fx.floatText(p.x, p.y - 40, `${e.rolled}! +${e.goldDelta} 골드`, TXT.gold, 24, 30, 900);
            this.flyCoins([p], Math.min(6, 2 + e.goldDelta));
            if (upgraded) this.comboFx(e.combo);
          } else {
            fx.floatText(p.x, p.y - 40, `${e.rolled} → 그대로`, TXT.dim, 21, 26, 900);
          }
        });
        break;
      }
      case 'shopRolled':
        break;
      case 'bought': {
        const v = this.unitViews.get(e.uid);
        if (v) { v.pop(); this.time.delayedCall(180, () => fx.burst(v.tx, v.ty, 0xffffff, 6, 30, 10)); }
        break;
      }
      case 'itemBought': {
        const from = this.shop.itemCardPos;
        const idx = st.bag.findIndex(b => b.uid === e.itemUid);
        const to = this.field.bag.slotPos(Math.max(0, idx)) ?? { x: RIGHT.cx, y: 900 };
        this.field.bag.hide(e.itemUid);
        const img = this.add.image(from.x, from.y, ART.item(e.defId)).setDisplaySize(62, 62).setDepth(650);
        const o = { t: 0 }, midX = (from.x + to.x) / 2 + 30, midY = Math.min(from.y, to.y) - 120;
        this.tweens.add({
          targets: o, t: 1, duration: 520, ease: 'Sine.inOut',
          onUpdate: () => { const t = o.t, u = 1 - t; img.setPosition(u * u * from.x + 2 * u * t * midX + t * t * to.x, u * u * from.y + 2 * u * t * midY + t * t * to.y); img.setDisplaySize(62 - 8 * t, 62 - 8 * t); },
          onComplete: () => { img.destroy(); this.field.bag.reveal(e.itemUid); fx.burst(to.x, to.y, ITEM_TIER_COL[ITEM_BY_ID[e.defId]?.tier ?? 1], 8, 34, 10); },
        });
        fx.floatText(from.x, from.y - 50, `${ITEM_BY_ID[e.defId]?.name ?? ''} 구매!`, TXT.gold, 20, 30, 800);
        break;
      }
      case 'itemEquipped': {
        const v = this.unitViews.get(e.unitUid);
        if (v) {
          fx.burst(v.x, v.y - 10, 0xffe08a, 12, 50, 14, 520);
          fx.ring(v.x, v.y - 10, 0xffe08a, 14, 56, 420, 4);
          const def = ITEM_BY_ID[st.units.find(u => u.uid === e.unitUid)?.items?.find(i => i.uid === e.itemUid)?.defId ?? ''];
          fx.floatText(v.x, v.y - 56, def ? `${def.name} 장착!` : '장착!', TXT.gold, 20, 34, 900);
          v.pop();
        }
        break;
      }
      case 'enhanced': {
        const target = this.info.enhanceTarget(e.uid);
        const pos = target ?? this.unitPos(e.uid);
        if (!pos) break;
        const { x, y } = pos;
        const depth = target?.depth;
        const labelY = y - (target ? 89 : 52);
        if (e.ok) {
          fx.sparks(x, y, COL.goldLight, 18, 100, depth);
          fx.puff(ART.fx2.glow, x, y, 92, { tint: COL.goldLight, blend: true, dur: 480, depth });
          fx.floatText(x, labelY, `강화 성공  ${'★'.repeat(e.star)}`, TXT.gold, 32, 38, 1200, INK_STROKE, depth);
          this.unitViews.get(e.uid)?.pop();
        } else {
          this.cameras.main.shake(140, 0.0025);
          for (const offset of [-24, 0, 24]) {
            fx.puff('uix_dot', x + offset, y - Math.abs(offset) / 2, 50,
              { tint: 0x5a5058, dur: 620, alpha: 0.78, grow: 1.8, depth });
          }
          const result = target && target.star > e.star ? '★-1' : `★${e.star}`;
          fx.floatText(x, labelY, `강화 실패 · ${result}`, TXT.bad, 32, 38, 1200, INK_STROKE, depth);
        }
        break;
      }
      case 'merged':
      case 'hiddenMerged': {
        const v = this.unitViews.get(e.uid);
        const hidden = e.t === 'hiddenMerged';
        const duration = hidden ? 360 : 260;
        if (hidden && v) v.setPosition(v.tx, v.ty).setVisible(false);
        for (const c of e.consumed) {
          const cv = this.unitViews.get(c);
          if (!cv) continue;
          if (this.drag?.uid === c) this.cancelDrag();
          this.unitViews.delete(c);
          cv.hit.disableInteractive();
          const tx = v ? v.tx : cv.x, ty = v ? v.ty : cv.y;
          this.tweens.add({ targets: cv, x: tx, y: ty, scale: 0.4, alpha: 0, duration, ease: 'Cubic.in', onComplete: () => cv.destroy() });
        }
        if (v) {
          this.time.delayedCall(hidden ? duration : 240, () => {
            if (!v.scene || this.unitViews.get(e.uid) !== v) return;
            if (e.t === 'hiddenMerged') {
              const x = v.tx, y = v.ty - 20;
              v.setVisible(true);
              v.pop();
              sfx.skill();
              sfx.merge();
              fx.puff(ART.fx2.glow, x, y, 150, { tint: COL.goldLight, dur: 780, grow: 1.6, blend: true });
              fx.burst(x, y, COL.goldLight, 30, 145, 22, 900);
              fx.ring(x, y, COL.goldLight, 24, 148, 760, 6);
              fx.ring(x, y, COL.ivory, 14, 100, 580, 4);
              fx.banner('숨은 토끼 발견!', TXT.gold, 58, 1700, BOARD_MID_Y - 155);
              fx.banner(UNIT_BY_ID[e.defId].name, TXT.main, 42, 1700, BOARD_MID_Y - 89);
              return;
            }
            fx.burst(v.tx, v.ty - 20, 0xffd34d, 16, 70, 18, 600);
            fx.ring(v.tx, v.ty - 20, 0xffe08a, 16, 80, 500, 5);
            fx.floatText(v.tx, v.ty - 70, '★'.repeat(e.star), '#ffe066', 40, 50, 1100);
            v.pop();
          });
        }
        break;
      }
      case 'sold': {
        const v = this.unitViews.get(e.uid);
        const x = v?.x ?? BX + BW / 2, y = v?.y ?? BENCH.y0;
        fx.floatText(x, y - 30, `+${e.gold}골드`, TXT.gold, 24, 40, 800);
        fx.burst(x, y, 0xffd34d, 8, 36, 12);
        break;
      }
      case 'battleStart':
        fx.banner(`웨이브 ${e.wave} 시작`, st.waveKind === 'boss' ? '#ff8a9a' : st.waveKind === 'elite' ? '#ffd27a' : TXT.main, 52, 700);
        break;
      case 'spawn': {
        const v = this.enemyViews.get(e.uid);
        if (v) {
          // emerge from a crimson rift in the enemy zone
          fx.puff(ART.fx2.glow, v.x, v.y + v.size * 0.25, v.size * 1.3, { tint: 0xff3048, dur: 520, grow: 1.4, blend: true, depth: 19 });
          fx.puff(ART.fx2.ring, v.x, v.y + v.size * 0.32, v.size * 0.9, { tint: 0xff6070, dur: 420, grow: 1.7, blend: true, depth: 19 });
          v.setAlpha(0).setScale(0.55);
          this.tweens.add({ targets: v, alpha: 1, scale: 1, duration: 260, ease: 'Back.out' });
          const en = st.enemies.find(x => x.uid === e.uid);
          if (en) this.zone.pulseLane(en.lane);
        }
        break;
      }
      case 'attack': {
        const src = this.unitViews.get(e.src);
        const dst = this.enemyPos(e.dst);
        if (!src || !dst) break;
        const sx = src.x, sy = src.y - 30;
        if (e.ranged) {
          const magic = src.def?.damageType === 'magic';
          const dur = Math.min(220, 60 + Math.hypot(dst.x - sx, dst.y - sy) * 0.35) / Math.max(1, this.speed);
          if (magic) fx.projectile(ART.fx.orb, sx, sy, dst.x, dst.y, dur, { size: 30, tint: Phaser.Display.Color.HexStringToColor(src.def.look.outfit2).color });
          else fx.projectile(ART.fx.arrow, sx, sy, dst.x, dst.y, dur, { size: 34, rotate: true, arc: 10 });
          this.hitDelay.set(e.dst, dur);
        } else {
          src.lunge(dst.x - src.x, dst.y - src.y);
          fx.puff(ART.fx.slash, dst.x, dst.y, 56, { dur: 220, grow: 1.3, angle: Math.random() * 360 });
        }
        break;
      }
      case 'enemyAttack': {
        const p = this.unitPos(e.dst);
        if (p) fx.puff(ART.fx.slash, p.x + 8, p.y, 44, { dur: 200, grow: 1.2, tint: 0xff7a7a, angle: 200 });
        break;
      }
      case 'skill': this.skillFx(e, st); break;
      case 'villageSkill': this.villageSkillFx(e); break;
      case 'dieChanneled': {
        const from = this.dice.diePos(e.index);
        const x = BOARD_MID_X, y = BOARD_MID_Y;
        fx.sparks(from.x, from.y, COL.goldLight, 6, 38);
        fx.projectile(ART.fx2.spark, from.x, from.y, x, y, 420, {
          tint: COL.goldLight, size: 42, arc: 34,
          onArrive: () => fx.ring(x, y, COL.goldLight, 16, 90, 380, 4),
        });
        break;
      }
      case 'damage': this.onDamage(e.target, e.amount, e.toEnemy, e.magic, !!e.crit); break;
      case 'heal': {
        const p = this.unitPos(e.uid);
        if (p) { fx.floatText(p.x, p.y - 30, `+${Math.round(e.amount)}`, '#7dffa8', 22, 40, 800); fx.sparkles(p.x, p.y, 0x9dffb8, 4); }
        break;
      }
      case 'killGold': {
        // a carrot coin pops out of the fallen enemy and flies to the gold counter
        const x = fieldX(e.y), y = fieldY(e.x);
        const to = this.top.goldIconPos;
        this.top.holdGold(520);
        const c = this.add.image(x, y, ART.icon.gold).setDisplaySize(34, 34).setDepth(405);
        this.tweens.add({ targets: c, y: y - 46, duration: 180, ease: 'Quad.out', onComplete: () => {
          this.tweens.add({ targets: c, x: to.x, y: to.y, displayWidth: 22, displayHeight: 22, duration: 340, ease: 'Cubic.in', onComplete: () => c.destroy() });
        } });
        fx.floatText(x, y - 40, `+${e.gold}`, TXT.gold, 22, 30, 600);
        break;
      }
      case 'reinforced': {
        const v = this.unitViews.get(e.uid);
        if (v) { v.pop(); fx.ring(v.tx, v.ty + 20, 0xffe08a, 16, 70, 380, 4); fx.floatText(v.tx, v.ty - 70, '지원 투입!', '#fff0a8', 22, 30, 800); }
        break;
      }
      case 'enemyDied': this.showEnemyDeath(e); break;
      case 'unitKO': this.showUnitKO(e.uid); break;
      case 'baseHit': {
        this.cameras.main.shake(200, 0.008);
        this.field.baseHit(e.lane);
        fx.floatText(BASE.fenceX + 30, fieldY(e.lane) - 30, `-${e.amount}`, '#ff5a6a', 34, 50, 900);
        fx.burst(BASE.fenceX, fieldY(e.lane), 0xff5a6a, 10, 50, 16);
        break;
      }
      case 'waveCleared': {
        const parts: string[] = [];
        if (e.interest > 0) parts.push(`이자 +${e.interest}골드`);
        if (e.bonusGold > 0) parts.push(`보너스 +${e.bonusGold}골드`);
        if (e.shards > 0) parts.push(`클로버 +${e.shards}`);
        fx.banner(`웨이브 ${e.wave} 클리어`, TXT.gold, 48, 900);
        if (parts.length) this.toaster.show(parts.join(' · '), TXT.gold, 2200);
        break;
      }
      case 'relicOffered':
        this.openRelic(e.choices, st);
        break;
      case 'runEnd':
        this.finish(st);
        break;
    }
  }

  private onDamage(target: number, amount: number, toEnemy: boolean, magic: boolean, crit = false) {
    const now = this.time.now;
    const delay = toEnemy ? this.hitDelay.get(target) : undefined;
    if (delay !== undefined) this.hitDelay.delete(target);
    if (rigEnabled && (crit || amount >= 60)) {
      const hit = { t: 'damage', target, amount, toEnemy, magic, crit } as const;
      if (delay) this.cueHits([hit], false)(delay); else this.impactDamage(hit, false);
      return;
    }
    if (crit) {
      const show = () => {
        this.enemyViews.get(target)?.flash(this.time.now);
        const p = this.enemyPos(target); if (!p) return;
        this.fx.floatText(p.x + 10, p.y - 34, `치명! ${Math.round(amount)}`, '#ffcc33', 27, 56, 820, '#3a0a00');
        this.fx.burst(p.x, p.y, 0xffd24a, 6, 34, 10, 260);
      };
      if (delay) this.time.delayedCall(delay, show); else show();
      return;
    }
    const apply = () => {
      if (toEnemy) this.enemyViews.get(target)?.flash(this.time.now);
      else this.unitViews.get(target)?.flash(this.time.now);
    };
    if (delay) this.time.delayedCall(delay, apply); else apply();
    const color = !toEnemy ? '#ff7a8a' : magic ? TXT.magic : '#ffffff';
    const key = `${toEnemy ? 'e' : 'u'}${target}|${magic ? 1 : 0}`;
    const b = this.buckets.get(key);
    if (!b || now - b.last >= 220) {
      const emit = () => this.emitDamage(target, toEnemy, amount, color);
      if (delay) this.time.delayedCall(delay, emit); else emit();
      this.buckets.set(key, { amount: 0, last: now, color, toEnemy, target });
    } else {
      b.amount += amount;
    }
  }

  private emitDamage(target: number, toEnemy: boolean, amount: number, color: string) {
    const p = toEnemy ? this.enemyPos(target) : this.unitPos(target);
    if (!p) return;
    const n = Math.max(1, Math.round(amount));
    const size = toEnemy ? Math.min(32, 20 + Math.log10(n + 1) * 5) : 20;
    this.fx.floatText(p.x + (Math.random() - 0.5) * 24, p.y - 24, `${n}`, color, size, 36, 650);
  }

  private flushDamage(all: boolean) {
    const now = this.time.now;
    for (const [k, b] of this.buckets) {
      if (b.amount > 0 && (all || now - b.last >= 220)) {
        this.emitDamage(b.target, b.toEnemy, b.amount, b.color);
        b.amount = 0; b.last = now;
      } else if (b.amount === 0 && now - b.last > 1000) {
        this.buckets.delete(k);
      }
    }
  }

  private skillFx(e: Extract<GameEvent, { t: 'skill' }>, st: Readonly<RunSnapshot>) {
    const fx = this.fx;
    const caster = this.unitViews.get(e.uid);
    const cx = caster?.x ?? BOARD_MID_X, cy = (caster?.y ?? BOARD_MID_Y) - 30;
    const def = caster?.def ?? UNIT_BY_ID[st.units.find(u => u.uid === e.uid)?.defId ?? ''];
    // name call-out only for the flashier (magic+) skills to keep the field readable
    if (def && def.rarity !== 'common' && def.rarity !== 'rare') fx.floatText(cx, cy - 56, def.skill.name, '#ffe08a', 20, 26, 900);
    if (caster) fx.ring(cx, cy + 20, 0xffe08a, 20, 56, 380, 3);
    const enemyPts = e.targets.map(t => this.enemyPos(t)).filter((p): p is { x: number; y: number } => !!p);
    const cellPts = (e.cells ?? []).map(c => cellCenter(c.lane, c.row));
    const sp = Math.max(1, this.speed);
    switch (e.skill) {
      case 'shieldUp': {
        const ids = e.targets.length ? e.targets : [e.uid];
        for (const id of ids) {
          const p = this.unitPos(id);
          if (p) { fx.ring(p.x, p.y, 0x7cc4ff, 30, 64, 500, 5, 0.15); fx.sparkles(p.x, p.y, 0xa8dcff, 3); }
        }
        break;
      }
      case 'volley': {
        const pts = enemyPts.length ? enemyPts : [];
        for (let i = 0; i < 3; i++) {
          for (const p of pts) this.time.delayedCall(i * 90 / sp, () => fx.projectile(ART.fx.arrow, cx, cy, p.x, p.y, 140 / sp, { size: 34, rotate: true, tint: 0xfff0a0 }));
        }
        break;
      }
      case 'poisonArrow':
        for (const p of enemyPts) fx.projectile(ART.fx.arrow, cx, cy, p.x, p.y, 160 / sp, { size: 36, rotate: true, tint: 0x8cff6a,
          onArrive: () => fx.puff(ART.fx.poison, p.x, p.y, 70, { dur: 500, grow: 1.4 }) });
        break;
      case 'heal': {
        const ids = e.targets.length ? e.targets : [];
        for (const id of ids) {
          const p = this.unitPos(id);
          if (p) { fx.puff(ART.fx.heal, p.x, p.y, 70, { dur: 600, grow: 1.4 }); fx.sparkles(p.x, p.y, 0x9dffb8, 7); }
        }
        break;
      }
      case 'frostNova': {
        const c = e.cells?.length ? novaCenter(e.cells) : enemyPts[0];
        if (!c) break;
        fx.puff(ART.fx.frost, c.x, c.y, CELL * 2.2, { dur: 650, grow: 1.35, alpha: 0.95 });
        fx.ring(c.x, c.y, 0x9fdcff, 30, CELL * 1.6, 520, 6, 0.18);
        fx.burst(c.x, c.y, 0xcff0ff, 14, CELL * 1.3, 16, 520);
        break;
      }
      case 'shadowStep': {
        if (caster) { caster.setAlpha(0.3); this.tweens.add({ targets: caster, alpha: 1, duration: 300 }); }
        enemyPts.forEach((p, i) => this.time.delayedCall(i * 140 / sp, () => {
          const g = this.add.graphics().setDepth(299);
          g.lineStyle(6, 0x8a3cff, 0.6).lineBetween(cx, cy, p.x, p.y);
          this.tweens.add({ targets: g, alpha: 0, duration: 260, onComplete: () => g.destroy() });
          fx.puff(ART.fx.slash, p.x, p.y, 96, { dur: 320, grow: 1.4, tint: 0xff6b9a, angle: -30 });
          fx.puff(ART.fx.slash, p.x, p.y, 96, { dur: 320, grow: 1.4, tint: 0xffffff, angle: 60 });
        }));
        break;
      }
      case 'chainLightning': {
        const pts = [{ x: cx, y: cy }, ...enemyPts];
        fx.lightning(pts);
        for (const p of enemyPts) fx.puff(ART.fx.bolt, p.x, p.y, 60, { dur: 300, grow: 1.4, blend: true });
        break;
      }
      case 'invest':
        fx.floatText(cx, cy - 20, '다음 주사위 +1', '#9fffc8', 22, 50, 1100);
        { const d = this.dice.diePos(0); fx.projectile(ART.icon.gold, cx, cy, d.x, d.y, 600, { size: 32, arc: 120 }); }
        break;
      case 'meteorShower': {
        const n = Math.max(e.targets.length, e.cells?.length ?? 0);
        for (let i = 0; i < n; i++) {
          const p = (e.targets[i] !== undefined ? this.enemyPos(e.targets[i]) : null) ?? cellPts[i];
          if (p) fx.meteor(p.x + (Math.random() - 0.5) * 20, p.y + (Math.random() - 0.5) * 10, (i * 70) / sp, () => this.cameras.main.shake(60, 0.002));
        }
        break;
      }
      case 'timeStop': {
        const dur = ((def?.skill.values[(st.units.find(u => u.uid === e.uid)?.star ?? 1) - 1] ?? 3) * 1000) / sp;
        fx.boardTint(0x4a3cff, 0.32, dur);
        fx.banner('시간 정지!', '#c9b8ff', 50, 700, BOARD_MID_Y - 160);
        fx.ring(BOARD_MID_X, BOARD_MID_Y, 0xb9a7ff, 40, 520, 700, 8);
        break;
      }
      // ---- v0.6 skills
      case 'groundStomp': {
        this.cameras.main.shake(120, 0.004);
        fx.ring(cx, cy + 30, 0xd9a066, 16, CELL * 1.5, 420, 7, 0.2);
        fx.burst(cx, cy + 30, 0xc8a070, 14, CELL * 1.2, 14, 480);
        for (const p of enemyPts) fx.puff(ART.fx2.ring, p.x, p.y, 50, { tint: 0xffe08a, dur: 400, grow: 1.6 });
        break;
      }
      case 'quickStab': {
        enemyPts.forEach(p => { for (let i = 0; i < 3; i++) this.time.delayedCall(i * 70 / sp, () => fx.puff(ART.fx.slash, p.x + (i - 1) * 6, p.y, 50, { dur: 180, grow: 1.3, angle: -40 + i * 50, tint: 0xfff0d0 })); });
        break;
      }
      case 'fortify': {
        const p = this.unitPos(e.uid);
        if (p) { fx.ring(p.x, p.y, 0xff9a3a, 26, 60, 520, 6, 0.18); fx.puff(ART.fx2.glow, p.x, p.y, 90, { tint: 0xffb45a, dur: 600, grow: 1.2, blend: true }); fx.sparkles(p.x, p.y, 0xffd27a, 5); }
        break;
      }
      case 'snare': {
        for (const p of enemyPts) {
          fx.ring(p.x, p.y + 10, 0x6cb94a, 30, 10, 380, 5, 0.25);
          fx.puff(ART.fx.poison, p.x, p.y + 6, 56, { dur: 600, grow: 1.1, tint: 0x8ae06a });
        }
        break;
      }
      case 'pierceBolt': {
        const lane = st.units.find(u => u.uid === e.uid)?.pos;
        const ly = lane && lane.kind === 'board' ? fieldY(lane.lane) : cy;
        fx.projectile(ART.fx.arrow, cx, ly, ZONE.x1 - 20, ly, 260 / sp, { size: 52, rotate: true, tint: 0xfff6a0 });
        const g = this.add.graphics().setDepth(299);
        g.fillStyle(0xfff6a0, 0.35).fillRect(cx, ly - 7, ZONE.x1 - cx, 14);
        this.tweens.add({ targets: g, alpha: 0, duration: 380, onComplete: () => g.destroy() });
        for (const p of enemyPts) fx.puff(ART.fx2.spark, p.x, p.y, 40, { tint: 0xfff6a0, dur: 300, grow: 1.6, blend: true });
        break;
      }
      case 'honeyBuff': {
        const ids = e.targets.length ? e.targets : [e.uid];
        for (const id of ids) {
          const p = this.unitPos(id);
          if (p) { fx.puff(ART.fx2.glow, p.x, p.y, 70, { tint: 0xffc94a, dur: 600, grow: 1.3, blend: true }); fx.sparkles(p.x, p.y, 0xffe08a, 3); }
        }
        fx.ring(cx, cy + 20, 0xffc94a, 20, CELL * 2, 520, 4);
        break;
      }
      case 'shieldBash': {
        for (const p of enemyPts) { fx.puff(ART.fx2.ring, p.x, p.y, 54, { tint: 0x9fdcff, dur: 360, grow: 1.6 }); fx.burst(p.x, p.y, 0xcfe8ff, 6, 30, 10); }
        if (caster) caster.lunge(0, -1);
        break;
      }
      case 'bladeDance': {
        if (caster) { caster.setAlpha(0.35); this.tweens.add({ targets: caster, alpha: 1, duration: 360 }); }
        enemyPts.forEach((p, i) => this.time.delayedCall(i * 60 / sp, () => {
          fx.puff(ART.fx.slash, p.x, p.y, 70, { dur: 240, grow: 1.4, tint: 0xff9ad0, angle: i * 70 });
        }));
        break;
      }
      case 'arrowRain': {
        enemyPts.forEach((p, i) => this.time.delayedCall((i % 8) * 50 / sp, () =>
          fx.projectile(ART.fx.arrow, p.x + 120 + (Math.random() - 0.5) * 30, p.y - 320, p.x, p.y, 200 / sp, { size: 34, rotate: true, tint: 0xfff0a0 })));
        if (!enemyPts.length) fx.floatText(cx, cy - 30, def?.skill.name ?? '', '#ffe08a', 20, 30, 700);
        break;
      }
      case 'moonBlessing': {
        fx.boardTint(0xc8b8ff, 0.18, 600 / sp);
        fx.banner(def?.skill.name ?? '달의 축복', '#e6dcff', 44, 600, BOARD_MID_Y - 160);
        const ids = e.targets.length ? e.targets : st.units.filter(u => u.pos.kind === 'board').map(u => u.uid);
        for (const id of ids) { const p = this.unitPos(id); if (p) { fx.puff(ART.fx.heal, p.x, p.y, 60, { dur: 600, grow: 1.4, tint: 0xe6dcff }); fx.sparkles(p.x, p.y, 0xe6dcff, 3); } }
        break;
      }
    }
  }

  // ------------------------------------------------------------------ phases
  private villageSkillFx(e: Extract<GameEvent, { t: 'villageSkill' }>) {
    if (e.id === 'cheer') {
      sfx.merge();
      for (const uid of e.targets) {
        const p = this.unitPos(uid);
        if (!p) continue;
        this.fx.ring(p.x, p.y + 30, COL.gold, 20, 50, 560, 4);
        this.fx.puff('uix_spark', p.x + 26, p.y - 48, 32, { tint: COL.goldLight, dur: 600, grow: 1.4 });
        this.fx.sparkles(p.x, p.y - 15, COL.goldLight, 7);
      }
      return;
    }
    if (e.lane === null) return;
    const y = fieldY(e.lane);
    const count = 6;
    for (let i = 0; i < count; i++) {
      const x = BOARD.x0 + (ZONE.x1 - BOARD.x0) * (i + 0.5) / count;
      this.fx.projectile(ART.deco.carrot, x - 20, y - 118, x, y, 190 + i * 32, {
        size: 52, onArrive: () => {
          if (i === 0) {
            sfx.skill();
            if (rigEnabled) this.cameras.main.shake(105, 0.0025);
          }
          this.fx.puff(ART.fx.meteor, x, y, 64, { tint: COL.goldLight, dur: 480, grow: 1.7 });
          this.fx.ring(x, y, COL.carrot, 12, 56, 450, 4);
          this.fx.burst(x, y, COL.goldLight, 7, 52, 13, 490);
        },
      });
    }
  }

  private handlePhase(st: Readonly<RunSnapshot>) {
    if (st.phase !== this.lastPhase) {
      const prev = this.lastPhase;
      this.lastPhase = st.phase;
      if (st.phase !== 'prep') { this.cancelDrag(); this.guide.close(); this.hideItemTip(); }
      if (st.phase === 'prep' && prev && prev !== 'prep') {
        this.flushDamage(true);
        this.fx.banner('준비 단계', TXT.gold, 40, 600, BOARD_MID_Y + 20);
      }
      if (st.phase === 'victory' || st.phase === 'defeat') this.finish(st);
    }
    if (st.phase === 'reward' && !this.relic.isOpen && st.relicChoices?.length) this.openRelic(st.relicChoices, st);
    // Never leave the relic overlay up once the reward phase is over (e.g. chosen via the API).
    if (st.phase !== 'reward' && this.relic.isOpen) { this.relic.close(); this.toaster.setBase(TOAST_Y); }
  }

  private openRelic(choices: string[], st: Readonly<RunSnapshot>) {
    if (this.relic.isOpen || this.finished) return;
    this.info.close(); this.odds.close(); this.guide.close(); this.cancelDrag();
    this.toaster.setBase(FIELD.y1 + 250);
    this.relic.open(choices, st.wave, id => {
      const r = this.ctl?.chooseRelic(id);
      if (r && r.ok) {
        this.relic.close();
        this.toaster.setBase(TOAST_Y);
        const d = RELIC_BY_ID[id];
        this.toaster.show(`${d?.name ?? id} 획득!`, TXT.gold, 1800);
      } else {
        this.toaster.show(r ? (r as { reason: string }).reason : '오류', TXT.bad);
        this.relic.unlock();
      }
    });
  }

  private finish(st: Readonly<RunSnapshot>) {
    if (this.finished || (st.phase !== 'victory' && st.phase !== 'defeat')) return;
    this.finished = true;
    this.relic.close(); this.info.close(); this.odds.close(); this.guide.close(); this.cancelDrag();
    const meta = getMeta();
    try {
      applyRunResult(meta, st);
      saveMeta(session.store, meta);
    } catch (err) { console.error(err); }
    const win = st.phase === 'victory';
    this.fx.banner(win ? '스테이지 클리어' : '마을 함락', win ? TXT.gold : '#ff8a96', 60, 1500);
    if (!win) this.cameras.main.shake(400, 0.01);
    const data: ResultData = {
      cleared: win,
      wavesCleared: win ? st.totalWaves : Math.max(0, st.wave - 1),
      totalWaves: st.totalWaves,
      shardsEarned: st.shardsEarned,
      difficulty: st.difficulty,
      relics: [...st.relics],
      units: st.units.filter(u => u.pos.kind === 'board').map(u => u.defId),
    };
    this.time.delayedCall(2000, () => this.scene.start('Result', data));
  }

  // ------------------------------------------------------------------ drag & drop
  private onUnitDown(view: UnitView, p: Phaser.Input.Pointer) {
    if (!this.ctl || this.finished || this.relic.isOpen || this.info.isOpen || this.guide.isOpen || this.drag || this.itemDrag) return;
    this.odds.close();
    this.drag = { uid: view.uid, pointerId: p.id, view, sx: p.worldX, sy: p.worldY, dragging: false };
  }

  private onPointerMove(p: Phaser.Input.Pointer) {
    if (this.itemDrag) { this.onItemMove(p); return; }
    const d = this.drag;
    if (!d || !this.ctl || p.id !== d.pointerId) return;
    if (!p.isDown) { return; }
    const st = this.ctl.getState();
    if (!d.dragging) {
      if (Math.hypot(p.worldX - d.sx, p.worldY - d.sy) < 12) return;
      // v0.9: during the wave only bench units can be dragged (reinforce an empty cell, rearrange, sell)
      const du = st.units.find(x => x.uid === d.uid);
      if (st.phase !== 'prep' && !(st.phase === 'battle' && du?.pos.kind === 'bench')) { this.drag = null; return; }
      d.dragging = true;
      d.view.dragging = true;
      d.view.setDepth(600);
      d.view.setScale(1.1);
    }
    d.view.setPosition(p.worldX, p.worldY - 22);
    const u = st.units.find(x => x.uid === d.uid);
    if (!u) { this.cancelDrag(); return; }
    const tgt = this.dropTarget(u, p.worldX, p.worldY, st);
    this.drawHighlights(u, st, tgt);
    this.shop.showSellZone(sellRefund(u), tgt?.kind === 'sell');
  }

  private onPointerUp(p: Phaser.Input.Pointer) {
    if (this.itemDrag) { this.onItemUp(p); return; }
    const d = this.drag;
    if (!d || p.id !== d.pointerId) return;
    this.drag = null;
    const ctl = this.ctl;
    if (!ctl) return;
    const st = ctl.getState();
    const u = st.units.find(x => x.uid === d.uid);
    if (!d.dragging) {
      if (u) this.info.open(u, st);
      return;
    }
    this.endDragVisual(d);
    if (!u || (st.phase !== 'prep' && st.phase !== 'battle')) return;
    const tgt = this.dropTarget(u, p.worldX, p.worldY, st);
    if (!tgt) return;
    if (tgt.kind === 'sell') { this.sellUnit(u.uid); return; }
    if (samePos(tgt.pos, u.pos) || tgt.mode === 'bad') return;
    this.act(c => c.move(u.uid, tgt.pos));
  }

  private cancelDrag() {
    const d = this.drag;
    this.drag = null;
    if (d) this.endDragVisual(d);
    this.hl?.clear();
    this.shop?.showSellZone(null);
    this.cancelItemDrag();
  }

  // ------------------------------------------------------------------ item drag (bag → unit)
  private onItemDown(tok: BagToken, p: Phaser.Input.Pointer) {
    if (!this.ctl || this.finished || this.relic.isOpen || this.info.isOpen || this.guide.isOpen || this.drag || this.itemDrag) return;
    this.odds.close();
    this.itemDrag = { tok, pointerId: p.id, sx: p.worldX, sy: p.worldY, dragging: false };
  }

  private onItemMove(p: Phaser.Input.Pointer) {
    const d = this.itemDrag;
    if (!d || !this.ctl || p.id !== d.pointerId || !p.isDown) return;
    const st = this.ctl.getState();
    if (!d.dragging) {
      if (Math.hypot(p.worldX - d.sx, p.worldY - d.sy) < 10) return;
      if (st.phase !== 'prep') { this.itemDrag = null; this.toaster.show('아이템은 준비 단계에서 장착해요', TXT.accent); return; }
      d.dragging = true;
      this.hideItemTip();
      d.tok.c.setDepth(650).setScale(1.25);
    }
    d.tok.c.setPosition(p.worldX, p.worldY - 26);
    const over = this.unitUnder(p.worldX, p.worldY - 10, st);
    for (const u of st.units) {
      const v = this.unitViews.get(u.uid);
      if (!v) continue;
      const full = (u.items?.length ?? 0) >= ITEMS_PER_UNIT;
      v.setDropTarget(over === u.uid ? (full ? 'full' : 'hover') : full ? 'full' : 'ok');
    }
  }

  private onItemUp(p: Phaser.Input.Pointer) {
    const d = this.itemDrag;
    if (!d || p.id !== d.pointerId) return;
    this.itemDrag = null;
    this.clearItemTargets();
    const st = this.ctl?.getState();
    if (!d.dragging) { this.showItemTip(d.tok.defId, d.tok.home.x, d.tok.home.y); return; }
    const back = () => { d.tok.c.setDepth(202); this.tweens.add({ targets: d.tok.c, x: d.tok.home.x, y: d.tok.home.y, scale: 1, duration: 180, ease: 'Quad.out' }); };
    if (!st || st.phase !== 'prep') { back(); return; }
    const uid = this.unitUnder(p.worldX, p.worldY - 10, st);
    if (uid === null) { back(); return; }
    const u = st.units.find(x => x.uid === uid)!;
    if ((u.items?.length ?? 0) >= ITEMS_PER_UNIT) {
      back();
      this.toaster.show(`${UNIT_BY_ID[u.defId]?.name ?? '이 토끼'}은(는) 아이템이 가득 찼어요 (최대 ${ITEMS_PER_UNIT}개)`, TXT.bad, 2000);
      return;
    }
    if (!this.act(c => c.equipItem(d.tok.uid, uid))) { back(); return; }
    d.tok.c.setVisible(false);
  }

  private cancelItemDrag() {
    const d = this.itemDrag;
    this.itemDrag = null;
    this.clearItemTargets();
    if (d) { d.tok.c.setDepth(202).setScale(1).setPosition(d.tok.home.x, d.tok.home.y); }
  }

  private clearItemTargets() { for (const v of this.unitViews.values()) v.setDropTarget(null); }

  /** uid of the unit whose body is under (x, y), board or bench. */
  private unitUnder(x: number, y: number, st: Readonly<RunSnapshot>): number | null {
    let best: number | null = null, bd = Infinity;
    for (const u of st.units) {
      const v = this.unitViews.get(u.uid);
      if (!v) continue;
      const bench = u.pos.kind === 'bench';
      const dx = Math.abs(x - v.x), dy = Math.abs(y - (v.y - (bench ? 2 : 6)));
      if (dx > (bench ? 38 : CELL / 2) || dy > (bench ? 36 : CELL / 2 + 4)) continue;
      const dd = dx * dx + dy * dy;
      if (dd < bd) { bd = dd; best = u.uid; }
    }
    return best;
  }

  /** Small parchment tooltip for an item (tap in the bag). */
  private showItemTip(defId: string, x: number, y: number) {
    this.hideItemTip();
    const def = ITEM_BY_ID[defId];
    if (!def) return;
    const w = 440;
    const tc = ITEM_TIER_COL[def.tier] ?? 0x7ac85a;
    const body = this.add.text(16, 84, `${def.desc}\n\n토끼에게 끌어다 놓으면 장착돼요.\n한 토끼에 최대 ${ITEMS_PER_UNIT}개 · 장착하면 뺄 수 없어요.`, style(20, TXT.main, { wordWrap: { width: w - 32, useAdvancedWrap: true }, lineSpacing: 4 }));
    const h = body.y + body.height + 16;
    const bg = slice(this, w / 2, h / 2, w, h, 'panel');
    const icon = this.add.image(46, 46, ART.item(defId)).setDisplaySize(56, 56);
    const name = this.add.text(84, 22, def.name, style(22, TXT.main, { serif: true }));
    const tier = this.add.text(84, 54, ` ${ITEM_TIER_LABEL[def.tier] ?? ''} `, style(20, '#ffffff', { bold: true, backgroundColor: deepen(tc, 0.25), stroke: INK_STROKE, strokeThickness: 2 }));
    const stat = this.add.text(84 + tier.width + 8, 54, itemStatText(def), style(20, TXT.good, { bold: true }));
    const cx = Math.max(8, Math.min(x - w - 40, W - w - 8)), cy = Math.max(64, Math.min(y - h / 2, H - h - 8));
    this.itemTip = this.add.container(cx, cy, [bg, icon, name, tier, stat, body]).setDepth(640).setAlpha(0);
    this.tweens.add({ targets: this.itemTip, alpha: 1, duration: 120 });
  }
  private hideItemTip() { this.itemTip?.destroy(); this.itemTip = null; }

  private endDragVisual(d: DragState) {
    d.view.dragging = false;
    d.view.setScale(1);
    this.hl.clear();
    this.shop.showSellZone(null);
  }

  private dropTarget(u: UnitInstance, x: number, y: number, st: Readonly<RunSnapshot>): DropTarget {
    if (y >= SHOP.y0 - 4 && y <= SHOP.y1 + 30 && x >= BX && x <= BX + BW) return { kind: 'sell' };
    const cell = cellAt(x, y);
    if (cell) {
      const pos: Pos = { kind: 'board', lane: cell.lane, row: cell.row };
      return { kind: 'pos', pos, mode: this.dropMode(u, pos, st) };
    }
    const slots = benchSlots(st.benchSlots);
    for (let i = 0; i < slots.length; i++) {
      const s = slots[i];
      if (Math.abs(x - s.x) <= s.w / 2 + 6 && Math.abs(y - s.y) <= s.h / 2 + 8) {
        const pos: Pos = { kind: 'bench', slot: i };
        return { kind: 'pos', pos, mode: this.dropMode(u, pos, st) };
      }
    }
    return null;
  }

  private dropMode(u: UnitInstance, to: Pos, st: Readonly<RunSnapshot>): 'ok' | 'swap' | 'bad' {
    const occ = st.units.find(o => o.uid !== u.uid && samePos(o.pos, to));
    if (occ) return st.phase === 'battle' && to.kind === 'board' ? 'bad' : 'swap';
    if (to.kind === 'board' && u.pos.kind === 'bench') {
      const onBoard = st.units.filter(o => o.pos.kind === 'board').length;
      if (onBoard >= st.deployCap) return 'bad';
    }
    return 'ok';
  }

  private drawHighlights(u: UnitInstance, st: Readonly<RunSnapshot>, tgt: DropTarget) {
    const g = this.hl;
    g.clear();
    const colors = { ok: 0x5fd890, swap: 0xf3c84a, bad: 0xe0485c };
    for (let lane = 0; lane < 5; lane++) {
      for (let row = 0; row < 7; row++) {
        const pos: Pos = { kind: 'board', lane, row };
        const m = this.dropMode(u, pos, st);
        const hover = tgt?.kind === 'pos' && samePos(tgt.pos, pos);
        const x = fieldX(row) - CELL_W / 2, y = BOARD.y0 + lane * CELL;
        g.fillStyle(colors[m], hover ? 0.36 : m === 'bad' ? 0.12 : 0.16).fillRect(x + 4, y + 4, CELL_W - 8, CELL - 8);
        g.lineStyle(hover ? 3 : 1.5, colors[m], hover ? 1 : 0.5).strokeRect(x + 4, y + 4, CELL_W - 8, CELL - 8);
      }
    }
    benchSlots(st.benchSlots).forEach((s, i) => {
      const pos: Pos = { kind: 'bench', slot: i };
      const m = this.dropMode(u, pos, st);
      const hover = tgt?.kind === 'pos' && samePos(tgt.pos, pos);
      g.fillStyle(colors[m], hover ? 0.34 : 0.12).fillRect(s.x - s.w / 2, s.y - s.h / 2, s.w, s.h);
      if (hover) g.lineStyle(3, colors[m], 1).strokeRect(s.x - s.w / 2, s.y - s.h / 2, s.w, s.h);
    });
  }
}

function samePos(a: Pos, b: Pos) {
  if (a.kind === 'board' && b.kind === 'board') return a.lane === b.lane && a.row === b.row;
  if (a.kind === 'bench' && b.kind === 'bench') return a.slot === b.slot;
  return false;
}

/** Center of a (possibly edge-clipped) 3×3 frost area. */
function novaCenter(cells: { lane: number; row: number }[]) {
  const mid = (vals: number[], max: number) => {
    const u = [...new Set(vals)].sort((a, b) => a - b);
    if (u.length >= 3) return u[1];
    if (u.length === 2) return u[0] === 0 ? 0 : u[1] === max ? max : (u[0] + u[1]) / 2;
    return u[0];
  };
  return cellCenter(mid(cells.map(c => c.lane), 4), mid(cells.map(c => c.row), 6));
}
