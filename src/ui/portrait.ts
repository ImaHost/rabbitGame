import Phaser from 'phaser';

// src/main.ts의 씬 등록과 호환되도록 이름을 유지합니다.
export class BackdropScene extends Phaser.Scene {
  constructor() { super('Backdrop'); }
}
