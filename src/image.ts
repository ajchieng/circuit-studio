// Image export, loaded on demand: it brings React's static renderer, and PDF
// export adds jsPDF, svg2pdf.js and an embedded font.
import { mathReady } from "./components/MathLabel";
import {
  circuitMarkup,
  circuitSvg,
  estimateBox,
  FONT_STACK,
  type Box,
} from "./components/StaticCircuit";
import type { Circuit } from "./core/model";

export type CircuitImage = { svg: string; width: number; height: number };

const SVG_NS = "http://www.w3.org/2000/svg";

/** Draw off screen in the page's own styles and measure the ink. */
function measure(markup: string): Box | null {
  const host = document.createElementNS(SVG_NS, "svg");
  host.setAttribute("font-family", FONT_STACK);
  host.setAttribute(
    "style",
    "position:absolute;left:-100000px;top:0;width:1px;height:1px;visibility:hidden",
  );
  host.innerHTML = markup;
  document.body.append(host);
  try {
    const content = host.firstElementChild;
    if (!(content instanceof SVGGraphicsElement)) return null;
    const { x, y, width, height } = content.getBBox();
    return width || height ? { x, y, width, height } : null;
  } finally {
    host.remove();
  }
}

/** The drawing as a standalone SVG, with LaTeX labels drawn as paths. */
export async function renderImage(doc: Circuit): Promise<CircuitImage> {
  if (
    doc.components.some((c) => c.labelMode === "latex") ||
    doc.annotations.some((a) => a.labelMode === "latex")
  )
    await mathReady();
  const markup = circuitMarkup(doc);
  return circuitSvg(markup, measure(markup) ?? estimateBox(doc));
}

export async function toPng(
  image: CircuitImage,
  scale: number,
): Promise<Uint8Array> {
  const url = URL.createObjectURL(
    new Blob([image.svg], { type: "image/svg+xml" }),
  );
  try {
    const picture = new Image();
    picture.src = url;
    await picture.decode();
    const canvas = document.createElement("canvas");
    canvas.width = Math.round(image.width * scale);
    canvas.height = Math.round(image.height * scale);
    const context = canvas.getContext("2d");
    if (!context) throw new Error("This browser can’t draw the image.");
    context.fillStyle = "#ffffff";
    context.fillRect(0, 0, canvas.width, canvas.height);
    context.drawImage(picture, 0, 0, canvas.width, canvas.height);
    const blob = await new Promise<Blob | null>((resolve) =>
      canvas.toBlob(resolve, "image/png"),
    );
    if (!blob) throw new Error("The PNG couldn’t be encoded.");
    return new Uint8Array(await blob.arrayBuffer());
  } finally {
    URL.revokeObjectURL(url);
  }
}

/** A vector PDF one drawing in size (1 px = 0.75 pt, as at 96 dpi). */
export async function toPdf(image: CircuitImage): Promise<Uint8Array> {
  const [{ jsPDF }, { svg2pdf }, { registerFonts }] = await Promise.all([
    import("jspdf"),
    import("svg2pdf.js"),
    import("./pdfFonts"),
  ]);
  const width = image.width * 0.75,
    height = image.height * 0.75;
  const pdf = new jsPDF({
    unit: "pt",
    format: [width, height],
    orientation: width > height ? "landscape" : "portrait",
    compress: true,
  });
  registerFonts(pdf);
  // svg2pdf reads alignment-baseline rather than dominant-baseline, and
  // picks a font's bold face only for weight "bold".
  const source = image.svg
    .replace(/font-weight="600"/g, 'font-weight="bold"')
    .replace(
      /dominant-baseline="middle"/g,
      'dominant-baseline="middle" alignment-baseline="middle"',
    );
  const element = new DOMParser().parseFromString(
    source,
    "image/svg+xml",
  ).documentElement;
  const host = document.createElement("div");
  host.setAttribute(
    "style",
    "position:absolute;left:-100000px;top:0;visibility:hidden",
  );
  host.append(element);
  document.body.append(host);
  try {
    await svg2pdf(element, pdf, { x: 0, y: 0, width, height });
  } finally {
    host.remove();
  }
  return new Uint8Array(pdf.output("arraybuffer"));
}
