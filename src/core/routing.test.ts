import { describe, expect, it } from "vitest";
import {
  addWire,
  componentBounds,
  emptyCircuit,
  makeComponent,
  orthogonal,
  registry,
  terminalPoint,
  type Circuit,
  type Kind,
  type Point,
} from "./model";
import { crossesParts, findRoute, routeAround } from "./routing";

function place(doc: Circuit, kind: Kind, x: number, y: number, rotation = 0) {
  const c = { ...makeComponent(doc, kind, { x, y }), rotation };
  doc.components.push(c);
  return c;
}
/** Each segment is horizontal or vertical, and consecutive points differ. */
const isOrthogonal = (points: Point[]) =>
  points.every(
    (p, i) =>
      i === 0 || (p.x === points[i - 1].x) !== (p.y === points[i - 1].y),
  );

describe("wire routing", () => {
  it("searches far-apart ends without allocating for the whole area", () => {
    const doc = emptyCircuit();
    // A part right beside the start, so the plain L crosses it.
    place(doc, "resistor", 4, 0);
    const from = { x: 0, y: 0 },
      to = { x: 60_000, y: 40_000 };
    const started = performance.now();
    const route = routeAround(doc, from, to);
    expect(performance.now() - started).toBeLessThan(1000);
    expect(route[0]).toEqual(from);
    expect(route.at(-1)).toEqual(to);
  });
  it("keeps the plain L when it is clear of parts", () => {
    const doc = emptyCircuit();
    place(doc, "resistor", 20, 20);
    const from = { x: 0, y: 0 },
      to = { x: 6, y: 4 };
    expect(routeAround(doc, from, to, true)).toEqual(
      orthogonal([from, to], true),
    );
    expect(routeAround(doc, from, to, false)).toEqual(
      orthogonal([from, to], false),
    );
  });
  it("goes around a part in the way, with few bends", () => {
    const doc = emptyCircuit();
    place(doc, "resistor", 10, 5);
    const from = { x: 2, y: 5 },
      to = { x: 18, y: 5 };
    expect(crossesParts(doc, [from, to])).toBe(true);
    const route = routeAround(doc, from, to);
    expect(route[0]).toEqual(from);
    expect(route.at(-1)).toEqual(to);
    expect(isOrthogonal(route)).toBe(true);
    expect(crossesParts(doc, route)).toBe(false);
    // Straight up or down one grid line clear of the body, across, and back
    // down to the end: two bends.
    expect(route).toHaveLength(4);
    expect(route[1].x).toBe(from.x);
    expect(Math.abs(route[1].y - 5)).toBe(1);
  });
  it("squeezes through a gap rather than going around both parts", () => {
    const doc = emptyCircuit();
    // Two vertical resistors, bodies from y 1 to 7 and 9 to 15 at x = 10.
    place(doc, "resistor", 10, 4, 90);
    place(doc, "resistor", 10, 12, 90);
    const route = routeAround(doc, { x: 4, y: 6 }, { x: 16, y: 10 });
    expect(crossesParts(doc, route)).toBe(false);
    // It passes x = 10 on the free line y = 8, between the two bodies.
    const across = route.findIndex(
      (p, i) => i && route[i - 1].x < 10 && p.x > 10,
    );
    expect(route[across].y).toBe(8);
  });
  it("reaches a terminal on the far side of its part and connects", () => {
    const doc = emptyCircuit();
    const r = place(doc, "resistor", 10, 5);
    const a = terminalPoint(r, "a"); // (7, 5), on the body's left end
    const route = routeAround(doc, { x: 16, y: 5 }, a);
    expect(route[0]).toEqual({ x: 16, y: 5 });
    expect(route.at(-1)).toEqual(a);
    expect(isOrthogonal(route)).toBe(true);
    expect(crossesParts(doc, route)).toBe(false);
    // The finished wire connects to the terminal.
    const wired = addWire(doc, route);
    expect(wired.wires[0].end).toEqual({
      type: "terminal",
      componentId: r.id,
      terminal: "a",
    });
  });
  it("never passes through another part's terminal or a junction", () => {
    const doc = emptyCircuit();
    place(doc, "resistor", 10, 5);
    // A capacitor whose left terminal (12, 8) sits on the line below the
    // resistor that a route would otherwise take.
    const cap = place(doc, "capacitor", 15, 8);
    const route = routeAround(doc, { x: 2, y: 5 }, { x: 18, y: 5 });
    const pin = terminalPoint(cap, "a");
    const passes = route.some((p, i) => {
      if (!i) return false;
      const q = route[i - 1];
      return (
        (p.y === q.y &&
          p.y === pin.y &&
          Math.min(p.x, q.x) <= pin.x &&
          pin.x <= Math.max(p.x, q.x)) ||
        (p.x === q.x &&
          p.x === pin.x &&
          Math.min(p.y, q.y) <= pin.y &&
          pin.y <= Math.max(p.y, q.y))
      );
    });
    expect(passes).toBe(false);
    expect(crossesParts(doc, route)).toBe(false);
  });
  it("falls back to the plain L when no route exists", () => {
    const doc = emptyCircuit();
    // The end lies inside an op-amp's body, which no route can reach.
    place(doc, "opamp", 10, 5);
    const from = { x: 0, y: 5 },
      to = { x: 10, y: 5 };
    expect(findRoute(doc, from, to)).toBeNull();
    expect(routeAround(doc, from, to)).toEqual(orthogonal([from, to]));
  });
  it.each(Object.keys(registry) as Kind[])(
    "%s keeps every terminal on or outside its body",
    (kind) => {
      for (const rotation of [0, 90, 180, 270])
        for (const mirrored of [false, true]) {
          const c = {
            ...makeComponent(emptyCircuit(), kind, { x: 10, y: 10 }),
            rotation,
            mirrored,
          };
          const b = componentBounds(c);
          for (const t of registry[kind].terminals) {
            const p = terminalPoint(c, t.id);
            const inside =
              b.min.x < p.x && p.x < b.max.x && b.min.y < p.y && p.y < b.max.y;
            expect(inside, `${kind} ${t.id}`).toBe(false);
          }
        }
    },
  );
});
