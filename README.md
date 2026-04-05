# RedAlert Desktop

Desktop client for [RedAlert](https://redalert.orielhaim.com): real-time rocket and alert notifications for Israeli cities. The app stays in the system tray, opens a main settings window when you need it, and surfaces alert panels with audio when events arrive over the wire.

### Just install from the [releases page](https://github.com/orielhaim/redalert-desktop/releases).

## Features

- **Live alerts** - Socket.IO connection to the RedAlert service.
- **Secure sign-in** - API key verified against the service and stored with the OS secret store.
- **City catalog** - Synced from the API so preferences and filtering stay aligned with the backend.
- **Audio** - Configurable alert sounds, including custom imports.

## Requirements

- [Bun](https://bun.sh) (runtime and package manager)
- For **production Windows builds** that include native audio: build `zig-out/bin/redalert_audio.dll` from the Zig project (`build.zig`) so Electrobun’s `copy` step can embed it (see `electrobun.config.ts`).

## Quick start

```bash
bun install
bun run dev:hmr
```