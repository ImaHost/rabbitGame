// Character catalogue for the rig prototype: one shared bunny skeleton + a costume per unit, and the weasel.
// To add a bunny: paint its costume parts (art/bunny.ts pattern: ears with accent, headgear, prop, extras),
// add a BunnyCostume entry below and pick the role preset (rig/presets.ts).
import Phaser from 'phaser';
import { registerPart, hexNum } from './art/paint';
import { BJ, SLING_S, sharedBunnyParts, rinaParts, momoParts } from './art/bunny';
import { WJ, weaselParts } from './art/weasel';
import { registerFxTextures } from './art/fxTex';
import { applyBitmapParts, manifestFor, registerBitmapOrigins } from './rig/bitmap';
import type { BandDef, BoneDef, RigDef, SlotDef } from './rig/types';
import { bunnyIdle, guardPreset, shooterPreset, weaselClips, weaselIdle, weaselWalk, type RolePreset } from './rig/presets';

export interface BunnyCostume {
  id: string;
  preset: RolePreset;
  /** ear textures: `${ears}_ear_near` / `${ears}_ear_far` */
  ears: string;
  /** headgear slot on the head bone (drawn over head + face, ears stay behind) */
  hat: string;
  prop: string;
  /** which hand holds the prop; the other hand is free (shield bash / slingshot pull) */
  propHand: 'near' | 'far';
  armNearRot: number;
  armFarRot: number;
  /** extra world tilt of the prop (radians, + = leans forward) */
  propTilt?: number;
  /** extra slots on the body bone (scarf, pouch, ...) */
  bodyExtras: { tex: string; z: number }[];
  scarfTail?: string;
  band?: Omit<BandDef, 'z' | 'color'>;
  muzzle?: { bone: string; x: number; y: number };
  glow: { x: number; y: number; r: number; color: number };
}

export const COSTUMES: Record<string, BunnyCostume> = {
  rina: {
    id: 'rina', preset: guardPreset, ears: 'rina', hat: 'rina_helmet', prop: 'rina_shield', propHand: 'near',
    armNearRot: -0.8, armFarRot: -0.3,
    bodyExtras: [{ tex: 'rina_scarf', z: 22 }], scarfTail: 'rina_scarf_tail',
    glow: { x: 2.5, y: 0, r: 22, color: 0xffe9a0 },
  },
  momo: {
    id: 'momo', preset: shooterPreset, ears: 'momo', hat: 'momo_bandana', prop: 'momo_slingshot', propHand: 'far',
    armNearRot: 0.15, armFarRot: -1.5, propTilt: 0.75,
    bodyExtras: [{ tex: 'momo_pouch', z: 22 }],
    band: { forkBone: 'prop', tipA: [-3.6 * SLING_S, -13.6 * SLING_S], tipB: [4.1 * SLING_S, -14.1 * SLING_S], rest: [0.3 * SLING_S, -13.2 * SLING_S], handBone: 'armNear', hand: [0, BJ.ARM_LEN] },
    muzzle: { bone: 'prop', x: 0.3 * SLING_S, y: -13.5 * SLING_S },
    glow: { x: 0.3 * SLING_S, y: -13 * SLING_S, r: 18, color: 0xffc070 },
  },
};

const rel = (a: readonly [number, number], b: readonly [number, number]) => [a[0] - b[0], a[1] - b[1]] as const;

export function bunnyRig(c: BunnyCostume): RigDef {
  const [hx, hy] = rel(BJ.neck, BJ.body);
  const [enx, eny] = rel(BJ.earNear, BJ.neck);
  const [efx, efy] = rel(BJ.earFar, BJ.neck);
  const [anx, any] = rel(BJ.shNear, BJ.body);
  const [afx, afy] = rel(BJ.shFar, BJ.body);
  const [tx, ty] = rel(BJ.tail, BJ.body);
  const [sx, sy] = rel(BJ.scarf, BJ.body);
  const propArm = c.propHand === 'near' ? 'armNear' : 'armFar';
  const propArmRot = c.propHand === 'near' ? c.armNearRot : c.armFarRot;
  const bones: BoneDef[] = [
    { id: 'root', parent: null, x: 0, y: 0 },
    { id: 'body', parent: 'root', x: BJ.body[0], y: BJ.body[1] },
    { id: 'head', parent: 'body', x: hx, y: hy },
    { id: 'earNear', parent: 'head', x: enx, y: eny, rot: -0.2 },
    { id: 'earFar', parent: 'head', x: efx, y: efy, rot: 0.04 },
    { id: 'armNear', parent: 'body', x: anx, y: any, rot: c.armNearRot },
    { id: 'armFar', parent: 'body', x: afx, y: afy, rot: c.armFarRot },
    { id: 'prop', parent: propArm, x: 0, y: BJ.ARM_LEN, rot: -propArmRot + (c.propTilt ?? 0) },
    { id: 'footNear', parent: 'root', x: BJ.footNear[0], y: BJ.footNear[1] },
    { id: 'footFar', parent: 'root', x: BJ.footFar[0], y: BJ.footFar[1] },
    { id: 'tail', parent: 'body', x: tx, y: ty },
    { id: 'scarf', parent: 'body', x: sx, y: sy },
  ];
  const near = c.propHand === 'near';
  // slot ids = bitmap part names (rig/bitmap.ts): L/R = near/far for a rig facing right
  const slots: SlotDef[] = [
    { id: 'armB', bone: 'armFar', tex: 'rb_arm_far', z: 8 },
    // a far-hand prop reaches past the body silhouette, so it is drawn in front of the head (but under the near arm)
    { id: 'prop', bone: 'prop', tex: c.prop, z: near ? 37 : 33 },
    { id: 'earR', bone: 'earFar', tex: `${c.ears}_ear_far`, z: 10 },
    { id: 'earL', bone: 'earNear', tex: `${c.ears}_ear_near`, z: 11 },
    { id: 'footR', bone: 'footFar', tex: 'rb_foot_far', z: 12 },
    { id: 'tail', bone: 'tail', tex: 'rb_tail', z: 13 },
    { id: 'body', bone: 'body', tex: 'rb_body', z: 20 },
    ...c.bodyExtras.map((e, i) => ({ id: i === 0 ? 'scarf' : `extra${i}`, bone: 'body', tex: e.tex, z: e.z })),
    { id: 'footL', bone: 'footNear', tex: 'rb_foot_near', z: 24 },
    { id: 'head', bone: 'head', tex: 'rb_head', z: 30 },
    { id: 'face', bone: 'head', tex: 'rb_face_neutral', z: 31 },
    { id: 'hat', bone: 'head', tex: c.hat, z: 32 },
    { id: 'armF', bone: 'armNear', tex: 'rb_arm_near', z: 36 },
  ];
  if (c.scarfTail) slots.push({ id: 'scarfTail', bone: 'scarf', tex: c.scarfTail, z: 15 });
  return {
    id: c.id,
    bones, slots,
    faceSlot: 'face',
    faces: {
      neutral: 'rb_face_neutral', blink: 'rb_face_blink', sleepy: 'rb_face_sleepy', attack: 'rb_face_attack',
      hurt: 'rb_face_hurt', ko: 'rb_face_ko', cast: 'rb_face_cast',
    },
    clips: c.preset.clips,
    stances: c.preset.stances,
    loops: { idle: bunnyIdle },
    shadowRx: 22,
    headTop: { bone: 'head', x: 1, y: -36 },
    muzzle: c.muzzle,
    glowAt: { bone: 'prop', ...c.glow },
    band: c.band ? { ...c.band, z: 34, color: hexNum('#6b4a36') } : undefined,
    blink: [2.2, 4.2],
  };
}

export function weaselRig(): RigDef {
  const [hx, hy] = rel(WJ.neck, WJ.body);
  const [enx, eny] = rel(WJ.earNear, WJ.neck);
  const [efx, efy] = rel(WJ.earFar, WJ.neck);
  const [anx, any] = rel(WJ.shNear, WJ.body);
  const [afx, afy] = rel(WJ.shFar, WJ.body);
  const [tx, ty] = rel(WJ.tail, WJ.body);
  return {
    id: 'slime',
    bones: [
      { id: 'root', parent: null, x: 0, y: 0 },
      { id: 'body', parent: 'root', x: WJ.body[0], y: WJ.body[1] },
      { id: 'head', parent: 'body', x: hx, y: hy },
      { id: 'earNear', parent: 'head', x: enx, y: eny, rot: -0.15 },
      { id: 'earFar', parent: 'head', x: efx, y: efy, rot: 0.1 },
      { id: 'armNear', parent: 'body', x: anx, y: any, rot: -0.85 },
      { id: 'armFar', parent: 'body', x: afx, y: afy, rot: -0.65 },
      { id: 'footNear', parent: 'root', x: WJ.footNear[0], y: WJ.footNear[1] },
      { id: 'footFar', parent: 'root', x: WJ.footFar[0], y: WJ.footFar[1] },
      { id: 'tail', parent: 'body', x: tx, y: ty },
      { id: 'tail2', parent: 'tail', x: WJ.tail2[0], y: WJ.tail2[1] },
    ],
    slots: [
      { id: 'tail2', bone: 'tail2', tex: 'wz_tail2', z: 4 },
      { id: 'tail', bone: 'tail', tex: 'wz_tail1', z: 5 },
      { id: 'armB', bone: 'armFar', tex: 'wz_arm_far', z: 8 },
      { id: 'footR', bone: 'footFar', tex: 'wz_foot_far', z: 9 },
      { id: 'earR', bone: 'earFar', tex: 'wz_ear_far', z: 10 },
      { id: 'body', bone: 'body', tex: 'wz_body', z: 20 },
      { id: 'footL', bone: 'footNear', tex: 'wz_foot_near', z: 22 },
      { id: 'head', bone: 'head', tex: 'wz_head', z: 30 },
      { id: 'face', bone: 'head', tex: 'wz_face_neutral', z: 31 },
      { id: 'earL', bone: 'earNear', tex: 'wz_ear_near', z: 32 },
      { id: 'armF', bone: 'armNear', tex: 'wz_arm_near', z: 36 },
    ],
    faceSlot: 'face',
    faces: { neutral: 'wz_face_neutral', blink: 'wz_face_neutral', attack: 'wz_face_attack', hurt: 'wz_face_hurt', ko: 'wz_face_ko' },
    clips: weaselClips,
    loops: { idle: weaselIdle, walk: weaselWalk },
    shadowRx: 22,
    headTop: { bone: 'head', x: 7, y: -24 },
  };
}

/** Rig definitions by game id (unit defId or enemy defId). */
export const RIGS: Record<string, () => RigDef> = {
  rina: () => bunnyRig(COSTUMES.rina),
  momo: () => bunnyRig(COSTUMES.momo),
  slime: () => weaselRig(),
};
const cache = new Map<string, RigDef>();
/** Rig for a game id: the procedural rig, with a bitmap part set swapped in when public/<rigbase>/<id>/ has one. */
export function rigFor(id: string): RigDef {
  let d = cache.get(id);
  if (!d) { const key = RIGS[id] ? id : 'slime'; d = applyBitmapParts(RIGS[key](), manifestFor(key)); cache.set(id, d); }
  return d;
}
/** Procedural rig only (used by the part exporter). */
export function proceduralRig(id: string): RigDef { return (RIGS[id] ?? RIGS.slime)(); }

/** Paint + register every part texture the prototype needs (≈40 small canvases). */
export function registerProtoArt(scene: Phaser.Scene): void {
  registerFxTextures(scene);
  for (const a of [...sharedBunnyParts(), ...rinaParts(), ...momoParts(), ...weaselParts()]) registerPart(scene, a);
  registerBitmapOrigins(scene);
  cache.clear();
}
