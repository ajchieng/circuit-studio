import type { Annotation, Circuit, Component } from "./model";

/** Escape each % that isn't already escaped (an even run of backslashes). */
export const escapePercent = (s: string) =>
  s.replace(/(?<!\\)((?:\\\\)*)%/g, "$1\\%");

/**
 * Convert a LaTeX-mode label into one inline TeX expression for the canvas
 * preview. Math inside $…$ or \(…\) is kept; text around it becomes
 * \text{…}. An escaped \$ is a literal dollar sign. Throws on an unclosed
 * math delimiter, which LaTeX would also reject.
 */
export function labelToTex(label: string): string {
  // As in the export: a bare % is a percent sign, not a comment.
  const source = escapePercent(label);
  const parts: string[] = [];
  let text = "";
  const flushText = () => {
    if (text) parts.push(`\\text{${text.replace(/~/g, " ")}}`);
    text = "";
  };
  let i = 0;
  while (i < source.length) {
    if (source.startsWith("\\$", i)) {
      text += "\\$";
      i += 2;
      continue;
    }
    const open =
      source[i] === "$" ? "$" : source.startsWith("\\(", i) ? "\\(" : "";
    if (!open) {
      text += source[i];
      i++;
      continue;
    }
    const close = open === "$" ? "$" : "\\)";
    let j = i + open.length;
    while (j < source.length && !source.startsWith(close, j))
      j += source[j] === "\\" ? 2 : 1;
    if (j >= source.length) throw new Error(`Unclosed ${open} in “${source}”.`);
    flushText();
    const math = source.slice(i + open.length, j).trim();
    if (math) parts.push(`{${math}}`);
    i = j + close.length;
  }
  flushText();
  return parts.join("");
}

/** TeX for a component's label, matching how the exporter joins its parts. */
export function componentLabelTex(c: Component): string {
  return [c.reference, c.value]
    .filter(Boolean)
    .map(labelToTex)
    .join("\\enspace ");
}

export const annotationTex = (a: Annotation) => labelToTex(a.text);

/** Every TeX expression the drawing's LaTeX-mode labels render. */
export function documentTex(doc: Circuit): string[] {
  const sources: (() => string)[] = [];
  for (const c of doc.components) {
    if (c.labelMode !== "latex") continue;
    sources.push(() => componentLabelTex(c));
    for (const text of [c.voltageLabel, c.currentLabel])
      if (text) sources.push(() => labelToTex(text));
  }
  for (const a of doc.annotations)
    if (a.labelMode === "latex") sources.push(() => annotationTex(a));
  return sources.flatMap((convert) => tryTex(convert).tex || []);
}

/** Run a TeX conversion, reporting a delimiter error instead of throwing. */
export function tryTex(convert: () => string): {
  tex: string | null;
  error?: string;
} {
  try {
    return { tex: convert() };
  } catch (e) {
    return { tex: null, error: e instanceof Error ? e.message : String(e) };
  }
}
