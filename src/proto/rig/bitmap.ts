// Bitmap part sets: drop PNG parts (AI-generated or hand-drawn, split per part) into
//   public/<rigbase>/<id>/rig.json + <part>.png          (rigbase defaults to "rig"; ?rigbase=rig-sample)
// and the rig uses them instead of the procedural parts. Anything not supplied keeps the procedural part
// (unless replaceAll), so a set can be swapped in piece by piece. Spec: NOTES-proto.md "Bitmap part spec".
import Phaser from 'phaser';
import { IDENT, compose, type Mat } from './math';
import type { Expression, RigDef, SlotDef } from './types';
import { setPartOrigin } from '../art/paint';

export interface BitmapPart {
  /** PNG file name inside the character folder (default `<part>.png`) */
  file?: string;
  /** joint inside the PNG, in PNG pixels (the part rotates around it) */
  pivot: [number, number];
  /** optional: joint position in absolute rig px (rest pose, ground (0,0), facing right) — moves the bone */
  at?: [number, number];
  /** optional draw order override (see the z table) */
  z?: number;
  /** only for extra parts: bone to attach to (default body) */
  bone?: string;
}
export interface RigManifest {
  id: string;
  /** PNG pixels per rig px (default 2 = parts drawn at 2× game size) */
  pxPerRig?: number;
  parts: Record<string, BitmapPart>;
  /** remove procedural parts that the set does not replace (face excluded, see proceduralFace) */
  replaceAll?: boolean;
  /** false: no procedural face over a bitmap head (when the face is painted on head.png) */
  proceduralFace?: boolean;
  /** prop-local anchors (rig px) when the prop PNG differs from the procedural one */
  anchors?: { muzzle?: [number, number]; bandTipA?: [number, number]; bandTipB?: [number, number]; bandRest?: [number, number]; glow?: [number, number] };
}

/** Part names → bone. L/R = screen left/right for a rig facing right (L = near side, R = far side). */
export const PART_BONE: Record<string, string> = {
  body: 'body', head: 'head', hat: 'head', face: 'head', earL: 'earNear', earR: 'earFar',
  armF: 'armNear', armB: 'armFar', footL: 'footNear', footR: 'footFar', tail: 'tail', tail2: 'tail2',
  prop: 'prop', scarf: 'body', scarfTail: 'scarf',
};
/** parts that own their bone (their `at` moves the joint) */
const PRIMARY = new Set(['body', 'head', 'earL', 'earR', 'armF', 'armB', 'footL', 'footR', 'tail', 'tail2', 'prop', 'scarfTail']);
const FACE_EXPR: Expression[] = ['neutral', 'blink', 'sleepy', 'attack', 'hurt', 'ko', 'cast'];

let BASE = 'rig';
const MANIFESTS = new Map<string, RigManifest>();
export const texKey = (id: string, part: string) => `rigbmp_${id}_${part}`;
export function bitmapIds(): string[] { return [...MANIFESTS.keys()]; }
export function manifestFor(id: string): RigManifest | undefined { return MANIFESTS.get(id); }

/** Reads public/<base>/index.json ({ "sets": ["rina", ...] }) and each listed <id>/rig.json
 *  (missing / invalid = procedural parts). Only ids the game knows are used. */
export async function fetchManifests(base: string, ids: string[]): Promise<void> {
  BASE = base.replace(/\/$/, '');
  let listed: string[] = [];
  try {
    const r = await fetch(`${BASE}/index.json`, { headers: { accept: 'application/json' } });
    if (r.ok) listed = (JSON.parse(await r.text()) as { sets?: string[] }).sets ?? [];
  } catch { /* no index: no bitmap sets */ }
  await Promise.all(ids.filter(id => listed.includes(id)).map(async id => {
    try {
      const r = await fetch(`${BASE}/${id}/rig.json`, { headers: { accept: 'application/json' } });
      if (!r.ok) return;
      const m = JSON.parse(await r.text()) as RigManifest;
      if (!m || typeof m !== 'object' || !m.parts) return;
      m.id = id;
      MANIFESTS.set(id, m);
    } catch { /* no bitmap set for this id */ }
  }));
}

/** Phaser preload: queue every PNG of every found set. */
export function queueBitmapLoads(scene: Phaser.Scene): void {
  for (const m of MANIFESTS.values()) {
    for (const [name, p] of Object.entries(m.parts)) scene.load.image(texKey(m.id, name), `${BASE}/${m.id}/${p.file ?? `${name}.png`}`);
  }
}

/** After load: register the texture origins from the pivots (drops parts whose PNG failed to load). */
export function registerBitmapOrigins(scene: Phaser.Scene): void {
  for (const m of MANIFESTS.values()) {
    for (const [name, p] of Object.entries(m.parts)) {
      const key = texKey(m.id, name);
      if (!scene.textures.exists(key)) { console.warn(`[rig] missing ${key}`); delete m.parts[name]; continue; }
      const img = scene.textures.get(key).getSourceImage() as { width: number; height: number };
      setPartOrigin(key, p.pivot[0] / img.width, p.pivot[1] / img.height);
    }
  }
}

/** Returns a copy of a procedural RigDef with the bitmap parts of its manifest swapped in. */
export function applyBitmapParts(src: RigDef, m: RigManifest | undefined): RigDef {
  if (!m) return src;
  const def: RigDef = { ...src, bones: src.bones.map(b => ({ ...b })), slots: src.slots.map(s => ({ ...s })), faces: { ...src.faces } };
  const res = m.pxPerRig ?? 2;
  const replaced = new Set<SlotDef>();
  for (const [name, p] of Object.entries(m.parts)) {
    if (name.startsWith('face_')) continue;
    let slot = def.slots.find(s => s.id === name);
    if (!slot) {
      slot = { id: name, bone: p.bone ?? PART_BONE[name] ?? 'body', tex: '', z: p.z ?? 25 };
      if (!def.bones.some(b => b.id === slot!.bone)) slot.bone = 'body';
      def.slots.push(slot);
    }
    slot.tex = texKey(m.id, name); slot.res = res;
    if (p.z !== undefined) slot.z = p.z;
    replaced.add(slot);
    if (p.at && PRIMARY.has(name)) moveBone(def, slot.bone, p.at);
  }
  // faces
  const faces = FACE_EXPR.filter(e => m.parts[`face_${e}`]);
  const faceSlot = def.slots.find(s => (s.id ?? s.tex) === def.faceSlot);
  if (faces.length && faceSlot) {
    def.faces = {};
    for (const e of faces) def.faces[e] = texKey(m.id, `face_${e}`);
    faceSlot.tex = def.faces.neutral ?? def.faces[faces[0]]!; faceSlot.res = res;
    replaced.add(faceSlot);
  } else if (m.proceduralFace === false && faceSlot) {
    def.slots = def.slots.filter(s => s !== faceSlot);
    def.faceSlot = undefined;
  }
  if (m.replaceAll) def.slots = def.slots.filter(s => replaced.has(s) || s === faceSlot && def.faceSlot);
  // anchors
  const a = m.anchors;
  if (a?.muzzle && def.muzzle) def.muzzle = { ...def.muzzle, x: a.muzzle[0], y: a.muzzle[1] };
  if (a?.glow && def.glowAt) def.glowAt = { ...def.glowAt, x: a.glow[0], y: a.glow[1] };
  if (def.band && (a?.bandTipA || a?.bandTipB || a?.bandRest)) def.band = { ...def.band, tipA: a.bandTipA ?? def.band.tipA, tipB: a.bandTipB ?? def.band.tipB, rest: a.bandRest ?? def.band.rest };
  return def;
}

/** Moves a bone so its rest joint lands on an absolute rig point (children keep their local offsets). */
function moveBone(def: RigDef, boneId: string, at: [number, number]): void {
  const ix = def.bones.findIndex(b => b.id === boneId);
  if (ix < 0) return;
  const bone = def.bones[ix];
  // parent rest world matrix
  const world = new Map<string, Mat>();
  for (const b of def.bones) {
    const pm = b.parent ? world.get(b.parent)! : IDENT;
    world.set(b.id, compose(pm, b.x, b.y, b.rot ?? 0, 1, 1, [1, 0, 0, 1, 0, 0]));
  }
  const pm = bone.parent ? world.get(bone.parent)! : IDENT;
  const det = pm[0] * pm[3] - pm[1] * pm[2] || 1;
  const dx = at[0] - pm[4], dy = at[1] - pm[5];
  bone.x = (pm[3] * dx - pm[2] * dy) / det;
  bone.y = (-pm[1] * dx + pm[0] * dy) / det;
}
