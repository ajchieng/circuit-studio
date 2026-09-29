import { describe, expect, it } from "vitest";
import {
  addJunction,
  addWire,
  connectionDots,
  deleteSelection,
  emptyCircuit,
  makeComponent,
  moveComponent,
  orthogonal,
  registry,
  resolveEndpoint,
  snap,
  terminalPoint,
  wirePoints,
  type Kind,
} from "./model";
import { coordinate, escapeLatex, exportLatex } from "./export";
import { parseCircuit, serialize } from "./serialization";
import { examples } from "./examples";
import { commit, history, redo, undo } from "./history";
describe("geometry and connection semantics", () => {
  it("snaps positive and negative coordinates and inverts canvas Y in export", () => {
    expect(snap({ x: 2.7, y: -2.7 })).toEqual({ x: 3, y: -3 });
    expect(coordinate({ x: 10, y: 5 })).toBe("(3,-1.5)");
  });
  it("routes right angles with either bend preference", () => {
    expect(
      orthogonal([
        { x: 0, y: 0 },
        { x: 4, y: 3 },
      ]),
    ).toEqual([
      { x: 0, y: 0 },
      { x: 4, y: 0 },
      { x: 4, y: 3 },
    ]);
    expect(
      orthogonal(
        [
          { x: 0, y: 0 },
          { x: 4, y: 3 },
        ],
        false,
      )[1],
    ).toEqual({ x: 0, y: 3 });
  });
  it("rotates and mirrors named terminals", () => {
    const c = makeComponent(emptyCircuit(), "npn", { x: 10, y: 10 });
    c.rotation = 90;
    expect(terminalPoint(c, "B")).toEqual({ x: 10, y: 7 });
    c.mirrored = true;
    expect(terminalPoint(c, "B")).toEqual({ x: 10, y: 13 });
  });
  it("keeps terminal attachment and orthogonal routing after move, rotation, mirror", () => {
    let doc = emptyCircuit();
    const c = makeComponent(doc, "opamp", { x: 10, y: 10 });
    doc.components.push(c);
    doc = addWire(doc, [
      terminalPoint(c, "out"),
      { x: 20, y: 10 },
      { x: 20, y: 20 },
    ]);
    doc = moveComponent(doc, c.id, {
      position: { x: 12, y: 13 },
      rotation: 90,
      mirrored: true,
    });
    expect(resolveEndpoint(doc, doc.wires[0].start)).toEqual(
      terminalPoint(doc.components[0], "out"),
    );
    const pts = wirePoints(doc, doc.wires[0]);
    pts
      .slice(1)
      .forEach((p, i) =>
        expect(p.x === pts[i].x || p.y === pts[i].y).toBe(true),
      );
    const deleted = deleteSelection(doc, { type: "component", id: c.id });
    expect(deleted.wires[0].start.type).toBe("point");
    expect(() => parseCircuit(serialize(deleted))).not.toThrow();
  });
  it("leaves crossings unconnected until explicitly joined", () => {
    let doc = addWire(emptyCircuit(), [
      { x: 0, y: 5 },
      { x: 10, y: 5 },
    ]);
    doc = addWire(doc, [
      { x: 5, y: 0 },
      { x: 5, y: 10 },
    ]);
    expect(doc.junctions).toHaveLength(0);
    doc = addJunction(doc, { x: 5, y: 5 }).doc;
    expect(doc.junctions).toHaveLength(1);
    expect(doc.wires).toHaveLength(4);
    expect(
      doc.wires.filter(
        (w) => w.start.type === "junction" || w.end.type === "junction",
      ),
    ).toHaveLength(4);
  });
  it("creates and reuses a junction when a wire ends on a wire", () => {
    let doc = addWire(emptyCircuit(), [
      { x: 0, y: 5 },
      { x: 10, y: 5 },
    ]);
    doc = addWire(doc, [
      { x: 5, y: 0 },
      { x: 5, y: 5 },
    ]);
    expect(doc.junctions).toHaveLength(1);
    expect(doc.wires).toHaveLength(3);
    doc = addWire(doc, [
      { x: 5, y: 10 },
      { x: 5, y: 5 },
    ]);
    expect(doc.junctions).toHaveLength(1);
  });
});
describe("history and file validation", () => {
  it("round trips all examples and restores compound edits with undo/redo", () => {
    for (const example of examples) {
      const doc = example.build();
      expect(parseCircuit(serialize(doc))).toEqual(doc);
      const h = commit(history(emptyCircuit()), doc);
      expect(undo(h).present.components).toHaveLength(0);
      expect(redo(undo(h)).present).toEqual(doc);
    }
  });
  it("rejects corrupt data, future schemas, unknown symbols, and missing references", () => {
    expect(() => parseCircuit("{")).toThrow();
    const doc = examples[0].build();
    expect(() => parseCircuit(JSON.stringify({ ...doc, version: 2 }))).toThrow(
      "version",
    );
    expect(() =>
      parseCircuit(
        JSON.stringify({
          ...doc,
          components: [{ ...doc.components[0], kind: "unsupported" }],
        }),
      ),
    ).toThrow("unknown");
    expect(() =>
      parseCircuit(JSON.stringify({ ...doc, components: [] })),
    ).toThrow("missing component");
  });
  it("rejects duplicate IDs and invalid numeric coordinates", () => {
    const doc = examples[0].build();
    doc.components[1].id = doc.components[0].id;
    expect(() => parseCircuit(serialize(doc))).toThrow("duplicate");
    const other = examples[0].build();
    other.components[0].position.x = Infinity;
    expect(() => parseCircuit(serialize(other))).toThrow("placement");
  });
});
describe("CircuiTikZ exporter", () => {
  it("escapes plain labels while preserving explicit LaTeX source", () => {
    expect(escapeLatex("R_1 & 10 Ω")).toBe(
      "R\\_1 \\& 10 \\ensuremath{\\Omega}",
    );
    const doc = examples[0].build();
    doc.components[0].reference = "$V_{in}$";
    doc.components[0].labelMode = "latex";
    expect(exportLatex(doc)).toContain("{$V_{in}$\\enspace 5 V}");
    doc.components[0].reference = "$V \\; I$";
    expect(exportLatex(doc)).toContain("{$V \\; I$\\enspace 5 V}");
  });
  it.each(Object.keys(registry) as Kind[])(
    "exports %s in all orientations without omitting terminals",
    (kind) => {
      for (const rotation of [0, 90, 180, 270])
        for (const mirrored of [false, true]) {
          const doc = emptyCircuit(),
            c = makeComponent(doc, kind, { x: 8, y: 8 });
          c.rotation = rotation;
          c.mirrored = mirrored;
          doc.components.push(c);
          const code = exportLatex(doc, true);
          expect(code).toContain("\\usepackage{circuitikz}");
          expect(code).toContain(registry[kind].tikz);
          expect(code).not.toMatch(/NaN|undefined/);
          if (registry[kind].node && kind !== "ground")
            for (const t of registry[kind].terminals)
              expect(code).toContain(`c1.${t.anchor}`);
        }
    },
  );
  it("is deterministic, preserves junctions, and exports only a snippet when requested", () => {
    const doc = examples[0].build();
    const code = exportLatex(doc);
    expect(exportLatex(doc)).toBe(code);
    expect(code).not.toContain("documentclass");
    expect(code.match(/\\fill/g)).toHaveLength(connectionDots(doc).length);
  });
});
