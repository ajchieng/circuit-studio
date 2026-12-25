// Loaded on demand: MathJax is large, and most drawings use plain labels.
import { mathjax } from "@mathjax/src/js/mathjax.js";
import { TeX } from "@mathjax/src/js/input/tex.js";
import { SVG } from "@mathjax/src/js/output/svg.js";
import { liteAdaptor } from "@mathjax/src/js/adaptors/liteAdaptor.js";
import { RegisterHTMLHandler } from "@mathjax/src/js/handlers/html.js";
import "@mathjax/src/js/input/tex/base/BaseConfiguration.js";
import "@mathjax/src/js/input/tex/ams/AmsConfiguration.js";

export type MathRender = {
  /** Inner markup of MathJax's <svg>: glyphs drawn as paths. */
  markup: string;
  /** MathJax's viewBox, in thousandths of an em. */
  viewBox: [number, number, number, number];
  error?: string;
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

export function renderTex(tex: string): MathRender {
  let html: string;
  try {
    html = adaptor.outerHTML(document.convert(tex, { display: false }));
  } catch (e) {
    // MathJax asks to retry when a glyph needs a font file loaded at run
    // time; the app bundles no such files, so treat it as unrenderable.
    return {
      markup: "",
      viewBox: [0, 0, 0, 0],
      error: e instanceof Error ? e.message : String(e),
    };
  }
  const error = html.match(/data-mjx-error="([^"]*)"/)?.[1];
  const viewBox = (html.match(/viewBox="([^"]*)"/)?.[1] ?? "0 0 0 0")
    .split(/\s+/)
    .map(Number) as MathRender["viewBox"];
  const markup = html
    .replace(/^[\s\S]*?<svg[^>]*>/, "")
    .replace(/<\/svg>[\s\S]*$/, "");
  return { markup, viewBox, error };
}
