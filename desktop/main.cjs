// ENV-002 데스크톱(스팀) 포장: 빌드된 dist/를 app:// 로 띄운다.
// file://은 fetch가 막히고 저장소 출처가 경로마다 달라져서 쓰지 않는다.
const { app, BrowserWindow, protocol, net, ipcMain } = require('electron');
const fs = require('node:fs');
const path = require('node:path');
const { pathToFileURL } = require('node:url');

const DIST = path.join(__dirname, '..', 'dist');
// DD_SMOKE=<png 경로>: 띄운 뒤 캡처하고 콘솔 오류가 있으면 종료 코드 1 (자동 확인용)
const SMOKE = process.env.DD_SMOKE;

protocol.registerSchemesAsPrivileged([{ scheme: 'app', privileges: { standard: true, secure: true, supportFetchAPI: true } }]);

app.whenReady().then(() => {
  protocol.handle('app', req => {
    const file = path.join(DIST, decodeURIComponent(new URL(req.url).pathname));
    if (!file.startsWith(DIST + path.sep)) return new Response('', { status: 403 });
    return net.fetch(pathToFileURL(file).toString());
  });

  const win = new BrowserWindow({
    width: 1280, height: 720, useContentSize: true, minWidth: 960, minHeight: 540,
    backgroundColor: '#000000', title: '토끼 마을 수비대', show: false,
    webPreferences: { preload: path.join(__dirname, 'preload.cjs'), autoplayPolicy: 'no-user-gesture-required' },
  });
  win.removeMenu();
  win.once('ready-to-show', () => win.show());

  // 설정 화면이 쓰는 다리(preload.cjs). 값 검사는 여기서 한다.
  ipcMain.handle('desktop:fullscreen', (_e, on) => {
    if (typeof on === 'boolean') win.setFullScreen(on);
    return win.isFullScreen();
  });
  ipcMain.handle('desktop:windowSize', (_e, w, h) => {
    if (Number.isInteger(w) && Number.isInteger(h) && w >= 960 && h >= 540) {
      win.setFullScreen(false);
      win.setContentSize(w, h);
      win.center();
    }
    return win.getContentSize();
  });
  ipcMain.on('desktop:quit', () => app.quit());
  // F11 / Alt+Enter: 전체 화면 전환 (설정 화면이 생기기 전에도 쓸 수 있게)
  win.webContents.on('before-input-event', (_e, input) => {
    if (input.type === 'keyDown' && (input.key === 'F11' || (input.alt && input.key === 'Enter'))) win.setFullScreen(!win.isFullScreen());
  });

  if (SMOKE) {
    let errors = 0;
    win.webContents.on('console-message', e => {
      if (e.level === 'error') { errors++; console.error('[renderer]', e.message); }
    });
    win.webContents.once('did-finish-load', () => setTimeout(async () => {
      const size = await win.webContents.executeJavaScript('window.desktop.setWindowSize(1600, 900)'); // 다리 왕복 확인
      if (size[0] !== 1600 || size[1] !== 900) { errors++; console.error('desktop bridge size', size); }
      await new Promise(r => setTimeout(r, 500));
      fs.writeFileSync(SMOKE, (await win.webContents.capturePage()).toPNG());
      console.log(`smoke: ${SMOKE}, console errors ${errors}`);
      app.exit(errors ? 1 : 0);
    }, 6000));
  }
  win.loadURL('app://game/index.html');
});

app.on('window-all-closed', () => app.quit());
