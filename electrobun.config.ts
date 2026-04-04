import type { ElectrobunConfig } from "electrobun";

export default {
	app: {
		name: "RedAlert",
		identifier: "redalert.orielhaim.com",
		version: "1.0.0",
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
		},
		// Ignore Vite output in watch mode — HMR handles view rebuilds separately
		watchIgnore: ["dist/**"],
		mac: {
			bundleCEF: false,
		},
		linux: {
			bundleCEF: false,
		},
		win: {
			bundleCEF: false,
		},
	},
} satisfies ElectrobunConfig;
