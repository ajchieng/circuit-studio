import { describe, expect, it } from "vitest";
import { examples } from "../core/examples";
import { componentBounds, GRID } from "../core/model";
import { mathReady } from "./MathLabel";
import {
  circuitMarkup,
  circuitSvg,
  estimateBox,
  MARGIN,
} from "./StaticCircuit";

const example = (name: string) =>
  examples.find((e) => e.name === name)!.build();

describe("image export drawing", () => {
  it("draws every wire, part and label without editing affordances", () => {
    const doc = example("RC low-pass filter");
    const markup = circuitMarkup(doc);
    expect(markup.match(/class="wire-line"/g)).toHaveLength(doc.wires.length);
    expect(markup.match(/class="circuit-component"/g)).toHaveLength(
      doc.components.length,
    );
    for (const c of doc.components)
      if (c.reference) expect(markup).toContain(`>${c.reference}</tspan>`);
    expect(markup).not.toMatch(/data-|component-hit|class="terminal"|<title>/);
  });
  it("frames the drawing with a margin and explicit colors", () => {
    const doc = example("RC low-pass filter");
    const box = estimateBox(doc);
    const { svg, width, height } = circuitSvg(circuitMarkup(doc), box);
    expect(width).toBe(Math.ceil(box.width + 2 * MARGIN));
    expect(height).toBe(Math.ceil(box.height + 2 * MARGIN));
    expect(svg).toMatch(
      new RegExp(`^<svg [^>]*viewBox="${box.x - MARGIN} ${box.y - MARGIN} `),
    );
    expect(svg).toContain("<style>");
    expect(svg).not.toContain("currentColor");
    // Every part's body lies inside the estimated frame.
    for (const c of doc.components) {
      const b = componentBounds(c);
      expect(b.min.x * GRID).toBeGreaterThanOrEqual(box.x);
      expect(b.max.y * GRID).toBeLessThanOrEqual(box.y + box.height);
    }
  });
  it("draws LaTeX labels as math paths in plain groups", async () => {
    await mathReady();
    const markup = circuitMarkup(example("Common-emitter amplifier"));
    expect(markup).toMatch(/<g class="annotation" transform="translate\(/);
    expect(markup).toMatch(/aria-label="\$V_\{CC\}\$"><g/);
    expect(markup).not.toContain("<svg");
  });
  it("matches the reference drawing of the RC filter", async () => {
    const doc = example("RC low-pass filter");
    const { svg } = circuitSvg(circuitMarkup(doc), estimateBox(doc));
    await expect(svg).toMatchFileSnapshot("__snapshots__/rc-filter.svg");
  });
});
