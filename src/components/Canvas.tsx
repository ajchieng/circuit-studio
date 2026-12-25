import {
  forwardRef,
  useEffect,
  useImperativeHandle,
  useRef,
  useState,
  type PointerEvent as ReactPointerEvent,
} from "react";
import { ComponentDrawing } from "./Symbol";
import { publishCursor } from "./CursorReadout";
import { MathLabel } from "./MathLabel";
import { annotationTex, tryTex } from "../core/math";
import { placeComponent } from "../core/insertion";
import {
  GRID,
  connectionDots,
  addJunction,
  addWire,
  distance,
  documentBounds,
  makeComponent,
  moveComponent,
  orthogonal,
  pointOnSegment,
  registry,
  samePoint,
  snap,
  terminalPoint,
  uid,
  wirePoints,
  type Circuit,
  type Kind,
  type Point,
  type Selection,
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
  | { type: "bend"; id: string; index: number; base: Circuit };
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
  const previewRef = useRef<Circuit | null>(null);
  const drag = useRef<Drag | null>(null);
  const space = useRef(false);
  const [previewIds] = useState(() => ({ component: uid(), wire: uid() }));
  const baseShown = preview ?? doc;
  function fit() {
    const bounds = svg.current?.getBoundingClientRect();
    if (!bounds) return;
    const { min, max } = documentBounds(doc);
    const scale = Math.min(
      1.35,
      (bounds.width - 130) / ((max.x - min.x) * GRID),
      (bounds.height - 130) / ((max.y - min.y) * GRID),
    );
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
    setView((v) => {
      const scale = Math.max(0.3, Math.min(3, v.scale * factor));
      return {
        scale,
        x: p.x - ((p.x - v.x) * scale) / v.scale,
        y: p.y - ((p.y - v.y) * scale) / v.scale,
      };
    });
  }
  function finishWire(points?: Point[]) {
    const cursor = cursorRef.current;
    const path =
      points ??
      (cursor && draft.length
        ? [
            ...draft,
            ...orthogonal([draft.at(-1)!, cursor], horizontal).slice(1),
          ]
        : []);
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
    let previous = "";
    const observer = new ResizeObserver((entries) => {
      const box = entries[0].contentRect;
      const size = box.width + ":" + box.height;
      if (
        previous &&
        size !== previous &&
        (docRef.current.components.length || docRef.current.wires.length)
      )
        requestAnimationFrame(() => fitRef.current());
      previous = size;
    });
    observer.observe(svg.current!);
    return () => observer.disconnect();
  }, []);
  const cancel = () => {
    setDraft([]);
    drag.current = null;
    previewRef.current = null;
    setPreview(null);
  };
  useImperativeHandle(ref, () => ({ fit, zoom, cancel, finishWire }));
  useEffect(() => {
    onZoom(view.scale);
  }, [view.scale]);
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
      else setView((v) => ({ ...v, x: v.x - e.deltaX, y: v.y - e.deltaY }));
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
      onSelect({ type: "component", id: c.id });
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
        const path = [
          ...draft,
          ...orthogonal([draft.at(-1)!, p], horizontal).slice(1),
        ];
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
      onSelect({
        type: "junction",
        id:
          result.endpoint.type === "junction" ? result.endpoint.junctionId : "",
      });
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
      onSelect({ type: "annotation", id: a.id });
      onCancel();
      onStatus("Edit the label in the properties panel.");
      return;
    }
    const target = e.target as Element;
    const bend = target.closest("[data-bend]");
    if (bend && selection?.type === "wire") {
      drag.current = {
        type: "bend",
        id: selection.id,
        index: Number(bend.getAttribute("data-bend")),
        base: doc,
      };
      svg.current!.setPointerCapture(e.pointerId);
      return;
    }
    const comp = target.closest("[data-component]");
    if (comp) {
      const c = doc.components.find(
        (c) => c.id === comp.getAttribute("data-component"),
      )!;
      onSelect({ type: "component", id: c.id });
      drag.current = {
        type: "component",
        id: c.id,
        start: world(e),
        origin: c.position,
        base: doc,
        rotation: c.rotation,
        mirrored: c.mirrored,
      };
      svg.current!.setPointerCapture(e.pointerId);
      return;
    }
    const anno = target.closest("[data-annotation]");
    if (anno) {
      const a = doc.annotations.find(
        (a) => a.id === anno.getAttribute("data-annotation"),
      )!;
      onSelect({ type: "annotation", id: a.id });
      drag.current = {
        type: "annotation",
        id: a.id,
        start: world(e),
        origin: a.position,
        base: doc,
      };
      svg.current!.setPointerCapture(e.pointerId);
      return;
    }
    const junction = target.closest("[data-junction]");
    if (junction) {
      onSelect({
        type: "junction",
        id: junction.getAttribute("data-junction")!,
      });
      return;
    }
    const wire = target.closest("[data-wire]");
    onSelect(
      wire ? { type: "wire", id: wire.getAttribute("data-wire")! } : null,
    );
  }
  function pointerMove(e: ReactPointerEvent<SVGSVGElement>) {
    const raw = world(e);
    setCursor(magnetic(raw));
    const d = drag.current;
    if (!d) return;
    if (d.type === "pan") {
      setView((v) => ({
        ...v,
        x: d.view.x + e.clientX - d.start.x,
        y: d.view.y + e.clientY - d.start.y,
      }));
      return;
    }
    let next: Circuit;
    if (d.type === "bend")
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
    drag.current = null;
    if (svg.current?.hasPointerCapture(e.pointerId))
      svg.current.releasePointerCapture(e.pointerId);
  }
  const draftPoints =
    cursor && draft.length
      ? [...draft, ...orthogonal([draft.at(-1)!, cursor], horizontal).slice(1)]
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
  const empty =
    !doc.components.length && !doc.wires.length && !doc.annotations.length;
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
            width={GRID * view.scale}
            height={GRID * view.scale}
            patternUnits="userSpaceOnUse"
            x={view.x}
            y={view.y}
          >
            <circle cx="0" cy="0" r=".85" fill="#cbd1da" />
          </pattern>
        </defs>
        <rect width="100%" height="100%" fill="url(#grid)" />
        <g transform={`translate(${view.x},${view.y}) scale(${view.scale})`}>
          {shown.wires.map((w) => (
            <g
              key={w.id}
              data-wire={w.id}
              className={`wire ${selection?.id === w.id ? "selected" : ""}`}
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
                selected={selection?.id === c.id}
                terminals={
                  tool === "wire" || selection?.id === c.id || !!placing
                }
              />
            ))}
          {shown.junctions.map((j) => (
            <g
              key={j.id}
              data-junction={j.id}
              className={selection?.id === j.id ? "selected" : ""}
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
            const className = `annotation ${selection?.id === a.id ? "selected" : ""}`;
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
                  {a.text}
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
          {selection?.type === "wire" &&
            shown.wires
              .find((w) => w.id === selection.id)
              ?.bends.map((p, i) => (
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
