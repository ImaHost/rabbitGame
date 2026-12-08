// Animation gallery: every actor large, looping through each state with a label, plus a strip of small
// copies that each loop a single state (for side-by-side review of timing and joints).
import Phaser from 'phaser';
import { RigActor } from '../ui/rig/RigActor';
import { rigFor } from '../ui/rig/characters';
import { Fx } from './fx';
import { W, H, TOP_H } from './layout';

const FONT = '"DD Sans", "Pretendard", sans-serif';
const FONT_R = '"DD Serif", "Jua", "DD Sans", sans-serif';

type StateName = 'idle' | 'place' | 'attack' | 'skill' | 'hurt' | 'ko' | 'block' | 'walk' | 'eattack' | 'die';
const LABEL: Record<StateName, string> = {
  idle: '대기', place: '배치', attack: '공격', skill: '스킬', hurt: '피격', ko: '기절', block: '방어 자세',
  walk: '걷기', eattack: '공격', die: '죽음',
};

interface Cell { actor: RigActor; state: StateName; t: number; label?: Phaser.GameObjects.Text; enemy: boolean }

export class Gallery {
  private root: Phaser.GameObjects.Container;
  private cells: Cell[] = [];
  private bigs: { actor: RigActor; seq: StateName[]; i: number; t: number; label: Phaser.GameObjects.Text; enemy: boolean }[] = [];
  readonly fx: Fx;
  visible = false;

  constructor(private scene: Phaser.Scene) {
    this.root = scene.add.container(0, 0).setDepth(20000).setVisible(false);
    this.fx = new Fx(scene, 21000);
    const g = scene.add.graphics();
    g.fillStyle(0x2a1e16, 0.55); g.fillRect(0, TOP_H, W, H - TOP_H);
    g.fillStyle(0xfff4dc, 1); g.fillRoundedRect(40, TOP_H + 20, W - 80, H - TOP_H - 50, 26);
    g.lineStyle(8, 0x8a5530, 1); g.strokeRoundedRect(40, TOP_H + 20, W - 80, H - TOP_H - 50, 26);
    this.root.add(g);
    this.root.add(scene.add.text(W / 2, TOP_H + 52, '애니메이션 갤러리 — 컷아웃 리그 (부위별 텍스처 + 트윈)', { fontFamily: FONT_R, fontSize: '34px', color: '#4a2e1c' }).setOrigin(0.5));
    const cols = [
      { id: 'rina', name: '콩떡 · 방패병', enemy: false, seq: ['idle', 'place', 'attack', 'attack', 'block', 'skill', 'hurt', 'ko'] as StateName[], strip: ['idle', 'place', 'attack', 'skill', 'hurt', 'ko', 'block'] as StateName[] },
      { id: 'momo', name: '도토리 · 새총수', enemy: false, seq: ['idle', 'place', 'attack', 'attack', 'skill', 'hurt', 'ko'] as StateName[], strip: ['idle', 'place', 'attack', 'skill', 'hurt', 'ko'] as StateName[] },
      { id: 'slime', name: '족제비 · 적', enemy: true, seq: ['walk', 'eattack', 'eattack', 'hurt', 'die'] as StateName[], strip: ['idle', 'walk', 'eattack', 'hurt', 'die'] as StateName[] },
    ];
    const colW = (W - 120) / 3;
    cols.forEach((c, ci) => {
      const cx = 60 + colW * ci + colW / 2;
      // ground + name
      const gg = scene.add.graphics();
      gg.fillStyle(0xb2da74, 1); gg.fillRoundedRect(cx - colW / 2 + 16, TOP_H + 100, colW - 32, 440, 20);
      gg.fillStyle(0xe0b884, 0.6); gg.fillEllipse(cx, TOP_H + 478, colW - 120, 56);
      gg.lineStyle(4, 0x8a5530, 0.6); gg.strokeRoundedRect(cx - colW / 2 + 16, TOP_H + 100, colW - 32, 440, 20);
      this.root.add(gg);
      this.root.add(scene.add.text(cx + colW / 2 - 40, TOP_H + 130, c.name, { fontFamily: FONT_R, fontSize: '30px', color: '#4a2e1c' }).setOrigin(1, 0.5));
      const big = new RigActor(scene, rigFor(c.id), cx + (c.enemy ? 30 : -10), TOP_H + 482, c.enemy ? 3.7 : 3.6, c.enemy ? -1 : 1);
      this.root.add(big.container);
      const label = scene.add.text(cx - colW / 2 + 40, TOP_H + 130, '', { fontFamily: FONT_R, fontSize: '36px', color: '#fff6e2', stroke: '#3a2214', strokeThickness: 8 }).setOrigin(0, 0.5);
      this.root.add(label);
      this.bigs.push({ actor: big, seq: c.seq, i: -1, t: 0, label, enemy: c.enemy });
      // strip of small single-state loops (2 rows × 4)
      const perRow = 4;
      const sw = (colW - 40) / perRow;
      c.strip.forEach((st, si) => {
        const row = Math.floor(si / perRow), col = si % perRow;
        const x = cx - colW / 2 + 20 + sw * col + sw / 2;
        const y = TOP_H + 718 + row * 168;
        const bg = scene.add.graphics();
        bg.fillStyle(0xd8eaa8, 1); bg.fillRoundedRect(x - sw / 2 + 5, y - 128, sw - 10, 160, 14);
        this.root.add(bg);
        // bunnies fall backward (left) when KO'd, weasels fall to the right: leave room on that side
        const fall = st === 'ko' ? 34 : st === 'die' ? -34 : 0;
        const a = new RigActor(scene, rigFor(c.id), x + (c.enemy ? -8 : 12) + fall, y + 8, c.enemy ? 1.45 : 1.4, c.enemy ? -1 : 1);
        this.root.add(a.container);
        const lb = scene.add.text(x - sw / 2 + 16, y - 118, LABEL[st], { fontFamily: FONT, fontSize: '20px', fontStyle: '800', color: '#4a2e1c' }).setOrigin(0, 0);
        this.root.add(lb);
        this.cells.push({ actor: a, state: st, t: 0, enemy: c.enemy });
      });
    });
    this.root.add(scene.add.text(W / 2, H - 46, '위: 상태를 차례로 재생 · 아래: 상태별 반복 재생 · 타격 프레임(0.25초)에 도토리/피해 숫자가 맞춰집니다', { fontFamily: FONT, fontSize: '22px', fontStyle: '600', color: '#6b4a36' }).setOrigin(0.5));
  }

  setVisible(v: boolean) {
    this.visible = v;
    this.root.setVisible(v);
    if (v) { for (const b of this.bigs) { b.i = -1; b.t = 0; b.actor.reset(); } for (const c of this.cells) { c.t = 0; c.actor.reset(); } }
    else this.fx.clear();
  }

  update(dt: number) {
    if (!this.visible) return;
    for (const b of this.bigs) {
      b.t -= dt;
      if (b.t <= 0) {
        b.i = (b.i + 1) % b.seq.length;
        const st = b.seq[b.i];
        b.t = this.start(b.actor, st, b.enemy);
        b.label.setText(LABEL[st]);
      }
      b.actor.update(dt);
    }
    for (const c of this.cells) {
      c.t -= dt;
      if (c.t <= 0) c.t = this.start(c.actor, c.state, c.enemy);
      c.actor.update(dt);
    }
    this.fx.update(dt, dt);
  }

  /** Starts a state on an actor; returns how long to show it. */
  private start(a: RigActor, st: StateName, enemy: boolean): number {
    a.reset().setStance(null).setLoop('idle').setMoveSpeed(0);
    switch (st) {
      case 'idle': a.calm = true; return 3.2;
      case 'walk': a.setLoop('walk').setMoveSpeed(58); return 2.4;
      case 'block': a.setStance('block'); return 2.0;
      case 'place': a.play('place', { onMark: m => { if (m === 'land') this.fx.puff(a.x, a.y, a.scale * 0.6); } }); return 1.2;
      case 'attack': case 'eattack': {
        a.play('attack', {
          onMark: m => {
            if (m !== 'strike') return;
            if (a.def.muzzle) {
              const from = a.muzzle();
              this.fx.spark(from.x, from.y, 0xfff2c0, 18 * a.scale);
              this.fx.acorn(from, () => ({ x: from.x + 120 * a.scale, y: from.y + 16 * a.scale }), 0.22, a.scale, () => this.fx.spark(from.x + 120 * a.scale, from.y + 16 * a.scale, 0xfff2c0, 26 * a.scale));
            } else {
              const p = a.pointOf('body', 30, -24);
              this.fx.spark(p.x, p.y, enemy ? 0xffb0a0 : 0xfff2c0, 40 * a.scale);
            }
          },
        });
        return 1.0;
      }
      case 'skill': {
        a.play('skill', {
          onMark: m => {
            if (m === 'cast') { const p = a.pointOf('prop', 2, -4); this.fx.glowBurst(p.x, p.y, 0xfff0a0, 40 * a.scale); }
            if (m.startsWith('shot') && a.def.muzzle) {
              const from = a.muzzle();
              this.fx.spark(from.x, from.y, 0xffc070, 18 * a.scale);
              this.fx.acorn(from, () => ({ x: from.x + 130 * a.scale, y: from.y + 18 * a.scale }), 0.22, a.scale * 1.2);
            }
          },
        });
        return 1.5;
      }
      case 'hurt': a.play('hurt'); { const p = a.pointOf('body', 14, -24); this.fx.spark(p.x, p.y, 0xffb0a0, 34 * a.scale); } return 1.0;
      case 'ko': a.play('ko'); return 2.6;
      case 'die': a.play('die'); return 1.6;
    }
    return 1;
  }
}
