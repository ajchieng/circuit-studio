import {
  connectionDots,
  labelLayout,
  flowLayout,
  pinNumberPlaces,
  registry,
  terminalPoint,
  transform,
  wirePoints,
  type Circuit,
  type Component,
  type LabelMode,
  type Point,
  type Terminal,
} from "./model";
import { escapePercent } from "./math";
import { parseCircuit, serialize } from "./serialization";
const substitutions: Record<string, string> = {
  "\\": "\\textbackslash{}",
  "{": "\\{",
  "}": "\\}",
  $: "\\$",
  "&": "\\&",
  "#": "\\#",
  "%": "\\%",
  _: "\\_",
  "~": "\\textasciitilde{}",
  "^": "\\textasciicircum{}",
  Ω: "\\ensuremath{\\Omega}",
  µ: "\\ensuremath{\\mu}",
  μ: "\\ensuremath{\\mu}",
  "±": "\\ensuremath{\\pm}",
  "°": "\\ensuremath{^\\circ}",
  "→": "\\ensuremath{\\rightarrow}",
  "−": "-",
  // Symbols pdfLaTeX can't typeset as text without extra packages.
  "≈": "\\ensuremath{\\approx}",
  "≤": "\\ensuremath{\\leq}",
  "≥": "\\ensuremath{\\geq}",
  "≠": "\\ensuremath{\\neq}",
  "∞": "\\ensuremath{\\infty}",
  "×": "\\ensuremath{\\times}",
  "·": "\\ensuremath{\\cdot}",
  "÷": "\\ensuremath{\\div}",
  "√": "\\ensuremath{\\surd}",
  "∠": "\\ensuremath{\\angle}",
  "∥": "\\ensuremath{\\parallel}",
  "⊥": "\\ensuremath{\\perp}",
  "∝": "\\ensuremath{\\propto}",
  "∑": "\\ensuremath{\\sum}",
  "∫": "\\ensuremath{\\int}",
  "∂": "\\ensuremath{\\partial}",
  "←": "\\ensuremath{\\leftarrow}",
  "↑": "\\ensuremath{\\uparrow}",
  "↓": "\\ensuremath{\\downarrow}",
  "↔": "\\ensuremath{\\leftrightarrow}",
  "⇒": "\\ensuremath{\\Rightarrow}",
  α: "\\ensuremath{\\alpha}",
  β: "\\ensuremath{\\beta}",
  γ: "\\ensuremath{\\gamma}",
  δ: "\\ensuremath{\\delta}",
  ε: "\\ensuremath{\\varepsilon}",
  ζ: "\\ensuremath{\\zeta}",
  η: "\\ensuremath{\\eta}",
  θ: "\\ensuremath{\\theta}",
  κ: "\\ensuremath{\\kappa}",
  λ: "\\ensuremath{\\lambda}",
  ν: "\\ensuremath{\\nu}",
  ξ: "\\ensuremath{\\xi}",
  π: "\\ensuremath{\\pi}",
  ρ: "\\ensuremath{\\rho}",
  σ: "\\ensuremath{\\sigma}",
  τ: "\\ensuremath{\\tau}",
  φ: "\\ensuremath{\\varphi}",
  χ: "\\ensuremath{\\chi}",
  ψ: "\\ensuremath{\\psi}",
  ω: "\\ensuremath{\\omega}",
  Γ: "\\ensuremath{\\Gamma}",
  Δ: "\\ensuremath{\\Delta}",
  Θ: "\\ensuremath{\\Theta}",
  Λ: "\\ensuremath{\\Lambda}",
  Ξ: "\\ensuremath{\\Xi}",
  Π: "\\ensuremath{\\Pi}",
  Σ: "\\ensuremath{\\Sigma}",
  Φ: "\\ensuremath{\\Phi}",
  Ψ: "\\ensuremath{\\Psi}",
  "⁰": "\\textsuperscript{0}",
  "¹": "\\textsuperscript{1}",
  "²": "\\textsuperscript{2}",
  "³": "\\textsuperscript{3}",
  "⁴": "\\textsuperscript{4}",
  "⁵": "\\textsuperscript{5}",
  "⁶": "\\textsuperscript{6}",
  "⁷": "\\textsuperscript{7}",
  "⁸": "\\textsuperscript{8}",
  "⁹": "\\textsuperscript{9}",
  "⁺": "\\textsuperscript{+}",
  "⁻": "\\textsuperscript{-}",
  "₀": "\\textsubscript{0}",
  "₁": "\\textsubscript{1}",
  "₂": "\\textsubscript{2}",
  "₃": "\\textsubscript{3}",
  "₄": "\\textsubscript{4}",
  "₅": "\\textsubscript{5}",
  "₆": "\\textsubscript{6}",
  "₇": "\\textsubscript{7}",
  "₈": "\\textsubscript{8}",
  "₉": "\\textsubscript{9}",
  "℃": "\\ensuremath{^\\circ}C",
};
/** Lines of a plain-text label, without blank lines at either end. */
export const textLines = (s: string) =>
  s
    .replace(/\r\n?/g, "\n")
    .replace(/^(?:[ \t]*\n)+|(?:\n[ \t]*)+$/g, "")
    .split("\n");
export const escapeLatex = (s: string) =>
  [...s]
    .map((c) => substitutions[c] ?? c)
    .join("")
    .replace(/[\r\n]+/g, " ");
/**
 * A LaTeX-mode label as TikZ node text. Line breaks become spaces, as LaTeX
 * reads them (a blank line would end the paragraph inside the node), and a
 * bare % becomes \% so it can't comment out the node's closing brace.
 */
export const label = (s: string, mode: LabelMode) =>
  mode === "latex"
    ? escapePercent(s).replace(/\s*[\r\n]+\s*/g, " ")
    : escapeLatex(s);
const decimal = (n: number) => Number(n.toFixed(4)).toString();
export const coordinate = (p: Point) =>
  `(${decimal(p.x * 0.3)},${decimal(-p.y * 0.3)})`;
/**
 * TikZ names for each component: its reference (R1, Q1) when that is a plain
 * identifier used once, so documents can refer to (Q1.B); otherwise c<n>.
 */
export function nodeNames(doc: Circuit): Map<string, string> {
  const counts = new Map<string, number>();
  for (const c of doc.components)
    counts.set(c.reference, (counts.get(c.reference) ?? 0) + 1);
  const usable = (ref: string) =>
    /^[A-Za-z][A-Za-z0-9]*$/.test(ref) && counts.get(ref) === 1;
  const used = new Set(doc.components.map((c) => c.reference).filter(usable));
  const names = new Map<string, string>();
  doc.components.forEach((c, i) => {
    if (usable(c.reference)) {
      names.set(c.id, c.reference);
      return;
    }
    let n = i + 1;
    while (used.has(`c${n}`)) n++;
    used.add(`c${n}`);
    names.set(c.id, `c${n}`);
  });
  return names;
}
/**
 * A transformer as two inductors whose turns face each other: each winding
 * runs from its first pin, in to the coil, and back out to its second pin.
 */
function windings(c: Component, pairs: [string, string][]): string[] {
  const def = registry[c.kind];
  const local = (id: string) => def.terminals.find((t) => t.id === id)!;
  return pairs.map(([first, second]) => {
    const p = local(first),
      q = local(second);
    // Coil ends sit 1.8 units in from the pins, toward the middle.
    const inset = (t: Terminal) =>
      transform(
        {
          x: t.position.x - t.direction.x * 1.8,
          y: t.position.y - t.direction.y * 1.8,
        },
        c,
      );
    let ends = [
      [terminalPoint(c, p.id), inset(p)],
      [terminalPoint(c, q.id), inset(q)],
    ];
    // CircuiTikZ draws an inductor's turns on the left of its path, so run
    // each coil with the middle of the transformer on its left.
    const [from, to] = [ends[0][1], ends[1][1]];
    const d = { x: to.x - from.x, y: -(to.y - from.y) };
    const toMiddle = { x: c.position.x - from.x, y: -(c.position.y - from.y) };
    if (-d.y * toMiddle.x + d.x * toMiddle.y < 0) ends = [ends[1], ends[0]];
    const [[a, a2], [b, b2]] = ends;
    return `  \\draw ${coordinate(a)} -- ${coordinate(a2)} to[L] ${coordinate(b2)} -- ${coordinate(b)};`;
  });
}
/** A wire from a CircuiTikZ anchor to the editor's grid terminal. */
function adapter(c: Component, name: string, t: Terminal) {
  const p = terminalPoint(c, t.id);
  const d = transform(t.direction, { ...c, position: { x: 0, y: 0 } });
  return `  \\draw (${name}.${t.anchor}) ${Math.abs(d.x) > 0 ? "-|" : "|-"} ${coordinate(p)};`;
}
export function exportLatex(document: Circuit, standalone = false): string {
  const doc = parseCircuit(serialize(document));
  const lines = [
    "% Generated by Circuit Studio. Edit the project to regenerate.",
    `\\begin{circuitikz}[${doc.symbolStyle ?? "american"}, voltage dir=RP]`,
    "  \\ctikzset{bipoles/length=1cm}",
  ];
  const names = nodeNames(doc);
  for (const c of doc.components) {
    const def = registry[c.kind],
      name = names.get(c.id)!;
    const txt = [c.reference, c.value]
      .filter(Boolean)
      .map((s) => label(s, c.labelMode))
      .join("\\enspace ");
    if (!def.node) {
      // Mirroring swaps endpoints; rotation is applied to their shared geometry.
      const flow = flowLayout(c);
      const a = terminalPoint(c, flow.from),
        b = terminalPoint(c, flow.to);
      const options = [def.tikz];
      if (c.kind === "vdc") options.push("invert");
      // Under voltage dir=RP, v_< puts + at the path's start and v_> at its
      // end. i_> draws the arrow on the end lead pointing forward; i<_ on the
      // start lead pointing back. ^ and _ put labels left or right of the path.
      const side = (s: 1 | -1) => (s === 1 ? "_" : "^");
      if (c.voltageLabel)
        options.push(
          `v${side(flow.voltageSide)}${flow.plusAtStart ? "<" : ">"}={${label(c.voltageLabel, c.labelMode)}}`,
        );
      if (c.currentLabel)
        options.push(
          `i${flow.currentForward ? side(flow.currentSide) + ">" : "<" + side(flow.currentSide)}={${label(c.currentLabel, c.labelMode)}}`,
        );
      options.push(`name=${name}`);
      lines.push(
        `  \\draw ${coordinate(a)} to[${options.join(", ")}] ${coordinate(b)};`,
      );
      // Extra pins, such as a potentiometer's wiper, use named anchors.
      for (const t of def.terminals.slice(2)) lines.push(adapter(c, name, t));
    } else if (def.windings) {
      lines.push(...windings(c, def.windings));
    } else {
      const options = [
        def.tikz,
        `rotate=${-c.rotation}`,
        ...(c.mirrored ? ["xscale=-1"] : []),
      ];
      // Mirroring would also mirror printed pin numbers; draw them upright.
      const ownNumbers = def.numbered && c.mirrored;
      if (ownNumbers) options.push("hide numbers");
      if (!def.rail) options.push(`scale=${def.tikzScale ?? 0.8}`);
      lines.push(
        `  \\node[${options.join(", ")}] (${name}) at ${coordinate(c.position)} {};`,
      );
      if (!def.rail)
        for (const t of def.terminals) lines.push(adapter(c, name, t));
      if (ownNumbers)
        for (const { id, at } of pinNumberPlaces(c))
          lines.push(
            `  \\node[font=\\scriptsize] at ${coordinate(at)} {${id}};`,
          );
    }
    if (txt) {
      const { offset, anchor } = labelLayout(c);
      const at = { x: c.position.x + offset.x, y: c.position.y + offset.y };
      // A text node keeps labels upright through component rotations and mirrors.
      lines.push(
        `  \\node[${anchor === "start" ? "anchor=west, " : anchor === "end" ? "anchor=east, " : ""}font=\\small] at ${coordinate(at)} {${txt}};`,
      );
    }
  }
  for (const w of doc.wires)
    lines.push(`  \\draw ${wirePoints(doc, w).map(coordinate).join(" -- ")};`);
  for (const point of connectionDots(doc))
    lines.push(`  \\fill ${coordinate(point)} circle (1.2pt);`);
  for (const a of doc.annotations) {
    // Plain text keeps its line breaks; LaTeX source may use \\ itself.
    const rows = a.labelMode === "latex" ? [a.text] : textLines(a.text);
    const breaks =
      rows.length > 1 || (a.labelMode === "latex" && /\\\\/.test(a.text));
    lines.push(
      `  \\node[anchor=west${breaks ? ", align=left" : ""}] at ${coordinate(a.position)} {${rows.map((row) => label(row, a.labelMode)).join("\\\\ ")}};`,
    );
  }
  lines.push("\\end{circuitikz}");
  const snippet = lines.join("\n") + "\n";
  if (!standalone) return snippet;
  return [
    "\\documentclass[border=8pt]{standalone}",
    "\\usepackage[T1]{fontenc}",
    "\\usepackage{circuitikz}",
    "\\begin{document}",
    snippet.trimEnd(),
    "\\end{document}",
    "",
  ].join("\n");
}
