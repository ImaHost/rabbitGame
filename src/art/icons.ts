// 48×48 UI icons, v3 warm storybook "sticker" style: a chunky warm-brown ink outline, a soft gradient
// fill and a cream gloss. Many silhouettes come from game-icons.net (CC BY 3.0, see CREDITS.md).
// v1 kinds: gold, heart, shard (= four-leaf clover, meta currency 클로버), lock, star, reroll.
// v2 kinds: info, speed, dice, skull (= paw print, "enemies remaining"), crown.
// Also: relic badges 96×96 (drawRelic).
import { type Ctx, P3, lin, rgba, sparkle, starPath, heartPath, drawClover, glow, rrect } from './util';
import { GAME_ICONS } from './gameicons';

export type IconKind = 'gold' | 'heart' | 'shard' | 'lock' | 'star' | 'reroll' | 'info' | 'speed' | 'dice' | 'skull' | 'crown'
  | 'bag' | 'hammer' | 'up'; // v0.6

const INK = P3.ink;

function ink(c: Ctx, lw = 2.4): void {
  c.strokeStyle = INK; c.lineWidth = lw; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke();
}

/** Path2D list of a game icon transformed into the square (x, y, size). */
function iconPath(key: string, x: number, y: number, size: number): Path2D {
  const ic = GAME_ICONS[key];
  const out = new Path2D();
  if (!ic) return out;
  const m = new DOMMatrix([size / 512, 0, 0, size / 512, x, y]);
  for (const d of ic.d) out.addPath(new Path2D(d), m);
  return out;
}

/**
 * Sticker-style game icon: ink outline (stroked silhouette), gradient fill, top gloss.
 * `fill` is [top, bottom] colors.
 */
export function stickerIcon(c: Ctx, key: string, x: number, y: number, size: number, fill: [string, string], outline = INK, lw = 2.6, gloss = 0.35): void {
  const p = iconPath(key, x, y, size);
  c.save();
  c.lineJoin = 'round'; c.lineCap = 'round';
  // drop shadow
  c.save(); c.translate(0, lw * 0.6); c.strokeStyle = rgba(P3.inkDeep, 0.35); c.lineWidth = lw * 2; c.stroke(p); c.fillStyle = rgba(P3.inkDeep, 0.35); c.fill(p); c.restore();
  c.strokeStyle = outline; c.lineWidth = lw * 2; c.stroke(p);
  c.fillStyle = lin(c, 0, y, 0, y + size, [[0, fill[0]], [1, fill[1]]]);
  c.fill(p);
  if (gloss > 0) {
    c.save(); c.clip(p);
    c.fillStyle = lin(c, 0, y, 0, y + size * 0.5, [[0, rgba('#ffffff', gloss)], [1, rgba('#ffffff', 0)]]);
    c.fillRect(x, y, size, size * 0.5);
    c.restore();
  }
  c.restore();
}

function coin(c: Ctx): void {
  // thickness
  c.beginPath(); c.arc(24, 26.5, 19, 0, Math.PI * 2); c.fillStyle = '#b4701a'; c.fill(); ink(c);
  // face
  c.beginPath(); c.arc(24, 24, 19, 0, Math.PI * 2);
  c.fillStyle = lin(c, 8, 6, 40, 42, [[0, '#fff3b0'], [0.4, '#ffd04a'], [1, '#e9a227']]); c.fill(); ink(c);
  c.beginPath(); c.arc(24, 24, 14.5, 0, Math.PI * 2); c.strokeStyle = rgba('#b4701a', 0.7); c.lineWidth = 1.6; c.stroke();
  // stamped carrot
  c.save(); c.globalAlpha = 0.9;
  const p = iconPath('carrot', 12.5, 12.5, 23);
  c.fillStyle = rgba('#fff6c8', 0.8); c.save(); c.translate(0.6, 0.8); c.fill(p); c.restore();
  c.fillStyle = '#c47a14'; c.fill(p);
  c.restore();
  sparkle(c, 33, 12, 4.4, '#ffffff', 0.95);
}

function heart(c: Ctx): void {
  c.beginPath(); heartPath(c, 24, 25.5, 19); c.fillStyle = '#a32a3a'; c.fill(); ink(c);
  c.beginPath(); heartPath(c, 24, 24, 19);
  c.fillStyle = lin(c, 0, 6, 0, 44, [[0, '#ff8a8a'], [0.5, '#ec4f5c'], [1, '#c8303e']]); c.fill(); ink(c);
  c.beginPath(); c.ellipse(15.5, 17, 4.5, 3, -0.6, 0, Math.PI * 2); c.fillStyle = 'rgba(255,255,255,0.75)'; c.fill();
  c.beginPath(); c.arc(21.5, 13.5, 1.6, 0, Math.PI * 2); c.fill();
}

function shard(c: Ctx): void {
  // four-leaf clover (meta currency 클로버)
  glow(c, 24, 24, 22, '#b8ff80', 0.3);
  drawClover(c, 24, 23, 19, 4, '#5cc040', INK, 2.2, 0);
  sparkle(c, 37, 10, 4.5, '#ffffff', 0.95);
}

function lock(c: Ctx): void {
  stickerIcon(c, 'padlock', 5, 4, 38, ['#ffe08a', '#d8901c'], INK, 2.2);
}

function star(c: Ctx): void {
  c.save(); c.translate(0, 1.5);
  c.beginPath(); starPath(c, 24, 25, 5, 20, 9.5); c.fillStyle = '#b4701a'; c.fill();
  c.restore();
  c.beginPath(); starPath(c, 24, 25, 5, 20, 9.5); c.lineJoin = 'round';
  c.fillStyle = lin(c, 0, 5, 0, 44, [[0, '#fff3a0'], [0.5, '#ffd040'], [1, '#f0a020']]); c.fill(); ink(c, 2.2);
  c.beginPath(); c.ellipse(19, 18, 3, 2, -0.6, 0, Math.PI * 2); c.fillStyle = 'rgba(255,255,255,0.8)'; c.fill();
}

function reroll(c: Ctx): void {
  // two chunky circular arrows (carrot orange)
  const arc = (a0: number, a1: number) => {
    c.beginPath(); c.arc(24, 24, 13.5, a0, a1);
    c.strokeStyle = INK; c.lineWidth = 9.5; c.lineCap = 'round'; c.stroke();
    c.beginPath(); c.arc(24, 24, 13.5, a0, a1);
    c.strokeStyle = lin(c, 0, 8, 0, 40, [[0, '#ffd27a'], [1, '#f07a1e']]); c.lineWidth = 5.5; c.stroke();
  };
  const head = (a: number) => {
    const x = 24 + Math.cos(a) * 13.5, y = 24 + Math.sin(a) * 13.5;
    const tx = -Math.sin(a), ty = Math.cos(a); // tangent (clockwise)
    const nx = Math.cos(a), ny = Math.sin(a);
    c.beginPath();
    c.moveTo(x + tx * 8, y + ty * 8);
    c.lineTo(x - nx * 7.5, y - ny * 7.5);
    c.lineTo(x + nx * 7.5, y + ny * 7.5);
    c.closePath();
    c.fillStyle = '#ffb347'; c.fill(); ink(c, 2.2);
  };
  arc(Math.PI * 1.05, Math.PI * 1.8); arc(Math.PI * 0.05, Math.PI * 0.8);
  head(Math.PI * 1.8); head(Math.PI * 0.8);
}

function info(c: Ctx): void {
  c.beginPath(); c.arc(24, 25.5, 19, 0, Math.PI * 2); c.fillStyle = '#2f6fa8'; c.fill();
  c.beginPath(); c.arc(24, 24, 19, 0, Math.PI * 2);
  c.fillStyle = lin(c, 0, 5, 0, 43, [[0, '#a8e0ff'], [1, '#4f9fe0']]); c.fill(); ink(c);
  c.fillStyle = '#ffffff';
  c.beginPath(); c.arc(24, 14.5, 3.4, 0, Math.PI * 2); c.fill();
  c.beginPath(); rrect(c, 20.5, 20, 7, 16, 3); c.fill();
  c.strokeStyle = rgba(INK, 0.5); c.lineWidth = 1; c.stroke();
}

function speed(c: Ctx): void {
  stickerIcon(c, 'fastForward', 4, 4, 40, ['#ffe08a', '#f08a22'], INK, 2.2);
}

function dice(c: Ctx): void {
  stickerIcon(c, 'rollingDices', 3, 3, 42, ['#fffdf4', '#f0d6a8'], INK, 2.2, 0.2);
  drawClover(c, 34, 33, 4.2, 4, '#ffc23a', '#7a4a0e', 0.8);
}

function skull(c: Ctx): void {
  // paw print ("enemies remaining")
  stickerIcon(c, 'paw', 5, 5, 38, ['#9a7a86', '#5a4452'], INK, 2.2, 0.3);
}

function crown(c: Ctx): void {
  stickerIcon(c, 'crown', 3, 4, 42, ['#fff3a0', '#e9a227'], INK, 2.2);
}

export function drawIcon(ctx: Ctx, kind: IconKind, size = 48): void {
  ctx.save();
  ctx.scale(size / 48, size / 48);
  ctx.lineJoin = 'round';
  switch (kind) {
    case 'gold': coin(ctx); break;
    case 'heart': heart(ctx); break;
    case 'shard': shard(ctx); break;
    case 'lock': lock(ctx); break;
    case 'star': star(ctx); break;
    case 'reroll': reroll(ctx); break;
    case 'info': info(ctx); break;
    case 'speed': speed(ctx); break;
    case 'dice': dice(ctx); break;
    case 'skull': skull(ctx); break;
    case 'crown': crown(ctx); break;
    case 'bag': stickerIcon(ctx, 'knapsack', 3, 3, 42, ['#f6c88a', '#b0703a'], INK, 2.2); break;
    case 'hammer': stickerIcon(ctx, 'hammer', 3, 3, 42, ['#f0f2f6', '#8a96a8'], INK, 2.2); break;
    case 'up': stickerIcon(ctx, 'upgrade', 4, 4, 40, ['#b8f08a', '#3f9a2e'], INK, 2.2); break;
  }
  ctx.restore();
}

// ---------------------------------------------------------------- relic badges (96×96)
/** Per-relic game icon + colors. Unknown ids fall back to a clover badge. */
const RELIC_STYLE: Record<string, { icon: string; fill: [string, string]; disc: [string, string] }> = {
  leadDie: { icon: 'leadDie', fill: ['#e6ecf4', '#8a96a8'], disc: ['#fff4dc', '#e8cfa0'] },
  gamblerCoin: { icon: 'gamblerCoin', fill: ['#fff3a0', '#e9a227'], disc: ['#fff4dc', '#ecd3a4'] },
  merchantLedger: { icon: 'merchantLedger', fill: ['#fff8e8', '#d9b884'], disc: ['#e6f4d8', '#b8d898'] },
  guardianBell: { icon: 'guardianBell', fill: ['#ffe08a', '#e08a1a'], disc: ['#fff4dc', '#f0c890'] },
  starRibbon: { icon: 'starRibbon', fill: ['#9be86a', '#3f9a2e'], disc: ['#fff4dc', '#f6e6c4'] },
};

/** relic_<id> 96×96: round wooden badge, parchment disc, sticker game icon. */
export function drawRelic(c: Ctx, id: string, size = 96): void {
  const s = RELIC_STYLE[id] ?? { icon: 'clover', fill: ['#9be86a', '#3f9a2e'] as [string, string], disc: ['#fff4dc', '#f6e6c4'] as [string, string] };
  c.save();
  c.scale(size / 96, size / 96);
  // shadow + ink ring
  c.beginPath(); c.arc(48, 50.5, 44, 0, Math.PI * 2); c.fillStyle = rgba(P3.inkDeep, 0.4); c.fill();
  c.beginPath(); c.arc(48, 48, 44, 0, Math.PI * 2); c.fillStyle = P3.ink; c.fill();
  // wood ring
  c.beginPath(); c.arc(48, 48, 42, 0, Math.PI * 2);
  c.fillStyle = lin(c, 0, 6, 0, 90, [[0, '#e8b47a'], [0.5, P3.wood1], [1, '#8a5530']]); c.fill();
  c.beginPath(); c.arc(48, 48, 40.5, Math.PI * 1.1, Math.PI * 1.9); c.strokeStyle = rgba('#ffe6bf', 0.7); c.lineWidth = 1.5; c.stroke();
  // nails
  for (let i = 0; i < 4; i++) {
    const a = Math.PI / 4 + (i * Math.PI) / 2;
    const x = 48 + Math.cos(a) * 37.5, y = 48 + Math.sin(a) * 37.5;
    c.beginPath(); c.arc(x, y, 2.4, 0, Math.PI * 2);
    const g = c.createRadialGradient(x - 0.8, y - 0.8, 0.2, x, y, 2.4);
    g.addColorStop(0, '#fff3c4'); g.addColorStop(1, '#8a5a1a'); c.fillStyle = g; c.fill();
  }
  // disc
  c.beginPath(); c.arc(48, 48, 33, 0, Math.PI * 2); c.fillStyle = '#6e4120'; c.fill();
  c.beginPath(); c.arc(48, 48, 31.5, 0, Math.PI * 2);
  c.fillStyle = lin(c, 0, 16, 0, 80, [[0, s.disc[0]], [1, s.disc[1]]]); c.fill();
  c.beginPath(); c.arc(48, 49.5, 30, Math.PI * 1.1, Math.PI * 1.9); c.strokeStyle = rgba(P3.inkDeep, 0.18); c.lineWidth = 3; c.stroke();
  stickerIcon(c, s.icon, 25, 25, 46, s.fill, INK, 2.4, 0.4);
  sparkle(c, 72, 22, 5, '#ffffff', 0.9);
  c.restore();
}


// ---------------------------------------------------------------- deco stickers (96×96)
export type DecoKind = 'carrot' | 'rabbit' | 'clover' | 'sunflower';
const DECO: Record<DecoKind, { icon: string; fill: [string, string] }> = {
  carrot: { icon: 'carrot', fill: ['#ffc070', '#f07a1e'] },
  rabbit: { icon: 'rabbit', fill: ['#ffffff', '#f0dcc0'] },
  clover: { icon: 'clover', fill: ['#9be86a', '#3f9a2e'] },
  sunflower: { icon: 'sunflower', fill: ['#ffe070', '#f0a020'] },
};
/** deco_<kind> 96×96: big sticker ornament with a cream rim (title logo, results). */
export function drawDeco(c: Ctx, kind: DecoKind, size = 96): void {
  const d = DECO[kind];
  c.save(); c.scale(size / 96, size / 96);
  // cream sticker rim, then the inked icon
  const p = iconPath(d.icon, 10, 10, 76);
  c.lineJoin = 'round';
  c.strokeStyle = rgba(P3.inkDeep, 0.35); c.lineWidth = 16; c.save(); c.translate(0, 3); c.stroke(p); c.restore();
  c.strokeStyle = '#fff6e2'; c.lineWidth = 14; c.stroke(p);
  stickerIcon(c, d.icon, 10, 10, 76, d.fill, INK, 3, 0.45);
  c.restore();
}
