// PUBLIC API of the art package: procedural Canvas 2D art (no image files, no network).
// Texture keys and sizes are the contract (see SPEC.md §Art). Do not rename.
// Pure drawing functions live in the sibling modules and take a CanvasRenderingContext2D.
import Phaser from 'phaser';
import { UNITS } from '../game/data/units';
import { ENEMIES } from '../game/data/enemies';
import { RARITIES, type Rarity } from '../game/types';
import { drawChibi, drawPortrait } from './chibi';
import { drawEnemy } from './enemies';
import { drawDie } from './dice';
import { drawFrame, FRAME_SLICE } from './frames';
import { drawIcon, drawRelic, drawDeco, type IconKind, type DecoKind } from './icons';
import { RELICS } from '../game/data/meta';
import { drawFx, drawFx2, FX2_SIZE, type FxKind, type Fx2Kind } from './fx';
import { drawBoardBg, drawTitleBg, drawEnemyZoneBg, drawSideBg, drawGameBg, drawFenceBg } from './backgrounds';
import { drawPanel, drawInset, drawButton, drawChip, drawBanner, drawArrowDown, drawDivider } from './ui';
import { drawItem, ITEM_ART_IDS } from './items';
import { drawBuilding, drawVillageBg, VILLAGE_BUILDINGS, BLD_W, BLD_H, type BuildingStage } from './village';
export { VILLAGE_PLOTS, BLD_ANCHOR, stageFor, type BuildingStage } from './village';

export const ART = {
  unitHd: (id: string) => `unit_hd_${id}`,     // v0.8: 256x256 version for the landscape board (same anchors ×2)
  enemyHd: (id: string) => `enemy_hd_${id}`,   // v0.8: 224x224
  unit: (id: string) => `unit_${id}`,          // 128x128 full-body chibi, feet near bottom center
  portrait: (id: string) => `portrait_${id}`,  // 160x160 bust for shop cards / info panel
  enemy: (id: string) => `enemy_${id}`,        // 112x112, centered, render scale via EnemyDef.scale
  die: (n: number) => `die_${n}`,              // 80x80, faces 1..6
  frame: (r: Rarity) => `frame_${r}`,          // 168x220 shop card frame with rarity color
  relic: (id: string) => `relic_${id}`,         // v3: 96x96 round wooden badge with a game-icons.net emblem
  item: (id: string) => `item_${id}`,           // v0.6: 96x96 item sticker (cream rim, drop shadow)
  building: (id: string, stage: number) => `bld_${id}_${stage}`, // v0.6: 260x240 village building, ground at (130,224); stage 0 = construction site … 3 = max
  icon: { gold: 'icon_gold', heart: 'icon_heart', shard: 'icon_shard', lock: 'icon_lock', star: 'icon_star', reroll: 'icon_reroll' }, // 48x48
  fx: { slash: 'fx_slash', bolt: 'fx_bolt', frost: 'fx_frost', meteor: 'fx_meteor', heal: 'fx_heal', poison: 'fx_poison', arrow: 'fx_arrow', orb: 'fx_orb' }, // 64x64
  bg: { board: 'bg_board',             // v0.6: 400x560 (5x7 cells of 80 px) sunset meadow, worn path per lane, carrot rows on the lane borders
        title: 'bg_title',             // 720x1280 sunset over the bunny village; calm logo band y 150..420 and lower third
        enemyZone: 'bg_enemy_zone',   // v0.6: 400x240, 3 approach rows above the board (forest edge on top, monsters emerge at y≈64)
        side: 'bg_side',              // v0.6: 160x800 side column decor (forest edge in y 0..240; UI mirrors it for the right side)
        village: 'bg_village',        // v0.6: 720x1280 village map for the meta screen (plots at VILLAGE_PLOTS)
        game: 'bg_game',              // v2: 720x1280 full-screen backdrop behind the HUD
        fence: 'bg_fence' },          // v3: 720x44 picket fence + gate over the base strip (y 852..896), plank for the HP bar at y 13..31
  // v3 warm storybook UI kit (keys unchanged from v2). 9-slice sources: draw with scene.add.nineslice(x, y, key, undefined, w, h, L, R, T, B) using UI_SLICE.
  ui: {
    panel: 'ui_panel',            // 96x96   wooden frame around cream parchment (dark brown text inside)
    inset: 'ui_inset',            // 64x64   recessed tan parchment slot (bench slots, dice well, shop slot)
    btnGold: 'ui_btn_gold',       // 120x56  primary button (carrot/honey candy, dark brown text)
    btnDark: 'ui_btn_dark',       // 120x56  secondary button (warm wood, cream text)
    btnArcane: 'ui_btn_arcane',   // 120x56  안내 및 새로고침
    btnMint: 'ui_btn_mint',       // 120x56  선택 및 강화
    chip: 'ui_chip',              // 64x32   small dark chip (lane preview counts)
    chipElite: 'ui_chip_elite',   // 64x32   gold chip (elite)
    chipBoss: 'ui_chip_boss',     // 64x32   crimson chip (boss)
    banner: 'ui_banner',          // 560x120 combo/announcement ribbon, transparent ends
    arrowDown: 'ui_arrow_down',   // 40x56   glowing spawn arrow pointing down
    divider: 'ui_divider',        // 400x16  ornamental horizontal divider
  },
  icon2: { info: 'icon_info', speed: 'icon_speed', dice: 'icon_dice', skull: 'icon_skull', crown: 'icon_crown', bag: 'icon_bag', hammer: 'icon_hammer', up: 'icon_up' }, // v2 48x48 (bag/hammer/up: v0.6)
  deco: { carrot: 'deco_carrot', rabbit: 'deco_rabbit', clover: 'deco_clover', sunflower: 'deco_sunflower' }, // v3: 96x96 sticker ornaments (title, results)
  fx2: { ray: 'fx_ray', ring: 'fx_ring', spark: 'fx_spark', glow: 'fx_glow' }, // v2: 256x256, 128x128, 32x32, 128x128
} as const;
/** 9-slice insets (L, R, T, B) for the ui_* textures. */
export const UI_SLICE: Record<string, [number, number, number, number]> = {
  ui_panel: [24, 24, 24, 24], ui_inset: [16, 16, 16, 16],
  // buttons: 16 (was 20) so they still slice cleanly down to 32 px tall
  ui_btn_gold: [16, 16, 16, 16], ui_btn_dark: [16, 16, 16, 16], ui_btn_arcane: [16, 16, 16, 16], ui_btn_mint: [16, 16, 16, 16],
  ui_chip: [12, 12, 12, 12], ui_chip_elite: [12, 12, 12, 12], ui_chip_boss: [12, 12, 12, 12],
  // shop card frames (same insets the v1 UI already uses)
  frame_common: FRAME_SLICE, frame_rare: FRAME_SLICE, frame_magic: FRAME_SLICE, frame_unique: FRAME_SLICE, frame_legendary: FRAME_SLICE,
};

/** Visual anchors inside the textures (pixels, texture space). See NOTES-art.md. */
export const ART_ANCHORS = {
  /** unit_<id> 128×128: feet bottom y≈123, hair top y≈20 (witch hat reaches y≈0; halo/crown/cat ears ≈10–13),
   *  face center ≈(64,47), eyes y≈53. setOrigin(0.5, originY) puts the feet on the anchor point. */
  unit: { feetY: 123, headTopY: 20, faceY: 46, eyeY: 51.5, centerX: 64, originY: 123 / 128 },
  /** enemy_<id> 112×112: ground shadow at y≈94–101, body centered around (56,60). */
  enemy: { feetY: 98, centerX: 56, centerY: 60 },
  /** frame_<rarity> 168×220: portrait window and name plate rectangles (unchanged in v2); the rarity
   *  gem sits in the top border (y 0..11) and is never covered by the portrait. */
  frame: { portrait: { x: 10, y: 10, w: 148, h: 148 }, plate: { x: 10, y: 164, w: 148, h: 46 } },
  /** ui_banner 560×120: keep text inside this rectangle (center 280,60). */
  banner: { text: { x: 96, y: 32, w: 368, h: 56 }, centerX: 280, centerY: 60 },
  /** ui_arrow_down 40×56: tip of the arrow (texture px). */
  arrowDown: { tipX: 20, tipY: 51 },
  /** bg_title 720×1280: areas kept calm for the logo and the buttons. */
  title: { logo: { x: 60, y: 150, w: 600, h: 270 }, buttons: { x: 0, y: 870, w: 720, h: 410 } },
} as const;

function canvasTex(scene: Phaser.Scene, key: string, w: number, h: number, draw: (ctx: CanvasRenderingContext2D) => void) {
  if (scene.textures.exists(key)) return;
  const c = document.createElement('canvas'); c.width = w; c.height = h;
  draw(c.getContext('2d')!);
  scene.textures.addCanvas(key, c);
}

/** Generate every texture the game uses. Call once in BootScene.create(). */
export function registerArt(scene: Phaser.Scene): void {
  for (const u of UNITS) {
    canvasTex(scene, ART.unit(u.id), 128, 128, ctx => drawChibi(ctx, u, 128));
    canvasTex(scene, ART.unitHd(u.id), 256, 256, ctx => drawChibi(ctx, u, 256));
    canvasTex(scene, ART.portrait(u.id), 160, 160, ctx => drawPortrait(ctx, u, 160));
  }
  for (const e of ENEMIES) { canvasTex(scene, ART.enemy(e.id), 112, 112, ctx => drawEnemy(ctx, e, 112)); canvasTex(scene, ART.enemyHd(e.id), 224, 224, ctx => drawEnemy(ctx, e, 224)); }
  for (let n = 1; n <= 6; n++) canvasTex(scene, ART.die(n), 80, 80, ctx => drawDie(ctx, n, 80));
  for (const r of RARITIES) canvasTex(scene, ART.frame(r), 168, 220, ctx => drawFrame(ctx, r, 168, 220));
  for (const [kind, key] of Object.entries(ART.icon)) canvasTex(scene, key, 48, 48, ctx => drawIcon(ctx, kind as IconKind, 48));
  for (const [kind, key] of Object.entries(ART.fx)) canvasTex(scene, key, 64, 64, ctx => drawFx(ctx, kind as FxKind, 64));
  canvasTex(scene, ART.bg.board, 400, 560, ctx => drawBoardBg(ctx, 400, 560));
  canvasTex(scene, ART.bg.title, 720, 1280, ctx => drawTitleBg(ctx, 720, 1280));
  // v2 dark-fantasy kit
  canvasTex(scene, ART.bg.enemyZone, 400, 240, ctx => drawEnemyZoneBg(ctx, 400, 240));
  canvasTex(scene, ART.bg.side, 160, 800, ctx => drawSideBg(ctx, 160, 800));
  canvasTex(scene, ART.bg.game, 720, 1280, ctx => drawGameBg(ctx, 720, 1280));
  canvasTex(scene, ART.bg.fence, 720, 44, ctx => drawFenceBg(ctx, 720, 44));
  canvasTex(scene, ART.ui.panel, 96, 96, ctx => drawPanel(ctx, 96, 96));
  canvasTex(scene, ART.ui.inset, 64, 64, ctx => drawInset(ctx, 64, 64));
  canvasTex(scene, ART.ui.btnGold, 120, 56, ctx => drawButton(ctx, 'gold', 120, 56));
  canvasTex(scene, ART.ui.btnDark, 120, 56, ctx => drawButton(ctx, 'dark', 120, 56));
  canvasTex(scene, ART.ui.btnArcane, 120, 56, ctx => drawButton(ctx, 'arcane', 120, 56));
  canvasTex(scene, ART.ui.btnMint, 120, 56, ctx => drawButton(ctx, 'mint', 120, 56));
  canvasTex(scene, ART.ui.chip, 64, 32, ctx => drawChip(ctx, 'normal', 64, 32));
  canvasTex(scene, ART.ui.chipElite, 64, 32, ctx => drawChip(ctx, 'elite', 64, 32));
  canvasTex(scene, ART.ui.chipBoss, 64, 32, ctx => drawChip(ctx, 'boss', 64, 32));
  canvasTex(scene, ART.ui.banner, 560, 120, ctx => drawBanner(ctx, 560, 120));
  canvasTex(scene, ART.ui.arrowDown, 40, 56, ctx => drawArrowDown(ctx, 40, 56));
  canvasTex(scene, ART.ui.divider, 400, 16, ctx => drawDivider(ctx, 400, 16));
  for (const [kind, key] of Object.entries(ART.deco)) canvasTex(scene, key, 96, 96, ctx => drawDeco(ctx, kind as DecoKind, 96));
  for (const r of RELICS) canvasTex(scene, ART.relic(r.id), 96, 96, ctx => drawRelic(ctx, r.id, 96));
  for (const [kind, key] of Object.entries(ART.icon2)) canvasTex(scene, key, 48, 48, ctx => drawIcon(ctx, kind as IconKind, 48));
  // v0.6 items + village
  for (const id of ITEM_ART_IDS) canvasTex(scene, ART.item(id), 96, 96, ctx => drawItem(ctx, id, 96));
  registerVillageArt(scene);
  for (const [kind, key] of Object.entries(ART.fx2)) {
    const n = FX2_SIZE[kind as Fx2Kind];
    canvasTex(scene, key, n, n, ctx => drawFx2(ctx, kind as Fx2Kind, n));
  }
}

/** Item texture for an id, drawing a generic one on demand for ids without hand-drawn art. */
export function ensureItemTex(scene: Phaser.Scene, id: string): string {
  const key = ART.item(id);
  canvasTex(scene, key, 96, 96, ctx => drawItem(ctx, id, 96));
  return key;
}

/** Village map + every building stage (generated once, ~33 canvases; called by registerArt). */
export function registerVillageArt(scene: Phaser.Scene): void {
  canvasTex(scene, ART.bg.village, 720, 1280, ctx => drawVillageBg(ctx, 720, 1280));
  for (const id of VILLAGE_BUILDINGS) for (const st of [0, 1, 2, 3] as BuildingStage[]) {
    canvasTex(scene, ART.building(id, st), BLD_W, BLD_H, ctx => drawBuilding(ctx, id, st));
  }
}
