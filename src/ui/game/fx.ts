import Phaser from 'phaser';
import { ART } from '../../art';
import type { ComboKind } from '../../game';
import { COMBO_COL, INK_STROKE, bright, style } from '../theme';
import { BOARD, W, H } from './layout';

const FX_DEPTH = 300;
/** Middle of the board — banners land here. */
export const BOARD_MID_Y = Math.round((BOARD.y0 + BOARD.y1) / 2);
export const BOARD_MID_X = Math.round(W / 2);

/** Short-lived visual effects. Everything self-destructs. */
export class Fx {
  private floating = 0;
  private comboRoot: Phaser.GameObjects.Container | null = null;
  constructor(private scene: Phaser.Scene) {}

  get tweens() { return this.scene.tweens; }

  floatText(x: number, y: number, s: string, color: string, size = 22, rise = 44, dur = 750, stroke: string = INK_STROKE, depth = FX_DEPTH + 50) {
    color = bright(color);
    if (this.floating > 70) return;
    this.floating++;
    const t = this.scene.add.text(x, y, s, style(size, color, { bold: true, stroke, strokeThickness: 5 })).setOrigin(0.5).setDepth(depth);
    t.setScale(Math.max(0.6, 20 / size));
    this.tweens.add({ targets: t, scale: 1, duration: 120, ease: 'Back.out' });
    this.tweens.add({ targets: t, y: y - rise, duration: dur, ease: 'Cubic.out' });
    this.tweens.add({ targets: t, alpha: 0, delay: dur * 0.6, duration: dur * 0.4, onComplete: () => { t.destroy(); this.floating--; } });
  }

  /** A sprite flying from a to b. */
  projectile(key: string, x0: number, y0: number, x1: number, y1: number, dur: number, opts: { size?: number; tint?: number; rotate?: boolean; arc?: number; onArrive?: () => void } = {}) {
    const img = this.scene.add.image(x0, y0, key).setDepth(FX_DEPTH);
    const size = opts.size ?? 36;
    img.setDisplaySize(size, size);
    if (opts.tint !== undefined) img.setTint(opts.tint);
    const ang = Math.atan2(y1 - y0, x1 - x0);
    if (opts.rotate) img.setRotation(ang);
    const arc = opts.arc ?? 0;
    const o = { p: 0 };
    this.tweens.add({
      targets: o, p: 1, duration: dur, ease: 'Linear',
      onUpdate: () => {
        const p = o.p;
        img.setPosition(x0 + (x1 - x0) * p, y0 + (y1 - y0) * p - Math.sin(p * Math.PI) * arc);
      },
      onComplete: () => { img.destroy(); opts.onArrive?.(); },
    });
  }

  /** Sprite that appears, grows/fades. */
  puff(key: string, x: number, y: number, size: number, opts: { tint?: number; dur?: number; grow?: number; angle?: number; alpha?: number; blend?: boolean; depth?: number } = {}) {
    const img = this.scene.add.image(x, y, key).setDepth(opts.depth ?? FX_DEPTH).setDisplaySize(size, size).setAlpha(opts.alpha ?? 1);
    if (opts.tint !== undefined) img.setTint(opts.tint);
    if (opts.angle !== undefined) img.setAngle(opts.angle);
    if (opts.blend) img.setBlendMode(Phaser.BlendModes.ADD);
    const g = opts.grow ?? 1.5;
    this.tweens.add({ targets: img, scaleX: img.scaleX * g, scaleY: img.scaleY * g, alpha: 0, duration: opts.dur ?? 380, ease: 'Quad.out', onComplete: () => img.destroy() });
    return img;
  }

  /** Expanding ring. */
  ring(x: number, y: number, color: number, r0: number, r1: number, dur = 400, width = 4, fillAlpha = 0) {
    const c = this.scene.add.circle(x, y, r0, color, fillAlpha).setStrokeStyle(width, color, 1).setDepth(FX_DEPTH);
    const s = r1 / r0;
    this.tweens.add({ targets: c, scale: s, alpha: 0, duration: dur, ease: 'Cubic.out', onComplete: () => c.destroy() });
  }

  /** Radial burst of glowing dots. */
  burst(x: number, y: number, color: number, n = 10, dist = 46, size = 14, dur = 420, depth = FX_DEPTH) {
    for (let i = 0; i < n; i++) {
      const a = (i / n) * Math.PI * 2 + Math.random() * 0.4;
      const d = dist * (0.6 + Math.random() * 0.5);
      const img = this.scene.add.image(x, y, 'uix_dot').setDepth(depth).setTint(color).setDisplaySize(size, size).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: img, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d, alpha: 0, scale: img.scale * 0.4, duration: dur * (0.8 + Math.random() * 0.4), ease: 'Cubic.out', onComplete: () => img.destroy() });
    }
  }

  /** Rising sparkles (heal / buffs). */
  sparkles(x: number, y: number, color: number, n = 6) {
    for (let i = 0; i < n; i++) {
      const img = this.scene.add.image(x + (Math.random() - 0.5) * 50, y + 10 + Math.random() * 20, 'uix_spark').setDepth(FX_DEPTH).setTint(color)
        .setDisplaySize(16, 16).setBlendMode(Phaser.BlendModes.ADD);
      this.tweens.add({ targets: img, y: img.y - 50 - Math.random() * 20, alpha: 0, angle: 90, duration: 600 + Math.random() * 300, delay: i * 50, ease: 'Sine.out', onComplete: () => img.destroy() });
    }
  }

  /** fx_spark particles flung outwards (combo celebrations). */
  sparks(x: number, y: number, color: number, n: number, dist: number, depth = FX_DEPTH + 130, dur = 700) {
    for (let i = 0; i < n; i++) {
      const a = Math.random() * Math.PI * 2;
      const d = dist * (0.45 + Math.random() * 0.7);
      const sz = 14 + Math.random() * 18;
      const img = this.scene.add.image(x + Math.cos(a) * 20, y + Math.sin(a) * 10, ART.fx2.spark).setDepth(depth).setTint(color)
        .setDisplaySize(sz, sz).setBlendMode(Phaser.BlendModes.ADD).setAngle(Math.random() * 90);
      this.tweens.add({ targets: img, x: x + Math.cos(a) * d, y: y + Math.sin(a) * d * 0.6 - 10, alpha: 0, angle: img.angle + 120,
        duration: dur * (0.7 + Math.random() * 0.6), ease: 'Cubic.out', onComplete: () => img.destroy() });
    }
  }

  /** Jagged lightning polyline through points. */
  lightning(points: { x: number; y: number }[], color = 0xfff27a) {
    if (points.length < 2) return;
    const g = this.scene.add.graphics().setDepth(FX_DEPTH + 1).setBlendMode(Phaser.BlendModes.ADD);
    const draw = (w: number, c: number, a: number) => {
      g.lineStyle(w, c, a);
      g.beginPath();
      g.moveTo(points[0].x, points[0].y);
      for (let i = 1; i < points.length; i++) {
        const p0 = points[i - 1], p1 = points[i];
        const segs = 5;
        for (let s = 1; s <= segs; s++) {
          const t = s / segs;
          const jx = s === segs ? 0 : (Math.random() - 0.5) * 22;
          const jy = s === segs ? 0 : (Math.random() - 0.5) * 22;
          g.lineTo(p0.x + (p1.x - p0.x) * t + jx, p0.y + (p1.y - p0.y) * t + jy);
        }
      }
      g.strokePath();
    };
    draw(9, color, 0.35);
    draw(3, 0xffffff, 1);
    this.tweens.add({ targets: g, alpha: 0, duration: 380, delay: 80, onComplete: () => g.destroy() });
  }

  /** Meteor falling onto (x,y). */
  meteor(x: number, y: number, delay: number, onImpact?: () => void) {
    // art falls from the upper right with its head at ≈(22,43) of 64 → offset so the head lands on target
    const ox = (32 - 22) * 56 / 64, oy = (32 - 43) * 56 / 64;
    const img = this.scene.add.image(x + ox + 150, y + oy - 300, ART.fx.meteor).setDepth(FX_DEPTH + 2).setDisplaySize(56, 56).setAlpha(0);
    this.tweens.add({
      targets: img, x: x + ox, y: y + oy, alpha: 1, duration: 320, delay, ease: 'Quad.in',
      onComplete: () => {
        img.destroy();
        this.burst(x, y, 0xff9a3c, 10, 46, 18);
        this.ring(x, y, 0xffb347, 10, 42, 300, 5);
        onImpact?.();
      },
    });
  }

  /** Full-board color wash. */
  boardTint(color: number, alpha: number, dur: number) {
    const r = this.scene.add.rectangle(BOARD.x0, BOARD.y0, BOARD.x1 - BOARD.x0, BOARD.y1 - BOARD.y0, color, alpha).setOrigin(0).setDepth(FX_DEPTH - 50);
    r.setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: r, alpha: 0, delay: Math.max(0, dur - 400), duration: 400, onComplete: () => r.destroy() });
    return r;
  }

  /** Subtle full-screen flash (additive). */
  screenFlash(color: number, alpha: number, dur = 260) {
    const r = this.scene.add.rectangle(0, 0, W, H, color, 1).setOrigin(0).setDepth(FX_DEPTH + 100).setAlpha(alpha).setBlendMode(Phaser.BlendModes.ADD);
    this.tweens.add({ targets: r, alpha: 0, duration: dur, ease: 'Quad.out', onComplete: () => r.destroy() });
  }

  /** Big serif announcement in the middle of the board. */
  banner(s: string, color: string, size = 52, hold = 900, y = BOARD_MID_Y - 60) {
    const t = this.scene.add.text(BOARD_MID_X, y, s, style(size, bright(color), { serif: true, stroke: INK_STROKE, strokeThickness: 9,
      shadow: { offsetX: 0, offsetY: 4, color: 'rgba(58,34,20,0.6)', blur: 8, fill: true, stroke: true } })).setOrigin(0.5).setDepth(FX_DEPTH + 120);
    t.setScale(0.5).setAlpha(0);
    this.tweens.add({ targets: t, scale: 1, alpha: 1, duration: 260, ease: 'Back.out' });
    this.tweens.add({ targets: t, alpha: 0, y: y - 26, delay: hold, duration: 300, onComplete: () => t.destroy() });
    return t;
  }

  /**
   * Combo celebration: ui_banner sweeps into the middle of the board with the combo name (serif) and reward line,
   * fx_ray rotating behind, fx_spark particles and a screen flash. Intensity: pair < straight < triple.
   */
  combo(kind: Exclude<ComboKind, 'none'>, name: string, reward: string) {
    const s = this.scene;
    this.killCombo();
    const col = COMBO_COL[kind];
    const lvl = kind === 'triple' ? 3 : kind === 'straight' ? 2 : 1;
    const hold = lvl === 3 ? 1500 : lvl === 2 ? 1150 : 900;
    const cy = BOARD_MID_Y - 40;
    const root = s.add.container(BOARD_MID_X, cy).setDepth(FX_DEPTH + 110);
    this.comboRoot = root;

    // rays behind
    const rays = s.add.image(0, 0, ART.fx2.ray).setTint(col.n).setBlendMode(Phaser.BlendModes.ADD)
      .setDisplaySize(260 + lvl * 90, 260 + lvl * 90).setAlpha(0);
    const glow = s.add.image(0, 0, ART.fx2.glow).setTint(col.n).setBlendMode(Phaser.BlendModes.ADD)
      .setDisplaySize(420, 220).setAlpha(0);
    root.add([glow, rays]);
    this.tweens.add({ targets: rays, alpha: 0.35 + lvl * 0.18, duration: 220 });
    this.tweens.add({ targets: rays, angle: 360, duration: 9000 / (0.6 + lvl * 0.4), repeat: -1 });
    this.tweens.add({ targets: glow, alpha: 0.5 + lvl * 0.12, duration: 220 });

    // banner ribbon sweeping in from the left
    const band = s.add.container(-W, 0);
    const bw = 520 + lvl * 20;
    const bg = s.add.image(0, 0, ART.ui.banner).setDisplaySize(bw, 112);
    const head = s.add.text(0, -14, name, style(lvl === 3 ? 58 : lvl === 2 ? 52 : 48, col.s, { serif: true, stroke: INK_STROKE, strokeThickness: 8,
      shadow: { offsetX: 0, offsetY: 3, color: 'rgba(58,34,20,0.5)', blur: 6, fill: true, stroke: true } })).setOrigin(0.5);
    const sub = s.add.text(0, 32, reward, style(21, '#fff6e2', { bold: true, stroke: INK_STROKE, strokeThickness: 5 })).setOrigin(0.5);
    band.add([bg, head, sub]);
    root.add(band);
    this.tweens.add({ targets: band, x: 0, duration: 300, ease: 'Cubic.out' });
    head.setScale(1.25);
    this.tweens.add({ targets: head, scale: 1, duration: 360, delay: 160, ease: 'Back.out' });

    // particles + flash
    s.time.delayedCall(180, () => {
      this.sparks(BOARD_MID_X, cy, col.n, 8 + lvl * 8, 180 + lvl * 60);
      this.screenFlash(col.n, 0.08 + lvl * 0.05, 220 + lvl * 80);
      if (lvl === 3) {
        s.cameras.main.shake(260, 0.006);
        for (let i = 0; i < 14; i++) {
          const a = -Math.PI / 2 + (Math.random() - 0.5) * 2.4;
          const d = 140 + Math.random() * 160;
          const c = s.add.image(BOARD_MID_X, cy, ART.icon.gold).setDisplaySize(28, 28).setDepth(FX_DEPTH + 125);
          this.tweens.add({ targets: c, x: BOARD_MID_X + Math.cos(a) * d, y: cy + Math.sin(a) * d * 0.7, angle: (Math.random() - 0.5) * 300, duration: 520, ease: 'Cubic.out' });
          this.tweens.add({ targets: c, y: `+=${120 + Math.random() * 80}`, alpha: 0, delay: 480, duration: 520, ease: 'Quad.in', onComplete: () => c.destroy() });
        }
        this.ring(BOARD_MID_X, cy, col.n, 40, 320, 700, 6);
      } else if (lvl === 2) {
        this.ring(BOARD_MID_X, cy, col.n, 40, 240, 560, 4);
      }
    });

    // out: sweep to the right and fade
    this.tweens.add({
      targets: band, x: W, alpha: 0, delay: 300 + hold, duration: 280, ease: 'Cubic.in',
    });
    this.tweens.add({
      targets: [rays, glow], alpha: 0, delay: 300 + hold, duration: 360,
      onComplete: () => { if (this.comboRoot === root) this.killCombo(); },
    });
  }

  private killCombo() {
    const r = this.comboRoot;
    if (!r) return;
    this.comboRoot = null;
    const all: Phaser.GameObjects.GameObject[] = [];
    const walk = (c: Phaser.GameObjects.Container) => { for (const o of c.list) { all.push(o); if (o instanceof Phaser.GameObjects.Container) walk(o); } };
    walk(r);
    this.tweens.killTweensOf(all);
    r.destroy();
  }
}
