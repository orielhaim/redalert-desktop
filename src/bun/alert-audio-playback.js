import { unlink } from 'node:fs/promises';
import { tmpdir } from 'node:os';
import { join } from 'node:path';
import { randomBytes } from 'node:crypto';
import { fileURLToPath } from 'node:url';
import { NativeAudioEngine } from './native-audio.js';

let engine = null;

function getEngine() {
  if (!engine) {
    engine = new NativeAudioEngine();
  }
  return engine;
}

/** @type {string | null} */
let tempFileToDelete = null;

function cleanTempFile() {
  if (tempFileToDelete) {
    const p = tempFileToDelete;
    tempFileToDelete = null;
    unlink(p).catch(() => {});
  }
}

export function stopAlertPlayback() {
  try {
    getEngine().stop();
  } catch (err) {
    console.error('[audio] stop failed:', err?.message ?? err);
  }
  cleanTempFile();
}

/**
 * @param {string} url
 * @returns {Promise<{ path: string, cleanup: boolean }>}
 */
async function urlToLocalPath(url) {
  if (url.startsWith('file:')) {
    return { path: fileURLToPath(url), cleanup: false };
  }

  const res = await fetch(url);
  if (!res.ok) throw new Error(`HTTP ${res.status}`);
  const buf = await res.arrayBuffer();
  const match = /\.([a-zA-Z0-9]+)(?:\?|#|$)/.exec(url);
  const ext = match && /^[a-z0-9]+$/i.test(match[1]) ? match[1] : 'mp3';
  const p = join(tmpdir(), `redalert-${randomBytes(8).toString('hex')}.${ext}`);
  await Bun.write(p, buf);
  return { path: p, cleanup: true };
}

/**
 * @param {string} url
 * @param {{ onEnded?: () => void }} [opts]
 */
export async function playAlertFromUrl(url, opts = {}) {
  const { onEnded } = opts;

  stopAlertPlayback();

  let resolved;
  try {
    resolved = await urlToLocalPath(url);
  } catch (err) {
    console.error('[audio] could not resolve sound URL:', err?.message ?? err);
    return;
  }

  if (resolved.cleanup) tempFileToDelete = resolved.path;

  try {
    getEngine().play({
      filePath: resolved.path,
      volume: 1,
      onEnded: () => {
        cleanTempFile();
        onEnded?.();
      },
    });
  } catch (err) {
    console.error('[audio] native playback failed:', err?.message ?? err);
    cleanTempFile();
  }
}
