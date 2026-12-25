import { useEffect, useRef } from "react";
import type { Circuit } from "../core/model";
import { parseCircuit } from "../core/serialization";
import { native } from "../platform";

const KEY = "circuit-studio:autosave";
const DELAY = 500;

export type Snapshot = {
  doc: Circuit;
  path: string | null;
  dirty: boolean;
  savedAt: number;
};

const isEmpty = (doc: Circuit) =>
  !doc.components.length &&
  !doc.wires.length &&
  !doc.junctions.length &&
  !doc.annotations.length;

/** The last autosaved drawing, validated like an opened file, or null. */
export function readAutosave(): Snapshot | null {
  try {
    const raw = localStorage.getItem(KEY);
    if (!raw) return null;
    const data = JSON.parse(raw) as Partial<Snapshot>;
    const doc = parseCircuit(JSON.stringify(data.doc));
    return {
      doc,
      path: typeof data.path === "string" ? data.path : null,
      dirty: data.dirty === true,
      savedAt: Number(data.savedAt) || 0,
    };
  } catch {
    return null;
  }
}

export function clearAutosave() {
  try {
    localStorage.removeItem(KEY);
  } catch {
    // Storage can be unavailable (private mode); nothing to clear.
  }
}

/**
 * Keep a copy of the drawing in local storage.
 *
 * - Browser: every drawing is kept, so a reload or a closed tab restores it.
 * - Desktop: only unsaved edits are kept, for recovery after a crash; once
 *   the file is saved, the copy is removed.
 *
 * Pass `enabled: false` while the user is deciding whether to restore an
 * older copy, so it isn't overwritten first.
 */
export function useAutosave(
  state: {
    doc: Circuit;
    path: string | null;
    dirty: boolean;
    enabled: boolean;
  },
  onError: (message: string) => void,
) {
  const latest = useRef(state);
  latest.current = state;
  const failed = useRef(false);
  const write = () => {
    const { doc, path, dirty, enabled } = latest.current;
    if (!enabled) return;
    try {
      if (native ? !dirty : isEmpty(doc) && !dirty) {
        localStorage.removeItem(KEY);
        return;
      }
      const snapshot: Snapshot = { doc, path, dirty, savedAt: Date.now() };
      localStorage.setItem(KEY, JSON.stringify(snapshot));
      failed.current = false;
    } catch {
      if (!failed.current)
        onError(
          "Autosave failed because local storage is full or unavailable. Save the project to keep your changes.",
        );
      failed.current = true;
    }
  };
  const writeRef = useRef(write);
  writeRef.current = write;
  useEffect(() => {
    const timer = setTimeout(() => writeRef.current(), DELAY);
    return () => clearTimeout(timer);
  }, [state.doc, state.path, state.dirty, state.enabled]);
  // Write immediately when the page goes away, so the last edit isn't lost
  // inside the debounce window.
  useEffect(() => {
    const flush = () => writeRef.current();
    window.addEventListener("pagehide", flush);
    return () => window.removeEventListener("pagehide", flush);
  }, []);
}
