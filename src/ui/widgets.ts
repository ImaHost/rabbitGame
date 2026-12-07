import Phaser from 'phaser';
import { ART, UI_SLICE } from '../art';
import { COL, TXT, bright, style, text } from './theme';

export type Skin = 'panel' | 'inset' | BtnSkin | 'chip' | 'chipElite' | 'chipBoss';
const SKIN_KEY: Record<Skin, string> = {
  panel: ART.ui.panel, inset: ART.ui.inset, gold: ART.ui.btnGold, dark: ART.ui.btnDark, arcane: ART.ui.btnArcane, mint: ART.ui.btnMint,
  chip: ART.ui.chip, chipElite: ART.ui.chipElite, chipBoss: ART.ui.chipBoss,
};

/** 9-slice of a ui_* texture (UI_SLICE insets, shrunk when the box is smaller than the corners). Origin center. */
export function slice(scene: Phaser.Scene, x: number, y: number, w: number, h: number, skin: Skin): Phaser.GameObjects.NineSlice {
  const key = SKIN_KEY[skin];
  const [l, r, t, b] = UI_SLICE[key] ?? [8, 8, 8, 8];
  const sx = Math.min(1, (w - 2) / (l + r)), sy = Math.min(1, (h - 2) / (t + b));
  return scene.add.nineslice(x, y, key, undefined, Math.round(w), Math.round(h),
    Math.floor(l * sx), Math.floor(r * sx), Math.floor(t * sy), Math.floor(b * sy));
}

/** Panel box with top-left origin (dark navy + thin gold border by default). */
export function panel(scene: Phaser.Scene, x: number, y: number, w: number, h: number, skin: Skin = 'panel'): Phaser.GameObjects.NineSlice {
  return slice(scene, x + w / 2, y + h / 2, w, h, skin);
}

/** Vine divider (ui_divider: curling vine with leaves and a clover in the middle), centered at (cx, y). */
export function rule(scene: Phaser.Scene, cx: number, y: number, w: number, alpha = 0.8): Phaser.GameObjects.Image {
  const h = Math.max(12, Math.min(18, w * 0.04));
  return scene.add.image(cx, y, ART.ui.divider).setDisplaySize(w, h).setAlpha(Math.min(1, alpha + 0.15));
}

export type BtnSkin = 'gold' | 'dark' | 'arcane' | 'mint';
const SKIN_TEXT: Record<BtnSkin, string> = { gold: TXT.main, dark: TXT.main, arcane: TXT.main, mint: TXT.main };
const SKIN_STROKE: Record<BtnSkin, [string, number]> = { gold: ['#000000', 0], dark: ['#000000', 0], arcane: ['#000000', 0], mint: ['#000000', 0] };

export interface ButtonOpts {
  skin?: BtnSkin;
  textColor?: string;
  fontSize?: number;
  serif?: boolean;
  sub?: string;
  subSize?: number;
  subColor?: string;
  icon?: string;
  iconSize?: number;
  /** stack the icon above the label instead of to its left */
  iconTop?: boolean;
  onClick: () => void;
}

/** Container button: metal 9-slice + label (+ optional sub label / icon). Clicks fire on pointerup. */
export class Button extends Phaser.GameObjects.Container {
  private bgs = new Map<BtnSkin, Phaser.GameObjects.NineSlice>();
  private skin: BtnSkin;
  readonly hit: Phaser.GameObjects.Zone;
  readonly label: Phaser.GameObjects.Text;
  readonly subLabel: Phaser.GameObjects.Text | null = null;
  readonly icon: Phaser.GameObjects.Image | null = null;
  enabled = true;
  private pressed = false;
  private readonly onClick: () => void;
  private readonly iconTop: boolean;
  private customText: boolean;
  readonly w: number;
  readonly h: number;

  constructor(scene: Phaser.Scene, x: number, y: number, w: number, h: number, label: string, opts: ButtonOpts) {
    super(scene, x, y);
    this.w = w; this.h = h;
    this.skin = opts.skin ?? 'dark';
    this.onClick = opts.onClick;
    this.iconTop = !!opts.iconTop;
    this.customText = !!opts.textColor;
    this.add(this.bgFor(this.skin));
    const fs = opts.fontSize ?? 24;
    if (opts.icon) {
      const is = opts.iconSize ?? fs + 6;
      this.icon = scene.add.image(0, 0, opts.icon).setDisplaySize(is, is);
      this.add(this.icon);
    }
    const col = opts.textColor ?? SKIN_TEXT[this.skin];
    // the art's button body sits ~3 px above its bottom lip, so center the text slightly high
    const oy = -2;
    this.label = text(scene, 0, oy + (opts.sub !== undefined ? -h * 0.17 : 0), label, fs, col, { bold: true, serif: opts.serif });
    this.add(this.label);
    if (opts.sub !== undefined) {
      this.subLabel = text(scene, 0, oy + h * 0.23, opts.sub, opts.subSize ?? Math.round(fs * 0.68), opts.subColor ?? col);
      this.add(this.subLabel);
    }
    this.applyStroke();
    this.layoutIcon();
    this.hit = scene.add.zone(0, 0, w, h);
    this.add(this.hit);
    this.hit.setInteractive({ useHandCursor: true });
    this.hit.on('pointerdown', () => { if (!this.enabled) return; this.pressed = true; this.setScale(0.96); this.currentBg().setTint(0xc8c8c8); });
    this.hit.on('pointerout', () => { this.pressed = false; this.setScale(1); this.currentBg().clearTint(); });
    this.hit.on('pointerup', () => {
      const was = this.pressed; this.pressed = false; this.setScale(1); this.currentBg().clearTint();
      if (was && this.enabled) this.onClick();
    });
    scene.add.existing(this);
  }

  private bgFor(skin: BtnSkin): Phaser.GameObjects.NineSlice {
    let b = this.bgs.get(skin);
    if (!b) {
      b = slice(this.scene, 0, 0, this.w, this.h, skin);
      this.bgs.set(skin, b);
    }
    return b;
  }
  private currentBg() { return this.bgFor(this.skin); }
  private applyStroke() {
    const [c, t] = SKIN_STROKE[this.skin];
    this.label.setStroke(c, t);
    this.subLabel?.setStroke(c, t > 0 ? t - 1 : 0);
  }

  private layoutIcon() {
    if (!this.icon) return;
    if (this.iconTop) {
      const ih = this.icon.displayHeight, lh = this.label.height;
      const total = ih + lh - 6;
      this.icon.setPosition(0, -total / 2 + ih / 2 - 2);
      this.label.setPosition(0, total / 2 - lh / 2 - 2);
      return;
    }
    const lw = Math.max(this.label.width, this.subLabel?.width ?? 0);
    const iw = this.icon.displayWidth;
    const total = iw + 8 + lw;
    this.icon.setPosition(-total / 2 + iw / 2, -2);
    this.label.setX(-total / 2 + iw + 8 + lw / 2);
    this.subLabel?.setX(this.label.x);
  }

  setLabel(s: string): this {
    if (this.label.text !== s) { this.label.setText(s); this.layoutIcon(); }
    return this;
  }
  setSub(s: string): this {
    if (this.subLabel && this.subLabel.text !== s) { this.subLabel.setText(s); this.layoutIcon(); }
    return this;
  }
  setSubColor(c: string): this { if (this.subLabel && this.subLabel.style.color !== c) this.subLabel.setColor(c); return this; }
  setSkin(skin: BtnSkin): this {
    if (skin === this.skin) return this;
    const old = this.currentBg();
    old.setVisible(false);
    this.skin = skin;
    const b = this.bgFor(skin);
    if (!b.parentContainer) this.addAt(b, 0);
    b.setVisible(true);
    if (!this.customText) {
      this.label.setColor(SKIN_TEXT[skin]);
      this.subLabel?.setColor(SKIN_TEXT[skin]);
    }
    this.applyStroke();
    return this;
  }
  setEnabled(on: boolean): this {
    if (on === this.enabled) return this;
    this.enabled = on;
    this.setAlpha(on ? 1 : 0.45);
    return this;
  }
}

/** Stacked, auto-fading toast messages (warm wood plate, cream text). Colors are TXT colors (mapped to light tones). */
export class Toaster {
  private items: Phaser.GameObjects.Container[] = [];
  constructor(private scene: Phaser.Scene, private baseY: number, private depth = 900, private max = 4, private fixed = false) {}

  /** horizontal centre of the toasts (portrait scenes: 360) */
  cx = 360;
  setBase(y: number) { if (y !== this.baseY) { this.baseY = y; this.relayout(); } }

  show(msg: string, color: string = TXT.main, holdMs = 1500) {
    const s = this.scene;
    const t = s.add.text(0, -2, msg, style(24, bright(color), { bold: true, align: 'center', lineSpacing: 4, stroke: '#4a2c1a', strokeThickness: 3, wordWrap: { width: 560, useAdvancedWrap: true } })).setOrigin(0.5);
    const w = Math.min(640, Math.max(200, t.width + 56)), h = Math.max(52, t.height + 28);
    const b = slice(s, 0, 0, w, h, 'dark');
    const c = s.add.container(this.cx, this.baseY, [b, t]).setDepth(this.depth).setAlpha(0);
    if (this.fixed) c.setScrollFactor(0);
    (c as any).hh = h;
    this.items.push(c);
    while (this.items.length > this.max) { const old = this.items.shift()!; this.scene.tweens.killTweensOf(old); old.destroy(); }
    this.relayout();
    s.tweens.add({ targets: c, alpha: 1, duration: 140 });
    s.tweens.add({
      targets: c, alpha: 0, delay: holdMs, duration: 320,
      onComplete: () => { this.items = this.items.filter(i => i !== c); c.destroy(); this.relayout(); },
    });
  }

  private relayout() {
    let y = this.baseY;
    for (let i = this.items.length - 1; i >= 0; i--) {
      const c = this.items[i];
      const h = (c as any).hh as number;
      this.scene.tweens.add({ targets: c, y: y, duration: 120 });
      y -= h + 6;
    }
  }
}

/** Horizontal bar made of two rectangles; set(frac) changes the fill width. */
export class Bar {
  readonly back: Phaser.GameObjects.Rectangle;
  readonly fill: Phaser.GameObjects.Rectangle;
  private frac = -1;
  constructor(scene: Phaser.Scene, x: number, y: number, readonly w: number, h: number, color: number, back: number = COL.hpBack, container?: Phaser.GameObjects.Container) {
    this.back = scene.add.rectangle(x, y, w + 2, h + 2, back, 0.92).setOrigin(0, 0.5);
    this.fill = scene.add.rectangle(x + 1, y, w, h, color, 1).setOrigin(0, 0.5);
    if (container) container.add([this.back, this.fill]);
  }
  set(frac: number) {
    const f = Phaser.Math.Clamp(frac, 0, 1);
    if (Math.abs(f - this.frac) < 0.001) return;
    this.frac = f;
    this.fill.scaleX = f;
    this.fill.setVisible(f > 0 && this.back.visible);
  }
  setColor(c: number) { if (this.fill.fillColor !== c) this.fill.setFillStyle(c, 1); }
  setVisible(v: boolean) { this.back.setVisible(v); this.fill.setVisible(v && this.frac > 0); }
}
