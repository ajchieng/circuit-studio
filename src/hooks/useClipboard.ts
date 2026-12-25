import { useEffect, useRef } from "react";
import { copyText, readText } from "../platform";

export type ClipboardHandlers = {
  /** Text for the copied selection, or null when nothing is selected. */
  copy: () => string | null;
  /** Like copy, and also removes the selection. */
  cut: () => string | null;
  /** Paste clipboard text; returns false if it wasn't a circuit fragment. */
  paste: (text: string) => boolean;
  /** False while a dialog is open. */
  enabled: boolean;
  /** The system clipboard refused the copy. */
  onError: (error: unknown) => void;
};

/** Text fields keep the browser's own clipboard. */
const editable = (target: EventTarget | null) =>
  target instanceof Element &&
  !!target.closest("input,textarea,select,[contenteditable=true]");
/** So does selected page text, unless the drawing itself has focus. */
function textTarget(target: EventTarget | null) {
  if (target instanceof Element && target.closest(".drawing-canvas"))
    return false;
  const selected = window.getSelection();
  return editable(target) || (!!selected && !selected.isCollapsed);
}

/**
 * Copy, cut, and paste circuit items.
 *
 * Browsers and the macOS Edit menu send DOM clipboard events; those are used
 * first. Some engines (WebKit) skip the copy event when no text is selected,
 * so Command-C/X in the canvas also copy directly, and a Command-V that
 * produces no paste event reads the clipboard through the platform.
 */
export function useClipboard(handlers: ClipboardHandlers) {
  const latest = useRef(handlers);
  latest.current = handlers;
  useEffect(() => {
    let pasteSeen = false;
    let fallbackAt = 0;
    // A copy still being written to the system clipboard. A paste that
    // arrives first uses it instead of the clipboard's older contents.
    let writing: string | null = null;
    const onCopy = (e: ClipboardEvent, cut: boolean) => {
      const h = latest.current;
      if (!h.enabled || textTarget(e.target)) return;
      const text = cut ? h.cut() : h.copy();
      if (!text) return;
      e.clipboardData?.setData("text/plain", text);
      e.preventDefault();
    };
    const copy = (e: ClipboardEvent) => onCopy(e, false);
    const cut = (e: ClipboardEvent) => onCopy(e, true);
    const paste = (e: ClipboardEvent) => {
      pasteSeen = true;
      const h = latest.current;
      if (!h.enabled || editable(e.target)) return;
      // A late paste event after the fallback already pasted.
      if (Date.now() - fallbackAt < 1000) return;
      const text = writing ?? e.clipboardData?.getData("text/plain");
      if (text && h.paste(text)) e.preventDefault();
    };
    const key = (e: KeyboardEvent) => {
      const h = latest.current;
      if (!(e.metaKey || e.ctrlKey) || e.altKey || !h.enabled) return;
      const k = e.key.toLowerCase();
      if ((k === "c" || k === "x") && !textTarget(e.target)) {
        const text = k === "x" ? h.cut() : h.copy();
        if (!text) return;
        e.preventDefault();
        writing = text;
        copyText(text)
          .catch((error) => latest.current.onError(error))
          .finally(() => {
            if (writing === text) writing = null;
          });
      } else if (k === "v" && !e.shiftKey && !editable(e.target)) {
        pasteSeen = false;
        setTimeout(() => {
          if (pasteSeen) return;
          fallbackAt = Date.now();
          const pending = writing;
          void (pending ? Promise.resolve(pending) : readText())
            .then((text) => text && latest.current.paste(text))
            .catch(() => {});
        }, 80);
      }
    };
    document.addEventListener("copy", copy);
    document.addEventListener("cut", cut);
    document.addEventListener("paste", paste);
    window.addEventListener("keydown", key);
    return () => {
      document.removeEventListener("copy", copy);
      document.removeEventListener("cut", cut);
      document.removeEventListener("paste", paste);
      window.removeEventListener("keydown", key);
    };
  }, []);
}
