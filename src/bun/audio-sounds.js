import { join } from 'node:path';
import { Utils, Updater } from 'electrobun/bun';
import { readPreferences, updateSection } from './preferences.js';

const DEV_SERVER_BASE = 'http://localhost:5173';
const SOUNDS_DIR = 'alert-sounds';
const CUSTOM_SOUNDS_DIR = 'alert-sounds';
const ALLOWED_EXT = new Set(['.mp3', '.wav', '.ogg', '.m4a', '.aac', '.webm', '.flac']);

// ── Base URL resolution (built-in assets) ────────────────────────────────────

let _baseUrl = null;

async function resolveBaseUrl() {
  if (_baseUrl) return _baseUrl;

  const channel = await Updater.localInfo.channel();
  if (channel === 'dev') {
    try {
      const r = await fetch(`${DEV_SERVER_BASE}/${SOUNDS_DIR}/sounds.json`, {
        method: 'HEAD',
        signal: AbortSignal.timeout(500),
      });
      if (r.ok) {
        _baseUrl = `${DEV_SERVER_BASE}/${SOUNDS_DIR}`;
        return _baseUrl;
      }
    } catch {
      /* fall through to production path */
    }
  }

  _baseUrl = `views://mainview/${SOUNDS_DIR}`;
  return _baseUrl;
}

export function invalidateBaseUrlCache() {
  _baseUrl = null;
  _builtInCache = null;
}

// ── Built-in sounds ──────────────────────────────────────────────────────────

let _builtInCache = null;

async function loadBuiltInSounds() {
  if (_builtInCache) return _builtInCache;

  const base = await resolveBaseUrl();
  try {
    const res = await fetch(`${base}/sounds.json`, { signal: AbortSignal.timeout(2000) });
    if (!res.ok) throw new Error(`HTTP ${res.status}`);
    const { sounds = [] } = await res.json();

    _builtInCache = sounds
      .filter((s) => s?.id && s?.name && s?.url)
      .map((s) => ({ id: s.id, name: s.name, url: `${base}/${s.url}`, source: 'builtin' }));
  } catch (err) {
    console.error('[audio] Failed to load built-in sounds:', err?.message);
    _builtInCache = [];
  }

  return _builtInCache;
}

export function invalidateBuiltInCache() {
  _builtInCache = null;
}

// ── Custom sounds directory ──────────────────────────────────────────────────

function customDir() {
  return join(Utils.paths.userData, CUSTOM_SOUNDS_DIR);
}

function customPath(fileName) {
  return join(customDir(), fileName);
}

async function ensureCustomDir() {
  const keep = join(customDir(), '.keep');
  if (!(await Bun.file(keep).exists().catch(() => false))) {
    await Bun.write(keep, '');
  }
}

// ── Public API ───────────────────────────────────────────────────────────────

/** Returns the full merged list of available sounds (built-in + custom). */
export async function getAlertSounds() {
  const [builtIn, prefs] = await Promise.all([loadBuiltInSounds(), readPreferences()]);

  const customEntries = Array.isArray(prefs.audio?.customSounds) ? prefs.audio.customSounds : [];
  const custom = customEntries
    .filter((s) => s?.id && s?.name && s?.url)
    .map((s) => ({ id: s.id, name: s.name, url: `file://${customPath(s.url)}`, source: 'custom' }));

  return [...builtIn, ...custom];
}

/** Resolves a soundId to a playable URL, or null. */
export async function resolveSoundUrl(soundId) {
  if (!soundId || soundId === 'disabled') return null;
  const all = await getAlertSounds();
  return all.find((s) => s.id === soundId)?.url ?? null;
}

/** Copies an audio file into custom storage and registers it. */
export async function importCustomSound({ filePath, name }) {
  if (!filePath || typeof filePath !== 'string') return { ok: false, error: 'No file path provided.' };
  if (!name?.trim()) return { ok: false, error: 'Name is required.' };

  const ext = filePath.slice(filePath.lastIndexOf('.')).toLowerCase();
  if (!ALLOWED_EXT.has(ext)) return { ok: false, error: `Unsupported file type: ${ext}` };

  const src = Bun.file(filePath);
  if (!(await src.exists())) return { ok: false, error: 'Source file not found.' };

  await ensureCustomDir();

  const id = `custom-${Date.now()}-${Math.random().toString(36).slice(2, 7)}`;
  const baseName = filePath.slice(Math.max(filePath.lastIndexOf('/'), filePath.lastIndexOf('\\')) + 1);
  const storedName = `${id}-${baseName}`;
  const dest = customPath(storedName);

  try {
    await Bun.write(dest, await src.bytes());
  } catch (err) {
    return { ok: false, error: err?.message || 'Failed to copy file.' };
  }

  const prefs = await readPreferences();
  const existing = Array.isArray(prefs.audio?.customSounds) ? prefs.audio.customSounds : [];
  const entry = { id, name: name.trim(), url: storedName };

  await updateSection('audio', { ...prefs.audio, customSounds: [...existing, entry] });

  return { ok: true, sound: { id, name: name.trim(), url: `file://${dest}`, source: 'custom' } };
}

/** Removes a custom sound by id. */
export async function removeCustomSound({ id }) {
  if (!id) return { ok: false, error: 'Invalid id.' };

  const prefs = await readPreferences();
  const existing = Array.isArray(prefs.audio?.customSounds) ? prefs.audio.customSounds : [];
  const entry = existing.find((s) => s.id === id);
  if (!entry) return { ok: false, error: 'Sound not found.' };

  try {
    const f = Bun.file(customPath(entry.url));
    if (await f.exists()) await f.delete?.();
  } catch {
    /* already gone */
  }

  await updateSection('audio', { ...prefs.audio, customSounds: existing.filter((s) => s.id !== id) });
  return { ok: true };
}

/** Updates the sound slot assignments (newsFlash / realAlert). */
export async function updateSlotPreferences({ slots }) {
  if (!slots || typeof slots !== 'object') return { ok: false, error: 'Invalid data.' };

  const prefs = await readPreferences();
  const current = prefs.audio ?? {};

  const newsFlashId =
    typeof slots.newsFlash?.soundId === 'string'
      ? slots.newsFlash.soundId
      : current.slots?.newsFlash?.soundId ?? 'disabled';

  const realAlertId =
    typeof slots.realAlert?.soundId === 'string'
      ? slots.realAlert.soundId
      : current.slots?.realAlert?.soundId ?? 'disabled';

  await updateSection('audio', {
    ...current,
    slots: { newsFlash: { soundId: newsFlashId }, realAlert: { soundId: realAlertId } },
  });

  return { ok: true };
}
