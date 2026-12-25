import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import { examples } from "../src/core/examples";
import {
  emptyCircuit,
  makeComponent,
  registry,
  withSymbolStyle,
  type Kind,
} from "../src/core/model";
import { exportLatex } from "../src/core/export";
import { serialize } from "../src/core/serialization";
const output = resolve(process.argv[2] ?? "examples");
mkdirSync(output, { recursive: true });
for (const [index, example] of examples.entries()) {
  const stem = [
      "rc-filter",
      "led-limiter",
      "transistor-amplifier",
      "opamp-feedback",
      "full-wave-rectifier",
    ][index],
    doc = example.build();
  writeFileSync(resolve(output, `${stem}.ctikz.json`), serialize(doc));
  writeFileSync(resolve(output, `${stem}.tex`), exportLatex(doc, true));
}
const doc = emptyCircuit();
doc.title = "Component orientation coverage";
for (const [row, kind] of (Object.keys(registry) as Kind[]).entries())
  for (let i = 0; i < 8; i++) {
    const c = makeComponent(doc, kind, { x: 5 + i * 12, y: 5 + row * 13 });
    c.rotation = (i % 4) * 90;
    c.mirrored = i >= 4;
    doc.components.push(c);
  }
writeFileSync(resolve(output, "all-components.tex"), exportLatex(doc, true));
writeFileSync(resolve(output, "all-components.ctikz.json"), serialize(doc));
const european = withSymbolStyle(
  { ...doc, title: "Component orientation coverage (European symbols)" },
  "european",
);
writeFileSync(
  resolve(output, "all-components-european.tex"),
  exportLatex(european, true),
);
writeFileSync(
  resolve(output, "all-components-european.ctikz.json"),
  serialize(european),
);
// Voltage and current labels in every orientation, then reversed; then on
// sources, as drawn and reversed; then on parts with a wiper or polarity.
const flow = emptyCircuit();
flow.title = "Voltage and current labels";
const sources: Kind[] = [
  "vdc",
  "vdc",
  "vac",
  "vac",
  "current",
  "current",
  "battery",
  "battery",
];
const kinds: Kind[][] = [
  Array(8).fill("resistor"),
  Array(8).fill("resistor"),
  Array(8).fill("resistor"),
  sources,
  sources,
  ["pot", "pot", "pot", "pot", "diode", "diode", "diode", "diode"],
];
for (const [row, list] of kinds.entries())
  list.forEach((kind, i) => {
    const c = makeComponent(flow, kind, { x: 5 + i * 12, y: 5 + row * 13 });
    c.rotation = row < 3 ? (i % 4) * 90 : 0;
    c.mirrored = row < 3 ? i >= 4 : i % 2 === 1;
    c.voltageLabel = "v";
    c.currentLabel = "i";
    // Row 2 reverses the voltage only; row 3 the current only; row 5 the
    // sources' voltage; the last row the voltage on its right half of each.
    if (row === 1 || row === 4 || (row === 5 && i % 4 >= 2))
      c.voltageReversed = true;
    if (row === 2) c.currentReversed = true;
    flow.components.push(c);
  });
writeFileSync(resolve(output, "flow-labels.tex"), exportLatex(flow, true));
writeFileSync(
  resolve(output, "flow-labels-european.tex"),
  exportLatex(withSymbolStyle(flow, "european"), true),
);
console.log(
  `Wrote ${examples.length} circuit projects, the American and European component orientation fixtures, and the voltage and current label fixtures to ${output}`,
);
