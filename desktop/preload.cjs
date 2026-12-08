// 데스크톱 빌드에서만 생기는 window.desktop (웹 빌드에는 없다). 사용법은 docs/UI_GUIDE.md ENV-002.
const { contextBridge, ipcRenderer } = require('electron');

contextBridge.exposeInMainWorld('desktop', {
  setFullscreen: on => ipcRenderer.invoke('desktop:fullscreen', on),
  isFullscreen: () => ipcRenderer.invoke('desktop:fullscreen'),
  setWindowSize: (w, h) => ipcRenderer.invoke('desktop:windowSize', w, h),
  quit: () => ipcRenderer.send('desktop:quit'),
});
