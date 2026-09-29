import type { Circuit } from "./model";
export type History = { past: Circuit[]; present: Circuit; future: Circuit[] };
export const history = (doc: Circuit): History => ({
  past: [],
  present: doc,
  future: [],
});
export function commit(h: History, doc: Circuit): History {
  if (JSON.stringify(h.present) === JSON.stringify(doc)) return h;
  return { past: [...h.past.slice(-99), h.present], present: doc, future: [] };
}
export const undo = (h: History): History =>
  h.past.length
    ? {
        past: h.past.slice(0, -1),
        present: h.past.at(-1)!,
        future: [h.present, ...h.future],
      }
    : h;
export const redo = (h: History): History =>
  h.future.length
    ? {
        past: [...h.past, h.present],
        present: h.future[0],
        future: h.future.slice(1),
      }
    : h;
