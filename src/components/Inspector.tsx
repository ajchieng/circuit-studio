import {
  ArrowUpRight,
  Copy,
  FlipHorizontal2,
  MousePointer2,
  RotateCw,
  Save,
  Trash2,
  X,
} from "lucide-react";
import {
  moveComponent,
  registry,
  updateAnnotation,
  updateComponent,
  withSymbolStyle,
  type Circuit,
  type Component,
  type LabelMode,
  type Selection,
  type SymbolStyle,
} from "../core/model";
import { IconButton } from "./IconButton";
import { SymbolPreview } from "./Symbol";

type LabelPosition = NonNullable<Component["labelPosition"]>;

export function Inspector({
  doc,
  selection,
  busy,
  onCommit,
  onEndEdit,
  onClearSelection,
  onRotate,
  onMirror,
  onDuplicate,
  onDelete,
  onSaveAs,
  onHelp,
}: {
  doc: Circuit;
  selection: Selection;
  busy: boolean;
  /** `group` merges a run of edits to one field into a single undo step. */
  onCommit: (doc: Circuit, group?: string) => void;
  /** Ends the current field's undo group (called on blur). */
  onEndEdit: () => void;
  onClearSelection: () => void;
  onRotate: () => void;
  onMirror: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
  onSaveAs: () => void;
  onHelp: () => void;
}) {
  const component =
    selection?.type === "component"
      ? doc.components.find((c) => c.id === selection.id)
      : undefined;
  const annotation =
    selection?.type === "annotation"
      ? doc.annotations.find((a) => a.id === selection.id)
      : undefined;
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
    <aside className="inspector" aria-label="Properties">
      <div className="panel-heading">
        <h2>{selectedName ? "Properties" : "Document"}</h2>
        {selection && (
          <IconButton title="Clear selection" onClick={onClearSelection}>
            <X size={15} />
          </IconButton>
        )}
      </div>
      {selectedName ? (
        <>
          <div className="selection-heading">
            {component && (
              <SymbolPreview kind={component.kind} style={doc.symbolStyle} />
            )}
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
                  onBlur={onEndEdit}
                  onChange={(e) =>
                    onCommit(
                      updateComponent(doc, component.id, {
                        reference: e.target.value,
                      }),
                      `${component.id}:reference`,
                    )
                  }
                />
              </label>
              <label>
                Value
                <input
                  aria-label="Component value"
                  value={component.value}
                  placeholder="e.g. 10 kΩ"
                  onBlur={onEndEdit}
                  onChange={(e) =>
                    onCommit(
                      updateComponent(doc, component.id, {
                        value: e.target.value,
                      }),
                      `${component.id}:value`,
                    )
                  }
                />
              </label>
              <label>
                Label format
                <select
                  aria-label="Component label format"
                  value={component.labelMode}
                  onChange={(e) =>
                    onCommit(
                      updateComponent(doc, component.id, {
                        labelMode: e.target.value as LabelMode,
                      }),
                    )
                  }
                >
                  <option value="text">Plain text</option>
                  <option value="latex">LaTeX source</option>
                </select>
              </label>
              {component.labelMode === "latex" && (
                <p className="field-note">
                  Use $R_1$ for math. The canvas previews it; the export keeps
                  your source exactly.
                </p>
              )}
              <label>
                Label position
                <select
                  aria-label="Component label position"
                  value={component.labelPosition ?? "auto"}
                  onChange={(e) =>
                    onCommit(
                      updateComponent(doc, component.id, {
                        labelPosition: e.target.value as LabelPosition,
                      }),
                    )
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
                {(["x", "y"] as const).map((axis) => (
                  <label key={axis}>
                    {axis.toUpperCase()}
                    <input
                      type="number"
                      aria-label={`Component ${axis.toUpperCase()} position`}
                      value={component.position[axis]}
                      onBlur={onEndEdit}
                      onChange={(e) => {
                        if (e.target.value !== "")
                          onCommit(
                            moveComponent(doc, component.id, {
                              position: {
                                ...component.position,
                                [axis]: Math.round(Number(e.target.value)),
                              },
                            }),
                            `${component.id}:${axis}`,
                          );
                      }}
                    />
                  </label>
                ))}
              </div>
              <div className="property-actions">
                <button className="secondary-button" onClick={onRotate}>
                  <RotateCw size={15} />
                  {component.rotation}°
                </button>
                <button
                  className={`secondary-button ${component.mirrored ? "active" : ""}`}
                  aria-pressed={component.mirrored}
                  onClick={onMirror}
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
                  onBlur={onEndEdit}
                  onChange={(e) =>
                    onCommit(
                      updateAnnotation(doc, annotation.id, {
                        text: e.target.value,
                      }),
                      `${annotation.id}:text`,
                    )
                  }
                />
              </label>
              <label>
                Label format
                <select
                  aria-label="Annotation label format"
                  value={annotation.labelMode}
                  onChange={(e) =>
                    onCommit(
                      updateAnnotation(doc, annotation.id, {
                        labelMode: e.target.value as LabelMode,
                      }),
                    )
                  }
                >
                  <option value="text">Plain text</option>
                  <option value="latex">LaTeX source</option>
                </select>
              </label>
              <p className="field-note">
                Drag the label to move it. The canvas previews LaTeX math; the
                export keeps your source exactly.
              </p>
            </div>
          )}
          {selection?.type === "wire" && (
            <p className="inspector-description">
              Drag the square bend handles to change this wire’s route. Its
              terminal connections stay attached when components move.
            </p>
          )}
          {selection?.type === "junction" && (
            <p className="inspector-description">
              Wires meeting at this dot are connected. Crossing wires without a
              dot stay separate.
            </p>
          )}
          <div className="selection-actions">
            {(component || annotation) && (
              <button className="secondary-button" onClick={onDuplicate}>
                <Copy size={15} />
                Duplicate
              </button>
            )}
            <button className="danger-button" onClick={onDelete}>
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
                onBlur={onEndEdit}
                onChange={(e) =>
                  onCommit({ ...doc, title: e.target.value }, "document:title")
                }
              />
            </label>
            <label>
              Symbol style
              <select
                aria-label="Symbol style"
                value={doc.symbolStyle ?? "american"}
                onChange={(e) =>
                  onCommit(withSymbolStyle(doc, e.target.value as SymbolStyle))
                }
              >
                <option value="american">American</option>
                <option value="european">European</option>
              </select>
            </label>
          </div>
          <div className="inspector-tip">
            <MousePointer2 size={21} />
            <h3>A place for every detail.</h3>
            <p>Select a component to edit its value, label, and orientation.</p>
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
            <button className="text-button" onClick={onHelp}>
              All shortcuts <ArrowUpRight size={14} />
            </button>
          </div>
          <div className="document-actions">
            <button
              className="secondary-button"
              disabled={busy}
              onClick={onSaveAs}
            >
              <Save size={15} />
              Save project as…
            </button>
            <p>Editable .ctikz.json file</p>
          </div>
        </>
      )}
    </aside>
  );
}
