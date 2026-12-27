import { ArrowUpRight, X } from "lucide-react";
import { examples } from "../core/examples";
import { newShortcut, shiftKey, shortcut } from "../platform";
import { IconButton } from "./IconButton";

export type DialogName = "help" | "examples";
type Example = (typeof examples)[number];

const shortcuts: [string, string][] = [
  ["V", "Select and move"],
  ["W", "Draw a wire"],
  ["J", "Add a junction"],
  ["T", "Place a text label"],
  ["H / Space + drag", "Pan the canvas"],
  ["R / M", "Rotate / mirror component"],
  [`${shiftKey} + click`, "Add to or remove from selection"],
  ["Drag on empty canvas", "Select with a box"],
  [shortcut("A"), "Select everything"],
  ["Arrow keys", `Move selection (${shiftKey} for 5 steps)`],
  [
    `${shortcut("C")} / ${shortcut("X")} / ${shortcut("V")}`,
    "Copy / cut / paste",
  ],
  [shortcut("D"), "Duplicate selection"],
  ["Delete", "Delete selection"],
  [`${shortcut("Z")} / ${shortcut("Z", true)}`, "Undo / redo"],
  [`${shortcut("S")} / ${shortcut("S", true)}`, "Save / save as"],
  newShortcut
    ? [`${shortcut("O")} / ${newShortcut}`, "Open / new circuit"]
    : [shortcut("O"), "Open a project"],
  [shortcut("E"), "Export LaTeX"],
  [shortcut("0"), "Fit drawing to canvas"],
  ["Escape", "Cancel the current tool"],
];

export function Dialog({
  dialog,
  onClose,
  onExample,
}: {
  dialog: DialogName;
  onClose: () => void;
  onExample: (example: Example) => void;
}) {
  return (
    <div
      className="modal-backdrop"
      onMouseDown={(e) => {
        if (e.target === e.currentTarget) onClose();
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
          <IconButton title="Close dialog" onClick={onClose}>
            <X />
          </IconButton>
        </div>
        {dialog === "examples" ? (
          <>
            <p className="modal-intro">
              {examples.length} editable circuits to explore the tools and LaTeX
              export.
            </p>
            <div className="example-list">
              {examples.map((ex) => (
                <button key={ex.name} onClick={() => onExample(ex)}>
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
              Place components from the library, connect their terminals, then
              export your drawing.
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
              <strong>Wiring:</strong> Click a terminal to start. Click empty
              space for bends; click another terminal or wire to finish. Enter
              finishes at the cursor, and Tab switches the bend direction.
              Crossing wires connect only when you add a junction. Pinch to
              zoom, or use the canvas controls.
            </p>
            <p className="help-note">
              <strong>Insert into a wire:</strong> Place a two-terminal
              component on a straight wire, or drag an unconnected one onto it.
              Press R to align it. Two blue rings preview the connections; click
              or release to make the gap. Leave room on both sides, clear of
              bends and junctions. Escape cancels.
            </p>
            <p className="help-note">
              <strong>Labels:</strong> Plain text is escaped for LaTeX. In LaTeX
              mode, include math delimiters such as $R_1$. The canvas previews
              the math, and the exported figure uses CircuiTikZ’s typesetting. A
              label the preview can’t draw is shown as source with a wavy
              underline; LaTeX may still compile it.
            </p>
          </>
        )}
      </section>
    </div>
  );
}

export function UnsavedDialog({
  title,
  busy,
  onCancel,
  onDiscard,
  onSave,
}: {
  title: string;
  busy: boolean;
  onCancel: () => void;
  onDiscard: () => void;
  onSave: () => void;
}) {
  return (
    <div className="modal-backdrop">
      <section
        className="modal unsaved-modal"
        role="alertdialog"
        aria-modal="true"
        aria-labelledby="unsaved-title"
      >
        <h2 id="unsaved-title">Save your changes?</h2>
        <p>“{title}” has edits that haven’t been saved.</p>
        <div className="unsaved-actions">
          <button
            className="secondary-button"
            disabled={busy}
            onClick={onCancel}
          >
            Cancel
          </button>
          <button
            className="secondary-button"
            disabled={busy}
            onClick={onDiscard}
          >
            Discard changes
          </button>
          <button className="primary-button" disabled={busy} onClick={onSave}>
            Save changes
          </button>
        </div>
      </section>
    </div>
  );
}
