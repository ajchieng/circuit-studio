import { renderToStaticMarkup } from "react-dom/server";
import { textLines } from "../core/export";
import { annotationTex, tryTex } from "../core/math";
import {
  componentBounds,
  connectionDots,
  GRID,
  labelLayout,
  samePoint,
  wirePoints,
  type Circuit,
  type Point,
} from "../core/model";
import { MathLabel } from "./MathLabel";
import { PrintContext } from "./print";
import { ComponentDrawing, TextLines } from "./Symbol";

/** Ink for exported drawings: black, like the LaTeX output. */
export const INK = "#000000";
/** The system font first, as on the canvas; PDF export embeds Inter. */
export const FONT_STACK =
  "-apple-system, BlinkMacSystemFont, 'Segoe UI', Inter, Helvetica, Arial, sans-serif";
/** Blank space around the drawing, in pixels. */
export const MARGIN = 16;

// Class rules the canvas takes from style.css, for a standalone file.
const STYLE = `.wire-line{fill:none;stroke:${INK};stroke-width:1.8;stroke-linejoin:round;stroke-linecap:round}
.component-label{font-size:13px;fill:${INK}}
.component-value{font-weight:400}
.pin-numbers{font-size:9px;fill:${INK}}
.flow-sign{font-size:14px;fill:${INK}}
.flow-mark{fill:none;stroke:${INK};stroke-width:1.2}
.flow-arrow{fill:${INK}}
.annotation{font-size:14px;fill:${INK}}`;

export type Box = { x: number; y: number; width: number; height: number };

const wirePath = (points: Point[]) =>
  points.map((p, i) => `${i ? "L" : "M"}${p.x * GRID},${p.y * GRID}`).join(" ");

/** The circuit as the canvas draws it, without any editing affordances. */
export function StaticCircuit({ doc }: { doc: Circuit }) {
  return (
    <g>
      {doc.wires.map((w) => (
        <path
          key={w.id}
          d={wirePath(wirePoints(doc, w))}
          className="wire-line"
        />
      ))}
      {doc.components.map((c) => (
        <ComponentDrawing key={c.id} component={c} style={doc.symbolStyle} />
      ))}
      {[
        ...doc.junctions.map((j) => j.position),
        ...connectionDots(doc).filter(
          (p) => !doc.junctions.some((j) => samePoint(j.position, p)),
        ),
      ].map((p, i) => (
        <circle
          key={i}
          cx={p.x * GRID}
          cy={p.y * GRID}
          r="3.8"
          fill="currentColor"
        />
      ))}
      {doc.annotations.map((a) => {
        if (a.labelMode !== "latex")
          return (
            <text
              key={a.id}
              x={a.position.x * GRID}
              y={a.position.y * GRID}
              className="annotation"
              dominantBaseline="middle"
            >
              <TextLines text={a.text} x={a.position.x * GRID} />
            </text>
          );
        const { tex, error } = tryTex(() => annotationTex(a));
        return (
          <MathLabel
            key={a.id}
            tex={tex}
            parseError={error}
            source={a.text}
            x={a.position.x * GRID}
            y={a.position.y * GRID}
            anchor="start"
            fontSize={14}
            className="annotation"
          />
        );
      })}
    </g>
  );
}

/** The drawing's markup, before it is framed as a document. */
export function circuitMarkup(doc: Circuit): string {
  return renderToStaticMarkup(
    <PrintContext.Provider value={true}>
      <StaticCircuit doc={doc} />
    </PrintContext.Provider>,
  );
}

/**
 * A rough extent of the drawing in pixels, for when it can't be measured
 * (outside a browser): bodies, wires and notes, with room for labels.
 */
export function estimateBox(doc: Circuit): Box {
  const points: Point[] = [
    ...doc.components.flatMap((c) => {
      const b = componentBounds(c),
        { offset } = labelLayout(c);
      const label = { x: c.position.x + offset.x, y: c.position.y + offset.y };
      const reach = ([c.reference, c.value].join("  ").length * 0.35) / 2;
      return [
        b.min,
        b.max,
        { x: label.x - reach * 2, y: label.y - 1 },
        { x: label.x + reach * 2, y: label.y + 1 },
      ];
    }),
    ...doc.wires.flatMap((w) => wirePoints(doc, w)),
    ...doc.junctions.map((j) => j.position),
    ...doc.annotations.flatMap((a) => {
      const rows = textLines(a.text);
      const half = 0.5 + rows.length * 0.5;
      const longest = Math.max(...rows.map((row) => row.length));
      return [
        { x: a.position.x, y: a.position.y - half },
        { x: a.position.x + longest * 0.4, y: a.position.y + half },
      ];
    }),
  ];
  if (!points.length) return { x: 0, y: 0, width: 0, height: 0 };
  // A loop, not Math.min(...points): engines cap the number of arguments.
  let x = Infinity,
    y = Infinity,
    right = -Infinity,
    bottom = -Infinity;
  for (const p of points) {
    x = Math.min(x, p.x * GRID);
    y = Math.min(y, p.y * GRID);
    right = Math.max(right, p.x * GRID);
    bottom = Math.max(bottom, p.y * GRID);
  }
  return {
    x,
    y,
    width: right - x,
    height: bottom - y,
  };
}

const round = (n: number) => Math.round(n * 100) / 100;

/**
 * A standalone SVG document of the drawing, framed around `box` (in pixels)
 * with a margin. Colors are explicit, so it needs no stylesheet but its own.
 */
export function circuitSvg(
  markup: string,
  box: Box,
): { svg: string; width: number; height: number } {
  const width = Math.ceil(box.width + 2 * MARGIN),
    height = Math.ceil(box.height + 2 * MARGIN);
  const x = round(box.x - MARGIN),
    y = round(box.y - MARGIN);
  const svg =
    `<svg xmlns="http://www.w3.org/2000/svg" width="${width}" height="${height}" viewBox="${x} ${y} ${width} ${height}" font-family="${FONT_STACK}" color="${INK}">` +
    `<style>${STYLE}</style>` +
    markup.replace(/currentColor/g, INK) +
    `</svg>`;
  return { svg, width, height };
}
