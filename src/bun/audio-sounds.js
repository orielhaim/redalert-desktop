import { join } from 'node:path';
import { Utils, Updater } from 'electrobun/bun';
import { readPreferences, updateSection } from './preferences.js';

const DEV_SERVER_BASE = 'http://localhost:5173';
const SOUNDS_DIR_NAME = 'alert-sounds';
const ALLOWED_EXTENSIONS = new Set(['.mp3', '.wav', '.ogg', '.m4a', '.aac', '.webm', '.flac']);

let _builtInSounds = null;
let _devUrlChecked = false;
let _devUrlBase = null;

async function getBuiltInBaseUrl() {
  if (_devUrlChecked) return _devUrlBase;
  _devUrlChecked = true;

  const channel = await Updater.localInfo.channel();
  if (channel === 'dev') {
    try {
      const res = await fetch(`${DEV_SERVER_BASE}/alert-sounds/sounds.json`, { method: 'HEAD', signal: AbortSignal.timeout(500) });
      if (res.ok) {
        _devUrlBase = `${DEV_SERVER_BASE}/alert-sounds`;
        return _devUrlBase;
      }
    } catch { /* fall through */ }
  }

  _devUrlBase = 'views://mainview/alert-sounds';
  return _devUrlBase;
}

export function invalidateDevUrlCache() {
  _devUrlChecked = false;
  _devUrlBase = null;
}

async function loadBuiltInSounds() {
  if (_builtInSounds) return _builtInSounds;

  const baseUrl = await getBuiltInBaseUrl();
  try {
    const res = await fetch(`${baseUrl}/sounds.json`, { signal: AbortSignal.timeout(2000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const data = await res.json();
    const sounds = Array.isArray(data?.sounds) ? data.sounds : [];
    _builtInSounds = sounds
      .filter((s) => s && typeof s.id === 'string' && typeof s.name === 'string' && typeof s.url === 'string')
      .map((s) => ({
        id: s.id,
        name: s.name,
        url: `${baseUrl}/${s.url}`,
        source: 'builtin',
      }));
  } catch (err) {
    console.error('[audio] Failed to load built-in sounds manifest:', err?.message);
    _builtInSounds = [];
  }

  return _builtInSounds;
}

export function invalidateBuiltInCache() {
  _builtInSounds = null;
}

function customSoundsDir() {
  return join(Utils.paths.userData, SOUNDS_DIR_NAME);
}

function customSoundPath(fileName) {
  return join(customSoundsDir(), fileName);
}

async function ensureCustomSoundsDir() {
  const dir = customSoundsDir();
  const exists = await Bun.file(join(dir, '.keep')).exists().catch(() => false);
  if (!exists) {
    await Bun.write(join(dir, '.keep'), '');
  }
}

export async function getAlertSounds() {
  const [builtIn, prefs] = await Promise.all([loadBuiltInSounds(), readPreferences()]);
  const customRaw = Array.isArray(prefs.audio?.customSounds) ? prefs.audio.customSounds : [];

  const custom = customRaw
    .filter((s) => s && typeof s.id === 'string' && typeof s.name === 'string' && typeof s.url === 'string')
    .map((s) => ({
      id: s.id,
      name: s.name,
      url: `file://${customSoundPath(s.url)}`,
      source: 'custom',
    }));

  return [...builtIn, ...custom];
}

export async function resolveSoundUrl(soundId) {
  if (!soundId || soundId === 'disabled') return null;
  const sounds = await getAlertSounds();
  const found = sounds.find((s) => s.id === soundId);
  return found?.url ?? null;
}

export async function importCustomAlertSound({ filePath, name }) {
  if (!filePath || typeof filePath !== 'string') {
    return { ok: false, error: 'No file path provided.' };
  }
  if (!name || typeof name !== 'string' || !name.trim()) {
    return { ok: false, error: 'Name is required.' };
  }

  const trimmedName = name.trim();
  const ext = filePath.slice(filePath.lastIndexOf('.')).toLowerCase();
  if (!ALLOWED_EXTENSIONS.has(ext)) {
    return { ok: false, error: `Unsupported file type: ${ext}` };
  }

  const sourceFile = Bun.file(filePath);
  if (!(await sourceFile.exists())) {
    return { ok: false, error: 'Source file not found.' };
  }

  await ensureCustomSoundsDir();

  const id = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const baseName = filePath.slice(Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\')) + 1);
  const relativeUrl = `${id}-${baseName}`;
  const destPath = customSoundPath(relativeUrl);

  try {
    const bytes = await sourceFile.bytes();
    await Bun.write(destPath, bytes);
  } catch (err) {
    return { ok: false, error: err?.message || 'Failed to copy file.' };
  }

  const prefs = await readPreferences();
  const existing = Array.isArray(prefs.audio?.customSounds) ? prefs.audio.customSounds : [];
  // Store same shape as built-in manifest: { id, name, url } where url is relative filename
  const newEntry = { id, name: trimmedName, url: relativeUrl };

  await updateSection('audio', {
    ...(prefs.audio ?? {}),
    customSounds: [...existing, newEntry],
  });

  return {
    ok: true,
    sound: {
      id,
      name: trimmedName,
      url: `file://${destPath}`,
      source: 'custom',
    },
  };
}

export async function removeCustomAlertSound({ id }) {
  if (!id || typeof id !== 'string') return { ok: false, error: 'Invalid id.' };

  const prefs = await readPreferences();
  const existing = Array.isArray(prefs.audio?.customSounds) ? prefs.audio.customSounds : [];
  const entry = existing.find((s) => s.id === id);
  if (!entry) return { ok: false, error: 'Sound not found.' };

  const filePath = customSoundPath(entry.url);
  try {
    await Bun.file(filePath).exists() && (await Bun.file(filePath).delete?.());
  } catch { /* ignore if already gone */ }

  await updateSection('audio', {
    ...(prefs.audio ?? {}),
    customSounds: existing.filter((s) => s.id !== id),
  });

  return { ok: true };
}

export async function updateAudioPrefs({ slots }) {
  if (!slots || typeof slots !== 'object') return { ok: false, error: 'Invalid data.' };

  const prefs = await readPreferences();
  const currentAudio = prefs.audio ?? {};

  const newsFlashId = typeof slots.newsFlash?.soundId === 'string' ? slots.newsFlash.soundId : (currentAudio.slots?.newsFlash?.soundId ?? 'disabled');
  const realAlertId = typeof slots.realAlert?.soundId === 'string' ? slots.realAlert.soundId : (currentAudio.slots?.realAlert?.soundId ?? 'disabled');

  await updateSection('audio', {
    ...currentAudio,
    slots: {
      newsFlash: { soundId: newsFlashId },
      realAlert: { soundId: realAlertId },
    },
  });

  return { ok: true };
}
