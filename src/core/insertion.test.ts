import { describe, expect, it } from "vitest";
import { analyzeInsertion, placeComponent } from "./insertion";
import {
  addJunction,
  addWire,
  deleteSelection,
  emptyCircuit,
  makeComponent,
  moveComponent,
  pointOnSegment,
  registry,
  resolveEndpoint,
  terminalPoint,
  wirePoints,
  type Circuit,
  type Kind,
  type Point,
  type Wire,
} from "./model";
import { commit, history, redo, undo } from "./history";
import { parseCircuit, serialize } from "./serialization";
import { exportLatex } from "./export";

function wire(points: Point[], id = "original"): Wire {
  return {
    id,
    start: { type: "point", point: points[0] },
    end: { type: "point", point: points.at(-1)! },
    bends: points.slice(1, -1),
  };
}
function straight(vertical = false, reversed = false): Circuit {
  const points = vertical
    ? [
        { x: 10, y: 0 },
        { x: 10, y: 20 },
      ]
    : [
        { x: 0, y: 10 },
        { x: 20, y: 10 },
      ];
  return {
    ...emptyCircuit(),
    wires: [wire(reversed ? points.reverse() : points)],
  };
}
const center = { x: 10, y: 10 };
const kinds = (Object.keys(registry) as Kind[]).filter(
  (k) => registry[k].terminals.length === 2,
);

describe("inserting a component into a wire", () => {
  for (const kind of kinds)
    for (const rotation of [0, 90, 180, 270])
      for (const mirrored of [false, true]) {
        it(`${kind}, ${rotation} degrees, mirror=${mirrored}: connects named pins with no bypass`, () => {
          // Reverse half the paths so terminal polarity cannot depend on wire order.
          const doc = straight(rotation % 180 !== 0, mirrored);
          const c = { ...makeComponent(doc, kind, center), rotation, mirrored };
          const snapshot = serialize(doc);
          const result = placeComponent(doc, c, () => "second");
          expect(result.insertion.status).toBe("ready");
          expect(serialize(doc)).toBe(snapshot);
          expect(result.doc.components).toEqual([c]);
          expect(result.doc.wires.map((w) => w.id)).toEqual([
            "original",
            "second",
          ]);
          expect(result.doc.wires[0].start).toEqual(doc.wires[0].start);
          expect(result.doc.wires[1].end).toEqual(doc.wires[0].end);
          const inner = [result.doc.wires[0].end, result.doc.wires[1].start];
          expect(
            inner.map((e) => e.type === "terminal" && e.terminal).sort(),
          ).toEqual(["a", "b"]);
          for (const e of inner) {
            expect(e.type).toBe("terminal");
            if (e.type === "terminal")
              expect(resolveEndpoint(result.doc, e)).toEqual(
                terminalPoint(c, e.terminal),
              );
          }
          for (const w of result.doc.wires) {
            const points = wirePoints(result.doc, w);
            expect(
              points
                .slice(1)
                .some((p, i) => pointOnSegment(center, points[i], p)),
            ).toBe(false);
          }
          expect(parseCircuit(serialize(result.doc))).toEqual(result.doc);
          const code = exportLatex(result.doc);
          expect(code).toContain(`to[${registry[kind].tikz}`);
          expect(code.match(/\\draw /g)).toHaveLength(3);
        });
      }

  it("preserves bends and terminal/junction endpoints outside the gap", () => {
    let doc = emptyCircuit();
    const source = makeComponent(doc, "vdc", { x: -3, y: 0 });
    doc.components.push(source);
    doc.junctions.push({ id: "far", position: { x: 20, y: 20 } });
    doc = addWire(doc, [
      { x: 0, y: 0 },
      { x: 0, y: 10 },
      { x: 20, y: 10 },
      { x: 20, y: 20 },
    ]);
    const original = doc.wires[0];
    const c = makeComponent(doc, "resistor", center);
    const result = placeComponent(doc, c).doc;
    expect(result.wires[0].start).toEqual(original.start);
    expect(result.wires[1].end).toEqual(original.end);
    expect(result.wires[0].bends).toEqual([{ x: 0, y: 10 }]);
    expect(result.wires[1].bends).toEqual([{ x: 20, y: 10 }]);
    expect(result.junctions).toEqual(doc.junctions);
    expect(wirePoints(result, result.wires[0])).toEqual([
      { x: 0, y: 0 },
      { x: 0, y: 10 },
      { x: 7, y: 10 },
    ]);
  });

  it("leaves a crossing independent and splits only the aligned wire", () => {
    const doc = straight();
    const crossing = wire(
      [
        { x: 10, y: 0 },
        { x: 10, y: 20 },
      ],
      "crossing",
    );
    doc.wires.push(crossing);
    const result = placeComponent(
      doc,
      makeComponent(doc, "resistor", center),
    ).doc;
    expect(result.wires).toHaveLength(3);
    expect(result.wires.find((w) => w.id === "crossing")).toBe(crossing);
    expect(result.junctions).toHaveLength(0);
    expect(exportLatex(result)).not.toContain("\\fill");
  });

  it("supports moving an unconnected component without duplicating it, in one undo step", () => {
    const doc = straight();
    const c = makeComponent(doc, "resistor", { x: 10, y: 5 });
    doc.components.push(c);
    const inserted = placeComponent(doc, { ...c, position: center }).doc;
    const h = commit(history(doc), inserted);
    expect(inserted.components).toHaveLength(1);
    expect(undo(h).present).toEqual(doc);
    expect(redo(undo(h)).present).toEqual(inserted);
    const moved = moveComponent(inserted, c.id, {
      position: { x: 12, y: 13 },
      rotation: 90,
    });
    expect(analyzeInsertion(moved, moved.components[0]).status).toBe("none");
    for (const e of [moved.wires[0].end, moved.wires[1].start]) {
      expect(e.type).toBe("terminal");
      if (e.type === "terminal")
        expect(resolveEndpoint(moved, e)).toEqual(
          terminalPoint(moved.components[0], e.terminal),
        );
    }
    const removed = deleteSelection(inserted, [
      { type: "component", id: c.id },
    ]);
    expect(removed.wires[0].end).toEqual({
      type: "point",
      point: { x: 7, y: 10 },
    });
    expect(removed.wires[1].start).toEqual({
      type: "point",
      point: { x: 13, y: 10 },
    });
  });

  it("keeps ordinary placement and unsupported symbols unchanged", () => {
    const doc = straight();
    for (const kind of [
      "resistor",
      "ground",
      "npn",
      "pnp",
      "nmos",
      "pmos",
      "opamp",
    ] as Kind[]) {
      const c = makeComponent(
        doc,
        kind,
        kind === "resistor" ? { x: 10, y: 5 } : center,
      );
      const result = placeComponent(doc, c);
      expect(result.insertion.status).toBe("none");
      expect(result.doc.wires).toBe(doc.wires);
      expect(result.doc.components).toEqual([c]);
    }
  });

  it("blocks misalignment, insufficient room, bends, junctions, terminals and overlapping wires without mutation", () => {
    const cases: [Circuit, Point, number, RegExp][] = [];
    cases.push([straight(true), center, 0, /Press R/]);
    cases.push([straight(), { x: 3, y: 10 }, 0, /space/]);
    cases.push([
      {
        ...emptyCircuit(),
        wires: [
          wire([
            { x: 0, y: 10 },
            { x: 12, y: 10 },
            { x: 12, y: 20 },
          ]),
        ],
      },
      center,
      0,
      /bends/,
    ]);
    cases.push([addJunction(straight(), center).doc, center, 0, /junction/]);
    cases.push([
      addJunction(straight(), { x: 7, y: 10 }).doc,
      center,
      0,
      /junction/,
    ]);
    const terminalDoc = straight();
    terminalDoc.components.push(
      makeComponent(terminalDoc, "ground", { x: 12, y: 10 }),
    );
    cases.push([terminalDoc, center, 0, /terminal/]);
    const duplicate = straight();
    duplicate.wires.push({ ...duplicate.wires[0], id: "duplicate" });
    cases.push([duplicate, center, 0, /Overlapping/]);
    const partialOverlap = straight();
    partialOverlap.wires.push(
      wire(
        [
          { x: 12, y: 10 },
          { x: 18, y: 10 },
        ],
        "overlap",
      ),
    );
    cases.push([partialOverlap, center, 0, /Overlapping/]);
    const freeEnd = straight();
    freeEnd.wires.push(
      wire(
        [
          { x: 12, y: 0 },
          { x: 12, y: 10 },
        ],
        "end",
      ),
    );
    cases.push([freeEnd, center, 0, /wire end/]);
    const crossingBend = straight();
    crossingBend.wires.push(
      wire(
        [
          { x: 12, y: 0 },
          { x: 12, y: 10 },
          { x: 18, y: 10 },
        ],
        "bend",
      ),
    );
    cases.push([crossingBend, center, 0, /bend/]);
    for (const [doc, position, rotation, reason] of cases) {
      const snapshot = serialize(doc);
      const result = placeComponent(doc, {
        ...makeComponent(doc, "resistor", position),
        rotation,
      });
      expect(result.insertion).toMatchObject({
        status: "blocked",
        reason: expect.stringMatching(reason),
      });
      expect(result.doc).toBe(doc);
      expect(serialize(doc)).toBe(snapshot);
    }
  });
});
