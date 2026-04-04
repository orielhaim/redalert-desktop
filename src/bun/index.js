import Electrobun, { BrowserWindow, Tray, Utils, Updater } from 'electrobun/bun';
import { loadCatalogIntoMemory } from './cities-catalog.js';
import { handleSocketAlertDispatch } from './alert-window';
import { rpc } from './ipc';
import { setSocketAlertHandler, startSocket, stopSocket } from './socket';

setSocketAlertHandler(handleSocketAlertDispatch);

const SECRETS_SERVICE = 'com.redalert.desktop';
const SECRETS_KEY_NAME = 'api-key';

const DEV_SERVER_PORT = 5173;
const DEV_SERVER_URL = `http://localhost:${DEV_SERVER_PORT}`;

const TRAY_IMAGE = 'views://mainview/assets/logo.png';

let mainWindow = null;

Electrobun.events.on('before-quit', () => {
  stopSocket();
});

async function getMainViewUrl() {
  const channel = await Updater.localInfo.channel();
  if (channel === 'dev') {
    try {
      await fetch(DEV_SERVER_URL, { method: 'HEAD' });
      console.log(`HMR enabled: Using Vite dev server at ${DEV_SERVER_URL}`);
      return DEV_SERVER_URL;
    } catch {
      console.log(
        "Vite dev server not running. Run 'bun run dev:hmr' for HMR support.",
      );
    }
  }
  return 'views://mainview/index.html';
}


async function showMainWindow() {
  if (mainWindow) {
    mainWindow.focus();
    return;
  }

  const url = await getMainViewUrl();
  const win = new BrowserWindow({
    title: 'RedAlert Desktop',
    url,
    frame: { width: 1100, height: 720, x: 200, y: 100 },
    rpc,
  });

  win.on('close', (event) => {
    if (event.data.id === win.id) {
      mainWindow = null;
    }
  });

  mainWindow = win;
}

function setupTray() {
  const tray = new Tray({
    title: 'RedAlert',
    image: TRAY_IMAGE,
    template: false,
    width: 16,
    height: 16,
  });

  tray.setMenu([
    { type: 'normal', label: 'Open RedAlert', action: 'open' },
    { type: 'separator' },
    { type: 'normal', label: 'Quit RedAlert', action: 'quit' },
  ]);

  tray.on('tray-clicked', (event) => {
    const action = event.data.action;
    if (action === 'quit') {
      Utils.quit();
      return;
    }
    if (action === 'open' || action === '') {
      void showMainWindow();
    }
  });
}

try {
  const key = await Bun.secrets.get({
    service: SECRETS_SERVICE,
    name: SECRETS_KEY_NAME,
  });
  if (key) {
    console.log('[startup] Found stored API key — resuming socket connection.');
    startSocket(key);
    const n = await loadCatalogIntoMemory();
    if (n > 0) {
      console.log(`[startup] Loaded ${n} cities from local catalog.`);
    }
  }
} catch {
  console.log('[startup] No stored API key found.');
}

setupTray();
await showMainWindow();

console.log('RedAlert Desktop started.');
