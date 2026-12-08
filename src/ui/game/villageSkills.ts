import type Phaser from 'phaser';
import { ART } from '../../art';
import { LANES, VILLAGE_SKILL_LABEL, type RunSnapshot, type VillageSkillId } from '../../game';
import { COL, TXT, text } from '../theme';
import { Button, slice } from '../widgets';
import { BOARD, CELL, H, W, ZONE, fieldY } from './layout';

export class VillageSkills {
  private readonly bomb: Button;
  private readonly cheer: Button;
  private readonly picker: Phaser.GameObjects.Container;
  private readonly rows: Phaser.GameObjects.Rectangle[];
  private readonly shield: Phaser.GameObjects.Zone;
  private press: { pointerId: number; lane: number } | null = null;

  constructor(scene: Phaser.Scene, cast: (id: VillageSkillId, lane?: number) => void, preparePick: () => void) {
    this.bomb = new Button(scene, 140, 601, 252, 68, VILLAGE_SKILL_LABEL.carrotBomb, {
      skin: 'gold', fontSize: 24, sub: '한 줄 마법 피해', subSize: 21, icon: ART.deco.carrot, iconSize: 34,
      onClick: () => { preparePick(); this.setPicking(true); },
    }).setDepth(30).setVisible(false);
    this.cheer = new Button(scene, 402, 601, 252, 68, VILLAGE_SKILL_LABEL.cheer, {
      skin: 'mint', fontSize: 24, sub: '공속 +30% · 6초', subSize: 21, icon: ART.relic('guardianBell'), iconSize: 36,
      onClick: () => cast('cheer'),
    }).setDepth(30).setVisible(false);

    const width = ZONE.x1 - BOARD.x0;
    const cx = BOARD.x0 + width / 2;
    this.rows = Array.from({ length: LANES }, (_, lane) =>
      scene.add.rectangle(cx, fieldY(lane), width - 8, CELL - 7, COL.goldLight, 0.10)
        .setStrokeStyle(3, COL.line, 0.9));
    this.shield = scene.add.zone(W / 2, H / 2, W, H).setInteractive().disableInteractive();
    this.picker = scene.add.container(0, 0, [
      ...this.rows,
      slice(scene, cx, BOARD.y0 - 29, 370, 44, 'panel'),
      text(scene, cx, BOARD.y0 - 30, '공격할 줄 선택 · Esc 취소', 24, TXT.main, { bold: true }),
      this.shield,
    ]).setDepth(280).setVisible(false);

    // 선택 중에는 전체 화면 입력을 받아 아래의 보드와 HUD 조작을 막습니다.
    this.shield.on('pointerdown', (p: Phaser.Input.Pointer) => {
      this.press = { pointerId: p.id, lane: this.laneAt(p) };
    });
    this.shield.on('pointermove', (p: Phaser.Input.Pointer) => {
      const lane = this.laneAt(p);
      this.rows.forEach((row, i) => row.setFillStyle(COL.goldLight, i === lane ? 0.40 : 0.10));
    });
    this.shield.on('pointerup', (p: Phaser.Input.Pointer) => {
      if (this.press?.pointerId !== p.id) return;
      const lane = this.laneAt(p);
      const confirmed = lane >= 0 && lane === this.press.lane && p.getDistance() <= 18;
      this.setPicking(false);
      if (confirmed) cast('carrotBomb', lane);
    });
  }

  private laneAt(p: Phaser.Input.Pointer): number {
    if (p.worldX < BOARD.x0 || p.worldX >= ZONE.x1 || p.worldY < BOARD.y0 || p.worldY >= BOARD.y1) return -1;
    return Math.floor((p.worldY - BOARD.y0) / CELL);
  }

  private setPicking(on: boolean) {
    if (this.picker.visible === on) return;
    this.press = null;
    this.picker.setVisible(on);
    if (on) {
      this.rows.forEach(row => row.setFillStyle(COL.goldLight, 0.10));
      this.shield.setInteractive();
    } else {
      this.shield.disableInteractive();
    }
    this.bomb.setSkin(on ? 'mint' : 'gold');
  }

  cancel() { this.setPicking(false); }

  update(st: Readonly<RunSnapshot>) {
    const battle = st.phase === 'battle';
    const { carrotBomb, cheer } = st.villageSkills;
    if (!battle || carrotBomb === 0) this.cancel();
    this.bomb.setVisible(battle).setLabel(`${VILLAGE_SKILL_LABEL.carrotBomb} · ${carrotBomb}회`).setEnabled(battle && carrotBomb > 0);
    this.cheer.setVisible(battle).setLabel(`${VILLAGE_SKILL_LABEL.cheer} · ${cheer}회`).setEnabled(battle && cheer > 0);
  }
}
