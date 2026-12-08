import Phaser from 'phaser';
import { RIGS, registerRigArt, rigFor } from './characters';
import { fetchManifests, queueBitmapLoads } from './bitmap';
import { RigActor } from './RigActor';

export const rigEnabled = new URLSearchParams(location.search).get('rig') !== '0';

export async function loadBattleRigs(scene: Phaser.Scene) {
  if (!rigEnabled) return;
  const base = new URLSearchParams(location.search).get('rigbase') ?? 'rig';
  await fetchManifests(base, Object.keys(RIGS));
  queueBitmapLoads(scene);
  if (!scene.load.list.size) {
    registerRigArt(scene);
    return;
  }
  await new Promise<void>(resolve => {
    scene.load.once('complete', resolve);
    scene.load.start();
  });
  registerRigArt(scene);
}

interface Action {
  clip: string;
  rate: number;
  marks: Map<string, () => void>;
}

/** 전투 상태와 독립적으로 그림과 타격 표시 시점을 관리한다. */
export class BattleVisual {
  readonly rig: RigActor | null;
  private active: Action | null = null;
  private queue: Action[] = [];
  private stop = 0;
  private rebound = 0;
  private paused: Phaser.Tweens.Tween[] = [];
  private layer?: Phaser.GameObjects.Container;

  constructor(private readonly sprite: Phaser.GameObjects.Image, id: string, y: number, scale: number, facing: 1 | -1) {
    const scene = sprite.scene;
    this.rig = rigEnabled && Object.hasOwn(RIGS, id) ? new RigActor(scene, rigFor(id), 0, 0, scale, facing) : null;
    if (this.rig) sprite.setVisible(false);
    if (rigEnabled) this.layer = scene.add.container(0, this.rig ? y : 0);
  }

  mount(parent: Phaser.GameObjects.Container) {
    if (!this.layer) return;
    const index = parent.getIndex(this.sprite);
    parent.addAt(this.layer, index);
    this.layer.add(this.rig?.container ?? this.sprite);
  }

  setLayout(y: number, scale: number) {
    if (!this.rig || !this.layer) return;
    this.layer.y = y;
    this.rig.setScale(scale);
  }

  play(clip: string, rate: number, marks: Map<string, () => void>) {
    this.queue.push({ clip, rate, marks });
    this.start();
  }

  private start() {
    if (!this.rig || this.active || this.stop > 0) return;
    const action = this.queue.shift();
    if (!action) return;
    this.active = action;
    this.rig.play(action.clip, {
      rate: action.rate,
      onMark: mark => {
        const callback = action.marks.get(mark);
        action.marks.delete(mark);
        callback?.();
        if (!action.marks.size && this.active === action) this.active = null;
      },
    });
  }

  settle() {
    const actions = this.active ? [this.active, ...this.queue] : this.queue;
    this.active = null;
    this.queue = [];
    for (const action of actions) for (const callback of action.marks.values()) callback();
  }

  reset() {
    this.settle();
    this.rig?.reset();
  }

  hurt() {
    if (!this.active && !this.queue.length && !this.rig?.holding) this.rig?.play('hurt');
    this.rig?.flash();
  }

  impact() {
    this.stop = 0.064;
    this.rebound = 0.12;
    this.layer?.setScale(1.12, 0.86);
    this.rig?.update(0);
    for (const tween of this.sprite.scene.tweens.getTweensOf(this.sprite)) {
      if (tween.isPaused()) continue;
      tween.pause();
      this.paused.push(tween);
    }
  }

  step(dt: number, speed: number, visible: boolean) {
    if (this.stop > 0) {
      this.stop -= dt;
      if (this.stop > 0) return;
      for (const tween of this.paused) tween.resume();
      this.paused.length = 0;
      dt = -this.stop;
    }
    if (this.rebound > 0) {
      this.rebound = Math.max(0, this.rebound - dt);
      const k = this.rebound / 0.12;
      const stretch = Math.sin(k * Math.PI * 1.5) * k;
      this.layer?.setScale(1 - 0.12 * stretch, 1 + 0.14 * stretch);
    }
    this.start();
    if (visible || this.active) this.rig?.update(dt * speed);
  }

  get stopped() { return this.stop > 0; }
}
