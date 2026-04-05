import type { ElectrobunConfig } from "electrobun";

export default {
	app: {
		name: "RedAlert",
		identifier: "redalert.orielhaim.com",
		version: "0.2.0",
	},
	runtime: {
		exitOnLastWindowClosed: false,
	},
	build: {
		bun: {
			entrypoint: "src/bun/index.js",
		},
		// Vite builds to dist/, we copy from there
		copy: {
			"dist/index.html": "views/mainview/index.html",
			"dist/alertpanel.html": "views/mainview/alertpanel.html",
			"dist/assets": "views/mainview/assets",
			"src/mainview/assets/logo.png": "views/mainview/assets/logo.png",
			"src/mainview/assets/icon_16x16.png": "views/mainview/assets/icon_16x16.png",
			"dist/alert-sounds": "views/mainview/alert-sounds",
			"zig-out/bin/redalert_audio.dll": "native/redalert_audio.dll",
		},
		// Ignore Vite output in watch mode - HMR handles view rebuilds separately
		watchIgnore: ["dist/**"],
		mac: {
			bundleCEF: false,
			icons: "icon.iconset"
		},
		linux: {
			bundleCEF: false,
			icon: "src/mainview/assets/logo.png",
		},
		win: {
			bundleCEF: false,
			icon: "icon.ico",
		},
	},
	release: {
    baseUrl: "https://redalert-desk-cdn.orielhaim.com",
  },
} satisfies ElectrobunConfig;