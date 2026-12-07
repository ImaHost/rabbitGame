import Phaser from 'phaser';
import { FONT, FONT_SERIF, FONT_TITLE } from '../config';
import { RARITY_COLOR, type ComboKind, type Rarity } from '../game/types';

/** v3 warm storybook palette ("토끼 마을 수비대"). Numbers for Phaser shapes. */
export const COL = {
  bg: 0x5c3519,        // dark wood (top bar, base strip)
  bg2: 0x8a5530,       // mid wood
  panel: 0xfff4dc,     // parchment
  panel2: 0xf6e6c4,
  panel3: 0xecd3a4,
  line: 0xb08050,      // light brown line on parchment
  lineSoft: 0xd9b884,
  gold: 0xe9a227,      // honey
  goldLight: 0xffe08a,
  crimson: 0xe9897c,   // guide: Coral Red (danger, village HP)
  arcane: 0x6cb94a,    // leaf green (special)
  ivory: 0xfff6e2,     // cream
  ink: 0x4a2c1a,       // warm dark brown
  carrot: 0xff8a2a,
  leaf: 0x6cb94a,
  sky: 0x8fd3ff,
  good: 0x5fb84a,
  bad: 0xe8505b,
  hp: 0x7ad85a,
  hpLow: 0xffb347,
  hpBack: 0x3a2214,
  mana: 0x5fb4ff,
  enemyHp: 0xe8505b,
  white: 0xffffff,
  black: 0x000000,
} as const;

/**
 * Text colors for parchment / light surfaces (the default). For text on dark wood, the field, the
 * sky or a dark veil use `bright(c)` (or TXT_ON_DARK) — same meaning, light tone.
 */
export const TXT = {
  main: '#6b4a33',     // guide: Dark Brown #76543C, a touch deeper for small text
  dim: '#967456',
  faint: '#b89c7c',
  gold: '#c2600e',      // amber/carrot: prices, headings, highlights
  goldDeep: '#9a4a0a',
  good: '#3c8a2a',
  bad: '#d23a48',
  info: '#2f78b8',
  magic: '#8a4fc8',
  accent: '#d8661a',
  dark: '#3a2214',
  crimson: '#c83a48',
  cream: '#fff6e2',
  honey: '#ffd45a',
} as const;

/** Light counterparts of TXT colors for dark surfaces (wood, field, veil). */
export const TXT_ON_DARK: Record<string, string> = {
  [TXT.main]: '#fff6e2',
  [TXT.dim]: '#ecd8b8',
  [TXT.faint]: '#cdb594',
  [TXT.gold]: '#ffd45a',
  [TXT.goldDeep]: '#ffc044',
  [TXT.good]: '#a8f08a',
  [TXT.bad]: '#ff8a8a',
  [TXT.info]: '#9fd8ff',
  [TXT.magic]: '#dcc4ff',
  [TXT.accent]: '#ffb35c',
  [TXT.crimson]: '#ff9aa6',
};
/** Map a TXT color to its light counterpart (other colors pass through). */
export const bright = (c: string) => TXT_ON_DARK[c] ?? c;
/** Stroke color for light text drawn over the field / sky. */
export const INK_STROKE = '#3a2214';

/** Combo accent colors (pair leaf green, straight sky blue, triple honey gold). `s` is for dark/stroked text. */
export const COMBO_COL: Record<ComboKind, { n: number; s: string; d: string }> = {
  pair: { n: 0x7ad85a, s: '#a8f08a', d: '#3c8a2a' },
  straight: { n: 0x5fc4ff, s: '#9fe0ff', d: '#2f78b8' },
  triple: { n: 0xffc444, s: '#ffd860', d: '#c2600e' },
  none: { n: 0xb09272, s: '#ecd8b8', d: '#8a6646' },
};

export const hexStr = (n: number) => '#' + n.toString(16).padStart(6, '0');
export const rarityHex = (r: Rarity) => hexStr(RARITY_COLOR[r]);
/** 상점 카드와 확률표에 공통으로 쓰는 등급 색상. */
export const SHOP_RARITY_COLOR: Record<Rarity, number> = {
  common: 0xead4ae,
  rare: 0xb9d69a,
  magic: 0xbfddf0,
  unique: 0xf2b8c4,
  legendary: 0xf5d98d,
};
/** Blend a 0xRRGGBB color toward the warm ink (k=0 → unchanged, 1 → ink). Readable accent text on parchment. */
export function deepen(n: number, k = 0.4): string {
  const ink = [0x4a, 0x2c, 0x1a];
  const c = [(n >> 16) & 255, (n >> 8) & 255, n & 255].map((v, i) => Math.round(v + (ink[i] - v) * k));
  return '#' + c.map(v => v.toString(16).padStart(2, '0')).join('');
}

export type TextOpts = Partial<Phaser.Types.GameObjects.Text.TextStyle> & { bold?: boolean; serif?: boolean; title?: boolean };

/**
 * Text style. FONT (DD Sans 600/800) by default, `serif` → FONT_SERIF (Jua, rounded storybook headings),
 * `title` → FONT_TITLE (Jua logo).
 */
export function style(size: number, color: string = TXT.main, opts: TextOpts = {}): Phaser.Types.GameObjects.Text.TextStyle {
  const { bold, serif, title, ...rest } = opts;
  const family = title ? FONT_TITLE : serif ? FONT_SERIF : FONT;
  const weight = title ? '700' : serif ? '800' : bold ? '800' : '600';
  return {
    fontFamily: family,
    fontSize: `${size}px`,
    color,
    fontStyle: weight,
    padding: { top: 3, bottom: 3 },
    ...rest,
  };
}

/** Add a text object. Origin defaults to center. */
export function text(scene: Phaser.Scene, x: number, y: number, s: string, size: number, color: string = TXT.main, opts: TextOpts = {}) {
  return scene.add.text(x, y, s, style(size, color, opts)).setOrigin(0.5);
}
