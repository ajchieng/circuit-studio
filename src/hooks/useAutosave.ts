import { useEffect, useRef } from "react";
import type { Circuit } from "../core/model";
import { parseCircuit } from "../core/serialization";
import { native } from "../platform";

/*
 * Each browser tab autosaves into its own slot, so two open tabs don't
 * overwrite each other's drawing. A tab keeps its slot id in session
 * storage (kept across reloads) and claims the slot with a heartbeat that
 * names the page. A new tab adopts the most recent slot that no open tab
 * has claimed lately. If two tabs ever claim one slot (a duplicated tab
 * copies session storage), the earlier one moves to a fresh slot.
 */
const SLOT = "circuit-studio:autosave";
const CLAIM = "circuit-studio:claim:";
const TAB = "circuit-studio:tab";
/** The key of a drawing that couldn't be restored, set aside for the user. */
const UNREADABLE = "circuit-studio:unreadable";
const DELAY = 500;
const HEARTBEAT = 5000;
// Browsers slow timers in background tabs to once a minute, so a claim
// stays valid well beyond that.
const STALE = 150_000;

export type Snapshot = {
  doc: Circuit;
  path: string | null;
  dirty: boolean;
  savedAt: number;
};

export type Startup = {
  /** The drawing this tab last autosaved, or one a closed tab left. */
  snapshot: Snapshot | null;
  /** Why an autosaved drawing couldn't be restored; a copy is kept. */
  unreadable: string | null;
};

const randomId = () =>
  typeof crypto.randomUUID === "function"
    ? crypto.randomUUID()
    : Math.random().toString(36).slice(2) + Date.now().toString(36);
const page = randomId();
let tab = randomId();
let startup: Startup | null = null;
let stopped = false;
const slotKey = (id = tab) => `${SLOT}:${id}`;
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

const isEmpty = (doc: Circuit) =>
  !doc.components.length &&
  !doc.wires.length &&
  !doc.junctions.length &&
  !doc.annotations.length;

function readClaim(id: string): { page: string; at: number } | null {
  try {
    const claim = JSON.parse(localStorage.getItem(CLAIM + id) ?? "null");
    return claim && typeof claim.page === "string"
      ? { page: claim.page, at: Number(claim.at) || 0 }
      : null;
  } catch {
    return null;
  }
}

/**
 * Keep this tab's claim on its slot fresh. Returns true when another tab
 * had taken the slot over, so this tab moved to a new, empty one.
 */
function claimSlot(): boolean {
  const claim = readClaim(tab);
  const moved = !!claim && claim.page !== page;
  if (moved) {
    tab = randomId();
    sessionStorage.setItem(TAB, tab);
  }
  localStorage.setItem(CLAIM + tab, JSON.stringify({ page, at: Date.now() }));
  return moved;
}

function parseSnapshot(raw: string): Snapshot {
  let data: Partial<Snapshot>;
  try {
    data = JSON.parse(raw) as Partial<Snapshot>;
  } catch {
    throw new Error("The autosaved copy is not valid JSON.");
  }
  return {
    doc: parseCircuit(JSON.stringify(data.doc ?? null)),
    path: typeof data.path === "string" ? data.path : null,
    dirty: data.dirty === true,
    savedAt: Number(data.savedAt) || 0,
  };
}

function savedAt(raw: string | null): number {
  try {
    return Number(JSON.parse(raw ?? "{}").savedAt) || 0;
  } catch {
    return 0;
  }
}

/**
 * Choose this tab's autosave slot and read its drawing, validated like an
 * opened file. Runs once per page load; later calls return the same result.
 */
export function readAutosave(): Startup {
  if (startup) return startup;
  startup = { snapshot: null, unreadable: null };
  try {
    const now = Date.now();
    const set = localStorage.getItem(UNREADABLE);
    const slots: string[] = [];
    const stale: string[] = [];
    for (let i = 0; i < localStorage.length; i++) {
      const key = localStorage.key(i);
      if (!key) continue;
      if (key.startsWith(`${SLOT}:`) && key !== set)
        slots.push(key.slice(SLOT.length + 1));
      else if (key.startsWith(CLAIM)) {
        const id = key.slice(CLAIM.length);
        if (now - (readClaim(id)?.at ?? 0) > STALE) stale.push(key);
      }
    }
    for (const key of stale) localStorage.removeItem(key);
    const own = sessionStorage.getItem(TAB);
    let source: string | null = null;
    if (own) {
      // A reload of a tab keeps its own slot.
      tab = own;
      if (slots.includes(own)) source = slotKey(own);
    } else {
      // A new tab adopts the latest drawing no open tab is using, or one an
      // older version kept under a single shared key.
      let newest = -1;
      for (const id of slots) {
        const claim = readClaim(id);
        if (claim && now - claim.at <= STALE) continue;
        const at = savedAt(localStorage.getItem(slotKey(id)));
        if (at > newest) [newest, tab] = [at, id];
      }
      if (newest >= 0) source = slotKey(tab);
      else if (localStorage.getItem(SLOT) !== null && set !== SLOT)
        source = SLOT;
    }
    sessionStorage.setItem(TAB, tab);
    // A duplicated tab finds its slot claimed and moves to a new one,
    // starting from a copy of the drawing.
    claimSlot();
    if (!source) return startup;
    const raw = localStorage.getItem(source) ?? "";
    try {
      startup.snapshot = parseSnapshot(raw);
    } catch (e) {
      // Set the copy aside, untouched, and give this tab a fresh slot.
      localStorage.setItem(UNREADABLE, source);
      if (source === slotKey()) {
        localStorage.removeItem(CLAIM + tab);
        tab = randomId();
        sessionStorage.setItem(TAB, tab);
        claimSlot();
      }
      startup.unreadable = message(e);
      return startup;
    }
    if (source === SLOT) localStorage.removeItem(SLOT);
    if (source !== slotKey()) localStorage.setItem(slotKey(), raw);
  } catch {
    // Storage is unavailable (private mode) or full; start empty.
  }
  return startup;
}

/** The drawing that couldn't be restored, as a project file's text. */
export function unreadableCopy(): string | null {
  try {
    const key = localStorage.getItem(UNREADABLE);
    const raw = key && localStorage.getItem(key);
    if (!raw) return null;
    try {
      const data = JSON.parse(raw) as { doc?: unknown };
      if (data && typeof data === "object" && data.doc !== undefined)
        return JSON.stringify(data.doc, null, 2) + "\n";
    } catch {
      // Not JSON: return it as it was stored.
    }
    return raw;
  } catch {
    return null;
  }
}

export function discardUnreadable() {
  try {
    const key = localStorage.getItem(UNREADABLE);
    if (key) localStorage.removeItem(key);
    localStorage.removeItem(UNREADABLE);
  } catch {
    // Storage can be unavailable; nothing to discard.
  }
}

export function clearAutosave() {
  try {
    localStorage.removeItem(slotKey());
  } catch {
    // Storage can be unavailable (private mode); nothing to clear.
  }
}

/**
 * Stop autosaving and remove this tab's copy, when the window closes after
 * the user has saved or discarded their changes.
 */
export function stopAutosave() {
  stopped = true;
  clearAutosave();
  try {
    if (readClaim(tab)?.page === page) localStorage.removeItem(CLAIM + tab);
  } catch {
    // Nothing to release.
  }
}

/**
 * Write the drawing to this tab's slot, or remove the slot when there is
 * nothing worth keeping. Throws when storage is full or unavailable.
 */
export function writeAutosave(state: {
  doc: Circuit;
  path: string | null;
  dirty: boolean;
}) {
  if (stopped) return;
  const { doc, path, dirty } = state;
  claimSlot();
  if (native ? !dirty : isEmpty(doc) && !dirty) {
    localStorage.removeItem(slotKey());
    return;
  }
  const snapshot: Snapshot = { doc, path, dirty, savedAt: Date.now() };
  localStorage.setItem(slotKey(), JSON.stringify(snapshot));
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
    if (!latest.current.enabled) return;
    try {
      writeAutosave(latest.current);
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
  useEffect(() => {
    const beat = () => {
      if (stopped) return;
      try {
        // Moved to a new slot: put this tab's drawing there.
        if (claimSlot()) writeRef.current();
      } catch {
        // Reported by the next write.
      }
    };
    // Write immediately when the page goes away, so the last edit isn't
    // lost inside the debounce window, and release the slot.
    const leave = () => {
      writeRef.current();
      try {
        if (readClaim(tab)?.page === page) localStorage.removeItem(CLAIM + tab);
      } catch {
        // Nothing to release.
      }
    };
    const timer = setInterval(beat, HEARTBEAT);
    window.addEventListener("pagehide", leave);
    window.addEventListener("pageshow", beat);
    window.addEventListener("storage", beat);
    return () => {
      clearInterval(timer);
      window.removeEventListener("pagehide", leave);
      window.removeEventListener("pageshow", beat);
      window.removeEventListener("storage", beat);
    };
  }, []);
}
