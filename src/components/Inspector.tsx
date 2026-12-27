import {
  ArrowLeftRight,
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
  single,
  updateAnnotation,
  updateComponent,
  withSymbolStyle,
  type Circuit,
  type Component,
  type LabelMode,
  type Selection,
  type SelectionItem,
  type SymbolStyle,
} from "../core/model";
import { clampCoordinate, LIMITS } from "../core/serialization";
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
  const only = single(selection);
  const component =
    only?.type === "component"
      ? doc.components.find((c) => c.id === only.id)
      : undefined;
  const annotation =
    only?.type === "annotation"
      ? doc.annotations.find((a) => a.id === only.id)
      : undefined;
  const selectedName = component
    ? registry[component.kind].name
    : annotation
      ? "Text label"
      : only?.type === "wire"
        ? "Wire"
        : only?.type === "junction"
          ? "Junction"
          : null;
  return (
    <aside className="inspector" aria-label="Properties">
      <div className="panel-heading">
        <h2>{selection.length ? "Properties" : "Document"}</h2>
        {selection.length > 0 && (
          <IconButton title="Clear selection" onClick={onClearSelection}>
            <X size={15} />
          </IconButton>
        )}
      </div>
      {selection.length > 1 ? (
        <MultipleSelection
          selection={selection}
          onRotate={onRotate}
          onMirror={onMirror}
          onDuplicate={onDuplicate}
          onDelete={onDelete}
        />
      ) : selectedName ? (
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
                  maxLength={LIMITS.text}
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
                  maxLength={LIMITS.text}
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
              {!registry[component.kind].node && (
                <>
                  <FlowField
                    doc={doc}
                    component={component}
                    flow="voltage"
                    onCommit={onCommit}
                    onEndEdit={onEndEdit}
                  />
                  <FlowField
                    doc={doc}
                    component={component}
                    flow="current"
                    onCommit={onCommit}
                    onEndEdit={onEndEdit}
                  />
                </>
              )}
              <div className="position-fields">
                {(["x", "y"] as const).map((axis) => (
                  <label key={axis}>
                    {axis.toUpperCase()}
                    <input
                      type="number"
                      aria-label={`Component ${axis.toUpperCase()} position`}
                      value={component.position[axis]}
                      min={-LIMITS.coordinate}
                      max={LIMITS.coordinate}
                      step={1}
                      onBlur={onEndEdit}
                      onChange={(e) => {
                        const value = Number(e.target.value);
                        if (e.target.value !== "" && Number.isFinite(value))
                          onCommit(
                            moveComponent(doc, component.id, {
                              position: {
                                ...component.position,
                                [axis]: clampCoordinate(value),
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
                  maxLength={LIMITS.text}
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
          {only?.type === "wire" && (
            <p className="inspector-description">
              Drag the square bend handles, or the bars on each segment, to
              change this wire’s route. Its terminal connections stay attached
              when components move.
            </p>
          )}
          {only?.type === "junction" && (
            <p className="inspector-description">
              Wires meeting at this dot are connected. Crossing wires without a
              dot stay separate.
            </p>
          )}
          <div className="selection-actions">
            <button className="secondary-button" onClick={onDuplicate}>
              <Copy size={15} />
              Duplicate
            </button>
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
                maxLength={LIMITS.text}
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

const typeNames: Record<SelectionItem["type"], [string, string]> = {
  component: ["component", "components"],
  wire: ["wire", "wires"],
  junction: ["junction", "junctions"],
  annotation: ["label", "labels"],
};

function MultipleSelection({
  selection,
  onRotate,
  onMirror,
  onDuplicate,
  onDelete,
}: {
  selection: Selection;
  onRotate: () => void;
  onMirror: () => void;
  onDuplicate: () => void;
  onDelete: () => void;
}) {
  const counts = (Object.keys(typeNames) as SelectionItem["type"][])
    .map((type) => {
      const n = selection.filter((item) => item.type === type).length;
      return n ? `${n} ${typeNames[type][n === 1 ? 0 : 1]}` : "";
    })
    .filter(Boolean);
  const parts = selection.some((item) => item.type === "component");
  return (
    <>
      <div className="selection-heading">
        <div>
          <h3>{selection.length} items selected</h3>
          <p>{counts.join(", ")}</p>
        </div>
      </div>
      <p className="inspector-description">
        Drag any selected item, or press the arrow keys, to move them together.
        Wires to parts outside the selection stay attached.
        {parts && " Rotate and Mirror turn each component in place."}
      </p>
      {parts && (
        <div className="property-actions multi-orient">
          <button className="secondary-button" onClick={onRotate}>
            <RotateCw size={15} />
            Rotate
          </button>
          <button className="secondary-button" onClick={onMirror}>
            <FlipHorizontal2 size={15} />
            Mirror
          </button>
        </div>
      )}
      <div className="selection-actions">
        <button className="secondary-button" onClick={onDuplicate}>
          <Copy size={15} />
          Duplicate
        </button>
        <button className="danger-button" onClick={onDelete}>
          <Trash2 size={15} />
          Delete
        </button>
      </div>
    </>
  );
}

/** A voltage or current label for a two-terminal part, with its direction. */
function FlowField({
  doc,
  component: c,
  flow,
  onCommit,
  onEndEdit,
}: {
  doc: Circuit;
  component: Component;
  flow: "voltage" | "current";
  onCommit: (doc: Circuit, group?: string) => void;
  onEndEdit: () => void;
}) {
  const voltage = flow === "voltage";
  const text = (voltage ? c.voltageLabel : c.currentLabel) ?? "";
  const reversed = !!(voltage ? c.voltageReversed : c.currentReversed);
  const name = voltage ? "Voltage" : "Current";
  const example =
    c.labelMode === "latex"
      ? voltage
        ? "$v_1$"
        : "$i_1$"
      : voltage
        ? "v1"
        : "i1";
  return (
    <label>
      {name} label
      <div className="flow-field">
        <input
          aria-label={`${name} label`}
          maxLength={LIMITS.text}
          value={text}
          placeholder={`e.g. ${example}`}
          onBlur={onEndEdit}
          onChange={(e) =>
            onCommit(
              updateComponent(doc, c.id, {
                [voltage ? "voltageLabel" : "currentLabel"]:
                  e.target.value || undefined,
              }),
              `${c.id}:${flow}`,
            )
          }
        />
        <IconButton
          title={`Reverse ${flow} direction`}
          active={reversed}
          disabled={!text}
          onClick={() =>
            onCommit(
              updateComponent(doc, c.id, {
                [voltage ? "voltageReversed" : "currentReversed"]:
                  !reversed || undefined,
              }),
            )
          }
        >
          <ArrowLeftRight />
        </IconButton>
      </div>
    </label>
  );
}
