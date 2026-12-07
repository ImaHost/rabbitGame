// Standalone art gallery (no game loop). Serve the repo with vite and open /art-preview.html.
// Textures are produced by the real registerArt() through a tiny fake texture manager, so the
// gallery shows exactly what the game gets. Sections: v2 screen mocks, backgrounds, UI kit (raw
// and 9-sliced at realistic sizes), banner/arrow/divider, icons, dice, frames/cards, fx, characters.
import type Phaser from 'phaser';
import { UNITS } from '../game/data/units';
import { ENEMIES } from '../game/data/enemies';
import { RARITIES, RARITY_LABEL, RARITY_COLOR, type Rarity } from '../game/types';
import { ART, UI_SLICE, ART_ANCHORS, registerArt } from './index';

type Draw = (ctx: CanvasRenderingContext2D) => void;
type Slice = [number, number, number, number];
const root = document.getElementById('root')!;
const SANS = '"DD Sans", system-ui, sans-serif';
const SERIF = '"DD Serif", serif';
const TITLE = '"DD Title", serif';

// ---- texture bank via registerArt --------------------------------------------------------------
const TEX = new Map<string, HTMLCanvasElement>();
const fakeScene = { textures: { exists: (k: string) => TEX.has(k), addCanvas: (k: string, c: HTMLCanvasElement) => { TEX.set(k, c); } } };
const t0 = performance.now();
registerArt(fakeScene as unknown as Phaser.Scene);
const genMs = performance.now() - t0;
const T = (key: string): HTMLCanvasElement => {
  const c = TEX.get(key);
  if (!c) throw new Error(`missing texture ${key}`);
  return c;
};

// ---- helpers -----------------------------------------------------------------------------------
function section(id: string, title: string): HTMLElement {
  const s = document.createElement('section');
  s.id = id;
  const h = document.createElement('h2'); h.textContent = title; s.appendChild(h);
  const row = document.createElement('div'); row.className = 'row'; s.appendChild(row);
  root.appendChild(s);
  return row;
}

function canvas(w: number, h: number, draw: Draw): HTMLCanvasElement {
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  return c;
}

function tile(row: HTMLElement, w: number, h: number, draw: Draw, caption = '', opts: { scale?: number; cls?: string; id?: string } = {}): void {
  const fig = document.createElement('figure');
  const scale = opts.scale ?? 1;
  const src = canvas(w, h, draw);
  const out = document.createElement('canvas');
  out.width = Math.round(w * scale); out.height = Math.round(h * scale);
  if (opts.cls) out.className = opts.cls;
  if (opts.id) fig.id = opts.id;
  const o = out.getContext('2d')!;
  o.imageSmoothingEnabled = true; o.imageSmoothingQuality = 'high';
  o.drawImage(src, 0, 0, out.width, out.height);
  fig.appendChild(out);
  if (caption) { const c = document.createElement('figcaption'); c.textContent = caption; fig.appendChild(c); }
  row.appendChild(fig);
}

/** Phaser-style 9-slice: corners 1:1, edges stretched along one axis, center both. */
function nine(ctx: CanvasRenderingContext2D, src: HTMLCanvasElement, x: number, y: number, w: number, h: number, s: Slice): void {
  const [L, R, Tp, B] = s;
  const sw = src.width, sh = src.height;
  const sx = [0, L, sw - R, sw], sy = [0, Tp, sh - B, sh];
  const dx = [x, x + L, x + w - R, x + w], dy = [y, y + Tp, y + h - B, y + h];
  for (let i = 0; i < 3; i++) for (let j = 0; j < 3; j++) {
    const a = sx[i + 1] - sx[i], b = sy[j + 1] - sy[j], c = dx[i + 1] - dx[i], d = dy[j + 1] - dy[j];
    if (a > 0 && b > 0 && c > 0 && d > 0) ctx.drawImage(src, sx[i], sy[j], a, b, dx[i], dy[j], c, d);
  }
}
const nineKey = (ctx: CanvasRenderingContext2D, key: string, x: number, y: number, w: number, h: number) => nine(ctx, T(key), x, y, w, h, UI_SLICE[key]);

/** Copy of a white texture tinted with `col` (for additive fx). */
function tinted(key: string, col: string): HTMLCanvasElement {
  const s = T(key);
  return canvas(s.width, s.height, c => { c.drawImage(s, 0, 0); c.globalCompositeOperation = 'source-in'; c.fillStyle = col; c.fillRect(0, 0, s.width, s.height); });
}

function text(ctx: CanvasRenderingContext2D, s: string, x: number, y: number, size: number, col: string, opts: { font?: string; weight?: number; align?: CanvasTextAlign; stroke?: string; shadow?: boolean } = {}): void {
  ctx.save();
  ctx.font = `${opts.weight ?? 800} ${size}px ${opts.font ?? SANS}`;
  ctx.textAlign = opts.align ?? 'center'; ctx.textBaseline = 'middle';
  if (opts.shadow) { ctx.shadowColor = 'rgba(0,0,0,0.8)'; ctx.shadowBlur = 4; ctx.shadowOffsetY = 1; }
  if (opts.stroke) { ctx.strokeStyle = opts.stroke; ctx.lineWidth = Math.max(2, size / 7); ctx.lineJoin = 'round'; ctx.strokeText(s, x, y); }
  ctx.fillStyle = col; ctx.fillText(s, x, y);
  ctx.restore();
}

const img = (ctx: CanvasRenderingContext2D, key: string, cx: number, cy: number, w: number, h = w, ox = 0.5, oy = 0.5) =>
  ctx.drawImage(T(key), cx - w * ox, cy - h * oy, w, h);

// ---- game screen mock (SPEC v2 layout) ---------------------------------------------------------
const px = (lane: number) => 130 + (lane + 0.5) * 92;
const py = (y: number) => 216 + (y + 0.5) * 92;

function shopCard(ctx: CanvasRenderingContext2D, x: number, y: number, w: number, h: number, unitIdx: number): void {
  const u = UNITS[unitIdx];
  const r = u.rarity as Rarity;
  const [SL, , ST, SB] = UI_SLICE[ART.frame(r)];
  nine(ctx, T(ART.frame(r)), x, y, w, h, UI_SLICE[ART.frame(r)]);
  const midScale = (h - ST - SB) / (220 - ST - SB);
  const winTop = y + 10, winBot = y + ST + (158 - ST) * midScale;
  const winH = winBot - winTop, winW = w - 20;
  const ps = winW / 160, cropH = Math.min(160, winH / ps), cropY = Math.max(0, Math.min(160 - cropH, 76 - cropH / 2));
  ctx.drawImage(T(ART.portrait(u.id)), 0, cropY, 160, cropH, x + 10, winTop, winW, winH);
  const plateY = y + h - SB + 27;
  text(ctx, u.name, x + 16, plateY, 19, '#ece6d6', { align: 'left' });
  const price = `${[3, 5, 8, 12, 18][RARITIES.indexOf(r)]}`;
  text(ctx, price, x + w - 14, plateY, 20, '#f3dc8e', { align: 'right' });
  ctx.font = `800 20px ${SANS}`;
  img(ctx, ART.icon.gold, x + w - 28 - ctx.measureText(price).width, plateY, 22);
  // rarity tag
  ctx.save();
  ctx.font = `800 13px ${SANS}`;
  const lab = RARITY_LABEL[r], tw = ctx.measureText(lab).width + 10;
  ctx.fillStyle = 'rgba(5,6,11,0.8)'; ctx.fillRect(x + 12, winBot - 20, tw, 18);
  ctx.fillStyle = '#' + RARITY_COLOR[r].toString(16).padStart(6, '0'); ctx.fillRect(x + 12, winBot - 20, 2, 18);
  ctx.restore();
  text(ctx, lab, x + 17 + (tw - 10) / 2 + 1, winBot - 11, 13, '#ece6d6');
  void SL;
}

function mockGame(ctx: CanvasRenderingContext2D, combo: boolean): void {
  ctx.drawImage(T(ART.bg.game), 0, 0);
  // side columns (right one mirrored), enemy zone, board
  ctx.drawImage(T(ART.bg.side), 0, 64, 130, 828);
  ctx.save(); ctx.translate(720, 0); ctx.scale(-1, 1); ctx.drawImage(T(ART.bg.side), 0, 64, 130, 828); ctx.restore();
  ctx.drawImage(T(ART.bg.enemyZone), 130, 64);
  ctx.drawImage(T(ART.bg.board), 130, 216);
  // thin gold frame around the field
  ctx.strokeStyle = 'rgba(201,162,74,0.55)'; ctx.lineWidth = 1; ctx.strokeRect(129.5, 63.5, 461, 829);
  ctx.strokeStyle = 'rgba(0,0,0,0.6)'; ctx.lineWidth = 2; ctx.strokeRect(127, 61, 466, 834);

  // top bar
  nineKey(ctx, ART.ui.panel, 4, 2, 712, 58);
  text(ctx, '웨이브', 30, 31, 18, '#8f8aa3', { align: 'left', weight: 600 });
  text(ctx, '3', 92, 31, 26, '#f3dc8e', { align: 'left', font: TITLE });
  text(ctx, '/20', 110, 33, 18, '#8f8aa3', { align: 'left', weight: 600 });
  img(ctx, ART.icon.heart, 300, 31, 34); text(ctx, '20/20', 322, 32, 22, '#ece6d6', { align: 'left' });
  img(ctx, ART.icon.gold, 452, 31, 34); text(ctx, '13', 474, 32, 22, '#f3dc8e', { align: 'left' });
  img(ctx, ART.icon.shard, 590, 31, 34); text(ctx, '2', 612, 32, 22, '#c9c2ff', { align: 'left' });

  // left column: deploy count + combo guide button; right column: relics
  nineKey(ctx, ART.ui.panel, 10, 76, 110, 78);
  text(ctx, '배치', 65, 98, 15, '#8f8aa3', { weight: 600 });
  text(ctx, '4/6', 65, 128, 26, '#ece6d6');
  nineKey(ctx, ART.ui.btnDark, 10, 164, 110, 56);
  img(ctx, ART.icon2.dice, 36, 192, 30); text(ctx, '족보', 80, 193, 18, '#f3dc8e', { font: SERIF });
  nineKey(ctx, ART.ui.btnDark, 10, 228, 110, 44);
  img(ctx, ART.icon2.info, 34, 250, 24); text(ctx, '정보', 78, 251, 15, '#ece6d6', { weight: 600 });
  text(ctx, '유물', 655, 90, 15, '#8f8aa3', { weight: 600 });
  for (let i = 0; i < 3; i++) {
    nineKey(ctx, ART.ui.inset, 627, 104 + i * 66, 56, 56);
    if (i < 2) img(ctx, [ART.icon2.crown, ART.icon.star][i], 655, 132 + i * 66, 36);
  }

  // enemy zone: lane previews (prep) or walking enemies (combo mock shows prep too)
  text(ctx, '다음 웨이브', 360, 76, 13, '#8f8aa3', { weight: 600, shadow: true });
  const lanes: { items: [string, number, 'n' | 'e' | 'b'][] }[] = [
    { items: [['goblin', 3, 'n'], ['bat', 1, 'n']] }, { items: [['slime', 2, 'n']] },
    { items: [['bigSlime', 1, 'b']] }, { items: [] }, { items: [['orc', 1, 'e'], ['slime', 2, 'n']] },
  ];
  lanes.forEach((ln, l) => {
    const cx = px(l);
    let y = 96;
    for (const [id, n, k] of ln.items) {
      const e = ENEMIES.find(q => q.id === id)!;
      if (k === 'b') {
        const g = tinted(ART.fx2.glow, '#ff3048');
        ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.55; ctx.drawImage(g, cx - 56, y + 2 - 20, 112, 112); ctx.restore();
        nineKey(ctx, ART.ui.chipBoss, cx - 42, y, 84, 88);
        ctx.drawImage(T(ART.enemy(e.id)), cx - 34, y + 2, 68, 68);
        text(ctx, '보스', cx, y + 76, 14, '#ffd0d4', { font: SERIF });
        y += 92;
      } else {
        nineKey(ctx, k === 'e' ? ART.ui.chipElite : ART.ui.chip, cx - 40, y, 80, 36);
        ctx.drawImage(T(ART.enemy(e.id)), cx - 40, y - 3, 40, 40);
        if (k === 'e') img(ctx, ART.icon2.crown, cx - 30, y + 4, 16);
        text(ctx, `×${n}`, cx + 18, y + 19, 18, k === 'e' ? '#f3dc8e' : '#ece6d6');
        y += 40;
      }
    }
    if (ln.items.length) {
      const total = ln.items.reduce((a, b) => a + b[1], 0);
      const big = total >= 3;
      if (big) { const g = tinted(ART.fx2.glow, '#ff7a3c'); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.35; ctx.drawImage(g, cx - 30, 160, 60, 60); ctx.restore(); }
      img(ctx, ART.ui.arrowDown, cx, 190, 30, 42);
    }
  });

  // units on the board (feet at the anchor) and enemies on the paths
  const placed: [string, number, number, number][] = [['rina', 1, 4, 2], ['momo', 0, 6, 1], ['mio', 3, 5, 1], ['sera', 2, 6, 3], ['haru', 4, 4, 1], ['akane', 2, 3, 2]];
  for (const [id, lane, row] of placed) {
    const s = 0.74;
    ctx.fillStyle = 'rgba(0,0,0,0.4)'; ctx.beginPath(); ctx.ellipse(px(lane), py(row) + 34, 26, 7, 0, 0, Math.PI * 2); ctx.fill();
    ctx.drawImage(T(ART.unit(id)), px(lane) - 64 * s, py(row) + 34 - ART_ANCHORS.unit.feetY * s, 128 * s, 128 * s);
  }
  const foes: [string, number, number][] = [['slime', 1, 1.2], ['goblin', 0, 2.4], ['orc', 4, 0.6], ['bat', 3, 1.9], ['splitSlime', 2, 0.4]];
  for (const [id, lane, y] of foes) {
    const e = ENEMIES.find(q => q.id === id)!;
    const s = (e.scale ?? 1) * 0.72;
    ctx.drawImage(T(ART.enemy(id)), px(lane) - 56 * s, py(y) - 60 * s, 112 * s, 112 * s);
    ctx.fillStyle = '#0a0c14'; ctx.fillRect(px(lane) - 24, py(y) - 44, 48, 6);
    ctx.fillStyle = '#d9475a'; ctx.fillRect(px(lane) - 23, py(y) - 43, 34, 4);
  }

  // base strip
  ctx.drawImage(T(ART.ui.divider), 160, 860, 400, 16);
  text(ctx, '기지', 64, 878, 16, '#8f8aa3', { weight: 600 });
  nineKey(ctx, ART.ui.inset, 100, 870, 560, 18);
  ctx.fillStyle = '#c2364a'; ctx.fillRect(103, 873, 554 * 0.85, 12);
  ctx.fillStyle = 'rgba(255,255,255,0.2)'; ctx.fillRect(103, 873, 554 * 0.85, 3);
  img(ctx, ART.icon.heart, 680, 879, 24);

  // dice tray
  nineKey(ctx, ART.ui.panel, 8, 896, 704, 92);
  const vals = combo ? [5, 5, 5] : [2, 5, 3];
  for (let i = 0; i < 3; i++) {
    const x = 60 + i * 92;
    nineKey(ctx, ART.ui.inset, x - 38, 904, 76, 76);
    if (combo) { const g = tinted(ART.fx2.glow, '#f3c84a'); ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6; ctx.drawImage(g, x - 50, 892, 100, 100); ctx.restore(); }
    img(ctx, ART.die(vals[i]), x, 942, 66);
  }
  ctx.fillStyle = 'rgba(201,162,74,0.35)'; ctx.fillRect(380, 912, 1, 60);
  text(ctx, combo ? '트리플' : '족보 없음', 546, 924, combo ? 24 : 20, combo ? '#ffe08a' : '#8f8aa3', { font: SERIF });
  text(ctx, combo ? '+25 골드' : '+10 골드', 546, 952, 20, '#f3dc8e');
  text(ctx, combo ? '최고 등급 유닛 1칸 보장' : '주사위를 눌러 다시 굴리기 · 무료 1회', 546, 975, 13, '#8f8aa3', { weight: 600 });

  // bench
  nineKey(ctx, ART.ui.panel, 8, 992, 704, 78);
  text(ctx, '대기석', 62, 1020, 15, '#8f8aa3', { weight: 600 });
  text(ctx, '1/4', 62, 1046, 20, '#ece6d6');
  for (let i = 0; i < 4; i++) nineKey(ctx, ART.ui.inset, 122 + i * 78, 999, 66, 64);
  ctx.drawImage(T(ART.unit('sora')), 122 - 4, 999 - 8, 74, 74);

  // shop: 3 cards + reroll (gold) + level (arcane)
  nineKey(ctx, ART.ui.panel, 8, 1076, 704, 140);
  shopCard(ctx, 18, 1078, 150, 136, 0);
  shopCard(ctx, 174, 1078, 150, 136, 4);
  shopCard(ctx, 330, 1078, 150, 136, 8);
  nineKey(ctx, ART.ui.btnGold, 490, 1086, 210, 58);
  img(ctx, ART.icon.reroll, 520, 1115, 32);
  text(ctx, '새로고침', 600, 1106, 20, '#1d1508');
  text(ctx, '2골드', 600, 1129, 14, '#3a2a10', { weight: 600 });
  nineKey(ctx, ART.ui.btnArcane, 490, 1150, 150, 58);
  text(ctx, '상점 Lv.1', 565, 1170, 19, '#ece6d6');
  text(ctx, '레벨업 4골드', 565, 1193, 13, '#d8d4ff', { weight: 600 });
  nineKey(ctx, ART.ui.btnDark, 646, 1150, 54, 58);
  text(ctx, '%', 673, 1179, 20, '#f3dc8e');

  // action bar
  nineKey(ctx, ART.ui.btnGold, 180, 1222, 360, 54);
  text(ctx, '전투 시작', 360, 1250, 24, '#1d1508', { font: SERIF });
  nineKey(ctx, ART.ui.btnDark, 560, 1226, 140, 46);
  img(ctx, ART.icon2.speed, 590, 1249, 26); text(ctx, '2배속', 642, 1250, 17, '#ece6d6');

  if (combo) {
    // combo announcement over the board
    const cy = 520;
    ctx.save(); ctx.fillStyle = 'rgba(255,230,160,0.08)'; ctx.fillRect(0, 0, 720, 1280); ctx.restore();
    const ray = tinted(ART.fx2.ray, '#ffd36a');
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.85;
    ctx.translate(360, cy); ctx.rotate(0.2); ctx.drawImage(ray, -260, -260, 520, 520); ctx.restore();
    const glowT = tinted(ART.fx2.glow, '#ffb84a');
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.6; ctx.drawImage(glowT, 360 - 200, cy - 120, 400, 240); ctx.restore();
    const ring = tinted(ART.fx2.ring, '#ffe2a0');
    ctx.save(); ctx.globalCompositeOperation = 'lighter'; ctx.globalAlpha = 0.5; ctx.drawImage(ring, 360 - 170, cy - 170, 340, 340); ctx.restore();
    ctx.drawImage(T(ART.ui.banner), 360 - 280, cy - 60);
    text(ctx, '트리플!', 360, cy - 6, 40, '#ffe08a', { font: SERIF, stroke: '#2a1a04' });
    text(ctx, '+10 골드 · 레전더리 확정', 360, cy + 27, 16, '#ece6d6', { weight: 600, shadow: true });
    const sp = tinted(ART.fx2.spark, '#fff0c0');
    ctx.save(); ctx.globalCompositeOperation = 'lighter';
    for (const [x, y, s] of [[170, 450, 30], [560, 470, 24], [240, 610, 18], [520, 600, 28], [410, 420, 16], [130, 560, 14], [600, 540, 18]] as [number, number, number][]) ctx.drawImage(sp, x - s / 2, y - s / 2, s, s);
    ctx.restore();
    for (let i = 0; i < 7; i++) img(ctx, ART.icon.gold, 250 + i * 37 + (i % 2) * 8, 600 + (i % 3) * 18, 26);
  }
}

// ---- build the page ----------------------------------------------------------------------------
async function main(): Promise<void> {
  try { await Promise.all(['600 20px "DD Sans"', '800 20px "DD Sans"', '800 20px "DD Serif"', '700 20px "DD Title"'].map(f => document.fonts.load(f))); } catch { /* fallback fonts */ }
  document.getElementById('timing')!.textContent = `registerArt: ${TEX.size} textures in ${genMs.toFixed(0)} ms`;

  const rMock = section('mock', 'v2 game screen mock (720×1280, SPEC v2 layout) — prep, and the triple-combo moment');
  tile(rMock, 720, 1280, ctx => mockGame(ctx, false), 'prep', { id: 'mock-prep' });
  tile(rMock, 720, 1280, ctx => mockGame(ctx, true), 'combo (triple)', { id: 'mock-combo' });

  const rT = section('title', 'bg_title 720×1280 (with logo + button mock) · bg_game 720×1280');
  tile(rT, 720, 1280, ctx => {
    ctx.drawImage(T(ART.bg.title), 0, 0);
    text(ctx, 'DICE DEFENSE', 360, 380, 72, '#f3dc8e', { font: TITLE, stroke: '#1a1206' });
    text(ctx, '주사위 소환 디펜스 (가제)', 360, 450, 24, '#ece6d6', { font: SERIF, shadow: true });
    ctx.drawImage(T(ART.ui.divider), 160, 480, 400, 16);
    nineKey(ctx, ART.ui.btnGold, 210, 930, 300, 72); text(ctx, '게임 시작', 360, 965, 28, '#1d1508', { font: SERIF });
    for (let i = 0; i < 3; i++) { nineKey(ctx, i === 1 ? ART.ui.btnArcane : ART.ui.btnDark, 120 + i * 164, 1030, 152, 52); text(ctx, ['쉬움', '보통', '어려움'][i], 196 + i * 164, 1056, 20, '#ece6d6'); }
    nineKey(ctx, ART.ui.btnDark, 210, 1100, 300, 60); img(ctx, ART.icon.shard, 280, 1130, 30); text(ctx, '강화', 372, 1131, 22, '#ece6d6', { font: SERIF });
    text(ctx, '폰트: Pretendard · 배민 주아체 (OFL) · 아이콘: game-icons.net (CC BY 3.0)', 360, 1250, 12, '#5f5b74', { weight: 600 });
  }, 'bg_title + logo mock', { id: 'title-mock' });
  tile(rT, 720, 1280, ctx => ctx.drawImage(T(ART.bg.title), 0, 0), 'bg_title raw', { scale: 0.5 });
  tile(rT, 720, 1280, ctx => ctx.drawImage(T(ART.bg.game), 0, 0), 'bg_game', { scale: 0.5 });

  const rB = section('field', 'v0.6: bg_enemy_zone 400×240 (3 approach rows) + bg_board 400×560 (stacked, seam check) · bg_side 160×800 (+ mirrored)');
  tile(rB, 400, 800, ctx => { ctx.drawImage(T(ART.bg.enemyZone), 0, 0); ctx.drawImage(T(ART.bg.board), 0, 240); }, 'zone + board', { id: 'field-stack' });
  tile(rB, 400, 560, ctx => ctx.drawImage(T(ART.bg.board), 0, 0), 'bg_board');
  tile(rB, 400, 240, ctx => ctx.drawImage(T(ART.bg.enemyZone), 0, 0), 'bg_enemy_zone');
  tile(rB, 160, 800, ctx => ctx.drawImage(T(ART.bg.side), 0, 0), 'bg_side');
  tile(rB, 160, 800, ctx => { ctx.translate(160, 0); ctx.scale(-1, 1); ctx.drawImage(T(ART.bg.side), 0, 0); }, 'mirrored');

  const rV = section('village', 'v0.6: item_<id> 96×96 · bld_<id>_<stage> 260×240 (stage 0 site … 3 max) · bg_village 720×1280');
  for (const id of ['carrotSword', 'acornHelm', 'featherBoots', 'honeyPotion', 'cloverCharm', 'stickyJam', 'thornVest', 'goldenCarrot']) tile(rV, 96, 96, ctx => ctx.drawImage(T(ART.item(id)), 0, 0), id);
  for (const id of ['townHall', 'carrotBarn', 'fence', 'trainingYard', 'market', 'cloverShrine', 'library', 'bunnySchool']) {
    tile(rV, 4 * 260, 240, ctx => { for (let st = 0; st < 4; st++) ctx.drawImage(T(ART.building(id, st)), st * 260, 0); }, id, { scale: 0.5 });
  }
  tile(rV, 720, 1280, ctx => ctx.drawImage(T(ART.bg.village), 0, 0), 'bg_village', { scale: 0.5 });

  const rK = section('kit', 'UI kit raw textures (1× and 2×) — panel, inset, buttons, chips');
  const kit = [ART.ui.panel, ART.ui.inset, ART.ui.btnGold, ART.ui.btnDark, ART.ui.btnArcane, ART.ui.chip, ART.ui.chipElite, ART.ui.chipBoss];
  for (const k of kit) { const s = T(k); tile(rK, s.width, s.height, ctx => ctx.drawImage(s, 0, 0), `${k} ${s.width}×${s.height}`, { cls: 'checker' }); }
  for (const k of kit) { const s = T(k); tile(rK, s.width, s.height, ctx => ctx.drawImage(s, 0, 0), '', { cls: 'checker', scale: 2 }); }

  const rN = section('nine', '9-slice at realistic sizes (UI_SLICE insets)');
  tile(rN, 1000, 560, ctx => {
    ctx.fillStyle = '#0b0d16'; ctx.fillRect(0, 0, 1000, 560);
    nineKey(ctx, ART.ui.panel, 10, 10, 680, 140);
    text(ctx, 'ui_panel 680×140', 350, 80, 22, '#ece6d6');
    nineKey(ctx, ART.ui.panel, 710, 10, 280, 300);
    text(ctx, '족보', 850, 50, 26, '#f3dc8e', { font: SERIF });
    ctx.drawImage(T(ART.ui.divider), 730, 72, 240, 12);
    for (let i = 0; i < 3; i++) {
      for (let d = 0; d < 3; d++) img(ctx, ART.die([[3, 3, 5], [2, 3, 4], [5, 5, 5]][i][d]), 760 + d * 40, 118 + i * 62, 36);
      text(ctx, ['페어', '스트레이트', '트리플'][i], 900, 118 + i * 62, 17, ['#8cf0b4', '#8fe6ff', '#ffe08a'][i], { font: SERIF });
    }
    nineKey(ctx, ART.ui.inset, 20, 170, 80, 80); img(ctx, ART.die(6), 60, 210, 66);
    nineKey(ctx, ART.ui.inset, 110, 170, 66, 66); nineKey(ctx, ART.ui.inset, 186, 170, 120, 48); nineKey(ctx, ART.ui.inset, 316, 170, 360, 20);
    nineKey(ctx, ART.ui.btnGold, 20, 270, 300, 64); text(ctx, '전투 시작', 170, 302, 26, '#1d1508', { font: SERIF });
    nineKey(ctx, ART.ui.btnDark, 340, 270, 300, 64); text(ctx, '돌아가기', 490, 302, 24, '#ece6d6', { font: SERIF });
    nineKey(ctx, ART.ui.btnArcane, 20, 350, 300, 64); text(ctx, '상점 레벨업', 170, 382, 24, '#ece6d6');
    nineKey(ctx, ART.ui.btnGold, 340, 350, 140, 40); text(ctx, '구매', 410, 370, 18, '#1d1508');
    nineKey(ctx, ART.ui.btnDark, 490, 350, 100, 36); text(ctx, '판매', 540, 368, 16, '#ece6d6');
    nineKey(ctx, ART.ui.btnArcane, 600, 350, 80, 32); text(ctx, '확률', 640, 366, 14, '#ece6d6');
    nineKey(ctx, ART.ui.chip, 20, 440, 150, 36); ctx.drawImage(T(ART.enemy('goblin')), 22, 437, 40, 40); text(ctx, '×3', 120, 458, 20, '#ece6d6');
    nineKey(ctx, ART.ui.chipElite, 190, 440, 150, 36); ctx.drawImage(T(ART.enemy('orc')), 192, 437, 40, 40); img(ctx, ART.icon2.crown, 205, 444, 16); text(ctx, '×1', 290, 458, 20, '#f3dc8e');
    nineKey(ctx, ART.ui.chipBoss, 360, 420, 110, 110); ctx.drawImage(T(ART.enemy('kingSlime')), 375, 420, 80, 80); text(ctx, '보스', 415, 512, 16, '#ffd0d4', { font: SERIF });
    nineKey(ctx, ART.ui.chip, 490, 440, 80, 36); text(ctx, '×12', 530, 458, 18, '#ece6d6');
    nineKey(ctx, ART.ui.chipElite, 580, 440, 64, 32); nineKey(ctx, ART.ui.chipBoss, 654, 440, 64, 32);
    nineKey(ctx, ART.ui.panel, 710, 330, 280, 200);
    text(ctx, '리나', 850, 370, 26, '#ece6d6', { font: SERIF });
    text(ctx, '일반 · 수호', 850, 400, 15, '#8f8aa3', { weight: 600 });
    ctx.drawImage(T(ART.ui.divider), 730, 420, 240, 12);
    nineKey(ctx, ART.ui.btnDark, 740, 450, 220, 52); img(ctx, ART.icon.gold, 790, 476, 26); text(ctx, '판매 +3', 870, 477, 20, '#ece6d6');
  }, '', { id: 'nine-demo' });

  const rO = section('banner', 'ui_banner 560×120 · ui_arrow_down 40×56 · ui_divider 400×16');
  tile(rO, 560, 120, ctx => ctx.drawImage(T(ART.ui.banner), 0, 0), 'ui_banner raw', { cls: 'checker' });
  tile(rO, 600, 160, ctx => {
    ctx.drawImage(T(ART.bg.board), 0, 200, 400, 140, 0, 0, 600, 160);
    ctx.drawImage(T(ART.ui.banner), 20, 20);
    text(ctx, '스트레이트!', 300, 74, 38, '#8fe6ff', { font: SERIF, stroke: '#04121a' });
    text(ctx, '+4 골드 · 무료 새로고침', 300, 107, 15, '#ece6d6', { weight: 600, shadow: true });
  }, 'banner over the board');
  tile(rO, 40, 56, ctx => ctx.drawImage(T(ART.ui.arrowDown), 0, 0), 'arrow 1×', { cls: 'checker' });
  tile(rO, 40, 56, ctx => ctx.drawImage(T(ART.ui.arrowDown), 0, 0), 'arrow 2× on black', { cls: 'black', scale: 2 });
  tile(rO, 400, 16, ctx => ctx.drawImage(T(ART.ui.divider), 0, 0), 'ui_divider', { cls: 'black' });

  const rI = section('icons', 'icon_* and icon2 48×48 — 1×, 0.6× (≈29 px), 2× on a panel color');
  const icons = [...Object.values(ART.icon), ...Object.values(ART.icon2)];
  for (const k of icons) tile(rI, 48, 48, ctx => ctx.drawImage(T(k), 0, 0), k.replace('icon_', ''), { cls: 'checker' });
  tile(rI, 60 * icons.length, 60, ctx => { ctx.fillStyle = '#171d30'; ctx.fillRect(0, 0, 60 * icons.length, 60); icons.forEach((k, i) => ctx.drawImage(T(k), 15 + i * 60, 15, 29, 29)); }, 'at 29 px on #171d30');
  tile(rI, 100 * icons.length, 104, ctx => { ctx.fillStyle = '#171d30'; ctx.fillRect(0, 0, 100 * icons.length, 104); icons.forEach((k, i) => ctx.drawImage(T(k), 4 + i * 100, 4, 96, 96)); }, '2×', { id: 'icons-2x' });

  const rD = section('dice', 'die_1..6 80×80 — 1×, then 70 / 54 px in tray insets');
  for (let n = 1; n <= 6; n++) tile(rD, 80, 80, ctx => ctx.drawImage(T(ART.die(n)), 0, 0), `die_${n}`, { cls: 'checker' });
  tile(rD, 6 * 84 + 8, 180, ctx => {
    nineKey(ctx, ART.ui.panel, 0, 0, 6 * 84 + 8, 180);
    for (let n = 1; n <= 6; n++) { nineKey(ctx, ART.ui.inset, 8 + (n - 1) * 84, 10, 80, 80); img(ctx, ART.die(n), 48 + (n - 1) * 84, 50, 70); }
    for (let n = 1; n <= 6; n++) { nineKey(ctx, ART.ui.inset, 16 + (n - 1) * 84, 104, 64, 64); img(ctx, ART.die(n), 48 + (n - 1) * 84, 136, 54); }
  }, 'tray', { id: 'dice-tray' });

  const rF = section('frames', 'frame_<rarity> 168×220 raw · shop cards as the UI 9-slices them (150×136) · full-size card');
  for (const r of RARITIES) tile(rF, 168, 220, ctx => ctx.drawImage(T(ART.frame(r)), 0, 0), r, { cls: 'checker' });
  tile(rF, 5 * 158 + 8, 152, ctx => {
    ctx.fillStyle = '#171d30'; ctx.fillRect(0, 0, 5 * 158 + 8, 152);
    const pick = [0, 2, 4, 6, 8];
    pick.forEach((ui, i) => shopCard(ctx, 8 + i * 158, 8, 150, 136, ui));
  }, 'shop cards 150×136', { id: 'cards' });
  tile(rF, 168, 220, ctx => {
    const u = UNITS[9];
    ctx.drawImage(T(ART.frame(u.rarity as Rarity)), 0, 0);
    const L = ART_ANCHORS.frame.portrait;
    ctx.drawImage(T(ART.portrait(u.id)), L.x, L.y, L.w, L.h);
    text(ctx, u.name, 84, 186, 20, '#ece6d6', { font: SERIF });
  }, 'full card');

  const rX = section('fx', 'fx_* 64×64 (×1.5) on black and ADD on the board · fx2: ray 256, ring 128, spark 32, glow 128');
  const fxs = Object.values(ART.fx);
  for (const k of fxs) tile(rX, 64, 64, ctx => ctx.drawImage(T(k), 0, 0), k.replace('fx_', ''), { cls: 'black', scale: 1.5 });
  tile(rX, 64 * fxs.length, 64, ctx => {
    ctx.drawImage(T(ART.bg.board), 0, 300, 400, 64, 0, 0, 64 * fxs.length, 64);
    ctx.globalCompositeOperation = 'lighter';
    fxs.forEach((k, i) => ctx.drawImage(T(k), i * 64, 0));
  }, 'ADD on board', { scale: 1.5 });
  for (const k of Object.values(ART.fx2)) { const s = T(k); tile(rX, s.width, s.height, ctx => ctx.drawImage(s, 0, 0), `${k} ${s.width}`, { cls: 'black' }); }
  tile(rX, 256, 256, ctx => {
    ctx.fillStyle = '#0b0d16'; ctx.fillRect(0, 0, 256, 256);
    ctx.globalCompositeOperation = 'lighter';
    ctx.drawImage(tinted(ART.fx2.ray, '#5fd890'), 0, 0);
    ctx.drawImage(tinted(ART.fx2.ring, '#8fe6ff'), 64, 64);
    ctx.drawImage(tinted(ART.fx2.glow, '#6f63ff'), 64, 64);
    ctx.drawImage(tinted(ART.fx2.spark, '#ffe08a'), 112, 112);
  }, 'tinted + ADD');

  // characters (unchanged drawings) on the new floor
  const rU = section('chars', 'v3 bunnies + enemies: unit_<id> 128×128, portrait_<id> 160×160, enemy_<id> 112×112 (full character gallery: /art-chars.html)');
  for (const u of UNITS) tile(rU, 128, 128, ctx => { ctx.drawImage(T(ART.bg.board), 0, 92, 128, 128, 0, 0, 128, 128); ctx.drawImage(T(ART.unit(u.id)), 0, 0); }, u.id);
  for (const u of UNITS) tile(rU, 160, 160, ctx => ctx.drawImage(T(ART.portrait(u.id)), 0, 0), '', { cls: 'checker', scale: 0.7 });
  for (const e of ENEMIES) tile(rU, 112, 112, ctx => { ctx.drawImage(T(ART.bg.enemyZone), 40, 30, 112, 112, 0, 0, 112, 112); ctx.drawImage(T(ART.enemy(e.id)), 0, 0); }, e.id);

  (window as unknown as { __artReady: boolean }).__artReady = true;
}

void main();
