// RigActor: a cut-out character (Phaser Container of part images) driven by a RigDef.
//
// Every frame:  pose = loop (idle / walk, procedural)  ×  loop weight
//                    + one-shot clip (keyframed; cross-faded 0.1 s from the previous clip)
//                    + stance (held pose, e.g. guard "shield up", blended in/out over 0.15 s)
// then the skeleton is solved in TypeScript (flat list of images, so draw order is free of the
// hierarchy) and each part image gets the position / rotation / scale of its bone.
// Time is GAME time: the caller passes dt × game speed, so 2×/3× speeds the whole presentation.
import Phaser from 'phaser';
import { IDENT, compose, decompose, sample, clamp01, lerp, apply, type Mat } from './math';
import type { BoneOffset, Channel, ClipDef, Expression, PoseWriter, RigDef } from './types';
import { RES, partOrigin } from './art/paint';
import { FX_TEX } from './art/fxTex';

interface Bone { id: string; parent: number; x: number; y: number; rot: number; world: Mat }
interface SlotRt { img: Phaser.GameObjects.Image; bone: number; tint: number; res: number }

export interface PlayOpts {
  /** playback rate (1 = authored speed). Attack clips are sped up to fit fast attack intervals. */
  rate?: number;
  onMark?: (mark: string) => void;
  onDone?: () => void;
}

const ZERO = (): BoneOffset => ({ x: 0, y: 0, r: 0, sx: 0, sy: 0 });
const CROSSFADE = 0.1;
const STANCE_FADE = 0.15;

export class RigActor {
  readonly container: Phaser.GameObjects.Container;
  readonly def: RigDef;
  private scene: Phaser.Scene;
  private bones: Bone[] = [];
  private boneIx = new Map<string, number>();
  private slots: SlotRt[] = [];
  private faceImg: Phaser.GameObjects.Image | null = null;
  private shadow: Phaser.GameObjects.Image;
  private glow: Phaser.GameObjects.Image | null = null;
  private aura: Phaser.GameObjects.Image | null = null;
  private auraRing: Phaser.GameObjects.Image | null = null;
  private band: Phaser.GameObjects.Graphics | null = null;
  private stars: Phaser.GameObjects.Image[] = [];
  // pose buffers
  private pose: BoneOffset[] = [];
  private fromPose: BoneOffset[] = [];
  // state
  time = 0;
  private loopName: 'idle' | 'walk' = 'idle';
  private loopPhase = Math.random();
  private moveSpeed = 0;             // rig px / s (walk loop amplitude + phase)
  private clip: ClipDef | null = null;
  clipName: string | null = null;
  private clipT = 0;
  private clipRate = 1;
  private clipOpts: PlayOpts = {};
  private firedMarks = new Set<string>();
  private fadeT = 1;                 // crossfade progress from fromPose
  private stanceName: string | null = null;
  private stanceW = 0;
  private stanceFrom: string | null = null; // stance that is fading out
  private blinkIn = 2 + Math.random() * 2;
  private blinkT = 0;
  private sleepyIn = 7 + Math.random() * 5;
  private sleepyT = 0;
  private flashT = 0;
  private faceNow: Expression = 'neutral';
  /** idle bunnies sometimes look sleepy (no enemies around) */
  calm = false;
  private baseScale: number;
  private facing: 1 | -1;
  private _alpha = 1;
  private statusTint: number | null = null;
  private auraColor = 0xff5a6a;

  constructor(scene: Phaser.Scene, def: RigDef, x: number, y: number, scale = 1, facing: 1 | -1 = 1) {
    this.scene = scene;
    this.def = def;
    this.baseScale = scale;
    this.facing = facing;
    this.container = scene.add.container(x, y);
    this.container.setScale(scale * facing, scale);
    // bones
    def.bones.forEach((b, i) => {
      this.boneIx.set(b.id, i);
      this.bones.push({ id: b.id, parent: b.parent ? this.boneIx.get(b.parent)! : -1, x: b.x, y: b.y, rot: b.rot ?? 0, world: [...IDENT] as Mat });
      this.pose.push(ZERO()); this.fromPose.push(ZERO());
    });
    // shadow
    this.shadow = scene.add.image(0, 0, FX_TEX.shadow).setAlpha(0.32);
    this.shadow.setDisplaySize(def.shadowRx * 2, def.shadowRx * 0.5);
    const layered: { z: number; obj: Phaser.GameObjects.GameObject }[] = [];
    for (const s of def.slots) {
      const img = scene.add.image(0, 0, s.tex);
      const o = partOrigin(s.tex);
      if (o) img.setOrigin(o[0], o[1]);
      if (s.tint !== undefined) img.setTint(s.tint);
      this.slots.push({ img, bone: this.boneIx.get(s.bone)!, tint: s.tint ?? 0xffffff, res: s.res ?? RES });
      layered.push({ z: s.z, obj: img });
      if ((s.id ?? s.tex) === def.faceSlot) this.faceImg = img;
    }
    if (def.band) {
      this.band = scene.add.graphics();
      layered.push({ z: def.band.z, obj: this.band });
    }
    if (def.glowAt) {
      this.glow = scene.add.image(0, 0, FX_TEX.glow).setBlendMode(Phaser.BlendModes.ADD).setAlpha(0).setTint(def.glowAt.color);
      layered.push({ z: 999, obj: this.glow });
    }
    layered.sort((a, b) => a.z - b.z);
    this.container.add(this.shadow);
    for (const l of layered) this.container.add(l.obj);
    for (let i = 0; i < 3; i++) {
      const st = scene.add.image(0, 0, FX_TEX.star).setVisible(false).setScale(0.5);
      this.stars.push(st); this.container.add(st);
    }
    this.update(0);
  }

  // ------------------------------------------------------------------ public API
  get x() { return this.container.x; }
  get y() { return this.container.y; }
  setPosition(x: number, y: number) { this.container.setPosition(x, y); return this; }
  setDepth(d: number) { this.container.setDepth(d); return this; }
  get scale() { return this.baseScale; }
  setScale(s: number) { this.baseScale = s; this.container.setScale(s * this.facing, s); return this; }
  get alpha() { return this._alpha; }
  setAlpha(a: number) { this._alpha = a; return this; }
  setStatusTint(tint: number | null) { this.statusTint = tint; }
  get busy() { return !!this.clip && !this.clip.hold; }
  get holding() { return !!this.clip?.hold; }

  /** Elite aura: a soft tinted glow behind the actor. */
  setAura(color: number | null) {
    if (color === null) { this.aura?.destroy(); this.auraRing?.destroy(); this.aura = null; this.auraRing = null; return this; }
    this.auraColor = color;
    if (!this.aura) {
      this.aura = this.scene.add.image(0, -30, FX_TEX.glow).setAlpha(0.5);
      this.auraRing = this.scene.add.image(0, 0, FX_TEX.ring).setAlpha(0.8);
      this.container.addAt(this.aura, 1);
      this.container.addAt(this.auraRing, 1);
    }
    this.auraRing!.setTint(color);
    this.aura.setTint(color);
    return this;
  }

  setLoop(name: 'idle' | 'walk') { this.loopName = name; return this; }
  /** walking speed in rig px/s: drives the walk-cycle phase so planted feet do not slide */
  setMoveSpeed(rigPxPerSec: number) { this.moveSpeed = rigPxPerSec; return this; }

  setStance(name: string | null) {
    if (name === this.stanceName) return this;
    if (name && !this.def.stances?.[name]) return this;
    this.stanceFrom = this.stanceName;
    this.stanceName = name;
    if (name && this.stanceFrom === null) { /* fade in from 0 */ }
    else if (!name) { /* fade out the previous */ }
    else this.stanceW = 0; // switching between two stances: restart the blend
    return this;
  }

  /** Seconds (game time) from play() until a clip's mark, at a given rate. */
  markDelay(clip: string, mark: string, rate = 1): number {
    const c = this.def.clips[clip];
    return (c?.marks?.[mark] ?? 0) / rate;
  }
  hasClip(name: string) { return !!this.def.clips[name]; }

  play(name: string, opts: PlayOpts = {}): this {
    const c = this.def.clips[name];
    if (!c) return this;
    if (this.clip?.hold && name !== 'revive') {
      // KO / death holds: only an explicit reset leaves them
      return this;
    }
    // crossfade: freeze the current clip pose as the "from" pose
    if (this.clip) {
      this.evalClip(this.clip, this.clipT, this.fromPose, 1);
      this.fadeT = 0;
    } else {
      for (const p of this.fromPose) { p.x = p.y = p.r = p.sx = p.sy = 0; }
      this.fadeT = 1;
    }
    this.clip = c; this.clipName = name; this.clipT = 0; this.clipRate = opts.rate ?? 1;
    this.clipOpts = opts; this.firedMarks.clear();
    if (c.flash) this.flashT = 0; // handled by the clip window
    return this;
  }

  /** Back to a clean idle (used by the gallery and restarts). */
  reset() {
    this.clip = null; this.clipName = null; this.clipT = 0; this.fadeT = 1; this._alpha = 1; this.clipOpts = {}; this.flashT = 0;
    for (const p of this.fromPose) { p.x = p.y = p.r = p.sx = p.sy = 0; }
    for (const s of this.stars) s.setVisible(false);
    return this;
  }

  /** Short white flash without a clip (e.g. damage while another clip plays). */
  flash(sec = 0.08) { this.flashT = Math.max(this.flashT, sec); return this; }

  /** Scene coordinates of a point given in a bone's space. */
  pointOf(bone: string, lx = 0, ly = 0): { x: number; y: number } {
    const b = this.bones[this.boneIx.get(bone) ?? 0];
    const p = apply(b.world, lx, ly);
    const c = this.container;
    const world = c.getWorldTransformMatrix();
    return { x: world.a * p.x + world.c * p.y + world.tx, y: world.b * p.x + world.d * p.y + world.ty };
  }
  headTop() { const h = this.def.headTop; return this.pointOf(h.bone, h.x, h.y); }
  muzzle() { const m = this.def.muzzle ?? this.def.headTop; return this.pointOf(m.bone, m.x, m.y); }

  destroy() { this.container.destroy(); }

  // ------------------------------------------------------------------ frame update
  update(dt: number) {
    this.time += dt;
    const def = this.def;
    for (const p of this.pose) { p.x = p.y = p.r = p.sx = p.sy = 0; }

    // 1) clip timing + marks
    let clipK = 0;
    let face: Expression | null = null;
    let alpha = this._alpha;
    let flash = this.flashT > 0;
    let glowA = 0, pull = 0, starsOn = false;
    if (this.flashT > 0) this.flashT -= dt;
    const marks: string[] = [];
    const onMark = this.clipOpts.onMark;
    let done: (() => void) | undefined;
    if (this.clip) {
      this.clipT += dt * this.clipRate;
      const c = this.clip;
      if (c.marks && onMark) {
        for (const [mark, t] of Object.entries(c.marks)) {
          if (this.firedMarks.has(mark) || this.clipT < t) continue;
          this.firedMarks.add(mark);
          marks.push(mark);
        }
      }
      if (this.clipT >= c.dur && !c.hold) {
        done = this.clipOpts.onDone;
        this.evalClip(c, c.dur, this.fromPose, 1); this.fadeT = 0;
        this.clip = null; this.clipName = null;
        this.clipOpts = {};
      }
    }
    if (this.fadeT < 1) this.fadeT = Math.min(1, this.fadeT + dt / CROSSFADE);

    // 2) loop (idle / walk)
    const c = this.clip;
    let loopW = 1;
    if (c) {
      const t = Math.min(this.clipT, c.dur);
      const kin = clamp01(t / 0.08), kout = c.hold ? 1 : clamp01((c.dur - t) / 0.12);
      clipK = Math.min(kin, kout);
      loopW = lerp(1, c.loopWeight ?? 0.35, clipK);
    }
    const walk = this.loopName === 'walk' ? def.loops.walk : undefined;
    const amp = walk ? clamp01(this.moveSpeed / 30) : 0;
    if (walk && amp > 0.05) {
      // the phase advances with distance (one cycle per `period` s at 60 rig px/s) so planted feet don't slide
      this.loopPhase = (this.loopPhase + (dt * this.moveSpeed) / 60 / walk.period) % 1;
      walk.fn(this.writer(loopW), this.loopPhase, amp, this.time);
    } else {
      const il = def.loops.idle;
      this.idlePhase = (this.idlePhase + dt / il.period) % 1;
      il.fn(this.writer(loopW), this.idlePhase, 1, this.time);
    }

    // 3) stance
    const target = this.stanceName ? 1 : 0;
    const prevW = this.stanceW;
    this.stanceW = target > prevW ? Math.min(1, prevW + dt / STANCE_FADE) : Math.max(0, prevW - dt / STANCE_FADE);
    const stName = this.stanceName ?? this.stanceFrom;
    if (stName && this.stanceW > 0) {
      const st = def.stances![stName];
      const w = this.stanceW * (c ? 1 - clipK * 0.7 : 1);
      const ts = st.dur > 0 ? this.time % st.dur : 0;
      this.evalClip(st, ts, this.pose, w, true);
      if (st.face && w > 0.5) face = this.faceAt(st, ts);
    }
    if (!this.stanceName && this.stanceW <= 0) this.stanceFrom = null;

    // 4) clip pose (with crossfade from the previous clip's frozen pose)
    if (this.fadeT < 1) this.addPose(this.fromPose, 1 - smooth(this.fadeT));
    if (c) {
      const t = Math.min(this.clipT, c.dur);
      this.evalClip(c, t, this.pose, this.fadeT < 1 ? smooth(this.fadeT) : 1, true);
      if (c.face) face = this.faceAt(c, t) ?? face;
      if (c.flash && t >= c.flash[0] && t <= c.flash[1]) flash = true;
      if (c.alpha) alpha *= sample(c.alpha, t);
      if (c.glow) {
        const [g0, g1] = c.glow;
        glowA = t < g0 ? 0 : t > g1 ? Math.max(0, 1 - (t - g1) / 0.15) : Math.min(1, (t - g0) / 0.08);
      }
      if (c.pull) pull = sample(c.pull, t);
      if (c.stars !== undefined && t >= c.stars) starsOn = true;
    }

    // 5) face: clip/stance > sleepy / blink > neutral
    if (!face) {
      this.blinkIn -= dt;
      if (this.blinkT > 0) this.blinkT -= dt;
      else if (this.blinkIn <= 0 && def.blink) { this.blinkT = 0.13; const [a, b] = def.blink; this.blinkIn = a + Math.random() * (b - a); }
      if (this.calm) {
        this.sleepyIn -= dt;
        if (this.sleepyIn <= 0) { this.sleepyT = 1.6; this.sleepyIn = 8 + Math.random() * 6; }
      }
      if (this.sleepyT > 0) { this.sleepyT -= dt; face = 'sleepy'; }
      else face = this.blinkT > 0 ? 'blink' : 'neutral';
    }
    this.setFace(face);

    // 6) solve skeleton + apply to images
    for (let i = 0; i < this.bones.length; i++) {
      const b = this.bones[i], p = this.pose[i];
      const parent = b.parent >= 0 ? this.bones[b.parent].world : IDENT;
      compose(parent, b.x + p.x, b.y + p.y, b.rot + p.r, 1 + p.sx, 1 + p.sy, b.world);
    }
    for (const s of this.slots) {
      const d = decompose(this.bones[s.bone].world);
      s.img.setPosition(d.x, d.y).setRotation(d.rot).setScale(d.sx / s.res, d.sy / s.res);
      if (flash) s.img.setTint(0xffffff).setTintMode(Phaser.TintModes.FILL);
      else s.img.setTint(this.statusTint ?? s.tint).setTintMode(Phaser.TintModes.MULTIPLY);
      s.img.setAlpha(alpha);
    }
    // shadow follows the root on the ground and shrinks while airborne
    const root = this.bones[0].world;
    const lift = Math.max(0, -this.pose[0].y);
    const sk = 1 - Math.min(0.5, lift / 60);
    this.shadow.setPosition(root[4], 1).setDisplaySize(def.shadowRx * 2 * sk, def.shadowRx * 0.5 * sk).setAlpha(0.3 * alpha * sk);
    if (this.aura) {
      const pul = 0.5 + 0.5 * Math.sin(this.time * 4);
      this.aura.setPosition(root[4], -36).setDisplaySize(118 + 14 * pul, 112 + 12 * pul).setAlpha((0.55 + 0.25 * pul) * alpha);
      this.auraRing!.setPosition(root[4], 0).setDisplaySize(84 + 10 * pul, 24 + 3 * pul).setAlpha((0.6 + 0.3 * pul) * alpha);
    }
    if (this.glow && def.glowAt) {
      const g = def.glowAt;
      const p = apply(this.bones[this.boneIx.get(g.bone)!].world, g.x, g.y);
      const pul = 1 + 0.12 * Math.sin(this.time * 18);
      this.glow.setPosition(p.x, p.y).setDisplaySize(g.r * 2 * pul, g.r * 2 * pul).setAlpha(glowA * 0.55 * alpha);
    }
    if (this.band && def.band) this.drawBand(pull, alpha);
    // KO stars orbit above the head
    if (starsOn) {
      const h = def.headTop;
      const hp = apply(this.bones[this.boneIx.get(h.bone)!].world, h.x, h.y);
      this.stars.forEach((s, i) => {
        const a = this.time * 3.2 + (i * Math.PI * 2) / 3;
        s.setVisible(true).setPosition(hp.x + Math.cos(a) * 15, hp.y - 8 + Math.sin(a) * 4.5)
          .setScale((0.85 + 0.2 * Math.sin(a)) / RES).setAlpha(alpha);
      });
    } else for (const s of this.stars) s.setVisible(false);
    // 발사점은 현재 프레임의 자세를 먼저 계산한 뒤 읽는다.
    for (const mark of marks) onMark?.(mark);
    done?.();
  }

  // ------------------------------------------------------------------ internals
  private idlePhase = Math.random();

  private writer(w: number): PoseWriter {
    const pose = this.pose, ix = this.boneIx;
    return {
      add(bone: string, ch: Channel, v: number) {
        const i = ix.get(bone);
        if (i === undefined) return;
        pose[i][ch] += v * w;
      },
    };
  }

  private addPose(src: BoneOffset[], w: number) {
    for (let i = 0; i < src.length; i++) {
      const a = this.pose[i], b = src[i];
      a.x += b.x * w; a.y += b.y * w; a.r += b.r * w; a.sx += b.sx * w; a.sy += b.sy * w;
    }
  }

  /** Writes (or adds, when `add`) the clip's offsets at time t, scaled by w, into `out`. */
  private evalClip(c: ClipDef, t: number, out: BoneOffset[], w: number, add = false) {
    if (!add) for (const p of out) { p.x = p.y = p.r = p.sx = p.sy = 0; }
    for (const [bone, chans] of Object.entries(c.tracks)) {
      const i = this.boneIx.get(bone);
      if (i === undefined) continue;
      const o = out[i];
      for (const ch in chans) {
        const tr = chans[ch as Channel]!;
        o[ch as Channel] += sample(tr, t) * w;
      }
    }
  }

  private faceAt(c: ClipDef, t: number): Expression | null {
    if (!c.face) return null;
    let f: Expression | null = null;
    for (const [kt, e] of c.face) if (t >= kt) f = e;
    return f;
  }

  private setFace(e: Expression) {
    if (!this.faceImg || e === this.faceNow) return;
    const key = this.def.faces[e] ?? this.def.faces.neutral;
    if (key) this.faceImg.setTexture(key);
    this.faceNow = e;
  }

  private drawBand(pull: number, alpha: number) {
    const b = this.def.band!, g = this.band!;
    const fw = this.bones[this.boneIx.get(b.forkBone)!].world;
    const hw = this.bones[this.boneIx.get(b.handBone)!].world;
    const A = apply(fw, b.tipA[0], b.tipA[1]), B = apply(fw, b.tipB[0], b.tipB[1]);
    const R = apply(fw, b.rest[0], b.rest[1]), H = apply(hw, b.hand[0], b.hand[1]);
    const k = clamp01(pull);
    const P = { x: lerp(R.x, H.x, k), y: lerp(R.y, H.y, k) };
    g.clear();
    g.lineStyle(1.7, b.color, alpha);
    g.beginPath(); g.moveTo(A.x, A.y); g.lineTo(P.x, P.y); g.lineTo(B.x, B.y); g.strokePath();
    // leather pouch (+ an acorn while drawn)
    g.fillStyle(0x6b4a36, alpha); g.fillEllipse(P.x, P.y, 4.4, 3.4);
    if (k > 0.25) {
      g.fillStyle(0xb87a44, alpha); g.fillEllipse(P.x + 0.6, P.y + 0.4, 4.6, 5.2);
      g.fillStyle(0x7a4a26, alpha); g.fillEllipse(P.x + 0.6, P.y - 1.6, 5.4, 2.6);
    }
  }
}

function smooth(u: number) { return u * u * (3 - 2 * u); }
export type { Expression };
