import { useCallback, useEffect, useRef, useState } from "react";
import { Maximize, Minus, Plus, X } from "lucide-react";
import { Canvas, type CanvasHandle, type Tool } from "./components/Canvas";
import { CursorReadout } from "./components/CursorReadout";
import { Dialog, UnsavedDialog, type DialogName } from "./components/Dialogs";
import { ExportPanel, fileName } from "./components/ExportPanel";
import { IconButton } from "./components/IconButton";
import { Inspector } from "./components/Inspector";
import { Library } from "./components/Library";
import { TitleBar, Toolbar } from "./components/Toolbar";
import {
  allItems,
  deleteSelection,
  emptyCircuit,
  isSelected,
  moveComponent,
  moveItems,
  pruneSelection,
  registry,
  withSymbolStyle,
  type Circuit,
  type Component,
  type Kind,
  type Selection,
} from "./core/model";
import {
  extractFragment,
  parseFragment,
  pasteFragment,
  serializeFragment,
  type Fragment,
} from "./core/clipboard";
import { commit, endGroup, history, redo, undo } from "./core/history";
import {
  LIMITS,
  overLimit,
  parseCircuit,
  serialize,
} from "./core/serialization";
import {
  clearAutosave,
  discardUnreadable,
  readAutosave,
  stopAutosave,
  unreadableCopy,
  useAutosave,
} from "./hooks/useAutosave";
import { usePreference } from "./hooks/usePreference";
import { useClipboard } from "./hooks/useClipboard";
import { useFocusTrap } from "./hooks/useFocusTrap";
import { useShortcuts } from "./hooks/useShortcuts";
import {
  native,
  openProject,
  saveText,
  setupNativeMenu,
  shortcut,
} from "./platform";

const toolStatus: Record<Tool, string> = {
  select: "Select an item to edit its properties.",
  wire: "Click a terminal to begin a wire.",
  junction: "Click a crossing to connect the wires with a junction.",
  label: "Click the canvas to place a label.",
  pan: "Select an item to edit its properties.",
};

const nudges: Record<string, { x: number; y: number }> = {
  up: { x: 0, y: -1 },
  down: { x: 0, y: 1 },
  left: { x: -1, y: 0 },
  right: { x: 1, y: 0 },
};
const items = (n: number) => `${n} item${n === 1 ? "" : "s"}`;
const fragmentSize = (f: Fragment) =>
  f.components.length +
  f.wires.length +
  f.junctions.length +
  f.annotations.length;

type LoadKind = "file" | "example" | "recovered";
const loadStatus: Record<LoadKind, string> = {
  file: "Project ready.",
  example: "Example loaded. Edit the circuit, or export it as LaTeX.",
  recovered: "Unsaved changes restored. Save the project to keep them.",
};

export default function App() {
  // In the browser the last drawing reopens automatically; on desktop an
  // unsaved one is offered for recovery instead.
  const [initial] = useState(() => {
    const { snapshot, unreadable } = readAutosave();
    return {
      restore: !native ? snapshot : null,
      recovery: native && snapshot?.dirty ? snapshot : null,
      unreadable,
    };
  });
  const [h, setH] = useState(() =>
    history(initial.restore?.doc ?? emptyCircuit()),
  );
  const doc = h.present;
  const [saved, setSaved] = useState(() =>
    initial.restore?.dirty ? "" : serialize(doc),
  );
  const [path, setPath] = useState<string | null>(
    initial.restore?.path ?? null,
  );
  const [recovery, setRecovery] = useState(initial.recovery);
  const [unreadable, setUnreadable] = useState(initial.unreadable);
  const [tool, setTool] = useState<Tool>("select");
  const [placing, setPlacing] = useState<Kind | null>(null);
  const [placementRotation, setPlacementRotation] = useState(0);
  const [placementMirror, setPlacementMirror] = useState(false);
  const [selection, setSelection] = useState<Selection>([]);
  const [status, setStatus] = useState(
    initial.restore
      ? "Restored your last drawing."
      : "Ready to draw. Select a component from the library.",
  );
  const [error, setError] = useState("");
  const [exportOpen, setExportOpen] = useState(false);
  const [fullDocument, setFullDocument] = useState(true);
  const [dialog, setDialog] = useState<DialogName | null>(null);
  const [pending, setPending] = useState<(() => void) | null>(null);
  const [busy, setBusy] = useState(false);
  const [zoomValue, setZoomValue] = useState(1);
  const canvas = useRef<CanvasHandle>(null);
  const [autoRoute, setAutoRoute] = usePreference("auto-route", true);
  const dirty = serialize(doc) !== saved;
  const selectedComponents = doc.components.filter((c) =>
    isSelected(selection, c.id),
  );
  // Copies made with Command-C paste a little further along each time.
  const pasteCount = useRef(0);
  const european = doc.symbolStyle === "european";
  const actions = useRef<Record<string, () => void>>({});
  const doCommit = useCallback(
    (d: Circuit, group?: string) => setH((h) => commit(h, d, group)),
    [],
  );
  const endEdit = useCallback(() => setH(endGroup), []);
  const cancel = () => {
    setPlacing(null);
    setTool("select");
    canvas.current?.cancel();
  };
  const chooseTool = (next: Tool) => {
    setPlacing(null);
    setTool(next);
    setStatus(toolStatus[next]);
  };
  const pickComponent = (kind: Kind) => {
    setPlacing(kind);
    setTool("select");
    setPlacementRotation(0);
    setPlacementMirror(false);
    setStatus(
      `Click the grid to place a ${registry[kind].name.toLowerCase()}.`,
    );
  };
  const fail = (e: unknown) => {
    setError(e instanceof Error ? e.message : String(e));
    setBusy(false);
  };
  async function save(as = false): Promise<boolean> {
    try {
      setBusy(true);
      const data = serialize(doc);
      // Never write a file this app would refuse to open again.
      try {
        parseCircuit(data);
      } catch (e) {
        throw new Error(
          `The project wasn’t saved because it couldn’t be opened again: ${e instanceof Error ? e.message : String(e)}`,
          { cause: e },
        );
      }
      const next = await saveText(
        data,
        `${fileName(doc.title)}.ctikz.json`,
        as ? null : path,
        true,
      );
      if (!next) return false;
      setPath(next);
      setSaved(data);
      setStatus("Project saved.");
      return true;
    } catch (e) {
      fail(e);
      return false;
    } finally {
      setBusy(false);
    }
  }
  function guard(action: () => void) {
    if (dirty) setPending(() => action);
    else action();
  }
  function replace(
    next: Circuit,
    nextPath: string | null = null,
    kind: LoadKind = "file",
  ) {
    setH(history(next));
    setPath(nextPath);
    // Examples and recovered drawings start unsaved.
    setSaved(kind === "file" ? serialize(next) : "");
    setSelection([]);
    setDialog(null);
    setExportOpen(false);
    cancel();
    setError("");
    setStatus(loadStatus[kind]);
    setTimeout(() => canvas.current?.fit(), 80);
  }
  async function open() {
    try {
      setBusy(true);
      const result = await openProject();
      if (!result) return;
      const next = parseCircuit(result.text);
      guard(() => replace(next, result.path));
    } catch (e) {
      fail(e);
    } finally {
      setBusy(false);
    }
  }
  /** Rotate or mirror each selected part in place. */
  function orient(
    change: (c: Component) => { rotation?: number; mirrored?: boolean },
  ) {
    doCommit(
      selectedComponents.reduce(
        (d, c) => moveComponent(d, c.id, change(c)),
        doc,
      ),
    );
  }
  function rotate() {
    if (placing) setPlacementRotation((r) => (r + 90) % 360);
    else if (selectedComponents.length)
      orient((c) => ({ rotation: (c.rotation + 90) % 360 }));
  }
  function mirror() {
    if (placing) setPlacementMirror((m) => !m);
    else if (selectedComponents.length)
      orient((c) => ({ mirrored: !c.mirrored }));
  }
  function insert(fragment: Fragment, offset: number): boolean {
    const result = pasteFragment(doc, fragment, { x: offset, y: offset });
    const full = overLimit(result.doc);
    if (full) {
      setError(
        `A drawing can hold at most ${LIMITS.items.toLocaleString()} ${full}. Nothing was pasted.`,
      );
      return false;
    }
    cancel();
    doCommit(result.doc);
    setSelection(result.selection);
    return true;
  }
  function duplicate() {
    const fragment = extractFragment(doc, selection);
    if (fragment) insert(fragment, 2);
  }
  function remove() {
    if (!selection.length) return;
    doCommit(deleteSelection(doc, selection));
    setSelection([]);
  }
  function copy(cut: boolean): string | null {
    const fragment = extractFragment(doc, selection);
    if (!fragment) return null;
    // A cut pastes back in place first; a copy pastes beside the original.
    pasteCount.current = cut ? -1 : 0;
    if (cut) remove();
    const n = fragmentSize(fragment);
    setStatus(`${cut ? "Cut" : "Copied"} ${items(n)}.`);
    return serializeFragment(fragment);
  }
  function paste(text: string): boolean {
    const fragment = parseFragment(text);
    if (!fragment) return false;
    if (insert(fragment, 2 * (pasteCount.current + 1))) {
      pasteCount.current += 1;
      setStatus(`Pasted ${items(fragmentSize(fragment))}.`);
    }
    return true;
  }
  function selectAll() {
    // The native Select All menu item also arrives here from text fields.
    const field = document.activeElement;
    if (
      field instanceof HTMLInputElement ||
      field instanceof HTMLTextAreaElement
    ) {
      field.select();
      return;
    }
    cancel();
    const all = allItems(doc);
    setSelection(all);
    setStatus(`Selected ${items(all.length)}.`);
  }
  function nudge(direction: string, step: number) {
    const d = nudges[direction];
    if (!d || !selection.length) return;
    // A run of arrow presses is one undo step.
    doCommit(
      moveItems(doc, selection, { x: d.x * step, y: d.y * step }),
      "nudge",
    );
  }
  function openExport() {
    cancel();
    setExportOpen(true);
    setStatus(
      "Choose a snippet for an existing document, or a complete LaTeX document.",
    );
  }
  async function closeWindow() {
    guard(() => {
      if (!native) return;
      // Saved or discarded: nothing is left to recover at the next launch.
      stopAutosave();
      void import("@tauri-apps/api/window").then(({ getCurrentWindow }) =>
        getCurrentWindow().destroy(),
      );
    });
  }
  async function saveUnreadable() {
    const text = unreadableCopy();
    if (!text) {
      setUnreadable(null);
      return;
    }
    try {
      if (await saveText(text, "Recovered drawing.ctikz.json", null, true)) {
        discardUnreadable();
        setUnreadable(null);
        setStatus(
          "Copy saved. Fix the problem in a text editor, then open the file.",
        );
      }
    } catch (e) {
      fail(e);
    }
  }
  actions.current = {
    new: () => guard(() => replace(emptyCircuit())),
    open: () => void open(),
    save: () => void save(),
    saveAs: () => void save(true),
    export: openExport,
    undo: () => {
      cancel();
      setH(undo);
    },
    redo: () => {
      cancel();
      setH(redo);
    },
    rotate,
    mirror,
    duplicate,
    delete: remove,
    selectAll,
    quit: () => void closeWindow(),
    close: () => void closeWindow(),
    fit: () => canvas.current?.fit(),
    zoomIn: () => canvas.current?.zoom(1.2),
    zoomOut: () => canvas.current?.zoom(1 / 1.2),
    help: () => setDialog("help"),
    examples: () => setDialog("examples"),
    "tool:select": () => chooseTool("select"),
    "tool:wire": () => chooseTool("wire"),
    "tool:label": () => chooseTool("label"),
    "tool:junction": () => chooseTool("junction"),
    "tool:pan": () => chooseTool("pan"),
  };
  useEffect(() => {
    let disposed = false;
    let cleanup = () => {};
    let unlisten = () => {};
    void setupNativeMenu((name) => actions.current[name]?.())
      .then((fn) => {
        if (disposed) fn();
        else cleanup = fn;
      })
      .catch(fail);
    if (native)
      void import("@tauri-apps/api/window").then(
        async ({ getCurrentWindow }) => {
          const fn = await getCurrentWindow().onCloseRequested((e) => {
            e.preventDefault();
            actions.current.close();
          });
          if (disposed) fn();
          else unlisten = fn;
        },
      );
    return () => {
      disposed = true;
      cleanup();
      unlisten();
    };
  }, []);
  useEffect(() => {
    document.title = `${doc.title}${dirty ? " •" : ""} — Circuit Studio`;
    if (native)
      void import("@tauri-apps/api/window").then(({ getCurrentWindow }) =>
        getCurrentWindow().setTitle(document.title),
      );
  }, [doc.title, dirty]);
  useAutosave({ doc, path, dirty, enabled: !recovery }, setError);
  useEffect(() => {
    if (initial.restore) setTimeout(() => canvas.current?.fit(), 80);
  }, [initial]);
  // A new selection starts a new undo step even if a field kept focus.
  useEffect(() => setH(endGroup), [selection]);
  // Undo, redo, and deletes can remove the selected item; keep the selection
  // only while it still exists.
  useEffect(() => {
    const kept = pruneSelection(doc, selection);
    if (kept.length !== selection.length) setSelection(kept);
  }, [doc, selection]);
  useShortcuts({
    modalOpen: !!(pending || dialog),
    panelOpen: exportOpen,
    run: (name) => {
      const arrow = /^nudge:(\w+):(\d+)$/.exec(name);
      if (arrow) nudge(arrow[1], Number(arrow[2]));
      else actions.current[name]?.();
    },
    onEscape: () => {
      if (pending) setPending(null);
      else if (dialog) setDialog(null);
      else if (exportOpen) setExportOpen(false);
      else {
        cancel();
        setSelection([]);
        setStatus(toolStatus.select);
      }
    },
  });
  useClipboard({
    enabled: !(pending || dialog),
    copy: () => copy(false),
    cut: () => copy(true),
    paste,
    onError: fail,
  });
  useFocusTrap(dialog || pending ? `${dialog}:${!!pending}` : null);
  return (
    <div className="app">
      <TitleBar
        title={doc.title}
        dirty={dirty}
        hasPath={!!path}
        onExamples={() => setDialog("examples")}
        onHelp={() => setDialog("help")}
      />
      <Toolbar
        tool={tool}
        placing={!!placing}
        busy={busy}
        canUndo={!!h.past.length}
        canRedo={!!h.future.length}
        canOrient={!!selectedComponents.length || !!placing}
        onNew={actions.current.new}
        onOpen={() => void open()}
        onSave={() => void save()}
        onUndo={actions.current.undo}
        onRedo={actions.current.redo}
        onTool={chooseTool}
        onRotate={rotate}
        onMirror={mirror}
        onExport={openExport}
      />
      {recovery && (
        <div className="notice-banner" role="status">
          <span>
            Circuit Studio found unsaved changes to “{recovery.doc.title}” from{" "}
            {new Date(recovery.savedAt).toLocaleString()}.
          </span>
          <div>
            <button
              className="secondary-button"
              onClick={() => {
                clearAutosave();
                setRecovery(null);
              }}
            >
              Discard
            </button>
            <button
              className="primary-button"
              onClick={() => {
                const snapshot = recovery;
                setRecovery(null);
                replace(snapshot.doc, snapshot.path, "recovered");
              }}
            >
              Restore
            </button>
          </div>
        </div>
      )}
      {unreadable && (
        <div className="notice-banner" role="alert">
          <span>
            Your last drawing couldn’t be restored: {unreadable} A copy was
            kept.
          </span>
          <div>
            <button
              className="secondary-button"
              onClick={() => {
                discardUnreadable();
                setUnreadable(null);
              }}
            >
              Discard
            </button>
            <button
              className="primary-button"
              onClick={() => void saveUnreadable()}
            >
              Save a copy
            </button>
          </div>
        </div>
      )}
      {error && (
        <div className="error-banner" role="alert">
          <span>{error}</span>
          <button aria-label="Dismiss error" onClick={() => setError("")}>
            <X size={16} />
          </button>
        </div>
      )}
      <main className="workspace">
        <Library
          placing={placing}
          symbolStyle={doc.symbolStyle}
          onPick={pickComponent}
        />
        <section className="drawing-area" aria-label="Schematic editor">
          <Canvas
            ref={canvas}
            doc={doc}
            tool={tool}
            placing={placing}
            placementRotation={placementRotation}
            placementMirror={placementMirror}
            selection={selection}
            onSelect={setSelection}
            onCommit={doCommit}
            onStatus={setStatus}
            onExample={() => setDialog("examples")}
            onCancel={cancel}
            onZoom={setZoomValue}
            autoRoute={autoRoute}
          />
          <div className="canvas-controls">
            <span>
              {doc.components.length} components{" "}
              <span className="subtle-divider">/</span> {doc.wires.length} wires
            </span>
            <div>
              <IconButton
                title="Zoom out"
                onClick={() => canvas.current?.zoom(1 / 1.2)}
              >
                <Minus size={15} />
              </IconButton>
              <button
                className="zoom-value"
                onClick={() => canvas.current?.fit()}
                title="Fit circuit"
              >
                {Math.round(zoomValue * 100)}%
              </button>
              <IconButton
                title="Zoom in"
                onClick={() => canvas.current?.zoom(1.2)}
              >
                <Plus size={15} />
              </IconButton>
              <span className="separator" />
              <IconButton
                title={`Fit circuit (${shortcut("0")})`}
                onClick={() => canvas.current?.fit()}
              >
                <Maximize size={15} />
              </IconButton>
            </div>
          </div>
        </section>
        {exportOpen ? (
          <ExportPanel
            doc={doc}
            fullDocument={fullDocument}
            onFullDocument={setFullDocument}
            onClose={() => setExportOpen(false)}
            onStatus={setStatus}
            onError={fail}
          />
        ) : (
          <Inspector
            doc={doc}
            selection={selection}
            busy={busy}
            onCommit={doCommit}
            onEndEdit={endEdit}
            onClearSelection={() => setSelection([])}
            onRotate={rotate}
            onMirror={mirror}
            onDuplicate={duplicate}
            onDelete={remove}
            onSaveAs={() => void save(true)}
            onHelp={() => setDialog("help")}
          />
        )}
      </main>
      <footer className="statusbar">
        <span className="status-tool">
          {placing ? "Place" : tool.charAt(0).toUpperCase() + tool.slice(1)}
        </span>
        <span className="status-message" role="status">
          {status}
        </span>
        <span className="status-end">
          <button
            className="status-toggle"
            title={`Switch to ${european ? "American" : "European"} symbols`}
            onClick={() =>
              doCommit(withSymbolStyle(doc, european ? "american" : "european"))
            }
          >
            {european ? "European" : "American"} symbols
          </button>
          <span>·</span>
          <button
            className="status-toggle"
            aria-pressed={autoRoute}
            title={
              autoRoute
                ? "New wires route around parts. Click to draw plain L-shaped wires."
                : "New wires are plain L shapes. Click to route them around parts."
            }
            onClick={() => setAutoRoute(!autoRoute)}
          >
            Auto-route {autoRoute ? "on" : "off"}
          </button>
          <span>·</span>
          <CursorReadout />
        </span>
      </footer>
      {dialog && (
        <Dialog
          dialog={dialog}
          onClose={() => setDialog(null)}
          onExample={(ex) => guard(() => replace(ex.build(), null, "example"))}
        />
      )}
      {pending && (
        <UnsavedDialog
          title={doc.title}
          busy={busy}
          onCancel={() => setPending(null)}
          onDiscard={() => {
            const action = pending;
            setPending(null);
            action();
          }}
          onSave={async () => {
            if (await save()) {
              const action = pending;
              setPending(null);
              action();
            }
          }}
        />
      )}
    </div>
  );
}
