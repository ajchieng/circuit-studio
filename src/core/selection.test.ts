import { describe, expect, it } from "vitest";
import {
  extractFragment,
  parseFragment,
  pasteFragment,
  serializeFragment,
} from "./clipboard";
import {
  addWire,
  allItems,
  deleteSelection,
  emptyCircuit,
  itemsInside,
  makeComponent,
  moveItems,
  moveWireSegment,
  registry,
  resolveEndpoint,
  terminalPoint,
  wirePoints,
  type Circuit,
  type Point,
  type Selection,
} from "./model";
import { parseCircuit, serialize } from "./serialization";

/** R1 —wire— R2 —wire— R3, with the second wire bent. */
function chain() {
  let doc = emptyCircuit();
  const place = (x: number, y: number) => {
    const c = makeComponent(doc, "resistor", { x, y });
    doc = { ...doc, components: [...doc.components, c] };
    return c;
  };
  const r1 = place(0, 0),
    r2 = place(10, 0),
    r3 = place(20, 10);
  doc = addWire(doc, [terminalPoint(r1, "b"), terminalPoint(r2, "a")]);
  doc = addWire(doc, [terminalPoint(r2, "b"), terminalPoint(r3, "a")]);
  const [inner, outer] = doc.wires;
  return { doc, r1, r2, r3, inner, outer };
}
const pick = (...items: [Selection[0]["type"], string][]): Selection =>
  items.map(([type, id]) => ({ type, id }));
const orthogonalPath = (points: Point[]) =>
  points.slice(1).every((p, i) => p.x === points[i].x || p.y === points[i].y);
function attached(doc: Circuit) {
  for (const w of doc.wires) {
    const pts = wirePoints(doc, w);
    expect(pts[0]).toEqual(resolveEndpoint(doc, w.start));
    expect(pts.at(-1)).toEqual(resolveEndpoint(doc, w.end));
    expect(orthogonalPath(pts)).toBe(true);
  }
}

describe("moving several items", () => {
  it("moves wires between moved parts whole and reroutes wires leaving them", () => {
    const { doc, r1, r2, r3, inner, outer } = chain();
    expect(inner.start.type).toBe("terminal");
    const moved = moveItems(
      doc,
      pick(["component", r1.id], ["component", r2.id], ["wire", inner.id]),
      { x: 0, y: 5 },
    );
    expect(moved.components.map((c) => c.position)).toEqual([
      { x: 0, y: 5 },
      { x: 10, y: 5 },
      r3.position,
    ]);
    const before = wirePoints(doc, inner),
      after = wirePoints(moved, moved.wires[0]);
    expect(after).toEqual(before.map((p) => ({ x: p.x, y: p.y + 5 })));
    // The wire to R3 keeps both terminal ends.
    expect(moved.wires[1].start).toEqual(outer.start);
    expect(moved.wires[1].end).toEqual(outer.end);
    attached(moved);
  });
  it("moves only the middle of a selected wire whose ends stay put", () => {
    const { doc, outer } = chain();
    const moved = moveItems(doc, pick(["wire", outer.id]), { x: 2, y: 0 });
    const w = moved.wires[1];
    expect(w.start).toEqual(outer.start);
    expect(w.end).toEqual(outer.end);
    attached(moved);
  });
  it("moves free wire ends and labels with the selection", () => {
    let doc = addWire(emptyCircuit(), [
      { x: 0, y: 0 },
      { x: 10, y: 0 },
    ]);
    doc = {
      ...doc,
      annotations: [
        { id: "a", text: "x", position: { x: 1, y: 1 }, labelMode: "text" },
      ],
    };
    const moved = moveItems(doc, allItems(doc), { x: -3, y: 4 });
    expect(wirePoints(moved, moved.wires[0])).toEqual([
      { x: -3, y: 4 },
      { x: 7, y: 4 },
    ]);
    expect(moved.annotations[0].position).toEqual({ x: -2, y: 5 });
  });
  it("ignores a zero move", () => {
    const { doc } = chain();
    expect(moveItems(doc, allItems(doc), { x: 0, y: 0 })).toBe(doc);
  });
});

describe("dragging a wire segment", () => {
  const z = () =>
    addWire(emptyCircuit(), [
      { x: 0, y: 0 },
      { x: 5, y: 0 },
      { x: 5, y: 10 },
      { x: 10, y: 10 },
    ]);
  it("slides an inner segment with both of its bends", () => {
    const doc = z();
    const moved = moveWireSegment(doc, doc.wires[0].id, 1, 2);
    expect(wirePoints(moved, moved.wires[0])).toEqual([
      { x: 0, y: 0 },
      { x: 7, y: 0 },
      { x: 7, y: 10 },
      { x: 10, y: 10 },
    ]);
  });
  it("adds a jog so an end segment stays attached", () => {
    const doc = z();
    const moved = moveWireSegment(doc, doc.wires[0].id, 0, 3);
    const pts = wirePoints(moved, moved.wires[0]);
    expect(pts[0]).toEqual({ x: 0, y: 0 });
    expect(pts.at(-1)).toEqual({ x: 10, y: 10 });
    expect(pts).toContainEqual({ x: 0, y: 3 });
    expect(orthogonalPath(pts)).toBe(true);
  });
  it("keeps terminal ends attached when the last segment moves", () => {
    const { doc, outer } = chain();
    const last = wirePoints(doc, outer).length - 2;
    const moved = moveWireSegment(doc, outer.id, last, -2);
    expect(moved.wires[1].end).toEqual(outer.end);
    attached(moved);
  });
});

describe("box selection and multi-delete", () => {
  it("draws every part's terminals inside its body outline", () => {
    for (const def of Object.values(registry)) {
      const b = def.body;
      for (const t of def.terminals) {
        expect(t.position.x).toBeGreaterThanOrEqual(b.x);
        expect(t.position.x).toBeLessThanOrEqual(b.x + b.width);
        expect(t.position.y).toBeGreaterThanOrEqual(b.y);
        expect(t.position.y).toBeLessThanOrEqual(b.y + b.height);
      }
    }
  });
  it("needs the whole drawn part, rotated, inside the box", () => {
    const { doc, r1 } = chain();
    const turned = {
      ...doc,
      components: [{ ...r1, rotation: 90 }],
      wires: [],
    };
    // Turned upright, R1 spans y -3..3 and x -0.6..0.6.
    expect(itemsInside(turned, { x: -1, y: -3 }, { x: 1, y: 3 })).toHaveLength(
      1,
    );
    expect(itemsInside(turned, { x: -1, y: -2 }, { x: 1, y: 3 })).toHaveLength(
      0,
    );
  });
  it("selects only items lying entirely inside the box", () => {
    const { doc, r1, r2, inner } = chain();
    const items = itemsInside(doc, { x: -5, y: -3 }, { x: 14, y: 3 });
    expect(items).toEqual(
      pick(["component", r1.id], ["component", r2.id], ["wire", inner.id]),
    );
  });
  it("deletes parts and their wires together in one step", () => {
    const { doc, r1, r2, r3, inner, outer } = chain();
    const out = deleteSelection(
      doc,
      pick(["component", r2.id], ["wire", inner.id], ["component", r1.id]),
    );
    expect(out.components.map((c) => c.id)).toEqual([r3.id]);
    // The wire to R3 now has a free end where R2 was.
    expect(out.wires).toHaveLength(1);
    expect(out.wires[0].id).toBe(outer.id);
    expect(out.wires[0].start).toEqual({
      type: "point",
      point: terminalPoint(r2, "b"),
    });
    expect(() => parseCircuit(serialize(out))).not.toThrow();
  });
});

describe("clipboard", () => {
  it("copies wires between copied parts and frees ends outside the copy", () => {
    const { doc, r1, r2, r3, inner, outer } = chain();
    const fragment = extractFragment(
      doc,
      pick(["component", r1.id], ["component", r2.id], ["wire", outer.id]),
    )!;
    // The inner wire comes along because both its parts are copied.
    expect(fragment.wires.map((w) => w.id)).toEqual([inner.id, outer.id]);
    expect(fragment.wires[1].end).toEqual({
      type: "point",
      point: terminalPoint(r3, "a"),
    });
    expect(fragment.wires[1].start).toEqual(outer.start);
  });
  it("leaves out wires that only touch the copy", () => {
    const { doc, r3 } = chain();
    const fragment = extractFragment(doc, pick(["component", r3.id]))!;
    expect(fragment.components).toHaveLength(1);
    expect(fragment.wires).toHaveLength(0);
    expect(extractFragment(doc, [])).toBeNull();
  });
  it("pastes with new IDs, the next free references, and an offset", () => {
    const base = chain();
    const doc = {
      ...base.doc,
      components: base.doc.components.map((c) =>
        c.id === base.r2.id ? { ...c, reference: "Rload" } : c,
      ),
    };
    const text = serializeFragment(
      extractFragment(doc, allItems(doc).slice(0, 4))!,
    );
    const fragment = parseFragment(text)!;
    expect(fragment).not.toBeNull();
    const { doc: out, selection } = pasteFragment(doc, fragment, {
      x: 2,
      y: 2,
    });
    expect(out.components).toHaveLength(6);
    expect(out.wires).toHaveLength(4);
    expect(selection).toHaveLength(5);
    const pasted = out.components.slice(3);
    expect(pasted.map((c) => c.reference)).toEqual(["R2", "Rload", "R4"]);
    expect(pasted[0].position).toEqual({ x: 2, y: 2 });
    const ids = new Set([...doc.components, ...doc.wires].map((x) => x.id));
    for (const item of selection) expect(ids.has(item.id)).toBe(false);
    // Pasted wires attach to the pasted parts, not the originals.
    const w = out.wires[2];
    expect(w.start.type === "terminal" && w.start.componentId).toBe(
      pasted[0].id,
    );
    attached(out);
    expect(() => parseCircuit(serialize(out))).not.toThrow();
  });
  it("rejects text that is not a valid fragment", () => {
    const { doc } = chain();
    const good = JSON.parse(
      serializeFragment(extractFragment(doc, allItems(doc))!),
    );
    expect(parseFragment("hello")).toBeNull();
    expect(parseFragment("{}")).toBeNull();
    expect(parseFragment(serialize(doc))).toBeNull();
    expect(
      parseFragment(JSON.stringify({ ...good, circuitStudioClipboard: 2 })),
    ).toBeNull();
    expect(
      parseFragment(
        JSON.stringify({
          ...good,
          components: [{ ...good.components[0], kind: "flux-capacitor" }],
        }),
      ),
    ).toBeNull();
    // A wire that refers to a part missing from the fragment.
    expect(
      parseFragment(JSON.stringify({ ...good, components: [] })),
    ).toBeNull();
  });
});
