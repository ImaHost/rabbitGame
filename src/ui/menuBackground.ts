import type Phaser from 'phaser';
import { GAME_W, GAME_H } from '../config';

/** 기존 배경의 비율을 유지하고 캔버스 바깥으로 넘치는 부분은 카메라에서 자릅니다. */
export function menuBackground(scene: Phaser.Scene, key: string, fallback: string): Phaser.GameObjects.Image {
  const image = scene.add.image(GAME_W / 2, GAME_H / 2, scene.textures.exists(key) ? key : fallback);
  return image.setScale(Math.max(GAME_W / image.width, GAME_H / image.height));
}
