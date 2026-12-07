// v3 storybook scenery props shared by the board, side columns, game backdrop and title screen.
// Every prop has a warm-brown ink outline, flat fills with a soft highlight, and is anchored at its
// ground point (x, groundY) with a scale s (1 ≈ the size used on the 92 px board).
import { type Ctx, P3, rng, mix, lin, rgba, rrect, glow, sparkle, drawClover } from './util';

export const INK = P3.ink;

function stroke(c: Ctx, lw: number, col: string = INK): void {
  c.strokeStyle = col; c.lineWidth = lw; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke();
}

/** Puffy blob made of overlapping circles; `pts` are [dx, dy, r]. Filled with outline (outline drawn first). */
export function puff(c: Ctx, x: number, y: number, pts: [number, number, number][], fill: string | CanvasGradient, line: string | null, lw: number): void {
  if (line) {
    c.beginPath();
    for (const [dx, dy, r] of pts) { c.moveTo(x + dx + r + lw / 2, y + dy); c.arc(x + dx, y + dy, r + lw / 2, 0, Math.PI * 2); }
    c.fillStyle = line; c.fill();
  }
  c.beginPath();
  for (const [dx, dy, r] of pts) { c.moveTo(x + dx + r, y + dy); c.arc(x + dx, y + dy, r, 0, Math.PI * 2); }
  c.fillStyle = fill; c.fill();
}

/** Round storybook tree. */
export function tree(c: Ctx, x: number, gy: number, s: number, seed: number, o: { leaf?: string; dark?: boolean; rim?: string; trunk?: string } = {}): void {
  const R = rng(seed);
  const leaf = o.leaf ?? (o.dark ? '#3e5a3a' : P3.leaf2);
  const trunk = o.trunk ?? (o.dark ? '#4a3226' : P3.wood2);
  const line = o.dark ? '#1c2018' : INK;
  const lw = 2.2 * s;
  const th = 40 * s, tw = 9 * s;
  // trunk with root flare
  c.beginPath();
  c.moveTo(x - tw / 2, gy - th); c.lineTo(x - tw / 2, gy - 6 * s); c.quadraticCurveTo(x - tw, gy, x - tw * 1.3, gy);
  c.lineTo(x + tw * 1.3, gy); c.quadraticCurveTo(x + tw, gy, x + tw / 2, gy - 6 * s); c.lineTo(x + tw / 2, gy - th); c.closePath();
  c.fillStyle = lin(c, x - tw, 0, x + tw, 0, [[0, mix(trunk, '#ffffff', 0.15)], [1, mix(trunk, '#000000', 0.3)]]); c.fill(); stroke(c, lw, line);
  // canopy
  const cy = gy - th - 24 * s;
  const pts: [number, number, number][] = [];
  const n = 6 + Math.floor(R() * 3);
  for (let i = 0; i < n; i++) {
    const a = (i / n) * Math.PI * 2 + R() * 0.5;
    pts.push([Math.cos(a) * 20 * s, Math.sin(a) * 15 * s, (15 + R() * 6) * s]);
  }
  pts.push([0, -4 * s, 22 * s]);
  puff(c, x, cy, pts, lin(c, 0, cy - 40 * s, 0, cy + 30 * s, [[0, mix(leaf, '#ffffff', o.dark ? 0.08 : 0.22)], [1, mix(leaf, '#000000', 0.25)]]), line, lw * 2);
  // highlight blobs (rim light)
  const rim = o.rim ?? (o.dark ? '#c88a5a' : P3.leaf0);
  c.save();
  c.globalAlpha = o.dark ? 0.35 : 0.6;
  puff(c, x - 8 * s, cy - 10 * s, [[-6 * s, -4 * s, 8 * s], [4 * s, -10 * s, 6 * s]], rim, null, 0);
  c.restore();
  if (!o.dark) {
    for (let i = 0; i < 4; i++) {
      c.beginPath(); c.arc(x + (R() - 0.5) * 34 * s, cy + (R() - 0.3) * 20 * s, 1.6 * s, 0, Math.PI * 2);
      c.fillStyle = rgba('#ffffff', 0.35); c.fill();
    }
  }
}

export function bush(c: Ctx, x: number, gy: number, s: number, col: string = P3.leaf1, dark = false): void {
  const line = dark ? '#1c2018' : INK;
  puff(c, x, gy - 8 * s, [[-10 * s, 2 * s, 9 * s], [0, -3 * s, 11 * s], [11 * s, 2 * s, 8.5 * s]],
    lin(c, 0, gy - 22 * s, 0, gy, [[0, mix(col, '#ffffff', 0.2)], [1, mix(col, '#000000', 0.25)]]), line, 2.2 * s);
  c.beginPath(); c.rect(x - 22 * s, gy, 44 * s, 4 * s); // flatten bottom
  if (!dark) { c.beginPath(); c.arc(x - 3 * s, gy - 14 * s, 3.5 * s, 0, Math.PI * 2); c.fillStyle = rgba('#ffffff', 0.25); c.fill(); }
}

/** Mushroom house: cream stem with round door/window, red/orange spotted cap. */
export function mushroomHouse(c: Ctx, x: number, gy: number, s: number, cap: string = '#e8505b', lit = true): void {
  const lw = 2.4 * s;
  // stem
  const sw = 26 * s, sh = 34 * s;
  c.beginPath(); c.moveTo(x - sw / 2, gy); c.quadraticCurveTo(x - sw / 2 - 3 * s, gy - sh * 0.6, x - sw / 2 + 2 * s, gy - sh);
  c.lineTo(x + sw / 2 - 2 * s, gy - sh); c.quadraticCurveTo(x + sw / 2 + 3 * s, gy - sh * 0.6, x + sw / 2, gy); c.closePath();
  c.fillStyle = lin(c, x - sw, 0, x + sw, 0, [[0, '#fff6e2'], [1, '#e6cfa6']]); c.fill(); stroke(c, lw);
  // door
  c.beginPath(); c.moveTo(x - 5 * s, gy); c.lineTo(x - 5 * s, gy - 10 * s); c.arc(x, gy - 10 * s, 5 * s, Math.PI, 0); c.lineTo(x + 5 * s, gy); c.closePath();
  c.fillStyle = P3.wood2; c.fill(); stroke(c, lw * 0.7);
  c.beginPath(); c.arc(x + 2.5 * s, gy - 6 * s, 0.9 * s, 0, Math.PI * 2); c.fillStyle = P3.honey1; c.fill();
  // window
  if (lit) glow(c, x + 7 * s, gy - 22 * s, 10 * s, '#ffd27a', 0.6);
  c.beginPath(); c.arc(x + 7 * s, gy - 22 * s, 3.8 * s, 0, Math.PI * 2); c.fillStyle = lit ? '#ffe08a' : '#8a6a4a'; c.fill(); stroke(c, lw * 0.6);
  // cap
  const cw = 32 * s, ch = 26 * s, cy = gy - sh + 4 * s;
  c.beginPath(); c.moveTo(x - cw, cy); c.bezierCurveTo(x - cw, cy - ch * 1.25, x + cw, cy - ch * 1.25, x + cw, cy);
  c.quadraticCurveTo(x, cy + 7 * s, x - cw, cy); c.closePath();
  c.fillStyle = lin(c, 0, cy - ch, 0, cy, [[0, mix(cap, '#ffffff', 0.25)], [1, mix(cap, '#000000', 0.15)]]); c.fill(); stroke(c, lw);
  // spots
  c.fillStyle = '#fff6e2';
  for (const [dx, dy, r] of [[-16, -8, 4.5], [2, -17, 5.5], [18, -7, 4], [-4, -6, 2.8]] as [number, number, number][]) {
    c.beginPath(); c.ellipse(x + dx * s, cy + dy * s, r * s, r * 0.8 * s, 0, 0, Math.PI * 2); c.fill();
  }
  c.beginPath(); c.ellipse(x - 12 * s, cy - 15 * s, 6 * s, 2.5 * s, -0.5, 0, Math.PI * 2); c.fillStyle = rgba('#ffffff', 0.4); c.fill();
  // chimney smoke-less little chimney
  c.beginPath(); rrect(c, x + 14 * s, cy - 26 * s, 6 * s, 9 * s, 1.5 * s); c.fillStyle = P3.wood1; c.fill(); stroke(c, lw * 0.7);
}

/** Small cottage with a thatched/tiled roof and lit round window. */
export function cottage(c: Ctx, x: number, gy: number, s: number, roof: string = P3.carrot2, wall: string = '#fff1d6', lit = true): void {
  const lw = 2.4 * s;
  const w = 46 * s, h = 30 * s;
  c.beginPath(); rrect(c, x - w / 2, gy - h, w, h, 3 * s);
  c.fillStyle = lin(c, 0, gy - h, 0, gy, [[0, wall], [1, mix(wall, '#c08a5a', 0.3)]]); c.fill(); stroke(c, lw);
  // timber
  c.beginPath(); c.moveTo(x - w / 2 + 2 * s, gy - h * 0.55); c.lineTo(x + w / 2 - 2 * s, gy - h * 0.55); stroke(c, lw * 0.6, rgba(INK, 0.6));
  // door
  c.beginPath(); c.moveTo(x - 6 * s, gy); c.lineTo(x - 6 * s, gy - 13 * s); c.arc(x, gy - 13 * s, 6 * s, Math.PI, 0); c.lineTo(x + 6 * s, gy); c.closePath();
  c.fillStyle = P3.wood2; c.fill(); stroke(c, lw * 0.7);
  // windows
  for (const dx of [-15, 15]) {
    if (lit) glow(c, x + dx * s, gy - 18 * s, 9 * s, '#ffd27a', 0.55);
    c.beginPath(); c.arc(x + dx * s, gy - 18 * s, 4.2 * s, 0, Math.PI * 2); c.fillStyle = lit ? '#ffe08a' : '#8a6a4a'; c.fill(); stroke(c, lw * 0.6);
  }
  // chimney
  c.beginPath(); rrect(c, x + 10 * s, gy - h - 22 * s, 7 * s, 14 * s, 1.5 * s); c.fillStyle = '#c08a6a'; c.fill(); stroke(c, lw * 0.7);
  // roof (rounded thatch)
  c.beginPath(); c.moveTo(x - w / 2 - 7 * s, gy - h + 3 * s);
  c.quadraticCurveTo(x - w * 0.25, gy - h - 26 * s, x, gy - h - 30 * s);
  c.quadraticCurveTo(x + w * 0.25, gy - h - 26 * s, x + w / 2 + 7 * s, gy - h + 3 * s);
  c.quadraticCurveTo(x, gy - h - 2 * s, x - w / 2 - 7 * s, gy - h + 3 * s); c.closePath();
  c.fillStyle = lin(c, 0, gy - h - 30 * s, 0, gy - h, [[0, mix(roof, '#ffffff', 0.25)], [1, mix(roof, '#000000', 0.15)]]); c.fill(); stroke(c, lw);
  c.save(); c.clip();
  for (let i = -3; i <= 3; i++) { c.beginPath(); c.moveTo(x + i * 8 * s, gy - h - 30 * s); c.lineTo(x + i * 11 * s, gy - h + 2 * s); stroke(c, lw * 0.45, rgba(INK, 0.3)); }
  c.restore();
}

export function sunflower(c: Ctx, x: number, gy: number, s: number, h = 46): void {
  const lw = 1.8 * s;
  const top = gy - h * s;
  c.beginPath(); c.moveTo(x, gy); c.quadraticCurveTo(x - 3 * s, gy - h * 0.5 * s, x, top); stroke(c, 5 * s); stroke(c, 2.6 * s, P3.leaf2);
  for (const sd of [-1, 1]) {
    c.save(); c.translate(x, gy - h * (sd > 0 ? 0.45 : 0.3) * s); c.rotate(sd * 0.7);
    c.beginPath(); c.ellipse(sd * 7 * s, 0, 8 * s, 3.6 * s, 0, 0, Math.PI * 2); c.fillStyle = P3.leaf1; c.fill(); stroke(c, lw);
    c.restore();
  }
  for (let i = 0; i < 12; i++) {
    const a = (i / 12) * Math.PI * 2;
    c.save(); c.translate(x + Math.cos(a) * 7 * s, top + Math.sin(a) * 7 * s); c.rotate(a);
    c.beginPath(); c.ellipse(3 * s, 0, 5.5 * s, 2.6 * s, 0, 0, Math.PI * 2); c.fillStyle = i % 2 ? '#ffd23a' : '#ffc21a'; c.fill(); stroke(c, lw * 0.8);
    c.restore();
  }
  c.beginPath(); c.arc(x, top, 6.5 * s, 0, Math.PI * 2); c.fillStyle = '#7a4a22'; c.fill(); stroke(c, lw);
  c.beginPath(); c.arc(x - 2 * s, top - 2 * s, 2 * s, 0, Math.PI * 2); c.fillStyle = rgba('#ffffff', 0.3); c.fill();
}

export function lantern(c: Ctx, x: number, gy: number, s: number, lit = true): void {
  const lw = 2.2 * s;
  const ph = 62 * s;
  c.beginPath(); rrect(c, x - 3.5 * s, gy - ph, 7 * s, ph, 2 * s); c.fillStyle = P3.wood1; c.fill(); stroke(c, lw);
  // arm
  c.beginPath(); c.moveTo(x, gy - ph + 4 * s); c.quadraticCurveTo(x + 10 * s, gy - ph - 2 * s, x + 16 * s, gy - ph + 4 * s); stroke(c, 4.5 * s); stroke(c, 2.2 * s, P3.wood1);
  const lx = x + 16 * s, ly = gy - ph + 18 * s;
  if (lit) glow(c, lx, ly, 26 * s, '#ffc860', 0.65);
  c.beginPath(); c.moveTo(lx, gy - ph + 4 * s); c.lineTo(lx, ly - 10 * s); stroke(c, 1.4 * s);
  c.beginPath(); rrect(c, lx - 6 * s, ly - 9 * s, 12 * s, 17 * s, 3.5 * s); c.fillStyle = lit ? '#ffe08a' : '#b89a6a'; c.fill(); stroke(c, lw);
  c.beginPath(); c.moveTo(lx - 8 * s, ly - 9 * s); c.lineTo(lx, ly - 15 * s); c.lineTo(lx + 8 * s, ly - 9 * s); c.closePath(); c.fillStyle = P3.wood3; c.fill(); stroke(c, lw);
  c.beginPath(); c.moveTo(lx, ly - 6 * s); c.lineTo(lx, ly + 6 * s); stroke(c, 1 * s, rgba(INK, 0.5));
  if (lit) sparkle(c, lx + 9 * s, ly - 10 * s, 3 * s, '#fff6c0', 0.9);
}

/** Wooden crate with carrots sticking out. */
export function carrotCrate(c: Ctx, x: number, gy: number, s: number): void {
  const lw = 2.2 * s;
  const w = 36 * s, h = 22 * s;
  // carrots behind the front board
  for (const [dx, a] of [[-9, -0.35], [0, 0.05], [9, 0.4]] as [number, number][]) {
    c.save(); c.translate(x + dx * s, gy - h + 2 * s); c.rotate(a);
    for (const la of [-0.4, 0, 0.4]) {
      c.save(); c.rotate(la);
      c.beginPath(); c.ellipse(0, -16 * s, 2.6 * s, 7 * s, 0, 0, Math.PI * 2); c.fillStyle = P3.leaf1; c.fill(); stroke(c, lw * 0.6);
      c.restore();
    }
    c.beginPath(); c.moveTo(-5 * s, -7 * s); c.quadraticCurveTo(0, -11 * s, 5 * s, -7 * s); c.lineTo(1 * s, 6 * s); c.lineTo(-1 * s, 6 * s); c.closePath();
    c.fillStyle = P3.carrot1; c.fill(); stroke(c, lw * 0.7);
    c.restore();
  }
  c.beginPath(); rrect(c, x - w / 2, gy - h, w, h, 2 * s); c.fillStyle = lin(c, 0, gy - h, 0, gy, [[0, P3.wood0], [1, P3.wood1]]); c.fill(); stroke(c, lw);
  c.beginPath(); c.moveTo(x - w / 2, gy - h / 2); c.lineTo(x + w / 2, gy - h / 2); stroke(c, lw * 0.6, rgba(INK, 0.6));
  c.beginPath(); c.moveTo(x - w / 2 + 3 * s, gy - 2 * s); c.lineTo(x + w / 2 - 3 * s, gy - h + 2 * s); stroke(c, lw * 0.6, rgba(INK, 0.45));
}

/** Leafy carrot top peeking out of the soil (orange shoulder visible). */
export function carrotTuft(c: Ctx, x: number, y: number, s: number, rot = 0): void {
  const lw = 1.5 * s;
  c.save(); c.translate(x, y); c.rotate(rot);
  // soil mound
  c.beginPath(); c.ellipse(0, 1.5 * s, 8 * s, 3.2 * s, 0, 0, Math.PI * 2); c.fillStyle = rgba(P3.soil2, 0.85); c.fill();
  for (const a of [-0.55, -0.15, 0.25, 0.6]) {
    c.save(); c.rotate(a);
    c.beginPath(); c.ellipse(0, -8 * s, 2.4 * s, 7 * s, 0, 0, Math.PI * 2); c.fillStyle = a > 0 ? P3.leaf1 : P3.leaf2; c.fill(); stroke(c, lw, '#24401a');
    c.restore();
  }
  c.beginPath(); c.ellipse(0, 0, 4.6 * s, 3 * s, 0, Math.PI, 0); c.lineTo(4.6 * s, 0.5 * s); c.lineTo(-4.6 * s, 0.5 * s); c.closePath();
  c.fillStyle = P3.carrot1; c.fill(); stroke(c, lw);
  c.restore();
}

/** Fluffy sunset cloud. */
export function cloud(c: Ctx, x: number, y: number, s: number, col = '#fff1e0', shade = '#f3b8a0', alpha = 1): void {
  c.save(); c.globalAlpha = alpha;
  const pts: [number, number, number][] = [[-34 * s, 4 * s, 14 * s], [-14 * s, -6 * s, 20 * s], [12 * s, -10 * s, 22 * s], [34 * s, 2 * s, 15 * s], [0, 6 * s, 16 * s]];
  puff(c, x, y + 4 * s, pts, shade, null, 0);
  puff(c, x, y, pts, lin(c, 0, y - 30 * s, 0, y + 20 * s, [[0, '#ffffff'], [1, col]]), null, 0);
  c.restore();
}

/** Picket fence between x0 and x1, ground at gy. */
export function fence(c: Ctx, x0: number, x1: number, gy: number, s: number, step = 18): void {
  const lw = 2 * s;
  const ph = 30 * s;
  for (const ry of [gy - ph * 0.72, gy - ph * 0.3]) {
    c.beginPath(); rrect(c, x0, ry - 3 * s, x1 - x0, 6 * s, 2 * s); c.fillStyle = P3.wood1; c.fill(); stroke(c, lw);
  }
  for (let x = x0 + step / 2; x < x1; x += step * s) {
    c.beginPath(); c.moveTo(x - 4 * s, gy); c.lineTo(x - 4 * s, gy - ph + 4 * s); c.lineTo(x, gy - ph); c.lineTo(x + 4 * s, gy - ph + 4 * s); c.lineTo(x + 4 * s, gy); c.closePath();
    c.fillStyle = lin(c, 0, gy - ph, 0, gy, [[0, '#f0c48c'], [1, P3.wood1]]); c.fill(); stroke(c, lw);
  }
}

export function flower(c: Ctx, x: number, y: number, s: number, col: string): void {
  for (let i = 0; i < 5; i++) {
    const a = (i / 5) * Math.PI * 2;
    c.beginPath(); c.arc(x + Math.cos(a) * 2.2 * s, y + Math.sin(a) * 2.2 * s, 1.8 * s, 0, Math.PI * 2); c.fillStyle = col; c.fill();
  }
  c.beginPath(); c.arc(x, y, 1.3 * s, 0, Math.PI * 2); c.fillStyle = '#ffd23a'; c.fill();
}

export function smallClover(c: Ctx, x: number, y: number, s: number): void {
  drawClover(c, x, y, 4 * s, 3, '#5aa83c', rgba('#24401a', 0.7), 0.6 * s);
}

/** Rolling hill band: filled shape from a wavy top edge down to `bottom`. */
export function hills(c: Ctx, w: number, baseY: number, amp: number, bottom: number, fill: string | CanvasGradient, seed: number, line?: string, lw = 2): void {
  const R = rng(seed);
  const n = 4 + Math.floor(R() * 3);
  const pts: number[] = [];
  for (let i = 0; i <= n; i++) pts.push(baseY - R() * amp);
  c.beginPath(); c.moveTo(-10, bottom); c.lineTo(-10, pts[0]);
  for (let i = 0; i < n; i++) {
    const xa = -10 + (i / n) * (w + 20), xb = -10 + ((i + 1) / n) * (w + 20);
    c.bezierCurveTo(xa + (xb - xa) * 0.4, pts[i] - amp * 0.3, xa + (xb - xa) * 0.6, pts[i + 1] - amp * 0.3, xb, pts[i + 1]);
  }
  c.lineTo(w + 10, bottom); c.closePath();
  c.fillStyle = fill; c.fill();
  if (line) { c.strokeStyle = line; c.lineWidth = lw; c.lineJoin = 'round'; c.stroke(); }
}
