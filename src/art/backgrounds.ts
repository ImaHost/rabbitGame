// v3 warm storybook backgrounds ("토끼 마을 수비대"):
//   bg_board      400×560  village meadow at sunset: soft worn path down each of the 5 lanes (80 px
//                          cells, v0.6), carrot rows along the lane borders, faint garden-plot checker
//   bg_enemy_zone 400×240  v0.6: 3 approach rows. Forest edge at dusk on top (big round trees on the lane
//                          borders, 5 dark gaps at x = 40 + 80·lane where monsters emerge, y≈64), then two
//                          shadowed meadow rows with the lane paths; joins bg_board seamlessly
//   bg_side       160×800  side column: forest edge in y 0..240 (lines up with the approach zone), meadow
//                          with village props below; the UI mirrors it for the right side
//   bg_game       720×1280 full-screen backdrop: sunset sky, hills, village, meadow
//   bg_fence      720×44   v3: picket fence / village gate drawn over the base strip (y 852..896)
// The meadow is a function of "world y" (board y=0 is the top of row 0, the enemy zone covers world
// y −240..0); every feature is generated once in world coordinates and drawn into whichever canvas
// it overlaps, so the zone/board seam is invisible.
import { type Ctx, P3, rng, lin, blob, rgba, glow, sparkle } from './util';
import { tree, bush, mushroomHouse, cottage, sunflower, lantern, carrotCrate, carrotTuft, cloud, hills, flower, smallClover, fence, INK } from './scenery';

const CELL = 80, LANES = 5, ROWS = 7, FW = CELL * LANES;   // v0.6: 80 px cells, 400 px wide
const ZONE_H = 240;                                        // 3 approach rows
const WORLD_TOP = -ZONE_H, WORLD_BOTTOM = CELL * ROWS; // -240 .. 560

/** Smooth 1D value noise in [-1, 1] (continuous for negative x too). */
function noise1(seed: number, step: number): (x: number) => number {
  const val = (i: number) => {
    let h = (Math.imul(i, 374761393) + Math.imul(seed, 668265263)) | 0;
    h = Math.imul(h ^ (h >>> 13), 1274126177); h ^= h >>> 16;
    return ((h >>> 0) / 4294967296) * 2 - 1;
  };
  return x => { const t = x / step, i = Math.floor(t), f = t - i, u = f * f * (3 - 2 * f); return val(i) * (1 - u) + val(i + 1) * u; };
}
const NC = [0, 1, 2, 3, 4].map(l => noise1(101 + l, 80));
const NW = [0, 1, 2, 3, 4].map(l => noise1(211 + l, 50));
const pathCenter = (l: number, y: number) => l * CELL + CELL / 2 + 3.5 * NC[l](y);
const pathHalf = (l: number, y: number) => 15 + 2.6 * NW[l](y);

/** Paint the meadow for world rows [y0, y0 + h) into a canvas whose top is world y0. */
function meadow(c: Ctx, y0: number, h: number): void {
  c.save();
  c.translate(0, -y0);
  // base grass: cooler/shadowed near the forest, warmer and brighter toward the village
  c.fillStyle = lin(c, 0, WORLD_TOP, 0, WORLD_BOTTOM, [[0, '#6f9e4a'], [0.2, '#86bb58'], [0.55, '#9bcf64'], [1, '#b0d872']]);
  c.fillRect(0, y0, FW, h);
  const R = rng(4242);
  // mottling (generated over the whole world, drawn where visible)
  for (let i = 0; i < 260; i++) {
    const x = R() * FW, y = WORLD_TOP + R() * (WORLD_BOTTOM - WORLD_TOP), r = 10 + R() * 26;
    const light = R() < 0.5;
    if (y + r < y0 || y - r > y0 + h) continue;
    blob(c, x, y, r, r * 0.6, light ? '#c4e888' : '#5f9440', light ? 0.22 : 0.16);
  }
  // garden-plot checker (very faint)
  for (let l = 0; l < LANES; l++) for (let r = 0; r < ROWS; r++) {
    if ((l + r) % 2) continue;
    c.fillStyle = 'rgba(255,250,210,0.05)'; c.fillRect(l * CELL, r * CELL, CELL, CELL);
  }
  // worn lane paths (soil), soft edges
  for (let l = 0; l < LANES; l++) {
    for (let y = WORLD_TOP + 100; y < WORLD_BOTTOM + 4; y += 3) {
      if (y < y0 - 6 || y > y0 + h + 6) continue;
      const cx = pathCenter(l, y), hw = pathHalf(l, y);
      const a = Math.min(1, (y - (WORLD_TOP + 100)) / 70);
      c.fillStyle = rgba('#d9b07a', 0.10 * a); c.fillRect(cx - hw - 6, y, (hw + 6) * 2, 3);
      c.fillStyle = rgba('#e2bc86', 0.30 * a); c.fillRect(cx - hw, y, hw * 2, 3);
      c.fillStyle = rgba('#ecc994', 0.25 * a); c.fillRect(cx - hw * 0.55, y, hw * 1.1, 3);
    }
  }
  // pebbles in the paths
  for (let i = 0; i < 90; i++) {
    const l = Math.floor(R() * LANES), y = WORLD_TOP + 110 + R() * (WORLD_BOTTOM - WORLD_TOP - 110);
    const x = pathCenter(l, y) + (R() - 0.5) * pathHalf(l, y) * 1.6;
    if (y < y0 - 5 || y > y0 + h + 5) continue;
    c.beginPath(); c.ellipse(x, y, 1.6 + R() * 1.8, 1.1 + R(), 0, 0, Math.PI * 2);
    c.fillStyle = R() < 0.5 ? '#c8a070' : '#f4dcb0'; c.fill();
  }
  // grass blades
  c.lineCap = 'round';
  for (let i = 0; i < 2600; i++) {
    const x = R() * FW, y = WORLD_TOP + R() * (WORLD_BOTTOM - WORLD_TOP);
    if (y < y0 - 8 || y > y0 + h + 2) continue;
    const l = Math.floor(x / CELL), onPath = Math.abs(x - pathCenter(Math.min(4, l), y)) < pathHalf(Math.min(4, l), y) * 0.8 && y > WORLD_TOP + 110;
    if (onPath && R() < 0.85) continue;
    const len = 3 + R() * 5, lean = (R() - 0.5) * 3;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + lean * 0.3, y - len * 0.6, x + lean, y - len);
    c.strokeStyle = R() < 0.55 ? rgba('#4f8a34', 0.55) : rgba('#d4f09a', 0.5); c.lineWidth = 1.1; c.stroke();
  }
  // tiny flowers + clovers away from the lane centers
  for (let i = 0; i < 70; i++) {
    const x = R() * FW, y = WORLD_TOP + 120 + R() * (WORLD_BOTTOM - WORLD_TOP - 120);
    if (y < y0 - 8 || y > y0 + h + 8) continue;
    const l = Math.min(4, Math.floor(x / CELL));
    if (Math.abs(x - pathCenter(l, y)) < pathHalf(l, y) + 6) continue;
    const k = R();
    if (k < 0.45) smallClover(c, x, y, 0.9 + R() * 0.4);
    else flower(c, x, y, 0.8 + R() * 0.4, k < 0.7 ? '#ffffff' : k < 0.85 ? '#ffd0e0' : '#fff0a0');
  }
  // carrot rows along the lane borders (one tuft per cell edge, alternating height)
  for (let b = 1; b < LANES; b++) {
    for (let r = 0; r < ROWS; r++) {
      const y = r * CELL + (b % 2 ? 26 : 56);
      if (y < y0 - 20 || y > y0 + h + 20) continue;
      carrotTuft(c, b * CELL + (R() - 0.5) * 2, y + (R() - 0.5) * 4, 0.72, (R() - 0.5) * 0.3);
    }
  }
  // forest shadow spilling over the top of the meadow
  c.fillStyle = lin(c, 0, -170, 0, 30, [[0, 'rgba(34,40,42,0.42)'], [0.6, 'rgba(34,40,42,0.14)'], [1, 'rgba(34,40,42,0)']]);
  c.fillRect(0, Math.max(y0, -170), FW, 200);
  c.restore();
}

export function drawBoardBg(ctx: Ctx, w = 400, h = 560): void {
  const c = ctx;
  c.save();
  c.scale(w / FW, h / (CELL * ROWS));
  meadow(c, 0, CELL * ROWS);
  // warm sunset light from the upper left + golden glow near the village (bottom)
  c.save();
  c.globalCompositeOperation = 'soft-light';
  c.fillStyle = lin(c, 0, 0, FW, CELL * ROWS, [[0, 'rgba(255,190,120,0.5)'], [1, 'rgba(255,230,160,0.2)']]);
  c.fillRect(0, 0, FW, CELL * ROWS);
  c.restore();
  blob(c, FW / 2, CELL * ROWS + 20, 260, 80, '#ffe6a0', 0.35);
  // fence shadow at the very bottom
  c.fillStyle = lin(c, 0, CELL * ROWS - 18, 0, CELL * ROWS, [[0, 'rgba(74,44,26,0)'], [1, 'rgba(74,44,26,0.28)']]);
  c.fillRect(0, CELL * ROWS - 18, FW, 18);
  c.restore();
}

export function drawEnemyZoneBg(ctx: Ctx, w = 400, h = 240): void {
  const c = ctx;
  c.save();
  c.scale(w / FW, h / ZONE_H);
  // meadow under everything (world −240..0) so the bottom joins the board
  meadow(c, -ZONE_H, ZONE_H);
  // sunset sky band at the very top
  c.fillStyle = lin(c, 0, 0, 0, 52, [[0, '#b98ac9'], [0.4, '#f08a8a'], [0.8, '#ffab7a'], [1, '#ffd7a0']]);
  c.fillRect(0, 0, FW, 52);
  // distant tree line (dusky)
  hills(c, FW, 38, 12, 120, '#7a6a8a', 77);
  c.save(); c.globalAlpha = 0.9;
  for (let i = 0; i < 12; i++) {
    const R = rng(900 + i);
    const x = i * 36 + R() * 18, y = 40 + R() * 8;
    c.beginPath(); c.arc(x, y, 14 + R() * 7, 0, Math.PI * 2); c.fillStyle = '#5a5a6e'; c.fill();
  }
  c.restore();
  // dark forest mass (behind the gaps), fading into the meadow
  c.fillStyle = lin(c, 0, 34, 0, 150, [[0, '#33403a'], [0.55, '#2e3a34'], [0.8, 'rgba(46,58,52,0.55)'], [1, 'rgba(46,58,52,0)']]);
  c.fillRect(0, 34, FW, 116);
  // a path leading out of each gap: lighter soil vanishing into the dark (monsters emerge at y≈64)
  for (let l = 0; l < LANES; l++) {
    const cx = CELL / 2 + l * CELL;
    c.beginPath(); c.moveTo(cx - 5, 64); c.lineTo(cx + 5, 64); c.lineTo(cx + 18, 150); c.lineTo(cx - 18, 150); c.closePath();
    c.fillStyle = lin(c, 0, 64, 0, 150, [[0, 'rgba(160,120,80,0)'], [1, 'rgba(200,160,110,0.38)']]); c.fill();
    // dark hollow where they step out
    blob(c, cx, 62, 20, 12, '#141a18', 0.55);
    // a pair of curious glowing eyes deep in some gaps
    if (l === 1 || l === 3) {
      const ex = cx + (l === 1 ? -8 : 7);
      for (const dx of [-4, 4]) { glow(c, ex + dx, 60, 5, '#ffe080', 0.7); c.beginPath(); c.ellipse(ex + dx, 60, 1.6, 1.1, 0, 0, Math.PI * 2); c.fillStyle = '#fff0a0'; c.fill(); }
    }
  }
  // big round trees on the lane borders (x = 0, 80, ..., 400): trunks frame the 5 gaps
  for (let b = 0; b <= LANES; b++) {
    const x = b * CELL;
    tree(c, x + (b === 0 ? 4 : b === LANES ? -4 : 0), 112, 0.92, 300 + b, { dark: true, leaf: '#3e5a3a', rim: '#ffb47a', trunk: '#4a3226' });
  }
  // canopy band across the top between trees, with warm rim light
  for (let i = 0; i < 16; i++) {
    const R = rng(700 + i);
    const x = i * 27 + R() * 9, y = 22 + R() * 9;
    c.beginPath(); c.arc(x, y, 16 + R() * 5, 0, Math.PI * 2); c.fillStyle = '#34463a'; c.fill();
  }
  for (let i = 0; i < 16; i++) {
    const R = rng(760 + i);
    const x = i * 27 + R() * 9 - 4, y = 12 + R() * 7;
    blob(c, x, y, 11 + R() * 5, 5, '#ffb47a', 0.28);
  }
  // bushes at the tree feet (on the borders, never in a lane center)
  for (let b = 0; b <= LANES; b++) {
    const x = b * CELL;
    bush(c, x - 14, 128, 0.78, '#4f7a3e', true);
    bush(c, x + 14, 130, 0.74, '#5a8a44', true);
  }
  // approach rows (y 80..240): forest-edge undergrowth on the lane borders — ferns, stumps, pebbles, mushrooms
  const R2 = rng(6161);
  for (let b = 0; b <= LANES; b++) {
    const x = b * CELL;
    for (const y of [168, 214]) {
      const k = (b + (y > 200 ? 1 : 0)) % 3;
      const jx = x + (R2() - 0.5) * 8;
      if (k === 0) fern(c, jx, y + 6, 0.8 + R2() * 0.2);
      else if (k === 1) stump(c, jx + (b === 0 ? 6 : b === LANES ? -6 : 0), y + 4, 0.75);
      else { pebble(c, jx - 6, y + 2, 0.9); pebble(c, jx + 5, y + 6, 0.7); }
    }
    if (b > 0 && b < LANES && b % 2) tinyShroom(c, x + 9, 194, 0.9);
  }
  // fireflies
  const R = rng(5150);
  for (let i = 0; i < 12; i++) {
    const x = R() * FW, y = 54 + R() * 120;
    glow(c, x, y, 5, '#fff3a0', 0.6); sparkle(c, x, y, 2, '#fffbe0', 0.9);
  }
  c.restore();
}

function fern(c: Ctx, x: number, gy: number, s: number): void {
  c.save();
  c.lineCap = 'round';
  for (let i = -2; i <= 2; i++) {
    const a = -Math.PI / 2 + i * 0.42;
    const L = (20 - Math.abs(i) * 3) * s;
    c.beginPath(); c.moveTo(x, gy); c.quadraticCurveTo(x + Math.cos(a) * L * 0.6 - i * 2, gy + Math.sin(a) * L * 0.6, x + Math.cos(a) * L, gy + Math.sin(a) * L + Math.abs(i) * 3 * s);
    c.strokeStyle = '#1c2018'; c.lineWidth = 5 * s; c.stroke();
    c.strokeStyle = i % 2 ? '#4f7a3e' : '#5f8f48'; c.lineWidth = 3 * s; c.stroke();
  }
  c.restore();
}
function stump(c: Ctx, x: number, gy: number, s: number): void {
  c.beginPath(); c.moveTo(x - 9 * s, gy); c.lineTo(x - 8 * s, gy - 10 * s); c.lineTo(x + 8 * s, gy - 10 * s); c.lineTo(x + 9 * s, gy); c.closePath();
  c.fillStyle = lin(c, x - 9 * s, 0, x + 9 * s, 0, [[0, '#7a5638'], [1, '#4a3226']]); c.fill();
  c.strokeStyle = '#1c2018'; c.lineWidth = 1.8 * s; c.lineJoin = 'round'; c.stroke();
  c.beginPath(); c.ellipse(x, gy - 10 * s, 8 * s, 3 * s, 0, 0, Math.PI * 2); c.fillStyle = '#c8a070'; c.fill(); c.stroke();
  c.beginPath(); c.ellipse(x, gy - 10 * s, 4 * s, 1.4 * s, 0, 0, Math.PI * 2); c.strokeStyle = 'rgba(74,44,26,0.6)'; c.lineWidth = 1; c.stroke();
}
function pebble(c: Ctx, x: number, gy: number, s: number): void {
  c.beginPath(); c.ellipse(x, gy - 3 * s, 6 * s, 4 * s, 0, 0, Math.PI * 2);
  c.fillStyle = lin(c, 0, gy - 7 * s, 0, gy, [[0, '#b8b0a0'], [1, '#7a7468']]); c.fill();
  c.strokeStyle = '#2a2a24'; c.lineWidth = 1.5 * s; c.stroke();
}
function tinyShroom(c: Ctx, x: number, gy: number, s: number): void {
  c.beginPath(); c.rect(x - 2 * s, gy - 7 * s, 4 * s, 7 * s); c.fillStyle = '#f4e4c4'; c.fill();
  c.strokeStyle = '#1c2018'; c.lineWidth = 1.4 * s; c.stroke();
  c.beginPath(); c.ellipse(x, gy - 8 * s, 6 * s, 4 * s, 0, Math.PI, 0); c.closePath(); c.fillStyle = '#e8505b'; c.fill(); c.stroke();
  c.beginPath(); c.arc(x - 2 * s, gy - 10 * s, 1 * s, 0, Math.PI * 2); c.fillStyle = '#fff6e2'; c.fill();
}

export function drawSideBg(ctx: Ctx, w = 160, h = 800): void {
  const c = ctx;
  const SW = 160;
  c.save();
  c.scale(w / SW, h / 800);
  // meadow
  c.fillStyle = lin(c, 0, 0, 0, 800, [[0, '#6f9e4a'], [0.3, '#8cc25c'], [1, '#a8d470']]);
  c.fillRect(0, 0, SW, 800);
  const R = rng(8080);
  for (let i = 0; i < 110; i++) blob(c, R() * SW, R() * 800, 10 + R() * 20, 8 + R() * 10, R() < 0.5 ? '#c4e888' : '#5f9440', 0.18);
  c.lineCap = 'round';
  for (let i = 0; i < 1100; i++) {
    const x = R() * SW, y = R() * 800, len = 3 + R() * 5, lean = (R() - 0.5) * 3;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + lean * 0.3, y - len * 0.6, x + lean, y - len);
    c.strokeStyle = R() < 0.55 ? rgba('#4f8a34', 0.5) : rgba('#d4f09a', 0.45); c.lineWidth = 1.1; c.stroke();
  }
  // top: sunset sky + forest edge (lines up with the approach zone, local y 0..240)
  c.fillStyle = lin(c, 0, 0, 0, 52, [[0, '#b98ac9'], [0.4, '#f08a8a'], [0.8, '#ffab7a'], [1, '#ffd7a0']]);
  c.fillRect(0, 0, SW, 52);
  hills(c, SW, 38, 10, 120, '#7a6a8a', 79);
  c.fillStyle = lin(c, 0, 34, 0, 240, [[0, '#2c3530'], [0.45, '#2e3a34'], [0.75, 'rgba(44,53,48,0.55)'], [1, 'rgba(44,53,48,0)']]);
  c.fillRect(0, 34, SW, 206);
  for (let i = 0; i < 7; i++) {
    const R3 = rng(720 + i);
    const x = i * 26 + R3() * 8, y = 22 + R3() * 8;
    c.beginPath(); c.arc(x, y, 16 + R3() * 5, 0, Math.PI * 2); c.fillStyle = '#34463a'; c.fill();
    blob(c, x - 3, y - 9, 11, 5, '#ffb47a', 0.26);
  }
  tree(c, 44, 124, 1.15, 41, { dark: true, leaf: '#3e5a3a', rim: '#ffb47a', trunk: '#4a3226' });
  tree(c, 124, 110, 0.95, 42, { dark: true, leaf: '#46623e', rim: '#ffb47a', trunk: '#4a3226' });
  tree(c, 92, 200, 1.05, 43, { dark: true, leaf: '#42603c', rim: '#ffb47a', trunk: '#4a3226' });
  bush(c, 30, 226, 0.95, '#4f7a3e', true);
  bush(c, 140, 232, 0.85, '#5a8a44', true);
  fern(c, 14, 170, 0.9); stump(c, 150, 172, 0.8);
  // village props in the gaps the HUD leaves open
  mushroomHouse(c, 132, 640, 0.95, '#e8505b');
  for (const [x, y] of [[14, 300], [146, 292], [24, 600], [140, 700]] as [number, number][]) { flower(c, x, y, 1.2, '#ffffff'); smallClover(c, x + 8, y + 6, 1); }
  sunflower(c, 22, 672, 0.9, 52);
  lantern(c, 20, 750, 0.95);
  carrotCrate(c, 120, 760, 0.95);
  sunflower(c, 26, 800, 1, 48);
  bush(c, 84, 800, 1, P3.leaf1);
  sunflower(c, 146, 798, 0.85, 40);
  // inner edge (toward the board): soft shade
  c.fillStyle = lin(c, 128, 0, 160, 0, [[0, 'rgba(74,44,26,0)'], [1, 'rgba(74,44,26,0.3)']]);
  c.fillRect(128, 0, 32, 800);
  c.restore();
}

/** Landscape painting shared by bg_game and the title screen. `horizon` = y of the sun / far hills. */
export function landscape(c: Ctx, w: number, h: number, horizon: number, opts: { village?: boolean; sun?: boolean; seed?: number } = {}): void {
  const seed = opts.seed ?? 1;
  // sky
  c.fillStyle = lin(c, 0, 0, 0, horizon + 40, [[0, '#9a7ac0'], [0.3, '#d98aa8'], [0.6, '#f8a88a'], [0.85, '#ffcf98'], [1, '#ffe6b0']]);
  c.fillRect(0, 0, w, horizon + 60);
  if (opts.sun !== false) {
    glow(c, w * 0.62, horizon - 10, 260, '#fff0b0', 0.55);
    c.beginPath(); c.arc(w * 0.62, horizon - 10, 62, 0, Math.PI * 2);
    c.fillStyle = lin(c, 0, horizon - 72, 0, horizon + 52, [[0, '#fff8d8'], [1, '#ffd080']]); c.fill();
  }
  // clouds
  const R = rng(300 + seed);
  for (let i = 0; i < 7; i++) {
    const x = R() * w, y = 60 + R() * (horizon - 160), s = 0.9 + R() * 1.3;
    cloud(c, x, y, s, '#ffe6d6', '#f0a8a0', 0.85);
  }
  // far hills (lavender), mid hills (green with warm rim), near meadow
  hills(c, w, horizon + 10, 50, h, lin(c, 0, horizon - 40, 0, horizon + 60, [[0, '#b892b8'], [1, '#9a86a8']]), 11 + seed);
  hills(c, w, horizon + 60, 60, h, lin(c, 0, horizon, 0, horizon + 140, [[0, '#9cc46a'], [1, '#6f9e4a']]), 12 + seed, '#4a6a34', 2);
  if (opts.village) {
    // village on the mid hill
    cottage(c, w * 0.18, horizon + 66, 1.3, '#e0691a');
    mushroomHouse(c, w * 0.32, horizon + 78, 1.2, '#e8505b');
    cottage(c, w * 0.78, horizon + 62, 1.15, '#c0784a');
    mushroomHouse(c, w * 0.9, horizon + 80, 1.0, '#ff8a2a');
    tree(c, w * 0.06, horizon + 70, 1.4, 51);
    tree(c, w * 0.66, horizon + 74, 1.1, 52, { leaf: '#5a9a3e' });
    // windmill-ish water tower? keep it simple: a flag pole with a carrot banner
  }
  hills(c, w, horizon + 170, 40, h, lin(c, 0, horizon + 120, 0, h, [[0, '#a8d472'], [0.5, '#94c860'], [1, '#7fb452']]), 13 + seed, '#4f7a3a', 2.5);
  // meadow texture
  c.lineCap = 'round';
  for (let i = 0; i < 1400; i++) {
    const x = R() * w, y = horizon + 150 + R() * (h - horizon - 150), len = 4 + R() * 7, lean = (R() - 0.5) * 4;
    c.beginPath(); c.moveTo(x, y); c.quadraticCurveTo(x + lean * 0.3, y - len * 0.6, x + lean, y - len);
    c.strokeStyle = R() < 0.55 ? rgba('#4f8a34', 0.45) : rgba('#e0f8a8', 0.45); c.lineWidth = 1.4; c.stroke();
  }
  for (let i = 0; i < 60; i++) {
    const x = R() * w, y = horizon + 180 + R() * (h - horizon - 180);
    if (R() < 0.5) smallClover(c, x, y, 1.4); else flower(c, x, y, 1.2, R() < 0.5 ? '#ffffff' : '#ffd0e0');
  }
}

export function drawGameBg(ctx: Ctx, w = 720, h = 1280): void {
  const c = ctx;
  landscape(c, w, h, 300, { village: true, seed: 2 });
  // warm wooden table-top for the HUD area at the bottom (behind the dice/bench/shop panels)
  c.fillStyle = lin(c, 0, 880, 0, h, [[0, '#a5703f'], [1, '#7a4a26']]);
  c.fillRect(0, 892, w, h - 892);
  const R = rng(919);
  for (let y = 892; y < h; y += 40) {
    c.fillStyle = rgba('#4a2c1a', 0.35); c.fillRect(0, y, w, 2);
    c.fillStyle = rgba('#ffe0b0', 0.18); c.fillRect(0, y + 2, w, 1);
    for (let i = 0; i < 6; i++) {
      const x = R() * w;
      c.beginPath(); c.moveTo(x, y + 8 + R() * 24); c.lineTo(x + 40 + R() * 80, y + 8 + R() * 24);
      c.strokeStyle = rgba('#4a2c1a', 0.15); c.lineWidth = 1; c.stroke();
    }
  }
}

/** bg_fence 720×44: picket fence across the base strip with a gate in the middle and a plank for the HP bar. */
export function drawFenceBg(ctx: Ctx, w = 720, h = 44): void {
  const c = ctx;
  c.save();
  c.scale(w / 720, h / 44);
  // ground under the fence
  c.fillStyle = lin(c, 0, 20, 0, 44, [[0, '#8cbc58'], [1, '#6f9e4a']]); c.fillRect(0, 22, 720, 22);
  // pickets
  for (let x = 6; x < 720; x += 16) {
    if (x > 330 && x < 390) continue;
    c.beginPath(); c.moveTo(x - 5, 42); c.lineTo(x - 5, 7); c.lineTo(x, 1.5); c.lineTo(x + 5, 7); c.lineTo(x + 5, 42); c.closePath();
    c.fillStyle = lin(c, 0, 0, 0, 42, [[0, '#f6d29e'], [1, '#c48a52']]); c.fill();
    c.strokeStyle = INK; c.lineWidth = 2; c.lineJoin = 'round'; c.stroke();
  }
  // gate posts + arch
  for (const x of [332, 388]) {
    c.beginPath(); c.rect(x - 6, 0, 12, 44); c.fillStyle = lin(c, x - 6, 0, x + 6, 0, [[0, '#c48a52'], [1, '#8a5530']]); c.fill();
    c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
    c.beginPath(); c.arc(x, 1, 6, 0, Math.PI * 2); c.fillStyle = P3.carrot1; c.fill(); c.stroke();
  }
  // rail plank (the HP bar sits on it, y 14..30)
  c.beginPath(); c.rect(-2, 13, 724, 18); c.fillStyle = lin(c, 0, 13, 0, 31, [[0, '#e8b47a'], [0.5, '#c48a52'], [1, '#9a6234']]); c.fill();
  c.strokeStyle = INK; c.lineWidth = 2; c.stroke();
  for (const x of [40, 140, 250, 470, 580, 680]) { c.beginPath(); c.arc(x, 22, 1.8, 0, Math.PI * 2); c.fillStyle = '#5c3519'; c.fill(); }
  c.restore();
}

export { drawTitleBg } from './title';
export const BOARD_CELL = CELL;
