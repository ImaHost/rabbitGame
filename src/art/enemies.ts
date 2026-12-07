// v3 "토끼 마을 수비대": the rabbits' natural enemies, 112×112, centered, walking DOWN toward the
// viewer (front / 3/4-front view). Storybook villains: slightly menacing but cute, same dark-brown
// sticker outline and cel shading as the bunnies (chibi.ts).
import type { EnemyDef, EnemyLook } from '../game/types';
import { type Ctx, mix, rgba, luma, makeCanvas, clipTo, capsule, glow, sparkle, outlined, rrect, starPath } from './util';

export type EnemyArtDef = Pick<EnemyDef, 'look'> & Partial<Pick<EnemyDef, 'id' | 'boss'>>;

const TAU = Math.PI * 2;
const INK = '#3b2417';
type Pt = [number, number];

interface Tone { base: string; shade: string; deep: string; light: string; line: string; }
function tone(c: string): Tone {
  const dark = luma(c) < 0.3;
  return {
    base: c,
    shade: dark ? mix(c, '#000000', 0.32) : mix(c, '#7a4a6a', 0.26),
    deep: dark ? mix(c, '#000000', 0.55) : mix(c, '#4a2a40', 0.48),
    light: dark ? mix(c, '#d8d0ff', 0.3) : mix(c, '#fffaf0', 0.5),
    line: dark ? mix(c, '#000000', 0.6) : mix(c, INK, 0.72),
  };
}
const STEEL = tone('#9aa6b6');
const GOLD = tone('#f0c24a');

function cel(c: Ctx, path: () => void, t: Tone, o: { dx?: number; dy?: number; lw?: number; hi?: [number, number, number, number]; fill?: string | CanvasGradient } = {}): void {
  const dx = o.dx ?? 1.8, dy = o.dy ?? 2.2;
  c.beginPath(); path(); c.fillStyle = t.shade; c.fill();
  c.save();
  c.beginPath(); path(); c.clip();
  c.save(); c.translate(-dx, -dy); c.beginPath(); path(); c.fillStyle = o.fill ?? t.base; c.fill(); c.restore();
  if (o.hi) { const [x, y, rx, ry] = o.hi; c.fillStyle = rgba(t.light, 0.7); c.beginPath(); c.ellipse(x, y, rx, ry, -0.3, 0, TAU); c.fill(); }
  c.restore();
  const lw = o.lw ?? 1.2;
  if (lw > 0) { c.beginPath(); path(); c.strokeStyle = t.line; c.lineWidth = lw; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
}
function flat(c: Ctx, path: () => void, fill: string | CanvasGradient, lineCol?: string, lw = 1): void {
  c.beginPath(); path(); c.fillStyle = fill; c.fill();
  if (lineCol) { c.strokeStyle = lineCol; c.lineWidth = lw; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke(); }
}
function line(c: Ctx, col: string, lw: number, path: () => void): void {
  c.save(); c.beginPath(); path(); c.strokeStyle = col; c.lineWidth = lw; c.lineCap = 'round'; c.lineJoin = 'round'; c.stroke(); c.restore();
}
const ell = (c: Ctx, x: number, y: number, rx: number, ry: number, rot = 0) => () => c.ellipse(x, y, rx, ry, rot, 0, TAU);
const circ = (c: Ctx, x: number, y: number, r: number) => () => c.arc(x, y, r, 0, TAU);

function shadow(c: Ctx, x: number, y: number, rx: number, ry: number, a = 0.3): void {
  c.save(); c.translate(x, y); c.scale(1, ry / rx);
  const g = c.createRadialGradient(0, 0, 0, 0, 0, rx);
  g.addColorStop(0, `rgba(40,20,10,${a})`); g.addColorStop(0.7, `rgba(40,20,10,${a * 0.6})`); g.addColorStop(1, 'rgba(40,20,10,0)');
  c.fillStyle = g; c.beginPath(); c.arc(0, 0, rx, 0, TAU); c.fill();
  c.restore();
}

/** Villain eye: colored iris, slit-ish pupil, glint, slanted lid. side −1 = left eye (viewer's left). */
function eye(c: Ctx, x: number, y: number, r: number, side: number, iris: string, o: { lid?: number; glowCol?: string } = {}): void {
  const lid = o.lid ?? 0.45;
  if (o.glowCol) glow(c, x, y, r * 2.6, o.glowCol, 0.55);
  c.save();
  c.beginPath(); c.ellipse(x, y, r, r * 1.05, 0, 0, TAU);
  c.fillStyle = '#fffaf0'; c.fill();
  c.clip();
  const g = c.createLinearGradient(0, y - r, 0, y + r);
  g.addColorStop(0, mix(iris, '#000000', 0.35)); g.addColorStop(1, mix(iris, '#ffffff', 0.3));
  c.fillStyle = g; c.beginPath(); c.ellipse(x - side * r * 0.1, y + r * 0.1, r * 0.78, r * 0.92, 0, 0, TAU); c.fill();
  c.fillStyle = '#1a0e08'; c.beginPath(); c.ellipse(x - side * r * 0.1, y + r * 0.12, r * 0.26, r * 0.62, 0, 0, TAU); c.fill();
  c.fillStyle = '#ffffff'; c.beginPath(); c.arc(x - r * 0.35, y - r * 0.3, r * 0.26, 0, TAU); c.fill();
  // lid: slants down toward the nose
  c.fillStyle = INK;
  c.beginPath();
  c.moveTo(x - r * 1.4, y - r * 1.4); c.lineTo(x + r * 1.4, y - r * 1.4);
  if (side < 0) { c.lineTo(x + r * 1.4, y - r * (1 - lid * 1.9)); c.lineTo(x - r * 1.4, y - r * (1 - lid * 0.5)); }
  else { c.lineTo(x + r * 1.4, y - r * (1 - lid * 0.5)); c.lineTo(x - r * 1.4, y - r * (1 - lid * 1.9)); }
  c.closePath(); c.fill();
  c.restore();
  c.beginPath(); c.ellipse(x, y, r, r * 1.05, 0, 0, TAU);
  c.strokeStyle = INK; c.lineWidth = Math.max(1, r * 0.28); c.stroke();
}

function whiskers(c: Ctx, x: number, y: number, w: number, col: string): void {
  line(c, col, 0.8, () => {
    for (const s of [-1, 1]) {
      c.moveTo(x + s * w * 0.35, y); c.quadraticCurveTo(x + s * w * 0.7, y - 1.5, x + s * w, y - 2.6);
      c.moveTo(x + s * w * 0.35, y + 2); c.quadraticCurveTo(x + s * w * 0.7, y + 2, x + s * w, y + 2.8);
    }
  });
}

function fang(c: Ctx, x: number, y: number, h: number, dir = 1): void {
  flat(c, () => { c.moveTo(x - h * 0.45, y); c.lineTo(x + h * 0.45, y); c.lineTo(x + dir * h * 0.1, y + h); c.closePath(); }, '#ffffff', INK, 0.7);
}

function bushyTail(c: Ctx, base: Pt, ctrl: Pt, tip: Pt, w: number, col: Tone, tipCol: string | null): void {
  const path = () => {
    const [bx, by] = base, [cx, cy] = ctrl, [tx, ty] = tip;
    const dx = tx - bx, dy = ty - by, L = Math.hypot(dx, dy) || 1;
    const nx = -dy / L, ny = dx / L;
    c.moveTo(bx + nx * w * 0.3, by + ny * w * 0.3);
    c.quadraticCurveTo(cx + nx * w, cy + ny * w, tx + nx * w * 0.25 + dx / L * 2, ty + ny * w * 0.25 + dy / L * 2);
    c.quadraticCurveTo(tx + dx / L * 6, ty + dy / L * 6, tx - nx * w * 0.25 + dx / L * 2, ty - ny * w * 0.25 + dy / L * 2);
    c.quadraticCurveTo(cx - nx * w, cy - ny * w, bx - nx * w * 0.3, by - ny * w * 0.3);
    c.closePath();
  };
  cel(c, path, col, { dx: 1.4, dy: 1.4, lw: 1.2 });
  if (tipCol) {
    clipTo(c, path, () => {
      const [tx, ty] = tip, [cx, cy] = ctrl;
      const dx = tx - cx, dy = ty - cy, L = Math.hypot(dx, dy) || 1;
      flat(c, circ(c, tx - dx / L * 2, ty - dy / L * 2, w * 0.85), tipCol);
    });
    cel(c, path, { ...col, base: 'rgba(0,0,0,0)', shade: 'rgba(0,0,0,0)' }, { lw: 1.2 });
  }
}

// =============================================================== weasel (족제비)
function drawWeasel(c: Ctx, look: EnemyLook): void {
  const fur = tone(look.color), belly = tone(look.color2);
  shadow(c, 56, 97, 24, 4.5);
  c.save(); c.translate(56, 94); c.scale(1.14, 1.14); c.translate(-56, -94);
  // long tail curling up on the right
  capsule(c, [[64, 86], [92, 88], [90, 58]], 7.5, fur.base, fur.line, 1.2);
  capsule(c, [[90.4, 64], [90.2, 60], [89.6, 55]], 7.5, fur.deep, fur.line, 1.2);
  // feet
  for (const x of [48, 64]) cel(c, ell(c, x, 93, 6, 3.4), fur, { dx: 0.6, dy: 0.6, lw: 1.1 });
  // slim body, leaning slightly
  const body = () => { c.moveTo(56, 50); c.bezierCurveTo(70, 52, 70, 78, 68, 88); c.quadraticCurveTo(56, 96, 44, 88); c.bezierCurveTo(42, 78, 42, 52, 56, 50); c.closePath(); };
  cel(c, body, fur, { dx: 2, dy: 1, lw: 1.2 });
  clipTo(c, body, () => cel(c, ell(c, 55.5, 76, 7.5, 16), belly, { dx: 1, dy: 0, lw: 1 }));
  // paws rubbing together (sneaky)
  cel(c, ell(c, 51.5, 69, 4, 3.4, 0.4), fur, { dx: 0.6, dy: 0.6, lw: 1.1 });
  cel(c, ell(c, 60.5, 69.5, 4, 3.4, -0.4), fur, { dx: 0.6, dy: 0.6, lw: 1.1 });
  // head: long, low, flat
  for (const s of [-1, 1]) {
    cel(c, circ(c, 56 + s * 13, 31.5, 5.2), fur, { dx: 0.6, dy: 0.6, lw: 1.1 });
    flat(c, circ(c, 56 + s * 13, 32, 2.6), '#e89a9a');
  }
  const head = () => { c.moveTo(56, 27); c.bezierCurveTo(68, 27, 74, 33, 73, 41); c.bezierCurveTo(72, 50, 63, 55, 56, 55); c.bezierCurveTo(49, 55, 40, 50, 39, 41); c.bezierCurveTo(38, 33, 44, 27, 56, 27); c.closePath(); };
  cel(c, head, fur, { dx: 2, dy: 2, lw: 1.2, hi: [48, 33, 5, 2.4] });
  clipTo(c, head, () => flat(c, () => { c.moveTo(38, 46); c.quadraticCurveTo(47, 41, 56, 45); c.quadraticCurveTo(65, 41, 74, 46); c.lineTo(74, 60); c.lineTo(38, 60); c.closePath(); }, belly.base));
  // bandit mask stripe
  clipTo(c, head, () => flat(c, () => { c.moveTo(38, 37); c.quadraticCurveTo(56, 33, 74, 37); c.lineTo(74, 44); c.quadraticCurveTo(56, 40, 38, 44); c.closePath(); }, rgba(fur.deep, 0.8)));
  eye(c, 49, 40.5, 3.6, -1, '#e8a020', { lid: 0.5 });
  eye(c, 63, 40.5, 3.6, 1, '#e8a020', { lid: 0.5 });
  flat(c, ell(c, 56, 46.6, 2.4, 1.6), '#3a2016', INK, 0.6);
  // sly lopsided grin with a tooth
  line(c, INK, 1.2, () => { c.moveTo(50.5, 49.6); c.quadraticCurveTo(56, 52.6, 63, 49); c.lineTo(64.4, 47.8); });
  fang(c, 59.4, 50.6, 2.6);
  whiskers(c, 56, 47.5, 16, rgba(INK, 0.7));
  c.restore();
}

// =============================================================== fox scout (여우 척후병)
function foxHead(c: Ctx, cx: number, cy: number, s: number, fur: Tone, white: Tone, o: { eyes?: string; lid?: number; earsOut?: number } = {}): void {
  c.save(); c.translate(cx, cy); c.scale(s, s); c.translate(-56, -44);
  const eo = o.earsOut ?? 0;
  // ears
  for (const sd of [-1, 1]) {
    const bx = 56 + sd * 9;
    const ear = () => { c.moveTo(bx - sd * 3, 36); c.lineTo(56 + sd * (19 + eo), 18 - eo * 0.3); c.lineTo(56 + sd * 20, 40); c.closePath(); };
    cel(c, ear, fur, { dx: -sd * 1.2, dy: 0, lw: 1.2 });
    clipTo(c, ear, () => { flat(c, () => { c.moveTo(56 + sd * 12, 22); c.lineTo(56 + sd * (19 + eo), 18 - eo * 0.3); c.lineTo(56 + sd * 21, 27); c.closePath(); }, '#3a2420'); });
    flat(c, () => { c.moveTo(bx + sd * 0.5, 35); c.lineTo(56 + sd * (17.5 + eo * 0.8), 23); c.lineTo(56 + sd * 17.5, 37); c.closePath(); }, '#fbe6d0');
  }
  const head = () => {
    c.moveTo(56, 28); c.bezierCurveTo(68, 28, 74, 34, 75, 42); c.lineTo(80, 50); c.quadraticCurveTo(70, 54, 63, 58);
    c.quadraticCurveTo(56, 62, 49, 58); c.quadraticCurveTo(42, 54, 32, 50); c.lineTo(37, 42); c.bezierCurveTo(38, 34, 44, 28, 56, 28); c.closePath();
  };
  cel(c, head, fur, { dx: 2, dy: 2, lw: 1.2, hi: [48, 33, 5, 2.4] });
  clipTo(c, head, () => flat(c, () => { c.moveTo(30, 50); c.quadraticCurveTo(44, 44, 56, 49); c.quadraticCurveTo(68, 44, 82, 50); c.lineTo(82, 66); c.lineTo(30, 66); c.closePath(); }, white.base));
  line(c, white.line, 0.8, () => { c.moveTo(34, 50); c.quadraticCurveTo(44, 45.5, 56, 49.5); c.quadraticCurveTo(68, 45.5, 78, 50); });
  eye(c, 48.5, 43, 3.9, -1, o.eyes ?? '#f0b020', { lid: o.lid ?? 0.5 });
  eye(c, 63.5, 43, 3.9, 1, o.eyes ?? '#f0b020', { lid: o.lid ?? 0.5 });
  flat(c, ell(c, 56, 51.5, 2.6, 1.8), '#2a1a14', INK, 0.6);
  flat(c, ell(c, 55.2, 51, 0.9, 0.5), rgba('#ffffff', 0.8));
  line(c, INK, 1.1, () => { c.moveTo(56, 53.2); c.lineTo(56, 54.4); c.moveTo(51.5, 54.6); c.quadraticCurveTo(54, 56.4, 56, 54.4); c.quadraticCurveTo(58.5, 56.6, 61.5, 54); });
  fang(c, 59.6, 55, 2.3);
  c.restore();
}

function drawFox(c: Ctx, look: EnemyLook): void {
  const fur = tone(look.color), white = tone(look.color2), sock = tone('#3a2a26');
  shadow(c, 57, 97, 22, 4.5);
  // big tail swishing up on the left (motion)
  bushyTail(c, [50, 84], [20, 84], [22, 52], 10, fur, white.base);
  line(c, rgba('#ffffff', 0.5), 1.2, () => { c.moveTo(12, 60); c.lineTo(6, 64); c.moveTo(12, 70); c.lineTo(5, 72); });
  // legs: one stepping forward
  capsule(c, [[50, 82], [48, 88], [47, 93]], 7, sock.base, sock.line, 1.1);
  capsule(c, [[62, 82], [64, 87], [65, 91]], 7, sock.base, sock.line, 1.1);
  cel(c, ell(c, 47, 94, 5.4, 3.2), sock, { dx: 0.4, dy: 0.4, lw: 1 });
  cel(c, ell(c, 65.5, 92, 5.4, 3.2), sock, { dx: 0.4, dy: 0.4, lw: 1 });
  // body
  const body = () => { c.moveTo(56, 56); c.bezierCurveTo(68, 57, 70, 74, 67, 84); c.quadraticCurveTo(56, 89, 45, 84); c.bezierCurveTo(42, 74, 44, 57, 56, 56); c.closePath(); };
  cel(c, body, fur, { dx: 2, dy: 1, lw: 1.2 });
  clipTo(c, body, () => flat(c, () => { c.moveTo(48, 60); c.quadraticCurveTo(56, 66, 64, 60); c.quadraticCurveTo(64, 80, 56, 84); c.quadraticCurveTo(48, 80, 48, 60); c.closePath(); }, white.base));
  // arms: one forward with a little dagger
  capsule(c, [[46, 64], [41, 71], [42, 77]], 5.6, sock.base, sock.line, 1.1);
  capsule(c, [[66, 64], [72, 68], [74, 74]], 5.6, sock.base, sock.line, 1.1);
  c.save(); c.translate(75, 74); c.rotate(-0.5);
  flat(c, () => { c.moveTo(-1.6, 0); c.quadraticCurveTo(-2, -8, 0, -13); c.quadraticCurveTo(2, -8, 1.6, 0); c.closePath(); }, '#e6edf6', '#3a4250', 0.9);
  flat(c, () => rrect(c, -3.4, -0.5, 6.8, 2.2, 1), '#7a5236', INK, 0.7);
  c.restore();
  cel(c, circ(c, 74.5, 74.5, 3), sock, { dx: 0.4, dy: 0.4, lw: 1 });
  // scarf, fluttering right
  const sc = tone('#3a9a8a');
  cel(c, () => { c.moveTo(66, 56); c.bezierCurveTo(78, 52, 88, 58, 98, 52); c.quadraticCurveTo(94, 60, 98, 66); c.bezierCurveTo(88, 66, 78, 62, 68, 63); c.closePath(); }, sc, { dx: 0, dy: -1, lw: 1.1 });
  cel(c, () => { c.moveTo(43, 56); c.quadraticCurveTo(56, 61, 69, 56); c.lineTo(69, 62); c.quadraticCurveTo(56, 67, 43, 62); c.closePath(); }, sc, { dx: 0.5, dy: 1, lw: 1.1 });
  foxHead(c, 56, 40, 1, fur, white);
}

// =============================================================== armored wolf (갑옷 늑대)
function wolfHead(c: Ctx, fur: Tone, muzzle: Tone, o: { eyes?: string; glowEye?: boolean; earsBack?: boolean } = {}): void {
  // ears
  if (!o.earsBack) for (const s of [-1, 1]) {
    const ear = () => { c.moveTo(56 + s * 6, 26); c.lineTo(56 + s * 17, 10); c.lineTo(56 + s * 22, 32); c.closePath(); };
    cel(c, ear, fur, { dx: -s, dy: 0, lw: 1.2 });
    flat(c, () => { c.moveTo(56 + s * 10, 26); c.lineTo(56 + s * 16.5, 15); c.lineTo(56 + s * 19, 29); c.closePath(); }, '#d8a8a0');
  }
  const head = () => {
    c.moveTo(56, 20); c.bezierCurveTo(70, 20, 78, 28, 78, 38); c.lineTo(82, 44); c.lineTo(76, 46); c.quadraticCurveTo(70, 56, 56, 57);
    c.quadraticCurveTo(42, 56, 36, 46); c.lineTo(30, 44); c.lineTo(34, 38); c.bezierCurveTo(34, 28, 42, 20, 56, 20); c.closePath();
  };
  cel(c, head, fur, { dx: 2, dy: 2, lw: 1.3, hi: [47, 27, 6, 2.6] });
  // snout
  const snout = () => { c.moveTo(47, 42); c.quadraticCurveTo(56, 38, 65, 42); c.quadraticCurveTo(68, 53, 56, 55); c.quadraticCurveTo(44, 53, 47, 42); c.closePath(); };
  cel(c, snout, muzzle, { dx: 1, dy: 1, lw: 1.1 });
  flat(c, () => { c.moveTo(51.5, 44); c.quadraticCurveTo(56, 42, 60.5, 44); c.quadraticCurveTo(60, 48, 56, 48.6); c.quadraticCurveTo(52, 48, 51.5, 44); c.closePath(); }, '#2a1c1a', INK, 0.7);
  flat(c, ell(c, 54.4, 44.3, 1.3, 0.6), rgba('#ffffff', 0.7));
  line(c, INK, 1.2, () => { c.moveTo(56, 48.6); c.lineTo(56, 50.6); c.moveTo(49.6, 50.4); c.quadraticCurveTo(53, 53.4, 56, 50.6); c.quadraticCurveTo(59, 53.4, 62.4, 50.4); });
  fang(c, 52, 51.6, 3); fang(c, 60, 51.6, 3);
  eye(c, 46.5, 36.5, 4.1, -1, o.eyes ?? '#f6c840', { lid: 0.55, glowCol: o.glowEye ? '#ff3030' : undefined });
  eye(c, 65.5, 36.5, 4.1, 1, o.eyes ?? '#f6c840', { lid: 0.55, glowCol: o.glowEye ? '#ff3030' : undefined });
}

function plateArmor(c: Ctx, path: () => void, t: Tone, dents: Pt[]): void {
  cel(c, path, t, { dx: 1.8, dy: 1.6, lw: 1.3 });
  for (const [x, y] of dents) line(c, t.deep, 0.9, () => { c.arc(x, y, 2.2, 0.3, 2.4); });
}

function drawWolf(c: Ctx, look: EnemyLook): void {
  const fur = tone(look.color), muzzle = tone(mix(look.color, '#ffffff', 0.55)), leather = tone(mix(look.color2, '#5a3a22', 0.4));
  shadow(c, 56, 97, 30, 5);
  // heavy legs
  for (const x of [43, 69]) {
    cel(c, () => rrect(c, x - 7, 80, 14, 14, 5), fur, { dx: 1, dy: 0, lw: 1.2 });
    cel(c, ell(c, x, 94, 8.4, 3.8), tone(mix(look.color, '#000000', 0.25)), { dx: 0.6, dy: 0.6, lw: 1.1 });
    line(c, INK, 0.8, () => { for (const k of [-3, 0, 3]) { c.moveTo(x + k, 95.5); c.lineTo(x + k, 97); } });
  }
  // tail
  capsule(c, [[74, 82], [88, 84], [92, 74]], 7, fur.base, fur.line, 1.2);
  // body
  const body = () => { c.moveTo(56, 48); c.bezierCurveTo(78, 48, 82, 66, 80, 80); c.quadraticCurveTo(76, 90, 56, 90); c.quadraticCurveTo(36, 90, 32, 80); c.bezierCurveTo(30, 66, 34, 48, 56, 48); c.closePath(); };
  cel(c, body, fur, { dx: 2, dy: 1, lw: 1.3 });
  // breastplate + belt
  plateArmor(c, () => { c.moveTo(42, 55); c.quadraticCurveTo(56, 50, 70, 55); c.lineTo(71, 76); c.quadraticCurveTo(56, 84, 41, 76); c.closePath(); }, STEEL, [[50, 66], [64, 72]]);
  line(c, STEEL.light, 1.1, () => { c.moveTo(56, 54); c.lineTo(56, 79); });
  for (const [x, y] of [[44.5, 58], [67.5, 58], [44.5, 73], [67.5, 73]] as Pt[]) flat(c, circ(c, x, y, 1.2), '#eef2f8', STEEL.line, 0.6);
  cel(c, () => rrect(c, 37, 77, 38, 5.5, 2), leather, { dx: 0, dy: 1, lw: 1 });
  flat(c, () => rrect(c, 52.5, 76.2, 7, 7, 1.4), GOLD.base, GOLD.line, 0.9);
  // arms (fur) with claw paws
  for (const s of [-1, 1]) {
    capsule(c, [[56 + s * 20, 58], [56 + s * 27, 68], [56 + s * 26, 77]], 9, fur.base, fur.line, 1.2);
    cel(c, circ(c, 56 + s * 26, 78, 5.4), fur, { dx: 0.6, dy: 0.6, lw: 1.2 });
    for (const k of [-2.6, 0, 2.6]) flat(c, () => { c.moveTo(56 + s * 26 + k - 1, 82); c.lineTo(56 + s * 26 + k + 1, 82); c.lineTo(56 + s * 26 + k, 85.5); c.closePath(); }, '#f4ead8', INK, 0.6);
  }
  // pauldrons
  for (const s of [-1, 1]) {
    plateArmor(c, () => { c.moveTo(56 + s * 10, 50); c.bezierCurveTo(56 + s * 20, 42, 56 + s * 33, 48, 56 + s * 32, 62); c.quadraticCurveTo(56 + s * 22, 60, 56 + s * 12, 58); c.closePath(); }, STEEL, [[56 + s * 24, 52]]);
    line(c, STEEL.light, 1, () => { c.moveTo(56 + s * 16, 50); c.quadraticCurveTo(56 + s * 24, 46, 56 + s * 29, 52); });
    flat(c, circ(c, 56 + s * 22, 55.5, 1.3), '#eef2f8', STEEL.line, 0.6);
  }
  c.save(); c.translate(0, 4); wolfHead(c, fur, muzzle); c.restore();
  // dented iron cap with a nose guard
  c.save(); c.translate(0, 4);
  plateArmor(c, () => { c.moveTo(38, 30); c.bezierCurveTo(38, 13, 74, 13, 74, 30); c.quadraticCurveTo(56, 25, 38, 30); c.closePath(); }, STEEL, [[64, 21]]);
  line(c, STEEL.light, 1, () => { c.moveTo(44, 24); c.quadraticCurveTo(48, 18, 55, 17); });
  flat(c, () => { c.moveTo(54, 26); c.lineTo(58, 26); c.lineTo(57.4, 40); c.lineTo(56, 41.5); c.lineTo(54.6, 40); c.closePath(); }, STEEL.base, STEEL.line, 1);
  c.restore();
}

// =============================================================== crow (까마귀) — flying
function drawCrow(c: Ctx, look: EnemyLook): void {
  const f = tone(look.color), beak = tone(look.color2);
  const sheen = mix(look.color, '#6a6ad8', 0.45);
  shadow(c, 56, 103, 16, 3, 0.16);
  // wings
  for (const s of [-1, 1]) {
    const wing = () => {
      c.moveTo(56 + s * 8, 44);
      c.bezierCurveTo(56 + s * 22, 30, 56 + s * 38, 24, 56 + s * 50, 30);
      // feather tips (scallops) back toward the body
      const tips: Pt[] = [[56 + s * 49, 42], [56 + s * 43, 50], [56 + s * 35, 55], [56 + s * 26, 58], [56 + s * 16, 60]];
      let prev: Pt = [56 + s * 50, 30];
      for (const t of tips) { c.quadraticCurveTo(prev[0] - s * 1, (prev[1] + t[1]) / 2 + 4, t[0], t[1]); prev = t; }
      c.quadraticCurveTo(56 + s * 10, 60, 56 + s * 8, 54);
      c.closePath();
    };
    cel(c, wing, f, { dx: 0, dy: -1.8, lw: 1.2 });
    clipTo(c, wing, () => {
      flat(c, () => { c.moveTo(56 + s * 10, 42); c.bezierCurveTo(56 + s * 22, 32, 56 + s * 36, 28, 56 + s * 47, 33); c.quadraticCurveTo(56 + s * 30, 38, 56 + s * 12, 50); c.closePath(); }, sheen);
    });
    line(c, rgba(f.light, 0.8), 0.9, () => { for (const k of [0, 1, 2, 3]) { c.moveTo(56 + s * (18 + k * 8), 44 + k * 0.4); c.lineTo(56 + s * (22 + k * 8.5), 54 - k * 2.6); } });
  }
  // tail fan
  for (const a of [-0.35, 0, 0.35]) {
    c.save(); c.translate(56, 66); c.rotate(a);
    cel(c, () => { c.moveTo(-3.6, 0); c.lineTo(-4.4, 16); c.lineTo(0, 19); c.lineTo(4.4, 16); c.lineTo(3.6, 0); c.closePath(); }, f, { dx: 0.6, dy: 0, lw: 1.1 });
    c.restore();
  }
  // talons
  for (const s of [-1, 1]) line(c, beak.shade, 1.6, () => { c.moveTo(56 + s * 5, 68); c.lineTo(56 + s * 5.5, 74); c.moveTo(56 + s * 5.5, 74); c.lineTo(56 + s * 3.5, 77); c.moveTo(56 + s * 5.5, 74); c.lineTo(56 + s * 7.5, 77); });
  // body + head
  cel(c, ell(c, 56, 56, 14, 15), f, { dx: 1.6, dy: 1.6, lw: 1.3, hi: [50, 48, 4, 6] });
  cel(c, ell(c, 56, 37, 13, 12), f, { dx: 1.6, dy: 1.6, lw: 1.3, hi: [50, 31, 4, 2.4] });
  // head tuft
  flat(c, () => { c.moveTo(52, 26); c.lineTo(54, 18); c.lineTo(56.5, 25); c.lineTo(60, 19); c.lineTo(60.5, 26.5); c.closePath(); }, f.base, f.line, 1.1);
  eye(c, 50, 35.5, 3.7, -1, look.color2, { lid: 0.55 });
  eye(c, 62, 35.5, 3.7, 1, look.color2, { lid: 0.55 });
  // beak toward the viewer
  cel(c, () => { c.moveTo(50, 40); c.quadraticCurveTo(56, 37.5, 62, 40); c.lineTo(56.6, 51); c.quadraticCurveTo(56, 52, 55.4, 51); c.closePath(); }, beak, { dx: 0.8, dy: 0, lw: 1.1, hi: [54, 41, 2, 1] });
  line(c, beak.line, 0.9, () => { c.moveTo(51.5, 42.6); c.quadraticCurveTo(56, 44.6, 60.5, 42.6); });
}

// =============================================================== moles (두더지)
function moleFace(c: Ctx, cx: number, cy: number, s: number, f: Tone, nose: string, angry: boolean): void {
  // snout
  cel(c, ell(c, cx, cy + 4 * s, 8.5 * s, 6 * s), tone(mix(f.base, '#e8c0b0', 0.4)), { dx: 0.8, dy: 0.8, lw: 1 });
  flat(c, () => { c.ellipse(cx, cy + 1.6 * s, 4.6 * s, 3.4 * s, 0, 0, TAU); }, nose, mix(nose, INK, 0.5), 1);
  flat(c, ell(c, cx - 1.4 * s, cy + 0.6 * s, 1.5 * s, 0.9 * s), rgba('#ffffff', 0.75));
  line(c, INK, 1.1, () => { c.moveTo(cx, cy + 5 * s); c.lineTo(cx, cy + 6.4 * s); c.moveTo(cx - 3.6 * s, cy + 7 * s); c.quadraticCurveTo(cx - 1.6 * s, cy + 8.6 * s, cx, cy + 6.4 * s); c.quadraticCurveTo(cx + 1.6 * s, cy + 8.6 * s, cx + 3.6 * s, cy + 7 * s); });
  // buck teeth
  flat(c, () => rrect(c, cx - 1.8 * s, cy + 6.6 * s, 3.6 * s, 2.6 * s, 0.6), '#ffffff', INK, 0.6);
  // small beady eyes with a frown
  for (const sd of [-1, 1]) {
    const ex = cx + sd * 8.4 * s, ey = cy - 4 * s;
    flat(c, ell(c, ex, ey, 1.9 * s, 2.2 * s), '#1a0e08');
    flat(c, circ(c, ex - 0.6 * s, ey - 0.8 * s, 0.7 * s), '#ffffff');
    if (angry) line(c, INK, 1.3, () => { c.moveTo(ex - sd * 3 * s, ey - 4.6 * s); c.lineTo(ex + sd * 2.6 * s, ey - 2.6 * s); });
  }
  whiskers(c, cx, cy + 4 * s, 15 * s, rgba('#f4e2d0', 0.8));
}

function claw(c: Ctx, x: number, y: number, s: number, side: number, palm: string): void {
  c.save(); c.translate(x, y); c.scale(side, 1);
  cel(c, ell(c, 0, 0, 7 * s, 6 * s, 0.3), tone(palm), { dx: 0.6, dy: 0.6, lw: 1.1 });
  for (let i = 0; i < 4; i++) {
    const a = -1.2 + i * 0.5;
    const bx = Math.cos(a) * 5.4 * s, by = Math.sin(a) * 5.4 * s;
    flat(c, () => { c.moveTo(bx - 1.6 * s * Math.sin(a), by + 1.6 * s * Math.cos(a)); c.lineTo(bx + Math.cos(a) * 7 * s, by + Math.sin(a) * 7 * s); c.lineTo(bx + 1.6 * s * Math.sin(a), by - 1.6 * s * Math.cos(a)); c.closePath(); }, '#f6ecd8', INK, 0.8);
  }
  c.restore();
}

function dirt(c: Ctx, pts: [number, number, number][]): void {
  const t = tone('#8a6040');
  for (const [x, y, r] of pts) cel(c, () => { c.moveTo(x - r, y + r * 0.4); c.quadraticCurveTo(x - r, y - r * 0.8, x - r * 0.2, y - r * 0.7); c.quadraticCurveTo(x + r * 0.4, y - r * 1.1, x + r, y - r * 0.1); c.quadraticCurveTo(x + r * 1.1, y + r * 0.6, x, y + r * 0.6); c.closePath(); }, t, { dx: 0.5, dy: 0.5, lw: 1 });
}

function drawMole(c: Ctx, look: EnemyLook): void {
  const f = tone(look.color);
  shadow(c, 56, 97, 28, 5);
  dirt(c, [[24, 93, 4.6], [88, 91, 5.4], [96, 96, 3], [18, 98, 2.6], [80, 97, 2.6]]);
  // feet
  for (const x of [45, 67]) cel(c, ell(c, x, 93, 7, 3.6), tone(look.color2), { dx: 0.6, dy: 0.6, lw: 1.1 });
  // round body
  const body = () => { c.moveTo(56, 36); c.bezierCurveTo(78, 36, 82, 62, 80, 76); c.quadraticCurveTo(76, 94, 56, 94); c.quadraticCurveTo(36, 94, 32, 76); c.bezierCurveTo(30, 62, 34, 36, 56, 36); c.closePath(); };
  cel(c, body, f, { dx: 2.4, dy: 2, lw: 1.3, hi: [44, 50, 5, 8] });
  clipTo(c, body, () => cel(c, ell(c, 56, 80, 15, 13), tone(mix(look.color, '#e8c0a0', 0.35)), { dx: 1, dy: 1, lw: 1 }));
  // fur tick marks
  line(c, f.shade, 0.9, () => { for (const [x, y] of [[38, 66], [74, 64], [40, 80], [72, 82]]) { c.moveTo(x, y); c.lineTo(x + 1.5, y + 2.5); } });
  moleFace(c, 56, 55, 1, f, look.color2, true);
  // digging claws out to the sides
  claw(c, 30, 72, 1, -1, look.color2);
  claw(c, 82, 72, 1, 1, look.color2);
  // miner helmet with a lamp
  const hel = tone('#f0c040');
  cel(c, () => { c.moveTo(37, 45); c.bezierCurveTo(36, 24, 76, 24, 75, 45); c.quadraticCurveTo(56, 40, 37, 45); c.closePath(); }, hel, { dx: 1.8, dy: 0.5, lw: 1.2, hi: [46, 34, 5, 2.4] });
  cel(c, () => { c.moveTo(33, 45); c.quadraticCurveTo(56, 38.5, 79, 45); c.quadraticCurveTo(56, 44, 33, 49); c.closePath(); }, tone('#d8a428'), { dx: 0, dy: 1, lw: 1.1 });
  glow(c, 56, 33, 14, '#fff4a0', 0.75);
  cel(c, () => rrect(c, 50, 29, 12, 9, 3), tone('#9aa6b6'), { dx: 0.6, dy: 0.6, lw: 1.1 });
  flat(c, circ(c, 56, 33.5, 3.4), '#fffbe0', '#a88a30', 0.9);
  sparkle(c, 56, 33.5, 3, '#ffffff', 0.9);
}

function drawMoleKit(c: Ctx, look: EnemyLook): void {
  const f = tone(look.color);
  shadow(c, 56, 96, 22, 4.5);
  dirt(c, [[28, 93, 3.2], [85, 92, 3.6]]);
  for (const x of [46, 66]) cel(c, ell(c, x, 92, 5.6, 3), tone(look.color2), { dx: 0.5, dy: 0.5, lw: 1 });
  cel(c, () => fluffPath(c, 56, 66, 25, 16, 0.05), f, { dx: 2.4, dy: 2.4, lw: 1.3, hi: [45, 54, 6, 4] });
  clipTo(c, circ(c, 56, 66, 25), () => cel(c, ell(c, 56, 84, 13, 9), tone(mix(look.color, '#f0d0b8', 0.4)), { dx: 0.6, dy: 0.6, lw: 0.9 }));
  // little tuft
  flat(c, () => { c.moveTo(52, 42.5); c.quadraticCurveTo(52, 34, 57, 35); c.quadraticCurveTo(55, 38, 56.6, 42); c.quadraticCurveTo(59, 36, 63, 38); c.quadraticCurveTo(60, 40, 60, 43); c.closePath(); }, f.base, f.line, 1.1);
  moleFace(c, 56, 64, 1.05, f, look.color2, false);
  // stubby paws
  claw(c, 34, 78, 0.6, -1, look.color2);
  claw(c, 78, 78, 0.6, 1, look.color2);
  for (const s of [-1, 1]) flat(c, ell(c, 56 + s * 13, 67, 3.6, 2.2), rgba('#ff7a8a', 0.45));
}

function fluffPath(c: Ctx, x: number, y: number, r: number, n: number, k = 0.16): void {
  for (let i = 0; i <= n; i++) {
    const a0 = (i / n) * TAU - Math.PI / 2, a1 = ((i - 0.5) / n) * TAU - Math.PI / 2;
    const px = x + Math.cos(a0) * r, py = y + Math.sin(a0) * r;
    if (i === 0) c.moveTo(px, py);
    else c.quadraticCurveTo(x + Math.cos(a1) * r * (1 + k), y + Math.sin(a1) * r * (1 + k), px, py);
  }
  c.closePath();
}

// =============================================================== wolf chief (늑대 우두머리) — mid-boss
function drawWolfChief(c: Ctx, look: EnemyLook): void {
  const fur = tone(look.color), red = tone(look.color2), muzzle = tone(mix(look.color, '#e8e0d8', 0.5));
  shadow(c, 56, 98, 38, 5.5, 0.34);
  // tattered red cape
  const cape = () => {
    c.moveTo(34, 46); c.bezierCurveTo(20, 60, 14, 78, 10, 96);
    const xs = [10, 22, 34, 46, 58, 70, 82, 94, 102];
    for (let i = 0; i < xs.length - 1; i++) c.lineTo((xs[i] + xs[i + 1]) / 2, i % 2 ? 90 : 99), c.lineTo(xs[i + 1], 94);
    c.bezierCurveTo(98, 78, 92, 60, 78, 46); c.closePath();
  };
  cel(c, cape, red, { dx: -2, dy: 0, lw: 1.3 });
  clipTo(c, cape, () => flat(c, () => c.rect(0, 88, 112, 14), red.deep));
  // legs
  for (const x of [42, 70]) {
    cel(c, () => rrect(c, x - 8, 80, 16, 14, 5), fur, { dx: 1, dy: 0, lw: 1.3 });
    cel(c, ell(c, x, 94.5, 9.5, 4), tone(mix(look.color, '#000000', 0.3)), { dx: 0.6, dy: 0.6, lw: 1.1 });
    for (const k of [-3.5, 0, 3.5]) flat(c, () => { c.moveTo(x + k - 1.2, 96.5); c.lineTo(x + k + 1.2, 96.5); c.lineTo(x + k, 99.5); c.closePath(); }, '#f4ead8', INK, 0.6);
  }
  // body
  const body = () => { c.moveTo(56, 44); c.bezierCurveTo(82, 44, 86, 64, 84, 80); c.quadraticCurveTo(78, 92, 56, 92); c.quadraticCurveTo(34, 92, 28, 80); c.bezierCurveTo(26, 64, 30, 44, 56, 44); c.closePath(); };
  cel(c, body, fur, { dx: 2.4, dy: 1, lw: 1.4 });
  // light chest fur
  cel(c, () => { c.moveTo(44, 56); c.quadraticCurveTo(56, 52, 68, 56); c.quadraticCurveTo(70, 72, 56, 77); c.quadraticCurveTo(42, 72, 44, 56); c.closePath(); }, muzzle, { dx: 1, dy: 1, lw: 1.1 });
  line(c, muzzle.shade, 0.9, () => { for (const [x, y] of [[50, 64], [60, 66], [55, 71]]) { c.moveTo(x - 2, y); c.lineTo(x, y + 2.4); c.lineTo(x + 2, y); } });
  // belt with a skull-ish bone buckle
  cel(c, () => rrect(c, 31, 78, 50, 6, 2), tone('#5a3a2a'), { dx: 0, dy: 1, lw: 1.1 });
  cel(c, circ(c, 56, 81, 5), GOLD, { dx: 0.6, dy: 0.6, lw: 1, hi: [54.5, 79.5, 1.6, 1] });
  flat(c, () => starPath(c, 56, 81, 5, 3, 1.4), GOLD.shade);
  // arms with big claws
  for (const s of [-1, 1]) {
    capsule(c, [[56 + s * 22, 54], [56 + s * 32, 66], [56 + s * 31, 76]], 11, fur.base, fur.line, 1.3);
    cel(c, circ(c, 56 + s * 31, 77, 6.4), fur, { dx: 0.6, dy: 0.6, lw: 1.2 });
    for (const k of [-3.4, 0, 3.4]) flat(c, () => { c.moveTo(56 + s * 31 + k - 1.3, 82); c.lineTo(56 + s * 31 + k + 1.3, 82); c.lineTo(56 + s * 31 + k, 87); c.closePath(); }, '#f4ead8', INK, 0.7);
  }
  // mane / shoulder fur spikes
  for (const s of [-1, 1]) {
    cel(c, () => { c.moveTo(56 + s * 10, 46); c.lineTo(56 + s * 24, 38); c.lineTo(56 + s * 21, 45); c.lineTo(56 + s * 33, 44); c.lineTo(56 + s * 26, 51); c.lineTo(56 + s * 34, 56); c.lineTo(56 + s * 18, 56); c.closePath(); }, tone(mix(look.color, '#000000', 0.15)), { dx: 0, dy: 1, lw: 1.2 });
  }
  // dark spiky mane ruff around the neck
  const mane = tone(mix(look.color, '#000000', 0.25));
  cel(c, () => { const n = 18; for (let i = 0; i < n; i++) { const a = (i / n) * TAU; const k = i % 2 ? 0.72 : 1; const x = 56 + Math.cos(a) * 27 * k, y = 50 + Math.sin(a) * 15 * k; if (i === 0) c.moveTo(x, y); else c.lineTo(x, y); } c.closePath(); }, mane, { dx: 0, dy: 1.2, lw: 1.2 });
  // red cape clasp
  for (const s of [-1, 1]) cel(c, circ(c, 56 + s * 15, 52, 3.4), GOLD, { dx: 0.5, dy: 0.5, lw: 1 });
  // head
  c.save(); c.translate(56, 40); c.scale(1.12, 1.12); c.translate(-56, -38);
  wolfHead(c, fur, muzzle, { eyes: '#ff4040', glowEye: true, earsBack: true });
  // red war paint
  line(c, red.base, 1.8, () => {
    for (const s of [-1, 1]) { c.moveTo(56 + s * 15, 41); c.lineTo(56 + s * 20, 43); c.moveTo(56 + s * 14, 44.5); c.lineTo(56 + s * 19, 47); }
    c.moveTo(56, 26); c.lineTo(56, 31);
  });
  // scar across the left eye
  line(c, '#e8a0a0', 1.5, () => { c.moveTo(41, 30); c.lineTo(51, 43); });
  line(c, INK, 0.7, () => { c.moveTo(43, 34); c.lineTo(45.5, 32.5); c.moveTo(46, 37.6); c.lineTo(48.4, 36); });
  c.restore();
  // horned iron helmet with crown spikes
  for (const s of [-1, 1]) {
    cel(c, () => { c.moveTo(56 + s * 12, 24); c.bezierCurveTo(56 + s * 24, 24, 56 + s * 30, 16, 56 + s * 33, 4); c.bezierCurveTo(56 + s * 34, 16, 56 + s * 28, 28, 56 + s * 16, 31); c.closePath(); }, tone('#efe4cc'), { dx: -s * 1, dy: 0, lw: 1.2 });
    line(c, rgba('#a89878', 0.9), 0.8, () => { c.moveTo(56 + s * 22, 25); c.lineTo(56 + s * 24, 29); c.moveTo(56 + s * 27, 19); c.lineTo(56 + s * 29.5, 22); });
  }
  cel(c, () => { c.moveTo(36, 30); c.bezierCurveTo(36, 12, 76, 12, 76, 30); c.quadraticCurveTo(56, 25, 36, 30); c.closePath(); }, tone('#6a7484'), { dx: 1.8, dy: 0.5, lw: 1.3, hi: [46, 20, 5, 2] });
  cel(c, () => { c.moveTo(44, 17); c.lineTo(46, 9); c.lineTo(50, 15); c.lineTo(56, 5); c.lineTo(62, 15); c.lineTo(66, 9); c.lineTo(68, 17); c.quadraticCurveTo(56, 13, 44, 17); c.closePath(); }, GOLD, { dx: 0.8, dy: 0, lw: 1.1 });
  flat(c, circ(c, 56, 13.5, 1.8), red.base, red.line, 0.7);
  cel(c, () => rrect(c, 34, 27, 44, 5, 2.4), tone('#555e6c'), { dx: 0, dy: 1, lw: 1.1 });
  for (const x of [40, 48, 64, 72]) flat(c, circ(c, x, 29.5, 1), '#dfe6ee', INK, 0.5);
}

// =============================================================== fox witch (여우 마녀) — final boss
function drawFoxWitch(c: Ctx, look: EnemyLook): void {
  const fur = tone(look.color), white = tone('#fff4e6'), robe = tone(look.color2);
  const magic = '#c46bff', fire = '#7af0ff';
  shadow(c, 56, 98, 36, 5.5, 0.34);
  // three tails fanning out behind
  bushyTail(c, [56, 84], [26, 86], [10, 62], 10, fur, white.base);
  bushyTail(c, [56, 82], [86, 86], [102, 62], 10, fur, white.base);
  bushyTail(c, [54, 80], [30, 66], [20, 38], 9, fur, white.base);
  // robe
  const rb = () => { c.moveTo(56, 50); c.bezierCurveTo(68, 50, 72, 62, 76, 76); c.quadraticCurveTo(82, 90, 84, 96); c.quadraticCurveTo(56, 101, 28, 96); c.quadraticCurveTo(30, 90, 36, 76); c.bezierCurveTo(40, 62, 44, 50, 56, 50); c.closePath(); };
  cel(c, rb, robe, { dx: 2.2, dy: 0.6, lw: 1.3, hi: [47, 66, 3, 8] });
  clipTo(c, rb, () => {
    flat(c, () => { c.moveTo(20, 92); c.quadraticCurveTo(56, 97, 92, 92); c.lineTo(92, 104); c.lineTo(20, 104); c.closePath(); }, GOLD.base);
    line(c, GOLD.line, 0.9, () => { c.moveTo(20, 92); c.quadraticCurveTo(56, 97, 92, 92); });
    for (const [x, y, r] of [[44, 82, 1.6], [68, 74, 1.3], [62, 88, 1.1], [48, 68, 1]] as [number, number, number][]) sparkle(c, x, y, r * 2.2, '#ffe9a8', 0.9);
  });
  capsule(c, [[56, 56], [56, 76], [56, 97]], 3.2, GOLD.base, GOLD.line, 0.9);
  // crescent moon brooch
  cel(c, circ(c, 56, 58, 4.6), GOLD, { dx: 0.6, dy: 0.6, lw: 1 });
  flat(c, circ(c, 57.8, 57, 3.5), robe.base);
  // fur collar
  for (let i = -3; i <= 3; i++) cel(c, circ(c, 56 + i * 4.6, 52.5 + Math.abs(i) * 0.6, 3.4), white, { dx: 0.4, dy: 0.8, lw: 0.9 });
  // left paw holding foxfire, right paw on the staff
  capsule(c, [[45, 58], [36, 64], [32, 70]], 7.4, robe.base, robe.line, 1.2);
  cel(c, circ(c, 31.5, 71, 4), fur, { dx: 0.5, dy: 0.5, lw: 1.1 });
  glow(c, 28, 62, 12, fire, 0.75);
  flat(c, () => { c.moveTo(28, 52); c.quadraticCurveTo(34, 60, 31, 66); c.quadraticCurveTo(28, 69, 25, 66); c.quadraticCurveTo(22, 60, 28, 52); c.closePath(); }, '#c8fbff', '#3aa0c8', 1);
  flat(c, () => { c.moveTo(28, 58); c.quadraticCurveTo(31, 62, 29.6, 65); c.quadraticCurveTo(28, 66.4, 26.4, 65); c.quadraticCurveTo(25.4, 62, 28, 58); c.closePath(); }, '#ffffff');
  // staff with a glowing orb
  capsule(c, [[86, 98], [86, 70], [84, 40]], 3.4, '#5a3a2a', '#2a160c', 1);
  glow(c, 84, 33, 18, magic, 0.8);
  capsule(c, [[84, 42], [79, 36], [80, 29]], 2.2, GOLD.base, GOLD.line, 0.8);
  capsule(c, [[84, 42], [89, 36], [88, 29]], 2.2, GOLD.base, GOLD.line, 0.8);
  const og = c.createRadialGradient(82, 30, 1, 84, 33, 7);
  og.addColorStop(0, '#ffffff'); og.addColorStop(0.4, '#f0c8ff'); og.addColorStop(1, magic);
  flat(c, circ(c, 84, 33, 6.4), og, '#5a2a8a', 1.1);
  capsule(c, [[67, 58], [78, 62], [84, 66]], 7.4, robe.base, robe.line, 1.2);
  cel(c, circ(c, 85, 66.5, 4), fur, { dx: 0.5, dy: 0.5, lw: 1.1 });
  // head (fox), slightly larger, ears out under the hat brim
  foxHead(c, 56, 40, 1.08, fur, white, { eyes: '#c46bff', lid: 0.6, earsOut: 6 });
  // eyeshadow / lashes
  line(c, INK, 1.2, () => { c.moveTo(46.5, 37.2); c.lineTo(44, 36); c.moveTo(65.5, 37.2); c.lineTo(68, 36); });
  // witch hat
  const brim = ell(c, 56, 26, 26, 5.6, -0.05);
  const cone = () => { c.moveTo(42, 26); c.bezierCurveTo(45, 16, 50, 9, 58, 5); c.quadraticCurveTo(68, 0, 78, 5); c.quadraticCurveTo(70, 5, 67, 10); c.bezierCurveTo(68, 16, 70, 21, 71, 26); c.quadraticCurveTo(56, 29, 42, 26); c.closePath(); };
  const hat = tone(mix(look.color2, '#1a0a2a', 0.15));
  cel(c, brim, hat, { dx: 0, dy: -1.2, lw: 1.2 });
  cel(c, cone, hat, { dx: 1.8, dy: 0, lw: 1.2, hi: [50, 16, 2, 5] });
  clipTo(c, cone, () => flat(c, () => c.rect(30, 19, 50, 5), GOLD.base));
  line(c, GOLD.line, 0.8, () => { c.moveTo(43, 19.3); c.lineTo(70, 19.3); c.moveTo(42.4, 24); c.lineTo(70.6, 24); });
  flat(c, () => starPath(c, 56, 21.6, 5, 3.6, 1.6), '#ffe58a', GOLD.line, 0.7);
  sparkle(c, 79, 5, 3, '#fff0ff', 0.95);
}

// =============================================================== entry
/** Draw an enemy centered in a size×size square (default 112). */
export function drawEnemy(ctx: Ctx, def: EnemyArtDef, size = 112): void {
  const k = size / 112;
  const tmp = makeCanvas(size, size);
  const c = tmp.getContext('2d')!;
  c.scale(k, k);
  c.lineJoin = 'round'; c.lineCap = 'round';
  const look = def.look;
  switch (look.shape) {
    case 'weasel': drawWeasel(c, look); break;
    case 'fox': drawFox(c, look); break;
    case 'wolf': drawWolf(c, look); break;
    case 'crow': drawCrow(c, look); break;
    case 'mole': drawMole(c, look); break;
    case 'moleKit': drawMoleKit(c, look); break;
    case 'wolfChief': drawWolfChief(c, look); break;
    case 'foxWitch': drawFoxWitch(c, look); break;
    default: drawWeasel(c, look);
  }
  // same dark-brown sticker outline as the bunnies (soft shadows/glows stay un-outlined)
  ctx.drawImage(outlined(tmp, INK, Math.max(0.9, 1.05 * k), 0.95), 0, 0);
}
