import { defineConfig } from "vite";
import react from "@vitejs/plugin-react";
export default defineConfig({
  // GitHub Pages serves the web build under /circuit-studio/; the desktop
  // app and local development use the root.
  base: process.env.BASE_PATH ?? "/",
  plugins: [react()],
  server: { port: 1420, strictPort: true },
  clearScreen: false,
});
