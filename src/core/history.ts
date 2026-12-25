import type { Circuit } from "./model";
export type History = {
  past: Circuit[];
  present: Circuit;
  future: Circuit[];
  /** The edit group still open; commits with the same group merge into one step. */
  group?: string;
};
const LIMIT = 200;
export const history = (doc: Circuit): History => ({
  past: [],
  present: doc,
  future: [],
});
/**
 * Record a new document state. Pass `group` for a run of edits that should
 * undo as one step, such as typing into a field: while the group stays the
 * same, each commit replaces the current state instead of adding a step.
 */
export function commit(h: History, doc: Circuit, group?: string): History {
  // An edit that changes nothing must not open a group: the next real edit
  // would then replace the pre-edit state instead of saving it for undo.
  if (JSON.stringify(h.present) === JSON.stringify(doc)) return h;
  if (group && h.group === group) return { ...h, present: doc, future: [] };
  return {
    past: [...h.past.slice(-(LIMIT - 1)), h.present],
    present: doc,
    future: [],
    group,
  };
}
/** Close the open edit group so the next edit starts a new undo step. */
export const endGroup = (h: History): History =>
  h.group === undefined ? h : { ...h, group: undefined };
export const undo = (h: History): History =>
  h.past.length
    ? {
        past: h.past.slice(0, -1),
        present: h.past.at(-1)!,
        future: [h.present, ...h.future],
      }
    : endGroup(h);
export const redo = (h: History): History =>
  h.future.length
    ? {
        past: [...h.past, h.present],
        present: h.future[0],
        future: h.future.slice(1),
      }
    : endGroup(h);
