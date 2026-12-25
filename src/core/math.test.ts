import { describe, expect, it } from "vitest";
import { componentLabelTex, labelToTex } from "./math";
import { renderTex } from "./mathEngine";
import { emptyCircuit, makeComponent } from "./model";

describe("LaTeX label conversion", () => {
  it("keeps math and wraps surrounding text", () => {
    expect(labelToTex("$R_1$")).toBe("{R_1}");
    expect(labelToTex("Gain $A_v$")).toBe("\\text{Gain }{A_v}");
    expect(labelToTex("$v_{out}$ node")).toBe("{v_{out}}\\text{ node}");
    expect(labelToTex("\\(V_{CC}\\)")).toBe("{V_{CC}}");
    expect(labelToTex("VCC")).toBe("\\text{VCC}");
  });
  it("treats \\$ as a literal dollar sign, including inside math", () => {
    expect(labelToTex("Cost \\$5")).toBe("\\text{Cost \\$5}");
    expect(labelToTex("$a\\$b$")).toBe("{a\\$b}");
  });
  it("turns ties into spaces and rejects unclosed math", () => {
    expect(labelToTex("10~k")).toBe("\\text{10 k}");
    expect(() => labelToTex("$R_1")).toThrow("Unclosed $");
    expect(() => labelToTex("\\(x")).toThrow("Unclosed");
  });
  it("joins a component's reference and value like the exporter", () => {
    const c = makeComponent(emptyCircuit(), "resistor", { x: 0, y: 0 });
    c.reference = "$R_1$";
    c.value = "$10\\,\\mathrm{k}\\Omega$";
    expect(componentLabelTex(c)).toBe(
      "{R_1}\\enspace {10\\,\\mathrm{k}\\Omega}",
    );
  });
});

describe("MathJax rendering", () => {
  it("draws math as SVG paths sized in thousandths of an em", () => {
    const result = renderTex("V_{in}");
    expect(result.error).toBeUndefined();
    expect(result.markup).toContain("<path");
    expect(result.markup).not.toContain("<svg");
    expect(result.viewBox[2]).toBeGreaterThan(1000);
  });
  it("keeps spaced math on one line", () => {
    const spaced = renderTex("10\\,\\mathrm{k}\\Omega");
    const digits = renderTex("10");
    expect(spaced.viewBox[2]).toBeGreaterThan(digits.viewBox[2] * 2);
    expect(spaced.viewBox[3]).toBeLessThan(1000);
  });
  it("reports unknown commands as errors", () => {
    expect(renderTex("\\badcommand{x}").error).toContain("badcommand");
  });
});
