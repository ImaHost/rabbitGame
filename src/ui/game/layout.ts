// Game scene layout (logical px, SPEC "v0.6 design"). 720×1280 portrait.
// 80 px cells; 3 approach rows (y 56..296) above the 5×7 board (y 296..856); 160 px side columns.
import { LANES, ROWS } from '../../game/types';

export const W = 720;
export const H = 1280;
export const TOP = { y0: 0, y1: 56 };
export const CELL = 80;
export const APPROACH_ROWS = 3;
export const BOARD = { x0: 160, y0: 296, x1: 160 + CELL * LANES, y1: 296 + CELL * ROWS }; // 160..560 × 296..856
export const ZONE = { x0: BOARD.x0, x1: BOARD.x1, y0: BOARD.y0 - CELL * APPROACH_ROWS, y1: BOARD.y0 }; // 56..296 approach rows
export const BASE = { y0: 860, y1: 892 };
export const DICE = { y0: 898, y1: 986 };
export const BENCH = { y0: 992, y1: 1070 };
export const SHOP = { y0: 1076, y1: 1216 };
export const ACTION = { y0: 1222, y1: 1278 };
/** Side columns: left 0..160 (deploy, synergies, 족보), right 560..720 (relics, bag). */
export const SIDE = { y0: TOP.y1, y1: 892, lx: 80, rx: 640, w: 160 };

/** px(lane) = 160 + (lane + 0.5) × 80 */
export const laneX = (lane: number) => BOARD.x0 + CELL * (lane + 0.5);
/** py(y) = 296 + (y + 0.5) × 80 — also valid for negative y (approach rows). */
export const rowY = (y: number) => BOARD.y0 + CELL * (y + 0.5);
export const cellCenter = (lane: number, row: number) => ({ x: laneX(lane), y: rowY(row) });

export function cellAt(x: number, y: number): { lane: number; row: number } | null {
  if (x < BOARD.x0 || x >= BOARD.x1 || y < BOARD.y0 || y >= BOARD.y1) return null;
  return { lane: Math.floor((x - BOARD.x0) / CELL), row: Math.floor((y - BOARD.y0) / CELL) };
}

/** Bench strip (wider than the board so 6 slots still fit a bench-scale bunny). */
export const BENCH_X = { x0: 140, x1: 590 };
/** Bench slot geometry for n slots. */
export function benchSlots(n: number): { x: number; y: number; w: number; h: number }[] {
  const h = 66;
  const gap = n > 5 ? 8 : 10;
  const avail = BENCH_X.x1 - BENCH_X.x0;
  const w = Math.min(84, Math.floor((avail - gap * (n - 1)) / n));
  const total = n * w + (n - 1) * gap;
  const x0 = BENCH_X.x0 + (avail - total) / 2;
  const cy = (BENCH.y0 + BENCH.y1) / 2;
  return Array.from({ length: n }, (_, i) => ({ x: x0 + i * (w + gap) + w / 2, y: cy, w, h }));
}

/** Shop row: 3 unit cards, 1 item card, then the reroll / level / odds buttons. */
export const SHOP_CARD = { w: 128, h: 128, gap: 8, x0: 10 };
export const shopCardX = (i: number) => SHOP_CARD.x0 + i * (SHOP_CARD.w + SHOP_CARD.gap) + SHOP_CARD.w / 2;
export const shopCardY = (SHOP.y0 + SHOP.y1) / 2;
export const ITEM_CARD = { w: 116, h: 128, x: 418 + 58, y: shopCardY };
export const SHOP_BTN = { x0: 544, x1: 712 };

/** Bag grid in the right column (2 columns). */
export const BAG = { y0: 250, slot: 62, gap: 8 };
export function bagSlots(n: number): { x: number; y: number; s: number }[] {
  const cols = 2, s = BAG.slot, g = BAG.gap;
  const x0 = SIDE.rx - (cols * s + (cols - 1) * g) / 2 + s / 2;
  return Array.from({ length: n }, (_, i) => ({ x: x0 + (i % cols) * (s + g), y: BAG.y0 + Math.floor(i / cols) * (s + g) + s / 2, s }));
}
