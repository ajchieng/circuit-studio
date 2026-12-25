import { componentLabelTex, tryTex } from "../core/math";
import { MathLabel } from "./MathLabel";
import {
  GRID,
  labelLayout,
  registry,
  type Component,
  type Kind,
  type SymbolStyle,
} from "../core/model";
/** Symbols that CircuiTikZ draws differently in its european style. */
function EuropeanSymbol({ kind }: { kind: Kind }) {
  const leads = <path d="M-3 0H-1.4M1.4 0H3" />;
  switch (kind) {
    case "resistor":
      return <path d="M-3 0H-1.5M1.5 0H3M-1.5-.5H1.5V.5H-1.5Z" />;
    case "inductor":
      return (
        <>
          <path d="M-3 0H-1.5M1.5 0H3" />
          <path d="M-1.5-.45H1.5V.45H-1.5Z" fill="currentColor" />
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
    case "capacitor":
      return (
        <>
          <path d="M-3 0H-.3M.3 0H3M-.3-1.2V1.2M.3-1.2V1.2" />
        </>
      );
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
    case "ground":
      return <path d="M0 0V1M-1.1 1H1.1M-.7 1.4H.7M-.3 1.8H.3" />;
    case "diode":
      return diode;
    case "zener":
      return (
        <>
          {diode}
          <path d="M1.2-1.1h-.45M1.2 1.1h.45" />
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
  return (
    <svg
      viewBox="-92 -78 184 156"
      className="symbol-preview"
      aria-hidden="true"
    >
      <g
        transform="scale(20)"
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
  return (
    <g
      className={`circuit-component ${selected ? "selected" : ""} ${ghost ? "ghost" : ""}`}
      data-component={c.id}
    >
      <g
        transform={`translate(${c.position.x * GRID},${c.position.y * GRID}) rotate(${c.rotation}) scale(${c.mirrored ? -GRID : GRID},${GRID})`}
      >
        <rect
          x={c.kind === "opamp" ? -4.5 : -3.5}
          y={def.node ? -3.5 : -1.6}
          width={c.kind === "opamp" ? 9 : 7}
          height={def.node ? 7 : 3.2}
          className="component-hit"
        />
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
