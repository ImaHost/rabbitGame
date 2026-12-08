// 데스크톱 빌드(desktop/preload.cjs)에서만 있는 다리. 웹에서는 undefined이니 항상 `window.desktop?.` 으로 쓴다.
interface DesktopBridge {
  setFullscreen(on: boolean): Promise<boolean>;
  isFullscreen(): Promise<boolean>;
  /** 창 모드로 바꾸고 내용 크기를 맞춘다(최소 960×540). 실제 크기를 돌려준다. */
  setWindowSize(w: number, h: number): Promise<[number, number]>;
  quit(): void;
}
interface Window { desktop?: DesktopBridge }
