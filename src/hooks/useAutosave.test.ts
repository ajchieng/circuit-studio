import { afterEach, beforeEach, describe, expect, it, vi } from "vitest";
import { emptyCircuit, makeComponent, type Circuit } from "../core/model";

class MemoryStorage implements Storage {
  private map = new Map<string, string>();
  get length() {
    return this.map.size;
  }
  key(i: number) {
    return [...this.map.keys()][i] ?? null;
  }
  getItem(key: string) {
    return this.map.get(key) ?? null;
  }
  setItem(key: string, value: string) {
    this.map.set(key, String(value));
  }
  removeItem(key: string) {
    this.map.delete(key);
  }
  clear() {
    this.map.clear();
  }
  keys() {
    return [...this.map.keys()];
  }
}

type Autosave = typeof import("./useAutosave");
let local: MemoryStorage;

/** A browser tab: its own copy of the module and its own session storage. */
async function openTab(session = new MemoryStorage()) {
  vi.resetModules();
  vi.stubGlobal("sessionStorage", session);
  const module: Autosave = await import("./useAutosave");
  const inTab = <T>(run: (m: Autosave) => T): T => {
    vi.stubGlobal("sessionStorage", session);
    return run(module);
  };
  return { session, inTab, startup: inTab((m) => m.readAutosave()) };
}

function drawing(title: string): Circuit {
  const doc = emptyCircuit();
  doc.title = title;
  doc.components.push(makeComponent(doc, "resistor", { x: 0, y: 0 }));
  return doc;
}

const slots = () =>
  local.keys().filter((k) => k.startsWith("circuit-studio:autosave:"));

beforeEach(() => {
  local = new MemoryStorage();
  vi.stubGlobal("localStorage", local);
});
afterEach(() => {
  vi.unstubAllGlobals();
  vi.useRealTimers();
});

describe("autosave slots", () => {
  it("adopts the copy an older version kept under the shared key", async () => {
    const doc = drawing("Old");
    local.setItem(
      "circuit-studio:autosave",
      JSON.stringify({ doc, path: null, dirty: true, savedAt: 1 }),
    );
    const tab = await openTab();
    expect(tab.startup.snapshot?.doc.title).toBe("Old");
    expect(local.getItem("circuit-studio:autosave")).toBeNull();
    expect(slots()).toHaveLength(1);
  });

  it("keeps two open tabs' drawings apart", async () => {
    const a = await openTab();
    a.inTab((m) =>
      m.writeAutosave({ doc: drawing("A"), path: null, dirty: true }),
    );
    // A second tab opened while A is open starts empty.
    const b = await openTab();
    expect(b.startup.snapshot).toBeNull();
    b.inTab((m) =>
      m.writeAutosave({ doc: drawing("B"), path: null, dirty: true }),
    );
    expect(slots()).toHaveLength(2);
    // A reload of A restores A, not B.
    const reloaded = await openTab(a.session);
    expect(reloaded.startup.snapshot?.doc.title).toBe("A");
  });

  it("lets a new tab adopt the drawing of a closed tab", async () => {
    const a = await openTab();
    a.inTab((m) =>
      m.writeAutosave({ doc: drawing("Closed"), path: null, dirty: true }),
    );
    // Closing the tab releases its claim (as on pagehide).
    for (const key of local.keys())
      if (key.startsWith("circuit-studio:claim:")) local.removeItem(key);
    const b = await openTab();
    expect(b.startup.snapshot?.doc.title).toBe("Closed");
  });

  it("gives a duplicated tab its own slot, leaving the original's", async () => {
    const a = await openTab();
    a.inTab((m) =>
      m.writeAutosave({ doc: drawing("A"), path: null, dirty: true }),
    );
    const copy = new MemoryStorage();
    copy.setItem(
      "circuit-studio:tab",
      a.session.getItem("circuit-studio:tab")!,
    );
    const b = await openTab(copy);
    expect(b.startup.snapshot?.doc.title).toBe("A");
    expect(copy.getItem("circuit-studio:tab")).not.toBe(
      a.session.getItem("circuit-studio:tab"),
    );
    expect(slots()).toHaveLength(2);
  });

  it("sets an unreadable copy aside instead of deleting it", async () => {
    const doc = drawing("Too long");
    doc.annotations.push({
      id: "a1",
      position: { x: 0, y: 0 },
      text: "x".repeat(10_001),
      labelMode: "text",
    });
    const a = await openTab();
    a.inTab((m) => m.writeAutosave({ doc, path: null, dirty: true }));
    const reloaded = await openTab(a.session);
    expect(reloaded.startup.snapshot).toBeNull();
    expect(reloaded.startup.unreadable).toBe("A label has invalid data.");
    const copy = reloaded.inTab((m) => m.unreadableCopy());
    expect(JSON.parse(copy!).title).toBe("Too long");
    // Editing in this tab doesn't overwrite the copy.
    reloaded.inTab((m) =>
      m.writeAutosave({ doc: drawing("New"), path: null, dirty: true }),
    );
    expect(JSON.parse(reloaded.inTab((m) => m.unreadableCopy())!).title).toBe(
      "Too long",
    );
    reloaded.inTab((m) => m.discardUnreadable());
    expect(reloaded.inTab((m) => m.unreadableCopy())).toBeNull();
    expect(slots()).toHaveLength(1);
  });

  it("removes an empty drawing's slot and stops after the window closes", async () => {
    const a = await openTab();
    a.inTab((m) =>
      m.writeAutosave({ doc: drawing("A"), path: null, dirty: true }),
    );
    expect(slots()).toHaveLength(1);
    a.inTab((m) =>
      m.writeAutosave({ doc: emptyCircuit(), path: null, dirty: false }),
    );
    expect(slots()).toHaveLength(0);
    a.inTab((m) => {
      m.writeAutosave({ doc: drawing("A"), path: null, dirty: true });
      m.stopAutosave();
      m.writeAutosave({ doc: drawing("A"), path: null, dirty: true });
    });
    expect(slots()).toHaveLength(0);
  });
});
