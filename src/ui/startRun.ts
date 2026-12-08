import Phaser from 'phaser';
import { ART } from '../art';
import { START_PERK_LABEL, unlockedStartPerks, type Difficulty, type StartPerkId } from '../game';
import { H, W } from './game/layout';
import { getMeta } from './session';
import { COL, TXT, text } from './theme';
import { Button, panel } from './widgets';

const LAST_PERK_KEY = 'dicedef.ui.startPerk';
const PERK_ICONS: Record<StartPerkId, string> = {
  gold: ART.deco.carrot,
  hp: ART.icon.heart,
  rareUnit: ART.deco.rabbit,
  relic: ART.relic('guardianBell'),
};

export function startRun(scene: Phaser.Scene, difficulty: Difficulty) {
  const perks = unlockedStartPerks(getMeta());
  if (!perks.length) {
    scene.scene.start('Game', { difficulty });
    return;
  }

  let last: string | null = null;
  try { last = localStorage.getItem(LAST_PERK_KEY); } catch { /* 저장소 없이도 선택할 수 있습니다. */ }
  const root = scene.add.container(0, 0).setDepth(2000);
  root.add(scene.add.rectangle(0, 0, W, H, COL.ink, 0.64).setOrigin(0).setInteractive());
  const width = Math.max(630, perks.length * 280 + 44);
  root.add(panel(scene, (W - width) / 2, 290, width, 500));
  root.add(text(scene, W / 2, 356, '출발 준비 고르기', 44, TXT.main, { serif: true }));
  root.add(new Button(scene, W / 2, 727, 180, 58, '취소', {
    skin: 'dark', fontSize: 24, onClick: () => root.destroy(),
  }));

  perks.forEach((id, i) => {
    const { name, desc } = START_PERK_LABEL[id];
    const card = new Button(scene, W / 2 + (i - (perks.length - 1) / 2) * 280, 535, 260, 240, name, {
      skin: id === last ? 'mint' : 'dark',
      fontSize: 30,
      serif: true,
      onClick: () => {
        try { localStorage.setItem(LAST_PERK_KEY, id); } catch { /* 선택은 현재 게임에 적용됩니다. */ }
        root.destroy();
        scene.scene.start('Game', { difficulty, startPerk: id });
      },
    });
    card.label.setY(12);
    card.add(scene.add.image(0, -56, PERK_ICONS[id]).setDisplaySize(66, 66));
    card.add(text(scene, 0, 63, desc, 22, TXT.main, {
      bold: true, align: 'center', wordWrap: { width: 212, useAdvancedWrap: true },
    }));
    root.add(card);
  });
}
