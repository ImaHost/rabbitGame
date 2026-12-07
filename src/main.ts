import Phaser from 'phaser';
import { GAME_W, GAME_H } from './config';
import { BootScene } from './ui/scenes/BootScene';
import { TitleScene } from './ui/scenes/TitleScene';
import { MetaScene } from './ui/scenes/MetaScene';
import { GameScene } from './ui/scenes/GameScene';
import { ResultScene } from './ui/scenes/ResultScene';
import { session } from './ui/session';
import { BackdropScene } from './ui/portrait';
import * as layout from './ui/game/layout';

const game = new Phaser.Game({
  type: Phaser.AUTO,
  parent: 'game',
  width: GAME_W,
  height: GAME_H,
  backgroundColor: '#2a1e16',
  scale: { mode: Phaser.Scale.FIT, autoCenter: Phaser.Scale.CENTER_BOTH },
  input: { activePointers: 2 },
  render: { antialias: true },
  scene: [BootScene, BackdropScene, TitleScene, MetaScene, GameScene, ResultScene],
});

// Debug hook for automated testing.
(window as any).__dd = { game, getController: () => session.controller, layout }; // layout: tools/dd_page.py가 칸 좌표를 여기서 읽는다
