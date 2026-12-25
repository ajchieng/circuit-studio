import { useSyncExternalStore } from "react";
import type { Point } from "../core/model";

// The cursor changes on every pointer move. Keeping it in a tiny store lets
// the status bar update without re-rendering the whole app.
let current: Point | null = null;
const listeners = new Set<() => void>();

export function publishCursor(point: Point | null) {
  if (
    current === point ||
    (current && point && current.x === point.x && current.y === point.y)
  )
    return;
  current = point;
  for (const listener of listeners) listener();
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => listeners.delete(listener);
}

const round = (n: number) => Number(n.toFixed(2));

/** Grid position under the pointer, in the same units as the X/Y fields. */
export function CursorReadout() {
  const point = useSyncExternalStore(subscribe, () => current);
  return (
    <span className="cursor-readout" aria-label="Pointer position">
      {point ? `x ${round(point.x)}, y ${round(point.y)}` : "x –, y –"}
    </span>
  );
}
