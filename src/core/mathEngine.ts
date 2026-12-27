// Loaded on demand: MathJax is large, and most drawings use plain labels.
import { mathjax } from "@mathjax/src/js/mathjax.js";
import { TeX } from "@mathjax/src/js/input/tex.js";
import { SVG } from "@mathjax/src/js/output/svg.js";
import { liteAdaptor } from "@mathjax/src/js/adaptors/liteAdaptor.js";
import type {
  LiteElement,
  LiteNode,
} from "@mathjax/src/js/adaptors/lite/Element.js";
import { RegisterHTMLHandler } from "@mathjax/src/js/handlers/html.js";
import "@mathjax/src/js/input/tex/base/BaseConfiguration.js";
import "@mathjax/src/js/input/tex/ams/AmsConfiguration.js";

export type MathRender = {
  /** Inner markup of MathJax's <svg>: glyphs drawn as paths. */
  markup: string;
  /** MathJax's viewBox, in thousandths of an em. */
  viewBox: [number, number, number, number];
  error?: string;
  /**
   * Set while a font file this label needs is loading. Render again once it
   * settles; until then the label has no markup.
   */
  pending?: Promise<void>;
};

// Glyphs outside the core font (\mathbb, \mathcal, \ell, accented letters,
// and so on) live in separate files that MathJax asks for on first use.
// Each one becomes its own chunk, fetched only when a label needs it.
const FONT_DIR = "/node_modules/@mathjax/mathjax-newcm-font/mjs/svg/dynamic/";
const fontFiles = import.meta.glob(
  "/node_modules/@mathjax/mathjax-newcm-font/mjs/svg/dynamic/*.js",
);
mathjax.asyncLoad = (name: string) => {
  const file = name.match(/\/dynamic\/([\w-]+)\.js$/)?.[1];
  const load = file ? fontFiles[`${FONT_DIR}${file}.js`] : undefined;
  return load ? load() : Promise.reject(new Error(`No font file “${name}”.`));
};

const adaptor = liteAdaptor();
RegisterHTMLHandler(adaptor);
const document = mathjax.document("", {
  InputJax: new TeX({ packages: ["base", "ams"] }),
  // fontCache "none" inlines every glyph, so each result stands alone (also
  // in exported images). MathJax 4 otherwise breaks long inline math onto
  // several lines, which a canvas label must not do.
  OutputJax: new SVG({ fontCache: "none", linebreaks: { inline: false } }),
});

const EMPTY: MathRender = { markup: "", viewBox: [0, 0, 0, 0] };
/** Labels whose font file failed to load, with the reason. */
const fontFailures = new Map<string, string>();
/** Font loads each label has waited for; a label needs only a few. */
const attempts = new Map<string, number>();
const MAX_ATTEMPTS = 20;

const message = (e: unknown) => (e instanceof Error ? e.message : String(e));

export function renderTex(tex: string): MathRender {
  const failure = fontFailures.get(tex);
  if (failure) return { ...EMPTY, error: failure };
  let container: LiteElement;
  try {
    container = document.convert(tex, { display: false }) as LiteElement;
  } catch (e) {
    // MathJax throws a "retry" error carrying a promise when a glyph's font
    // file has to be loaded first.
    const retry = (e as { retry?: unknown }).retry;
    if (!(retry instanceof Promise)) return { ...EMPTY, error: message(e) };
    // Never ask to draw again forever, should a loaded file not help.
    const n = (attempts.get(tex) ?? 0) + 1;
    attempts.set(tex, n);
    if (n > MAX_ATTEMPTS) {
      const error = "its font files didn’t load";
      fontFailures.set(tex, error);
      return { ...EMPTY, error };
    }
    return {
      ...EMPTY,
      pending: retry.then(
        () => undefined,
        (reason: unknown) => {
          fontFailures.set(
            tex,
            `a font file didn’t load: ${message(reason ?? "unknown error")}`,
          );
        },
      ),
    };
  }
  attempts.delete(tex);
  const svg = adaptor
    .childNodes(container)
    .find((n): n is LiteElement => adaptor.kind(n) === "svg");
  if (!svg) return { ...EMPTY, error: "MathJax returned no drawing." };
  const error = findError(svg);
  const viewBox = String(adaptor.getAttribute(svg, "viewBox") ?? "0 0 0 0")
    .trim()
    .split(/\s+/)
    .map(Number) as MathRender["viewBox"];
  for (const child of [...adaptor.childNodes(svg)]) sanitize(child);
  return { markup: adaptor.innerHTML(svg), viewBox, error };
}

function findError(node: LiteElement): string | undefined {
  const error = adaptor.getAttribute(node, "data-mjx-error");
  if (error) return String(error);
  for (const child of adaptor.childNodes(node))
    if (isElement(child)) {
      const found = findError(child);
      if (found) return found;
    }
  return undefined;
}

const isElement = (n: LiteNode): n is LiteElement =>
  adaptor.kind(n) !== "#text" && adaptor.kind(n) !== "#comment";

/*
 * MathJax copies some attributes from the TeX into its output (\mmlToken
 * accepts href, style, class and id), and the markup is drawn on the
 * canvas and written into exported images. Keep only the elements and
 * attributes that draw glyphs; links and anything else are dropped.
 */
const NUMBER = /^-?[\d.]+(?:e[+-]?\d+)?(?:px|ex|em|%)?$/i;
const PAINT =
  /^(?:none|currentColor|#[\da-f]{3,8}|[a-z]+|(?:rgba?|hsla?)\([\d\s.,%]+\))$/i;
const TRANSFORM = /^[a-z\d\s().,+-]+$/i;
const PATH = /^[a-z\d\s.,+-]*$/i;
const FONT_STYLE =
  /^(?:\s*font-(?:family|weight|style)\s*:\s*[\w\s,"'-]+;?)+\s*$/i;
const ATTRIBUTES: Record<string, RegExp> = {
  x: NUMBER,
  y: NUMBER,
  width: NUMBER,
  height: NUMBER,
  "stroke-width": NUMBER,
  "font-size": NUMBER,
  fill: PAINT,
  stroke: PAINT,
  transform: TRANSFORM,
  d: PATH,
  viewBox: /^[\d\s.,+-]+$/,
  "font-family": /^[\w\s,"'-]+$/,
  "font-weight": /^\w+$/,
  "font-style": /^\w+$/,
  "text-anchor": /^\w+$/,
};
const ELEMENTS: Record<string, string[]> = {
  g: ["fill", "stroke", "stroke-width", "transform", "style"],
  path: ["d", "transform", "fill", "stroke", "stroke-width"],
  rect: ["x", "y", "width", "height", "fill", "stroke", "stroke-width"],
  line: ["x1", "y1", "x2", "y2", "stroke", "stroke-width", "transform"],
  svg: ["x", "y", "width", "height", "viewBox"],
  text: [
    "x",
    "y",
    "transform",
    "fill",
    "font-size",
    "font-family",
    "font-weight",
    "font-style",
    "text-anchor",
    "style",
  ],
};
for (const name of ["x1", "y1", "x2", "y2"]) ATTRIBUTES[name] = NUMBER;
ATTRIBUTES.style = FONT_STYLE;

function sanitize(node: LiteNode) {
  if (!isElement(node)) {
    if (adaptor.kind(node) === "#comment") adaptor.remove(node);
    return;
  }
  const kind = adaptor.kind(node);
  if (kind === "a") {
    // Keep a link's content, without the link.
    const parent = adaptor.parent(node);
    for (const child of [...adaptor.childNodes(node)]) {
      adaptor.insert(child, node);
      sanitize(child);
    }
    if (parent) adaptor.remove(node);
    return;
  }
  const allowed = ELEMENTS[kind];
  if (!allowed) {
    adaptor.remove(node);
    return;
  }
  for (const { name, value } of adaptor.allAttributes(node)) {
    const valid = allowed.includes(name) && ATTRIBUTES[name]?.test(value);
    if (valid) continue;
    adaptor.removeAttribute(node, name);
    // A shape whose colour was dropped would otherwise fill black.
    if ((name === "fill" || name === "stroke") && kind === "rect")
      adaptor.setAttribute(node, name, "none");
  }
  for (const child of [...adaptor.childNodes(node)]) sanitize(child);
}
