import { describe, expect, it } from "vitest";
import {
  addJunction,
  addWire,
  connectionDots,
  deleteSelection,
  emptyCircuit,
  flowLayout,
  makeComponent,
  moveComponent,
  orthogonal,
  registry,
  resolveEndpoint,
  pruneSelection,
  withSymbolStyle,
  snap,
  terminalPoint,
  wirePoints,
  type Kind,
} from "./model";
import { coordinate, escapeLatex, exportLatex, nodeNames } from "./export";
import {
  clampCoordinate,
  LIMITS,
  overLimit,
  parseCircuit,
  serialize,
} from "./serialization";
import { examples } from "./examples";
import { commit, endGroup, history, redo, undo } from "./history";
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
    const deleted = deleteSelection(doc, [{ type: "component", id: c.id }]);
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
  it("merges a run of edits to one field into a single undo step", () => {
    const base = examples[0].build();
    const typed = (value: string) => ({
      ...base,
      components: base.components.map((c, i) => (i ? c : { ...c, value })),
    });
    let h = history(base);
    for (const value of ["4", "47", "47 ", "47 k", "47 kΩ"])
      h = commit(h, typed(value), "c:value");
    expect(h.past).toHaveLength(1);
    expect(h.present.components[0].value).toBe("47 kΩ");
    expect(undo(h).present).toEqual(base);
    expect(redo(undo(h)).present.components[0].value).toBe("47 kΩ");
  });
  it("starts a new undo step for another field, after endGroup, or after a plain commit", () => {
    const base = examples[0].build();
    const edit = (patch: Partial<(typeof base.components)[0]>) => ({
      ...base,
      components: base.components.map((c, i) => (i ? c : { ...c, ...patch })),
    });
    let h = commit(history(base), edit({ value: "1" }), "c:value");
    h = commit(h, edit({ value: "1", reference: "R9" }), "c:reference");
    expect(h.past).toHaveLength(2);
    h = endGroup(h);
    h = commit(h, edit({ value: "1", reference: "R99" }), "c:reference");
    expect(h.past).toHaveLength(3);
    h = commit(h, { ...h.present, title: "Moved" });
    h = commit(h, edit({ value: "1", reference: "R999" }), "c:reference");
    expect(h.past).toHaveLength(5);
  });
  it("does not open a group for an edit that changes nothing", () => {
    const base = examples[0].build();
    let h = commit(history(base), base, "c:value");
    expect(h.group).toBeUndefined();
    h = commit(h, { ...base, title: "Changed" }, "c:value");
    expect(undo(h).present).toEqual(base);
  });
  it("keeps the selection only while the selected item exists", () => {
    const doc = examples[0].build();
    const id = doc.components[0].id;
    const selection = [
      { type: "component" as const, id },
      { type: "wire" as const, id: doc.wires[0].id },
    ];
    expect(pruneSelection(doc, selection)).toEqual(selection);
    const deleted = deleteSelection(doc, [{ type: "component", id }]);
    expect(pruneSelection(deleted, selection)).toEqual([selection[1]]);
    expect(pruneSelection(doc, [])).toEqual([]);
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
  it("names the limits the editor keeps drawings within", () => {
    const doc = examples[0].build();
    expect(clampCoordinate(123456.7)).toBe(LIMITS.coordinate);
    expect(clampCoordinate(-2.6)).toBe(-3);
    expect(overLimit(doc)).toBeNull();
    const at = (x: number) => ({ ...doc.junctions[0], id: `j${x}` });
    const full = {
      ...doc,
      junctions: Array.from({ length: LIMITS.items + 1 }, (_, i) => at(i)),
    };
    expect(overLimit(full)).toBe("junctions");
    expect(() =>
      parseCircuit(serialize({ ...doc, title: "x".repeat(LIMITS.text + 1) })),
    ).toThrow();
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
  it("states voltage and current directions and sides explicitly", () => {
    const doc = emptyCircuit();
    const r = makeComponent(doc, "resistor", { x: 8, y: 8 });
    r.voltageLabel = "v";
    r.currentLabel = "i";
    doc.components.push(r);
    // Label above, so the voltage goes below (right of a left-to-right path).
    expect(exportLatex(doc)).toContain("to[R, v_<={v}, i^>={i}, name=R1]");
    r.voltageReversed = true;
    r.currentReversed = true;
    expect(exportLatex(doc)).toContain("to[R, v_>={v}, i<^={i}, name=R1]");
    // A label placed below moves the voltage above.
    r.labelPosition = "below";
    expect(exportLatex(doc)).toContain("to[R, v^>={v}, i<_={i}, name=R1]");
  });
  it("puts a battery's + on its long plate, and a pot's voltage away from the wiper", () => {
    const doc = emptyCircuit();
    const bt = makeComponent(doc, "battery", { x: 8, y: 8 });
    expect(flowLayout(bt).plusAtStart).toBe(false);
    bt.voltageReversed = true;
    expect(flowLayout(bt).plusAtStart).toBe(true);
    const pot = makeComponent(doc, "pot", { x: 8, y: 8 });
    for (const rotation of [0, 90, 180, 270])
      for (const mirrored of [false, true]) {
        Object.assign(pot, { rotation, mirrored });
        const flow = flowLayout(pot);
        expect(flow.voltageSide).toBe(1);
        expect(flow.currentSide).toBe(-1);
        // A mirrored pot runs b to a; + stays on terminal a.
        expect(flow.plusAtStart).toBe(!mirrored);
      }
  });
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
  it("turns a bare % in LaTeX source into a percent sign", () => {
    const doc = emptyCircuit();
    doc.annotations.push({
      id: "a1",
      position: { x: 0, y: 0 },
      text: "Gain 50% $\\pm 5\\%$ \\\\% end",
      labelMode: "latex",
    });
    expect(exportLatex(doc)).toContain("{Gain 50\\% $\\pm 5\\%$ \\\\\\% end};");
  });
  it("keeps line breaks in plain labels and maps common symbols", () => {
    const doc = emptyCircuit();
    doc.annotations.push({
      id: "a1",
      position: { x: 0, y: 0 },
      text: "\nGain ≈ 10\r\nτ = 5 µs\n\n",
      labelMode: "text",
    });
    expect(exportLatex(doc)).toContain(
      "\\node[anchor=west, align=left] at (0,0) {Gain \\ensuremath{\\approx} 10\\\\ \\ensuremath{\\tau} = 5 \\ensuremath{\\mu}s};",
    );
    doc.annotations[0].text = "One line";
    expect(exportLatex(doc)).toContain(
      "\\node[anchor=west] at (0,0) {One line};",
    );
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
          // Every pin without a path end or a rail anchor gets an adapter.
          const def = registry[kind];
          const adapted = def.node
            ? def.rail || def.windings
              ? []
              : def.terminals
            : def.terminals.slice(2);
          // Windings run between their pins' grid points instead.
          for (const t of def.windings ? def.terminals : [])
            expect(code).toContain(coordinate(terminalPoint(c, t.id)));
          for (const t of adapted)
            expect(code).toContain(`${c.reference}.${t.anchor}`);
        }
    },
  );
  it("names nodes after unique plain references and falls back to c<n>", () => {
    const doc = emptyCircuit();
    const add = (kind: Kind, reference: string) => {
      const c = makeComponent(doc, kind, {
        x: doc.components.length * 8,
        y: 0,
      });
      c.reference = reference;
      doc.components.push(c);
      return c;
    };
    const q = add("npn", "Q1"),
      r = add("resistor", "R1"),
      dupA = add("resistor", "R2"),
      dupB = add("resistor", "R2"),
      math = add("resistor", "$R_3$"),
      ground = add("ground", ""),
      taken = add("capacitor", "c5");
    const names = nodeNames(doc);
    expect(names.get(q.id)).toBe("Q1");
    expect(names.get(r.id)).toBe("R1");
    expect(names.get(dupA.id)).toBe("c3");
    expect(names.get(dupB.id)).toBe("c4");
    expect(names.get(math.id)).toBe("c6");
    expect(names.get(ground.id)).toBe("c7");
    expect(names.get(taken.id)).toBe("c5");
    expect(new Set(names.values()).size).toBe(doc.components.length);
    const code = exportLatex(doc);
    expect(code).toContain("(Q1) at");
    expect(code).toContain("(Q1.B)");
    expect(code).toContain("name=R1]");
  });
  it("exports the document's symbol style and keeps american files unchanged", () => {
    const doc = examples[0].build();
    expect(exportLatex(doc)).toContain("[american, voltage dir=RP]");
    const european = withSymbolStyle(doc, "european");
    expect(exportLatex(european)).toContain("[european, voltage dir=RP]");
    expect(parseCircuit(serialize(european)).symbolStyle).toBe("european");
    const back = withSymbolStyle(european, "american");
    expect(serialize(back)).toBe(serialize(doc));
    expect(() =>
      parseCircuit(JSON.stringify({ ...doc, symbolStyle: "british" })),
    ).toThrow("symbol style");
  });
  it("is deterministic, preserves junctions, and exports only a snippet when requested", () => {
    const doc = examples[0].build();
    const code = exportLatex(doc);
    expect(exportLatex(doc)).toBe(code);
    expect(code).not.toContain("documentclass");
    expect(code.match(/\\fill/g)).toHaveLength(connectionDots(doc).length);
  });
});
