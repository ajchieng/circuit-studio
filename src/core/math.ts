import type { Annotation, Component } from "./model";

/**
 * Convert a LaTeX-mode label into one inline TeX expression for the canvas
 * preview. Math inside $…$ or \(…\) is kept; text around it becomes
 * \text{…}. An escaped \$ is a literal dollar sign. Throws on an unclosed
 * math delimiter, which LaTeX would also reject.
 */
export function labelToTex(source: string): string {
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
