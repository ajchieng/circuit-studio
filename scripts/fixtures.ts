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
console.log(
  `Wrote four circuit projects and the American and European component orientation fixtures to ${output}`,
);
