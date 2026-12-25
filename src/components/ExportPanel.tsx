import { useEffect, useState } from "react";
import { Check, Copy, Download, PanelRightClose } from "lucide-react";
import { exportLatex } from "../core/export";
import type { Circuit } from "../core/model";
import type { CircuitImage } from "../image";
import { copyText, saveBinary, saveText } from "../platform";
import { IconButton } from "./IconButton";

export const fileName = (title: string) =>
  title
    .replace(/[^a-zA-Z0-9 _-]/g, "")
    .trim()
    .replace(/ +/g, "-")
    .toLowerCase() || "circuit";

type Feedback = {
  onStatus: (text: string) => void;
  onError: (error: unknown) => void;
};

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
} & Feedback) {
  const [tab, setTab] = useState<"latex" | "image">("latex");
  return (
    <aside className="export-panel" aria-label="Export">
      <div className="panel-heading">
        <div>
          <h2>Export</h2>
          <p>
            {tab === "latex"
              ? "CircuiTikZ code for your document."
              : "A picture of the drawing, as on the canvas."}
          </p>
        </div>
        <IconButton title="Close export" onClick={onClose}>
          <PanelRightClose size={18} />
        </IconButton>
      </div>
      <div className="export-tabs" role="tablist" aria-label="Export as">
        {(["latex", "image"] as const).map((t) => (
          <button
            key={t}
            role="tab"
            aria-selected={tab === t}
            className={tab === t ? "active" : ""}
            onClick={() => setTab(t)}
          >
            {t === "latex" ? "LaTeX" : "Image"}
          </button>
        ))}
      </div>
      {tab === "latex" ? (
        <LatexExport
          doc={doc}
          fullDocument={fullDocument}
          onFullDocument={onFullDocument}
          onStatus={onStatus}
          onError={onError}
        />
      ) : (
        <ImageExport doc={doc} onStatus={onStatus} onError={onError} />
      )}
    </aside>
  );
}

function LatexExport({
  doc,
  fullDocument,
  onFullDocument,
  onStatus,
  onError,
}: {
  doc: Circuit;
  fullDocument: boolean;
  onFullDocument: (full: boolean) => void;
} & Feedback) {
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
    <>
      <div className="segmented" role="group" aria-label="LaTeX format">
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
    </>
  );
}

type Format = "svg" | "png" | "pdf";
const formats: Record<
  Format,
  { label: string; name: string; extension: string; type: string }
> = {
  svg: {
    label: "SVG",
    name: "SVG image",
    extension: "svg",
    type: "image/svg+xml",
  },
  png: { label: "PNG", name: "PNG image", extension: "png", type: "image/png" },
  pdf: {
    label: "PDF",
    name: "PDF document",
    extension: "pdf",
    type: "application/pdf",
  },
};
const message = (e: unknown) => (e instanceof Error ? e.message : String(e));
/** The PNG scale actually used: browsers refuse canvases over 16384 px. */
const pngScale = (image: CircuitImage, wanted: number) =>
  Math.min(
    wanted,
    Math.max(1, Math.floor(16384 / Math.max(image.width, image.height))),
  );

function ImageExport({ doc, onStatus, onError }: { doc: Circuit } & Feedback) {
  const [format, setFormat] = useState<Format>("svg");
  const [scale, setScale] = useState(2);
  const [image, setImage] = useState<CircuitImage | null>(null);
  const [problem, setProblem] = useState("");
  const [busy, setBusy] = useState(false);
  const [copied, setCopied] = useState(false);
  const empty =
    !doc.components.length && !doc.wires.length && !doc.annotations.length;
  useEffect(() => {
    if (empty) return;
    let live = true;
    // Redraw shortly after edits settle; the renderer loads on first use.
    const timer = setTimeout(() => {
      import("../image")
        .then((m) => m.renderImage(doc))
        .then(
          (next) => live && (setImage(next), setProblem("")),
          (e) => live && setProblem(message(e)),
        );
    }, 120);
    return () => {
      live = false;
      clearTimeout(timer);
    };
  }, [doc, empty]);
  const info = formats[format];
  const ready = !!image && !empty && !problem && !busy;
  async function save() {
    if (!image) return;
    setBusy(true);
    try {
      const m = await import("../image");
      const data =
        format === "svg"
          ? new TextEncoder().encode(image.svg)
          : format === "png"
            ? await m.toPng(image, pngScale(image, scale))
            : await m.toPdf(image);
      const target = await saveBinary(
        data,
        `${fileName(doc.title)}.${info.extension}`,
        info,
      );
      if (target) onStatus(`${info.label} exported.`);
    } catch (e) {
      onError(e);
    } finally {
      setBusy(false);
    }
  }
  async function copy() {
    if (!image) return;
    try {
      await copyText(image.svg);
      setCopied(true);
      setTimeout(() => setCopied(false), 1800);
    } catch (e) {
      onError(e);
    }
  }
  let size = "";
  if (image && format === "png") {
    const s = pngScale(image, scale);
    size = `${image.width * s} × ${image.height * s} px`;
  } else if (image && format === "pdf") {
    const cm = (px: number) => ((px / 96) * 2.54).toFixed(1);
    const inch = (px: number) => (px / 96).toFixed(1);
    size = `${cm(image.width)} × ${cm(image.height)} cm (${inch(image.width)} × ${inch(image.height)} in)`;
  } else if (image) size = `${image.width} × ${image.height} px`;
  return (
    <>
      <div className="segmented" role="group" aria-label="Image format">
        {(Object.keys(formats) as Format[]).map((f) => (
          <button
            key={f}
            aria-pressed={format === f}
            className={format === f ? "active" : ""}
            onClick={() => setFormat(f)}
          >
            {formats[f].label}
          </button>
        ))}
      </div>
      <div className="image-preview">
        {empty ? (
          <p>Draw something to export an image.</p>
        ) : problem ? (
          <p role="alert" className="export-error">
            {problem}
          </p>
        ) : image ? (
          <img
            src={`data:image/svg+xml;charset=utf-8,${encodeURIComponent(image.svg)}`}
            alt="Preview of the exported image"
          />
        ) : (
          <p>Drawing…</p>
        )}
      </div>
      <div className="image-options">
        {format === "png" && (
          <label>
            Resolution
            <select
              value={scale}
              onChange={(e) => setScale(Number(e.target.value))}
            >
              {[1, 2, 3, 4].map((s) => (
                <option key={s} value={s}>
                  {s}×
                </option>
              ))}
            </select>
          </label>
        )}
        <span className="image-size">{!empty && size}</span>
      </div>
      <div className="export-actions">
        {format === "svg" && (
          <button
            className="secondary-button"
            disabled={!ready}
            onClick={() => void copy()}
          >
            {copied ? <Check size={16} /> : <Copy size={16} />}{" "}
            {copied ? "Copied" : "Copy SVG"}
          </button>
        )}
        <button
          className="primary-button"
          disabled={!ready}
          onClick={() => void save()}
        >
          <Download size={16} /> {busy ? "Saving…" : `Save .${info.extension}`}
        </button>
      </div>
      <p className="export-note">
        {format === "pdf"
          ? "A vector PDF, one drawing in size. Labels use the Inter font; LaTeX labels are drawn as rendered math."
          : format === "png"
            ? "A picture on a white background, for slides and documents."
            : "A vector image with a transparent background. Labels use the system font; LaTeX labels are drawn as rendered math."}
      </p>
    </>
  );
}
