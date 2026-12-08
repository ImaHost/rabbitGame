import Phaser from 'phaser';
import { ART, ART_ANCHORS } from '../../art';
import { ENEMY_BY_ID, ITEM_BY_ID, UNIT_BY_ID, RARITY_COLOR, C, type EnemyInstance, type UnitDef, type UnitInstance } from '../../game';
import { COL, style } from '../theme';
import { Bar } from '../widgets';
import { CELL, W } from './layout';
import { BattleVisual } from '../rig/battleVisual';

// 80 px cells (v0.6). Sprite is 128 px; feet sit FEET_Y below the cell center.
const BOARD_SCALE = 0.45;   // unit_hd textures are 256 px
const BENCH_SCALE = 0.25;
const FEET_Y = 32;
const BENCH_FEET_Y = 28;
/** Item tier colors for the little badges (leaf / sky / honey). */
const TIER_COL: Record<number, number> = { 1: 0x7ac85a, 2: 0x5fb4e8, 3: 0xf3b42a };

/** Visual for one unit (board or bench). Position is driven by GameScene. */
export class UnitView extends Phaser.GameObjects.Container {
  readonly def: UnitDef;
  readonly sprite: Phaser.GameObjects.Image;
  readonly visual: BattleVisual;
  readonly hit: Phaser.GameObjects.Zone;
  private readonly ring: Phaser.GameObjects.Ellipse;
  private readonly shadow: Phaser.GameObjects.Image;
  private readonly hpBar: Bar;
  private readonly manaBar: Bar;
  private readonly stars: Phaser.GameObjects.Image[] = [];
  private readonly shieldFx: Phaser.GameObjects.Ellipse;
  private koText: Phaser.GameObjects.Text | null = null;
  private itemBadges: Phaser.GameObjects.Container[] = [];
  private itemSig = '';
  /** drop-target ring shown while an item is dragged */
  private readonly target: Phaser.GameObjects.Ellipse;
  star = 0;
  onBench = false;
  ko = false;
  /** target position (smoothly approached) */
  tx = 0; ty = 0;
  dragging = false;
  private flashUntil = 0;
  private bob = Math.random() * Math.PI * 2;

  constructor(scene: Phaser.Scene, readonly uid: number, defId: string) {
    super(scene, 0, 0);
    this.def = UNIT_BY_ID[defId];
    const rc = RARITY_COLOR[this.def?.rarity ?? 'common'];
    this.shadow = scene.add.image(0, FEET_Y, 'uix_shadow').setDisplaySize(84, 22);
    this.ring = scene.add.ellipse(0, FEET_Y, 78, 20, rc, 0.25).setStrokeStyle(2, rc, 0.85);
    this.target = scene.add.ellipse(0, 0, 70, 82, 0x5fd890, 0.16).setStrokeStyle(3, 0x5fd890, 0.95).setVisible(false);
    this.sprite = scene.add.image(0, FEET_Y, ART.unitHd(defId)).setOrigin(0.5, ART_ANCHORS.unit.originY).setScale(BOARD_SCALE);
    this.shieldFx = scene.add.ellipse(0, -14, 104, 118, 0x7cc4ff, 0.16).setStrokeStyle(3, 0xa8dcff, 0.9).setVisible(false);
    this.add([this.target, this.shadow, this.ring, this.sprite, this.shieldFx]);
    this.visual = new BattleVisual(this.sprite, defId, FEET_Y, 1.15, 1);
    this.visual.mount(this);
    if (this.visual.rig) this.shadow.setVisible(false);
    this.hpBar = new Bar(scene, -34, FEET_Y + 9, 68, 6, COL.hp, COL.hpBack, this);
    this.manaBar = new Bar(scene, -34, FEET_Y + 16, 68, 4, COL.mana, COL.hpBack, this);
    this.hit = scene.add.zone(0, -4, CELL - 10, CELL - 6);
    this.add(this.hit);
    this.hit.setInteractive({ useHandCursor: true });
    scene.add.existing(this);
  }

  /** Apply snapshot data. */
  sync(u: UnitInstance, time: number, now: number, waiting: boolean) {
    const bench = u.pos.kind === 'bench';
    if (bench !== this.onBench || this.star === 0) {
      this.onBench = bench;
      this.layoutMode();
    }
    if (u.star !== this.star) this.setStars(u.star);
    const isig = (u.items ?? []).map(i => i.defId).join(',');
    if (isig !== this.itemSig) this.setItems(isig ? isig.split(',') : []);
    const f = u.maxHp > 0 ? u.hp / u.maxHp : 0;
    if (!waiting) {
      this.hpBar.set(f);
      this.hpBar.setColor(f < 0.35 ? COL.hpLow : COL.hp);
    }
    this.manaBar.set(u.maxMana > 0 ? u.mana / u.maxMana : 0);
    const shield = (u.shieldUntil ?? 0) > time;
    this.shieldFx.setVisible(shield && !bench && !u.knockedOut);
    this.visual.rig?.setStance(shield ? 'block' : null);
    if (!waiting && u.knockedOut !== this.ko) {
      this.ko = u.knockedOut;
      if (this.ko) {
        this.visual.settle();
        this.visual.rig?.play('ko');
        this.sprite.setTint(0x4a4a5a).setAlpha(0.55);
        this.sprite.setAngle(-80);
        this.sprite.setY(this.feetY() - 6);
        this.koText ??= this.scene.add.text(0, -10, '기절', style(20, '#ff9aa6', { bold: true, stroke: '#3a2214', strokeThickness: 4 })).setOrigin(0.5);
        this.add(this.koText);
        this.koText.setVisible(true);
      } else {
        this.visual.reset();
        this.visual.rig?.play('place');
        this.sprite.clearTint().setAlpha(1).setAngle(0).setY(this.feetY());
        this.koText?.setVisible(false);
      }
    }
    if (this.flashUntil && now > this.flashUntil) {
      this.flashUntil = 0;
      this.sprite.setTintMode(Phaser.TintModes.MULTIPLY);
      if (this.ko) this.sprite.setTint(0x4a4a5a); else this.sprite.clearTint();
    }
  }

  /** idle bob + smooth move */
  step(dt: number, battle: boolean, speed: number) {
    if (this.visual.rig) this.visual.rig.calm = !battle || this.onBench;
    this.visual.step(dt, speed, this.visible && this.x > -120 && this.x < W + 120);
    if (this.dragging) return;
    const k = 1 - Math.exp(-dt * 16);
    this.x += (this.tx - this.x) * k;
    this.y += (this.ty - this.y) * k;
    if (!this.ko && !this.visual.stopped && !this.visual.rig) {
      this.bob += dt * (battle ? 6 : 2.6);
      this.sprite.scaleY = this.baseScale() * (1 + Math.sin(this.bob) * 0.022);
    }
    this.setDepth(20 + this.y / 100);
  }

  private baseScale() { return this.onBench ? BENCH_SCALE : BOARD_SCALE; }
  private feetY() { return this.onBench ? BENCH_FEET_Y : FEET_Y; }

  private layoutMode() {
    const s = this.baseScale();
    this.sprite.setScale(s).setY(this.feetY());
    this.visual.setLayout(this.feetY(), this.onBench ? 0.66 : 1.15);
    this.ring.setVisible(!this.onBench);
    this.shadow.setY(this.feetY()).setDisplaySize(this.onBench ? 52 : 84, this.onBench ? 14 : 22);
    this.hpBar.setVisible(!this.onBench);
    this.manaBar.setVisible(!this.onBench);
    this.layoutStars();
    this.layoutItems();
  }

  /** Small round item badges stacked on the unit's right side (board) / lower right (bench). */
  private setItems(ids: string[]) {
    const grew = ids.length > this.itemBadges.length && this.itemSig !== '';
    this.itemSig = ids.join(',');
    for (const b of this.itemBadges) b.destroy();
    this.itemBadges = ids.map(id => {
      const tier = ITEM_BY_ID[id]?.tier ?? 1;
      const bg = this.scene.add.circle(0, 0, 12, 0xfff4dc, 1).setStrokeStyle(2.5, TIER_COL[tier], 1);
      const img = this.scene.add.image(0, 0, ART.item(id)).setDisplaySize(24, 24);
      const c = this.scene.add.container(0, 0, [bg, img]);
      this.add(c);
      return c;
    });
    this.layoutItems();
    if (grew) {
      const last = this.itemBadges[this.itemBadges.length - 1];
      last.setScale(2.2);
      this.scene.tweens.add({ targets: last, scale: 1, duration: 320, ease: 'Back.out' });
    }
  }

  private layoutItems() {
    this.itemBadges.forEach((b, i) => {
      if (this.onBench) b.setPosition(24, 16 - i * 17);
      else b.setPosition(-44, 18 - i * 23);
    });
  }

  /** Item drag feedback: 'ok' (can equip), 'full' (3 items), 'hover' (pointer is over this unit), null = off. */
  setDropTarget(mode: 'ok' | 'full' | 'hover' | null) {
    if (!mode) { this.target.setVisible(false); return; }
    const col = mode === 'full' ? 0xe0485c : mode === 'hover' ? 0xffd34d : 0x5fd890;
    const y = this.onBench ? 2 : -4;
    this.target.setVisible(true).setPosition(0, y).setFillStyle(col, mode === 'hover' ? 0.3 : 0.14).setStrokeStyle(mode === 'hover' ? 4 : 2.5, col, 0.95);
    this.target.setSize(this.onBench ? 62 : 96, this.onBench ? 70 : 104);
  }

  get itemCount() { return this.itemBadges.length; }

  private setStars(n: number) {
    this.star = n;
    for (const s of this.stars) s.destroy();
    this.stars.length = 0;
    for (let i = 0; i < n; i++) {
      const img = this.scene.add.image(0, 0, ART.icon.star).setDisplaySize(18, 18);
      this.stars.push(img);
      this.add(img);
    }
    this.layoutStars();
  }

  private layoutStars() {
    const n = this.stars.length;
    const y = this.onBench ? -24 : -52;
    const x0 = this.onBench ? -34 : -40;
    this.stars.forEach((s, i) => s.setPosition(x0 + i * 13, y));
    if (n === 3) this.stars.forEach(s => s.setTint(0xffe066));
  }

  flash(now: number) {
    if (!this.scene) return;
    this.visual.hurt();
    if (this.visual.rig) return;
    this.sprite.setTintMode(Phaser.TintModes.FILL).setTint(0xffffff);
    this.flashUntil = now + 70;
  }

  /** little hop used on merge/buy */
  pop() {
    if (!this.scene) return; // destroyed (e.g. consumed by a chain merge before a delayed call)
    if (this.visual.rig) { this.visual.rig.play('place'); return; }
    this.scene.tweens.add({ targets: this.sprite, scaleX: this.baseScale() * 1.25, scaleY: this.baseScale() * 1.25, duration: 140, yoyo: true, ease: 'Quad.out' });
  }

  /** lunge toward a direction (attack) */
  lunge(dx: number, dy: number) {
    if (!this.scene) return;
    const len = Math.hypot(dx, dy) || 1;
    this.scene.tweens.add({ targets: this.sprite, x: (dx / len) * 16, y: this.feetY() + (dy / len) * 10, duration: 80, yoyo: true, ease: 'Quad.out',
      onComplete: () => { this.sprite.x = 0; this.sprite.y = this.feetY(); } });
  }
}

/** Stable small offset across the lane per enemy so a queue (0.35-row spacing) reads as a column of bodies, not one blob. */
export function queueJitter(uid: number): number {
  // consecutive spawns usually get consecutive uids → alternate sides (zig-zag), 8–15 px, stable per enemy
  const h = Math.imul(uid ^ 0x9e3779b9, 0x85ebca6b) >>> 0;
  return (uid % 2 ? 1 : -1) * (8 + (h % 8));
}

/** Visual for one enemy. */
export class EnemyView extends Phaser.GameObjects.Container {
  readonly sprite: Phaser.GameObjects.Image;
  readonly visual: BattleVisual;
  readonly hpBar: Bar;
  private readonly shadow: Phaser.GameObjects.Image;
  private readonly aura: Phaser.GameObjects.Ellipse | null = null;
  private flashUntil = 0;
  private statusTint = -1;
  tx = 0; ty = 0;
  dying = false;
  readonly flying: boolean;
  readonly size: number;
  readonly jitter: number;
  private t = Math.random() * 10;
  readonly boss: boolean;
  private deathTime = 0;

  constructor(scene: Phaser.Scene, readonly uid: number, e: EnemyInstance) {
    super(scene, 0, 0);
    const def = ENEMY_BY_ID[e.defId];
    this.flying = e.flying;
    this.boss = !!def?.boss;
    this.jitter = queueJitter(uid);
    // EnemyInstance.scale is documented as the render scale; fall back to def.scale × elite.
    const mul = e.scale && e.scale > 0 ? e.scale : (def?.scale ?? 1) * (e.elite ? C.ELITE_SCALE : 1);
    const s = 0.39 * mul; // enemy_hd textures are 224 px
    this.size = 224 * s;
    // ground shadows are baked into enemy art; flyers get an extra soft one on the ground
    this.shadow = scene.add.image(0, this.size * 0.4 + 6, 'uix_shadow').setDisplaySize(this.size * 0.7, this.size * 0.2).setAlpha(0.45).setVisible(this.flying);
    this.add(this.shadow);
    if (e.elite || def?.boss) {
      const col = def?.boss ? 0xff3d55 : 0xf3c84a;
      this.aura = scene.add.ellipse(0, this.size * 0.34, this.size * 0.95, this.size * 0.3, col, 0.3).setStrokeStyle(3, col, 0.9);
      this.add(this.aura);
      scene.tweens.add({ targets: this.aura, alpha: 0.55, duration: 500, yoyo: true, repeat: -1 });
    }
    this.sprite = scene.add.image(0, 0, ART.enemyHd(e.defId)).setScale(s);
    this.add(this.sprite);
    this.visual = new BattleVisual(this.sprite, e.defId, this.size * 0.40, this.size / 91, -1);
    this.visual.mount(this);
    const bw = Math.max(44, Math.min(this.size * 0.8, 110));
    const big = !!def?.boss;
    this.hpBar = new Bar(scene, -bw / 2, -this.size * 0.42 - 4, bw, big ? 7 : 5, e.elite || big ? 0xe8a23c : COL.enemyHp, COL.hpBack, this);
    scene.add.existing(this);
  }

  sync(e: EnemyInstance, time: number, now: number, waiting: boolean) {
    if (!waiting) this.hpBar.set(e.maxHp > 0 ? e.hp / e.maxHp : 0);
    let tint = -1;
    if (e.frozenUntil > time) tint = 0x8fd3ff;
    else if (e.poisonUntil > time) tint = 0xa8ff8c;
    else if (e.slowUntil > time) tint = 0xc6e6ff;
    if (e.vulnerableUntil > time && tint < 0) tint = 0xe0b0ff;
    if (this.flashUntil && now > this.flashUntil) { this.flashUntil = 0; this.statusTint = -2; }
    if (!this.flashUntil && tint !== this.statusTint) {
      this.statusTint = tint;
      this.visual.rig?.setStatusTint(tint < 0 ? null : tint);
      this.sprite.setTintMode(Phaser.TintModes.MULTIPLY);
      if (tint < 0) this.sprite.clearTint(); else this.sprite.setTint(tint);
    }
  }

  private emergeT = 0;
  /** Spawned at the cave mouth: approach the lane slowly for a moment (small, then full size). */
  emerge() { this.emergeT = 0.7; this.setScale(0.55); }

  step(dt: number, frozen: boolean, speed: number) {
    if (this.dying) {
      if (!this.visual.rig || !this.deathTime) return;
      this.visual.step(dt, speed, true);
      if (!this.visual.stopped) this.deathTime -= dt * speed;
      if (this.deathTime <= 0) this.destroy();
      return;
    }
    const oldX = this.x, oldY = this.y;
    if (this.emergeT > 0) { this.emergeT -= dt; this.setScale(Math.min(1, this.scaleX + dt * 0.9)); if (this.emergeT <= 0) this.setScale(1); }
    const k = 1 - Math.exp(-dt * (this.emergeT > 0 ? 4.5 : 14));
    this.x += (this.tx - this.x) * k;
    this.y += (this.ty - this.y) * k;
    const rig = this.visual.rig;
    if (rig) {
      const movement = Math.hypot(this.x - oldX, this.y - oldY) / (Math.max(dt * speed, 0.001) * rig.scale * this.scaleX);
      rig.setLoop('walk').setMoveSpeed(frozen ? 0 : movement);
    } else if (!frozen && !this.visual.stopped) this.t += dt;
    this.visual.step(dt, speed, this.x > -120 && this.x < W + 120);
    const wob = this.flying ? Math.sin(this.t * 6) * 5 - 16 : Math.abs(Math.sin(this.t * 5)) * -3;
    if (!rig && !this.visual.stopped) this.sprite.y = wob;
    // deeper (closer to the base) draws on top; flyers above ground units at the same y
    this.setDepth(20 + this.y / 100 + (this.flying ? 0.4 : 0.005));
  }

  flash(now: number) {
    if (!this.scene) return;
    this.visual.hurt();
    if (this.visual.rig) return;
    this.sprite.setTintMode(Phaser.TintModes.FILL).setTint(0xffffff);
    this.flashUntil = now + 60;
  }

  die() {
    if (this.dying || !this.scene) return;
    this.dying = true;
    this.hpBar.setVisible(false);
    if (this.visual.rig) {
      this.visual.settle();
      this.visual.rig.play('die');
      this.deathTime = this.visual.rig.def.clips.die.dur;
      return;
    }
    this.scene.tweens.add({ targets: this, alpha: 0, scaleX: 1.3, scaleY: 0.4, duration: 260, ease: 'Quad.in', onComplete: () => this.destroy() });
  }

  /** reached base: sink into the base strip */
  vanish() {
    if (this.dying || !this.scene) return;
    this.dying = true;
    this.hpBar.setVisible(false);
    this.visual.settle();
    this.scene.tweens.add({ targets: this, alpha: 0, y: this.y + 20, duration: 200, onComplete: () => this.destroy() });
  }
}
