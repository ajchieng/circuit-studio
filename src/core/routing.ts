import {
  componentBounds,
  labelLayout,
  orthogonal,
  registry,
  resolveEndpoint,
  terminalPoint,
  transform,
  wirePoints,
  type Circuit,
  type Point,
} from "./model";

type Box = { x0: number; y0: number; x1: number; y1: number };

/** How far beyond the two ends the search may go, in grid units. */
const MARGIN = 10;
/** Search steps before giving up and drawing the plain L. */
const MAX_STEPS = 5000;
/** Extra cost of a bend, so routes prefer few corners. */
const BEND = 3;
/** Extra cost per unit run on top of an existing wire, which would hide it. */
const ON_WIRE = 4;
/** Extra cost of leaving or reaching a terminal other than along its lead. */
const OFF_LEAD = 2;
/** Extra cost per unit run through a part's label or a note. */
const ON_LABEL = 3;
/** Rough text sizes in grid units: 13 px labels, 14 px notes. */
const CHAR = 0.34,
  LINE = 0.9;

/** Approximate boxes around part labels and notes. */
function labelBoxes(doc: Circuit): Box[] {
  const box = (
    x: number,
    y: number,
    text: string,
    anchor: "start" | "middle" | "end",
  ): Box => {
    // LaTeX source is longer than what it draws; drop the markup.
    const width = text.replace(/[$\\{}^_]/g, "").length * CHAR;
    const left =
      anchor === "start" ? x : anchor === "middle" ? x - width / 2 : x - width;
    return { x0: left, y0: y - LINE / 2, x1: left + width, y1: y + LINE / 2 };
  };
  return [
    ...doc.components
      .filter((c) => c.reference || c.value)
      .map((c) => {
        const { offset, anchor } = labelLayout(c);
        return box(
          c.position.x + offset.x,
          c.position.y + offset.y,
          [c.reference, c.value].filter(Boolean).join("  "),
          anchor,
        );
      }),
    ...doc.annotations.map((a) =>
      box(a.position.x, a.position.y, a.text, "start"),
    ),
  ];
}

const bodies = (doc: Circuit): Box[] =>
  doc.components.map((c) => {
    const b = componentBounds(c);
    return { x0: b.min.x, y0: b.min.y, x1: b.max.x, y1: b.max.y };
  });

/** Whether the straight segment a–b passes through a part's interior. */
function crosses(a: Point, b: Point, r: Box): boolean {
  if (a.y === b.y)
    return (
      r.y0 < a.y &&
      a.y < r.y1 &&
      Math.max(Math.min(a.x, b.x), r.x0) < Math.min(Math.max(a.x, b.x), r.x1)
    );
  return (
    r.x0 < a.x &&
    a.x < r.x1 &&
    Math.max(Math.min(a.y, b.y), r.y0) < Math.min(Math.max(a.y, b.y), r.y1)
  );
}

/** Whether a wire along these points would run through any part. */
export function crossesParts(doc: Circuit, points: Point[]): boolean {
  const boxes = bodies(doc);
  return points.some(
    (p, i) => i > 0 && boxes.some((r) => crosses(points[i - 1], p, r)),
  );
}

/** The outward lead direction of a terminal at `p`, if one is there. */
function leadAt(doc: Circuit, p: Point): Point | null {
  for (const c of doc.components)
    for (const t of registry[c.kind].terminals) {
      const q = terminalPoint(c, t.id);
      if (q.x === p.x && q.y === p.y)
        return transform(t.direction, { ...c, position: { x: 0, y: 0 } });
    }
  return null;
}

const MOVES: Point[] = [
  { x: 1, y: 0 },
  { x: -1, y: 0 },
  { x: 0, y: 1 },
  { x: 0, y: -1 },
];

/** A binary min-heap of state indices ordered by `score`. */
class Queue {
  private items: number[] = [];
  constructor(private score: Map<number, number>) {}
  private at(i: number) {
    return this.score.get(this.items[i]) ?? Infinity;
  }
  get size() {
    return this.items.length;
  }
  push(item: number) {
    const a = this.items;
    a.push(item);
    for (let i = a.length - 1; i > 0;) {
      const parent = (i - 1) >> 1;
      if (this.at(parent) <= this.at(i)) break;
      [a[parent], a[i]] = [a[i], a[parent]];
      i = parent;
    }
  }
  pop(): number {
    const a = this.items,
      top = a[0],
      last = a.pop()!;
    if (a.length) {
      a[0] = last;
      for (let i = 0; ;) {
        const l = 2 * i + 1,
          r = l + 1;
        let m = i;
        if (l < a.length && this.at(l) < this.at(m)) m = l;
        if (r < a.length && this.at(r) < this.at(m)) m = r;
        if (m === i) break;
        [a[m], a[i]] = [a[i], a[m]];
        i = m;
      }
    }
    return top;
  }
}

/**
 * A grid route from `from` to `to` that avoids part bodies: an A* search
 * over grid points with a cost for each bend, open only within MARGIN units
 * of the two ends. It never passes through another part's terminal, a
 * junction or a wire's end, avoids running along existing wires, and
 * prefers to leave and reach terminals along their leads. Null when no
 * route is found within MAX_STEPS.
 */
export function findRoute(
  doc: Circuit,
  from: Point,
  to: Point,
  horizontalFirst = true,
): Point[] | null {
  const x0 = Math.min(from.x, to.x) - MARGIN,
    y0 = Math.min(from.y, to.y) - MARGIN;
  const width = Math.abs(from.x - to.x) + 2 * MARGIN + 1,
    height = Math.abs(from.y - to.y) + 2 * MARGIN + 1;
  const near = bodies(doc).filter(
    (r) =>
      r.x1 > x0 && r.x0 < x0 + width - 1 && r.y1 > y0 && r.y0 < y0 + height - 1,
  );
  const key = (p: Point) => `${p.x},${p.y}`;
  // Points a wire must not pass through: they would look connected.
  const taken = new Set<string>();
  for (const c of doc.components)
    for (const t of registry[c.kind].terminals)
      taken.add(key(terminalPoint(c, t.id)));
  for (const j of doc.junctions) taken.add(key(j.position));
  for (const w of doc.wires) {
    taken.add(key(resolveEndpoint(doc, w.start)));
    taken.add(key(resolveEndpoint(doc, w.end)));
  }
  taken.delete(key(from));
  taken.delete(key(to));
  // Unit lengths of existing wire, by their lower-left grid point.
  const wired = new Set<string>();
  for (const w of doc.wires) {
    const points = wirePoints(doc, w);
    for (let i = 1; i < points.length; i++) {
      const a = points[i - 1],
        b = points[i];
      const horizontal = a.y === b.y;
      const lo = horizontal ? Math.min(a.x, b.x) : Math.min(a.y, b.y),
        hi = horizontal ? Math.max(a.x, b.x) : Math.max(a.y, b.y);
      for (let v = lo; v < hi; v++)
        wired.add(horizontal ? `h${v},${a.y}` : `v${a.x},${v}`);
    }
  }
  const labels = labelBoxes(doc);
  const onLabel = (a: Point, b: Point) => {
    const x = (a.x + b.x) / 2,
      y = (a.y + b.y) / 2;
    return labels.some((r) => r.x0 < x && x < r.x1 && r.y0 < y && y < r.y1);
  };
  const startLead = leadAt(doc, from),
    endLead = leadAt(doc, to);

  // State: a grid point and the direction it was reached in (0 none,
  // 1 horizontal, 2 vertical), since a bend costs extra. The tables are
  // sparse: a search visits at most MAX_STEPS states, however far apart
  // the ends are, so memory doesn't grow with the area between them.
  const cost = new Map<number, number>();
  const score = new Map<number, number>();
  const parent = new Map<number, number>();
  const closed = new Set<number>();
  const index = (x: number, y: number, d: number) =>
    ((y - y0) * width + (x - x0)) * 3 + d;
  const queue = new Queue(score);
  const start = index(from.x, from.y, 0);
  cost.set(start, 0);
  score.set(start, Math.abs(to.x - from.x) + Math.abs(to.y - from.y));
  queue.push(start);
  for (let steps = 0; queue.size && steps < MAX_STEPS; steps++) {
    const s = queue.pop();
    if (closed.has(s)) continue;
    closed.add(s);
    const cell = Math.floor(s / 3),
      d = s % 3;
    const x = x0 + (cell % width),
      y = y0 + Math.floor(cell / width);
    if (x === to.x && y === to.y) {
      const path: Point[] = [];
      for (let t: number | undefined = s; t !== undefined; t = parent.get(t)) {
        const c = Math.floor(t / 3);
        path.push({ x: x0 + (c % width), y: y0 + Math.floor(c / width) });
      }
      return orthogonal(path.reverse());
    }
    for (const m of MOVES) {
      const nx = x + m.x,
        ny = y + m.y;
      if (nx < x0 || ny < y0 || nx >= x0 + width || ny >= y0 + height) continue;
      const next = { x: nx, y: ny };
      if (taken.has(key(next))) continue;
      if (near.some((r) => crosses({ x, y }, next, r))) continue;
      const nd = m.y === 0 ? 1 : 2;
      let step = 1;
      if (d && d !== nd) step += BEND;
      if (
        wired.has(
          nd === 1 ? `h${Math.min(x, nx)},${y}` : `v${x},${Math.min(y, ny)}`,
        )
      )
        step += ON_WIRE;
      if (onLabel({ x, y }, next)) step += ON_LABEL;
      if (!d) {
        if (startLead && (m.x !== startLead.x || m.y !== startLead.y))
          step += OFF_LEAD;
        // Between equal routes, start the way the L would.
        if ((nd === 1) !== horizontalFirst) step += 0.001;
      }
      if (
        nx === to.x &&
        ny === to.y &&
        endLead &&
        (m.x !== -endLead.x || m.y !== -endLead.y)
      )
        step += OFF_LEAD;
      const n = index(nx, ny, nd);
      const total = cost.get(s)! + step;
      if (closed.has(n) || total >= (cost.get(n) ?? Infinity)) continue;
      cost.set(n, total);
      score.set(n, total + Math.abs(to.x - nx) + Math.abs(to.y - ny));
      parent.set(n, s);
      queue.push(n);
    }
  }
  return null;
}

/**
 * The points of a wire leg from `from` to `to`: the plain L when it is
 * clear of parts, otherwise a route around them, or the L again when none
 * is found.
 */
export function routeAround(
  doc: Circuit,
  from: Point,
  to: Point,
  horizontalFirst = true,
): Point[] {
  const direct = orthogonal([from, to], horizontalFirst);
  if (!crossesParts(doc, direct)) return direct;
  return findRoute(doc, from, to, horizontalFirst) ?? direct;
}
