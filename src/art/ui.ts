// v3 warm storybook UI kit ("토끼 마을 수비대"): wooden-framed parchment panels, recessed parchment
// slots, candy-glossy buttons (carrot/honey, wood, leaf), chips, a green/cream ribbon banner, a carrot
// spawn arrow and a vine divider. Every 9-slice source keeps its ornaments inside the corner insets of
// UI_SLICE (index.ts) and keeps the edge/center regions uniform along the stretch axis.
import { type Ctx, P3, lin, mix, rgba, rrect, woodGrain, drawClover, sparkle } from './util';

export type ButtonKind = 'gold' | 'dark' | 'arcane';
export type ChipKind = 'normal' | 'elite' | 'boss';

/** Soft inner shadow along a rounded rect (darker at the top). */
function innerShadow(c: Ctx, x: number, y: number, w: number, h: number, r: number, depth: number, alpha: number, col = '#5c3519'): void {
  c.save();
  c.beginPath(); rrect(c, x, y, w, h, r); c.clip();
  for (let i = 0; i < depth; i++) {
    const t = 1 - i / depth;
    c.beginPath(); rrect(c, x + i + 0.5, y + i * 1.3 + 0.5, w - 2 * i - 1, h - 2 * i - 1, Math.max(0, r - i * 0.6));
    c.strokeStyle = rgba(col, alpha * t * t); c.lineWidth = 1; c.stroke();
  }
  c.restore();
}

/** Brass nail head. */
function nail(c: Ctx, x: number, y: number, r = 2.6): void {
  c.beginPath(); c.arc(x, y + 0.6, r + 0.8, 0, Math.PI * 2); c.fillStyle = rgba(P3.inkDeep, 0.55); c.fill();
  c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2);
  const g = c.createRadialGradient(x - r * 0.4, y - r * 0.4, 0.2, x, y, r);
  g.addColorStop(0, '#fff3c4'); g.addColorStop(0.5, '#e0b050'); g.addColorStop(1, '#8a5a1a');
  c.fillStyle = g; c.fill();
}

/** ui_panel 96×96 (slice 24): rounded wooden frame (light bevel) around cream parchment, brass nails at the corners. */
export function drawPanel(c: Ctx, w = 96, h = 96): void {
  const r = 16;
  // drop shadow lip
  c.beginPath(); rrect(c, 0.5, 2, w - 1, h - 2, r); c.fillStyle = rgba(P3.inkDeep, 0.45); c.fill();
  // ink outline
  c.beginPath(); rrect(c, 0, 0, w, h - 2, r); c.fillStyle = P3.ink; c.fill();
  // wood band
  c.beginPath(); rrect(c, 1.5, 1.5, w - 3, h - 5, r - 1.5);
  c.fillStyle = lin(c, 0, 0, 0, h, [[0, '#e2ae74'], [0.08, P3.wood0], [0.5, P3.wood1], [1, '#94592f']]); c.fill();
  // wood band top highlight
  c.beginPath(); rrect(c, 3, 2.5, w - 6, h - 8, r - 3); c.strokeStyle = rgba('#ffe6bf', 0.55); c.lineWidth = 1; c.stroke();
  // parchment body (inset 8)
  const bx = 8, by = 8, bw = w - 16, bh = h - 18, br = 9;
  c.beginPath(); rrect(c, bx - 1.5, by - 1.5, bw + 3, bh + 3, br + 1.5); c.fillStyle = '#6e4120'; c.fill();
  c.beginPath(); rrect(c, bx, by, bw, bh, br);
  c.fillStyle = lin(c, 0, by, 0, by + bh, [[0, P3.parch0], [0.6, '#fbedd2'], [1, P3.parch1]]); c.fill();
  innerShadow(c, bx, by, bw, bh, br, 6, 0.35);
  // corner nails (inside the 24px corner insets)
  for (const [x, y] of [[8, 8], [w - 8, 8], [8, h - 10], [w - 8, h - 10]] as [number, number][]) nail(c, x, y, 2.4);
}

/** ui_inset 64×64 (slice 16): recessed tan parchment slot with a soft top inner shadow and a light bottom lip. */
export function drawInset(c: Ctx, w = 64, h = 64): void {
  const r = 11;
  // light lip at the bottom (outside)
  c.beginPath(); rrect(c, 0, 1.5, w, h - 1.5, r); c.fillStyle = rgba('#fffaf0', 0.75); c.fill();
  // brown hairline
  c.beginPath(); rrect(c, 0, 0, w, h - 1.5, r); c.fillStyle = '#a77a4c'; c.fill();
  // recess
  c.beginPath(); rrect(c, 1.5, 1.5, w - 3, h - 4.5, r - 1.5);
  c.fillStyle = lin(c, 0, 0, 0, h, [[0, '#dcbd8a'], [0.35, '#e8cf9f'], [1, '#efdbb2']]); c.fill();
  innerShadow(c, 1.5, 1.5, w - 3, h - 4.5, r - 1.5, 6, 0.45, '#6e4120');
}

const BTN: Record<ButtonKind, { body: [number, string][]; lip: string; hi: number; line: string; spot?: string }> = {
  // carrot / honey: primary
  gold: { body: [[0, '#ffe38a'], [0.45, '#ffc444'], [0.55, '#ffad38'], [1, '#f08a22']], lip: '#b4561a', hi: 0.7, line: P3.inkDeep },
  // warm wood: secondary
  dark: { body: [[0, '#e0aa70'], [0.45, '#c48a52'], [0.55, '#b67c46'], [1, '#9a6234']], lip: '#64391b', hi: 0.45, line: P3.inkDeep },
  // leaf green: special
  arcane: { body: [[0, '#a6e27a'], [0.45, '#72c04c'], [0.55, '#5eae3e'], [1, '#43902f']], lip: '#2a5e22', hi: 0.55, line: '#24401a' },
};

/** ui_btn_* 120×56 (slice 16): chunky rounded candy button with an ink outline, a 3D bottom lip and a gloss. */
export function drawButton(c: Ctx, kind: ButtonKind, w = 120, h = 56): void {
  const s = BTN[kind];
  const r = 14;
  // outline + lip
  c.beginPath(); rrect(c, 0, 0, w, h, r); c.fillStyle = s.line; c.fill();
  c.beginPath(); rrect(c, 2, 2, w - 4, h - 4, r - 2); c.fillStyle = s.lip; c.fill();
  // body (sits 5 px above the bottom → visible lip)
  c.beginPath(); rrect(c, 2, 2, w - 4, h - 9, r - 2);
  c.fillStyle = lin(c, 0, 2, 0, h - 7, s.body); c.fill();
  if (kind === 'dark') {
    c.save(); c.beginPath(); rrect(c, 2, 2, w - 4, h - 9, r - 2); c.clip();
    woodGrain(c, 2, 6, w - 4, h - 14, 77, '#5c3519', 0.18);
    c.restore();
  }
  // gloss: soft band on the upper half, pill highlight in the top-left corner
  c.save();
  c.beginPath(); rrect(c, 2, 2, w - 4, h - 9, r - 2); c.clip();
  c.fillStyle = lin(c, 0, 2, 0, h * 0.46, [[0, rgba('#ffffff', s.hi * 0.55)], [1, rgba('#ffffff', 0)]]);
  c.beginPath(); rrect(c, 5, 4, w - 10, h * 0.42, r - 5); c.fill();
  c.restore();
  c.beginPath(); rrect(c, 8, 5.5, 14, 4.5, 2.2); c.fillStyle = rgba('#ffffff', s.hi); c.fill();
  c.beginPath(); c.arc(26, 7.8, 2, 0, Math.PI * 2); c.fillStyle = rgba('#ffffff', s.hi * 0.8); c.fill();
  // bottom inner shade line above the lip
  c.fillStyle = rgba('#000000', 0.12); c.fillRect(r, h - 9, w - 2 * r, 1.5);
}

const CHIP: Record<ChipKind, { body: [number, string][]; line: string; lip: string }> = {
  normal: { body: [[0, '#fff8e6'], [1, '#eedab0']], line: P3.ink, lip: '#b08050' },
  elite: { body: [[0, '#fff0a8'], [1, '#ffc444']], line: '#6a3a0e', lip: '#c0761c' },
  boss: { body: [[0, '#ff8a8a'], [1, '#d23a48']], line: '#5a1420', lip: '#8a1e2c' },
};

/** ui_chip* 64×32 (slice 12): rounded sticker tag with outline and lip. */
export function drawChip(c: Ctx, kind: ChipKind, w = 64, h = 32): void {
  const s = CHIP[kind];
  const r = 10;
  c.beginPath(); rrect(c, 0, 0, w, h, r); c.fillStyle = s.line; c.fill();
  c.beginPath(); rrect(c, 1.5, 1.5, w - 3, h - 3, r - 1.5); c.fillStyle = s.lip; c.fill();
  c.beginPath(); rrect(c, 1.5, 1.5, w - 3, h - 5.5, r - 1.5); c.fillStyle = lin(c, 0, 1, 0, h - 4, s.body); c.fill();
  c.fillStyle = rgba('#ffffff', 0.55); c.fillRect(r, 3.5, w - 2 * r, 1.4);
}

/** ui_banner 560×120: cream scroll band with leaf-green swallowtail ribbon ends, a clover crest on top.
 *  Text area x 96..464 × y 32..88 is plain cream. */
export function drawBanner(c: Ctx, w = 560, h = 120): void {
  c.save();
  c.scale(w / 560, h / 120);
  // soft warm halo so the banner reads over busy art
  c.save(); c.translate(280, 62); c.scale(1, 0.32);
  const bg = c.createRadialGradient(0, 0, 0, 0, 0, 270);
  bg.addColorStop(0, 'rgba(255,240,200,0.45)'); bg.addColorStop(0.7, 'rgba(255,220,160,0.18)'); bg.addColorStop(1, 'rgba(255,220,160,0)');
  c.fillStyle = bg; c.beginPath(); c.arc(0, 0, 270, 0, Math.PI * 2); c.fill();
  c.restore();
  // green ribbon tails behind
  const tail = (sx: number) => {
    c.save();
    if (sx < 0) { c.translate(560, 0); c.scale(-1, 1); }
    c.beginPath(); c.moveTo(100, 38); c.lineTo(122, 50); c.lineTo(122, 104); c.lineTo(100, 92); c.closePath();
    c.fillStyle = '#2a5e22'; c.fill();
    c.beginPath(); c.moveTo(112, 48); c.lineTo(8, 48); c.lineTo(32, 76); c.lineTo(8, 104); c.lineTo(112, 104); c.closePath();
    c.fillStyle = lin(c, 0, 48, 0, 104, [[0, '#8fd35a'], [0.5, '#5eae3e'], [1, '#3d7f2c']]); c.fill();
    c.strokeStyle = '#24401a'; c.lineWidth = 3; c.lineJoin = 'round'; c.stroke();
    // stitched edge
    c.setLineDash([4, 4]);
    c.beginPath(); c.moveTo(110, 53); c.lineTo(16, 53); c.moveTo(110, 99); c.lineTo(16, 99);
    c.strokeStyle = rgba('#e8ffd0', 0.7); c.lineWidth = 1.2; c.stroke();
    c.setLineDash([]);
    c.fillStyle = lin(c, 80, 0, 112, 0, [[0, 'rgba(0,0,0,0)'], [1, 'rgba(0,0,0,0.3)']]);
    c.fillRect(80, 50, 32, 52);
    c.restore();
  };
  tail(1); tail(-1);
  // cream scroll band (slightly curved)
  const band = (inset: number) => {
    const t = inset;
    c.moveTo(64 + t, 26 + t); c.quadraticCurveTo(280, 16 + t, 496 - t, 26 + t);
    c.lineTo(496 - t, 94 - t); c.quadraticCurveTo(280, 84 - t, 64 + t, 94 - t); c.closePath();
  };
  c.beginPath(); band(-3); c.fillStyle = P3.ink; c.fill();
  c.beginPath(); band(0);
  c.fillStyle = lin(c, 0, 20, 0, 96, [[0, '#fffaf0'], [0.5, P3.parch0], [1, P3.parch2]]); c.fill();
  c.beginPath(); band(5); c.strokeStyle = rgba('#c08a50', 0.55); c.lineWidth = 1.4; c.setLineDash([6, 5]); c.stroke(); c.setLineDash([]);
  // rolled ends
  for (const x of [64, 496]) {
    c.beginPath(); c.ellipse(x, 60, 9, 36, 0, 0, Math.PI * 2);
    c.fillStyle = lin(c, x - 9, 0, x + 9, 0, [[0, '#e9cfa0'], [0.5, '#fff4dc'], [1, '#d4b07a']]); c.fill();
    c.strokeStyle = P3.ink; c.lineWidth = 3; c.stroke();
    c.beginPath(); c.ellipse(x, 60, 3.5, 14, 0, 0, Math.PI * 2); c.strokeStyle = rgba(P3.ink, 0.55); c.lineWidth = 1.5; c.stroke();
  }
  // clover crest on top + small leaves
  for (const sx of [1, -1]) {
    c.save(); c.translate(280 + sx * 18, 18); c.rotate(sx * 0.5);
    c.beginPath(); c.ellipse(sx * 10, 0, 11, 5, 0, 0, Math.PI * 2);
    c.fillStyle = '#6cb94a'; c.fill(); c.strokeStyle = '#24401a'; c.lineWidth = 2; c.stroke();
    c.restore();
  }
  drawClover(c, 280, 16, 13, 4, '#6cc04a', '#24401a', 1.6);
  sparkle(c, 300, 6, 4, '#fff6c0', 0.9);
  c.restore();
}

/** ui_arrow_down 40×56: chunky carrot-orange arrow (tip at y≈51) with an ink outline and a warm glow. */
export function drawArrowDown(c: Ctx, w = 40, h = 56): void {
  c.save();
  c.scale(w / 40, h / 56);
  c.save(); c.translate(20, 34); c.scale(1, 1.3);
  const a = c.createRadialGradient(0, 0, 0, 0, 0, 19);
  a.addColorStop(0, 'rgba(255,190,90,0.5)'); a.addColorStop(1, 'rgba(255,160,60,0)');
  c.fillStyle = a; c.beginPath(); c.arc(0, 0, 19, 0, Math.PI * 2); c.fill();
  c.restore();
  const path = () => {
    c.beginPath();
    c.moveTo(14, 6); c.quadraticCurveTo(14, 3, 17, 3); c.lineTo(23, 3); c.quadraticCurveTo(26, 3, 26, 6);
    c.lineTo(26, 26); c.lineTo(33, 26); c.quadraticCurveTo(36.5, 26.5, 34, 30);
    c.lineTo(22, 49); c.quadraticCurveTo(20, 52, 18, 49);
    c.lineTo(6, 30); c.quadraticCurveTo(3.5, 26.5, 7, 26); c.lineTo(14, 26); c.closePath();
  };
  path(); c.strokeStyle = P3.inkDeep; c.lineWidth = 3.4; c.lineJoin = 'round'; c.stroke();
  path(); c.fillStyle = lin(c, 0, 3, 0, 50, [[0, '#ffe08a'], [0.4, '#ffb347'], [1, '#f07a1e']]); c.fill();
  c.beginPath(); c.moveTo(17, 7); c.lineTo(17, 24); c.strokeStyle = rgba('#ffffff', 0.7); c.lineWidth = 2; c.lineCap = 'round'; c.stroke();
  c.restore();
}

/** ui_divider 400×16: curling vine with small leaves and a clover in the middle. */
export function drawDivider(c: Ctx, w = 400, h = 16): void {
  c.save();
  c.scale(w / 400, h / 16);
  const cy = 8;
  for (const sx of [1, -1]) {
    c.save(); c.translate(200, 0); c.scale(sx, 1);
    const g = lin(c, 14, 0, 196, 0, [[0, rgba('#4a9236', 1)], [0.8, rgba('#4a9236', 0.7)], [1, rgba('#4a9236', 0)]]);
    c.beginPath(); c.moveTo(14, cy);
    for (let x = 14; x < 196; x += 30) c.bezierCurveTo(x + 8, cy - 3.5, x + 22, cy + 3.5, x + 30, cy);
    c.strokeStyle = g; c.lineWidth = 1.8; c.lineCap = 'round'; c.stroke();
    for (let i = 0; i < 5; i++) {
      const x = 30 + i * 32, up = i % 2 === 0;
      const al = 1 - i * 0.16;
      c.save(); c.translate(x, cy + (up ? -1 : 1)); c.rotate(up ? -0.6 : 0.6);
      c.beginPath(); c.ellipse(5, 0, 5.5, 2.6, 0, 0, Math.PI * 2);
      c.fillStyle = rgba('#6cb94a', al); c.fill();
      c.strokeStyle = rgba('#2f6b2a', al); c.lineWidth = 0.8; c.stroke();
      c.restore();
    }
    c.restore();
  }
  drawClover(c, 200, 8, 6.8, 3, '#6cc04a', '#24401a', 0.9, 0);
  c.restore();
}

