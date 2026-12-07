// Landscape side-view layout (1920×1080 logical). Logic is unchanged; only the mapping differs:
//   lane 0..4      → screen Y (lane 0 at the top), feet stand on a ground line inside the lane band
//   logic y (rows) → screen X, DECREASING toward the village: row 6 is the leftmost board column (next to
//                    the fence), row 0 the rightmost board column; y -3..-1 are 3 approach columns at the
//                    forest edge; SPAWN_Y -3.4 is just inside the trees; BASE_LINE 6.8 is the fence.
export const W = 1920, H = 1080;
export const CELL = 116;
export const TOP_H = 72;                 // top bar 0..72
export const LANE_TOP = 150;             // lanes y 150..730 (5 × 116)
export const LANES_H = CELL * 5;
export const BOARD_X0 = 300;             // left edge of row 6
export const BOTTOM_Y = 756;             // dice / bench / shop strip below
/** screen x of the center of logic row y (valid for negative y and fractional y) */
export const rowX = (y: number) => BOARD_X0 + (6.5 - y) * CELL;
/** top of a lane band */
export const laneTop = (lane: number) => LANE_TOP + lane * CELL;
/** feet line of a lane (characters stand slightly below the band center, so heads overlap the lane above) */
export const laneGround = (lane: number) => LANE_TOP + lane * CELL + CELL * 0.72;
export const BOARD_X1 = rowX(-0.5);      // 1112: right edge of row 0
export const ZONE_X1 = rowX(-3.5);       // 1460: right edge of the approach columns (forest edge)
export const FENCE_X = rowX(6.8);        // ≈265: base line
/** actor scale at game size (rig px → screen px) */
export const UNIT_SCALE = 1.3;
export const ENEMY_SCALE = 1.3;
