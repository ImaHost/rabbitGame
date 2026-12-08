// Soft "watercolor sticker" painting kit for rig parts (prototype art style v4).
//  - one flat base wash, a single soft shade wash (light from the upper RIGHT = from the sunset over the
//    forest, so bunnies facing right are lit on their face side), a little pigment pooling at the edges,
//    a soft highlight bloom and a thin warm-brown outline (~1.5× a sticker sheet line so it reads small).
//  - every part is painted at RES× its rig size; the texture origin is the part's joint.
import Phaser from 'phaser';

export const RES = 2;
export const LINE = '#7d5a43';
export const OUT = 1.7;                 // v2 (rounder pass): thinner, softer, slightly broken outline

// shared bunny palette
export const FUR = '#f6ead6';
export const FUR_BACK = '#ecdcc4';      // far-side parts (far arm / foot / ear) sit a bit deeper
export const FUR_SHADE = '#e0c3a0';
export const FUR_LIGHT = '#fffaf0';
export const EAR_IN = '#f4c3bd';
export const BLUSH = '#f29a98';
export const EYE = '#4a3024';

export type Ctx = CanvasRenderingContext2D;

export interface PartArt {
  key: string;
  /** painted area in the art's own coordinates: [x0, y0, x1, y1] (rig px) */
  bounds: [number, number, number, number];
  /** joint (texture origin) in the art's coordinates */
  joint: [number, number];
  draw(c: Ctx): void;
}

const ORIGINS = new Map<string, [number, number]>();
export function partOrigin(key: string): [number, number] | undefined { return ORIGINS.get(key); }
export function setPartOrigin(key: string, ox: number, oy: number): void { ORIGINS.set(key, [ox, oy]); }

export function paintPart(art: PartArt): HTMLCanvasElement {
  const [x0, y0, x1, y1] = art.bounds;
  const cv = document.createElement('canvas');
  cv.width = Math.ceil((x1 - x0) * RES);
  cv.height = Math.ceil((y1 - y0) * RES);
  const c = cv.getContext('2d')!;
  c.scale(RES, RES);
  c.translate(-x0, -y0);
  c.lineJoin = 'round'; c.lineCap = 'round';
  art.draw(c);
  return cv;
}

/** Paints and registers a part texture (no-op when it exists). */
export function registerPart(scene: Phaser.Scene, art: PartArt): void {
  const [x0, y0, x1, y1] = art.bounds;
  ORIGINS.set(art.key, [(art.joint[0] - x0) / (x1 - x0), (art.joint[1] - y0) / (y1 - y0)]);
  if (scene.textures.exists(art.key)) return;
  scene.textures.addCanvas(art.key, paintPart(art));
}

// ---- color helpers -------------------------------------------------------------
function hex(c: string): [number, number, number] {
  const n = parseInt(c.replace('#', ''), 16);
  return [(n >> 16) & 255, (n >> 8) & 255, n & 255];
}
export function mix(a: string, b: string, t: number): string {
  const A = hex(a), B = hex(b);
  const f = (i: number) => Math.round(A[i] + (B[i] - A[i]) * t).toString(16).padStart(2, '0');
  return '#' + f(0) + f(1) + f(2);
}
export function rgba(c: string, a: number): string {
  const [r, g, b] = hex(c);
  return `rgba(${r},${g},${b},${a})`;
}
export function hexNum(c: string): number { return parseInt(c.replace('#', ''), 16); }

// ---- washes --------------------------------------------------------------------
export interface WashOpts {
  /** shade color (default: base darkened warm) */
  shade?: string;
  /** shade gradient from the lit point to the shaded point (rig px, art coords) */
  dir?: [number, number, number, number];
  shadeA?: number;
  /** soft highlight bloom [x, y, r] */
  light?: [number, number, number];
  lightA?: number;
  /** pigment pooling at the edges (0 = off) */
  edge?: number;
  /** outline width (0 = none); default OUT */
  lw?: number;
  line?: string;
}

/** Fill a path like a soft watercolor wash with a thin outline. */
export function wash(c: Ctx, path: Path2D, base: string, o: WashOpts = {}): void {
  const lw = o.lw ?? OUT;
  if (lw > 0) outline(c, path, lw, o.line ?? LINE);
  c.fillStyle = base;
  c.fill(path);
  c.save();
  c.clip(path);
  const shade = o.shade ?? mix(base, '#8a5a3c', 0.32);
  if (o.dir) {
    const [ax, ay, bx, by] = o.dir;
    const g = c.createLinearGradient(ax, ay, bx, by);
    g.addColorStop(0, rgba(shade, 0));
    g.addColorStop(0.55, rgba(shade, (o.shadeA ?? 0.55) * 0.35));
    g.addColorStop(1, rgba(shade, o.shadeA ?? 0.55));
    c.fillStyle = g;
    c.fillRect(Math.min(ax, bx) - 80, Math.min(ay, by) - 80, Math.abs(bx - ax) + 160, Math.abs(by - ay) + 160);
  }
  if ((o.edge ?? 0.22) > 0) {
    // pigment pools at the rim of a wash: a blurred stroke kept inside the clip
    c.filter = `blur(${1.1 * RES}px)`;
    c.strokeStyle = rgba(shade, o.edge ?? 0.22);
    c.lineWidth = 3.2;
    c.stroke(path);
    c.filter = 'none';
  }
  if (o.light) {
    const [lx, ly, lr] = o.light;
    const g = c.createRadialGradient(lx, ly, 0, lx, ly, lr);
    g.addColorStop(0, rgba('#ffffff', o.lightA ?? 0.5));
    g.addColorStop(1, rgba('#ffffff', 0));
    c.fillStyle = g;
    c.fillRect(lx - lr, ly - lr, lr * 2, lr * 2);
  }
  c.restore();
}

/** Soft hand-drawn outline: stroked BEHIND the fill at 2× width (so only the outer half shows and
 *  overlapping sub-paths merge into one silhouette), with tiny breaks and a lighter second pass. */
export function outline(c: Ctx, path: Path2D, lw = OUT, color = LINE): void {
  c.save();
  c.lineJoin = 'round'; c.lineCap = 'round';
  c.strokeStyle = rgba(color, 0.92);
  c.lineWidth = lw * 2;
  c.setLineDash([26, 0.9, 11, 0.6]);
  c.stroke(path);
  c.setLineDash([]);
  c.strokeStyle = rgba(color, 0.35);
  c.lineWidth = lw * 2.6;
  c.stroke(path);
  c.restore();
}

/** A soft, unoutlined blot (blush, belly patch, inner ear) — blurred edges. */
export function blot(c: Ctx, path: Path2D, color: string, alpha: number, blur = 0.8): void {
  c.save();
  c.filter = blur > 0 ? `blur(${blur * RES}px)` : 'none';
  c.globalAlpha = alpha;
  c.fillStyle = color;
  c.fill(path);
  c.restore();
}

export function ellipseP(x: number, y: number, rx: number, ry: number, rot = 0): Path2D {
  const p = new Path2D();
  p.ellipse(x, y, rx, ry, rot, 0, Math.PI * 2);
  return p;
}

/** Capsule (rounded limb) from (x0,y0) to (x1,y1), radius r0 at the start and r1 at the end. */
export function limbP(x0: number, y0: number, x1: number, y1: number, r0: number, r1: number): Path2D {
  const a = Math.atan2(y1 - y0, x1 - x0);
  const n = a + Math.PI / 2;
  const p = new Path2D();
  p.moveTo(x0 + Math.cos(n) * r0, y0 + Math.sin(n) * r0);
  p.lineTo(x1 + Math.cos(n) * r1, y1 + Math.sin(n) * r1);
  p.arc(x1, y1, r1, n, n - Math.PI, true);
  p.lineTo(x0 - Math.cos(n) * r0, y0 - Math.sin(n) * r0);
  p.arc(x0, y0, r0, n - Math.PI, n, true);
  p.closePath();
  return p;
}

/** Stroke a line in the outline color. */
export function ink(c: Ctx, draw: (c: Ctx) => void, lw = OUT * 0.75, color = LINE): void {
  c.save();
  c.beginPath();
  draw(c);
  c.strokeStyle = color; c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round';
  c.stroke();
  c.restore();
}

/** Deterministic tiny PRNG for paper grain. */
export function prng(seed: number): () => number {
  let s = seed >>> 0;
  return () => { s = (s + 0x6d2b79f5) >>> 0; let t = s; t = Math.imul(t ^ (t >>> 15), t | 1); t ^= t + Math.imul(t ^ (t >>> 7), t | 61); return ((t ^ (t >>> 14)) >>> 0) / 4294967296; };
}

/** Very light paper grain inside a path (keeps the wash from looking digital). */
export function grain(c: Ctx, path: Path2D, bounds: [number, number, number, number], seed: number, alpha = 0.05): void {
  const R = prng(seed);
  c.save(); c.clip(path);
  const [x0, y0, x1, y1] = bounds;
  const n = Math.round((x1 - x0) * (y1 - y0) * 0.12);
  for (let i = 0; i < n; i++) {
    c.fillStyle = R() < 0.5 ? `rgba(120,80,50,${alpha})` : `rgba(255,255,255,${alpha * 1.4})`;
    c.fillRect(x0 + R() * (x1 - x0), y0 + R() * (y1 - y0), 0.7, 0.7);
  }
  c.restore();
}
