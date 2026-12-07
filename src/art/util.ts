// Small, dependency-free helpers shared by every procedural art module.
// Pure Canvas 2D: nothing here knows about Phaser.

export type Ctx = CanvasRenderingContext2D;

// ---- color ---------------------------------------------------------------------

export function hexToRgb(hex: string): [number, number, number] {
  let h = hex.trim().replace('#', '');
  if (h.length === 3) h = h.split('').map(c => c + c).join('');
  const n = parseInt(h.slice(0, 6), 16);
  if (Number.isNaN(n)) return [255, 0, 255];
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}

export function rgbToHex(r: number, g: number, b: number): string {
  const c = (v: number) => Math.max(0, Math.min(255, Math.round(v))).toString(16).padStart(2, '0');
  return '#' + c(r) + c(g) + c(b);
}

/** Phaser-style 0xRRGGBB number → css hex. */
export function numToHex(n: number): string {
  return '#' + (n & 0xffffff).toString(16).padStart(6, '0');
}

/** Linear blend a→b (t=0 → a, t=1 → b). */
export function mix(a: string, b: string, t: number): string {
  const A = hexToRgb(a), B = hexToRgb(b);
  return rgbToHex(A[0] + (B[0] - A[0]) * t, A[1] + (B[1] - A[1]) * t, A[2] + (B[2] - A[2]) * t);
}

export function rgba(c: string, a: number): string {
  const [r, g, b] = hexToRgb(c);
  return `rgba(${r},${g},${b},${a})`;
}

/** Perceived luminance 0..1. */
export function luma(c: string): number {
  const [r, g, b] = hexToRgb(c);
  return (0.299 * r + 0.587 * g + 0.114 * b) / 255;
}

const INK = '#2a1530';     // warm plum ink: anime line color base (never pure black)
const SHADE = '#3d2a5c';   // cool violet used for cel shadows

/** Outline color for a fill: a much darker, slightly plum version of it. */
export function lineOf(c: string, k = 0.62): string { return mix(c, INK, k); }
/** Cel shadow tone for a fill. */
export function shadowOf(c: string, k = 0.26): string { return mix(c, SHADE, k); }
/** Highlight tone for a fill. */
export function lightOf(c: string, k = 0.38): string { return mix(c, '#ffffff', k); }
export function darken(c: string, k: number): string { return mix(c, '#000000', k); }
export function lighten(c: string, k: number): string { return mix(c, '#ffffff', k); }

// ---- canvas / paths ------------------------------------------------------------

export function makeCanvas(w: number, h: number): HTMLCanvasElement {
  const c = document.createElement('canvas');
  c.width = Math.max(1, Math.ceil(w));
  c.height = Math.max(1, Math.ceil(h));
  return c;
}

export function rrect(ctx: Ctx, x: number, y: number, w: number, h: number, r: number): void {
  const rr = Math.max(0, Math.min(r, w / 2, h / 2));
  ctx.moveTo(x + rr, y);
  ctx.lineTo(x + w - rr, y);
  ctx.arcTo(x + w, y, x + w, y + rr, rr);
  ctx.lineTo(x + w, y + h - rr);
  ctx.arcTo(x + w, y + h, x + w - rr, y + h, rr);
  ctx.lineTo(x + rr, y + h);
  ctx.arcTo(x, y + h, x, y + h - rr, rr);
  ctx.lineTo(x, y + rr);
  ctx.arcTo(x, y, x + rr, y, rr);
  ctx.closePath();
}

export function ellipsePath(ctx: Ctx, x: number, y: number, rx: number, ry: number, rot = 0): void {
  ctx.moveTo(x + rx * Math.cos(rot), y + rx * Math.sin(rot));
  ctx.ellipse(x, y, Math.max(0.01, rx), Math.max(0.01, ry), rot, 0, Math.PI * 2);
}

export function starPath(ctx: Ctx, cx: number, cy: number, spikes: number, outer: number, inner: number, rot = -Math.PI / 2): void {
  for (let i = 0; i < spikes * 2; i++) {
    const r = i % 2 === 0 ? outer : inner;
    const a = rot + (i * Math.PI) / spikes;
    const x = cx + Math.cos(a) * r, y = cy + Math.sin(a) * r;
    if (i === 0) ctx.moveTo(x, y); else ctx.lineTo(x, y);
  }
  ctx.closePath();
}

/** Fill the current path, then stroke it (stroke drawn on top). */
export function fillStroke(ctx: Ctx, fill: string | CanvasGradient | CanvasPattern, stroke?: string, lw = 1.5): void {
  ctx.fillStyle = fill;
  ctx.fill();
  if (stroke) {
    ctx.strokeStyle = stroke;
    ctx.lineWidth = lw;
    ctx.lineJoin = 'round';
    ctx.lineCap = 'round';
    ctx.stroke();
  }
}

/** Build a path with `path`, clip to it, run `draw`, restore. */
export function clipTo(ctx: Ctx, path: () => void, draw: () => void): void {
  ctx.save();
  ctx.beginPath();
  path();
  ctx.clip();
  draw();
  ctx.restore();
}

/** Outlined capsule stroke along a polyline (limbs, poles, tails). */
export function capsule(ctx: Ctx, pts: [number, number][], width: number, fill: string, line: string, lw = 1.5): void {
  ctx.save();
  ctx.lineCap = 'round';
  ctx.lineJoin = 'round';
  const trace = () => {
    ctx.beginPath();
    ctx.moveTo(pts[0][0], pts[0][1]);
    if (pts.length === 3) ctx.quadraticCurveTo(pts[1][0], pts[1][1], pts[2][0], pts[2][1]);
    else for (let i = 1; i < pts.length; i++) ctx.lineTo(pts[i][0], pts[i][1]);
  };
  trace();
  ctx.strokeStyle = line; ctx.lineWidth = width + lw * 2; ctx.stroke();
  trace();
  ctx.strokeStyle = fill; ctx.lineWidth = width; ctx.stroke();
  ctx.restore();
}

/** Soft radial glow (additive-looking) centered at x,y. */
export function glow(ctx: Ctx, x: number, y: number, r: number, color: string, alpha = 0.6): void {
  const g = ctx.createRadialGradient(x, y, 0, x, y, r);
  g.addColorStop(0, rgba(color, alpha));
  g.addColorStop(0.45, rgba(color, alpha * 0.4));
  g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g;
  ctx.beginPath();
  ctx.arc(x, y, r, 0, Math.PI * 2);
  ctx.fill();
}

/** Four-point twinkle sparkle. */
export function sparkle(ctx: Ctx, x: number, y: number, r: number, color = '#ffffff', alpha = 1): void {
  ctx.save();
  ctx.globalAlpha *= alpha;
  ctx.fillStyle = color;
  ctx.beginPath();
  ctx.moveTo(x, y - r);
  ctx.quadraticCurveTo(x + r * 0.16, y - r * 0.16, x + r, y);
  ctx.quadraticCurveTo(x + r * 0.16, y + r * 0.16, x, y + r);
  ctx.quadraticCurveTo(x - r * 0.16, y + r * 0.16, x - r, y);
  ctx.quadraticCurveTo(x - r * 0.16, y - r * 0.16, x, y - r);
  ctx.fill();
  ctx.restore();
}

/**
 * Draw `src` behind itself as a solid-color silhouette offset in a ring: a clean
 * sticker-style outer outline. Only fairly opaque pixels count as silhouette, so soft
 * glows (halo, crystal, coin) don't turn into dark smudges. Returns a new canvas.
 */
export function outlined(src: HTMLCanvasElement, color: string, px: number, alpha = 1): HTMLCanvasElement {
  const w = src.width, h = src.height;
  const out = makeCanvas(w, h);
  const o = out.getContext('2d')!;
  const sil = makeCanvas(w, h);
  const s = sil.getContext('2d')!;
  const data = src.getContext('2d')!.getImageData(0, 0, w, h);
  const d = data.data;
  const [r, g, b] = hexToRgb(color);
  for (let i = 0; i < d.length; i += 4) {
    const a = d[i + 3];
    const k = a <= 110 ? 0 : a >= 210 ? 255 : ((a - 110) * 255) / 100;
    d[i] = r; d[i + 1] = g; d[i + 2] = b; d[i + 3] = k;
  }
  s.putImageData(data, 0, 0);
  o.globalAlpha = alpha;
  const steps = 12;
  for (let i = 0; i < steps; i++) {
    const ang = (i / steps) * Math.PI * 2;
    o.drawImage(sil, Math.cos(ang) * px, Math.sin(ang) * px);
  }
  o.globalAlpha = 1;
  o.drawImage(src, 0, 0);
  return out;
}

/** Deterministic PRNG (mulberry32) so procedural textures are identical every boot. */
export function rng(seed: number): () => number {
  let a = seed >>> 0;
  return () => {
    a = (a + 0x6d2b79f5) >>> 0;
    let t = a;
    t = Math.imul(t ^ (t >>> 15), t | 1);
    t ^= t + Math.imul(t ^ (t >>> 7), t | 61);
    return ((t ^ (t >>> 14)) >>> 0) / 4294967296;
  };
}

// ---- v2 dark fantasy helpers ------------------------------------------------------

/** Dark fantasy palette (SPEC v2). */
export const PAL = {
  night0: '#0b0d16', night1: '#141a2b', panel: '#171d30', panel2: '#1e2640',
  gold: '#c9a24a', goldLight: '#f3dc8e', goldMid: '#a8823a', goldDark: '#6e5020', goldInk: '#1e1406',
  crimson: '#c2364a', crimsonDark: '#5a1222', violet: '#6f63ff', violetLight: '#b1a9ff',
  ivory: '#ece6d6', dim: '#8f8aa3', ember: '#ff8a3c', ink: '#05060b',
} as const;

/** Rectangle with cut (chamfered) corners. */
export function chamfer(ctx: Ctx, x: number, y: number, w: number, h: number, k: number): void {
  const kk = Math.max(0, Math.min(k, w / 2, h / 2));
  ctx.moveTo(x + kk, y);
  ctx.lineTo(x + w - kk, y);
  ctx.lineTo(x + w, y + kk);
  ctx.lineTo(x + w, y + h - kk);
  ctx.lineTo(x + w - kk, y + h);
  ctx.lineTo(x + kk, y + h);
  ctx.lineTo(x, y + h - kk);
  ctx.lineTo(x, y + kk);
  ctx.closePath();
}

/** Linear gradient from (x0,y0) to (x1,y1) with [offset, color] stops. */
export function lin(ctx: Ctx, x0: number, y0: number, x1: number, y1: number, stops: [number, string][]): CanvasGradient {
  const g = ctx.createLinearGradient(x0, y0, x1, y1);
  for (const [o, c] of stops) g.addColorStop(o, c);
  return g;
}

/** Polished gold metal: light top, darker bottom, with a bright band. */
export function goldGrad(ctx: Ctx, y0: number, y1: number, k = 1): CanvasGradient {
  return lin(ctx, 0, y0, 0, y1, [
    [0, mix('#fff4c8', '#c9a24a', 1 - k)], [0.22, mix('#f0d488', '#a8823a', 1 - k)], [0.5, mix('#c9a24a', '#7a5c26', 1 - k)],
    [0.56, mix('#b08636', '#5e4418', 1 - k)], [1, mix('#7a5a22', '#3e2c10', 1 - k)],
  ]);
}

/** Sprinkle 1px grain (light and dark) over a rect. */
export function grain(ctx: Ctx, x: number, y: number, w: number, h: number, n: number, seed: number, alpha = 0.05): void {
  const R = rng(seed);
  for (let i = 0; i < n; i++) {
    const light = R() < 0.5;
    ctx.fillStyle = light ? `rgba(255,255,255,${alpha * R()})` : `rgba(0,0,0,${alpha * 1.6 * R()})`;
    ctx.fillRect(x + R() * w, y + R() * h, 1, 1);
  }
}

/** Soft blob (radial gradient) for mottling, fog and light pools. */
export function blob(ctx: Ctx, x: number, y: number, rx: number, ry: number, color: string, alpha: number): void {
  ctx.save();
  ctx.translate(x, y); ctx.scale(1, ry / rx);
  const g = ctx.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, rgba(color, alpha)); g.addColorStop(1, rgba(color, 0));
  ctx.fillStyle = g; ctx.beginPath(); ctx.arc(0, 0, rx, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

/** Small faceted gem (rhombus or marquise), colored, with a glint. */
export function gemShape(ctx: Ctx, x: number, y: number, rx: number, ry: number, col: string, outline = '#120c06'): void {
  ctx.save();
  ctx.beginPath();
  ctx.moveTo(x - rx, y); ctx.quadraticCurveTo(x - rx * 0.35, y - ry * 1.05, x, y - ry); ctx.quadraticCurveTo(x + rx * 0.35, y - ry * 1.05, x + rx, y);
  ctx.quadraticCurveTo(x + rx * 0.35, y + ry * 1.05, x, y + ry); ctx.quadraticCurveTo(x - rx * 0.35, y + ry * 1.05, x - rx, y); ctx.closePath();
  ctx.fillStyle = lin(ctx, x, y - ry, x, y + ry, [[0, mix(col, '#ffffff', 0.55)], [0.45, col], [1, mix(col, '#000000', 0.55)]]);
  ctx.fill();
  ctx.strokeStyle = outline; ctx.lineWidth = 1; ctx.stroke();
  // facet: table + crown lines
  ctx.beginPath(); ctx.moveTo(x - rx * 0.5, y); ctx.lineTo(x, y - ry * 0.55); ctx.lineTo(x + rx * 0.5, y); ctx.lineTo(x, y + ry * 0.55); ctx.closePath();
  ctx.fillStyle = rgba(mix(col, '#ffffff', 0.35), 0.55); ctx.fill();
  ctx.strokeStyle = rgba('#ffffff', 0.35); ctx.lineWidth = 0.6; ctx.stroke();
  ctx.fillStyle = 'rgba(255,255,255,0.9)';
  ctx.beginPath(); ctx.ellipse(x - rx * 0.32, y - ry * 0.4, Math.max(0.6, rx * 0.16), Math.max(0.5, ry * 0.16), -0.5, 0, Math.PI * 2); ctx.fill();
  ctx.restore();
}

// ---- v3 warm storybook helpers ------------------------------------------------------

/** v3 warm storybook palette ("토끼 마을 수비대"). See NOTES-art.md "v3 palette". */
export const P3 = {
  ink: '#4a2c1a', inkDeep: '#3a2214', cream: '#fff6e2',
  parch0: '#fff4dc', parch1: '#f6e6c4', parch2: '#ecd3a4', parch3: '#d9b884',
  wood0: '#d9a066', wood1: '#b87a44', wood2: '#8a5530', wood3: '#5c3519',
  leaf0: '#9bd86a', leaf1: '#6cb94a', leaf2: '#4a9236', leaf3: '#2f6b2a',
  carrot0: '#ffb35c', carrot1: '#ff8a2a', carrot2: '#e0691a', carrot3: '#a5440f',
  honey0: '#ffe08a', honey1: '#ffc94a', honey2: '#e9a227', honey3: '#9a6510',
  sky0: '#ffd7a0', sky1: '#ffab7a', sky2: '#f08a8a', sky3: '#b98ac9', skyDay: '#8fd3ff',
  berry: '#e8505b', berryDark: '#a32a3a',
  forest0: '#3d4a3a', forest1: '#2c3530', forest2: '#22282a', rim: '#ffb47a',
  grass0: '#b4de7c', grass1: '#a8d872', grass2: '#8cc65a', grass3: '#6faa45',
  soil0: '#d29c68', soil1: '#c08a5a', soil2: '#9c6a40',
} as const;

/** Wood plank gradient (vertical), light top edge. */
export function woodGrad(ctx: Ctx, y0: number, y1: number, base: string = P3.wood1): CanvasGradient {
  return lin(ctx, 0, y0, 0, y1, [[0, mix(base, '#ffffff', 0.28)], [0.12, mix(base, '#ffe0b0', 0.12)], [0.55, base], [1, mix(base, '#3a2214', 0.35)]]);
}

/** Draw horizontal wood grain lines inside a rect (call while clipped). */
export function woodGrain(ctx: Ctx, x: number, y: number, w: number, h: number, seed: number, col: string = P3.wood3, alpha = 0.22): void {
  const R = rng(seed);
  ctx.save();
  ctx.lineCap = 'round';
  const n = Math.max(2, Math.round(h / 6));
  for (let i = 0; i < n; i++) {
    const yy = y + (i + 0.5) * (h / n) + (R() - 0.5) * 2;
    ctx.beginPath();
    let px = x - 4;
    ctx.moveTo(px, yy);
    while (px < x + w + 4) {
      const step = 14 + R() * 26;
      ctx.quadraticCurveTo(px + step / 2, yy + (R() - 0.5) * 2.4, px + step, yy + (R() - 0.5) * 1.2);
      px += step;
    }
    ctx.strokeStyle = rgba(col, alpha * (0.5 + R() * 0.6)); ctx.lineWidth = 0.8 + R() * 0.8; ctx.stroke();
  }
  // a knot or two
  if (w * h > 1800) {
    for (let k = 0; k < Math.round(w * h / 9000) + (R() < 0.5 ? 1 : 0); k++) {
      const kx = x + 8 + R() * (w - 16), ky = y + 4 + R() * (h - 8);
      ctx.beginPath(); ctx.ellipse(kx, ky, 3 + R() * 3, 1.4 + R(), 0, 0, Math.PI * 2);
      ctx.strokeStyle = rgba(col, alpha * 1.4); ctx.lineWidth = 1; ctx.stroke();
    }
  }
  ctx.restore();
}

/** Build a Path2D clover (3 or 4 leaves), with an optional little stem. */
export function cloverPath2D(x: number, y: number, r: number, leaves: 3 | 4 = 3, rot = 0, stem = true): Path2D {
  const p = new Path2D();
  for (let i = 0; i < leaves; i++) {
    const a = rot + (i * Math.PI * 2) / leaves + (leaves === 4 ? Math.PI / 4 : 0);
    const ca = Math.cos(a), sa = Math.sin(a);
    const T = (px: number, py: number): [number, number] => [x + px * ca - py * sa, y + px * sa + py * ca];
    const L = r, w = L * 0.62;
    p.moveTo(...T(0, 0));
    p.bezierCurveTo(...T(-w * 0.55, -L * 0.12), ...T(-w, -L * 0.55), ...T(-w * 0.62, -L * 0.88));
    p.bezierCurveTo(...T(-w * 0.3, -L * 1.08), ...T(-w * 0.02, -L * 0.98), ...T(0, -L * 0.78));
    p.bezierCurveTo(...T(w * 0.02, -L * 0.98), ...T(w * 0.3, -L * 1.08), ...T(w * 0.62, -L * 0.88));
    p.bezierCurveTo(...T(w, -L * 0.55), ...T(w * 0.55, -L * 0.12), ...T(0, 0));
    p.closePath();
  }
  if (stem) {
    const a = rot + Math.PI / 2 + 0.35;
    const sx = x + Math.cos(a) * r * 0.95, sy = y + Math.sin(a) * r * 0.95;
    p.moveTo(x - r * 0.07, y);
    p.quadraticCurveTo(x + (sx - x) * 0.5 + r * 0.12, y + (sy - y) * 0.5, sx, sy);
    p.lineTo(sx + r * 0.1, sy - r * 0.04);
    p.quadraticCurveTo(x + (sx - x) * 0.5 + r * 0.24, y + (sy - y) * 0.5, x + r * 0.07, y);
    p.closePath();
  }
  return p;
}

/** Filled clover with outline and leaf highlight. */
export function drawClover(ctx: Ctx, x: number, y: number, r: number, leaves: 3 | 4, fill: string, line: string, lw = 1.5, rot = 0): void {
  const p = cloverPath2D(x, y, r, leaves, rot);
  ctx.save();
  ctx.lineJoin = 'round';
  ctx.strokeStyle = line; ctx.lineWidth = lw * 2; ctx.stroke(p);
  ctx.fillStyle = lin(ctx, x, y - r, x, y + r, [[0, mix(fill, '#ffffff', 0.35)], [0.55, fill], [1, mix(fill, '#000000', 0.25)]]);
  ctx.fill(p);
  // center vein dots
  ctx.fillStyle = rgba('#ffffff', 0.35);
  for (let i = 0; i < leaves; i++) {
    const a = rot + (i * Math.PI * 2) / leaves + (leaves === 4 ? Math.PI / 4 : 0) - Math.PI / 2;
    ctx.beginPath(); ctx.ellipse(x + Math.cos(a) * r * 0.55, y + Math.sin(a) * r * 0.55, r * 0.12, r * 0.07, a + Math.PI / 2, 0, Math.PI * 2); ctx.fill();
  }
  ctx.restore();
}

/** Heart path centered at (x,y) of width ~2r. */
export function heartPath(ctx: Ctx, x: number, y: number, r: number): void {
  ctx.moveTo(x, y + r * 0.95);
  ctx.bezierCurveTo(x - r * 1.35, y + r * 0.05, x - r * 1.05, y - r * 1.05, x, y - r * 0.4);
  ctx.bezierCurveTo(x + r * 1.05, y - r * 1.05, x + r * 1.35, y + r * 0.05, x, y + r * 0.95);
  ctx.closePath();
}
