import {
  distance,
  pointOnSegment,
  registry,
  samePoint,
  simplify,
  terminalPoint,
  uid,
  wirePoints,
  type Circuit,
  type Component,
  type Point,
} from "./model";

export type InsertionAnalysis =
  | { status: "none" }
  | { status: "blocked"; reason: string }
  | {
      status: "ready";
      wireId: string;
      beforeTerminal: string;
      afterTerminal: string;
      before: Point[];
      after: Point[];
      terminals: [Point, Point];
    };

/** Analyze geometry only: previews must not allocate IDs or change the document. */
export function analyzeInsertion(
  doc: Circuit,
  component: Component,
): InsertionAnalysis {
  const pins = registry[component.kind].terminals;
  if (
    pins.length !== 2 ||
    doc.wires.some((w) =>
      [w.start, w.end].some(
        (e) => e.type === "terminal" && e.componentId === component.id,
      ),
    )
  )
    return { status: "none" };

  const segments = doc.wires.flatMap((w) => {
    const points = wirePoints(doc, w);
    return points.slice(0, -1).map((a, index) => ({
      wire: w,
      points,
      index,
      a,
      b: points[index + 1],
    }));
  });
  const underCenter = segments.filter((s) =>
    pointOnSegment(component.position, s.a, s.b),
  );
  if (!underCenter.length) return { status: "none" };
  const a = terminalPoint(component, pins[0].id);
  const b = terminalPoint(component, pins[1].id);
  const horizontal = a.y === b.y;
  const aligned = underCenter.filter((s) => (s.a.y === s.b.y) === horizontal);
  const blocked = (reason: string): InsertionAnalysis => ({
    status: "blocked",
    reason,
  });
  if (!aligned.length) return blocked("Press R to align.");
  if (doc.junctions.some((j) => pointOnSegment(j.position, a, b)))
    return blocked("Move along the wire: the gap would cover a junction.");
  if (
    doc.components.some(
      (c) =>
        c.id !== component.id &&
        registry[c.kind].terminals.some((t) =>
          pointOnSegment(terminalPoint(c, t.id), a, b),
        ),
    )
  )
    return blocked(
      "Move along the wire: the gap would cover another terminal.",
    );

  const fits = aligned.filter((s) =>
    [a, b].every(
      (p) =>
        pointOnSegment(p, s.a, s.b) && !samePoint(p, s.a) && !samePoint(p, s.b),
    ),
  );
  if (!fits.length)
    return blocked(
      "Move along the wire: leave space on both sides, clear of bends and ends.",
    );
  if (fits.length !== 1)
    return blocked("Overlapping wires: choose a single wire segment.");
  const selected = fits[0];
  for (const s of segments) {
    if (s === selected) continue;
    const collinear = horizontal
      ? s.a.y === a.y && s.b.y === a.y
      : s.a.x === a.x && s.b.x === a.x;
    const axis = (p: Point) => (horizontal ? p.x : p.y);
    if (
      collinear &&
      Math.max(Math.min(axis(a), axis(b)), Math.min(axis(s.a), axis(s.b))) <
        Math.min(Math.max(axis(a), axis(b)), Math.max(axis(s.a), axis(s.b)))
    )
      return blocked("Overlapping wires: choose a single wire segment.");
    // An independent crossing can pass through the gap, but an endpoint or
    // bend there would lose its intended attachment or become ambiguous.
    if ([s.a, s.b].some((p) => pointOnSegment(p, a, b)))
      return blocked(
        "Move along the wire: the gap would cover a wire end or bend.",
      );
  }
  const forward = distance(selected.a, a) < distance(selected.a, b);
  const beforePoint = forward ? a : b,
    afterPoint = forward ? b : a;
  return {
    status: "ready",
    wireId: selected.wire.id,
    beforeTerminal: pins[forward ? 0 : 1].id,
    afterTerminal: pins[forward ? 1 : 0].id,
    before: simplify([
      ...selected.points.slice(0, selected.index + 1),
      beforePoint,
    ]),
    after: simplify([afterPoint, ...selected.points.slice(selected.index + 1)]),
    terminals: [a, b],
  };
}

/** Add/update a component and optionally insert it, as one undoable document. */
export function placeComponent(
  doc: Circuit,
  component: Component,
  newWireId: () => string = uid,
): { doc: Circuit; insertion: InsertionAnalysis } {
  const insertion = analyzeInsertion(doc, component);
  if (insertion.status === "blocked") return { doc, insertion };
  const components = doc.components.some((c) => c.id === component.id)
    ? doc.components.map((c) => (c.id === component.id ? component : c))
    : [...doc.components, component];
  if (insertion.status === "none")
    return { doc: { ...doc, components }, insertion };
  const wires = doc.wires.flatMap((w) =>
    w.id !== insertion.wireId
      ? [w]
      : [
          {
            ...w,
            end: {
              type: "terminal" as const,
              componentId: component.id,
              terminal: insertion.beforeTerminal,
            },
            bends: insertion.before.slice(1, -1),
          },
          {
            ...w,
            id: newWireId(),
            start: {
              type: "terminal" as const,
              componentId: component.id,
              terminal: insertion.afterTerminal,
            },
            bends: insertion.after.slice(1, -1),
          },
        ],
  );
  return { doc: { ...doc, components, wires }, insertion };
}
