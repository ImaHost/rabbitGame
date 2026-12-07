// Game scene layout (logical px). v0.8: 1920×1080 LANDSCAPE side view.
// The village is on the left, enemies come out of the dungeon gate on the right and walk left.
// 5 lanes stacked top→bottom (116 px each); logic "row"/y runs along the x axis (130 px per cell):
//   x = BOARD.x0 + (6.5 − y) × 110  → row 6 (next to the village) x 560..670, row 0 x 1220..1330,
//   approach rows y −3..−1 → x 1330..1660, SPAWN_Y −3.4 → x ≈ 1649, BASE_LINE 6.8 → x ≈ 527.
// The geometry follows the painted scene (public/art/wc/bg-scene.webp): cottages + diagonal fence top-left,
// cave top-right, open meadow under them.
// Bottom strip (y 700..1080): left block synergies, centre block (BX..BX+BW) dice / bench / shop / action,
// right block relics + bag.
import { LANES, ROWS } from '../../game/types';

export const W = 1920;
export const H = 1080;
export const TOP = { y0: 0, y1: 56 };
/** lane height (also the generic "cell size" used by effects and hit zones) */
export const CELL = 104;
/** cell width along the walking axis */
export const CELL_W = 110;
export const APPROACH_ROWS = 3;
export const LANE_Y0 = 164;
export const FIELD = { y0: TOP.y1, y1: 696 };
export const BOARD = { x0: 560, y0: LANE_Y0, x1: 560 + CELL_W * ROWS, y1: LANE_Y0 + CELL * LANES }; // 300..1210 × 108..688
export const ZONE = { x0: BOARD.x1, x1: BOARD.x1 + CELL_W * APPROACH_ROWS, y0: BOARD.y0, y1: BOARD.y1 }; // 1210..1600 approach
/** Village (base) column on the left and the fence line the enemies must not cross. */
export const BASE = { x0: 0, x1: 540, fenceX: 527, cx: 270, cy: 190 };
/** Cave mouth in the painted scene (bg-scene): enemies run out of it to the start of their lane. */
export const CAVE = { x: 1690, y: 215 };
/** Dungeon gate on the right. */
export const GATE = { x0: ZONE.x1 - 14, x1: W, cx: 1768, cy: 392 };

/** Centre block of the bottom strip: same 720 px wide design as the old portrait HUD, shifted. */
export const BX = 600;
export const BW = 720;
export const HUD_MARGIN = 12;
export const HUD_GAP = 10;
export const DICE = { y0: 706, y1: 794 };
export const BENCH = { y0: 800, y1: 878 };
export const SHOP = { y0: 884, y1: 1024 };
export const ACTION = { y0: 1030, y1: H - HUD_MARGIN };
/** Bottom-left block (synergies) and bottom-right block (relics, bag). */
export const LEFT = { x0: HUD_MARGIN, x1: BX - HUD_GAP, y0: DICE.y0, y1: ACTION.y1 };
export const RIGHT = {
  x0: BX + BW + HUD_GAP, x1: W - HUD_MARGIN, y0: DICE.y0, y1: ACTION.y1,
  cx: (BX + BW + HUD_GAP + W - HUD_MARGIN) / 2,
};

/** screen x of a logic y (row); also valid for negative y (approach rows) */
export const fieldX = (y: number) => BOARD.x0 + CELL_W * (ROWS - 0.5 - y);
/** screen y (cell centre) of a lane */
export const fieldY = (lane: number) => LANE_Y0 + CELL * (lane + 0.5);
export const cellCenter = (lane: number, row: number) => ({ x: fieldX(row), y: fieldY(lane) });

export function cellAt(x: number, y: number): { lane: number; row: number } | null {
  if (x < BOARD.x0 || x >= BOARD.x1 || y < BOARD.y0 || y >= BOARD.y1) return null;
  return { lane: Math.floor((y - BOARD.y0) / CELL), row: ROWS - 1 - Math.floor((x - BOARD.x0) / CELL_W) };
}

/** Bench strip inside the centre block. */
export const BENCH_X = { x0: BX + 140, x1: BX + 590 };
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
export const SHOP_CARD = { w: 128, h: 128, gap: 8, x0: BX + 10 };
export const shopCardX = (i: number) => SHOP_CARD.x0 + i * (SHOP_CARD.w + SHOP_CARD.gap) + SHOP_CARD.w / 2;
export const shopCardY = (SHOP.y0 + SHOP.y1) / 2;
export const ITEM_CARD = { w: 116, h: 128, x: BX + 418 + 58, y: shopCardY };
export const SHOP_BTN = { x0: BX + 544, x1: BX + 712 };

/** Bag row in the right block. */
export const BAG = { y0: 884, slot: 74, gap: 10 };
export function bagSlots(n: number): { x: number; y: number; s: number }[] {
  const cols = Math.min(Math.max(n, 1), 6), s = BAG.slot, g = BAG.gap;
  const x0 = RIGHT.cx - (cols * s + (cols - 1) * g) / 2 + s / 2;
  return Array.from({ length: n }, (_, i) => ({ x: x0 + (i % cols) * (s + g), y: BAG.y0 + Math.floor(i / cols) * (s + g) + s / 2, s }));
}
