import { textLines } from "../core/export";
import { componentLabelTex, labelToTex, tryTex } from "../core/math";
import { MathLabel } from "./MathLabel";
import { usePrint } from "./print";
import {
  GRID,
  hitRect,
  flowLayout,
  labelLayout,
  pinNumberPlaces,
  registry,
  terminalPoint,
  type Component,
  type Point,
  type Kind,
  type SymbolStyle,
} from "../core/model";
/** A potentiometer's wiper: an arrow down onto the body from its pin. */
const wiper = (
  <>
    <path d="M0-2V-.7" />
    <path d="M-.3-1.1 0-.62.3-1.1Z" fill="currentColor" />
  </>
);
/** Symbols that CircuiTikZ draws differently in its european style. */
function EuropeanSymbol({ kind }: { kind: Kind }) {
  const leads = <path d="M-3 0H-1.4M1.4 0H3" />;
  switch (kind) {
    case "resistor":
      return <path d="M-3 0H-1.5M1.5 0H3M-1.5-.5H1.5V.5H-1.5Z" />;
    case "pot":
      return (
        <>
          <path d="M-3 0H-1.5M1.5 0H3M-1.5-.5H1.5V.5H-1.5Z" />
          {wiper}
        </>
      );
    case "inductor":
      return (
        <>
          <path d="M-3 0H-1.5M1.5 0H3" />
          <path d="M-1.5-.45H1.5V.45H-1.5Z" fill="currentColor" />
        </>
      );
    case "transformer":
      return (
        <>
          <path d="M-3-3H-1.2V-1.5M-1.2 1.5V3H-3M3-3H1.2V-1.5M1.2 1.5V3H3" />
          <path
            d="M-1.65-1.5H-.75V1.5H-1.65ZM.75-1.5H1.65V1.5H.75Z"
            fill="currentColor"
          />
        </>
      );
    case "vdc":
      return (
        <>
          {leads}
          <circle r="1.4" />
          <path d="M-1.4 0H1.4" />
        </>
      );
    case "current":
      return (
        <>
          {leads}
          <circle r="1.4" />
          <path d="M0-1.4V1.4" />
        </>
      );
    default:
      return null;
  }
}
export function Symbol({
  kind,
  style = "american",
}: {
  kind: Kind;
  style?: SymbolStyle;
}) {
  if (style === "european") {
    const european = EuropeanSymbol({ kind });
    if (european) return european;
  }
  const leads = <path d="M-3 0H-1.4M1.4 0H3" />;
  const diode = (
    <>
      <path d="M-1.2-1.1V1.1L1.1 0ZM1.2-1.1V1.1" />
      <path d="M-3 0H-1.2M1.2 0H3" />
    </>
  );
  switch (kind) {
    case "resistor":
      return (
        <>
          <path d="M-3 0H-1.5L-1.25-.55-.75.55-.25-.55.25.55.75-.55 1.25.55 1.5 0H3" />
        </>
      );
    case "pot":
      return (
        <>
          <path d="M-3 0H-1.5L-1.25-.55-.75.55-.25-.55.25.55.75-.55 1.25.55 1.5 0H3" />
          {wiper}
        </>
      );
    case "capacitor":
      return (
        <>
          <path d="M-3 0H-.3M.3 0H3M-.3-1.2V1.2M.3-1.2V1.2" />
        </>
      );
    case "transformer":
      return (
        <path d="M-3-3H-1.2c.9 0 .9 1.5 0 1.5c.9 0 .9 1.5 0 1.5c.9 0 .9 1.5 0 1.5c.9 0 .9 1.5 0 1.5H-3M3-3H1.2c-.9 0-.9 1.5 0 1.5c-.9 0-.9 1.5 0 1.5c-.9 0-.9 1.5 0 1.5c-.9 0-.9 1.5 0 1.5H3" />
      );
    case "fuse":
      return <path d="M-3 0H3M-1.2-.45H1.2V.45H-1.2Z" />;
    case "inductor":
      return (
        <>
          <path d="M-3 0H-1.6M1.6 0H3M-1.6 0c0-1.4.8-1.4.8 0c0-1.4.8-1.4.8 0c0-1.4.8-1.4.8 0c0-1.4.8-1.4.8 0" />
        </>
      );
    case "vdc":
      return (
        <>
          {leads}
          <circle r="1.4" />
          <path d="M-.85 0H-.25M-.55-.3V.3M.4 0H1" />
        </>
      );
    case "vac":
      return (
        <>
          {leads}
          <circle r="1.4" />
          <path d="M-.9 0C-.6-1 .0-1 0 0C0 1 .6 1 .9 0" />
        </>
      );
    case "current":
      return (
        <>
          {leads}
          <circle r="1.4" />
          <path d="M-.8 0H.8M.3-.45.8 0 .3.45" />
        </>
      );
    case "battery":
      return (
        <>
          {/* CircuiTikZ's battery1: the short plate at a, the long (+) at b. */}
          <path d="M-3 0H-.18M.18 0H3M-.18-.45V.45" />
          <path d="M.18-1V1" strokeWidth=".2" />
        </>
      );
    case "ground":
      return <path d="M0 0V1M-1.1 1H1.1M-.7 1.4H.7M-.3 1.8H.3" />;
    case "vcc":
      return <path d="M0 0V-1.1M-.45-.7 0-1.1.45-.7" />;
    case "vee":
      return <path d="M0 0V1.1M-.45.7 0 1.1.45.7" />;
    case "diode":
      return diode;
    case "zener":
      return (
        <>
          {diode}
          <path d="M1.2-1.1h-.45M1.2 1.1h.45" />
        </>
      );
    case "schottky":
      return (
        <>
          {diode}
          <path d="M1.2-1.1h.35v.3M1.2 1.1h-.35v-.3" />
        </>
      );
    case "led":
      return (
        <>
          {diode}
          <path d="M.3-1.7l.8-.8M1.1-2.5v.45M1.1-2.5H.65M1.3-1.2l.8-.8M2.1-2v.45M2.1-2H1.65" />
        </>
      );
    case "npn":
    case "pnp":
      return (
        <>
          <path d="M-3 0H-.8M-.8-1.4V1.4M-.8-.6 2-2V-3M-.8.6 2 2V3" />
          <path
            d={
              kind === "npn"
                ? "M1.15 1.95 2 2 1.55 1.27"
                : "M.7 1.36-.15.95.35 1.75"
            }
            fill="currentColor"
          />
        </>
      );
    case "nmos":
    case "pmos":
      return (
        <>
          <path d="M-3 0H-1.2M-1.2-1.5V1.5M-.7-1.5v.8m0 .3v.8m0 .3v.8M-.7-1.1H2V-3M-.7 1.1H2V3M-.7 0H1.1V1.1" />
          <path d={kind === "nmos" ? "M.5-.3 0 0 .5.3" : "M.1-.3.6 0 .1.3"} />
        </>
      );
    case "switch":
      return (
        <>
          <path d="M-3 0H-.55L.55-.55M.65 0H3" />
        </>
      );
    case "lamp":
      return (
        <>
          <path d="M-3 0H-1M1 0H3M-.71-.71.71.71M-.71.71.71-.71" />
          <circle r="1" />
        </>
      );
    case "ic8":
      return (
        <>
          <path d="M-3-4H-.5A.5.5 0 0 0 .5-4H3V4H-3ZM-4-3H-3M-4-1H-3M-4 1H-3M-4 3H-3M4-3H3M4-1H3M4 1H3M4 3H3" />
        </>
      );
    case "opamp":
      return (
        <>
          <path d="M-2.5-3V3L2.5 0ZM-4-2H-2.5M-4 2H-2.5M2.5 0H4M0-3V-1.5M0 1.5V3M-2.05-2h.7M-2.05 2h.7m-.35-.35v.7" />
        </>
      );
  }
}
export function SymbolPreview({
  kind,
  style,
}: {
  kind: Kind;
  style?: SymbolStyle;
}) {
  // Centre the drawn outline, shrinking parts too large for the preview.
  const b = registry[kind].body;
  const scale = Math.min(20, 150 / b.height, 170 / b.width);
  return (
    <svg
      viewBox="-92 -78 184 156"
      className="symbol-preview"
      aria-hidden="true"
    >
      <g
        transform={`scale(${scale}) translate(${-(b.x + b.width / 2)},${-(b.y + b.height / 2)})`}
        fill="none"
        stroke="currentColor"
        strokeWidth=".14"
        strokeLinejoin="round"
        strokeLinecap="round"
      >
        <Symbol kind={kind} style={style} />
      </g>
    </svg>
  );
}
export function ComponentDrawing({
  component: c,
  style,
  selected = false,
  ghost = false,
  terminals = false,
}: {
  component: Component;
  style?: SymbolStyle;
  selected?: boolean;
  ghost?: boolean;
  terminals?: boolean;
}) {
  const def = registry[c.kind];
  const { offset, anchor } = labelLayout(c);
  const print = usePrint();
  return (
    <g
      className={
        print
          ? "circuit-component"
          : `circuit-component ${selected ? "selected" : ""} ${ghost ? "ghost" : ""}`
      }
      data-component={print ? undefined : c.id}
    >
      <g
        transform={`translate(${c.position.x * GRID},${c.position.y * GRID}) rotate(${c.rotation}) scale(${c.mirrored ? -GRID : GRID},${GRID})`}
      >
        {!print && <rect {...hitRect(c.kind)} className="component-hit" />}
        <g
          fill="none"
          stroke="currentColor"
          strokeWidth=".095"
          strokeLinejoin="round"
          strokeLinecap="round"
        >
          <Symbol kind={c.kind} style={style} />
        </g>
        {terminals &&
          !print &&
          def.terminals.map((t) => (
            <circle
              key={t.id}
              cx={t.position.x}
              cy={t.position.y}
              r=".14"
              className="terminal"
              strokeWidth=".07"
            >
              <title>
                {c.reference || def.name}: {t.id}
              </title>
            </circle>
          ))}
      </g>
      {def.numbered && <PinNumbers component={c} />}
      <FlowLabels component={c} style={style} />
      {(c.reference || c.value) && c.labelMode === "latex" && (
        <LatexComponentLabel component={c} offset={offset} anchor={anchor} />
      )}
      {(c.reference || c.value) && c.labelMode !== "latex" && (
        <text
          className="component-label"
          x={(c.position.x + offset.x) * GRID}
          y={(c.position.y + offset.y) * GRID}
          textAnchor={anchor}
          dominantBaseline="middle"
        >
          <tspan fontWeight="600">{c.reference}</tspan>
          {c.reference && c.value ? "  " : ""}
          <tspan className="component-value">{c.value}</tspan>
        </text>
      )}
    </g>
  );
}

function LatexComponentLabel({
  component: c,
  offset,
  anchor,
}: {
  component: Component;
  offset: { x: number; y: number };
  anchor: "start" | "middle" | "end";
}) {
  const { tex, error } = tryTex(() => componentLabelTex(c));
  return (
    <MathLabel
      tex={tex}
      parseError={error}
      source={[c.reference, c.value].filter(Boolean).join("  ")}
      className="component-label"
      x={(c.position.x + offset.x) * GRID}
      y={(c.position.y + offset.y) * GRID}
      anchor={anchor}
      fontSize={13}
    />
  );
}

/** Text or math for a voltage or current label, anchored at a point. */
function FlowText({
  text,
  mode,
  at,
  anchor,
}: {
  text: string;
  mode: Component["labelMode"];
  at: Point;
  anchor: "start" | "middle" | "end";
}) {
  if (mode === "latex") {
    const { tex, error } = tryTex(() => labelToTex(text));
    return (
      <MathLabel
        tex={tex}
        parseError={error}
        source={text}
        className="component-label"
        x={at.x}
        y={at.y}
        anchor={anchor}
        fontSize={13}
      />
    );
  }
  return (
    <text
      className="component-label component-value"
      x={at.x}
      y={at.y}
      textAnchor={anchor}
      dominantBaseline="middle"
    >
      {text}
    </text>
  );
}

/** A small filled arrowhead at `tip`, pointing along unit vector `d`. */
const arrowhead = (tip: Point, d: Point, size = 7) => {
  const back = { x: tip.x - d.x * size, y: tip.y - d.y * size };
  const side = { x: -d.y * size * 0.45, y: d.x * size * 0.45 };
  return `M${tip.x} ${tip.y}L${back.x + side.x} ${back.y + side.y}L${back.x - side.x} ${back.y - side.y}Z`;
};

/**
 * Preview of CircuiTikZ's v= and i= annotations for a two-terminal part, laid
 * out as the exporter states them (see flowLayout): + and − at the leads, or
 * an arc in the European style; on sources, marks beside the symbol, or a
 * straight arrow. The current arrow sits on a lead, its label on the side
 * opposite the voltage.
 */
function FlowLabels({
  component: c,
  style,
}: {
  component: Component;
  style?: SymbolStyle;
}) {
  const def = registry[c.kind];
  if (def.node || (!c.voltageLabel && !c.currentLabel)) return null;
  const flow = flowLayout(c);
  const a = terminalPoint(c, flow.from),
    b = terminalPoint(c, flow.to);
  const length = Math.hypot(b.x - a.x, b.y - a.y);
  const u = { x: (b.x - a.x) / length, y: (b.y - a.y) / length };
  const n = { x: -u.y, y: u.x };
  // `across` is measured toward the voltage label's side.
  const at = (
    along: number,
    across: number,
    side = flow.voltageSide,
  ): Point => ({
    x: ((a.x + b.x) / 2 + u.x * along + n.x * across * side) * GRID,
    y: ((a.y + b.y) / 2 + u.y * along + n.y * across * side) * GRID,
  });
  // Text beside a point on side `s` reads away from the part.
  const anchorFor = (s: Point) =>
    s.x > 0.5 ? "start" : s.x < -0.5 ? "end" : "middle";
  const vSide = { x: n.x * flow.voltageSide, y: n.y * flow.voltageSide };
  const iSide = { x: -vSide.x, y: -vSide.y };
  // Along the path, toward the + end.
  const p = flow.plusAtStart ? -1 : 1;
  const current = flow.currentForward ? u : { x: -u.x, y: -u.y };
  const lead = flow.currentForward ? 2.25 : -2.25;
  // Distances follow CircuiTikZ's: they grow with the body's reach toward
  // the label. Voltage sources carry their marks just outside the symbol.
  const reach = flow.voltageExtent;
  const european = style === "european";
  const source = !!def.voltageSource;
  const marks = source ? reach + 0.35 : 0.75;
  // The arc's peak, and the control point that gives it.
  const peak = Math.max(1.1, reach + 0.5);
  const control = 2 * (peak - 0.275);
  const text =
    (source
      ? reach + (european || c.kind !== "vdc" ? 0.95 : 0.75)
      : european
        ? peak + 0.7
        : Math.max(1.25, reach + 0.45)) + (vSide.y > 0.5 ? 0.2 : 0);
  const sign = (along: number, glyph: string) => (
    <text
      className="flow-sign"
      x={at(along, marks).x}
      y={at(along, marks).y}
      textAnchor="middle"
      dominantBaseline="middle"
    >
      {glyph}
    </text>
  );
  let voltage = null;
  if (c.voltageLabel && european && source)
    voltage = (
      <>
        {/* A straight arrow beside the source, its head at the + end. */}
        <path
          className="flow-mark"
          d={`M${at(-0.75 * p, marks).x} ${at(-0.75 * p, marks).y}L${at(0.75 * p, marks).x} ${at(0.75 * p, marks).y}`}
        />
        <path
          className="flow-arrow"
          d={arrowhead(at(0.75 * p, marks), { x: u.x * p, y: u.y * p })}
        />
      </>
    );
  else if (c.voltageLabel && european)
    voltage = (
      <>
        {/* An arc beside the part, its head at the + end. */}
        <path
          className="flow-mark"
          d={`M${at(-2 * p, 0.5).x} ${at(-2 * p, 0.5).y}Q${at(0, control).x} ${at(0, control).y} ${at(1.85 * p, 0.6).x} ${at(1.85 * p, 0.6).y}`}
        />
        <path
          className="flow-arrow"
          d={arrowhead(at(2 * p, 0.5), {
            x: u.x * p * 0.9 - vSide.x * 0.45,
            y: u.y * p * 0.9 - vSide.y * 0.45,
          })}
        />
      </>
    );
  else if (c.voltageLabel && c.kind !== "vdc")
    // The American DC source shows its own + and −; CircuiTikZ adds none.
    voltage = source ? (
      <>
        {sign(0.7 * p, "+")}
        {sign(-0.7 * p, "−")}
      </>
    ) : (
      <>
        {sign(2.1 * p, "+")}
        {sign(-2.1 * p, "−")}
      </>
    );
  return (
    <g className="flow-labels">
      {voltage}
      {c.voltageLabel && (
        <FlowText
          text={c.voltageLabel}
          mode={c.labelMode}
          at={at(0, text)}
          anchor={anchorFor(vSide)}
        />
      )}
      {c.currentLabel && (
        <>
          <path
            className="flow-arrow"
            d={arrowhead(
              {
                x: at(lead, 0).x + current.x * 3.5,
                y: at(lead, 0).y + current.y * 3.5,
              },
              current,
            )}
          />
          <FlowText
            text={c.currentLabel}
            mode={c.labelMode}
            at={at(lead, iSide.y < -0.5 ? 0.85 : 0.7, flow.currentSide)}
            anchor={anchorFor(iSide)}
          />
        </>
      )}
    </g>
  );
}

/** Pin numbers just inside the body, kept upright whatever the orientation. */
function PinNumbers({ component: c }: { component: Component }) {
  return (
    <g className="pin-numbers">
      {pinNumberPlaces(c).map(({ id, at }) => (
        <text
          key={id}
          x={at.x * GRID}
          y={at.y * GRID}
          textAnchor="middle"
          dominantBaseline="middle"
        >
          {id}
        </text>
      ))}
    </g>
  );
}

/**
 * A plain-text label's lines as tspans, centred vertically on the text's y
 * like a single line with dominant-baseline "middle".
 */
export function TextLines({ text, x }: { text: string; x: number }) {
  const rows = textLines(text);
  if (rows.length === 1) return <>{rows[0]}</>;
  return (
    <>
      {rows.map((row, i) => (
        <tspan key={i} x={x} dy={i ? "1.2em" : `${-0.6 * (rows.length - 1)}em`}>
          {row || "\u00a0"}
        </tspan>
      ))}
    </>
  );
}
