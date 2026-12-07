// v0.6 item art: item_<id> 96×96 "sticker" (warm-brown ink lines, flat cel fills with a soft highlight,
// a cream sticker rim and a soft drop shadow) — same family as the relic badges and deco stickers.
// Everything is drawn here by hand except the golden carrot, which uses the game-icons.net carrot
// silhouette (CC BY 3.0, see CREDITS.md).
import { type Ctx, P3, lin, rgba, mix, glow, sparkle, rrect, makeCanvas, outlined, drawClover } from './util';
import { GAME_ICONS } from './gameicons';

const INK = P3.ink;

function ink(c: Ctx, lw = 2.6, col: string = INK): void {
  c.strokeStyle = col; c.lineWidth = lw; c.lineJoin = 'round'; c.lineCap = 'round'; c.stroke();
}
function fillInk(c: Ctx, fill: string | CanvasGradient, lw = 2.6): void { c.fillStyle = fill; c.fill(); ink(c, lw); }
const grad = (c: Ctx, y0: number, y1: number, col: string, k = 0.3) =>
  lin(c, 0, y0, 0, y1, [[0, mix(col, '#ffffff', k)], [0.55, col], [1, mix(col, '#3d2a5c', 0.22)]]);

// ---------------------------------------------------------------- individual items (96-unit box)
function carrotSword(c: Ctx): void {
  c.save();
  c.translate(46, 52); c.rotate(-Math.PI / 4); c.scale(1.28, 1.28); c.translate(0, 6);
  // blade = a long carrot (tip at y -42)
  c.beginPath();
  c.moveTo(-11, -6); c.bezierCurveTo(-11, -22, -5, -36, 0, -42); c.bezierCurveTo(5, -36, 11, -22, 11, -6); c.closePath();
  fillInk(c, lin(c, -9, 0, 9, 0, [[0, '#ffb45a'], [0.45, '#ff8a2a'], [1, '#d4601a']]));
  // carrot ridges
  for (const [y, w] of [[-14, 6], [-24, 4.5], [-32, 3]] as [number, number][]) {
    c.beginPath(); c.moveTo(-w, y); c.quadraticCurveTo(0, y + 2, w * 0.4, y + 0.5); ink(c, 1.6, rgba('#8a3a0a', 0.7));
  }
  c.beginPath(); c.moveTo(-4, -8); c.quadraticCurveTo(-5, -24, -1, -36); ink(c, 2, rgba('#fff2c8', 0.75));
  // crossguard = carrot leaves
  for (const s of [-1, 1]) {
    c.beginPath(); c.moveTo(0, -4); c.bezierCurveTo(s * 8, -12, s * 20, -10, s * 22, -2); c.bezierCurveTo(s * 16, 2, s * 6, 2, 0, -1); c.closePath();
    fillInk(c, lin(c, 0, -12, 0, 2, [[0, '#a8e070'], [1, '#4f9a34']]), 2.2);
  }
  c.beginPath(); c.moveTo(0, -2); c.bezierCurveTo(-3, -10, -2, -16, 0, -18); c.bezierCurveTo(2, -14, 4, -8, 0, -2); fillInk(c, '#7cc44a', 2);
  // grip
  c.beginPath(); rrect(c, -4.5, -2, 9, 22, 3); fillInk(c, lin(c, -5, 0, 5, 0, [[0, '#a8744a'], [1, '#6e4120']]), 2.2);
  for (let y = 2; y < 18; y += 5) { c.beginPath(); c.moveTo(-4.5, y); c.lineTo(4.5, y + 3); ink(c, 1.4, rgba(INK, 0.55)); }
  // pommel
  c.beginPath(); c.arc(0, 24, 5.5, 0, Math.PI * 2); fillInk(c, lin(c, 0, 18, 0, 30, [[0, '#fff3a0'], [1, '#e9a227']]), 2.2);
  c.restore();
  sparkle(c, 76, 18, 5, '#ffffff', 0.95);
}

function acornHelm(c: Ctx): void {
  // nut-colored cheek guards / lower helmet
  c.beginPath();
  c.moveTo(18, 50); c.quadraticCurveTo(16, 74, 30, 82); c.lineTo(38, 82); c.quadraticCurveTo(36, 66, 40, 56);
  c.lineTo(56, 56); c.quadraticCurveTo(60, 66, 58, 82); c.lineTo(66, 82); c.quadraticCurveTo(80, 74, 78, 50); c.closePath();
  fillInk(c, lin(c, 0, 48, 0, 84, [[0, '#e8b47a'], [1, '#b07440']]));
  c.beginPath(); c.moveTo(24, 58); c.quadraticCurveTo(24, 70, 31, 77); ink(c, 2.2, rgba('#fff2d8', 0.6));
  // cap dome (acorn cup) with scale texture
  c.beginPath();
  c.moveTo(12, 54); c.bezierCurveTo(10, 22, 86, 22, 84, 54); c.quadraticCurveTo(48, 62, 12, 54); c.closePath();
  const dome = new Path2D(); dome.moveTo(12, 54); dome.bezierCurveTo(10, 22, 86, 22, 84, 54); dome.quadraticCurveTo(48, 62, 12, 54); dome.closePath();
  c.fillStyle = lin(c, 0, 26, 0, 60, [[0, '#a8744a'], [0.6, '#8a5530'], [1, '#6e4120']]); c.fill(dome);
  c.save(); c.clip(dome);
  for (let row = 0; row < 5; row++) {
    for (let i = -1; i < 10; i++) {
      const x = 10 + i * 10 + (row % 2) * 5, y = 30 + row * 6.5;
      c.beginPath(); c.arc(x, y, 5, 0.1, Math.PI - 0.1); ink(c, 1.4, rgba('#3a2214', 0.55));
    }
  }
  c.fillStyle = lin(c, 0, 26, 0, 44, [[0, 'rgba(255,240,210,0.35)'], [1, 'rgba(255,240,210,0)']]); c.fillRect(10, 24, 76, 20);
  c.restore();
  c.strokeStyle = INK; c.lineWidth = 2.8; c.lineJoin = 'round'; c.stroke(dome);
  // rim band
  c.beginPath(); c.moveTo(12, 53); c.quadraticCurveTo(48, 62, 84, 53); c.lineTo(84, 58); c.quadraticCurveTo(48, 68, 12, 58); c.closePath();
  fillInk(c, lin(c, 0, 52, 0, 66, [[0, '#ffd45a'], [1, '#c2600e']]), 2.4);
  for (const x of [24, 48, 72]) { c.beginPath(); c.arc(x, x === 48 ? 61 : 58.5, 1.8, 0, Math.PI * 2); c.fillStyle = '#fff6c8'; c.fill(); }
  // stem + leaf
  c.beginPath(); c.moveTo(45, 31); c.quadraticCurveTo(44, 20, 50, 14); c.lineTo(54, 16); c.quadraticCurveTo(50, 22, 51, 31); c.closePath();
  fillInk(c, '#6e4120', 2.2);
  c.beginPath(); c.moveTo(52, 18); c.bezierCurveTo(58, 8, 72, 8, 76, 14); c.bezierCurveTo(70, 22, 58, 24, 52, 18); c.closePath();
  fillInk(c, lin(c, 0, 8, 0, 24, [[0, '#a8e070'], [1, '#4f9a34']]), 2.2);
  c.beginPath(); c.moveTo(55, 18); c.quadraticCurveTo(64, 14, 72, 14); ink(c, 1.3, rgba('#2c5a1a', 0.7));
}

function featherBoots(c: Ctx): void {
  // feather behind (sticking out of the cuff)
  c.save(); c.translate(30, 34); c.rotate(-0.5);
  c.beginPath(); c.moveTo(0, 14); c.bezierCurveTo(-10, 2, -10, -16, 2, -30); c.bezierCurveTo(10, -16, 10, 2, 0, 14); c.closePath();
  fillInk(c, lin(c, -8, 0, 8, 0, [[0, '#ffffff'], [1, '#d8ecff']]), 2.2);
  c.beginPath(); c.moveTo(0, 16); c.quadraticCurveTo(1, -6, 2, -26); ink(c, 1.6, rgba('#7a9ac0', 0.9));
  for (let i = 0; i < 4; i++) { const y = 4 - i * 7; c.beginPath(); c.moveTo(1, y); c.lineTo(-6 + i, y - 4); ink(c, 1.1, rgba('#7a9ac0', 0.7)); }
  c.restore();
  // boot
  c.beginPath();
  c.moveTo(34, 34); c.lineTo(58, 34); c.lineTo(58, 60); c.quadraticCurveTo(60, 64, 70, 66);
  c.quadraticCurveTo(86, 68, 86, 78); c.lineTo(86, 82); c.lineTo(28, 82); c.lineTo(28, 72); c.quadraticCurveTo(34, 56, 34, 34); c.closePath();
  fillInk(c, grad(c, 34, 82, '#5fb4e8', 0.25));
  // sole
  c.beginPath(); rrect(c, 26, 78, 62, 8, 3); fillInk(c, '#6e4120', 2.4);
  // toe cap shine + laces
  c.beginPath(); c.moveTo(66, 70); c.quadraticCurveTo(78, 70, 82, 76); ink(c, 2.4, rgba('#ffffff', 0.6));
  for (const y of [44, 52]) { c.beginPath(); c.moveTo(50, y); c.lineTo(58, y + 3); ink(c, 2, '#fff6e2'); }
  // fur cuff
  c.beginPath();
  c.moveTo(30, 36); for (let i = 0; i <= 6; i++) { const x = 30 + i * 5; c.quadraticCurveTo(x + 2.5, 26 - (i % 2) * 2, x + 5, 30); }
  c.lineTo(62, 38); c.quadraticCurveTo(46, 42, 30, 38); c.closePath();
  fillInk(c, lin(c, 0, 26, 0, 40, [[0, '#fffdf4'], [1, '#e6d4b4']]), 2.4);
  // little wing on the heel
  c.beginPath(); c.moveTo(30, 62); c.bezierCurveTo(18, 56, 10, 58, 8, 62); c.bezierCurveTo(14, 64, 12, 68, 18, 70); c.bezierCurveTo(22, 70, 26, 68, 29, 68); c.closePath();
  fillInk(c, lin(c, 0, 56, 0, 70, [[0, '#ffffff'], [1, '#cfe4ff']]), 2.2);
  // speed lines
  for (const [y, l] of [[44, 10], [52, 14]] as [number, number][]) { c.beginPath(); c.moveTo(22 - l, y); c.lineTo(22, y); ink(c, 2.2, rgba('#5fb4e8', 0.8)); }
}

function honeyPotion(c: Ctx): void {
  // glow
  glow(c, 48, 60, 40, '#ffd45a', 0.35);
  // flask body
  const body = new Path2D();
  body.moveTo(40, 26); body.lineTo(56, 26); body.lineTo(56, 38);
  body.bezierCurveTo(78, 44, 82, 66, 74, 76); body.bezierCurveTo(66, 88, 30, 88, 22, 76); body.bezierCurveTo(14, 66, 18, 44, 40, 38); body.closePath();
  c.fillStyle = rgba('#fff8e6', 0.75); c.fill(body);
  // honey liquid
  c.save(); c.clip(body);
  c.beginPath(); c.moveTo(10, 56); c.quadraticCurveTo(30, 50, 48, 56); c.quadraticCurveTo(66, 62, 90, 54); c.lineTo(90, 96); c.lineTo(10, 96); c.closePath();
  c.fillStyle = lin(c, 0, 50, 0, 88, [[0, '#ffd45a'], [0.6, '#f3a81a'], [1, '#c2700e']]); c.fill();
  // honeycomb hex on the liquid
  c.beginPath();
  for (let i = 0; i < 6; i++) { const a = Math.PI / 6 + i * Math.PI / 3; const x = 48 + Math.cos(a) * 7, y = 71 + Math.sin(a) * 7; if (i) c.lineTo(x, y); else c.moveTo(x, y); }
  c.closePath(); c.strokeStyle = rgba('#fff2b0', 0.8); c.lineWidth = 2; c.stroke();
  for (const [x, y, r] of [[34, 66, 2.6], [60, 74, 2], [40, 80, 1.6], [64, 62, 1.8]] as [number, number, number][]) {
    c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = rgba('#fff6c8', 0.8); c.fill();
  }
  // glass shine
  c.beginPath(); c.ellipse(32, 52, 5, 10, 0.4, 0, Math.PI * 2); c.fillStyle = rgba('#ffffff', 0.6); c.fill();
  c.restore();
  c.strokeStyle = INK; c.lineWidth = 2.8; c.lineJoin = 'round'; c.stroke(body);
  // neck rim + cork
  c.beginPath(); rrect(c, 36, 30, 24, 7, 3); fillInk(c, '#fff6e2', 2.2);
  c.beginPath(); rrect(c, 39, 14, 18, 17, 4); fillInk(c, lin(c, 0, 14, 0, 31, [[0, '#e8b47a'], [1, '#a8744a']]), 2.4);
  // honey drip over the neck
  c.beginPath(); c.moveTo(42, 30); c.quadraticCurveTo(44, 38, 45, 44); c.quadraticCurveTo(47, 48, 49, 44); c.quadraticCurveTo(50, 36, 54, 30); c.closePath();
  fillInk(c, '#ffc94a', 2);
  // ribbon
  c.beginPath(); c.moveTo(56, 34); c.quadraticCurveTo(66, 30, 70, 38); c.quadraticCurveTo(64, 38, 62, 44); c.closePath(); fillInk(c, '#e8505b', 2);
  sparkle(c, 72, 22, 5, '#ffffff', 0.95);
}

function cloverCharm(c: Ctx): void {
  // string
  c.beginPath(); c.moveTo(30, 6); c.quadraticCurveTo(48, 30, 66, 6); ink(c, 4.4, INK); ink(c, 2.4, '#c2600e');
  // bail
  c.beginPath(); c.arc(48, 24, 6, 0, Math.PI * 2); fillInk(c, lin(c, 0, 18, 0, 30, [[0, '#fff3a0'], [1, '#e9a227']]), 2.4);
  c.beginPath(); c.arc(48, 24, 2.4, 0, Math.PI * 2); c.fillStyle = INK; c.fill();
  glow(c, 48, 58, 38, '#a8f08a', 0.35);
  // gold frame
  c.beginPath(); c.arc(48, 58, 28, 0, Math.PI * 2); fillInk(c, lin(c, 0, 30, 0, 86, [[0, '#fff3a0'], [0.5, '#ffc94a'], [1, '#c2700e']]), 2.8);
  for (let i = 0; i < 12; i++) { const a = i * Math.PI / 6; c.beginPath(); c.arc(48 + Math.cos(a) * 24.5, 58 + Math.sin(a) * 24.5, 1.4, 0, Math.PI * 2); c.fillStyle = rgba('#fff6c8', 0.9); c.fill(); }
  // inner disc
  c.beginPath(); c.arc(48, 58, 21, 0, Math.PI * 2); fillInk(c, lin(c, 0, 37, 0, 79, [[0, '#fff8e6'], [1, '#e6f4d8']]), 2.2);
  drawClover(c, 48, 59, 15, 4, '#5fc04a', INK, 1.3, 0);
  c.beginPath(); c.ellipse(38, 44, 6, 3, -0.6, 0, Math.PI * 2); c.fillStyle = rgba('#ffffff', 0.55); c.fill();
  // ribbon tails
  for (const s of [-1, 1]) {
    c.beginPath(); c.moveTo(48 + s * 6, 84); c.lineTo(48 + s * 14, 94); c.lineTo(48 + s * 6, 92); c.lineTo(48 + s * 2, 86); c.closePath(); fillInk(c, '#e8505b', 2);
  }
  sparkle(c, 76, 36, 5, '#ffffff', 0.95);
  sparkle(c, 20, 70, 3.5, '#fffbe0', 0.9);
}

function stickyJam(c: Ctx): void {
  // jar body
  const jar = new Path2D();
  jar.moveTo(24, 36); jar.lineTo(72, 36); jar.quadraticCurveTo(80, 40, 78, 52); jar.lineTo(76, 78);
  jar.quadraticCurveTo(74, 88, 62, 88); jar.lineTo(34, 88); jar.quadraticCurveTo(22, 88, 20, 78); jar.lineTo(18, 52); jar.quadraticCurveTo(16, 40, 24, 36); jar.closePath();
  c.fillStyle = rgba('#fff4f4', 0.8); c.fill(jar);
  c.save(); c.clip(jar);
  c.fillStyle = lin(c, 0, 40, 0, 88, [[0, '#ff6a7a'], [0.5, '#d8283c'], [1, '#9a1626']]); c.fillRect(14, 42, 70, 50);
  for (const [x, y, r] of [[30, 54, 2.2], [64, 70, 2.6], [44, 80, 1.8]] as [number, number, number][]) { c.beginPath(); c.arc(x, y, r, 0, Math.PI * 2); c.fillStyle = rgba('#ffd0d8', 0.75); c.fill(); }
  c.beginPath(); c.ellipse(26, 62, 4, 14, 0.1, 0, Math.PI * 2); c.fillStyle = rgba('#ffffff', 0.5); c.fill();
  c.restore();
  c.strokeStyle = INK; c.lineWidth = 2.8; c.lineJoin = 'round'; c.stroke(jar);
  // label with a strawberry
  c.beginPath(); rrect(c, 34, 56, 30, 22, 5); fillInk(c, '#fff6e2', 2.2);
  c.beginPath(); c.moveTo(49, 74); c.bezierCurveTo(40, 70, 40, 60, 49, 62); c.bezierCurveTo(58, 60, 58, 70, 49, 74); fillInk(c, '#e8505b', 1.6);
  c.beginPath(); c.moveTo(44, 62); c.lineTo(49, 59); c.lineTo(54, 62); c.lineTo(49, 63.5); c.closePath(); fillInk(c, '#5fb84a', 1.4);
  for (const [x, y] of [[46, 66], [52, 66], [49, 70]] as [number, number][]) { c.beginPath(); c.arc(x, y, 0.9, 0, Math.PI * 2); c.fillStyle = '#ffe08a'; c.fill(); }
  // gingham cloth lid
  const cloth = new Path2D();
  cloth.moveTo(14, 40); cloth.quadraticCurveTo(14, 18, 48, 16); cloth.quadraticCurveTo(82, 18, 82, 40);
  cloth.lineTo(86, 46); cloth.lineTo(76, 44); cloth.lineTo(70, 48); cloth.lineTo(60, 44); cloth.lineTo(48, 48); cloth.lineTo(36, 44); cloth.lineTo(26, 48); cloth.lineTo(20, 44); cloth.lineTo(10, 46); cloth.closePath();
  c.fillStyle = '#fff6e2'; c.fill(cloth);
  c.save(); c.clip(cloth);
  c.fillStyle = rgba('#e8505b', 0.55);
  for (let x = 6; x < 90; x += 12) c.fillRect(x, 10, 6, 44);
  for (let y = 14; y < 50; y += 12) c.fillRect(6, y, 84, 6);
  c.restore();
  c.strokeStyle = INK; c.lineWidth = 2.6; c.stroke(cloth);
  // string tie + bow
  c.beginPath(); c.moveTo(16, 38); c.quadraticCurveTo(48, 44, 80, 38); ink(c, 3.6, INK); ink(c, 1.8, '#c8a070');
  c.beginPath(); c.ellipse(70, 40, 5, 3, -0.6, 0, Math.PI * 2); fillInk(c, '#c8a070', 1.6);
  // sticky drip running down the jar
  c.beginPath(); c.moveTo(66, 44); c.quadraticCurveTo(70, 52, 70, 60); c.quadraticCurveTo(73, 66, 75, 60); c.quadraticCurveTo(75, 50, 74, 44); c.closePath();
  fillInk(c, '#d8283c', 2);
  c.beginPath(); c.arc(71.5, 54, 1.2, 0, Math.PI * 2); c.fillStyle = rgba('#ffffff', 0.7); c.fill();
}

function thornVest(c: Ctx): void {
  // thorns (behind the outline so they read as spikes)
  const thorns: [number, number, number][] = [[16, 40, -2.4], [12, 58, -2.9], [14, 76, -3.0], [80, 40, -0.7], [84, 58, -0.25], [82, 76, -0.1], [34, 16, -1.9], [62, 16, -1.2]];
  for (const [x, y, a] of thorns) {
    c.beginPath(); c.moveTo(x + Math.cos(a + 1.6) * 5, y + Math.sin(a + 1.6) * 5); c.lineTo(x + Math.cos(a) * 11, y + Math.sin(a) * 11); c.lineTo(x + Math.cos(a - 1.6) * 5, y + Math.sin(a - 1.6) * 5); c.closePath();
    fillInk(c, lin(c, 0, y - 10, 0, y + 6, [[0, '#f6e6c4'], [1, '#b08050']]), 2);
  }
  // vest halves
  for (const s of [-1, 1]) {
    c.beginPath();
    c.moveTo(48 + s * 3, 30); c.lineTo(48 + s * 12, 16); c.quadraticCurveTo(48 + s * 22, 14, 48 + s * 28, 22);
    c.quadraticCurveTo(48 + s * 32, 32, 48 + s * 34, 34); c.lineTo(48 + s * 34, 82); c.quadraticCurveTo(48 + s * 20, 86, 48 + s * 3, 84); c.closePath();
    fillInk(c, grad(c, 14, 86, '#5f9a3a', 0.25));
  }
  // armholes
  for (const s of [-1, 1]) { c.beginPath(); c.ellipse(48 + s * 30, 42, 3.5, 9, 0, 0, Math.PI * 2); c.fillStyle = mix('#5f9a3a', '#1c2a14', 0.5); c.fill(); }
  // leather stitching + leaf patches
  for (const s of [-1, 1]) {
    c.setLineDash([3, 3]); c.beginPath(); c.moveTo(48 + s * 7, 30); c.lineTo(48 + s * 7, 80); ink(c, 1.4, rgba('#e8f8c8', 0.75)); c.setLineDash([]);
  }
  c.beginPath(); c.moveTo(30, 52); c.bezierCurveTo(24, 46, 28, 38, 36, 40); c.bezierCurveTo(38, 46, 36, 52, 30, 52); fillInk(c, '#a8e070', 1.8);
  // vine belt
  c.beginPath(); c.moveTo(14, 66); c.quadraticCurveTo(48, 74, 82, 66); c.lineTo(82, 72); c.quadraticCurveTo(48, 80, 14, 72); c.closePath();
  fillInk(c, lin(c, 0, 66, 0, 78, [[0, '#8a5530'], [1, '#5c3519']]), 2.2);
  for (const x of [24, 40, 58, 72]) {
    c.beginPath(); c.moveTo(x, 70); c.bezierCurveTo(x + 3, 63, x + 9, 64, x + 9, 67); c.bezierCurveTo(x + 6, 70, x + 3, 71, x, 70); fillInk(c, '#7cc44a', 1.4);
  }
  // buttons
  for (const y of [40, 54]) { c.beginPath(); c.arc(55, y, 2.6, 0, Math.PI * 2); fillInk(c, '#ffd45a', 1.6); }
}

function goldenCarrot(c: Ctx): void {
  glow(c, 48, 50, 44, '#ffe070', 0.5);
  const ic = GAME_ICONS.carrot;
  const p = new Path2D();
  if (ic) { const m = new DOMMatrix([76 / 512, 0, 0, 76 / 512, 10, 10]); for (const d of ic.d) p.addPath(new Path2D(d), m); }
  c.save(); c.lineJoin = 'round';
  c.strokeStyle = INK; c.lineWidth = 6; c.stroke(p);
  c.fillStyle = lin(c, 10, 10, 86, 86, [[0, '#fff8c0'], [0.35, '#ffd84a'], [0.7, '#f0a81a'], [1, '#b8700e']]); c.fill(p);
  c.save(); c.clip(p);
  c.fillStyle = lin(c, 0, 10, 0, 50, [[0, 'rgba(255,255,255,0.55)'], [1, 'rgba(255,255,255,0)']]); c.fillRect(10, 10, 76, 40);
  c.restore();
  c.restore();
  sparkle(c, 22, 66, 6, '#ffffff', 1);
  sparkle(c, 74, 18, 7, '#ffffff', 1);
  sparkle(c, 82, 52, 4, '#fffbe0', 0.9);
}

const DRAW: Record<string, (c: Ctx) => void> = {
  carrotSword, acornHelm, featherBoots, honeyPotion, cloverCharm, stickyJam, thornVest, goldenCarrot,
};
/** Item ids with hand-drawn art (SPEC v0.6 item table). */
export const ITEM_ART_IDS = Object.keys(DRAW);

/** item_<id> 96×96 sticker. Unknown ids get a generic wrapped gift. */
export function drawItem(ctx: Ctx, id: string, size = 96): void {
  const src = makeCanvas(96, 96);
  const s = src.getContext('2d')!;
  s.lineJoin = 'round'; s.lineCap = 'round';
  (DRAW[id] ?? gift)(s);
  // cream sticker rim, then a soft drop shadow under the whole sticker
  const rim = outlined(src, '#fff6e2', 3.2);
  const shadow = makeCanvas(96, 96);
  const sh = shadow.getContext('2d')!;
  sh.drawImage(rim, 0, 0);
  sh.globalCompositeOperation = 'source-in';
  sh.fillStyle = rgba(P3.inkDeep, 0.35); sh.fillRect(0, 0, 96, 96);
  ctx.save();
  ctx.scale(size / 96, size / 96);
  ctx.drawImage(shadow, 0, 2.5);
  ctx.drawImage(rim, 0, 0);
  ctx.restore();
}

function gift(c: Ctx): void {
  c.beginPath(); rrect(c, 20, 38, 56, 44, 6); fillInk(c, grad(c, 38, 82, '#8a7bff'));
  c.beginPath(); rrect(c, 16, 28, 64, 14, 5); fillInk(c, grad(c, 28, 42, '#a89aff'));
  c.beginPath(); c.rect(43, 28, 10, 54); fillInk(c, '#ffd45a', 2);
}
