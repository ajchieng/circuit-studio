import { describe, expect, it } from "vitest";
import { componentLabelTex, documentTex, labelToTex } from "./math";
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
  it("reads a bare % as a percent sign, as the export does", () => {
    expect(labelToTex("50%")).toBe("\\text{50\\%}");
    expect(labelToTex("$5\\%$")).toBe("{5\\%}");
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
  it("drops links, scripts and styling that TeX can inject", () => {
    const result = renderTex(
      '\\mmlToken{mi}[href="javascript:alert(1)" style="fill:red" class="x" id="y"]{Z}' +
        '\\mmlToken{mi}[mathcolor="url(javascript:1)" mathbackground="url(#a)"]{Q}',
    );
    expect(result.error).toBeUndefined();
    expect(result.markup).toContain("<path");
    expect(result.markup).not.toMatch(
      /<a\b|href|javascript|url\(|style=|class=|id=|data-/,
    );
  });
  it("loads extra font files for symbols outside the core font", async () => {
    for (const tex of ["\\mathbb{R}", "\\ell", "\\mathcal{L}", "\\text{é}"]) {
      let result = renderTex(tex);
      while (result.pending) {
        await result.pending;
        result = renderTex(tex);
      }
      expect(result.error, tex).toBeUndefined();
      expect(result.markup, tex).toContain("<path");
    }
  });
});

describe("Drawing TeX", () => {
  it("lists every LaTeX-mode label, including flow labels", () => {
    const doc = emptyCircuit();
    const r = makeComponent(doc, "resistor", { x: 0, y: 0 });
    r.labelMode = "latex";
    r.reference = "$R_1$";
    r.value = "";
    r.voltageLabel = "$v_R$";
    const plain = makeComponent(doc, "resistor", { x: 4, y: 0 });
    plain.reference = "R2";
    doc.components.push(r, plain);
    expect(documentTex(doc)).toEqual(["{R_1}", "{v_R}"]);
  });
});
