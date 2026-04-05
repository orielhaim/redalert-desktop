import { dlopen, suffix, FFIType } from "bun:ffi";
import { dirname, join } from "node:path";
import { fileURLToPath } from "node:url";
import { existsSync } from "node:fs";

const __dirname = dirname(fileURLToPath(import.meta.url));

function resolveLibraryPath() {
  const candidates = [
    join(__dirname, "..", "..", "app", "native", `redalert_audio.${suffix}`),
    join(__dirname, "..", "..", "native", `redalert_audio.${suffix}`),
    join(process.cwd(), "zig-out", "bin", `redalert_audio.${suffix}`),
    join(process.cwd(), "native", `redalert_audio.${suffix}`),
    join(process.cwd(), "build", `redalert_audio.${suffix}`),
  ];

  for (const p of candidates) {
    if (existsSync(p)) return p;
  }

  throw new Error(
    `Native audio library not found. Tried:\n${candidates.join("\n")}`
  );
}

const libPath = resolveLibraryPath();

const lib = dlopen(libPath, {
  ra_create: {
    args: [],
    returns: FFIType.ptr,
  },
  ra_destroy: {
    args: [FFIType.ptr],
    returns: FFIType.void,
  },
  ra_play_file: {
    args: [FFIType.ptr, FFIType.cstring, FFIType.f32],
    returns: FFIType.i32,
  },
  ra_stop: {
    args: [FFIType.ptr],
    returns: FFIType.i32,
  },
  ra_set_master_volume: {
    args: [FFIType.ptr, FFIType.f32],
    returns: FFIType.i32,
  },
  ra_is_playing: {
    args: [FFIType.ptr],
    returns: FFIType.i32,
  },
  ra_get_last_error: {
    args: [FFIType.ptr],
    returns: FFIType.cstring,
  },
});

function clampVolume(v) {
  const n = Number(v);
  if (!Number.isFinite(n)) return 1;
  return Math.max(0, Math.min(1, n));
}

export class NativeAudioEngine {
  constructor() {
    this.handle = lib.symbols.ra_create();
    if (!this.handle) {
      throw new Error("ra_create() failed");
    }

    this.currentKind = "idle";
    this.pollTimer = null;
    this.onEnded = null;
  }

  getLastError() {
    return lib.symbols.ra_get_last_error(this.handle) || "unknown native audio error";
  }

  setMasterVolume(volume) {
    const rc = lib.symbols.ra_set_master_volume(this.handle, clampVolume(volume));
    if (rc !== 0) {
      throw new Error(this.getLastError());
    }
  }

  stop() {
    lib.symbols.ra_stop(this.handle);
    this.currentKind = "idle";
    this.#stopPolling();
  }

  play({ filePath, kind, volume = 1, onEnded }) {
    if (!filePath || typeof filePath !== "string") {
      throw new Error("play() requires filePath");
    }

    this.stop();

    const pathBuf = Buffer.from(filePath + "\0", "utf8");
    const rc = lib.symbols.ra_play_file(this.handle, pathBuf, clampVolume(volume));
    if (rc !== 0) {
      throw new Error(this.getLastError());
    }

    this.currentKind = kind ?? "generic";
    this.onEnded = typeof onEnded === "function" ? onEnded : null;
    this.#startPolling();
  }

  isPlaying() {
    return lib.symbols.ra_is_playing(this.handle) === 1;
  }

  destroy() {
    this.#stopPolling();
    if (this.handle) {
      lib.symbols.ra_destroy(this.handle);
      this.handle = null;
    }
  }

  #startPolling() {
    this.#stopPolling();

    this.pollTimer = setInterval(() => {
      if (!this.handle) return;

      const playing = this.isPlaying();
      if (playing) return;

      const endedKind = this.currentKind;
      this.currentKind = "idle";
      this.#stopPolling();

      const cb = this.onEnded;
      this.onEnded = null;
      cb?.(endedKind);
    }, 120);
  }

  #stopPolling() {
    if (this.pollTimer) {
      clearInterval(this.pollTimer);
      this.pollTimer = null;
    }
  }
}