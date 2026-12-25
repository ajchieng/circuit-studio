import { useSyncExternalStore } from "react";
import type { MathRender } from "../core/mathEngine";
import { usePrint } from "./print";

type Engine = { renderTex: (tex: string) => MathRender };

let engine: Engine | null = null;
let loading: Promise<void> | null = null;
let loadFailed = false;
const cache = new Map<string, MathRender>();
const listeners = new Set<() => void>();
let version = 0;

function loadEngine() {
  loading ??= import("../core/mathEngine")
    .then((module) => {
      engine = module;
    })
    .catch(() => {
      loadFailed = true;
    })
    .finally(() => {
      version++;
      for (const listener of listeners) listener();
    });
  return loading;
}

/** Resolves once MathJax is loaded, so callers can render every label. */
export const mathReady = () => loadEngine();

/** Render TeX to SVG markup, or null while MathJax is still loading. */
export function renderMath(tex: string): MathRender | null {
  if (!engine) {
    if (!loadFailed) void loadEngine();
    return null;
  }
  let result = cache.get(tex);
  if (!result) {
    result = engine.renderTex(tex);
    if (cache.size > 500) cache.clear();
    cache.set(tex, result);
  }
  return result;
}

function useEngineVersion() {
  return useSyncExternalStore(
    (listener) => {
      listeners.add(listener);
      return () => listeners.delete(listener);
    },
    () => version,
    () => version,
  );
}

export type Anchor = "start" | "middle" | "end";
/**
 * MathJax's Computer Modern glyphs have a smaller x-height than the system
 * font around them; MathJax scales by about this much on web pages too.
 */
const MATH_SCALE = 1.2;

/**
 * A LaTeX label drawn with MathJax, centred vertically on (x, y) like SVG
 * text with dominant-baseline "middle". Until MathJax loads, or when the TeX
 * can't be rendered, the raw source is shown; LaTeX may still compile it.
 */
export function MathLabel({
  tex,
  source,
  x,
  y,
  anchor,
  fontSize,
  className,
  parseError,
  hitArea = false,
}: {
  /** TeX to render, or null when `parseError` explains why there is none. */
  tex: string | null;
  /** The label as the user wrote it, shown when rendering isn't possible. */
  source: string;
  x: number;
  y: number;
  anchor: Anchor;
  fontSize: number;
  className?: string;
  parseError?: string;
  /** Add an invisible box so the label can be clicked and dragged. */
  hitArea?: boolean;
}) {
  useEngineVersion();
  const print = usePrint();
  const result = tex === null ? null : renderMath(tex);
  const problem = parseError ?? result?.error;
  if (!result || problem) {
    return (
      <text
        className={`${className ?? ""} ${problem && !print ? "math-error" : ""}`}
        x={x}
        y={y}
        fontSize={fontSize}
        textAnchor={anchor}
        dominantBaseline="middle"
      >
        {problem && !print && (
          <title>
            {`The canvas couldn’t render this LaTeX (${problem}). The export keeps your source as written.`}
          </title>
        )}
        {source}
      </text>
    );
  }
  const [minX, minY, w, h] = result.viewBox;
  const em = fontSize * MATH_SCALE;
  const width = (w / 1000) * em,
    height = (h / 1000) * em;
  const left =
    anchor === "start" ? x : anchor === "middle" ? x - width / 2 : x - width;
  const top = y - height / 2;
  if (print)
    // A group rather than a nested <svg>, which PDF conversion may clip.
    return (
      <g
        className={className}
        transform={`translate(${left} ${top}) scale(${width / w} ${height / h}) translate(${-minX} ${-minY})`}
        aria-label={source}
        dangerouslySetInnerHTML={{ __html: result.markup }}
      />
    );
  return (
    <g className={className}>
      {hitArea && (
        <rect
          x={left - 2}
          y={top - 2}
          width={width + 4}
          height={height + 4}
          fill="transparent"
        />
      )}
      <svg
        x={left}
        y={top}
        width={width}
        height={height}
        viewBox={`${minX} ${minY} ${w} ${h}`}
        overflow="visible"
        aria-label={source}
        dangerouslySetInnerHTML={{ __html: result.markup }}
      />
    </g>
  );
}
