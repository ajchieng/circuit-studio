import { defineConfig, type Plugin } from "vite";
import react from "@vitejs/plugin-react";

/**
 * The web build's content security policy, matching the desktop app's
 * (src-tauri/tauri.conf.json), which Tauri applies itself. Left out of the
 * dev server, whose hot reload relies on inline scripts.
 */
const WEB_CSP = [
  "default-src 'self'",
  "style-src 'self' 'unsafe-inline'",
  "img-src 'self' data: blob:",
  "script-src 'self'",
  "object-src 'none'",
  "base-uri 'self'",
  "form-action 'none'",
].join("; ");

const webCsp = (): Plugin => ({
  name: "web-csp",
  apply: (_, { command }) =>
    command === "build" && !process.env.TAURI_ENV_PLATFORM,
  transformIndexHtml: () => [
    {
      tag: "meta",
      attrs: { "http-equiv": "Content-Security-Policy", content: WEB_CSP },
      injectTo: "head-prepend",
    },
  ],
});

export default defineConfig({
  // GitHub Pages serves the web build under /circuit-studio/; the desktop
  // app and local development use the root.
  base: process.env.BASE_PATH ?? "/",
  plugins: [react(), webCsp()],
  // MathJax (about 1.4 MB, 480 kB gzipped) is already split into its own
  // chunk and loaded only for drawings with LaTeX labels.
  build: { chunkSizeWarningLimit: 1500 },
  // MathJax loads extra font files at run time, and each registers its
  // glyphs on the font module it imports by path. Pre-bundling MathJax for
  // the dev server would give those files a second copy of that module.
  optimizeDeps: { exclude: ["@mathjax/src", "@mathjax/mathjax-newcm-font"] },
  server: { port: 1420, strictPort: true },
  clearScreen: false,
});
