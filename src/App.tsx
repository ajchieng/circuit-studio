import { useCallback, useEffect, useRef, useState } from "react";
import {
  ArrowUpRight,
  Braces,
  Check,
  ChevronDown,
  CircleHelp,
  CircuitBoard,
  Copy,
  Download,
  FilePlus2,
  FolderOpen,
  Hand,
  Maximize,
  Minus,
  MousePointer2,
  Plus,
  Redo2,
  RotateCw,
  Save,
  Search,
  Trash2,
  Type,
  Undo2,
  Waypoints,
  X,
  FlipHorizontal2,
  CircleDot,
  PanelRightClose,
} from "lucide-react";
import { Canvas, type CanvasHandle, type Tool } from "./components/Canvas";
import { SymbolPreview } from "./components/Symbol";
import {
  deleteSelection,
  emptyCircuit,
  makeComponent,
  moveComponent,
  registry,
  uid,
  type Circuit,
  type Kind,
  type Selection,
} from "./core/model";
import { commit, history, redo, undo } from "./core/history";
import { parseCircuit, serialize } from "./core/serialization";
import { exportLatex } from "./core/export";
import { examples } from "./core/examples";
import {
  copyText,
  native,
  openProject,
  saveText,
  setupNativeMenu,
} from "./platform";

const kinds = Object.keys(registry) as Kind[];
const shortcuts: [string, string][] = [
  ["V", "Select and move"],
  ["W", "Draw a wire"],
  ["J", "Add a junction"],
  ["T", "Place a text label"],
  ["H / Space + drag", "Pan the canvas"],
  ["R / M", "Rotate / mirror component"],
  ["⌘D", "Duplicate selection"],
  ["Delete", "Delete selection"],
  ["⌘Z / ⇧⌘Z", "Undo / redo"],
  ["⌘S / ⇧⌘S", "Save / save as"],
  ["⌘O / ⌘N", "Open / new circuit"],
  ["⌘E", "Export LaTeX"],
  ["⌘0", "Fit drawing to canvas"],
  ["Escape", "Cancel the current tool"],
];
const fileName = (title: string) =>
  title
    .replace(/[^a-zA-Z0-9 _-]/g, "")
    .trim()
    .replace(/ +/g, "-")
    .toLowerCase() || "circuit";
function IconButton({
  title,
  active,
  disabled,
  onClick,
  children,
}: {
  title: string;
  active?: boolean;
  disabled?: boolean;
  onClick: () => void;
  children: React.ReactNode;
}) {
  return (
    <button
      type="button"
      title={title}
      aria-label={title}
      aria-pressed={active === undefined ? undefined : active}
      className={`icon-button ${active ? "active" : ""}`}
      disabled={disabled}
      onClick={onClick}
    >
      {children}
    </button>
  );
}

export default function App() {
  const [h, setH] = useState(() => history(emptyCircuit()));
  const doc = h.present;
  const [saved, setSaved] = useState(() => serialize(doc));
  const [path, setPath] = useState<string | null>(null);
  const [tool, setTool] = useState<Tool>("select");
  const [placing, setPlacing] = useState<Kind | null>(null);
  const [placementRotation, setPlacementRotation] = useState(0);
  const [placementMirror, setPlacementMirror] = useState(false);
  const [selection, setSelection] = useState<Selection>(null);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState(
    "Ready to draw. Select a component from the library.",
  );
  const [error, setError] = useState("");
  const [exportOpen, setExportOpen] = useState(false);
  const [fullDocument, setFullDocument] = useState(true);
  const [copied, setCopied] = useState(false);
  const [dialog, setDialog] = useState<"help" | "examples" | null>(null);
  const [pending, setPending] = useState<(() => void) | null>(null);
  const [busy, setBusy] = useState(false);
  const [zoomValue, setZoomValue] = useState(1);
  const canvas = useRef<CanvasHandle>(null);
  const dirty = serialize(doc) !== saved;
  const component =
    selection?.type === "component"
      ? doc.components.find((c) => c.id === selection.id)
      : undefined;
  const annotation =
    selection?.type === "annotation"
      ? doc.annotations.find((a) => a.id === selection.id)
      : undefined;
  const actions = useRef<Record<string, () => void>>({});
  const doCommit = useCallback((d: Circuit) => setH((h) => commit(h, d)), []);
  const cancel = () => {
    setPlacing(null);
    setTool("select");
    canvas.current?.cancel();
  };
  const chooseTool = (next: Tool) => {
    setPlacing(null);
    setTool(next);
    setStatus(
      next === "wire"
        ? "Click a terminal to begin a wire."
        : next === "junction"
          ? "Click a crossing to connect the wires with a junction."
          : next === "label"
            ? "Click the canvas to place a label."
            : "Select an item to edit its properties.",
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
    example = false,
  ) {
    setH(history(next));
    setPath(nextPath);
    setSaved(example ? serialize(emptyCircuit()) : serialize(next));
    setSelection(null);
    setDialog(null);
    setExportOpen(false);
    cancel();
    setError("");
    setStatus(
      example
        ? "Example loaded. Edit the circuit, or export it as LaTeX."
        : "Project ready.",
    );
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
  function rotate() {
    if (placing) setPlacementRotation((r) => (r + 90) % 360);
    else if (component)
      doCommit(
        moveComponent(doc, component.id, {
          rotation: (component.rotation + 90) % 360,
        }),
      );
  }
  function mirror() {
    if (placing) setPlacementMirror((m) => !m);
    else if (component)
      doCommit(
        moveComponent(doc, component.id, { mirrored: !component.mirrored }),
      );
  }
  function duplicate() {
    if (component) {
      const c = {
        ...component,
        id: uid(),
        reference: makeComponent(doc, component.kind, component.position)
          .reference,
        position: { x: component.position.x + 2, y: component.position.y + 2 },
      };
      doCommit({ ...doc, components: [...doc.components, c] });
      setSelection({ type: "component", id: c.id });
    } else if (annotation) {
      const a = {
        ...annotation,
        id: uid(),
        position: {
          x: annotation.position.x + 2,
          y: annotation.position.y + 2,
        },
      };
      doCommit({ ...doc, annotations: [...doc.annotations, a] });
      setSelection({ type: "annotation", id: a.id });
    }
  }
  function remove() {
    doCommit(deleteSelection(doc, selection));
    setSelection(null);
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
      if (native)
        void import("@tauri-apps/api/window").then(({ getCurrentWindow }) =>
          getCurrentWindow().destroy(),
        );
    });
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
      setSelection(null);
    },
    redo: () => {
      cancel();
      setH(redo);
      setSelection(null);
    },
    rotate,
    mirror,
    duplicate,
    delete: remove,
    quit: () => void closeWindow(),
    close: () => void closeWindow(),
    fit: () => canvas.current?.fit(),
    zoomIn: () => canvas.current?.zoom(1.2),
    zoomOut: () => canvas.current?.zoom(1 / 1.2),
    help: () => setDialog("help"),
    examples: () => setDialog("examples"),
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
    const before = (e: BeforeUnloadEvent) => {
      if (dirty) {
        e.preventDefault();
        e.returnValue = "";
      }
    };
    window.addEventListener("beforeunload", before);
    return () => window.removeEventListener("beforeunload", before);
  }, [doc.title, dirty]);
  useEffect(() => {
    const key = (e: KeyboardEvent) => {
      const input = (e.target as HTMLElement).closest(
        "input,textarea,select,[contenteditable=true]",
      );
      if (e.key === "Escape") {
        if (pending) setPending(null);
        else if (dialog) setDialog(null);
        else if (exportOpen) setExportOpen(false);
        else {
          cancel();
          setSelection(null);
        }
        return;
      }
      if (pending || dialog) return;
      const command = e.metaKey || e.ctrlKey,
        k = e.key.toLowerCase();
      if (command) {
        const map: Record<string, string> = {
          n: "new",
          o: "open",
          s: e.shiftKey ? "saveAs" : "save",
          e: "export",
          "0": "fit",
          d: "duplicate",
          z: e.shiftKey ? "redo" : "undo",
        };
        if (input && ["z", "d"].includes(k)) return;
        // On desktop these shortcuts are dispatched by the native app menu.
        if (map[k]) {
          if (!native) {
            e.preventDefault();
            actions.current[map[k]]?.();
          }
          return;
        }
      }
      if (input || command || e.altKey || exportOpen) return;
      if (["delete", "backspace"].includes(k)) {
        e.preventDefault();
        remove();
      } else if (k === "r") rotate();
      else if (k === "m") mirror();
      else if (k === "v") chooseTool("select");
      else if (k === "w") chooseTool("wire");
      else if (k === "t") chooseTool("label");
      else if (k === "j") chooseTool("junction");
      else if (k === "h") chooseTool("pan");
      else if (k === "?") setDialog("help");
    };
    window.addEventListener("keydown", key);
    return () => window.removeEventListener("keydown", key);
  });
  useEffect(() => {
    if (!dialog && !pending) return;
    const prior = document.activeElement as HTMLElement | null;
    const containers = document.querySelectorAll<HTMLElement>(
      '[role="dialog"], [role="alertdialog"]',
    );
    const container = containers[containers.length - 1];
    const controls = () => [
      ...container.querySelectorAll<HTMLElement>(
        'button:not(:disabled), input, select, textarea, [tabindex="0"]',
      ),
    ];
    controls()[0]?.focus();
    const trap = (e: KeyboardEvent) => {
      if (e.key !== "Tab") return;
      const items = controls(),
        first = items[0],
        last = items.at(-1);
      if (e.shiftKey && document.activeElement === first) {
        e.preventDefault();
        last?.focus();
      } else if (!e.shiftKey && document.activeElement === last) {
        e.preventDefault();
        first?.focus();
      }
    };
    container.addEventListener("keydown", trap);
    return () => {
      container.removeEventListener("keydown", trap);
      prior?.focus();
    };
  }, [dialog, pending]);
  let code = "",
    exportError = "";
  if (exportOpen)
    try {
      code = exportLatex(doc, fullDocument);
    } catch (e) {
      exportError = e instanceof Error ? e.message : String(e);
    }
  async function copy() {
    try {
      await copyText(code);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch (e) {
      fail(e);
    }
  }
  async function saveExport() {
    try {
      const target = await saveText(
        code,
        `${fileName(doc.title)}.tex`,
        null,
        false,
      );
      if (target) setStatus("LaTeX file exported.");
    } catch (e) {
      fail(e);
    }
  }
  const selectedName = component
    ? registry[component.kind].name
    : annotation
      ? "Text label"
      : selection?.type === "wire"
        ? "Wire"
        : selection?.type === "junction"
          ? "Junction"
          : null;
  return (
    <div className="app">
      <header className="titlebar">
        <div className="brand">
          <CircuitBoard size={21} />
          <span>Circuit Studio</span>
        </div>
        <div className="document-name">
          <span className={dirty ? "dirty-dot" : "saved-dot"} />
          <span>{doc.title}</span>
          <span className="document-state">
            {dirty ? "Edited" : path ? "Saved" : "New project"}
          </span>
        </div>
        <button className="quiet-button" onClick={() => setDialog("examples")}>
          Examples <ChevronDown size={14} />
        </button>
        <IconButton title="Drawing guide" onClick={() => setDialog("help")}>
          <CircleHelp size={18} />
        </IconButton>
      </header>
      <div className="toolbar">
        <div className="toolbar-group">
          <IconButton title="New circuit (⌘N)" onClick={actions.current.new}>
            <FilePlus2 />
          </IconButton>
          <IconButton
            title="Open project (⌘O)"
            disabled={busy}
            onClick={() => void open()}
          >
            <FolderOpen />
          </IconButton>
          <IconButton
            title="Save project (⌘S)"
            disabled={busy}
            onClick={() => void save()}
          >
            <Save />
          </IconButton>
        </div>
        <span className="separator" />
        <div className="toolbar-group">
          <IconButton
            title="Undo (⌘Z)"
            disabled={!h.past.length}
            onClick={actions.current.undo}
          >
            <Undo2 />
          </IconButton>
          <IconButton
            title="Redo (⇧⌘Z)"
            disabled={!h.future.length}
            onClick={actions.current.redo}
          >
            <Redo2 />
          </IconButton>
        </div>
        <span className="separator" />
        <div className="toolbar-group tools">
          {(
            [
              { tool: "select", title: "Select (V)", Icon: MousePointer2 },
              { tool: "wire", title: "Wire (W)", Icon: Waypoints },
              { tool: "junction", title: "Junction (J)", Icon: CircleDot },
              { tool: "label", title: "Label (T)", Icon: Type },
              { tool: "pan", title: "Pan (H)", Icon: Hand },
            ] as const
          ).map(({ tool: next, title, Icon }) => (
            <IconButton
              key={next}
              title={title}
              active={tool === next && !placing}
              onClick={() => chooseTool(next)}
            >
              <Icon />
            </IconButton>
          ))}
        </div>
        <span className="separator" />
        <div className="toolbar-group">
          <IconButton
            title="Rotate 90° (R)"
            disabled={!component && !placing}
            onClick={rotate}
          >
            <RotateCw />
          </IconButton>
          <IconButton
            title="Mirror (M)"
            disabled={!component && !placing}
            onClick={mirror}
          >
            <FlipHorizontal2 />
          </IconButton>
        </div>
        <div className="toolbar-spacer" />
        <button className="primary-button export-button" onClick={openExport}>
          <Braces size={17} /> Export LaTeX <span className="shortcut">⌘E</span>
        </button>
      </div>
      {error && (
        <div className="error-banner" role="alert">
          <span>{error}</span>
          <button aria-label="Dismiss error" onClick={() => setError("")}>
            <X size={16} />
          </button>
        </div>
      )}
      <main className="workspace">
        <aside className="library" aria-label="Component library">
          <div className="panel-heading">
            <h2>Components</h2>
            <span>{kinds.length}</span>
          </div>
          <div className="search-field">
            <Search size={15} />
            <input
              aria-label="Search components"
              value={search}
              placeholder="Find a component…"
              onChange={(e) => setSearch(e.target.value)}
            />
            {search && (
              <button aria-label="Clear search" onClick={() => setSearch("")}>
                <X size={13} />
              </button>
            )}
          </div>
          <div className="component-list">
            {["Passives", "Sources", "Semiconductors", "Amplifiers"].map(
              (group) => {
                const matches = kinds.filter(
                  (k) =>
                    registry[k].group === group &&
                    registry[k].name
                      .toLowerCase()
                      .includes(search.toLowerCase()),
                );
                return matches.length ? (
                  <section key={group}>
                    <h3>{group}</h3>
                    {matches.map((kind) => (
                      <button
                        key={kind}
                        className={`component-option ${placing === kind ? "active" : ""}`}
                        aria-pressed={placing === kind}
                        onClick={() => {
                          setPlacing(kind);
                          setTool("select");
                          setPlacementRotation(0);
                          setPlacementMirror(false);
                          setStatus(
                            `Click the grid to place a ${registry[kind].name.toLowerCase()}.`,
                          );
                        }}
                      >
                        <SymbolPreview kind={kind} />
                        <span>{registry[kind].name}</span>
                      </button>
                    ))}
                  </section>
                ) : null;
              },
            )}
            {!kinds.some((k) =>
              registry[k].name.toLowerCase().includes(search.toLowerCase()),
            ) && <p className="no-results">No components match “{search}”.</p>}
          </div>
          <div className="library-foot">
            <span className="offline-dot" /> Works entirely offline
          </div>
        </aside>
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
                title="Fit circuit (⌘0)"
                onClick={() => canvas.current?.fit()}
              >
                <Maximize size={15} />
              </IconButton>
            </div>
          </div>
        </section>
        {exportOpen ? (
          <aside className="export-panel" aria-label="LaTeX export">
            <div className="panel-heading">
              <div>
                <h2>LaTeX export</h2>
                <p>Ready for your document.</p>
              </div>
              <IconButton
                title="Close export"
                onClick={() => setExportOpen(false)}
              >
                <PanelRightClose size={18} />
              </IconButton>
            </div>
            <div className="segmented" role="group" aria-label="Export format">
              <button
                aria-pressed={fullDocument}
                className={fullDocument ? "active" : ""}
                onClick={() => setFullDocument(true)}
              >
                Full document
              </button>
              <button
                aria-pressed={!fullDocument}
                className={!fullDocument ? "active" : ""}
                onClick={() => setFullDocument(false)}
              >
                Snippet
              </button>
            </div>
            {exportError ? (
              <p role="alert" className="export-error">
                {exportError}
              </p>
            ) : (
              <textarea
                className="code-output"
                aria-label="Generated LaTeX"
                readOnly
                spellCheck={false}
                value={code}
              />
            )}
            <div className="export-actions">
              <button
                className="primary-button"
                disabled={!!exportError}
                onClick={() => void copy()}
              >
                {copied ? <Check size={16} /> : <Copy size={16} />}{" "}
                {copied ? "Copied" : "Copy code"}
              </button>
              <button
                className="secondary-button"
                disabled={!!exportError}
                onClick={() => void saveExport()}
              >
                <Download size={16} /> Save .tex
              </button>
            </div>
            <p className="export-note">
              {fullDocument
                ? "Compile this file in Overleaf or your LaTeX editor."
                : "Add \\usepackage{circuitikz} to your document preamble."}{" "}
              The canvas is a schematic preview; LaTeX handles the final
              typesetting.
            </p>
          </aside>
        ) : (
          <aside className="inspector" aria-label="Properties">
            <div className="panel-heading">
              <h2>{selectedName ? "Properties" : "Document"}</h2>
              {selection && (
                <IconButton
                  title="Clear selection"
                  onClick={() => setSelection(null)}
                >
                  <X size={15} />
                </IconButton>
              )}
            </div>
            {selectedName ? (
              <>
                <div className="selection-heading">
                  {component && <SymbolPreview kind={component.kind} />}
                  <div>
                    <h3>{selectedName}</h3>
                    <p>
                      {component?.reference ||
                        (annotation ? "Annotation" : "Connection")}
                    </p>
                  </div>
                </div>
                {component && (
                  <div className="properties-form">
                    <label>
                      Reference
                      <input
                        aria-label="Component reference"
                        value={component.reference}
                        onChange={(e) =>
                          doCommit({
                            ...doc,
                            components: doc.components.map((c) =>
                              c.id === component.id
                                ? { ...c, reference: e.target.value }
                                : c,
                            ),
                          })
                        }
                      />
                    </label>
                    <label>
                      Value
                      <input
                        aria-label="Component value"
                        value={component.value}
                        placeholder="e.g. 10 kΩ"
                        onChange={(e) =>
                          doCommit({
                            ...doc,
                            components: doc.components.map((c) =>
                              c.id === component.id
                                ? { ...c, value: e.target.value }
                                : c,
                            ),
                          })
                        }
                      />
                    </label>
                    <label>
                      Label format
                      <select
                        aria-label="Component label format"
                        value={component.labelMode}
                        onChange={(e) =>
                          doCommit({
                            ...doc,
                            components: doc.components.map((c) =>
                              c.id === component.id
                                ? {
                                    ...c,
                                    labelMode: e.target.value as
                                      "text" | "latex",
                                  }
                                : c,
                            ),
                          })
                        }
                      >
                        <option value="text">Plain text</option>
                        <option value="latex">LaTeX source</option>
                      </select>
                    </label>
                    {component.labelMode === "latex" && (
                      <p className="field-note">
                        Use $R_1$ for math. Your source is preserved exactly.
                      </p>
                    )}
                    <label>
                      Label position
                      <select
                        aria-label="Component label position"
                        value={component.labelPosition ?? "auto"}
                        onChange={(e) =>
                          doCommit({
                            ...doc,
                            components: doc.components.map((c) =>
                              c.id === component.id
                                ? {
                                    ...c,
                                    labelPosition: e.target
                                      .value as NonNullable<
                                      typeof c.labelPosition
                                    >,
                                  }
                                : c,
                            ),
                          })
                        }
                      >
                        <option value="auto">Automatic</option>
                        <option value="above">Above</option>
                        <option value="below">Below</option>
                        <option value="left">Left</option>
                        <option value="right">Right</option>
                      </select>
                    </label>
                    <div className="position-fields">
                      <label>
                        X
                        <input
                          type="number"
                          aria-label="Component X position"
                          value={component.position.x}
                          onChange={(e) => {
                            if (e.target.value !== "")
                              doCommit(
                                moveComponent(doc, component.id, {
                                  position: {
                                    ...component.position,
                                    x: Math.round(Number(e.target.value)),
                                  },
                                }),
                              );
                          }}
                        />
                      </label>
                      <label>
                        Y
                        <input
                          type="number"
                          aria-label="Component Y position"
                          value={component.position.y}
                          onChange={(e) => {
                            if (e.target.value !== "")
                              doCommit(
                                moveComponent(doc, component.id, {
                                  position: {
                                    ...component.position,
                                    y: Math.round(Number(e.target.value)),
                                  },
                                }),
                              );
                          }}
                        />
                      </label>
                    </div>
                    <div className="property-actions">
                      <button className="secondary-button" onClick={rotate}>
                        <RotateCw size={15} />
                        {component.rotation}°
                      </button>
                      <button
                        className={`secondary-button ${component.mirrored ? "active" : ""}`}
                        aria-pressed={component.mirrored}
                        onClick={mirror}
                      >
                        <FlipHorizontal2 size={15} />
                        Mirror
                      </button>
                    </div>
                  </div>
                )}
                {annotation && (
                  <div className="properties-form">
                    <label>
                      Label text
                      <textarea
                        aria-label="Annotation text"
                        rows={4}
                        value={annotation.text}
                        onChange={(e) =>
                          doCommit({
                            ...doc,
                            annotations: doc.annotations.map((a) =>
                              a.id === annotation.id
                                ? { ...a, text: e.target.value }
                                : a,
                            ),
                          })
                        }
                      />
                    </label>
                    <label>
                      Label format
                      <select
                        aria-label="Annotation label format"
                        value={annotation.labelMode}
                        onChange={(e) =>
                          doCommit({
                            ...doc,
                            annotations: doc.annotations.map((a) =>
                              a.id === annotation.id
                                ? {
                                    ...a,
                                    labelMode: e.target.value as
                                      "text" | "latex",
                                  }
                                : a,
                            ),
                          })
                        }
                      >
                        <option value="text">Plain text</option>
                        <option value="latex">LaTeX source</option>
                      </select>
                    </label>
                    <p className="field-note">
                      Drag the label to move it. LaTeX labels display as source
                      on the canvas.
                    </p>
                  </div>
                )}
                {selection?.type === "wire" && (
                  <p className="inspector-description">
                    Drag the square bend handles to change this wire’s route.
                    Its terminal connections stay attached when components move.
                  </p>
                )}
                {selection?.type === "junction" && (
                  <p className="inspector-description">
                    Wires meeting at this dot are connected. Crossing wires
                    without a dot stay separate.
                  </p>
                )}
                <div className="selection-actions">
                  {(component || annotation) && (
                    <button className="secondary-button" onClick={duplicate}>
                      <Copy size={15} />
                      Duplicate
                    </button>
                  )}
                  <button className="danger-button" onClick={remove}>
                    <Trash2 size={15} />
                    Delete
                  </button>
                </div>
              </>
            ) : (
              <>
                <div className="properties-form">
                  <label>
                    Project name
                    <input
                      aria-label="Project name"
                      value={doc.title}
                      onChange={(e) =>
                        doCommit({ ...doc, title: e.target.value })
                      }
                    />
                  </label>
                </div>
                <div className="inspector-tip">
                  <MousePointer2 size={21} />
                  <h3>A place for every detail.</h3>
                  <p>
                    Select a component to edit its value, label, and
                    orientation.
                  </p>
                </div>
                <div className="quick-guide">
                  <h3>Drawing essentials</h3>
                  <p>
                    <kbd>W</kbd>
                    <span>Connect components</span>
                  </p>
                  <p>
                    <kbd>R</kbd>
                    <span>Rotate a component</span>
                  </p>
                  <p>
                    <kbd>Esc</kbd>
                    <span>Return to selection</span>
                  </p>
                  <button
                    className="text-button"
                    onClick={() => setDialog("help")}
                  >
                    All shortcuts <ArrowUpRight size={14} />
                  </button>
                </div>
                <div className="document-actions">
                  <button
                    className="secondary-button"
                    disabled={busy}
                    onClick={() => void save(true)}
                  >
                    <Save size={15} />
                    Save project as…
                  </button>
                  <p>Editable .ctikz.json file</p>
                </div>
              </>
            )}
          </aside>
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
          American symbols <span>·</span> Grid snap on
        </span>
      </footer>
      {dialog && (
        <div
          className="modal-backdrop"
          onMouseDown={(e) => {
            if (e.target === e.currentTarget) setDialog(null);
          }}
        >
          <section
            className="modal"
            role="dialog"
            aria-modal="true"
            aria-labelledby="dialog-title"
          >
            <div className="modal-heading">
              <h2 id="dialog-title">
                {dialog === "examples"
                  ? "Start with a circuit."
                  : "A quick guide to drawing"}
              </h2>
              <IconButton title="Close dialog" onClick={() => setDialog(null)}>
                <X />
              </IconButton>
            </div>
            {dialog === "examples" ? (
              <>
                <p className="modal-intro">
                  Four editable circuits to explore the tools and LaTeX export.
                </p>
                <div className="example-list">
                  {examples.map((ex) => (
                    <button
                      key={ex.name}
                      onClick={() =>
                        guard(() => replace(ex.build(), null, true))
                      }
                    >
                      <div>
                        <h3>{ex.name}</h3>
                        <p>{ex.description}</p>
                      </div>
                      <ArrowUpRight size={19} />
                    </button>
                  ))}
                </div>
              </>
            ) : (
              <>
                <p className="modal-intro">
                  Place components from the library, connect their terminals,
                  then export your drawing.
                </p>
                <div className="shortcuts-list">
                  {shortcuts.map(([key, text]) => (
                    <div key={key}>
                      <span>{text}</span>
                      <kbd>{key}</kbd>
                    </div>
                  ))}
                </div>
                <p className="help-note">
                  <strong>Wiring:</strong> Click a terminal to start. Click
                  empty space for bends; click another terminal or wire to
                  finish. Enter finishes at the cursor, and Tab switches the
                  bend direction. Crossing wires connect only when you add a
                  junction. Pinch to zoom, or use the canvas controls.
                </p>
                <p className="help-note">
                  <strong>Insert into a wire:</strong> Place a two-terminal
                  component on a straight wire, or drag an unconnected one onto
                  it. Press R to align it. Two blue rings preview the
                  connections; click or release to make the gap. Leave room on
                  both sides, clear of bends and junctions. Escape cancels.
                </p>
                <p className="help-note">
                  <strong>Labels:</strong> Plain text is escaped for LaTeX. In
                  LaTeX mode, include math delimiters such as $R_1$. The
                  exported figure uses CircuiTikZ’s typesetting.
                </p>
              </>
            )}
          </section>
        </div>
      )}
      {pending && (
        <div className="modal-backdrop">
          <section
            className="modal unsaved-modal"
            role="alertdialog"
            aria-modal="true"
            aria-labelledby="unsaved-title"
          >
            <h2 id="unsaved-title">Save your changes?</h2>
            <p>“{doc.title}” has edits that haven’t been saved.</p>
            <div className="unsaved-actions">
              <button
                className="secondary-button"
                disabled={busy}
                onClick={() => setPending(null)}
              >
                Cancel
              </button>
              <button
                className="secondary-button"
                disabled={busy}
                onClick={() => {
                  const action = pending;
                  setPending(null);
                  action();
                }}
              >
                Discard changes
              </button>
              <button
                className="primary-button"
                disabled={busy}
                onClick={async () => {
                  if (await save()) {
                    const action = pending;
                    setPending(null);
                    action();
                  }
                }}
              >
                Save changes
              </button>
            </div>
          </section>
        </div>
      )}
    </div>
  );
}
