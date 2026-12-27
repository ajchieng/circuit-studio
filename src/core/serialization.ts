import { registry, resolveEndpoint, type Circuit, type Kind } from "./model";

/** What a project file may hold. The editor keeps drawings within these. */
export const LIMITS = {
  /** Characters in any label or title. */
  text: 10_000,
  /** Grid units from the origin, in either direction. */
  coordinate: 100_000,
  /** Parts, wires, junctions or labels, each. */
  items: 10_000,
  /** Characters in the whole file. */
  file: 5_000_000,
} as const;

/** A whole grid coordinate within the limits. */
export const clampCoordinate = (v: number) =>
  Math.max(-LIMITS.coordinate, Math.min(LIMITS.coordinate, Math.round(v)));

/** The first kind of item a drawing has too many of, if any. */
export function overLimit(doc: Circuit): string | null {
  for (const key of [
    "components",
    "wires",
    "junctions",
    "annotations",
  ] as const)
    if (doc[key].length > LIMITS.items) return key;
  return null;
}

const object = (v: unknown): v is Record<string, unknown> =>
  !!v && typeof v === "object" && !Array.isArray(v);
const text = (v: unknown) => typeof v === "string" && v.length <= LIMITS.text;
const number = (v: unknown) =>
  typeof v === "number" &&
  Number.isFinite(v) &&
  Math.abs(v) <= LIMITS.coordinate;
const point = (v: unknown) => object(v) && number(v.x) && number(v.y);
const mode = (v: unknown) => v === "text" || v === "latex";
export const serialize = (doc: Circuit) => JSON.stringify(doc, null, 2) + "\n";
export function parseCircuit(source: string): Circuit {
  if (source.length > LIMITS.file)
    throw new Error("This project exceeds the 5 MB file limit.");
  let data: unknown;
  try {
    data = JSON.parse(source);
  } catch {
    throw new Error("This file is not valid JSON. Open a .ctikz.json project.");
  }
  if (!object(data) || data.version !== 1)
    throw new Error(
      "Unsupported project version. This app opens version 1 .ctikz.json projects.",
    );
  if (
    !text(data.title) ||
    !["components", "wires", "junctions", "annotations"].every(
      (k) => Array.isArray(data[k]) && data[k].length <= LIMITS.items,
    )
  )
    throw new Error("The project is missing required drawing data.");
  if (
    data.symbolStyle !== undefined &&
    data.symbolStyle !== "american" &&
    data.symbolStyle !== "european"
  )
    throw new Error("Unsupported symbol style.");
  const ids = new Set<string>();
  const id = (item: unknown): item is Record<string, unknown> => {
    if (
      !object(item) ||
      typeof item.id !== "string" ||
      !item.id ||
      item.id.length > 128 ||
      ids.has(item.id)
    )
      return false;
    ids.add(item.id);
    return true;
  };
  for (const c of data.components as unknown[]) {
    if (
      !id(c) ||
      typeof c.kind !== "string" ||
      !Object.hasOwn(registry, c.kind)
    )
      throw new Error(
        "The project contains an unknown component or a duplicate ID.",
      );
    if (
      c.labelPosition !== undefined &&
      !["auto", "above", "below", "left", "right"].includes(
        c.labelPosition as string,
      )
    )
      throw new Error("Invalid label position.");
    if (
      !point(c.position) ||
      ![0, 90, 180, 270].includes(c.rotation as number) ||
      typeof c.mirrored !== "boolean" ||
      !text(c.reference) ||
      !text(c.value) ||
      !mode(c.labelMode)
    )
      throw new Error("A component has invalid placement or label data.");
    const optional = (v: unknown, valid: (v: unknown) => boolean) =>
      v === undefined || valid(v);
    const flag = (v: unknown) => typeof v === "boolean";
    if (
      !optional(c.voltageLabel, text) ||
      !optional(c.currentLabel, text) ||
      !optional(c.voltageReversed, flag) ||
      !optional(c.currentReversed, flag)
    )
      throw new Error("A component has invalid voltage or current labels.");
    if (
      registry[c.kind as Kind].node &&
      (c.voltageLabel !== undefined || c.currentLabel !== undefined)
    )
      throw new Error(
        "Voltage and current labels apply only to two-terminal parts.",
      );
  }
  for (const j of data.junctions as unknown[])
    if (!id(j) || !point(j.position))
      throw new Error("A junction has invalid data.");
  for (const a of data.annotations as unknown[])
    if (!id(a) || !point(a.position) || !text(a.text) || !mode(a.labelMode))
      throw new Error("A label has invalid data.");
  const endpoint = (e: unknown) =>
    object(e) &&
    ((e.type === "point" && point(e.point)) ||
      (e.type === "terminal" && text(e.componentId) && text(e.terminal)) ||
      (e.type === "junction" && text(e.junctionId)));
  for (const w of data.wires as unknown[])
    if (
      !id(w) ||
      !endpoint(w.start) ||
      !endpoint(w.end) ||
      !Array.isArray(w.bends) ||
      w.bends.length > LIMITS.items ||
      !w.bends.every(point)
    )
      throw new Error("A wire has invalid connection data.");
  const doc = data as Circuit;
  for (const w of doc.wires) {
    resolveEndpoint(doc, w.start);
    resolveEndpoint(doc, w.end);
  }
  return doc;
}
