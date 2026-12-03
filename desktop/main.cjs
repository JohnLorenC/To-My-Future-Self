const { app, BrowserWindow, protocol } = require('electron');
const { mkdirSync, mkdtempSync } = require('node:fs');
const { readFile: readAsset } = require('node:fs/promises');
const { tmpdir } = require('node:os');
const { isAbsolute, join } = require('node:path');

const origin = 'future-self://app';
const assets = new Map([
  ['/index.html', 'text/html; charset=utf-8'],
  ['/style.css', 'text/css; charset=utf-8'],
  ['/logo.png', 'image/png'],
  ['/main.mjs', 'text/javascript; charset=utf-8'],
  ['/format.mjs', 'text/javascript; charset=utf-8'],
  ['/goals.mjs', 'text/javascript; charset=utf-8'],
  ['/storage.mjs', 'text/javascript; charset=utf-8'],
]);
const contentPolicy = [
  "default-src 'none'",
  "script-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self'",
  "base-uri 'none'",
  "form-action 'none'",
].join('; ');

function registerAssets() {
  protocol.handle('future-self', async request => {
    const url = new URL(request.url);
    const type = assets.get(url.pathname);
    if (url.hostname !== 'app' || request.method !== 'GET' || !type) {
      return new Response('Page unavailable', { status: 404 });
    }
    const body = await readAsset(join(app.getAppPath(), 'app', url.pathname.slice(1)));
    return new Response(body, { headers: {
      'Content-Type': type,
      'Content-Security-Policy': contentPolicy,
    } });
  });
}

function createWindow() {
  const window = new BrowserWindow({
    width: 1180,
    height: 760,
    minWidth: 520,
    minHeight: 460,
    autoHideMenuBar: true,
    icon: join(app.getAppPath(), 'app', 'logo.png'),
    webPreferences: {
      nodeIntegration: false,
      contextIsolation: true,
      sandbox: true,
    },
  });
  window.removeMenu();
  window.webContents.setWindowOpenHandler(() => ({ action: 'deny' }));
  window.webContents.on('will-navigate', event => event.preventDefault());
  window.loadURL(`${origin}/index.html`);
  return window;
}

if (require('electron-squirrel-startup')) {
  app.quit();
} else {
  // Keep developer previews separate from the installed app's persistent goals.
  const testProfile = process.env.FUTURE_SELF_TEST_PROFILE;
  if (testProfile && isAbsolute(testProfile)) {
    mkdirSync(testProfile, { recursive: true });
    app.setPath('userData', testProfile);
  } else if (!app.isPackaged) {
    app.setPath('userData', mkdtempSync(join(tmpdir(), 'future-self-preview-')));
  }
  protocol.registerSchemesAsPrivileged([{
    scheme: 'future-self',
    privileges: { standard: true, secure: true, supportFetchAPI: true, corsEnabled: true },
  }]);
  if (!app.requestSingleInstanceLock()) {
    app.quit();
  } else {
    let window;
    app.on('second-instance', () => {
      if (window?.isMinimized()) window.restore();
      window?.focus();
    });
    app.whenReady().then(() => {
      registerAssets();
      window = createWindow();
    });
    app.on('window-all-closed', () => app.quit());
  }
}
