import { useEffect, useRef } from "react";
import { native } from "../platform";

/** Command-key shortcuts. On desktop the native app menu dispatches these. */
const commandKeys = (shift: boolean): Record<string, string> => ({
  n: "new",
  o: "open",
  s: shift ? "saveAs" : "save",
  e: "export",
  "0": "fit",
  d: "duplicate",
  a: "selectAll",
  z: shift ? "redo" : "undo",
});
/** Single-key shortcuts, active only outside text fields and side panels. */
const plainKeys: Record<string, string> = {
  delete: "delete",
  backspace: "delete",
  r: "rotate",
  m: "mirror",
  v: "tool:select",
  w: "tool:wire",
  t: "tool:label",
  j: "tool:junction",
  h: "tool:pan",
  "?": "help",
};

export type ShortcutOptions = {
  /** Escape always reaches the app, which decides what it closes. */
  onEscape: () => void;
  /** A modal dialog is open: only Escape is handled. */
  modalOpen: boolean;
  /** A side panel (export) is open: single-key tools are disabled. */
  panelOpen: boolean;
  run: (action: string) => void;
};

export function useShortcuts(options: ShortcutOptions) {
  const latest = useRef(options);
  latest.current = options;
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const o = latest.current;
      const input = (e.target as HTMLElement).closest(
        "input,textarea,select,[contenteditable=true]",
      );
      if (e.key === "Escape") {
        o.onEscape();
        return;
      }
      if (o.modalOpen) return;
      const command = e.metaKey || e.ctrlKey,
        k = e.key.toLowerCase();
      if (command) {
        const action = commandKeys(e.shiftKey)[k];
        if (input && ["z", "d", "a"].includes(k)) return;
        if (action) {
          if (!native) {
            e.preventDefault();
            o.run(action);
          }
          return;
        }
      }
      if (input || command || e.altKey || o.panelOpen) return;
      if (k.startsWith("arrow")) {
        // Elsewhere, arrow keys keep scrolling panels and moving focus.
        const target = e.target as Element;
        if (target !== document.body && !target.closest(".drawing-canvas"))
          return;
        e.preventDefault();
        o.run(`nudge:${k.slice(5)}:${e.shiftKey ? 5 : 1}`);
        return;
      }
      const action = plainKeys[k];
      if (!action) return;
      if (action === "delete") e.preventDefault();
      o.run(action);
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  }, []);
}
