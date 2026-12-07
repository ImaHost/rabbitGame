// v0.6 village meta screen art ("토끼 마을" — Rogue Legacy 2 manor / BALL x PIT town style).
//   bg_village          720×1280 painted map of the bunny village at sunset (sky, hills, plaza, dirt roads,
//                       empty building plots at VILLAGE_PLOTS, trees, carrot patches, flowers, a pond)
//   bld_<id>_<stage>    260×240 illustrated building, ground line at y 224 (x 130 = center). Stages:
//                       0 construction site (stakes, rope, planks, a sign with the building emblem),
//                       1 small, 2 bigger/decorated, 3 max (flags, gold trims, glow, sparkles)
// Same storybook language as the title screen: warm-brown ink lines, flat fills with soft highlights.
import { type Ctx, P3, lin, rgba, mix, rng, glow, sparkle, rrect, blob, drawClover } from './util';
import { tree, bush, sunflower, lantern, carrotCrate, carrotTuft, cloud, hills, flower, smallClover, fence, cottage, mushroomHouse } from './scenery';
import { stickerIcon } from './icons';

const INK = P3.ink;
export const BLD_W = 260, BLD_H = 240;
/** Ground line / center of the building textures. */
export const BLD_ANCHOR = { x: 130, y: 224 };
// 레벨 0 공사 표지판의 가로 중심과 상단입니다.
export const SITE_SIGN_TOP = { x: 118, y: 82 };
export type BuildingStage = 0 | 1 | 2 | 3;
export const VILLAGE_BUILDINGS = ['townHall', 'carrotBarn', 'fence', 'trainingYard', 'market', 'cloverShrine', 'library', 'bunnySchool'] as const;

/** Where each building stands on bg_village (ground point) and its display scale. */
export const VILLAGE_PLOTS: Record<string, { x: number; y: number; s: number }> = {
  library: { x: 168, y: 350, s: 0.9 },
  cloverShrine: { x: 556, y: 340, s: 0.9 },
  townHall: { x: 360, y: 548, s: 1.08 },
  carrotBarn: { x: 136, y: 660, s: 0.88 },
  market: { x: 588, y: 660, s: 0.88 },
  trainingYard: { x: 170, y: 905, s: 0.9 },
  bunnySchool: { x: 552, y: 905, s: 0.9 },
  fence: { x: 360, y: 1090, s: 0.95 },
};

// ---------------------------------------------------------------- primitives
function st(c: Ctx, lw = 2.6, col: string = INK): void {
  c.strokeStyle = col; c.lineWidth = lw; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke();
}
function fs(c: Ctx, fill: string | CanvasGradient, lw = 2.6): void { c.fillStyle = fill; c.fill(); st(c, lw); }
function vg(c: Ctx, y0: number, y1: number, col: string, k = 0.25): CanvasGradient {
  return lin(c, 0, y0, 0, y1, [[0, mix(col, '#ffffff', k)], [0.5, col], [1, mix(col, '#3d2a5c', 0.2)]]);
}

type WallKind = 'plaster' | 'plank' | 'stone' | 'brick' | 'timber';
function wall(c: Ctx, x: number, y: number, w: number, h: number, col: string, kind: WallKind = 'plaster', seed = 1): void {
  c.beginPath(); c.rect(x, y, w, h);
  c.fillStyle = vg(c, y, y + h, col, 0.18); c.fill();
  c.save(); c.clip();
  const R = rng(seed);
  const line = rgba(mix(col, INK, 0.6), 0.45);
  if (kind === 'plank') {
    for (let px = x + 10; px < x + w; px += 12) { c.beginPath(); c.moveTo(px, y); c.lineTo(px, y + h); st(c, 1.3, line); }
  } else if (kind === 'stone' || kind === 'brick') {
    const bh = kind === 'stone' ? 13 : 9, bw = kind === 'stone' ? 22 : 16;
    for (let r = 0, yy = y; yy < y + h; r++, yy += bh) {
      for (let xx = x - (r % 2 ? bw / 2 : 0); xx < x + w; xx += bw) {
        c.beginPath(); rrect(c, xx + 1, yy + 1, bw - 2 - (kind === 'stone' ? R() * 3 : 0), bh - 2, kind === 'stone' ? 4 : 1.5);
        c.fillStyle = rgba(R() < 0.5 ? '#ffffff' : '#3d2a5c', 0.06 + R() * 0.06); c.fill(); st(c, 1.1, line);
      }
    }
  } else if (kind === 'timber') {
    const beam = mix('#8a5530', '#5c3519', 0.3);
    c.fillStyle = beam;
    c.fillRect(x, y + h * 0.45, w, 4);
    for (let px = x + 4; px < x + w; px += Math.max(26, w / 5)) c.fillRect(px, y, 4, h);
  } else {
    for (let i = 0; i < 5; i++) blob(c, x + R() * w, y + R() * h, 8 + R() * 10, 4 + R() * 4, '#ffffff', 0.12);
  }
  // soft shade under the eaves
  c.fillStyle = lin(c, 0, y, 0, y + 14, [[0, 'rgba(61,42,92,0.22)'], [1, 'rgba(61,42,92,0)']]); c.fillRect(x, y, w, 14);
  c.restore();
  c.beginPath(); c.rect(x, y, w, h); st(c);
}

function shingles(c: Ctx, x0: number, y0: number, x1: number, y1: number, col: string): void {
  const line = rgba(mix(col, INK, 0.55), 0.5);
  for (let y = y0 + 8; y < y1; y += 9) {
    c.beginPath();
    for (let x = x0 - 10 + ((y / 9) % 2) * 6; x < x1 + 10; x += 12) { c.moveTo(x, y); c.quadraticCurveTo(x + 6, y + 5, x + 12, y); }
    st(c, 1.2, line);
  }
}

function gable(c: Ctx, cx: number, eave: number, w: number, h: number, col: string, over = 10): void {
  const p = new Path2D();
  p.moveTo(cx - w / 2 - over, eave + 2); p.quadraticCurveTo(cx - w * 0.25, eave - h * 0.55, cx, eave - h);
  p.quadraticCurveTo(cx + w * 0.25, eave - h * 0.55, cx + w / 2 + over, eave + 2);
  p.lineTo(cx + w / 2 + over - 4, eave + 7); p.lineTo(cx - w / 2 - over + 4, eave + 7); p.closePath();
  c.fillStyle = vg(c, eave - h, eave + 7, col, 0.3); c.fill(p);
  c.save(); c.clip(p); shingles(c, cx - w / 2 - over, eave - h, cx + w / 2 + over, eave + 7, col);
  c.fillStyle = rgba('#ffffff', 0.18); c.beginPath(); c.moveTo(cx, eave - h); c.lineTo(cx - w / 2 - over, eave + 2); c.lineTo(cx - w / 2 - over + 18, eave + 2); c.closePath(); c.fill();
  c.restore();
  c.strokeStyle = INK; c.lineWidth = 2.6; c.lineJoin = 'round'; c.stroke(p);
}

/** Two-slope barn roof. */
function gambrel(c: Ctx, cx: number, eave: number, w: number, h: number, col: string): void {
  const p = new Path2D(), o = 10;
  p.moveTo(cx - w / 2 - o, eave + 4); p.lineTo(cx - w / 2 + 6, eave - h * 0.55); p.lineTo(cx - w * 0.18, eave - h);
  p.lineTo(cx + w * 0.18, eave - h); p.lineTo(cx + w / 2 - 6, eave - h * 0.55); p.lineTo(cx + w / 2 + o, eave + 4); p.closePath();
  c.fillStyle = vg(c, eave - h, eave + 4, col, 0.3); c.fill(p);
  c.save(); c.clip(p); shingles(c, cx - w / 2 - o, eave - h, cx + w / 2 + o, eave + 4, col); c.restore();
  c.strokeStyle = INK; c.lineWidth = 2.6; c.lineJoin = 'round'; c.stroke(p);
}

function cone(c: Ctx, cx: number, base: number, w: number, h: number, col: string): void {
  c.beginPath(); c.moveTo(cx - w / 2 - 5, base + 3); c.quadraticCurveTo(cx - w * 0.2, base - h * 0.45, cx, base - h);
  c.quadraticCurveTo(cx + w * 0.2, base - h * 0.45, cx + w / 2 + 5, base + 3); c.quadraticCurveTo(cx, base + 8, cx - w / 2 - 5, base + 3); c.closePath();
  c.fillStyle = lin(c, cx - w / 2, 0, cx + w / 2, 0, [[0, mix(col, '#ffffff', 0.3)], [0.45, col], [1, mix(col, '#3d2a5c', 0.3)]]); c.fill(); st(c);
}

function dome(c: Ctx, cx: number, base: number, w: number, h: number, col: string): void {
  c.beginPath(); c.moveTo(cx - w / 2 - 4, base + 2); c.bezierCurveTo(cx - w / 2 - 2, base - h * 1.2, cx + w / 2 + 2, base - h * 1.2, cx + w / 2 + 4, base + 2);
  c.quadraticCurveTo(cx, base + 8, cx - w / 2 - 4, base + 2); c.closePath();
  c.fillStyle = lin(c, cx - w / 2, base - h, cx + w / 2, base, [[0, mix(col, '#ffffff', 0.35)], [0.5, col], [1, mix(col, '#3d2a5c', 0.3)]]); c.fill(); st(c);
}

function door(c: Ctx, cx: number, gy: number, w: number, h: number, col = '#8a5530', brace = false): void {
  c.beginPath(); c.moveTo(cx - w / 2, gy); c.lineTo(cx - w / 2, gy - h + w / 2); c.arc(cx, gy - h + w / 2, w / 2, Math.PI, 0); c.lineTo(cx + w / 2, gy); c.closePath();
  fs(c, vg(c, gy - h, gy, col, 0.2));
  c.save(); c.clip();
  if (brace) { c.beginPath(); c.moveTo(cx - w / 2, gy - h * 0.7); c.lineTo(cx + w / 2, gy); c.moveTo(cx + w / 2, gy - h * 0.7); c.lineTo(cx - w / 2, gy); st(c, 3, rgba('#fff1d6', 0.8)); }
  else for (let x = cx - w / 2 + w / 3; x < cx + w / 2 - 1; x += w / 3) { c.beginPath(); c.moveTo(x, gy - h); c.lineTo(x, gy); st(c, 1.2, rgba(INK, 0.4)); }
  c.restore();
  c.beginPath(); c.arc(cx + w * 0.28, gy - h * 0.42, 1.8, 0, Math.PI * 2); c.fillStyle = P3.honey1; c.fill();
}

function win(c: Ctx, cx: number, cy: number, w: number, h: number, lit = true, arch = false, frame = '#fff6e2'): void {
  if (lit) glow(c, cx, cy, Math.max(w, h) * 1.1, '#ffc860', 0.45);
  c.beginPath();
  if (arch) { c.moveTo(cx - w / 2, cy + h / 2); c.lineTo(cx - w / 2, cy - h / 2 + w / 2); c.arc(cx, cy - h / 2 + w / 2, w / 2, Math.PI, 0); c.lineTo(cx + w / 2, cy + h / 2); c.closePath(); }
  else rrect(c, cx - w / 2, cy - h / 2, w, h, 2.5);
  c.fillStyle = lit ? lin(c, 0, cy - h / 2, 0, cy + h / 2, [[0, '#fff3b0'], [1, '#ffc860']]) : '#6e5a7a'; c.fill();
  c.lineWidth = 4.6; c.strokeStyle = INK; c.lineJoin = 'round'; c.stroke(); c.lineWidth = 2.2; c.strokeStyle = frame; c.stroke();
  c.beginPath(); c.moveTo(cx, cy - h / 2 + (arch ? 2 : 1)); c.lineTo(cx, cy + h / 2); c.moveTo(cx - w / 2, cy + (arch ? h * 0.1 : 0)); c.lineTo(cx + w / 2, cy + (arch ? h * 0.1 : 0)); st(c, 1.8, frame);
}
function roundWin(c: Ctx, cx: number, cy: number, r: number, lit = true): void {
  if (lit) glow(c, cx, cy, r * 2.2, '#ffc860', 0.5);
  c.beginPath(); c.arc(cx, cy, r, 0, Math.PI * 2); c.fillStyle = lit ? '#ffe08a' : '#6e5a7a'; c.fill();
  c.lineWidth = 4.6; c.strokeStyle = INK; c.stroke(); c.lineWidth = 2.2; c.strokeStyle = '#fff6e2'; c.stroke();
  c.beginPath(); c.moveTo(cx - r, cy); c.lineTo(cx + r, cy); c.moveTo(cx, cy - r); c.lineTo(cx, cy + r); st(c, 1.6, '#fff6e2');
}
function flowerBox(c: Ctx, cx: number, y: number, w: number): void {
  c.beginPath(); rrect(c, cx - w / 2 - 2, y, w + 4, 6, 1.5); fs(c, '#8a5530', 1.8);
  for (let i = 0; i < 4; i++) { const x = cx - w / 2 + 2 + i * ((w - 4) / 3); c.beginPath(); c.arc(x, y - 1, 2.6, 0, Math.PI * 2); c.fillStyle = i % 2 ? '#ff8aa0' : '#ffd23a'; c.fill(); st(c, 1, rgba(INK, 0.6)); }
}
function chimney(c: Ctx, x: number, y: number, w: number, h: number): void {
  c.beginPath(); c.rect(x, y, w, h); fs(c, vg(c, y, y + h, '#c08a6a'), 2.2);
  c.beginPath(); c.rect(x - 2, y - 4, w + 4, 5); fs(c, '#8a5a4a', 2);
}
function flag(c: Ctx, x: number, top: number, h: number, col: string, dir = 1, emblem = false): void {
  c.beginPath(); c.moveTo(x, top + h); c.lineTo(x, top); st(c, 4.2); st(c, 2, '#c8a070');
  c.beginPath(); c.arc(x, top - 2, 3, 0, Math.PI * 2); fs(c, P3.honey1, 1.6);
  c.beginPath(); c.moveTo(x, top + 2); c.bezierCurveTo(x + dir * 10, top - 2, x + dir * 16, top + 8, x + dir * 26, top + 6);
  c.lineTo(x + dir * 20, top + 12); c.lineTo(x + dir * 26, top + 18); c.bezierCurveTo(x + dir * 16, top + 20, x + dir * 10, top + 12, x, top + 17); c.closePath();
  fs(c, vg(c, top, top + 20, col), 2);
  if (emblem) drawClover(c, x + dir * 11, top + 10, 4, 4, '#ffffff', rgba(INK, 0.6), 0.6);
}
function bunting(c: Ctx, x0: number, y0: number, x1: number, y1: number, n: number, cols = ['#e8505b', '#ffd45a', '#6cb94a', '#5fb4e8']): void {
  const sag = 10;
  c.beginPath(); c.moveTo(x0, y0); c.quadraticCurveTo((x0 + x1) / 2, (y0 + y1) / 2 + sag * 2, x1, y1); st(c, 1.6, INK);
  for (let i = 1; i < n; i++) {
    const t = i / n, x = x0 + (x1 - x0) * t;
    const y = (1 - t) * (1 - t) * y0 + 2 * (1 - t) * t * ((y0 + y1) / 2 + sag * 2) + t * t * y1;
    c.beginPath(); c.moveTo(x - 4.5, y); c.lineTo(x + 4.5, y); c.lineTo(x, y + 10); c.closePath(); fs(c, cols[i % cols.length], 1.4);
  }
}
function groundShadow(c: Ctx, cx: number, gy: number, rx: number, ry = 12): void {
  c.beginPath(); c.ellipse(cx, gy, rx, ry, 0, 0, Math.PI * 2); c.fillStyle = rgba(P3.inkDeep, 0.22); c.fill();
}
function barrel(c: Ctx, x: number, gy: number, s = 1): void {
  const w = 18 * s, h = 22 * s;
  c.beginPath(); c.moveTo(x - w / 2, gy); c.quadraticCurveTo(x - w / 2 - 3 * s, gy - h / 2, x - w / 2, gy - h); c.lineTo(x + w / 2, gy - h); c.quadraticCurveTo(x + w / 2 + 3 * s, gy - h / 2, x + w / 2, gy); c.closePath();
  fs(c, lin(c, x - w / 2, 0, x + w / 2, 0, [[0, '#d9a066'], [1, '#8a5530']]), 2.2);
  for (const k of [0.25, 0.75]) { c.beginPath(); c.moveTo(x - w / 2 - 1.5 * s, gy - h * k); c.lineTo(x + w / 2 + 1.5 * s, gy - h * k); st(c, 2.4, '#5c4a40'); }
}
function hay(c: Ctx, x: number, gy: number, s = 1): void {
  c.beginPath(); rrect(c, x - 16 * s, gy - 16 * s, 32 * s, 16 * s, 5 * s); fs(c, vg(c, gy - 16 * s, gy, '#f0c860'), 2.2);
  for (let i = -2; i <= 2; i++) { c.beginPath(); c.moveTo(x + i * 6 * s, gy - 14 * s); c.lineTo(x + i * 6 * s + 2, gy - 2 * s); st(c, 1, rgba('#9a6510', 0.6)); }
  c.beginPath(); c.moveTo(x - 6 * s, gy - 16 * s); c.lineTo(x - 6 * s, gy); c.moveTo(x + 6 * s, gy - 16 * s); c.lineTo(x + 6 * s, gy); st(c, 1.6, '#c2600e');
}
function sparkles(c: Ctx, pts: [number, number, number][]): void {
  for (const [x, y, r] of pts) { glow(c, x, y, r * 2.4, '#fff3a0', 0.45); sparkle(c, x, y, r, '#ffffff', 0.95); }
}
function goldTrim(c: Ctx, x0: number, y: number, x1: number): void {
  c.beginPath(); c.moveTo(x0, y); c.lineTo(x1, y); st(c, 5, INK); st(c, 3, P3.honey1);
}
function emblemSign(c: Ctx, x: number, y: number, w: number, h: number, draw: (cx: number, cy: number, s: number) => void, col = '#e8b47a'): void {
  c.beginPath(); rrect(c, x - w / 2, y - h / 2, w, h, 5); fs(c, vg(c, y - h / 2, y + h / 2, col, 0.25), 2.4);
  c.beginPath(); rrect(c, x - w / 2 + 4, y - h / 2 + 4, w - 8, h - 8, 3); st(c, 1.2, rgba(INK, 0.35));
  draw(x, y, Math.min(w, h) - 12);
}

// ---------------------------------------------------------------- emblems (signs, plots)
type Emblem = (c: Ctx, cx: number, cy: number, s: number) => void;
const icon = (key: string, fill: [string, string]): Emblem => (c, cx, cy, s) => stickerIcon(c, key, cx - s / 2, cy - s / 2, s, fill, INK, 1.6, 0.3);
export const EMBLEM: Record<string, Emblem> = {
  townHall: icon('guardianBell', ['#ffe08a', '#e08a1a']),
  carrotBarn: icon('carrot', ['#ffc070', '#f07a1e']),
  fence: icon('stoneWall', ['#f6d29e', '#b87a44']),
  trainingYard: icon('crossedSwords', ['#e6ecf4', '#8a96a8']),
  market: icon('shoppingBag', ['#ffd0a0', '#e0691a']),
  cloverShrine: icon('clover', ['#9be86a', '#3f9a2e']),
  library: icon('spellBook', ['#c8d8ff', '#5f78c8']),
  bunnySchool: icon('schoolBag', ['#ffe08a', '#e8505b']),
};

// ---------------------------------------------------------------- stage 0: construction site
function site(c: Ctx, id: string): void {
  const cx = 130, gy = 216;
  // dug plot
  c.beginPath(); c.ellipse(cx, gy, 96, 20, 0, 0, Math.PI * 2); c.fillStyle = rgba(P3.inkDeep, 0.18); c.fill();
  c.beginPath(); c.ellipse(cx, gy - 2, 90, 17, 0, 0, Math.PI * 2); fs(c, lin(c, 0, gy - 19, 0, gy + 15, [[0, '#d9aa72'], [1, '#a8744a']]), 2.2);
  const R = rng(id.length * 31 + 7);
  for (let i = 0; i < 18; i++) { const a = R() * Math.PI * 2, r = R(); c.beginPath(); c.ellipse(cx + Math.cos(a) * 80 * r, gy - 2 + Math.sin(a) * 13 * r, 2 + R() * 2, 1.2 + R(), 0, 0, Math.PI * 2); c.fillStyle = R() < 0.5 ? '#8a5a30' : '#f0d4a0'; c.fill(); }
  // foundation stones (a few laid)
  for (let i = 0; i < 5; i++) { c.beginPath(); rrect(c, cx - 64 + i * 22, gy - 12, 19, 9, 3); fs(c, i % 2 ? '#c8c0b0' : '#b8b0a0', 1.8); }
  // stakes + rope
  const stakes: [number, number][] = [[46, gy - 2], [76, gy - 16], [184, gy - 16], [214, gy - 2]];
  for (const [x, y] of stakes) { c.beginPath(); c.moveTo(x - 2.5, y); c.lineTo(x - 2.5, y - 22); c.lineTo(x, y - 26); c.lineTo(x + 2.5, y - 22); c.lineTo(x + 2.5, y); c.closePath(); fs(c, '#e8b47a', 1.8); }
  c.beginPath(); c.moveTo(46, gy - 20); c.quadraticCurveTo(60, gy - 26, 76, gy - 34); c.moveTo(184, gy - 34); c.quadraticCurveTo(200, gy - 26, 214, gy - 20);
  c.moveTo(46, gy - 20); c.quadraticCurveTo(130, gy - 4, 214, gy - 20); st(c, 1.6, '#e8505b');
  // plank pile + saw
  for (let i = 0; i < 3; i++) { c.beginPath(); rrect(c, 158 + i * 3, gy - 10 - i * 7, 50, 7, 2); fs(c, vg(c, gy - 10 - i * 7, gy - 3 - i * 7, i % 2 ? '#d9a066' : '#e8b47a'), 1.8); }
  // wheelbarrow-free: a sack of nails
  c.beginPath(); c.moveTo(60, gy - 4); c.quadraticCurveTo(54, gy - 22, 64, gy - 26); c.lineTo(72, gy - 26); c.quadraticCurveTo(80, gy - 22, 76, gy - 4); c.closePath(); fs(c, '#d9c09a', 1.8);
  c.beginPath(); c.moveTo(62, gy - 24); c.lineTo(74, gy - 24); st(c, 2, '#8a5530');
  // sign post with the emblem
  const sx = SITE_SIGN_TOP.x;
  c.beginPath(); c.rect(sx - 3.5, gy - 92, 7, 84); fs(c, vg(c, gy - 92, gy, '#b87a44'), 2);
  emblemSign(c, sx, SITE_SIGN_TOP.y + 26, 70, 52, (x, y, s) => EMBLEM[id]?.(c, x, y, s), '#f6d29e');
  // "under construction" hammer leaning on the post
  c.save(); c.translate(sx + 16, gy - 14); c.rotate(0.4);
  c.beginPath(); rrect(c, -2.5, -30, 5, 30, 2); fs(c, '#b87a44', 1.6);
  c.beginPath(); rrect(c, -9, -36, 18, 8, 2); fs(c, '#9aa4b0', 1.8);
  c.restore();
}

// ---------------------------------------------------------------- buildings
function townHall(c: Ctx, s: BuildingStage): void {
  const big = s >= 2;
  const x0 = big ? 40 : 66, x1 = big ? 220 : 194, top = big ? 132 : 150;
  groundShadow(c, 130, 222, (x1 - x0) / 2 + 24);
  if (s >= 3) glow(c, 130, 120, 130, '#ffe08a', 0.35);
  // steps
  c.beginPath(); rrect(c, 108, 216, 44, 8, 2); fs(c, '#c8c0b0', 2);
  wall(c, x0, top, x1 - x0, 224 - top - 4, '#fff1d6', 'timber', 3);
  gable(c, 130, top + 4, x1 - x0, big ? 58 : 48, '#e0691a', 12);
  // tower (stage 2+) / bell gable (stage 1)
  if (big) {
    wall(c, 110, 52, 40, 84, '#fff6e2', 'plaster', 5);
    // belfry opening with the bell
    c.beginPath(); c.moveTo(118, 82); c.lineTo(118, 66); c.arc(130, 66, 12, Math.PI, 0); c.lineTo(142, 82); c.closePath(); fs(c, '#5c3a4a', 2.2);
    c.beginPath(); c.moveTo(123, 78); c.quadraticCurveTo(122, 64, 130, 62); c.quadraticCurveTo(138, 64, 137, 78); c.closePath(); fs(c, lin(c, 0, 62, 0, 78, [[0, '#fff3a0'], [1, '#e9a227']]), 2);
    // clock
    c.beginPath(); c.arc(130, 106, 13, 0, Math.PI * 2); fs(c, '#fff6e2', 2.6);
    c.beginPath(); c.arc(130, 106, 13, 0, Math.PI * 2); st(c, 1.6, P3.honey2);
    c.beginPath(); c.moveTo(130, 106); c.lineTo(130, 97); c.moveTo(130, 106); c.lineTo(137, 109); st(c, 2.2);
    cone(c, 130, 54, 44, 40, '#e8505b');
    // carrot weathervane
    c.beginPath(); c.moveTo(130, 16); c.lineTo(130, 4); st(c, 2);
    c.beginPath(); c.moveTo(122, 8); c.quadraticCurveTo(130, 5, 140, 9); c.lineTo(122, 11); c.closePath(); fs(c, P3.carrot1, 1.6);
  } else {
    c.beginPath(); c.moveTo(116, 112); c.lineTo(116, 96); c.lineTo(130, 84); c.lineTo(144, 96); c.lineTo(144, 112); c.closePath(); fs(c, '#fff1d6', 2.2);
    c.beginPath(); c.moveTo(124, 110); c.quadraticCurveTo(123, 98, 130, 96); c.quadraticCurveTo(137, 98, 136, 110); c.closePath(); fs(c, '#ffc94a', 1.8);
  }
  // door + windows
  door(c, 130, 216, big ? 34 : 28, big ? 46 : 40, '#8a5530');
  if (big) { c.beginPath(); c.moveTo(108, 168); c.lineTo(152, 168); st(c, 4); }
  for (const x of big ? [66, 96, 164, 194] : [92, 168]) { win(c, x, 182, 18, 24, true, false); flowerBox(c, x, 195, 18); }
  if (s >= 3) {
    goldTrim(c, x0, top + 2, x1);
    flag(c, x0 - 4, top - 34, 40, '#e8505b', -1, true);
    flag(c, x1 + 4, top - 34, 40, '#6cb94a', 1, true);
    bunting(c, 112, 96, x0 + 6, top + 2, 6);
    bunting(c, 148, 96, x1 - 6, top + 2, 6);
    // clover banner on the tower
    c.beginPath(); c.moveTo(116, 122); c.lineTo(144, 122); c.lineTo(144, 146); c.lineTo(130, 140); c.lineTo(116, 146); c.closePath(); fs(c, vg(c, 122, 146, '#6cb94a'), 2);
    drawClover(c, 130, 132, 6, 4, '#ffffff', rgba(INK, 0.6), 0.6);
    lantern(c, 96, 224, 0.62); lantern(c, 164, 224, 0.62);
    sparkles(c, [[30, 70, 5], [226, 82, 6], [100, 30, 4], [180, 40, 4]]);
  }
}

function carrotBarn(c: Ctx, s: BuildingStage): void {
  if (s === 1) {
    groundShadow(c, 130, 222, 78);
    wall(c, 84, 166, 92, 54, '#d8484f', 'plank', 11);
    gable(c, 130, 168, 92, 42, '#8a5530', 8);
    door(c, 130, 220, 30, 40, '#fff1d6', true);
    carrotCrate(c, 196, 222, 1.05);
    carrotCrate(c, 62, 222, 0.9);
    return;
  }
  groundShadow(c, 124, 222, 106);
  if (s >= 3) {
    glow(c, 130, 110, 120, '#ffd27a', 0.3);
    // silo with a carrot dome
    wall(c, 190, 92, 40, 128, '#e6dccc', 'stone', 17);
    c.beginPath(); c.moveTo(186, 94); c.quadraticCurveTo(210, 56, 234, 94); c.quadraticCurveTo(210, 100, 186, 94); c.closePath(); fs(c, vg(c, 60, 98, P3.carrot1), 2.4);
    for (const a of [-0.5, 0, 0.5]) { c.save(); c.translate(210, 66); c.rotate(a); c.beginPath(); c.ellipse(0, -10, 4, 11, 0, 0, Math.PI * 2); fs(c, P3.leaf1, 1.8); c.restore(); }
    for (const y of [120, 150, 180]) { c.beginPath(); c.moveTo(190, y); c.lineTo(230, y); st(c, 1.4, rgba(INK, 0.4)); }
  }
  wall(c, 50, 126, 140, 94, '#d8484f', 'plank', 13);
  // white trim
  c.beginPath(); c.rect(50, 126, 140, 94); st(c, 5, '#fff1d6'); c.beginPath(); c.rect(47.5, 123.5, 145, 99); st(c, 2);
  gambrel(c, 120, 128, 140, 66, '#7a4a2a');
  // hay loft
  c.beginPath(); rrect(c, 106, 84, 28, 26, 3); fs(c, '#5c3519', 2.2);
  hay(c, 120, 108, 0.6);
  door(c, 120, 220, 50, 58, '#fff1d6', true);
  c.beginPath(); c.rect(95, 162, 50, 58); st(c, 2.2);
  win(c, 72, 164, 16, 16, true); win(c, 168, 164, 16, 16, true);
  hay(c, 36, 222, 0.9);
  carrotCrate(c, 172, 224, 1.0);
  carrotCrate(c, 200, 226, 0.9);
  if (s >= 3) {
    goldTrim(c, 50, 128, 190);
    flag(c, 120, 30, 34, P3.carrot1, 1);
    for (const [x, y] of [[64, 222], [82, 226]] as [number, number][]) carrotTuft(c, x, y, 1.4, 0);
    sparkles(c, [[28, 150, 5], [240, 60, 5], [96, 60, 4], [156, 70, 3.5]]);
  }
}

function fenceGate(c: Ctx, s: BuildingStage): void {
  groundShadow(c, 130, 222, 116, 10);
  // fence wings
  const fh = s >= 3 ? 0 : 1;
  if (s >= 3) {
    for (const [x0, x1] of [[8, 84], [176, 252]] as [number, number][]) wall(c, x0, 186, x1 - x0, 36, '#d8d0c0', 'stone', 21 + x0);
    for (const [x0, x1] of [[8, 84], [176, 252]] as [number, number][]) for (let x = x0 + 4; x < x1 - 6; x += 14) { c.beginPath(); c.rect(x, 178, 9, 9); fs(c, '#d8d0c0', 1.8); }
  } else {
    fence(c, 6, 92, 222, s >= 2 ? 1.15 : 1);
    fence(c, 168, 254, 222, s >= 2 ? 1.15 : 1);
  }
  void fh;
  const towerKind = s;
  // gate posts / towers
  for (const x of [92, 168]) {
    if (towerKind === 1) {
      c.beginPath(); rrect(c, x - 7, 140, 14, 84, 3); fs(c, vg(c, 140, 224, '#b87a44'), 2.4);
      c.beginPath(); c.arc(x, 136, 8, 0, Math.PI * 2); fs(c, P3.carrot1, 2);
    } else if (towerKind === 2) {
      for (const dx of [-14, 14]) { c.beginPath(); rrect(c, x + dx - 4, 120, 8, 104, 2); fs(c, vg(c, 120, 224, '#a8744a'), 2.2); }
      c.beginPath(); c.moveTo(x - 14, 220); c.lineTo(x + 14, 160); c.moveTo(x + 14, 220); c.lineTo(x - 14, 160); st(c, 2.4, '#8a5530');
      c.beginPath(); rrect(c, x - 24, 112, 48, 10, 2); fs(c, '#c48a52', 2.2);
      for (let k = -20; k <= 20; k += 10) { c.beginPath(); c.moveTo(x + k, 112); c.lineTo(x + k, 96); st(c, 2.2); }
      c.beginPath(); c.moveTo(x - 22, 98); c.lineTo(x + 22, 98); st(c, 3, '#c48a52');
      cone(c, x, 90, 50, 34, '#8a5530');
      lantern(c, x + (x < 130 ? -30 : 14), 224, 0.55);
    } else {
      wall(c, x - 22, 96, 44, 128, '#e6dccc', 'stone', x);
      for (let k = -22; k < 22; k += 11) { c.beginPath(); c.rect(x + k, 86, 8, 11); fs(c, '#e6dccc', 2); }
      win(c, x, 140, 12, 20, true, true);
      cone(c, x, 88, 52, 46, '#e8505b');
      flag(c, x, 18, 26, x < 130 ? '#6cb94a' : '#ffd45a', x < 130 ? -1 : 1, true);
    }
  }
  // arch + gate
  if (s === 1) {
    c.beginPath(); c.moveTo(84, 150); c.quadraticCurveTo(130, 126, 176, 150); st(c, 9); st(c, 5, '#c48a52');
    emblemSign(c, 130, 144, 46, 22, (x, y) => drawClover(c, x, y, 7, 4, '#6cb94a', INK, 1), '#fff1d6');
  } else {
    c.beginPath(); c.moveTo(80, s >= 3 ? 118 : 128); c.quadraticCurveTo(130, s >= 3 ? 92 : 104, 180, s >= 3 ? 118 : 128); st(c, 12); st(c, 7, s >= 3 ? '#d8d0c0' : '#c48a52');
    emblemSign(c, 130, s >= 3 ? 112 : 122, 58, 28, (x, y) => drawClover(c, x, y, 9, 4, '#6cb94a', INK, 1), s >= 3 ? '#ffd45a' : '#fff1d6');
  }
  // open gate doors
  for (const sd of [-1, 1]) {
    const hx = sd < 0 ? 100 : 160;
    c.beginPath(); c.moveTo(hx, 222); c.lineTo(hx, 168); c.lineTo(hx + sd * 18, 174); c.lineTo(hx + sd * 18, 226); c.closePath();
    fs(c, vg(c, 168, 226, s >= 3 ? '#8a5530' : '#c48a52'), 2.2);
    if (s >= 3) for (const y of [182, 210]) { c.beginPath(); c.moveTo(hx, y); c.lineTo(hx + sd * 18, y + 4); st(c, 2.4, '#5c5a60'); }
  }
  if (s >= 3) {
    // shields with clovers on the towers
    for (const x of [92, 168]) {
      c.beginPath(); c.moveTo(x - 10, 166); c.lineTo(x + 10, 166); c.lineTo(x + 10, 178); c.quadraticCurveTo(x, 190, x - 10, 178); c.closePath(); fs(c, vg(c, 166, 190, '#5fb4e8'), 2);
      drawClover(c, x, 175, 4.5, 4, '#ffffff', rgba(INK, 0.6), 0.6);
    }
    sparkles(c, [[20, 120, 5], [240, 110, 5], [130, 70, 5]]);
  }
}

function dummy(c: Ctx, x: number, gy: number, s = 1): void {
  c.beginPath(); rrect(c, x - 2.5 * s, gy - 62 * s, 5 * s, 62 * s, 2); fs(c, '#8a5530', 2);
  c.beginPath(); c.moveTo(x - 22 * s, gy - 44 * s); c.lineTo(x + 22 * s, gy - 44 * s); st(c, 6 * s); st(c, 3.5 * s, '#a8744a');
  c.beginPath(); c.ellipse(x, gy - 36 * s, 13 * s, 18 * s, 0, 0, Math.PI * 2); fs(c, vg(c, gy - 54 * s, gy - 18 * s, '#f0c860'), 2.2);
  c.beginPath(); c.moveTo(x - 12 * s, gy - 36 * s); c.lineTo(x + 12 * s, gy - 36 * s); st(c, 2, '#c2600e');
  c.beginPath(); c.arc(x, gy - 62 * s, 10 * s, 0, Math.PI * 2); fs(c, '#f0c860', 2.2);
  // bunny ears on the dummy
  for (const sd of [-1, 1]) { c.beginPath(); c.ellipse(x + sd * 5 * s, gy - 78 * s, 3.5 * s, 9 * s, sd * 0.2, 0, Math.PI * 2); fs(c, '#f0c860', 1.8); }
  c.beginPath(); c.moveTo(x - 4 * s, gy - 64 * s); c.lineTo(x - 1 * s, gy - 61 * s); c.moveTo(x - 1 * s, gy - 64 * s); c.lineTo(x - 4 * s, gy - 61 * s);
  c.moveTo(x + 1 * s, gy - 64 * s); c.lineTo(x + 4 * s, gy - 61 * s); c.moveTo(x + 4 * s, gy - 64 * s); c.lineTo(x + 1 * s, gy - 61 * s); st(c, 1.4);
}
function target(c: Ctx, x: number, gy: number, s = 1): void {
  for (const sd of [-1, 1]) { c.beginPath(); c.moveTo(x + sd * 6 * s, gy - 40 * s); c.lineTo(x + sd * 16 * s, gy); st(c, 5); st(c, 2.6, '#a8744a'); }
  c.beginPath(); c.moveTo(x, gy - 40 * s); c.lineTo(x, gy - 2 * s); st(c, 5); st(c, 2.6, '#a8744a');
  const cols = ['#fff6e2', '#e8505b', '#fff6e2', '#e8505b', '#ffd45a'];
  cols.forEach((col, i) => { c.beginPath(); c.arc(x, gy - 46 * s, (22 - i * 4.5) * s, 0, Math.PI * 2); fs(c, col, i ? 1.4 : 2.4); });
  c.save(); c.translate(x + 2 * s, gy - 48 * s); c.rotate(-0.5);
  c.beginPath(); c.moveTo(0, 0); c.lineTo(24 * s, 0); st(c, 2.4); c.beginPath(); c.moveTo(20 * s, -3 * s); c.lineTo(26 * s, 0); c.lineTo(20 * s, 3 * s); fs(c, '#6cb94a', 1.4);
  c.restore();
}
function trainingYard(c: Ctx, s: BuildingStage): void {
  groundShadow(c, 130, 220, 104, 14);
  // sand ring
  c.beginPath(); c.ellipse(130, 212, 102, 18, 0, 0, Math.PI * 2); fs(c, lin(c, 0, 194, 0, 230, [[0, '#f6dca8'], [1, '#d9b27a']]), 2);
  if (s >= 2) {
    // striped tent
    const tx = 140;
    c.beginPath(); c.moveTo(tx - 64, 184); c.lineTo(tx, 108); c.lineTo(tx + 64, 184); c.closePath();
    c.save(); c.clip();
    for (let i = -8; i < 8; i++) { c.beginPath(); c.moveTo(tx, 108); c.lineTo(tx + i * 16, 190); c.lineTo(tx + i * 16 + 8, 190); c.closePath(); c.fillStyle = i % 2 ? '#e8505b' : '#fff6e2'; c.fill(); }
    c.restore();
    c.beginPath(); c.moveTo(tx - 64, 184); c.lineTo(tx, 108); c.lineTo(tx + 64, 184); c.closePath(); st(c);
    c.beginPath(); c.moveTo(tx - 14, 184); c.lineTo(tx, 150); c.lineTo(tx + 14, 184); c.closePath(); fs(c, '#5c3a4a', 2);
    c.beginPath(); c.moveTo(tx - 64, 184); for (let x = tx - 64; x < tx + 64; x += 16) c.quadraticCurveTo(x + 8, 194, x + 16, 184); st(c, 2.4);
    c.beginPath(); c.moveTo(tx, 108); c.lineTo(tx, 92); st(c, 2.4);
    // weapon rack with wooden swords
    c.beginPath(); c.rect(186, 176, 46, 6); fs(c, '#a8744a', 2);
    c.beginPath(); c.rect(186, 200, 46, 6); fs(c, '#a8744a', 2);
    for (const x of [194, 208, 222]) { c.beginPath(); rrect(c, x - 2.5, 160, 5, 50, 2); fs(c, '#e8d0a0', 1.6); c.beginPath(); c.rect(x - 6, 196, 12, 4); fs(c, '#8a5530', 1.4); }
  } else {
    // rope fence posts
    for (const x of [40, 220]) { c.beginPath(); rrect(c, x - 3, 186, 6, 30, 2); fs(c, '#a8744a', 1.8); }
    c.beginPath(); c.moveTo(40, 190); c.quadraticCurveTo(130, 204, 220, 190); st(c, 1.8, '#c8a070');
  }
  dummy(c, s >= 2 ? 66 : 96, 216, s >= 2 ? 1 : 0.95);
  target(c, s >= 2 ? 112 : 170, 222, s >= 2 ? 0.8 : 0.95);
  if (s >= 3) {
    dummy(c, 222, 224, 0.75);
    flag(c, 24, 120, 100, '#e8505b', 1, true);
    flag(c, 240, 112, 108, '#5fb4e8', -1, true);
    bunting(c, 24, 126, 76, 150, 5); bunting(c, 204, 150, 240, 118, 4);
    // trophy on a crate
    c.beginPath(); rrect(c, 186, 206, 26, 16, 2); fs(c, '#c48a52', 2);
    c.beginPath(); c.moveTo(191, 188); c.lineTo(207, 188); c.quadraticCurveTo(206, 202, 199, 202); c.quadraticCurveTo(192, 202, 191, 188); fs(c, lin(c, 0, 188, 0, 202, [[0, '#fff3a0'], [1, '#e9a227']]), 1.8);
    sparkles(c, [[200, 182, 4], [40, 90, 4.5], [150, 80, 5]]);
  }
}

function awning(c: Ctx, x0: number, x1: number, y: number, h: number, cols: [string, string]): void {
  c.beginPath(); c.moveTo(x0 + 6, y); c.lineTo(x1 - 6, y); c.lineTo(x1 + 6, y + h);
  for (let x = x1 + 6; x > x0 - 6; x -= 14) c.quadraticCurveTo(x - 7, y + h + 9, x - 14, y + h);
  c.closePath();
  c.save(); c.clip();
  for (let x = x0 - 8, i = 0; x < x1 + 8; x += 14, i++) { c.fillStyle = i % 2 ? cols[1] : cols[0]; c.fillRect(x, y, 14, h + 12); }
  c.fillStyle = lin(c, 0, y, 0, y + h + 10, [[0, 'rgba(255,255,255,0.3)'], [1, 'rgba(61,42,92,0.18)']]); c.fillRect(x0 - 8, y, x1 - x0 + 16, h + 12);
  c.restore();
  st(c);
}
function goods(c: Ctx, x0: number, x1: number, y: number): void {
  const R = rng(x0 * 3 + y);
  for (let x = x0 + 6; x < x1 - 4; x += 11) {
    const k = R();
    if (k < 0.35) { c.beginPath(); c.arc(x, y - 4, 4.5, 0, Math.PI * 2); fs(c, '#e8505b', 1.4); }
    else if (k < 0.7) { c.beginPath(); c.moveTo(x - 4, y - 8); c.lineTo(x + 4, y - 8); c.lineTo(x, y); c.closePath(); fs(c, P3.carrot1, 1.4); c.beginPath(); c.moveTo(x, y - 8); c.lineTo(x, y - 13); st(c, 2, P3.leaf2); }
    else { c.beginPath(); rrect(c, x - 4, y - 10, 8, 10, 2); fs(c, '#ffc94a', 1.4); }
  }
}
function market(c: Ctx, s: BuildingStage): void {
  if (s === 1) {
    groundShadow(c, 130, 222, 80);
    for (const x of [74, 186]) { c.beginPath(); rrect(c, x - 3.5, 128, 7, 92, 2); fs(c, '#a8744a', 2); }
    c.beginPath(); rrect(c, 66, 178, 128, 42, 3); fs(c, vg(c, 178, 220, '#c48a52'), 2.4);
    for (let x = 78; x < 190; x += 14) { c.beginPath(); c.moveTo(x, 180); c.lineTo(x, 218); st(c, 1.2, rgba(INK, 0.35)); }
    goods(c, 70, 190, 178);
    awning(c, 62, 198, 120, 24, ['#e8505b', '#fff6e2']);
    barrel(c, 214, 222, 1); carrotCrate(c, 46, 222, 0.9);
    return;
  }
  groundShadow(c, 130, 222, 104);
  if (s >= 3) glow(c, 130, 140, 120, '#ffd27a', 0.3);
  wall(c, 56, 118, 148, 102, '#e6c89a', 'plank', 31);
  gable(c, 130, 120, 148, s >= 3 ? 60 : 52, '#4a9236', 10);
  if (s >= 3) { roundWin(c, 130, 92, 9, true); chimney(c, 170, 70, 12, 26); }
  // shop window with goods
  c.beginPath(); rrect(c, 66, 150, 66, 44, 3); fs(c, lin(c, 0, 150, 0, 194, [[0, '#fff3b0'], [1, '#ffc860']]), 2.6);
  goods(c, 68, 130, 186);
  c.beginPath(); c.moveTo(99, 150); c.lineTo(99, 194); st(c, 2, '#fff6e2');
  awning(c, 60, 138, 132, 16, ['#e8505b', '#fff6e2']);
  door(c, 168, 218, 30, 48, '#8a5530');
  // hanging sign with a coin
  c.beginPath(); c.moveTo(204, 136); c.lineTo(226, 136); st(c, 3);
  c.beginPath(); c.moveTo(212, 136); c.lineTo(212, 142); c.moveTo(224, 136); c.lineTo(224, 142); st(c, 1.4);
  c.beginPath(); c.arc(218, 154, 12, 0, Math.PI * 2); fs(c, lin(c, 0, 142, 0, 166, [[0, '#fff3a0'], [1, '#e9a227']]), 2.2);
  c.beginPath(); c.arc(218, 154, 7, 0, Math.PI * 2); st(c, 1.4, '#b4701a');
  barrel(c, 40, 222, 1); carrotCrate(c, 216, 224, 0.9); barrel(c, 58, 224, 0.8);
  if (s >= 3) {
    goldTrim(c, 56, 120, 204);
    bunting(c, 24, 140, 130, 66, 7); bunting(c, 130, 66, 238, 140, 7);
    lantern(c, 200, 224, 0.6);
    sparkles(c, [[30, 100, 5], [236, 96, 5], [104, 60, 4]]);
  }
}

function pillar(c: Ctx, x: number, top: number, bot: number, w = 12): void {
  c.beginPath(); c.rect(x - w / 2, top, w, bot - top); fs(c, lin(c, x - w / 2, 0, x + w / 2, 0, [[0, '#ffffff'], [1, '#d8d0c0']]), 2.2);
  c.beginPath(); c.rect(x - w / 2 - 3, top - 5, w + 6, 6); fs(c, '#f0e8d8', 2);
  c.beginPath(); c.rect(x - w / 2 - 3, bot - 4, w + 6, 6); fs(c, '#f0e8d8', 2);
}
function cloverShrine(c: Ctx, s: BuildingStage): void {
  groundShadow(c, 130, 222, s >= 2 ? 96 : 60);
  if (s >= 3) {
    // light beam + aura
    c.save(); c.globalCompositeOperation = 'lighter';
    c.fillStyle = lin(c, 0, 0, 0, 200, [[0, 'rgba(200,255,170,0)'], [1, 'rgba(200,255,170,0.25)']]);
    c.beginPath(); c.moveTo(110, 0); c.lineTo(150, 0); c.lineTo(170, 200); c.lineTo(90, 200); c.closePath(); c.fill();
    c.restore();
    glow(c, 130, 140, 120, '#b8ff9a', 0.4);
  }
  // stone floor
  const fw = s >= 2 ? 92 : 56;
  c.beginPath(); c.ellipse(130, 214, fw, 13, 0, 0, Math.PI * 2); fs(c, lin(c, 0, 200, 0, 228, [[0, '#e6dccc'], [1, '#b8b0a0']]), 2.4);
  if (s >= 2) { c.beginPath(); c.ellipse(130, 208, fw - 10, 9, 0, 0, Math.PI * 2); fs(c, '#f0e8d8', 2); }
  if (s >= 2) {
    const top = s >= 3 ? 112 : 124;
    pillar(c, 62, top, 206); pillar(c, 198, top, 206);
    pillar(c, 100, top + 4, 200, 10); pillar(c, 160, top + 4, 200, 10);
    // altar + clover statue inside
    c.beginPath(); rrect(c, 116, 176, 28, 26, 3); fs(c, vg(c, 176, 202, '#e6dccc'), 2.2);
    glow(c, 130, 156, 26, '#b8ff9a', 0.6);
    drawClover(c, 130, 158, 15, 4, '#5fc04a', INK, 1.3);
    // roof ring + dome
    c.beginPath(); rrect(c, 46, top - 14, 168, 14, 4); fs(c, vg(c, top - 14, top, '#f0e8d8'), 2.4);
    dome(c, 130, top - 14, 150, s >= 3 ? 58 : 46, '#4aa860');
    c.save(); c.beginPath(); c.moveTo(56, top - 14); c.bezierCurveTo(58, top - 80, 202, top - 80, 204, top - 14); c.closePath(); c.clip();
    for (let x = 64; x < 200; x += 18) { c.beginPath(); c.moveTo(130, top - 80); c.quadraticCurveTo(x, top - 50, x, top - 14); st(c, 1.2, rgba('#1f4a2a', 0.45)); }
    c.restore();
    // clover finial
    const fy = top - 14 - (s >= 3 ? 64 : 52);
    c.beginPath(); c.moveTo(130, fy + 12); c.lineTo(130, fy - 2); st(c, 3);
    drawClover(c, 130, fy - 8, s >= 3 ? 11 : 8, 4, s >= 3 ? '#ffd45a' : '#7cd45a', INK, 1.2);
    if (s >= 3) {
      goldTrim(c, 48, top - 1, 212);
      flag(c, 40, top - 40, 50, '#6cb94a', -1, true); flag(c, 220, top - 40, 50, '#6cb94a', 1, true);
      for (const [x, y, r] of [[34, 150, 8], [226, 150, 8], [70, 60, 6], [196, 52, 7]] as [number, number, number][]) { glow(c, x, y, r * 2, '#b8ff9a', 0.5); drawClover(c, x, y, r, 4, '#7cd45a', INK, 1); }
      for (const x of [40, 220]) { flower(c, x, 222, 2, '#ffffff'); flower(c, x + 10, 226, 1.6, '#ffd0e0'); }
      sparkles(c, [[130, 20, 6], [100, 90, 4], [170, 96, 4], [24, 100, 4]]);
    }
  } else {
    // stage 1: small stone altar with a floating clover and a ring of standing stones
    for (const [x, h] of [[82, 30], [178, 30], [100, 22], [160, 22]] as [number, number][]) { c.beginPath(); rrect(c, x - 7, 212 - h, 14, h, 5); fs(c, vg(c, 212 - h, 212, '#c8c0b0'), 2); }
    c.beginPath(); c.moveTo(108, 212); c.lineTo(114, 168); c.lineTo(146, 168); c.lineTo(152, 212); c.closePath(); fs(c, vg(c, 168, 212, '#e6dccc'), 2.4);
    c.beginPath(); rrect(c, 104, 160, 52, 10, 3); fs(c, '#f0e8d8', 2.2);
    glow(c, 130, 130, 30, '#b8ff9a', 0.6);
    drawClover(c, 130, 132, 17, 4, '#5fc04a', INK, 1.3);
    sparkle(c, 152, 114, 4, '#ffffff', 0.9);
  }
}

function books(c: Ctx, x: number, gy: number, n: number): void {
  const cols = ['#5f78c8', '#e8505b', '#6cb94a', '#ffc94a', '#8a7bff'];
  for (let i = 0; i < n; i++) { c.beginPath(); rrect(c, x - 12 + (i % 2) * 2, gy - 6 - i * 6, 24, 6, 1.5); fs(c, cols[i % cols.length], 1.6); }
}
function library(c: Ctx, s: BuildingStage): void {
  const blue = '#4a6aaa';
  if (s === 1) {
    groundShadow(c, 130, 222, 76);
    wall(c, 80, 150, 100, 70, '#d8d4e4', 'stone', 41);
    gable(c, 130, 152, 100, 44, blue, 9);
    door(c, 130, 220, 26, 38, '#8a5530');
    win(c, 100, 180, 16, 22, true, true); win(c, 160, 180, 16, 22, true, true);
    // book sign
    c.beginPath(); c.moveTo(180, 160); c.lineTo(204, 160); st(c, 3);
    emblemSign(c, 198, 178, 28, 26, (x, y, sz) => EMBLEM.library(c, x, y, sz), '#fff1d6');
    books(c, 62, 222, 3);
    return;
  }
  groundShadow(c, 124, 222, 104);
  if (s >= 3) {
    glow(c, 196, 80, 90, '#c8d8ff', 0.35);
    // observatory tower
    wall(c, 172, 58, 50, 162, '#d8d4e4', 'stone', 47);
    win(c, 197, 100, 14, 22, true, true); win(c, 197, 150, 14, 22, true, true);
    cone(c, 197, 60, 50, 44, '#2f4a8a');
    // star flag
    c.beginPath(); c.moveTo(197, 18); c.lineTo(197, 2); st(c, 2.2);
    c.beginPath(); c.moveTo(197, 4); c.lineTo(214, 8); c.lineTo(197, 13); c.closePath(); fs(c, '#ffd45a', 1.6);
    // telescope
    c.save(); c.translate(176, 76); c.rotate(-0.6);
    c.beginPath(); rrect(c, -30, -5, 32, 10, 3); fs(c, lin(c, 0, -5, 0, 5, [[0, '#fff3a0'], [1, '#c2700e']]), 2);
    c.restore();
  }
  wall(c, 50, 112, 128, 108, '#d8d4e4', 'stone', 43);
  gable(c, 114, 114, 128, 56, blue, 10);
  roundWin(c, 114, 88, 11, true);
  chimney(c, 66, 64, 13, 30);
  win(c, 76, 154, 18, 30, true, true); win(c, 152, 154, 18, 30, true, true);
  door(c, 114, 218, 32, 48, '#6e4120');
  // stone steps + book stacks
  c.beginPath(); rrect(c, 94, 214, 40, 8, 2); fs(c, '#c8c0b0', 2);
  books(c, 34, 222, s >= 3 ? 5 : 3);
  // hanging book sign
  c.beginPath(); c.moveTo(140, 126); c.lineTo(168, 126); st(c, 3);
  emblemSign(c, 158, 144, 30, 28, (x, y, sz) => EMBLEM.library(c, x, y, sz), s >= 3 ? '#ffd45a' : '#fff1d6');
  if (s >= 3) {
    goldTrim(c, 50, 114, 178);
    flag(c, 40, 74, 44, '#5fb4e8', -1, true);
    sparkles(c, [[232, 40, 5], [160, 30, 4], [24, 110, 4], [230, 130, 3.5]]);
    for (const [x, y] of [[226, 22], [246, 64], [150, 10]] as [number, number][]) sparkle(c, x, y, 3, '#fff6c0', 0.9);
  }
}

function bunnySchool(c: Ctx, s: BuildingStage): void {
  const yel = '#ffe08a', roof = '#e8505b';
  if (s === 1) {
    groundShadow(c, 130, 222, 74);
    wall(c, 86, 160, 88, 60, yel, 'plank', 51);
    gable(c, 130, 162, 88, 40, roof, 8);
    door(c, 130, 220, 24, 34, '#8a5530');
    win(c, 104, 184, 16, 18, true); win(c, 156, 184, 16, 18, true);
    // tiny bell on the roof
    c.beginPath(); c.moveTo(124, 126); c.lineTo(124, 112); c.lineTo(136, 112); c.lineTo(136, 126); st(c, 2.4);
    c.beginPath(); c.moveTo(126, 124); c.quadraticCurveTo(126, 114, 130, 114); c.quadraticCurveTo(134, 114, 134, 124); c.closePath(); fs(c, '#ffc94a', 1.6);
    c.beginPath(); c.moveTo(120, 112); c.lineTo(130, 104); c.lineTo(140, 112); c.closePath(); fs(c, roof, 2);
    return;
  }
  groundShadow(c, 124, 222, 108);
  if (s >= 3) glow(c, 120, 120, 120, '#ffe08a', 0.3);
  wall(c, 52, 128, 136, 92, yel, 'plank', 53);
  gable(c, 120, 130, 136, 52, roof, 10);
  // cupola with bell (and bunny ears at max)
  wall(c, 106, 52, 28, 32, '#fff6e2', 'plaster', 55);
  c.beginPath(); c.moveTo(111, 80); c.quadraticCurveTo(111, 62, 120, 60); c.quadraticCurveTo(129, 62, 129, 80); c.closePath(); fs(c, '#ffc94a', 1.8);
  if (s >= 3) for (const sd of [-1, 1]) { c.beginPath(); c.ellipse(120 + sd * 9, 24, 5.5, 16, sd * 0.22, 0, Math.PI * 2); fs(c, '#fff6e2', 2.2); c.beginPath(); c.ellipse(120 + sd * 9, 26, 2.6, 10, sd * 0.22, 0, Math.PI * 2); c.fillStyle = '#ffb0c0'; c.fill(); }
  gable(c, 120, 54, 28, 20, roof, 4);
  if (s >= 3) {
    // clock under the gable
    c.beginPath(); c.arc(120, 104, 10, 0, Math.PI * 2); fs(c, '#fff6e2', 2.4);
    c.beginPath(); c.moveTo(120, 104); c.lineTo(120, 97); c.moveTo(120, 104); c.lineTo(125, 106); st(c, 1.8);
  }
  for (const x of [74, 166]) { win(c, x, 164, 20, 24, true); flowerBox(c, x, 178, 20); }
  door(c, 120, 218, 28, 42, '#8a5530');
  // chalkboard sign
  c.beginPath(); rrect(c, 22, 168, 34, 26, 2); fs(c, '#3a5a44', 2.2);
  c.beginPath(); c.moveTo(28, 176); c.lineTo(46, 176); c.moveTo(28, 184); c.lineTo(40, 184); st(c, 1.4, '#fff6e2');
  for (const x of [28, 50]) { c.beginPath(); c.moveTo(x, 194); c.lineTo(x - 2, 222); st(c, 2.4, '#8a5530'); }
  // swing
  c.beginPath(); c.moveTo(198, 222); c.lineTo(212, 150); c.lineTo(226, 222); c.moveTo(240, 222); c.lineTo(254, 150); c.lineTo(254 - 0, 150); st(c, 3.2, '#8a5530');
  c.beginPath(); c.moveTo(208, 150); c.lineTo(256, 150); st(c, 4); st(c, 2, '#c48a52');
  c.beginPath(); c.moveTo(224, 152); c.lineTo(224, 196); c.moveTo(242, 152); c.lineTo(242, 196); st(c, 1.4);
  c.beginPath(); rrect(c, 220, 196, 26, 5, 2); fs(c, '#e8505b', 1.6);
  if (s >= 3) {
    goldTrim(c, 52, 130, 188);
    flag(c, 52, 84, 46, '#5fb4e8', -1, true);
    // balloons
    for (const [x, y, col] of [[204, 92, '#e8505b'], [220, 80, '#5fb4e8'], [234, 96, '#ffd45a']] as [number, number, string][]) {
      c.beginPath(); c.moveTo(x, y + 12); c.quadraticCurveTo(x - 4, y + 30, 206, 130); st(c, 1, rgba(INK, 0.6));
      c.beginPath(); c.ellipse(x, y, 8, 10, 0, 0, Math.PI * 2); fs(c, vg(c, y - 10, y + 10, col, 0.35), 1.8);
    }
    for (const x of [64, 84, 156, 176]) flower(c, x, 224, 1.6, x % 2 ? '#ffffff' : '#ffd0e0');
    sparkles(c, [[30, 120, 4.5], [150, 40, 4], [90, 70, 4]]);
  }
}

const DRAW: Record<string, (c: Ctx, s: BuildingStage) => void> = {
  townHall, carrotBarn, fence: fenceGate, trainingYard, market, cloverShrine, library, bunnySchool,
};

/** bld_<id>_<stage> 260×240, ground at (130, 224). */
export function drawBuilding(ctx: Ctx, id: string, stage: BuildingStage, w = BLD_W, h = BLD_H): void {
  ctx.save();
  ctx.scale(w / BLD_W, h / BLD_H);
  ctx.lineJoin = 'round'; ctx.lineCap = 'round';
  if (stage === 0) site(ctx, id);
  else (DRAW[id] ?? townHall)(ctx, stage);
  ctx.restore();
}

/** Visual stage for a building level (0 = construction site … 3 = max). */
export function stageFor(level: number, maxLevel: number): BuildingStage {
  if (level <= 0) return 0;
  if (level >= maxLevel) return 3;
  if (level === 1) return 1;
  return 2;
}

// ---------------------------------------------------------------- the village map
/** bg_village 720×1280: the map behind the buildings. Plots (VILLAGE_PLOTS) are left as flat grass clearings. */
export function drawVillageBg(ctx: Ctx, w = 720, h = 1280): void {
  const c = ctx;
  c.save();
  c.scale(w / 720, h / 1280);
  // sky
  c.fillStyle = lin(c, 0, 0, 0, 300, [[0, '#9a7ac0'], [0.35, '#e08aa8'], [0.7, '#f8a88a'], [1, '#ffd7a0']]);
  c.fillRect(0, 0, 720, 320);
  glow(c, 470, 220, 220, '#fff0b0', 0.55);
  c.beginPath(); c.arc(470, 214, 46, 0, Math.PI * 2); c.fillStyle = lin(c, 0, 168, 0, 260, [[0, '#fff8d8'], [1, '#ffd080']]); c.fill();
  const R = rng(4711);
  for (let i = 0; i < 5; i++) cloud(c, 60 + i * 150 + R() * 40, 150 + R() * 60, 0.8 + R() * 0.6, '#ffe6d6', '#f0a8a0', 0.85);
  // far hills + a windmill on the ridge
  hills(c, 720, 236, 36, 1280, lin(c, 0, 190, 0, 280, [[0, '#b892b8'], [1, '#9a86a8']]), 21);
  windmill(c, 640, 232, 0.8);
  hills(c, 720, 270, 40, 1280, lin(c, 0, 230, 0, 360, [[0, '#9cc46a'], [1, '#7fb452']]), 22, '#4a6a34', 2);
  // meadow
  c.fillStyle = lin(c, 0, 280, 0, 1280, [[0, '#8cc25c'], [0.4, '#9ccf66'], [1, '#a8d472']]);
  c.fillRect(0, 290, 720, 990);
  hills(c, 720, 300, 16, 1280, lin(c, 0, 280, 0, 1280, [[0, '#8cc25c'], [0.4, '#9ccf66'], [1, '#a8d472']]), 23, '#5f8f40', 2);
  for (let i = 0; i < 160; i++) blob(c, R() * 720, 320 + R() * 960, 14 + R() * 30, 8 + R() * 14, R() < 0.5 ? '#c4e888' : '#6f9e4a', 0.16);
  // roads (soil): main road from the gate up to the plaza, branches to every plot
  const P = VILLAGE_PLOTS;
  const road = (pts: [number, number][], wdt: number) => {
    c.save(); c.lineJoin = 'round'; c.lineCap = 'round';
    c.beginPath(); c.moveTo(pts[0][0], pts[0][1]);
    for (let i = 1; i < pts.length - 1; i++) c.quadraticCurveTo(pts[i][0], pts[i][1], (pts[i][0] + pts[i + 1][0]) / 2, (pts[i][1] + pts[i + 1][1]) / 2);
    c.lineTo(pts[pts.length - 1][0], pts[pts.length - 1][1]);
    c.strokeStyle = '#7a5a34'; c.lineWidth = wdt + 6; c.stroke();
    c.strokeStyle = '#d9b27a'; c.lineWidth = wdt; c.stroke();
    c.strokeStyle = rgba('#f0d4a0', 0.7); c.lineWidth = wdt * 0.4; c.stroke();
    c.restore();
  };
  road([[360, 1280], [360, 1100], [356, 900], [362, 700], [360, 580]], 46);
  road([[360, 600], [250, 640], [150, 680]], 30);
  road([[360, 600], [470, 640], [580, 680]], 30);
  road([[356, 860], [260, 890], [180, 920]], 28);
  road([[362, 860], [460, 890], [550, 920]], 28);
  road([[330, 520], [250, 420], [170, 370]], 26);
  road([[390, 520], [470, 420], [550, 360]], 26);
  // plaza around the town hall (cobblestones)
  c.beginPath(); c.ellipse(360, 560, 170, 56, 0, 0, Math.PI * 2); c.fillStyle = '#7a5a34'; c.fill();
  c.beginPath(); c.ellipse(360, 558, 166, 52, 0, 0, Math.PI * 2); c.fillStyle = lin(c, 0, 506, 0, 610, [[0, '#e6d4b0'], [1, '#c8b08a']]); c.fill();
  c.save(); c.clip();
  for (let r = 0; r < 9; r++) for (let i = 0; i < 26; i++) {
    const x = 200 + i * 13 + (r % 2) * 6, y = 512 + r * 11;
    c.beginPath(); rrect(c, x, y, 11, 9, 3); c.fillStyle = rgba(R() < 0.5 ? '#ffffff' : '#7a5a34', 0.12); c.fill();
    c.strokeStyle = rgba('#7a5a34', 0.35); c.lineWidth = 1; c.stroke();
  }
  c.restore();
  // plots: soft grass clearings + a dark ring so buildings sit on something
  for (const id of Object.keys(P)) {
    const p = P[id];
    if (id === 'townHall') continue;
    c.beginPath(); c.ellipse(p.x, p.y - 2, 110 * p.s, 26 * p.s, 0, 0, Math.PI * 2); c.fillStyle = rgba('#5f8f40', 0.35); c.fill();
    c.beginPath(); c.ellipse(p.x, p.y - 4, 104 * p.s, 22 * p.s, 0, 0, Math.PI * 2); c.fillStyle = lin(c, 0, p.y - 26, 0, p.y + 20, [[0, '#b8e07c'], [1, '#94c460']]); c.fill();
  }
  // pond with lily pads on the right of the main road
  c.beginPath(); c.ellipse(470, 780, 66, 26, 0, 0, Math.PI * 2); c.fillStyle = '#5f8f40'; c.fill();
  c.beginPath(); c.ellipse(470, 778, 60, 22, 0, 0, Math.PI * 2); c.fillStyle = lin(c, 0, 756, 0, 800, [[0, '#9fdcff'], [1, '#5fa8d8']]); c.fill();
  c.beginPath(); c.ellipse(452, 770, 22, 4, 0, 0, Math.PI * 2); c.fillStyle = rgba('#ffffff', 0.5); c.fill();
  for (const [x, y] of [[492, 782], [440, 788], [500, 770]] as [number, number][]) { c.beginPath(); c.ellipse(x, y, 8, 4, 0, 0.3, Math.PI * 2 - 0.3); c.lineTo(x, y); c.fillStyle = '#6cb94a'; c.fill(); c.strokeStyle = INK; c.lineWidth = 1.2; c.stroke(); }
  flower(c, 494, 780, 1.3, '#ffd0e0');
  // carrot patch on the left of the main road
  for (let row = 0; row < 3; row++) {
    c.fillStyle = rgba('#9c6a40', 0.45); c.fillRect(196, 758 + row * 22, 120, 6);
    for (let x = 204; x < 312; x += 18) carrotTuft(c, x + (row % 2) * 8, 762 + row * 22, 1.1, 0);
  }
  // fountain on the plaza (in front of the town hall)
  // (kept small: the hall's steps are at y ≈ 548)
  // trees, bushes, flowers framing the map
  const trees: [number, number, number][] = [[18, 430, 1.5], [700, 440, 1.5], [20, 800, 1.6], [702, 820, 1.6], [30, 1060, 1.7], [690, 1070, 1.7], [270, 330, 1.0], [452, 318, 0.95], [290, 1000, 1.1], [440, 1010, 1.1]];
  trees.forEach(([x, y, s], i) => tree(c, x, y, s, 60 + i, { leaf: i % 2 ? '#5a9a3e' : '#4f8f38' }));
  for (const [x, y, s] of [[60, 470, 1.1], [660, 480, 1.1], [250, 700, 0.9], [470, 700, 0.9], [90, 1000, 1.0], [630, 1010, 1.0], [310, 470, 0.8], [420, 470, 0.8]] as [number, number, number][]) bush(c, x, y, s);
  for (let i = 0; i < 70; i++) {
    const x = R() * 720, y = 330 + R() * 950;
    if (Math.abs(x - 360) < 40) continue;
    if (R() < 0.5) smallClover(c, x, y, 1.3); else flower(c, x, y, 1.2, R() < 0.5 ? '#ffffff' : '#ffd0e0');
  }
  sunflower(c, 300, 640, 1.0, 50); sunflower(c, 420, 640, 1.0, 50);
  lantern(c, 322, 760, 0.8); lantern(c, 388, 980, 0.8);
  cottage(c, 60, 300, 0.9, '#c0784a'); mushroomHouse(c, 660, 290, 0.8, '#ff8a2a');
  // village fence across the south edge (the gate building sits in its middle)
  fence(c, -10, 250, 1110, 1.2); fence(c, 470, 730, 1110, 1.2);
  // fireflies
  for (let i = 0; i < 20; i++) { const x = R() * 720, y = 320 + R() * 900; glow(c, x, y, 6, '#fff3a0', 0.4); sparkle(c, x, y, 2, '#fffbe0', 0.8); }
  // gentle vignette
  c.fillStyle = lin(c, 0, 1100, 0, 1280, [[0, 'rgba(74,44,26,0)'], [1, 'rgba(74,44,26,0.35)']]); c.fillRect(0, 1100, 720, 180);
  c.restore();
}

function windmill(c: Ctx, x: number, gy: number, s: number): void {
  c.save(); c.globalAlpha = 0.85;
  c.beginPath(); c.moveTo(x - 10 * s, gy); c.lineTo(x - 6 * s, gy - 40 * s); c.lineTo(x + 6 * s, gy - 40 * s); c.lineTo(x + 10 * s, gy); c.closePath(); c.fillStyle = '#c8a8b8'; c.fill();
  c.beginPath(); c.moveTo(x - 9 * s, gy - 40 * s); c.lineTo(x, gy - 50 * s); c.lineTo(x + 9 * s, gy - 40 * s); c.closePath(); c.fillStyle = '#9a7a98'; c.fill();
  for (let i = 0; i < 4; i++) {
    const a = 0.4 + i * Math.PI / 2;
    c.beginPath(); c.moveTo(x, gy - 40 * s); c.lineTo(x + Math.cos(a) * 26 * s, gy - 40 * s + Math.sin(a) * 26 * s);
    c.strokeStyle = '#8a6a88'; c.lineWidth = 4 * s; c.stroke();
  }
  c.restore();
}
