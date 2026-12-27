import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useMemo,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { ComponentDrawing, TextLines } from "./Symbol";
import { publishCursor } from "./CursorReadout";
import { MathLabel } from "./MathLabel";
import { annotationTex, tryTex } from "../core/math";
import { placeComponent } from "../core/insertion";
import { routeAround } from "../core/routing";
import {
  GRID,
  connectionDots,
  addJunction,
  addWire,
  distance,
  documentBounds,
  makeComponent,
  isSelected,
  itemsInside,
  moveComponent,
  moveItems,
  moveWireSegment,
  orthogonal,
  pointOnSegment,
  registry,
  samePoint,
  single,
  snap,
  terminalPoint,
  uid,
  wirePoints,
  type Circuit,
  type Kind,
  type Point,
  type Selection,
  type SelectionItem,
} from "../core/model";
export type Tool = "select" | "wire" | "junction" | "label" | "pan";
export type CanvasHandle = {
  fit: () => void;
  zoom: (factor: number) => void;
  cancel: () => void;
  finishWire: () => void;
};
type Props = {
  doc: Circuit;
  tool: Tool;
  placing: Kind | null;
  placementRotation: number;
  placementMirror: boolean;
  selection: Selection;
  onSelect: (selection: Selection) => void;
  onCommit: (doc: Circuit) => void;
  onStatus: (text: string) => void;
  onExample: () => void;
  onCancel: () => void;
  onZoom: (value: number) => void;
  /** Route new wires around parts when the plain L would cross one. */
  autoRoute: boolean;
};
type Drag =
  | { type: "pan"; start: Point; view: Point }
  | {
      type: "component" | "annotation";
      id: string;
      start: Point;
      origin: Point;
      base: Circuit;
      rotation?: number;
      mirrored?: boolean;
    }
  | { type: "bend"; id: string; index: number; base: Circuit }
  | { type: "group"; items: Selection; start: Point; base: Circuit }
  | {
      type: "segment";
      id: string;
      index: number;
      start: Point;
      horizontal: boolean;
      base: Circuit;
    }
  | { type: "marquee"; start: Point; additive: boolean; base: Selection };
/** The item under a pointer event, from the data-* attributes on the canvas. */
function hitItem(target: Element): SelectionItem | null {
  for (const type of ["component", "annotation", "junction", "wire"] as const) {
    const id = target.closest(`[data-${type}]`)?.getAttribute(`data-${type}`);
    if (id) return { type, id };
  }
  return null;
}
/** A wire leg: routed around parts, or the plain L. */
const wireLeg = (
  doc: Circuit,
  from: Point,
  to: Point,
  horizontal: boolean,
  autoRoute: boolean,
) =>
  autoRoute
    ? routeAround(doc, from, to, horizontal)
    : orthogonal([from, to], horizontal);
/** Fit may zoom out this far to show a large drawing whole. */
const MIN_SCALE = 0.1;
/** Zooming by hand stops here, unless the view is already further out. */
const MIN_ZOOM = 0.3;
const MAX_SCALE = 3;
export const Canvas = forwardRef<CanvasHandle, Props>(function Canvas(
  {
    doc,
    tool,
    placing,
    placementRotation,
    placementMirror,
    selection,
    onSelect,
    onCommit,
    onStatus,
    onExample,
    onCancel,
    onZoom,
    autoRoute,
  },
  ref,
) {
  const svg = useRef<SVGSVGElement>(null);
  const [view, setView] = useState({ x: 75, y: 65, scale: 1 });
  const [cursor, setCursorState] = useState<Point | null>(null);
  // Keyboard handlers read the cursor from this ref: Enter can arrive before
  // React renders the last pointer move, and a stale cursor drops the wire.
  const cursorRef = useRef<Point | null>(null);
  const setCursor = (p: Point | null) => {
    cursorRef.current = p;
    setCursorState(p);
    publishCursor(p);
  };
  const [draft, setDraft] = useState<Point[]>([]);
  const [horizontal, setHorizontal] = useState(true);
  const [preview, setPreview] = useState<Circuit | null>(null);
  const [hovered, setHovered] = useState(false);
  const [marquee, setMarquee] = useState<{ a: Point; b: Point } | null>(null);
  const previewRef = useRef<Circuit | null>(null);
  const drag = useRef<Drag | null>(null);
  const space = useRef(false);
  const [previewIds] = useState(() => ({ component: uid(), wire: uid() }));
  const baseShown = preview ?? doc;
  // True until the user zooms or pans; a fitted view refits when the
  // canvas changes size, while an adjusted one keeps its zoom and centre.
  const fitted = useRef(true);
  function fit() {
    const bounds = svg.current?.getBoundingClientRect();
    if (!bounds || !bounds.width || !bounds.height) return;
    const { min, max } = documentBounds(doc);
    // Leave a margin, smaller on a small canvas.
    const room = (size: number) => size - Math.min(130, size * 0.2);
    const scale = Math.max(
      MIN_SCALE,
      Math.min(
        1.35,
        room(bounds.width) / ((max.x - min.x) * GRID),
        room(bounds.height) / ((max.y - min.y) * GRID),
      ),
    );
    fitted.current = true;
    setView({
      scale,
      x:
        (bounds.width - (max.x - min.x) * GRID * scale) / 2 -
        min.x * GRID * scale,
      y:
        (bounds.height - (max.y - min.y) * GRID * scale) / 2 -
        min.y * GRID * scale,
    });
  }
  function zoom(factor: number, center?: Point) {
    const bounds = svg.current?.getBoundingClientRect();
    if (!bounds) return;
    const p = center ?? { x: bounds.width / 2, y: bounds.height / 2 };
    fitted.current = false;
    setView((v) => {
      const scale = Math.max(
        Math.min(MIN_ZOOM, v.scale),
        Math.min(MAX_SCALE, v.scale * factor),
      );
      return {
        scale,
        x: p.x - ((p.x - v.x) * scale) / v.scale,
        y: p.y - ((p.y - v.y) * scale) / v.scale,
      };
    });
  }
  /** The next leg of a wire being drawn, from its last point to `p`. */
  const leg = (p: Point) =>
    wireLeg(doc, draft.at(-1)!, p, horizontal, autoRoute);
  function finishWire(points?: Point[]) {
    const cursor = cursorRef.current;
    const path =
      points ??
      (cursor && draft.length ? [...draft, ...leg(cursor).slice(1)] : []);
    if (path.length > 1) {
      onCommit(addWire(doc, path));
      onStatus("Wire connected. Click a terminal to start another.");
    }
    setDraft([]);
  }
  const fitRef = useRef(fit);
  fitRef.current = fit;
  const docRef = useRef(doc);
  docRef.current = doc;
  useEffect(() => {
    let previous: { width: number; height: number } | null = null;
    const observer = new ResizeObserver((entries) => {
      const { width, height } = entries[0].contentRect;
      const before = previous;
      previous = { width, height };
      if (!before || (before.width === width && before.height === height))
        return;
      const hasDrawing =
        docRef.current.components.length || docRef.current.wires.length;
      if (fitted.current && hasDrawing)
        requestAnimationFrame(() => fitRef.current());
      else
        // Keep the middle of the view in the middle.
        setView((v) => ({
          ...v,
          x: v.x + (width - before.width) / 2,
          y: v.y + (height - before.height) / 2,
        }));
    });
    observer.observe(svg.current!);
    return () => observer.disconnect();
  }, []);
  const cancel = () => {
    setDraft([]);
    setMarquee(null);
    drag.current = null;
    previewRef.current = null;
    setPreview(null);
  };
  useImperativeHandle(ref, () => ({ fit, zoom, cancel, finishWire }));
  useEffect(() => {
    onZoom(view.scale);
  }, [onZoom, view.scale]);
  useEffect(() => {
    setDraft([]);
    setPreview(null);
    previewRef.current = null;
    drag.current = null;
  }, [tool, placing]);
  useEffect(() => {
    const element = svg.current!;
    const wheel = (e: WheelEvent) => {
      e.preventDefault();
      const r = element.getBoundingClientRect();
      if (e.ctrlKey || e.metaKey)
        zoom(Math.exp(-e.deltaY * 0.012), {
          x: e.clientX - r.left,
          y: e.clientY - r.top,
        });
      else {
        fitted.current = false;
        setView((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }));
      }
    };
    element.addEventListener("wheel", wheel, { passive: false });
    return () => element.removeEventListener("wheel", wheel);
  }, []);
  function world(e: { clientX: number; clientY: number }): Point {
    const r = svg.current!.getBoundingClientRect();
    return {
      x: (e.clientX - r.left - view.x) / view.scale / GRID,
      y: (e.clientY - r.top - view.y) / view.scale / GRID,
    };
  }
  function magnetic(p: Point): Point {
    let nearest = snap(p),
      best = Math.max(0.5, 9 / view.scale / GRID);
    for (const c of baseShown.components)
      for (const t of registry[c.kind].terminals) {
        const q = terminalPoint(c, t.id),
          d = distance(q, p);
        if (d < best) {
          nearest = q;
          best = d;
        }
      }
    for (const j of baseShown.junctions)
      if (distance(j.position, p) < best) {
        nearest = j.position;
        best = distance(j.position, p);
      }
    return nearest;
  }
  function connectable(p: Point) {
    return (
      doc.components.some((c) =>
        registry[c.kind].terminals.some((t) =>
          samePoint(terminalPoint(c, t.id), p),
        ),
      ) ||
      doc.junctions.some((j) => samePoint(j.position, p)) ||
      doc.wires.some((w) =>
        wirePoints(doc, w).some(
          (a, i, pts) => i < pts.length - 1 && pointOnSegment(p, a, pts[i + 1]),
        ),
      )
    );
  }
  function pointerDown(e: ReactPointerEvent<SVGSVGElement>) {
    if (e.button !== 0 && e.button !== 1) return;
    svg.current!.focus();
    const p = magnetic(world(e));
    setCursor(p);
    if (tool === "pan" || space.current || e.button === 1) {
      drag.current = {
        type: "pan",
        start: { x: e.clientX, y: e.clientY },
        view,
      };
      svg.current!.setPointerCapture(e.pointerId);
      return;
    }
    if (placing) {
      const c = {
        ...makeComponent(doc, placing, p),
        rotation: placementRotation,
        mirrored: placementMirror,
      };
      const result = placeComponent(doc, c);
      if (result.insertion.status === "blocked") {
        onStatus(result.insertion.reason);
        return;
      }
      onCommit(result.doc);
      onSelect([{ type: "component", id: c.id }]);
      onStatus(
        `${registry[placing].name} ${result.insertion.status === "ready" ? "inserted into wire" : "placed"}. Click to place another, or Escape to select.`,
      );
      return;
    }
    if (tool === "wire") {
      if (!draft.length) {
        setDraft([p]);
        onStatus(
          "Click to add a bend. Click a terminal or wire to finish. Enter finishes anywhere; Tab changes bend direction.",
        );
      } else if (!samePoint(draft.at(-1)!, p)) {
        const path = [...draft, ...leg(p).slice(1)];
        if (connectable(p)) finishWire(path);
        else setDraft(path);
      }
      return;
    }
    if (tool === "junction") {
      if (
        doc.components.some((c) =>
          registry[c.kind].terminals.some((t) =>
            samePoint(terminalPoint(c, t.id), p),
          ),
        )
      ) {
        onStatus(
          "Wires meeting at a component terminal are already connected.",
        );
        return;
      }
      const result = addJunction(doc, p);
      onCommit(result.doc);
      if (result.endpoint.type === "junction")
        onSelect([{ type: "junction", id: result.endpoint.junctionId }]);
      return;
    }
    if (tool === "label") {
      const a = {
        id: uid(),
        position: p,
        text: "Label",
        labelMode: "text" as const,
      };
      onCommit({ ...doc, annotations: [...doc.annotations, a] });
      onSelect([{ type: "annotation", id: a.id }]);
      onCancel();
      onStatus("Edit the label in the properties panel.");
      return;
    }
    const target = e.target as Element;
    const one = single(selection);
    const capture = () => svg.current!.setPointerCapture(e.pointerId);
    const bend = target.closest("[data-bend]");
    if (bend && one?.type === "wire") {
      drag.current = {
        type: "bend",
        id: one.id,
        index: Number(bend.getAttribute("data-bend")),
        base: doc,
      };
      capture();
      return;
    }
    const segment = target.closest("[data-segment]");
    if (segment && one?.type === "wire") {
      const index = Number(segment.getAttribute("data-segment"));
      const points = wirePoints(
        doc,
        doc.wires.find((w) => w.id === one.id)!,
      );
      drag.current = {
        type: "segment",
        id: one.id,
        index,
        start: world(e),
        horizontal: points[index].y === points[index + 1].y,
        base: doc,
      };
      capture();
      return;
    }
    const hit = hitItem(target);
    if (!hit) {
      // Empty canvas: drag a selection box. Shift adds to the selection.
      drag.current = {
        type: "marquee",
        start: world(e),
        additive: e.shiftKey,
        base: e.shiftKey ? selection : [],
      };
      if (!e.shiftKey) onSelect([]);
      capture();
      return;
    }
    if (e.shiftKey) {
      onSelect(
        isSelected(selection, hit.id)
          ? selection.filter((item) => item.id !== hit.id)
          : [...selection, hit],
      );
      return;
    }
    if (selection.length > 1 && isSelected(selection, hit.id)) {
      drag.current = {
        type: "group",
        items: selection,
        start: world(e),
        base: doc,
      };
      capture();
      return;
    }
    onSelect([hit]);
    if (hit.type === "component") {
      const c = doc.components.find((c) => c.id === hit.id)!;
      drag.current = {
        type: "component",
        id: c.id,
        start: world(e),
        origin: c.position,
        base: doc,
        rotation: c.rotation,
        mirrored: c.mirrored,
      };
      capture();
    } else if (hit.type === "annotation") {
      const a = doc.annotations.find((a) => a.id === hit.id)!;
      drag.current = {
        type: "annotation",
        id: a.id,
        start: world(e),
        origin: a.position,
        base: doc,
      };
      capture();
    }
  }
  function pointerMove(e: ReactPointerEvent<SVGSVGElement>) {
    const raw = world(e);
    setCursor(magnetic(raw));
    const d = drag.current;
    if (!d) return;
    if (d.type === "pan") {
      fitted.current = false;
      setView((v) => ({
        ...v,
        x: d.view.x + e.clientX - d.start.x,
        y: d.view.y + e.clientY - d.start.y,
      }));
      return;
    }
    if (d.type === "marquee") {
      setMarquee({ a: d.start, b: raw });
      const inside = itemsInside(doc, d.start, raw);
      onSelect([
        ...d.base,
        ...inside.filter((item) => !isSelected(d.base, item.id)),
      ]);
      return;
    }
    let next: Circuit;
    if (d.type === "group")
      next = moveItems(
        d.base,
        d.items,
        snap({ x: raw.x - d.start.x, y: raw.y - d.start.y }),
      );
    else if (d.type === "segment")
      next = moveWireSegment(
        d.base,
        d.id,
        d.index,
        Math.round(d.horizontal ? raw.y - d.start.y : raw.x - d.start.x),
      );
    else if (d.type === "bend")
      next = {
        ...d.base,
        wires: d.base.wires.map((w) =>
          w.id === d.id
            ? {
                ...w,
                bends: w.bends.map((p, i) => (i === d.index ? snap(raw) : p)),
              }
            : w,
        ),
      };
    else {
      const position = snap({
        x: d.origin.x + raw.x - d.start.x,
        y: d.origin.y + raw.y - d.start.y,
      });
      next =
        d.type === "component"
          ? moveComponent(d.base, d.id, {
              position,
              rotation: d.rotation,
              mirrored: d.mirrored,
            })
          : {
              ...d.base,
              annotations: d.base.annotations.map((a) =>
                a.id === d.id ? { ...a, position } : a,
              ),
            };
    }
    previewRef.current = next;
    setPreview(next);
  }
  function pointerUp(e: ReactPointerEvent<SVGSVGElement>) {
    const next = previewRef.current;
    if (next) {
      const d = drag.current;
      if (d?.type === "component") {
        const result = placeComponent(
          next,
          next.components.find((c) => c.id === d.id)!,
        );
        if (result.insertion.status === "blocked")
          onStatus(result.insertion.reason);
        else {
          onCommit(result.doc);
          if (result.insertion.status === "ready")
            onStatus(
              "Component inserted into wire. Both terminals are connected.",
            );
        }
      } else onCommit(next);
    }
    previewRef.current = null;
    setPreview(null);
    setMarquee(null);
    drag.current = null;
    if (svg.current?.hasPointerCapture(e.pointerId))
      svg.current.releasePointerCapture(e.pointerId);
  }
  // Routing searches the grid, so the preview reroutes only when its ends
  // move, not on every render.
  const lastX = draft.at(-1)?.x,
    lastY = draft.at(-1)?.y;
  const cursorX = cursor?.x,
    cursorY = cursor?.y;
  const previewLeg = useMemo(
    () =>
      lastX === undefined ||
      lastY === undefined ||
      cursorX === undefined ||
      cursorY === undefined
        ? []
        : wireLeg(
            doc,
            { x: lastX, y: lastY },
            { x: cursorX, y: cursorY },
            horizontal,
            autoRoute,
          ),
    [doc, lastX, lastY, cursorX, cursorY, horizontal, autoRoute],
  );
  const draftPoints = previewLeg.length
    ? [...draft, ...previewLeg.slice(1)]
    : draft;
  const path = (points: Point[]) =>
    points
      .map((p, i) => `${i ? "L" : "M"}${p.x * GRID},${p.y * GRID}`)
      .join(" ");
  const ghost =
    placing && cursor
      ? {
          ...makeComponent(doc, placing, cursor),
          id: previewIds.component,
          rotation: placementRotation,
          mirrored: placementMirror,
        }
      : null;
  const activeDrag = drag.current;
  const draggedComponent =
    activeDrag?.type === "component" && preview
      ? preview.components.find((c) => c.id === activeDrag.id)
      : undefined;
  const insertionPreview =
    ghost && hovered
      ? placeComponent(doc, ghost, () => previewIds.wire)
      : draggedComponent
        ? placeComponent(baseShown, draggedComponent, () => previewIds.wire)
        : null;
  const insertion = insertionPreview?.insertion;
  const shown =
    insertion?.status === "ready" ? insertionPreview!.doc : baseShown;
  const insertionHint =
    insertion?.status === "blocked"
      ? insertion.reason
      : insertion?.status === "ready"
        ? `${placing ? "Click" : "Release"} to insert into wire · Both terminals connect · Esc to cancel`
        : null;
  const oneSelected = single(selection);
  const selectedWire =
    oneSelected?.type === "wire"
      ? shown.wires.find((w) => w.id === oneSelected.id)
      : undefined;
  const empty =
    !doc.components.length && !doc.wires.length && !doc.annotations.length;
  // Far out, dots on every grid point would blur together; space them out.
  const gridStep =
    GRID * view.scale * Math.max(1, Math.ceil(6 / (GRID * view.scale)));
  return (
    <div className="canvas-shell">
      <svg
        ref={svg}
        className={`drawing-canvas tool-${placing ? "place" : tool} ${insertion?.status === "blocked" ? "insertion-blocked" : ""}`}
        tabIndex={0}
        role="application"
        aria-label="Circuit drawing canvas"
        data-testid="canvas"
        onPointerDown={pointerDown}
        onPointerMove={pointerMove}
        onPointerUp={pointerUp}
        onPointerCancel={cancel}
        onPointerEnter={() => setHovered(true)}
        onPointerLeave={() => {
          setHovered(false);
          publishCursor(null);
        }}
        onDoubleClick={() => {
          if (tool === "wire" && draft.length > 1) finishWire(draft);
        }}
        onContextMenu={(e) => {
          e.preventDefault();
          cancel();
          onCancel();
        }}
        onKeyDown={(e) => {
          const d = drag.current;
          const key = e.key.toLowerCase();
          if (
            d?.type === "component" &&
            !e.metaKey &&
            !e.ctrlKey &&
            !e.altKey &&
            (key === "r" || key === "m")
          ) {
            e.preventDefault();
            e.stopPropagation();
            if (key === "r") d.rotation = ((d.rotation ?? 0) + 90) % 360;
            else d.mirrored = !d.mirrored;
            const position =
              previewRef.current?.components.find((c) => c.id === d.id)
                ?.position ?? d.origin;
            const next = moveComponent(d.base, d.id, {
              position,
              rotation: d.rotation,
              mirrored: d.mirrored,
            });
            previewRef.current = next;
            setPreview(next);
          }
          if (e.key === " ") {
            e.preventDefault();
            space.current = true;
          }
          if (e.key === "Tab" && draft.length) {
            e.preventDefault();
            setHorizontal(!horizontal);
          }
          if (e.key === "Enter" && draft.length) {
            e.preventDefault();
            finishWire();
          }
          if (e.key === "Escape") cancel();
        }}
        onKeyUp={(e) => {
          if (e.key === " ") space.current = false;
        }}
        onBlur={() => {
          space.current = false;
        }}
      >
        <defs>
          <pattern
            id="grid"
            width={gridStep}
            height={gridStep}
            patternUnits="userSpaceOnUse"
            x={view.x}
            y={view.y}
          >
            <circle className="grid-dot" cx="0" cy="0" r=".85" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#grid)" />
        <g transform={`translate(${view.x},${view.y}) scale(${view.scale})`}>
          {shown.wires.map((w) => (
            <g
              key={w.id}
              data-wire={w.id}
              className={`wire ${isSelected(selection, w.id) ? "selected" : ""}`}
            >
              <path d={path(wirePoints(shown, w))} className="wire-hit" />
              <path d={path(wirePoints(shown, w))} className="wire-line" />
            </g>
          ))}
          {shown.components
            .filter((c) => c.id !== ghost?.id)
            .map((c) => (
              <ComponentDrawing
                key={c.id}
                component={c}
                style={doc.symbolStyle}
                selected={isSelected(selection, c.id)}
                terminals={
                  tool === "wire" || isSelected(selection, c.id) || !!placing
                }
              />
            ))}
          {shown.junctions.map((j) => (
            <g
              key={j.id}
              data-junction={j.id}
              className={isSelected(selection, j.id) ? "selected" : ""}
            >
              <circle
                cx={j.position.x * GRID}
                cy={j.position.y * GRID}
                r="10"
                fill="transparent"
              />
              <circle
                cx={j.position.x * GRID}
                cy={j.position.y * GRID}
                r="3.8"
                fill="currentColor"
              />
            </g>
          ))}
          {connectionDots(shown)
            .filter(
              (p) => !shown.junctions.some((j) => samePoint(j.position, p)),
            )
            .map((p, i) => (
              <circle
                key={"terminal-dot-" + i}
                cx={p.x * GRID}
                cy={p.y * GRID}
                r="3.8"
                fill="currentColor"
                pointerEvents="none"
              />
            ))}
          {shown.annotations.map((a) => {
            const className = `annotation ${isSelected(selection, a.id) ? "selected" : ""}`;
            if (a.labelMode !== "latex")
              return (
                <text
                  data-annotation={a.id}
                  key={a.id}
                  x={a.position.x * GRID}
                  y={a.position.y * GRID}
                  className={className}
                  dominantBaseline="middle"
                >
                  <TextLines text={a.text} x={a.position.x * GRID} />
                </text>
              );
            const { tex, error } = tryTex(() => annotationTex(a));
            return (
              <g data-annotation={a.id} key={a.id} className={className}>
                <MathLabel
                  tex={tex}
                  parseError={error}
                  source={a.text}
                  x={a.position.x * GRID}
                  y={a.position.y * GRID}
                  anchor="start"
                  fontSize={14}
                  hitArea
                />
              </g>
            );
          })}
          {selectedWire &&
            wirePoints(shown, selectedWire).map((a, i, points) => {
              const b = points[i + 1];
              if (!b || distance(a, b) < 2) return null;
              const horizontal = a.y === b.y;
              const mid = { x: (a.x + b.x) / 2, y: (a.y + b.y) / 2 };
              return (
                <rect
                  key={`segment-${i}-${points.length}`}
                  data-segment={i}
                  className={`segment-handle ${horizontal ? "horizontal" : "vertical"}`}
                  x={mid.x * GRID - (horizontal ? 7 : 3)}
                  y={mid.y * GRID - (horizontal ? 3 : 7)}
                  width={horizontal ? 14 : 6}
                  height={horizontal ? 6 : 14}
                  rx="2"
                >
                  <title>Drag to move this segment</title>
                </rect>
              );
            })}
          {selectedWire &&
            selectedWire.bends.map((p, i) => (
              <rect
                key={i}
                data-bend={i}
                x={p.x * GRID - 4}
                y={p.y * GRID - 4}
                width="8"
                height="8"
                className="bend-handle"
              />
            ))}
          {marquee && (
            <rect
              className="marquee"
              x={Math.min(marquee.a.x, marquee.b.x) * GRID}
              y={Math.min(marquee.a.y, marquee.b.y) * GRID}
              width={Math.abs(marquee.b.x - marquee.a.x) * GRID}
              height={Math.abs(marquee.b.y - marquee.a.y) * GRID}
            />
          )}
          {draftPoints.length > 1 && (
            <path className="draft-wire" d={path(draftPoints)} />
          )}
          {ghost && hovered && (
            <ComponentDrawing
              component={ghost}
              style={doc.symbolStyle}
              ghost
              terminals
            />
          )}
          {insertion?.status === "ready" &&
            insertion.terminals.map((p, i) => (
              <circle
                key={i}
                data-insertion-terminal={i}
                className="insertion-terminal"
                cx={p.x * GRID}
                cy={p.y * GRID}
                r="7"
              />
            ))}
          {cursor && hovered && tool === "wire" && (
            <circle
              className="snap-target"
              cx={cursor.x * GRID}
              cy={cursor.y * GRID}
              r={connectable(cursor) ? 7 : 4}
            />
          )}
        </g>
      </svg>
      {empty && !placing && tool === "select" && (
        <div className="empty-state">
          <div className="empty-circuit">
            <svg viewBox="0 0 100 52" aria-hidden="true">
              <path
                d="M8 40V12H32l3-7 6 14 6-14 6 14 3-7h36v28H8M68 32v16m6-16v16"
                fill="none"
                stroke="currentColor"
                strokeWidth="1.8"
              />
            </svg>
          </div>
          <h1>Your next circuit starts here.</h1>
          <p>
            Choose a component from the library,
            <br />
            then click the grid to place it.
          </p>
          <button className="text-button" onClick={onExample}>
            Explore an example
          </button>
        </div>
      )}
      <div className="canvas-hint" role="status" aria-live="polite">
        {insertionHint ??
          (placing
            ? `${registry[placing].name} · Click to place · R to rotate · Esc to finish`
            : draft.length
              ? "Click to bend · Enter to finish · Tab to flip bend"
              : "Space + drag to pan · Pinch to zoom")}
      </div>
    </div>
  );
});
