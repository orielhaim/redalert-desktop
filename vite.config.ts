import { defineConfig } from "vite";
import path from "path";
import react from "@vitejs/plugin-react";
import tailwindcss from "@tailwindcss/vite";

export default defineConfig({
	plugins: [react(), tailwindcss()],
	root: "src/mainview",
	build: {
		outDir: "../../dist",
		emptyOutDir: true,
		rollupOptions: {
			input: {
				index: path.resolve(__dirname, "src/mainview/index.html"),
				alertpanel: path.resolve(__dirname, "src/mainview/alertpanel.html"),
			},
		},
	},
	resolve: {
		alias: {
			"@": path.resolve(__dirname, "src/mainview"),
		},
	},
	server: {
		port: 5173,
		strictPort: true,
	},
});
