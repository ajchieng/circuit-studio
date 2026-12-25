import {
  registry,
  resolveEndpoint,
  uid,
  type Annotation,
  type Circuit,
  type Component,
  type Endpoint,
  type Junction,
  type Point,
  type Selection,
  type Wire,
} from "./model";
import { parseCircuit } from "./serialization";

/** Copied items: self-contained, with ends outside the copy turned into points. */
export type Fragment = {
  circuitStudioClipboard: 1;
  components: Component[];
  wires: Wire[];
  junctions: Junction[];
  annotations: Annotation[];
};

const clone = <T>(value: T): T => JSON.parse(JSON.stringify(value));

/**
 * Copy the selected items, plus any wire whose two ends are both on copied
 * parts or junctions. A copied wire end attached to something not copied
 * becomes a free end at the same place.
 */
export function extractFragment(
  doc: Circuit,
  selection: Selection,
): Fragment | null {
  const ids = new Set(selection.map((i) => i.id));
  const inside = (e: Endpoint) =>
    (e.type === "terminal" && ids.has(e.componentId)) ||
    (e.type === "junction" && ids.has(e.junctionId));
  const wires = doc.wires.filter(
    (w) => ids.has(w.id) || (inside(w.start) && inside(w.end)),
  );
  const detach = (e: Endpoint): Endpoint =>
    e.type === "point" || inside(e)
      ? clone(e)
      : { type: "point", point: resolveEndpoint(doc, e) };
  const fragment: Fragment = {
    circuitStudioClipboard: 1,
    components: clone(doc.components.filter((c) => ids.has(c.id))),
    wires: wires.map((w) => ({
      ...clone(w),
      start: detach(w.start),
      end: detach(w.end),
    })),
    junctions: clone(doc.junctions.filter((j) => ids.has(j.id))),
    annotations: clone(doc.annotations.filter((a) => ids.has(a.id))),
  };
  const empty =
    !fragment.components.length &&
    !fragment.wires.length &&
    !fragment.junctions.length &&
    !fragment.annotations.length;
  return empty ? null : fragment;
}

export const serializeFragment = (fragment: Fragment) =>
  JSON.stringify(fragment);

/** Read clipboard text as a fragment, or null if it isn't one or is invalid. */
export function parseFragment(text: string): Fragment | null {
  try {
    const data = JSON.parse(text);
    if (data?.circuitStudioClipboard !== 1) return null;
    // Validate exactly as an opened file: IDs, kinds, and references.
    const doc = parseCircuit(
      JSON.stringify({
        version: 1,
        title: "Clipboard",
        components: data.components,
        wires: data.wires,
        junctions: data.junctions,
        annotations: data.annotations,
      }),
    );
    return {
      circuitStudioClipboard: 1,
      components: doc.components,
      wires: doc.wires,
      junctions: doc.junctions,
      annotations: doc.annotations,
    };
  } catch {
    return null;
  }
}

/**
 * Add a fragment to the document with fresh IDs, shifted by `offset`.
 * References that follow the default numbering (R1, Q2) take the next free
 * number; custom references are kept. Returns the pasted items.
 */
export function pasteFragment(
  doc: Circuit,
  fragment: Fragment,
  offset: Point,
): { doc: Circuit; selection: Selection } {
  const ids = new Map<string, string>();
  const fresh = (id: string) => {
    const next = uid();
    ids.set(id, next);
    return next;
  };
  const move = (p: Point): Point => ({ x: p.x + offset.x, y: p.y + offset.y });
  const used = new Set(doc.components.map((c) => c.reference));
  const components = fragment.components.map((c) => {
    const prefix = registry[c.kind].prefix;
    let reference = c.reference;
    if (prefix && new RegExp(`^${prefix}\\d+$`).test(reference)) {
      let n = 1;
      while (used.has(`${prefix}${n}`)) n++;
      reference = `${prefix}${n}`;
    }
    used.add(reference);
    return { ...c, id: fresh(c.id), reference, position: move(c.position) };
  });
  const junctions = fragment.junctions.map((j) => ({
    ...j,
    id: fresh(j.id),
    position: move(j.position),
  }));
  const annotations = fragment.annotations.map((a) => ({
    ...a,
    id: fresh(a.id),
    position: move(a.position),
  }));
  const endpoint = (e: Endpoint): Endpoint =>
    e.type === "point"
      ? { type: "point", point: move(e.point) }
      : e.type === "terminal"
        ? { ...e, componentId: ids.get(e.componentId)! }
        : { type: "junction", junctionId: ids.get(e.junctionId)! };
  const wires = fragment.wires.map((w) => ({
    id: fresh(w.id),
    start: endpoint(w.start),
    end: endpoint(w.end),
    bends: w.bends.map(move),
  }));
  return {
    doc: {
      ...doc,
      components: [...doc.components, ...components],
      wires: [...doc.wires, ...wires],
      junctions: [...doc.junctions, ...junctions],
      annotations: [...doc.annotations, ...annotations],
    },
    selection: [
      ...components.map((c) => ({ type: "component" as const, id: c.id })),
      ...wires.map((w) => ({ type: "wire" as const, id: w.id })),
      ...junctions.map((j) => ({ type: "junction" as const, id: j.id })),
      ...annotations.map((a) => ({ type: "annotation" as const, id: a.id })),
    ],
  };
}
