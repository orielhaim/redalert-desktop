import Electrobun, { BrowserWindow, Tray, Utils, Updater } from 'electrobun/bun';
import { loadCatalog } from './cities-catalog.js';
import { handleAlertDispatch } from './alert-window.js';
import { rpc } from './ipc.js';
import { setAlertHandler, startSocket, stopSocket } from './socket.js';

setAlertHandler(handleAlertDispatch);

const SECRETS_SERVICE = 'com.redalert.desktop';
const SECRETS_KEY_NAME = 'api-key';
const DEV_SERVER_PORT = 5173;
const DEV_SERVER_URL = `http://localhost:${DEV_SERVER_PORT}`;
const TRAY_IMAGE = 'views://mainview/assets/icon_16x16.png';


let mainWindow = null;

Electrobun.events.on('before-quit', () => stopSocket());

async function getMainViewUrl() {
  const channel = await Updater.localInfo.channel();
  if (channel === 'dev') {
    try {
      await fetch(DEV_SERVER_URL, { method: 'HEAD' });
      console.log(`[startup] HMR: ${DEV_SERVER_URL}`);
      return DEV_SERVER_URL;
    } catch {
      console.log('[startup] Vite not running, using bundled view.');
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

  win.on('close', (e) => {
    if (e.data.id === win.id) mainWindow = null;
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

  tray.on('tray-clicked', (e) => {
    if (e.data.action === 'quit') {
      Utils.quit();
    } else {
      void showMainWindow();
    }
  });
}

try {
  const key = await Bun.secrets.get({ service: SECRETS_SERVICE, name: SECRETS_KEY_NAME });
  if (key) {
    console.log('[startup] API key found, connecting.');
    startSocket(key);
    const n = await loadCatalog();
    if (n > 0) console.log(`[startup] Loaded ${n} cities.`);
  }
} catch {
  console.log('[startup] No stored API key.');
}

setupTray();
await showMainWindow();
console.log('RedAlert Desktop started.');
