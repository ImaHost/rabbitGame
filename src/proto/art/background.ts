// Landscape (1920×1080) storybook sunset battlefield for the side-view prototype.
// Village + picket fence on the left, 5 lane dirt rows running right into the dusky forest edge where the
// weasels come out. Reuses the v3 scenery props (src/art/scenery.ts) at a larger scale.
import { tree, bush, mushroomHouse, cottage, sunflower, lantern, carrotCrate, carrotTuft, cloud, hills, flower, smallClover } from '../../art/scenery';
import { P3, lin, rgba, glow, rng, mix, woodGrain } from '../../art/util';
import { W, H, CELL, TOP_H, LANE_TOP, BOTTOM_Y, BOARD_X0, BOARD_X1, ZONE_X1, FENCE_X, laneTop, laneGround } from '../layout';

type Ctx = CanvasRenderingContext2D;

function noise1(seed: number, step: number): (x: number) => number {
  const val = (i: number) => {
    let h = (Math.imul(i, 374761393) + Math.imul(seed, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
    return ((h >>> 0) / 4294967296) * 2 - 1;
  };
  return x => { const t = x / step, i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f); return val(i) * (1 - u) + val(i + 1) * u; };
}

const PATH_X0 = FENCE_X - 30, PATH_X1 = ZONE_X1 + 110;
const pathMid = (l: number) => laneGround(l) - 8;

export function drawProtoBackground(c: Ctx): void {
  const R = rng(777);
  // ---- sky
  c.fillStyle = lin(c, 0, 0, 0, 230, [[0, '#a98ac6'], [0.35, '#df98ae'], [0.7, '#ffbf96'], [1, '#ffe0ae']]);
  c.fillRect(0, 0, W, 240);
  glow(c, 1590, 150, 420, '#fff0b8', 0.55);
  c.beginPath(); c.arc(1590, 150, 58, 0, Math.PI * 2);
  c.fillStyle = lin(c, 0, 92, 0, 208, [[0, '#fff8dc'], [1, '#ffcf80']]); c.fill();
  for (let i = 0; i < 8; i++) cloud(c, 120 + i * 240 + R() * 90, 92 + R() * 50, 1.1 + R() * 0.9, '#ffe6d6', '#f0a8a0', 0.8);
  // ---- distant hills + village silhouettes
  hills(c, W, 150, 34, 260, lin(c, 0, 110, 0, 190, [[0, '#bb98bd'], [1, '#a28cae']]), 31);
  hills(c, W, 168, 26, 280, lin(c, 0, 130, 0, 220, [[0, '#a6c878'], [1, '#86b258']]), 32, '#5a7a3e', 2);
  cottage(c, 420, 160, 0.7, '#e0691a');
  mushroomHouse(c, 560, 168, 0.6, '#e8505b');
  cottage(c, 760, 162, 0.55, '#c0784a');
  tree(c, 330, 166, 0.8, 5);
  tree(c, 900, 168, 0.7, 6, { leaf: '#5a9a3e' });

  // ---- meadow (lane field)
  c.fillStyle = lin(c, 0, LANE_TOP - 20, 0, BOTTOM_Y, [[0, '#8fc05a'], [0.25, '#9ccc62'], [1, '#b2da74']]);
  c.fillRect(0, LANE_TOP - 24, W, BOTTOM_Y - LANE_TOP + 24);
  // soft edge between the far hill and the meadow
  c.fillStyle = lin(c, 0, LANE_TOP - 40, 0, LANE_TOP, [[0, 'rgba(143,192,90,0)'], [1, 'rgba(143,192,90,1)']]);
  c.fillRect(0, LANE_TOP - 40, W, 40);
  // mottling
  for (let i = 0; i < 340; i++) {
    const x = R() * W, y = LANE_TOP + R() * (BOTTOM_Y - LANE_TOP), r = 14 + R() * 34;
    c.save(); c.globalAlpha = R() < 0.5 ? 0.16 : 0.12;
    c.fillStyle = R() < 0.5 ? '#c8ec8c' : '#679a40';
    c.beginPath(); c.ellipse(x, y, r, r * 0.45, 0, 0, Math.PI * 2); c.fill(); c.restore();
  }
  // board cells: very faint garden-plot checker
  for (let l = 0; l < 5; l++) for (let r = 0; r < 7; r++) {
    if ((l + r) % 2) continue;
    c.fillStyle = 'rgba(255,250,210,0.07)';
    c.fillRect(BOARD_X0 + r * CELL, laneTop(l), CELL, CELL);
  }
  // lane dirt rows
  for (let l = 0; l < 5; l++) {
    const nt = noise1(50 + l, 70), nb = noise1(80 + l, 60), nc = noise1(110 + l, 120);
    const ym = pathMid(l);
    for (let x = PATH_X0; x < PATH_X1; x += 3) {
      const fadeIn = Math.min(1, (x - PATH_X0) / 60), fadeOut = Math.min(1, (PATH_X1 - x) / 140);
      const a = fadeIn * fadeOut;
      const yc = ym + 3 * nc(x);
      const top = yc - 22 - 4 * nt(x), bot = yc + 20 + 4 * nb(x);
      c.fillStyle = rgba('#d2a670', 0.16 * a); c.fillRect(x, top - 6, 3, bot - top + 12);
      c.fillStyle = rgba('#e0b884', 0.5 * a); c.fillRect(x, top, 3, bot - top);
      c.fillStyle = rgba('#ecca96', 0.35 * a); c.fillRect(x, top + (bot - top) * 0.25, 3, (bot - top) * 0.45);
      c.fillStyle = rgba('#b88a58', 0.22 * a); c.fillRect(x, bot - 4, 3, 4);
    }
    // ruts + pebbles
    for (let i = 0; i < 70; i++) {
      const x = PATH_X0 + 40 + R() * (PATH_X1 - PATH_X0 - 160), y = ym + (R() - 0.5) * 34;
      c.beginPath(); c.ellipse(x, y, 1.8 + R() * 2, 1.2 + R(), 0, 0, Math.PI * 2);
      c.fillStyle = R() < 0.5 ? '#c09868' : '#f6dcb2'; c.fill();
    }
  }
  // grass blades, flowers and clovers off the paths
  c.lineCap = 'round';
  const onPath = (x: number, y: number) => {
    for (let l = 0; l < 5; l++) if (Math.abs(y - pathMid(l)) < 24 && x > PATH_X0 + 20 && x < PATH_X1 - 60) return true;
    return false;
  };
  for (let i = 0; i < 5200; i++) {
    const x = R() * W, y = LANE_TOP - 10 + R() * (BOTTOM_Y - LANE_TOP + 4);
    if (onPath(x, y) && R() < 0.9) continue;
    const len = 4 + R() * 6, lean = (R() - 0.5) * 4;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + lean * 0.3, y - len * 0.6, x + lean, y - len);
    c.strokeStyle = R() < 0.55 ? rgba('#4f8a34', 0.5) : rgba('#e0f8a8', 0.5); c.lineWidth = 1.3; c.stroke();
  }
  for (let i = 0; i < 170; i++) {
    const x = FENCE_X + 20 + R() * (ZONE_X1 - FENCE_X), y = LANE_TOP + R() * (BOTTOM_Y - LANE_TOP - 10);
    if (onPath(x, y)) continue;
    const k = R();
    if (k < 0.45) smallClover(c, x, y, 1.2 + R() * 0.4);
    else flower(c, x, y, 1.1 + R() * 0.4, k < 0.7 ? '#ffffff' : k < 0.85 ? '#ffd0e0' : '#fff0a0');
  }
  // carrot rows between lanes on the board columns
  for (let l = 1; l < 5; l++) {
    for (let r = 0; r <= 7; r++) {
      const x = BOARD_X0 + r * CELL + (r % 2 ? 6 : -6), y = laneTop(l) + 14 + (R() - 0.5) * 4;
      carrotTuft(c, x, y, 0.95, (R() - 0.5) * 0.3);
    }
  }
  // bottom edge of the field: a row of carrots + a soft shadow onto the table
  for (let r = 0; r <= 7; r++) carrotTuft(c, BOARD_X0 + r * CELL, BOTTOM_Y - 10, 1, (R() - 0.5) * 0.3);

  // ---- approach zone: forest shade creeps over the last 3 columns
  c.fillStyle = lin(c, BOARD_X1 - 40, 0, ZONE_X1 + 40, 0, [[0, 'rgba(34,40,42,0)'], [0.6, 'rgba(34,40,42,0.2)'], [1, 'rgba(34,40,42,0.38)']]);
  c.fillRect(BOARD_X1 - 40, LANE_TOP - 30, ZONE_X1 - BOARD_X1 + 80, BOTTOM_Y - LANE_TOP + 30);
  // column marks for the approach zone (dashed soft line at the board edge)
  c.save(); c.setLineDash([10, 12]); c.strokeStyle = 'rgba(255,240,200,0.35)'; c.lineWidth = 3;
  c.beginPath(); c.moveTo(BOARD_X1, LANE_TOP + 6); c.lineTo(BOARD_X1, BOTTOM_Y - 16); c.stroke(); c.restore();
  // ferns / stumps / mushrooms on the lane borders in the approach zone
  for (let l = 0; l <= 5; l++) {
    for (let k = 0; k < 3; k++) {
      const x = BOARD_X1 + 50 + k * 115 + (R() - 0.5) * 30, y = laneTop(l) + 18 + (R() - 0.5) * 6;
      if (y > BOTTOM_Y - 4) continue;
      const t = R();
      if (t < 0.45) bush(c, x, y, 0.95, '#5f9a44');
      else if (t < 0.7) fern(c, x, y, 1.2);
      else mushroomPair(c, x, y, 1.2);
    }
  }

  // ---- forest edge (right): dusky trees on the lane borders, hollows on the lanes
  const FX = ZONE_X1 + 10;
  // dark forest mass: soft left edge, a lumpy canopy line on top (no hard rectangle)
  c.save();
  const fm = new Path2D();
  fm.moveTo(FX - 40, BOTTOM_Y);
  fm.lineTo(FX - 40, 190);
  for (let x = FX - 40; x <= W + 40; x += 46) fm.quadraticCurveTo(x + 23, 96 + Math.sin(x * 0.05) * 14, x + 46, 128 + Math.cos(x * 0.031) * 18);
  fm.lineTo(W + 40, BOTTOM_Y); fm.closePath();
  c.fillStyle = lin(c, FX - 40, 0, W, 0, [[0, 'rgba(44,53,48,0)'], [0.12, 'rgba(61,74,58,0.85)'], [0.35, '#2c3530'], [1, '#22282a']]);
  c.fill(fm);
  c.restore();
  // back row (far, top) to front row (near, bottom)
  for (let l = 0; l <= 5; l++) {
    const gy = laneTop(l) + 16;
    for (let k = 0; k < 4; k++) {
      const x = FX + 60 + k * 120 + (l % 2) * 50 + (R() - 0.5) * 24;
      tree(c, x, gy, 1.55 + R() * 0.35, 200 + l * 10 + k, { dark: true, rim: P3.rim });
    }
    if (l < 5) {
      // dark hollow where the lane enters the woods
      const hy = pathMid(l);
      c.save();
      const g = c.createRadialGradient(FX + 50, hy - 8, 6, FX + 50, hy - 8, 70);
      g.addColorStop(0, 'rgba(18,20,22,0.75)'); g.addColorStop(1, 'rgba(18,20,22,0)');
      c.fillStyle = g; c.beginPath(); c.ellipse(FX + 50, hy - 8, 80, 48, 0, 0, Math.PI * 2); c.fill();
      c.restore();
      // two glowing eyes in the dark
      if (l % 2 === 1) for (const dx of [0, 9]) { glow(c, FX + 110 + dx, hy - 26, 7, '#ffd25a', 0.9); c.fillStyle = '#fff0a0'; c.beginPath(); c.ellipse(FX + 110 + dx, hy - 26, 2.2, 1.4, 0, 0, Math.PI * 2); c.fill(); }
    }
  }
  // fireflies
  for (let i = 0; i < 26; i++) glow(c, FX - 40 + R() * 460, LANE_TOP + R() * (BOTTOM_Y - LANE_TOP - 30), 5 + R() * 5, '#fff2a0', 0.7);
  // warm sunset rim along the forest's front edge
  c.fillStyle = lin(c, FX - 30, 0, FX + 40, 0, [[0, 'rgba(255,180,122,0)'], [1, 'rgba(255,180,122,0.18)']]);
  c.fillRect(FX - 30, 120, 70, BOTTOM_Y - 140);

  // ---- village (left)
  c.fillStyle = lin(c, 0, 0, FENCE_X + 30, 0, [[0, '#c9dd8a'], [1, 'rgba(178,218,116,0)']]);
  c.fillRect(0, LANE_TOP - 30, FENCE_X + 30, BOTTOM_Y - LANE_TOP + 30);
  // cobbled plaza path running down the village
  for (let y = LANE_TOP; y < BOTTOM_Y - 10; y += 14) {
    for (let x = 150 + ((y / 14) % 2) * 9; x < 230; x += 18) {
      c.beginPath(); c.ellipse(x + (R() - 0.5) * 3, y, 7.5, 5, 0, 0, Math.PI * 2);
      c.fillStyle = R() < 0.5 ? '#e8d4b0' : '#dcc49c'; c.fill();
      c.strokeStyle = rgba(P3.ink, 0.25); c.lineWidth = 1; c.stroke();
    }
  }
  tree(c, 40, laneTop(0) + 30, 1.25, 71);
  cottage(c, 95, laneTop(0) + 98, 1.35, '#e0691a');
  sunflower(c, 196, laneTop(1) + 30, 1.0);
  mushroomHouse(c, 70, laneTop(1) + 104, 1.3, '#e8505b');
  lantern(c, 186, laneTop(2) + 70, 1.05);
  cottage(c, 80, laneTop(2) + 110, 1.25, '#c0784a');
  carrotCrate(c, 190, laneTop(3) + 70, 1.15);
  mushroomHouse(c, 75, laneTop(3) + 110, 1.15, '#ff8a2a');
  sunflower(c, 30, laneTop(4) + 40, 1.0);
  cottage(c, 100, laneTop(4) + 104, 1.2, '#e0691a');
  bush(c, 200, laneTop(4) + 100, 1.2);

  // ---- picket fence along the base line (back to front)
  drawSideFence(c, FENCE_X - 6, LANE_TOP - 6, BOTTOM_Y - 14);

  // ---- top bar plank + bottom table
  c.fillStyle = lin(c, 0, 0, 0, TOP_H, [[0, '#c48a52'], [0.5, '#a5703f'], [1, '#7a4a26']]);
  c.fillRect(0, 0, W, TOP_H);
  c.save(); c.beginPath(); c.rect(0, 0, W, TOP_H); c.clip(); woodGrain(c, 0, 4, W, TOP_H - 8, 5, P3.wood3, 0.25); c.restore();
  c.fillStyle = 'rgba(58,34,20,0.5)'; c.fillRect(0, TOP_H, W, 4);
  c.fillStyle = 'rgba(58,34,20,0.18)'; c.fillRect(0, TOP_H + 4, W, 8);
  c.fillStyle = lin(c, 0, BOTTOM_Y, 0, H, [[0, '#a5703f'], [1, '#6e4220']]);
  c.fillRect(0, BOTTOM_Y, W, H - BOTTOM_Y);
  c.save(); c.beginPath(); c.rect(0, BOTTOM_Y, W, H - BOTTOM_Y); c.clip(); woodGrain(c, 0, BOTTOM_Y + 6, W, H - BOTTOM_Y - 6, 9, P3.wood3, 0.22); c.restore();
  c.fillStyle = 'rgba(58,34,20,0.55)'; c.fillRect(0, BOTTOM_Y, W, 5);
  c.fillStyle = 'rgba(255,224,176,0.25)'; c.fillRect(0, BOTTOM_Y + 5, W, 2);
}

function fern(c: Ctx, x: number, gy: number, s: number): void {
  for (const a of [-1.1, -0.6, -0.1, 0.4, 0.9]) {
    c.save(); c.translate(x, gy); c.rotate(a);
    c.beginPath(); c.ellipse(0, -11 * s, 3 * s, 11 * s, 0, 0, Math.PI * 2);
    c.fillStyle = mix('#4f8a3a', '#2f5a2a', Math.abs(a) / 1.4); c.fill();
    c.strokeStyle = '#1f3a1a'; c.lineWidth = 1.4; c.stroke();
    c.restore();
  }
}
function mushroomPair(c: Ctx, x: number, gy: number, s: number): void {
  for (const [dx, k] of [[0, 1], [9, 0.7]] as const) {
    const xx = x + dx * s, ss = s * k;
    c.beginPath(); c.rect(xx - 2.5 * ss, gy - 9 * ss, 5 * ss, 9 * ss); c.fillStyle = '#fff1dc'; c.fill(); c.strokeStyle = P3.ink; c.lineWidth = 1.4; c.stroke();
    c.beginPath(); c.ellipse(xx, gy - 9 * ss, 8 * ss, 6 * ss, 0, Math.PI, 0); c.closePath(); c.fillStyle = '#e8505b'; c.fill(); c.stroke();
    c.fillStyle = '#fff6e2'; c.beginPath(); c.arc(xx - 2.5 * ss, gy - 12 * ss, 1.4 * ss, 0, Math.PI * 2); c.fill();
  }
}

/** Fence seen from the side: pickets stacked from far (top) to near (bottom), two rails. */
function drawSideFence(c: Ctx, x: number, y0: number, y1: number): void {
  const step = 21;
  const ph = 46;
  const tops: { x: number; y: number }[] = [];
  for (let y = y0; y <= y1; y += step) tops.push({ x: x + Math.sin(y * 0.03) * 2, y });
  // rails behind the pickets
  for (const k of [0.32, 0.72]) {
    c.beginPath();
    tops.forEach((t, i) => { const yy = t.y - ph * k; if (i === 0) c.moveTo(t.x, yy); else c.lineTo(t.x, yy); });
    c.strokeStyle = P3.ink; c.lineWidth = 9; c.stroke();
    c.strokeStyle = '#c48a52'; c.lineWidth = 5.5; c.stroke();
  }
  for (const t of tops) {
    const w = 7;
    c.beginPath();
    c.moveTo(t.x - w, t.y); c.lineTo(t.x - w, t.y - ph + 8); c.lineTo(t.x, t.y - ph); c.lineTo(t.x + w, t.y - ph + 8); c.lineTo(t.x + w, t.y); c.closePath();
    c.fillStyle = lin(c, t.x - w, 0, t.x + w, 0, [[0, '#f6d29e'], [1, '#c48a52']]); c.fill();
    c.strokeStyle = P3.ink; c.lineWidth = 2.2; c.lineJoin = 'round'; c.stroke();
    c.fillStyle = 'rgba(58,34,20,0.18)'; c.beginPath(); c.ellipse(t.x + 4, t.y + 1, 10, 3, 0, 0, Math.PI * 2); c.fill();
  }
}
