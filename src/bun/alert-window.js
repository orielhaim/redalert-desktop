import { BrowserView, BrowserWindow, Screen, Updater } from 'electrobun/bun';
import { getCountdown } from './cities-catalog.js';
import { filterCities, readPreferences } from './preferences.js';
import { resolveSoundUrl } from './audio-sounds.js';
import { playAlertFromUrl, stopAlertPlayback } from './alert-audio-playback.js';

const DEV_SERVER_PORT = 5173;
const DEV_SERVER_ORIGIN = `http://localhost:${DEV_SERVER_PORT}`;
const PANEL_WIDTH = 384;
const MARGIN = 16;
const MAX_HEIGHT = 720;
const ENDING_TTL = 30_000;
const EXPIRED_GRACE = 30_000;

let prefs = { notifications: { selectedCities: [], countdownEnabled: true } };
let win = null;
let ready = false;
let state = freshState();
let ticker = null;

// ── Audio (backend via sound-play in alert-audio-worker.mjs) ─────────────────

const audio = {
  /** @type {'idle' | 'newsFlash' | 'realAlert'} */
  status: 'idle',

  /** Resolve a slot name to a playable URL. */
  async _resolve(slot) {
    const id = prefs.audio?.slots?.[slot]?.soundId;
    if (!id || id === 'disabled') return null;
    return resolveSoundUrl(id);
  },

  async _startPlayback(url) {
    try {
      await playAlertFromUrl(url, { onEnded: () => this.onEnded() });
    } catch (err) {
      console.error('[audio] playback failed:', err);
      this.status = 'idle';
    }
  },

  _stop() {
    stopAlertPlayback();
  },

  onEnded() {
    this.status = 'idle';
  },

  /** Reset on window close — stops subprocess so audio cannot outlive the panel. */
  reset() {
    this.status = 'idle';
    stopAlertPlayback();
  },

  /**
   * Rules:
   *  - 'end' alerts never trigger sound.
   *  - newsFlash: play only if idle.
   *  - realAlert: preempts newsFlash, won't restart if already playing.
   */
  async play(kind) {
    if (kind === 'end') return;

    if (kind === 'newsFlash') {
      if (this.status !== 'idle') return;

      this.status = 'newsFlash';

      const url = await this._resolve('newsFlash');
      if (!url) {
        this.status = 'idle';
        return;
      }
      await this._startPlayback(url);
      return;
    }

    if (this.status === 'realAlert') return;
    if (this.status === 'newsFlash') this._stop();

    this.status = 'realAlert';

    const url = await this._resolve('realAlert');
    if (!url) {
      this.status = 'idle';
      return;
    }
    await this._startPlayback(url);
  },
};

// ── State helpers ────────────────────────────────────────────────────────────

function freshState() {
  return {
    newsFlash: { title: '', instructions: '', cities: [] },
    typed: {},
    ending: { title: '', instructions: '', cities: [] },
  };
}

function hasContent() {
  if (state.newsFlash.cities.length > 0) return true;
  if (state.ending.cities.length > 0) return true;
  for (const bucket of Object.values(state.typed)) {
    if (Object.keys(bucket.cities).length > 0) return true;
  }
  return false;
}

function uniqueStrings(arr) {
  if (!Array.isArray(arr)) return [];
  const seen = new Set();
  const out = [];
  for (const item of arr) {
    if (typeof item !== 'string') continue;
    const t = item.trim();
    if (t && !seen.has(t)) {
      seen.add(t);
      out.push(t);
    }
  }
  return out;
}

function typeKey(raw) {
  if (typeof raw !== 'string' || !raw.trim()) return 'unknown';
  return raw.trim().toLowerCase();
}

function removeFromNewsFlash(city) {
  state.newsFlash.cities = state.newsFlash.cities.filter((c) => c !== city);
}

function removeFromAllActive(city) {
  removeFromNewsFlash(city);
  for (const [key, bucket] of Object.entries(state.typed)) {
    delete bucket.cities[city];
    if (Object.keys(bucket.cities).length === 0) delete state.typed[key];
  }
}

function ensureBucket(type, alert) {
  if (!state.typed[type]) {
    state.typed[type] = { title: '', instructions: '', cities: {} };
  }
  const b = state.typed[type];
  if (alert.title?.trim()) b.title = alert.title;
  if (typeof alert.instructions === 'string') b.instructions = alert.instructions;
  return b;
}

function mergeAlert(alert) {
  const type = typeKey(alert.type ?? '');
  const cities = filterCities(uniqueStrings(alert.cities), prefs.notifications);
  if (cities.length === 0) return;

  if (type === 'newsflash') {
    for (const c of cities) {
      if (!state.newsFlash.cities.includes(c)) state.newsFlash.cities.push(c);
    }
    if (alert.title?.trim()) state.newsFlash.title = alert.title;
    if (typeof alert.instructions === 'string') state.newsFlash.instructions = alert.instructions;
    return;
  }

  const bucket = ensureBucket(type, alert);
  const countdown = prefs.notifications.countdownEnabled;
  for (const city of cities) {
    removeFromNewsFlash(city);
    const raw = countdown ? getCountdown(city) : null;
    const initial = typeof raw === 'number' && raw > 0 ? Math.floor(raw) : 0;
    const expired = countdown && initial <= 0;
    bucket.cities[city] = { remaining: initial, expired, expiredAt: expired ? Date.now() : null };
  }
}

function mergeEnd(alert) {
  const cities = filterCities(uniqueStrings(alert.cities), prefs.notifications);
  const removeAt = Date.now() + ENDING_TTL;

  if (alert.title?.trim()) state.ending.title = alert.title;
  if (typeof alert.instructions === 'string') state.ending.instructions = alert.instructions;

  for (const city of cities) {
    removeFromAllActive(city);
    state.ending.cities = state.ending.cities.filter((c) => c.name !== city);
    state.ending.cities.push({ name: city, removeAt });
  }
}

function tick() {
  const now = Date.now();

  if (prefs.notifications.countdownEnabled) {
    for (const bucket of Object.values(state.typed)) {
      for (const entry of Object.values(bucket.cities)) {
        if (!entry.expired && entry.remaining > 0) {
          entry.remaining -= 1;
          if (entry.remaining <= 0) {
            entry.remaining = 0;
            entry.expired = true;
            entry.expiredAt = now;
          }
        }
      }
    }

    for (const [key, bucket] of Object.entries(state.typed)) {
      for (const [cityName, entry] of Object.entries(bucket.cities)) {
        if (entry.expired && entry.expiredAt && now - entry.expiredAt > EXPIRED_GRACE) {
          delete bucket.cities[cityName];
        }
      }
      if (Object.keys(bucket.cities).length === 0) delete state.typed[key];
    }
  }

  state.ending.cities = state.ending.cities.filter((c) => now < c.removeAt);
}

function snapshot() {
  const newsFlash =
    state.newsFlash.cities.length > 0
      ? { title: state.newsFlash.title, instructions: state.newsFlash.instructions, cities: [...state.newsFlash.cities] }
      : null;

  const alerts = Object.entries(state.typed)
    .filter(([, b]) => Object.keys(b.cities).length > 0)
    .map(([type, b]) => ({
      type,
      title: b.title,
      instructions: b.instructions,
      cities: Object.entries(b.cities).map(([name, s]) => ({ name, remaining: s.remaining, expired: s.expired })),
    }));

  const ending =
    state.ending.cities.length > 0
      ? { title: state.ending.title, instructions: state.ending.instructions, cities: state.ending.cities.map((c) => ({ name: c.name, removeAt: c.removeAt })) }
      : null;

  return { newsFlash, alerts, ending, countdownEnabled: prefs.notifications.countdownEnabled };
}

function estimateHeight() {
  const snap = snapshot();
  let rows = 0;
  if (snap.newsFlash) rows += 2 + snap.newsFlash.cities.length;
  for (const a of snap.alerts) rows += 2 + a.cities.length;
  if (snap.ending) rows += 2 + snap.ending.cities.length;
  return rows === 0 ? 160 : Math.min(MAX_HEIGHT, 140 + rows * 36);
}

function computeFrame(height) {
  const { workArea } = Screen.getPrimaryDisplay();
  const maxH = Math.min(MAX_HEIGHT, Math.max(180, workArea.height - MARGIN * 2));
  const h = Math.min(Math.max(height, 160), maxH);
  return {
    x: workArea.x + workArea.width - PANEL_WIDTH - MARGIN,
    y: workArea.y + MARGIN,
    width: PANEL_WIDTH,
    height: h,
  };
}

function resize() {
  if (!win) return;
  const h = estimateHeight();
  const { workArea } = Screen.getPrimaryDisplay();
  const maxH = Math.min(MAX_HEIGHT, Math.max(180, workArea.height - MARGIN * 2));
  win.setSize(PANEL_WIDTH, Math.min(Math.max(h, 160), maxH));
}

function sync() {
  if (!win || !ready) return;
  try {
    win.webview.rpc.send.syncState({ state: snapshot() });
  } catch (err) {
    console.error('[alert-window] Sync failed:', err);
  }
}

function stopTicker() {
  if (ticker) {
    clearInterval(ticker);
    ticker = null;
  }
}

function startTicker() {
  if (ticker) return;
  ticker = setInterval(() => {
    tick();
    if (!hasContent()) {
      stopTicker();
      win?.close();
      return;
    }
    sync();
    resize();
  }, 1000);
}

// ── RPC & Window ─────────────────────────────────────────────────────────────

export const alertPanelRpc = BrowserView.defineRPC({
  maxRequestTime: 5000,
  handlers: {
    requests: {
      dismiss: () => {
        state = freshState();
        stopTicker();
        win?.close();
        return { ok: true };
      },
    },
    messages: {},
  },
});

async function getAlertUrl() {
  const channel = await Updater.localInfo.channel();
  if (channel === 'dev') {
    try {
      await fetch(`${DEV_SERVER_ORIGIN}/alertpanel.html`, { method: 'HEAD' });
      return `${DEV_SERVER_ORIGIN}/alertpanel.html`;
    } catch {
      /* fall through */
    }
  }
  return 'views://mainview/alertpanel.html';
}

async function ensureWindow() {
  if (win) return win;

  const url = await getAlertUrl();
  const frame = computeFrame(estimateHeight());

  const w = new BrowserWindow({
    title: 'RedAlert',
    url,
    frame,
    titleBarStyle: 'hidden',
    transparent: true,
    passthrough: true,
    rpc: alertPanelRpc,
  });

  ready = false;

  w.webview.on('dom-ready', () => {
    ready = true;
    sync();
  });

  w.on('close', (e) => {
    if (e.data.id === w.id) {
      win = null;
      ready = false;
      stopTicker();
      state = freshState();
      audio.reset();
    }
  });

  w.setAlwaysOnTop(true);
  win = w;
  return w;
}

async function present() {
  if (!hasContent()) {
    stopTicker();
    win?.close();
    return;
  }
  startTicker();
  const w = await ensureWindow();
  resize();
  w.show();
  sync();
}

async function loadPrefs() {
  prefs = await readPreferences();
}

// ── Exported handlers ────────────────────────────────────────────────────────

export async function refreshAfterPrefsChange() {
  await loadPrefs();
  if (win && ready) {
    sync();
    resize();
  }
}

export async function handleAlertDispatch(payload) {
  await loadPrefs();

  let audioKind = null;

  if (payload.kind === 'batch') {
    let hasNewsFlash = false;
    let hasReal = false;
    for (const a of payload.alerts) {
      if (!a || typeof a !== 'object') continue;
      mergeAlert(a);
      const t = typeof a.type === 'string' ? a.type.trim().toLowerCase() : '';
      if (t === 'newsflash') hasNewsFlash = true;
      else if (t) hasReal = true;
    }
    if (hasReal) audioKind = 'realAlert';
    else if (hasNewsFlash) audioKind = 'newsFlash';
  } else if (payload.kind === 'missiles') {
    mergeAlert({ ...payload.alert, type: 'missiles' });
    audioKind = 'realAlert';
  } else if (payload.kind === 'end') {
    if (payload.alert && typeof payload.alert === 'object') mergeEnd(payload.alert);
    audioKind = 'end';
  }

  await present();

  if (audioKind) {
    await audio.play(audioKind);
  }
}
