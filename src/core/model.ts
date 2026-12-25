export type Point = { x: number; y: number };
export type Kind =
  | "resistor"
  | "capacitor"
  | "inductor"
  | "vdc"
  | "vac"
  | "current"
  | "ground"
  | "diode"
  | "zener"
  | "led"
  | "npn"
  | "pnp"
  | "nmos"
  | "pmos"
  | "opamp";
export type LabelMode = "text" | "latex";
export type SymbolStyle = "american" | "european";
export type Component = {
  id: string;
  kind: Kind;
  position: Point;
  rotation: number;
  mirrored: boolean;
  reference: string;
  value: string;
  labelMode: LabelMode;
  labelPosition?: "auto" | "above" | "below" | "left" | "right";
};
export type Endpoint =
  | { type: "point"; point: Point }
  | { type: "terminal"; componentId: string; terminal: string }
  | { type: "junction"; junctionId: string };
export type Wire = {
  id: string;
  start: Endpoint;
  end: Endpoint;
  bends: Point[];
};
export type Junction = { id: string; position: Point };
export type Annotation = {
  id: string;
  position: Point;
  text: string;
  labelMode: LabelMode;
};
export type Circuit = {
  version: 1;
  title: string;
  /** CircuiTikZ symbol style; absent means american. */
  symbolStyle?: SymbolStyle;
  components: Component[];
  wires: Wire[];
  junctions: Junction[];
  annotations: Annotation[];
};
export type ItemType = "component" | "wire" | "junction" | "annotation";
export type SelectionItem = { type: ItemType; id: string };
/** Selected items in selection order; empty when nothing is selected. */
export type Selection = SelectionItem[];
export type Rect = { x: number; y: number; width: number; height: number };
export type Terminal = {
  id: string;
  position: Point;
  anchor: string;
  direction: Point;
};
export type Definition = {
  name: string;
  group: string;
  prefix: string;
  value: string;
  tikz: string;
  node?: boolean;
  terminals: Terminal[];
  /**
   * The drawn symbol's extent in local grid units, leads included, in either
   * symbol style. Selection boxes must contain it to select the part.
   */
  body: Rect;
};
const rect = (x: number, y: number, width: number, height: number): Rect => ({
  x,
  y,
  width,
  height,
});
const bipolar = (): Terminal[] => [
  {
    id: "a",
    position: { x: -3, y: 0 },
    anchor: "left",
    direction: { x: -1, y: 0 },
  },
  {
    id: "b",
    position: { x: 3, y: 0 },
    anchor: "right",
    direction: { x: 1, y: 0 },
  },
];
const transistor = (fet: boolean): Terminal[] => [
  {
    id: fet ? "G" : "B",
    position: { x: -3, y: 0 },
    anchor: fet ? "G" : "B",
    direction: { x: -1, y: 0 },
  },
  {
    id: fet ? "D" : "C",
    position: { x: 2, y: -3 },
    anchor: fet ? "D" : "C",
    direction: { x: 0, y: -1 },
  },
  {
    id: fet ? "S" : "E",
    position: { x: 2, y: 3 },
    anchor: fet ? "S" : "E",
    direction: { x: 0, y: 1 },
  },
];
export const registry: Record<Kind, Definition> = {
  resistor: {
    name: "Resistor",
    group: "Passives",
    prefix: "R",
    value: "1 kΩ",
    tikz: "R",
    body: rect(-3, -0.6, 6, 1.2),
    terminals: bipolar(),
  },
  capacitor: {
    name: "Capacitor",
    group: "Passives",
    prefix: "C",
    value: "100 nF",
    tikz: "C",
    body: rect(-3, -1.2, 6, 2.4),
    terminals: bipolar(),
  },
  inductor: {
    name: "Inductor",
    group: "Passives",
    prefix: "L",
    value: "1 mH",
    tikz: "L",
    body: rect(-3, -1.1, 6, 1.55),
    terminals: bipolar(),
  },
  vdc: {
    name: "DC voltage",
    group: "Sources",
    prefix: "V",
    value: "5 V",
    tikz: "V",
    body: rect(-3, -1.4, 6, 2.8),
    terminals: bipolar(),
  },
  vac: {
    name: "AC voltage",
    group: "Sources",
    prefix: "V",
    value: "1 V",
    tikz: "sV",
    body: rect(-3, -1.4, 6, 2.8),
    terminals: bipolar(),
  },
  current: {
    name: "Current source",
    group: "Sources",
    prefix: "I",
    value: "1 mA",
    tikz: "I",
    body: rect(-3, -1.4, 6, 2.8),
    terminals: bipolar(),
  },
  ground: {
    name: "Ground",
    group: "Sources",
    prefix: "",
    value: "",
    tikz: "ground",
    node: true,
    body: rect(-1.1, 0, 2.2, 1.8),
    terminals: [
      {
        id: "g",
        position: { x: 0, y: 0 },
        anchor: "center",
        direction: { x: 0, y: -1 },
      },
    ],
  },
  diode: {
    name: "Diode",
    group: "Semiconductors",
    prefix: "D",
    value: "",
    tikz: "D",
    body: rect(-3, -1.1, 6, 2.2),
    terminals: bipolar(),
  },
  zener: {
    name: "Zener diode",
    group: "Semiconductors",
    prefix: "D",
    value: "",
    tikz: "zD",
    body: rect(-3, -1.1, 6, 2.2),
    terminals: bipolar(),
  },
  led: {
    name: "LED",
    group: "Semiconductors",
    prefix: "D",
    value: "",
    tikz: "leD",
    body: rect(-3, -2.5, 6, 3.6),
    terminals: bipolar(),
  },
  npn: {
    name: "NPN transistor",
    group: "Semiconductors",
    prefix: "Q",
    value: "",
    tikz: "npn",
    node: true,
    body: rect(-3, -3, 5, 6),
    terminals: transistor(false),
  },
  pnp: {
    name: "PNP transistor",
    group: "Semiconductors",
    prefix: "Q",
    value: "",
    tikz: "pnp",
    node: true,
    body: rect(-3, -3, 5, 6),
    terminals: transistor(false),
  },
  nmos: {
    name: "N-channel MOSFET",
    group: "Semiconductors",
    prefix: "M",
    value: "",
    tikz: "nmos",
    node: true,
    body: rect(-3, -3, 5, 6),
    terminals: transistor(true),
  },
  pmos: {
    name: "P-channel MOSFET",
    group: "Semiconductors",
    prefix: "M",
    value: "",
    tikz: "pmos",
    node: true,
    body: rect(-3, -3, 5, 6),
    terminals: transistor(true),
  },
  opamp: {
    name: "Op-amp",
    group: "Amplifiers",
    prefix: "U",
    value: "",
    tikz: "op amp",
    node: true,
    body: rect(-4, -3, 8, 6),
    terminals: [
      {
        id: "plus",
        position: { x: -4, y: 2 },
        anchor: "+",
        direction: { x: -1, y: 0 },
      },
      {
        id: "minus",
        position: { x: -4, y: -2 },
        anchor: "-",
        direction: { x: -1, y: 0 },
      },
      {
        id: "out",
        position: { x: 4, y: 0 },
        anchor: "out",
        direction: { x: 1, y: 0 },
      },
      {
        id: "vplus",
        position: { x: 0, y: -3 },
        anchor: "up",
        direction: { x: 0, y: -1 },
      },
      {
        id: "vminus",
        position: { x: 0, y: 3 },
        anchor: "down",
        direction: { x: 0, y: 1 },
      },
    ],
  },
};
export const GRID = 20;
export const uid = () => crypto.randomUUID();
export const emptyCircuit = (): Circuit => ({
  version: 1,
  title: "Untitled circuit",
  components: [],
  wires: [],
  junctions: [],
  annotations: [],
});
export const samePoint = (a: Point, b: Point) =>
  Math.abs(a.x - b.x) < 1e-7 && Math.abs(a.y - b.y) < 1e-7;
export const snap = (p: Point): Point => ({
  x: Math.round(p.x),
  y: Math.round(p.y),
});
export const distance = (a: Point, b: Point) =>
  Math.hypot(a.x - b.x, a.y - b.y);
export function transform(
  p: Point,
  c: Pick<Component, "position" | "rotation" | "mirrored">,
): Point {
  const angle = (c.rotation * Math.PI) / 180;
  const x = p.x * (c.mirrored ? -1 : 1);
  return {
    x:
      c.position.x +
      Math.round((x * Math.cos(angle) - p.y * Math.sin(angle)) * 1e8) / 1e8,
    y:
      c.position.y +
      Math.round((x * Math.sin(angle) + p.y * Math.cos(angle)) * 1e8) / 1e8,
  };
}
export function terminalPoint(c: Component, terminal: string): Point {
  const t = registry[c.kind].terminals.find((t) => t.id === terminal);
  if (!t)
    throw new Error(`Unknown terminal ${terminal} on ${c.reference || c.kind}`);
  return transform(t.position, c);
}
export function resolveEndpoint(doc: Circuit, end: Endpoint): Point {
  if (end.type === "point") return end.point;
  if (end.type === "junction") {
    const j = doc.junctions.find((j) => j.id === end.junctionId);
    if (!j) throw new Error("Wire refers to a missing junction.");
    return j.position;
  }
  const c = doc.components.find((c) => c.id === end.componentId);
  if (!c) throw new Error("Wire refers to a missing component.");
  return terminalPoint(c, end.terminal);
}
export function simplify(points: Point[]): Point[] {
  const result: Point[] = [];
  for (const p of points) {
    if (result.length && samePoint(result[result.length - 1], p)) continue;
    while (result.length > 1) {
      const a = result[result.length - 2],
        b = result[result.length - 1];
      if ((a.x === b.x && b.x === p.x) || (a.y === b.y && b.y === p.y))
        result.pop();
      else break;
    }
    result.push({ ...p });
  }
  return result;
}
export function orthogonal(points: Point[], horizontalFirst = true): Point[] {
  const out: Point[] = [];
  for (const p of points) {
    const a = out.at(-1);
    if (a && a.x !== p.x && a.y !== p.y)
      out.push(horizontalFirst ? { x: p.x, y: a.y } : { x: a.x, y: p.y });
    out.push(p);
  }
  return simplify(out);
}
export const wirePoints = (doc: Circuit, w: Wire) =>
  orthogonal([
    resolveEndpoint(doc, w.start),
    ...w.bends,
    resolveEndpoint(doc, w.end),
  ]);
export function pointOnSegment(
  p: Point,
  a: Point,
  b: Point,
  epsilon = 0.001,
): boolean {
  return Math.abs(distance(a, p) + distance(p, b) - distance(a, b)) < epsilon;
}
export function makeComponent(
  doc: Circuit,
  kind: Kind,
  position: Point,
): Component {
  const def = registry[kind];
  let n = 1;
  while (doc.components.some((c) => c.reference === `${def.prefix}${n}`)) n++;
  return {
    id: uid(),
    kind,
    position: snap(position),
    rotation: 0,
    mirrored: false,
    reference: def.prefix ? `${def.prefix}${n}` : "",
    value: def.value,
    labelMode: "text",
  };
}
/**
 * Re-route a wire whose start and/or end moved, keeping right angles: the
 * bend next to a moved end slides with it. `before` is the document the wire
 * was drawn in; `after` is where its endpoints now resolve.
 */
function rerouteEnds(
  before: Circuit,
  after: Circuit,
  w: Wire,
  startMoves: boolean,
  endMoves: boolean,
): Wire {
  const old = wirePoints(before, w);
  const a = resolveEndpoint(after, w.start),
    b = resolveEndpoint(after, w.end);
  let points = old.map((p) => ({ ...p }));
  if (points.length < 3) points = orthogonal([a, b]);
  else {
    if (startMoves) {
      points[0] = a;
      if (old[0].y === old[1].y) points[1].y = a.y;
      else points[1].x = a.x;
    }
    if (endMoves) {
      const n = points.length;
      points[n - 1] = b;
      if (old[n - 1].y === old[n - 2].y) points[n - 2].y = b.y;
      else points[n - 2].x = b.x;
    }
    points = orthogonal(points);
  }
  return { ...w, bends: points.slice(1, -1) };
}
export function moveComponent(
  doc: Circuit,
  id: string,
  patch: Partial<Component>,
): Circuit {
  const before = doc.components.find((c) => c.id === id)!;
  const after = { ...before, ...patch };
  const out = {
    ...doc,
    components: doc.components.map((c) => (c.id === id ? after : c)),
  };
  out.wires = doc.wires.map((w) => {
    const startMoves =
      w.start.type === "terminal" && w.start.componentId === id;
    const endMoves = w.end.type === "terminal" && w.end.componentId === id;
    if (!startMoves && !endMoves) return w;
    return rerouteEnds(doc, out, w, startMoves, endMoves);
  });
  return out;
}
const shift = (p: Point, d: Point): Point => ({ x: p.x + d.x, y: p.y + d.y });
/**
 * Move every selected item by `delta`. Wires between moved items move whole;
 * wires with one moved end are re-routed; a selected wire whose ends stay
 * attached to unmoved items keeps its ends and moves its middle.
 */
export function moveItems(
  doc: Circuit,
  items: Selection,
  delta: Point,
): Circuit {
  if (!delta.x && !delta.y) return doc;
  const ids = new Set(items.map((i) => i.id));
  const out: Circuit = {
    ...doc,
    components: doc.components.map((c) =>
      ids.has(c.id) ? { ...c, position: shift(c.position, delta) } : c,
    ),
    junctions: doc.junctions.map((j) =>
      ids.has(j.id) ? { ...j, position: shift(j.position, delta) } : j,
    ),
    annotations: doc.annotations.map((a) =>
      ids.has(a.id) ? { ...a, position: shift(a.position, delta) } : a,
    ),
  };
  out.wires = doc.wires.map((w) => {
    const selected = ids.has(w.id);
    const moves = (e: Endpoint) =>
      e.type === "terminal"
        ? ids.has(e.componentId)
        : e.type === "junction"
          ? ids.has(e.junctionId)
          : selected;
    const startMoves = moves(w.start),
      endMoves = moves(w.end);
    const movePoint = (e: Endpoint): Endpoint =>
      e.type === "point" && selected
        ? { ...e, point: shift(e.point, delta) }
        : e;
    const moved = { ...w, start: movePoint(w.start), end: movePoint(w.end) };
    if (startMoves && endMoves)
      return { ...moved, bends: w.bends.map((p) => shift(p, delta)) };
    if (selected) {
      const points = orthogonal([
        resolveEndpoint(out, moved.start),
        ...wirePoints(doc, w)
          .slice(1, -1)
          .map((p) => shift(p, delta)),
        resolveEndpoint(out, moved.end),
      ]);
      return { ...moved, bends: points.slice(1, -1) };
    }
    if (!startMoves && !endMoves) return w;
    return rerouteEnds(doc, out, moved, startMoves, endMoves);
  });
  return out;
}
/**
 * Slide one segment of a wire sideways by `offset` grid units. A segment
 * that ends at the wire's start or end gets a jog there, so the endpoint
 * stays attached.
 */
export function moveWireSegment(
  doc: Circuit,
  wireId: string,
  index: number,
  offset: number,
): Circuit {
  const w = doc.wires.find((w) => w.id === wireId);
  if (!w || !offset) return doc;
  const points = wirePoints(doc, w);
  if (index < 0 || index >= points.length - 1) return doc;
  const a = points[index],
    b = points[index + 1];
  const horizontal = a.y === b.y;
  const move = (p: Point): Point =>
    horizontal ? { x: p.x, y: p.y + offset } : { x: p.x + offset, y: p.y };
  const path = [
    ...points.slice(0, index),
    ...(index === 0 ? [a] : []),
    move(a),
    move(b),
    ...(index + 1 === points.length - 1 ? [b] : []),
    ...points.slice(index + 2),
  ];
  const routed = orthogonal(path);
  return {
    ...doc,
    wires: doc.wires.map((x) =>
      x.id === wireId ? { ...x, bends: routed.slice(1, -1) } : x,
    ),
  };
}
/** Set the symbol style, leaving the field out for the american default. */
export const withSymbolStyle = (doc: Circuit, style: SymbolStyle): Circuit => {
  const { symbolStyle: _, ...rest } = doc;
  return style === "european" ? { ...rest, symbolStyle: style } : rest;
};
export function itemExists(doc: Circuit, item: SelectionItem): boolean {
  const list = {
    component: doc.components,
    wire: doc.wires,
    junction: doc.junctions,
    annotation: doc.annotations,
  }[item.type];
  return list.some((x) => x.id === item.id);
}
/** The selection without items the document no longer has. */
export const pruneSelection = (doc: Circuit, selection: Selection) =>
  selection.filter((item) => itemExists(doc, item));
export const isSelected = (selection: Selection, id: string) =>
  selection.some((item) => item.id === id);
/** The selected item when exactly one is selected. */
export const single = (selection: Selection): SelectionItem | null =>
  selection.length === 1 ? selection[0] : null;
export const allItems = (doc: Circuit): Selection => [
  ...doc.components.map((c) => ({ type: "component" as const, id: c.id })),
  ...doc.wires.map((w) => ({ type: "wire" as const, id: w.id })),
  ...doc.junctions.map((j) => ({ type: "junction" as const, id: j.id })),
  ...doc.annotations.map((a) => ({ type: "annotation" as const, id: a.id })),
];
/**
 * Where a click selects a component: its body with a margin, and never
 * thinner than 3.2 units across a two-terminal part, so thin symbols such as
 * resistors stay easy to hit.
 */
export function hitRect(kind: Kind): Rect {
  const { body, node } = registry[kind];
  const m = 0.5;
  let top = body.y - m,
    bottom = body.y + body.height + m;
  if (!node) {
    top = Math.min(top, -1.6);
    bottom = Math.max(bottom, 1.6);
  }
  return {
    x: body.x - m,
    y: top,
    width: body.width + 2 * m,
    height: bottom - top,
  };
}
/** A component's body outline on the grid, after rotation and mirroring. */
export function componentBounds(c: Component): { min: Point; max: Point } {
  const r = registry[c.kind].body;
  const corners = [
    { x: r.x, y: r.y },
    { x: r.x + r.width, y: r.y },
    { x: r.x, y: r.y + r.height },
    { x: r.x + r.width, y: r.y + r.height },
  ].map((p) => transform(p, c));
  return {
    min: {
      x: Math.min(...corners.map((p) => p.x)),
      y: Math.min(...corners.map((p) => p.y)),
    },
    max: {
      x: Math.max(...corners.map((p) => p.x)),
      y: Math.max(...corners.map((p) => p.y)),
    },
  };
}
/** Items lying entirely inside the rectangle from `a` to `b`. */
export function itemsInside(doc: Circuit, a: Point, b: Point): Selection {
  const min = { x: Math.min(a.x, b.x), y: Math.min(a.y, b.y) },
    max = { x: Math.max(a.x, b.x), y: Math.max(a.y, b.y) };
  const inside = (p: Point) =>
    p.x >= min.x && p.x <= max.x && p.y >= min.y && p.y <= max.y;
  return [
    ...doc.components
      .filter((c) => {
        const bounds = componentBounds(c);
        return inside(bounds.min) && inside(bounds.max);
      })
      .map((c) => ({ type: "component" as const, id: c.id })),
    ...doc.wires
      .filter((w) => wirePoints(doc, w).every(inside))
      .map((w) => ({ type: "wire" as const, id: w.id })),
    ...doc.junctions
      .filter((j) => inside(j.position))
      .map((j) => ({ type: "junction" as const, id: j.id })),
    ...doc.annotations
      .filter((a) => inside(a.position))
      .map((a) => ({ type: "annotation" as const, id: a.id })),
  ];
}
/** Change a component's label or text fields. Use moveComponent for geometry. */
export function updateComponent(
  doc: Circuit,
  id: string,
  patch: Partial<
    Pick<Component, "reference" | "value" | "labelMode" | "labelPosition">
  >,
): Circuit {
  return {
    ...doc,
    components: doc.components.map((c) =>
      c.id === id ? { ...c, ...patch } : c,
    ),
  };
}
export function updateAnnotation(
  doc: Circuit,
  id: string,
  patch: Partial<Omit<Annotation, "id">>,
): Circuit {
  return {
    ...doc,
    annotations: doc.annotations.map((a) =>
      a.id === id ? { ...a, ...patch } : a,
    ),
  };
}
export function addJunction(
  doc: Circuit,
  position: Point,
): { doc: Circuit; endpoint: Endpoint } {
  const existing = doc.junctions.find((j) => samePoint(j.position, position));
  const junction = existing ?? { id: uid(), position };
  const wires: Wire[] = [];
  const endpoint: Endpoint = { type: "junction", junctionId: junction.id };
  for (const w of doc.wires) {
    const pts = wirePoints(doc, w);
    if (samePoint(position, pts[0])) {
      wires.push({ ...w, start: endpoint });
      continue;
    }
    if (samePoint(position, pts.at(-1)!)) {
      wires.push({ ...w, end: endpoint });
      continue;
    }
    const index = pts.findIndex(
      (p, i) => i < pts.length - 1 && pointOnSegment(position, p, pts[i + 1]),
    );
    if (index < 0) {
      wires.push(w);
      continue;
    }
    const a = simplify([...pts.slice(0, index + 1), position]);
    const b = simplify([position, ...pts.slice(index + 1)]);
    wires.push(
      { ...w, end: endpoint, bends: a.slice(1, -1) },
      { ...w, id: uid(), start: endpoint, bends: b.slice(1, -1) },
    );
  }
  return {
    doc: {
      ...doc,
      wires,
      junctions: existing ? doc.junctions : [...doc.junctions, junction],
    },
    endpoint,
  };
}
export function connectAt(
  doc: Circuit,
  p: Point,
): { doc: Circuit; endpoint: Endpoint } {
  for (const c of doc.components)
    for (const t of registry[c.kind].terminals)
      if (samePoint(terminalPoint(c, t.id), p))
        return {
          doc,
          endpoint: { type: "terminal", componentId: c.id, terminal: t.id },
        };
  const j = doc.junctions.find((j) => samePoint(j.position, p));
  if (j) return { doc, endpoint: { type: "junction", junctionId: j.id } };
  if (
    doc.wires.some((w) =>
      wirePoints(doc, w).some(
        (a, i, pts) => i < pts.length - 1 && pointOnSegment(p, a, pts[i + 1]),
      ),
    )
  )
    return addJunction(doc, p);
  return { doc, endpoint: { type: "point", point: p } };
}
export function addWire(doc: Circuit, points: Point[]): Circuit {
  const pts = orthogonal(points);
  if (pts.length < 2 || samePoint(pts[0], pts.at(-1)!)) return doc;
  const start = connectAt(doc, pts[0]);
  const end = connectAt(start.doc, pts.at(-1)!);
  return {
    ...end.doc,
    wires: [
      ...end.doc.wires,
      {
        id: uid(),
        start: start.endpoint,
        end: end.endpoint,
        bends: pts.slice(1, -1),
      },
    ],
  };
}
function deleteItem(doc: Circuit, item: SelectionItem): Circuit {
  const endpoint = (e: Endpoint): Endpoint =>
    (item.type === "component" &&
      e.type === "terminal" &&
      e.componentId === item.id) ||
    (item.type === "junction" &&
      e.type === "junction" &&
      e.junctionId === item.id)
      ? { type: "point", point: resolveEndpoint(doc, e) }
      : e;
  return {
    ...doc,
    components: doc.components.filter(
      (c) => !(item.type === "component" && c.id === item.id),
    ),
    annotations: doc.annotations.filter(
      (a) => !(item.type === "annotation" && a.id === item.id),
    ),
    junctions: doc.junctions.filter(
      (j) => !(item.type === "junction" && j.id === item.id),
    ),
    wires: doc.wires
      .filter((w) => !(item.type === "wire" && w.id === item.id))
      .map((w) => ({ ...w, start: endpoint(w.start), end: endpoint(w.end) })),
  };
}
/** Delete the selected items. Wires attached to deleted parts keep free ends. */
export function deleteSelection(doc: Circuit, selection: Selection): Circuit {
  // Wires go first so their ends still resolve while parts are removed.
  const order = [...selection].sort(
    (a, b) => Number(b.type === "wire") - Number(a.type === "wire"),
  );
  return order.reduce(deleteItem, doc);
}
export function documentBounds(doc: Circuit): { min: Point; max: Point } {
  const points = [
    ...doc.components.flatMap((c) => [
      { x: c.position.x - 6, y: c.position.y - 5 },
      { x: c.position.x + 6, y: c.position.y + 5 },
    ]),
    ...doc.wires.flatMap((w) => wirePoints(doc, w)),
    ...doc.annotations.map((a) => a.position),
  ];
  return {
    min: {
      x: Math.min(0, ...points.map((p) => p.x)),
      y: Math.min(0, ...points.map((p) => p.y)),
    },
    max: {
      x: Math.max(20, ...points.map((p) => p.x)),
      y: Math.max(16, ...points.map((p) => p.y)),
    },
  };
}

export function labelLayout(c: Component): {
  offset: Point;
  anchor: "start" | "middle" | "end";
} {
  const node = registry[c.kind].node;
  switch (c.labelPosition ?? "auto") {
    case "above":
      return {
        offset: { x: 0, y: node ? -5 : c.kind === "led" ? -3.5 : -2 },
        anchor: "middle",
      };
    case "below":
      return { offset: { x: 0, y: node ? 5 : 2.5 }, anchor: "middle" };
    case "left":
      return { offset: { x: node ? -5 : -4, y: 0 }, anchor: "end" };
    case "right":
      return { offset: { x: node ? 5 : 4, y: 0 }, anchor: "start" };
    default:
      return node
        ? {
            offset: {
              x: c.kind === "opamp" ? 3 : 4,
              y: c.kind === "opamp" ? 4.8 : 1,
            },
            anchor: "start",
          }
        : c.rotation % 180
          ? {
              offset: { x: c.kind === "led" ? 3.4 : 2.2, y: 0 },
              anchor: "start",
            }
          : {
              offset: { x: 0, y: c.kind === "led" ? -3.4 : -1.8 },
              anchor: "middle",
            };
  }
}
export function connectionDots(doc: Circuit): Point[] {
  const points = doc.junctions.map((j) => j.position);
  const terminals = new Map<string, { count: number; point: Point }>();
  for (const w of doc.wires)
    for (const e of [w.start, w.end])
      if (e.type === "terminal") {
        const key = e.componentId + ":" + e.terminal,
          entry = terminals.get(key);
        terminals.set(key, {
          count: (entry?.count ?? 0) + 1,
          point: resolveEndpoint(doc, e),
        });
      }
  for (const { count, point } of terminals.values())
    if (count >= 2 && !points.some((p) => samePoint(p, point)))
      points.push(point);
  return points;
}
