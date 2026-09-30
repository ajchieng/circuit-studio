import { mkdirSync, writeFileSync } from "node:fs";
import { resolve } from "node:path";
import {
  addWire,
  emptyCircuit,
  makeComponent,
  type Kind,
} from "../src/core/model";
import { placeComponent } from "../src/core/insertion";
import { exportLatex } from "../src/core/export";
import { serialize } from "../src/core/serialization";

let doc = emptyCircuit();
doc.title = "Components inserted into an existing wire";
const source = { ...makeComponent(doc, "vdc", { x: 0, y: 8 }), rotation: 90 };
doc.components.push(source);
doc = addWire(doc, [
  { x: 0, y: 5 },
  { x: 0, y: 0 },
  { x: 24, y: 0 },
  { x: 24, y: 16 },
  { x: 0, y: 16 },
  { x: 0, y: 11 },
]);
for (const [kind, x, y, rotation] of [
  ["resistor", 8, 0, 0],
  ["diode", 16, 0, 0],
  ["capacitor", 24, 8, 90],
] as [Kind, number, number, number][]) {
  const result = placeComponent(doc, {
    ...makeComponent(doc, kind, { x, y }),
    rotation,
  });
  if (result.insertion.status !== "ready")
    throw new Error(`Fixture could not insert ${kind}`);
  doc = result.doc;
}
const output = resolve(process.argv[2] ?? "examples");
mkdirSync(output, { recursive: true });
writeFileSync(resolve(output, "wire-insertion.ctikz.json"), serialize(doc));
writeFileSync(resolve(output, "wire-insertion.tex"), exportLatex(doc, true));
console.log(`Wrote wire insertion fixture to ${output}`);
