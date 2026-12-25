import { useState } from "react";
import { Check, Copy, Download, PanelRightClose } from "lucide-react";
import { exportLatex } from "../core/export";
import type { Circuit } from "../core/model";
import { copyText, saveText } from "../platform";
import { IconButton } from "./IconButton";

export const fileName = (title: string) =>
  title
    .replace(/[^a-zA-Z0-9 _-]/g, "")
    .trim()
    .replace(/ +/g, "-")
    .toLowerCase() || "circuit";

export function ExportPanel({
  doc,
  fullDocument,
  onFullDocument,
  onClose,
  onStatus,
  onError,
}: {
  doc: Circuit;
  /** Kept by the app so the choice survives closing the panel. */
  fullDocument: boolean;
  onFullDocument: (full: boolean) => void;
  onClose: () => void;
  onStatus: (text: string) => void;
  onError: (error: unknown) => void;
}) {
  const [copied, setCopied] = useState(false);
  let code = "",
    exportError = "";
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
      onError(e);
    }
  }
  async function save() {
    try {
      const target = await saveText(
        code,
        `${fileName(doc.title)}.tex`,
        null,
        false,
      );
      if (target) onStatus("LaTeX file exported.");
    } catch (e) {
      onError(e);
    }
  }
  return (
    <aside className="export-panel" aria-label="LaTeX export">
      <div className="panel-heading">
        <div>
          <h2>LaTeX export</h2>
          <p>Ready for your document.</p>
        </div>
        <IconButton title="Close export" onClick={onClose}>
          <PanelRightClose size={18} />
        </IconButton>
      </div>
      <div className="segmented" role="group" aria-label="Export format">
        <button
          aria-pressed={fullDocument}
          className={fullDocument ? "active" : ""}
          onClick={() => onFullDocument(true)}
        >
          Full document
        </button>
        <button
          aria-pressed={!fullDocument}
          className={!fullDocument ? "active" : ""}
          onClick={() => onFullDocument(false)}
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
          onClick={() => void save()}
        >
          <Download size={16} /> Save .tex
        </button>
      </div>
      <p className="export-note">
        {fullDocument
          ? "Compile this file in Overleaf or your LaTeX editor."
          : "Add \\usepackage{circuitikz} to your document preamble."}{" "}
        The canvas is a schematic preview; LaTeX handles the final typesetting.
      </p>
    </aside>
  );
}
