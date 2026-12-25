import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  // GitHub Pages serves the web build under /circuit-studio/; the desktop
  // app and local development use the root.
  base: process.env.BASE_PATH ?? "/",
  plugins: [react()],
  // MathJax (about 1.4 MB, 480 kB gzipped) is already split into its own
  // chunk and loaded only for drawings with LaTeX labels.
  build: { chunkSizeWarningLimit: 1500 },
  server: { port: 1420, strictPort: true },
  clearScreen: false,
});
