// v3 character gallery (bunnies + enemies) — independent of the UI/background modules.
// Serve with vite and open /art-chars.html. Sections have ids for screenshots.
import { UNITS } from '../game/data/units';
import { ENEMIES } from '../game/data/enemies';
import { drawChibi, drawPortrait } from './chibi';
import { drawEnemy } from './enemies';

const root = document.getElementById('root')!;
const bake = (w: number, h: number, f: (c: CanvasRenderingContext2D) => void) => { const c = document.createElement('canvas'); c.width = w; c.height = h; f(c.getContext('2d')!); return c; };
const UNIT = new Map(UNITS.map(u => [u.id, bake(128, 128, c => drawChibi(c, u, 128))]));
const PORT = new Map(UNITS.map(u => [u.id, bake(160, 160, c => drawPortrait(c, u, 160))]));
const ENEMY = new Map(ENEMIES.map(e => [e.id, bake(112, 112, c => drawEnemy(c, e, 112))]));

function section(id: string, title: string, dark = false): HTMLElement {
  const s = document.createElement('section'); s.id = id; if (dark) s.className = 'dark';
  const h = document.createElement('h2'); h.textContent = title; s.appendChild(h);
  const row = document.createElement('div'); row.className = 'row'; s.appendChild(row);
  root.appendChild(s); return row;
}
function tile(row: HTMLElement, w: number, h: number, draw: (c: CanvasRenderingContext2D) => void, cap = ''): void {
  const fig = document.createElement('figure');
  const cv = document.createElement('canvas'); cv.width = w; cv.height = h;
  const c = cv.getContext('2d')!; c.imageSmoothingEnabled = true; c.imageSmoothingQuality = 'high';
  draw(c); fig.appendChild(cv);
  if (cap) { const f = document.createElement('figcaption'); f.textContent = cap; fig.appendChild(f); }
  row.appendChild(fig);
}
function grass(c: CanvasRenderingContext2D, w: number, h: number): void {
  const g = c.createLinearGradient(0, 0, 0, h); g.addColorStop(0, '#9cc478'); g.addColorStop(1, '#7fae5e');
  c.fillStyle = g; c.fillRect(0, 0, w, h);
}
function unitOn(c: CanvasRenderingContext2D, id: string, cx: number, feetY: number, s: number): void {
  c.fillStyle = 'rgba(40,30,10,0.3)'; c.beginPath(); c.ellipse(cx, feetY, 24 * s / 0.74 * 0.5, 6 * s / 0.74 * 0.5, 0, 0, Math.PI * 2); c.fill();
  c.drawImage(UNIT.get(id)!, cx - 64 * s, feetY - 123 * s, 128 * s, 128 * s);
}

const r1 = section('units1', 'unit_<id> 128×128 (1×) on grass');
for (const u of UNITS) tile(r1, 128, 128, c => { grass(c, 128, 128); unitOn(c, u.id, 64, 123, 1); }, `${u.id} ${u.name} ${u.job} (${u.rarity})`);
const r2 = section('units2', 'unit_<id> at 2×');
for (const u of UNITS) tile(r2, 256, 256, c => { grass(c, 256, 256); c.drawImage(UNIT.get(u.id)!, 0, 0, 256, 256); }, u.id);
const rS = section('unitsSmall', 'board size: 0.5× (64 px) and 0.7× (90 px) — silhouette check (row 1-2: original 10, row 3-4: v0.6 10)');
tile(rS, 10 * 70 + 20, 400, c => {
  grass(c, 720, 400);
  UNITS.forEach((u, i) => {
    const col = i % 10, oy = Math.floor(i / 10) * 200;
    unitOn(c, u.id, 40 + col * 70, oy + 72, 0.5); unitOn(c, u.id, 40 + col * 70, oy + 190, 0.7);
  });
});
// look-alike pairs side by side at 64 px, plus pure silhouettes
const PAIRS: [string, string][] = [['rina', 'gamja'], ['rina', 'bawi'], ['haru', 'jwinun'], ['haru', 'haneul'], ['akane', 'dalbit'], ['sera', 'hodu'], ['momo', 'gamja'], ['momo', 'kkuldanji'], ['sora', 'somsatang'], ['astra', 'dalqueen'], ['noa', 'somsatang'], ['mio', 'dalqueen']];
const rC = section('pairs', 'look-alike check at 64 px (color + silhouette)');
for (const [a, b] of PAIRS) tile(rC, 150, 150, c => {
  grass(c, 150, 70); unitOn(c, a, 38, 66, 0.5); unitOn(c, b, 112, 66, 0.5);
  c.fillStyle = '#f3e6cc'; c.fillRect(0, 75, 150, 75);
  for (const [id, x] of [[a, 38], [b, 112]] as [string, number][]) {
    const sil = document.createElement('canvas'); sil.width = 128; sil.height = 128;
    const s = sil.getContext('2d')!; s.drawImage(UNIT.get(id)!, 0, 0); s.globalCompositeOperation = 'source-in'; s.fillStyle = '#4a2c1a'; s.fillRect(0, 0, 128, 128);
    c.drawImage(sil, x - 32, 146 - 62, 64, 64);
  }
}, `${a} / ${b}`);
const rP = section('portraits', 'portrait_<id> 160×160 (1×) + shop-card crop band (130×74 around y≈76)');
for (const u of UNITS) tile(rP, 160, 160, c => c.drawImage(PORT.get(u.id)!, 0, 0), u.id);
for (const u of UNITS) tile(rP, 130, 74, c => c.drawImage(PORT.get(u.id)!, 0, 76 - 46, 160, 92, 0, 0, 130, 74), u.id);
const rE1 = section('enemies1', 'enemy_<id> 112×112 (1×) — on dirt', true);
for (const e of ENEMIES) tile(rE1, 112, 112, c => { c.fillStyle = '#a88a62'; c.fillRect(0, 0, 112, 112); c.drawImage(ENEMY.get(e.id)!, 0, 0); }, `${e.id} ${e.name}`);
const rE2 = section('enemies2', 'enemy_<id> at 2×', true);
for (const e of ENEMIES) tile(rE2, 224, 224, c => { c.fillStyle = '#a88a62'; c.fillRect(0, 0, 224, 224); c.drawImage(ENEMY.get(e.id)!, 0, 0, 224, 224); }, e.id);
const rE3 = section('enemiesGame', 'in-game scale (0.72 × EnemyDef.scale), bosses at 1.6/1.9 ×0.72; and 40 px lane chips', true);
tile(rE3, 760, 200, c => {
  c.fillStyle = '#a88a62'; c.fillRect(0, 0, 760, 200);
  let x = 10;
  for (const e of ENEMIES) { const s = (e.scale ?? 1) * 0.72; c.drawImage(ENEMY.get(e.id)!, x, 150 - 98 * s, 112 * s, 112 * s); x += 112 * s - 4; }
  ENEMIES.forEach((e, i) => c.drawImage(ENEMY.get(e.id)!, 10 + i * 46, 156, 40, 40));
});
(window as unknown as { __artReady: boolean }).__artReady = true;
