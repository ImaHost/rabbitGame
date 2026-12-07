// 64×64 effect sprites on transparent backgrounds: bright cores + soft alpha glows,
// so they look right with normal or ADD blending. Directional ones point to +x (right)
// or, for the meteor, fall toward the lower-left; rotate in the UI as needed.
import { type Ctx, glow, sparkle, rgba, starPath } from './util';

export type FxKind = 'slash' | 'bolt' | 'frost' | 'meteor' | 'heal' | 'poison' | 'arrow' | 'orb';

function slash(c: Ctx): void {
  // bold crescent swoosh, thick in the middle and tapered at both ends
  const crescent = (rOut: number, rIn: number, dx: number, dy: number) => {
    c.beginPath();
    c.arc(30, 30, rOut, -Math.PI * 0.62, Math.PI * 0.42, false);
    c.arc(30 + dx, 30 + dy, rIn, Math.PI * 0.42, -Math.PI * 0.62, true);
    c.closePath();
  };
  c.save();
  c.translate(32, 32); c.rotate(-0.75); c.translate(-36, -30);
  glow(c, 40, 30, 26, '#ffc27a', 0.35);
  c.save();
  c.shadowColor = 'rgba(255,170,80,1)'; c.shadowBlur = 10;
  crescent(27, 25, -7, -1);
  const g = c.createLinearGradient(22, 2, 40, 60);
  g.addColorStop(0, 'rgba(255,190,110,0.15)'); g.addColorStop(0.5, 'rgba(255,215,150,0.95)'); g.addColorStop(1, 'rgba(255,170,90,0.2)');
  c.fillStyle = g; c.fill();
  c.restore();
  crescent(26, 25, -3.5, -0.5);
  c.fillStyle = 'rgba(255,255,255,0.95)'; c.fill();
  sparkle(c, 57, 30, 5.5, '#ffffff', 0.95);
  sparkle(c, 44, 8, 3, '#fff3d6', 0.8);
  c.restore();
}

function bolt(c: Ctx): void {
  glow(c, 32, 32, 30, '#fff38a', 0.45);
  const pts: [number, number][] = [[38, 2], [20, 30], [31, 31], [22, 62], [46, 26], [34, 26], [44, 2]];
  const path = () => { c.beginPath(); pts.forEach(([x, y], i) => (i ? c.lineTo(x, y) : c.moveTo(x, y))); c.closePath(); };
  c.save();
  c.shadowColor = 'rgba(255,230,90,1)'; c.shadowBlur = 10;
  path(); c.fillStyle = '#ffe14a'; c.fill();
  c.restore();
  path(); c.strokeStyle = 'rgba(255,200,40,0.9)'; c.lineWidth = 1.5; c.lineJoin = 'round'; c.stroke();
  // white core
  c.beginPath(); c.moveTo(38, 7); c.lineTo(25, 29); c.lineTo(33, 29.5); c.lineTo(27, 52); c.lineTo(41, 28); c.lineTo(32, 28); c.lineTo(40, 7); c.closePath();
  c.fillStyle = '#fffdf0'; c.fill();
  sparkle(c, 12, 18, 4, '#fffbd0', 0.9); sparkle(c, 52, 48, 3.4, '#fffbd0', 0.85);
}

function frost(c: Ctx): void {
  glow(c, 32, 32, 30, '#9fe6ff', 0.55);
  c.save();
  c.translate(32, 32);
  c.lineCap = 'round';
  for (let pass = 0; pass < 2; pass++) {
    c.strokeStyle = pass === 0 ? 'rgba(120,200,255,0.8)' : '#ffffff';
    c.lineWidth = pass === 0 ? 6 : 2.6;
    for (let i = 0; i < 6; i++) {
      c.save(); c.rotate((i * Math.PI) / 3);
      c.beginPath(); c.moveTo(0, 0); c.lineTo(0, -24);
      c.moveTo(0, -12); c.lineTo(-6, -18); c.moveTo(0, -12); c.lineTo(6, -18);
      c.moveTo(0, -19); c.lineTo(-4, -23); c.moveTo(0, -19); c.lineTo(4, -23);
      c.stroke(); c.restore();
    }
  }
  c.beginPath(); starPath(c, 0, 0, 6, 7, 3.5, 0);
  c.fillStyle = '#e8fbff'; c.fill();
  c.restore();
}

function meteor(c: Ctx): void {
  // tail from upper-right
  c.save();
  const tg = c.createLinearGradient(60, 4, 22, 42);
  tg.addColorStop(0, 'rgba(255,120,40,0)'); tg.addColorStop(0.6, 'rgba(255,150,50,0.6)'); tg.addColorStop(1, 'rgba(255,230,140,0.95)');
  c.fillStyle = tg;
  c.beginPath(); c.moveTo(62, 2); c.lineTo(32, 32); c.lineTo(14, 36); c.lineTo(28, 50); c.lineTo(32, 32); c.closePath();
  c.beginPath(); c.moveTo(63, 4); c.quadraticCurveTo(40, 22, 14, 38); c.lineTo(26, 50); c.quadraticCurveTo(44, 26, 63, 4); c.closePath(); c.fill();
  c.restore();
  glow(c, 22, 43, 22, '#ff9a3a', 0.7);
  c.beginPath(); c.arc(22, 43, 10, 0, Math.PI * 2);
  const g = c.createRadialGradient(20, 41, 1, 22, 43, 10);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.45, '#ffe28a'); g.addColorStop(1, '#ff7a2a');
  c.fillStyle = g; c.fill();
  // rock core hint
  c.fillStyle = 'rgba(120,50,30,0.45)';
  c.beginPath(); c.arc(24.5, 45.5, 4, 0, Math.PI * 2); c.fill();
  sparkle(c, 42, 30, 3, '#fff2c0', 0.9); sparkle(c, 50, 14, 2.4, '#fff2c0', 0.7);
}

function heal(c: Ctx): void {
  glow(c, 32, 32, 30, '#a8f07a', 0.55);
  const cross = (w: number) => { c.beginPath(); c.moveTo(32 - w, 14); c.lineTo(32 + w, 14); c.lineTo(32 + w, 32 - w); c.lineTo(50, 32 - w); c.lineTo(50, 32 + w); c.lineTo(32 + w, 32 + w); c.lineTo(32 + w, 50); c.lineTo(32 - w, 50); c.lineTo(32 - w, 32 + w); c.lineTo(14, 32 + w); c.lineTo(14, 32 - w); c.lineTo(32 - w, 32 - w); c.closePath(); };
  c.save(); c.shadowColor = 'rgba(140,230,90,1)'; c.shadowBlur = 8;
  cross(7); c.fillStyle = '#7ad85a'; c.fill();
  c.restore();
  cross(4); c.fillStyle = '#fbfff0'; c.fill();
  sparkle(c, 12, 12, 4.5, '#eaffef', 0.95); sparkle(c, 52, 50, 4, '#eaffef', 0.9); sparkle(c, 50, 14, 3, '#eaffef', 0.8);
}

function poison(c: Ctx): void {
  glow(c, 32, 36, 30, '#a6ff4a', 0.4);
  const bubbles: [number, number, number, string][] = [[26, 40, 11, '#8ee04a'], [42, 34, 8, '#b46aff'], [34, 22, 6, '#8ee04a'], [18, 24, 4.5, '#b46aff'], [46, 50, 5, '#8ee04a'], [14, 50, 3.4, '#b46aff']];
  for (const [x, y, r, col] of bubbles) {
    const g = c.createRadialGradient(x - r * 0.35, y - r * 0.35, r * 0.1, x, y, r);
    g.addColorStop(0, 'rgba(255,255,255,0.9)'); g.addColorStop(0.35, rgba(col, 0.85)); g.addColorStop(1, rgba(col, 0.25));
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = g; c.fill();
    c.strokeStyle = rgba(col, 0.9); c.lineWidth = 1.3; c.stroke();
  }
}

function arrow(c: Ctx): void {
  // points right (+x); motion trail on the left
  const tr = c.createLinearGradient(2, 0, 40, 0);
  tr.addColorStop(0, 'rgba(255,255,255,0)'); tr.addColorStop(1, 'rgba(255,255,255,0.5)');
  c.fillStyle = tr; c.beginPath(); c.moveTo(2, 30); c.lineTo(40, 29); c.lineTo(40, 35); c.lineTo(2, 34); c.closePath(); c.fill();
  c.lineCap = 'round';
  c.strokeStyle = '#3a2614'; c.lineWidth = 4; c.beginPath(); c.moveTo(14, 32); c.lineTo(50, 32); c.stroke();
  c.strokeStyle = '#c8a46a'; c.lineWidth = 2; c.beginPath(); c.moveTo(14, 32); c.lineTo(50, 32); c.stroke();
  // head
  c.beginPath(); c.moveTo(62, 32); c.lineTo(48, 25); c.lineTo(51, 32); c.lineTo(48, 39); c.closePath();
  c.fillStyle = '#fff6e2'; c.fill(); c.strokeStyle = '#4a2c1a'; c.lineWidth = 1.4; c.lineJoin = 'round'; c.stroke();
  // fletching
  for (const s of [-1, 1]) {
    c.beginPath(); c.moveTo(22, 32); c.lineTo(14, 32 + s * 7); c.lineTo(9, 32 + s * 7); c.lineTo(15, 32); c.closePath();
    c.fillStyle = '#8fd35a'; c.fill(); c.strokeStyle = '#2f6b2a'; c.lineWidth = 1; c.stroke();
  }
}

function orb(c: Ctx): void {
  glow(c, 32, 32, 31, '#ffd8a0', 0.65);
  const g = c.createRadialGradient(29, 29, 1, 32, 32, 14);
  g.addColorStop(0, '#ffffff'); g.addColorStop(0.5, 'rgba(255,244,224,0.95)'); g.addColorStop(1, 'rgba(255,200,140,0)');
  c.fillStyle = g; c.beginPath(); c.arc(32, 32, 14, 0, Math.PI * 2); c.fill();
  sparkle(c, 32, 32, 20, '#ffffff', 0.55);
}

export function drawFx(ctx: Ctx, kind: FxKind, size = 64): void {
  ctx.save();
  ctx.scale(size / 64, size / 64);
  switch (kind) {
    case 'slash': slash(ctx); break;
    case 'bolt': bolt(ctx); break;
    case 'frost': frost(ctx); break;
    case 'meteor': meteor(ctx); break;
    case 'heal': heal(ctx); break;
    case 'poison': poison(ctx); break;
    case 'arrow': arrow(ctx); break;
    case 'orb': orb(ctx); break;
  }
  ctx.restore();
}

// ---- v2 effect sprites (white on transparent, additive-friendly; tint in the UI) ----------------

export type Fx2Kind = 'ray' | 'ring' | 'spark' | 'glow';
export const FX2_SIZE: Record<Fx2Kind, number> = { ray: 256, ring: 128, spark: 32, glow: 128 };

/** fx_ray 256×256: 16 tapered light rays of uneven length/width around a soft core; alpha 0 at the edges. */
function rays(c: Ctx, n: number): void {
  const cx = n / 2, cy = n / 2, R = n / 2;
  let seed = 4321;
  const rnd = () => { seed = (seed * 16807) % 2147483647; return seed / 2147483647; };
  const count = 16;
  for (let i = 0; i < count; i++) {
    const a = (i / count) * Math.PI * 2 + (rnd() - 0.5) * 0.12;
    const long = i % 2 === 0;
    const len = R * (long ? 0.9 + rnd() * 0.08 : 0.55 + rnd() * 0.2);
    const half = (long ? 0.085 : 0.06) + rnd() * 0.03; // half-angle at the base (radians)
    const g = c.createRadialGradient(cx, cy, 0, cx, cy, len);
    const peak = long ? 0.75 : 0.5;
    g.addColorStop(0, `rgba(255,255,255,${peak})`); g.addColorStop(0.35, `rgba(255,255,255,${peak * 0.55})`);
    g.addColorStop(0.75, `rgba(255,255,255,${peak * 0.15})`); g.addColorStop(1, 'rgba(255,255,255,0)');
    c.fillStyle = g;
    c.beginPath(); c.moveTo(cx, cy);
    c.lineTo(cx + Math.cos(a - half) * len, cy + Math.sin(a - half) * len);
    c.quadraticCurveTo(cx + Math.cos(a) * len * 1.04, cy + Math.sin(a) * len * 1.04, cx + Math.cos(a + half) * len, cy + Math.sin(a + half) * len);
    c.closePath(); c.fill();
  }
  const core = c.createRadialGradient(cx, cy, 0, cx, cy, R * 0.4);
  core.addColorStop(0, 'rgba(255,255,255,0.9)'); core.addColorStop(0.3, 'rgba(255,255,255,0.35)'); core.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = core; c.beginPath(); c.arc(cx, cy, R * 0.4, 0, Math.PI * 2); c.fill();
}

/** fx_ring 128×128: shockwave ring — bright thin rim at r≈54 with a soft trailing inner falloff. */
function ring(c: Ctx, n: number): void {
  const cx = n / 2, R = n / 2;
  const g = c.createRadialGradient(cx, cx, 0, cx, cx, R);
  g.addColorStop(0, 'rgba(255,255,255,0)');
  g.addColorStop(0.5, 'rgba(255,255,255,0.04)');
  g.addColorStop(0.72, 'rgba(255,255,255,0.22)');
  g.addColorStop(0.82, 'rgba(255,255,255,0.75)');
  g.addColorStop(0.85, 'rgba(255,255,255,1)');
  g.addColorStop(0.88, 'rgba(255,255,255,0.7)');
  g.addColorStop(0.94, 'rgba(255,255,255,0.15)');
  g.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = g; c.fillRect(0, 0, n, n);
}

/** fx_spark 32×32: crisp 4-point star with a soft halo. */
function spark(c: Ctx, n: number): void {
  const m = n / 2;
  const h = c.createRadialGradient(m, m, 0, m, m, m);
  h.addColorStop(0, 'rgba(255,255,255,0.7)'); h.addColorStop(0.3, 'rgba(255,255,255,0.18)'); h.addColorStop(1, 'rgba(255,255,255,0)');
  c.fillStyle = h; c.fillRect(0, 0, n, n);
  sparkle(c, m, m, m * 0.94, '#ffffff', 0.95);
  c.save(); c.translate(m, m); c.rotate(Math.PI / 4); sparkle(c, 0, 0, m * 0.42, '#ffffff', 0.6); c.restore();
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(m, m, n * 0.06, 0, Math.PI * 2); c.fill();
}

/** fx_glow 128×128: smooth radial falloff (gaussian-like), alpha 0 at the rim. */
function softGlow(c: Ctx, n: number): void {
  const m = n / 2;
  const g = c.createRadialGradient(m, m, 0, m, m, m);
  for (let i = 0; i <= 10; i++) { const t = i / 10; g.addColorStop(t, `rgba(255,255,255,${Math.exp(-t * t * 4.5) * (1 - t)})`); }
  c.fillStyle = g; c.fillRect(0, 0, n, n);
}

export function drawFx2(ctx: Ctx, kind: Fx2Kind, size = FX2_SIZE[kind]): void {
  ctx.save();
  switch (kind) {
    case 'ray': rays(ctx, size); break;
    case 'ring': ring(ctx, size); break;
    case 'spark': spark(ctx, size); break;
    case 'glow': softGlow(ctx, size); break;
  }
  ctx.restore();
}
