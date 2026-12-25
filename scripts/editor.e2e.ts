import { test, expect, type Page } from "@playwright/test";
import { readFile, mkdir } from "node:fs/promises";
import { resolve } from "node:path";
const artifacts = resolve("test-results/qa");
const clickGrid = async (page: Page, x: number, y: number) =>
  page
    .getByTestId("canvas")
    .click({ position: { x: 75 + 20 * x, y: 65 + 20 * y } });
async function wire(page: Page, points: [number, number][]) {
  await page.getByRole("button", { name: "Wire (W)", exact: true }).click();
  for (const [x, y] of points) await clickGrid(page, x, y);
  await page.keyboard.press("Escape");
}
test.beforeEach(async ({ page }) => {
  await page.goto("/");
});
test("draw an RC circuit, edit, save, reopen, and export through the interface", async ({
  page,
}) => {
  await page.getByRole("button", { name: "DC voltage", exact: true }).click();
  await page.keyboard.press("r");
  await clickGrid(page, 4, 10);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Resistor", exact: true }).click();
  await clickGrid(page, 12, 5);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Capacitor", exact: true }).click();
  await page.keyboard.press("r");
  await clickGrid(page, 20, 10);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Ground", exact: true }).click();
  await clickGrid(page, 4, 17);
  await page.keyboard.press("Escape");
  await wire(page, [
    [4, 7],
    [4, 5],
    [9, 5],
  ]);
  await wire(page, [
    [15, 5],
    [20, 5],
    [20, 7],
  ]);
  await wire(page, [
    [4, 13],
    [4, 15],
    [20, 15],
    [20, 13],
  ]);
  await wire(page, [
    [4, 15],
    [4, 17],
  ]);
  await expect(page.locator("[data-component]")).toHaveCount(4);
  await page.getByRole("button", { name: "Select (V)", exact: true }).click();
  await clickGrid(page, 12, 5);
  await page.getByLabel("Component value", { exact: true }).fill("2.2 kΩ");
  await page.getByLabel("Component value", { exact: true }).blur();
  const downloadEvent = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Save project (⌘S)", exact: true })
    .click();
  const download = await downloadEvent;
  const projectPath = (await download.path())!;
  const data = JSON.parse(await readFile(projectPath, "utf8"));
  expect(data.components).toHaveLength(4);
  expect(data.wires.length).toBeGreaterThanOrEqual(4);
  expect(data.junctions).toHaveLength(1);
  expect(data.components[1].value).toBe("2.2 kΩ");
  await page
    .getByRole("button", { name: "New circuit (⌘N)", exact: true })
    .click();
  await expect(page.locator("[data-component]")).toHaveCount(0);
  const chooserEvent = page.waitForEvent("filechooser");
  await page
    .getByRole("button", { name: "Open project (⌘O)", exact: true })
    .click();
  await (await chooserEvent).setFiles(projectPath);
  await expect(page.locator("[data-component]")).toHaveCount(4);
  await page.getByRole("button", { name: /Export LaTeX/ }).click();
  const code = await page.getByLabel("Generated LaTeX").inputValue();
  expect(code).toContain("2.2 k");
  expect(code).toContain("\\fill");
  await mkdir(artifacts, { recursive: true });
  const exported = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save .tex", exact: true }).click();
  await (await exported).saveAs(resolve(artifacts, "ui-drawn-rc.tex"));
});
test("move, rotate, mirror, duplicate, undo and redo a component", async ({
  page,
}) => {
  await page
    .getByRole("button", { name: "NPN transistor", exact: true })
    .click();
  await clickGrid(page, 10, 10);
  await page.keyboard.press("Escape");
  await clickGrid(page, 10, 10);
  await page.keyboard.press("r");
  await expect(
    page.getByRole("button", { name: "90°", exact: true }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Mirror", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "Mirror", exact: true }),
  ).toHaveAttribute("aria-pressed", "true");
  await page.getByLabel("Component X position").fill("13");
  await page.getByLabel("Component X position").blur();
  await page.getByRole("button", { name: "Duplicate", exact: true }).click();
  await expect(page.locator("[data-component]")).toHaveCount(2);
  await page.getByRole("button", { name: "Undo (⌘Z)", exact: true }).click();
  await expect(page.locator("[data-component]")).toHaveCount(1);
  await page.getByRole("button", { name: "Redo (⇧⌘Z)", exact: true }).click();
  await expect(page.locator("[data-component]")).toHaveCount(2);
});
test("keeps the drawing when opening corrupt files and cancelling unsaved changes", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Resistor", exact: true }).click();
  await clickGrid(page, 8, 8);
  await page.keyboard.press("Escape");
  const event = page.waitForEvent("filechooser");
  await page
    .getByRole("button", { name: "Open project (⌘O)", exact: true })
    .click();
  await (
    await event
  ).setFiles({
    name: "broken.ctikz.json",
    mimeType: "application/json",
    buffer: Buffer.from('{"version":900}'),
  });
  await expect(page.getByRole("alert")).toContainText(
    "Unsupported project version",
  );
  await expect(page.locator("[data-component]")).toHaveCount(1);
  await page
    .getByRole("button", { name: "New circuit (⌘N)", exact: true })
    .click();
  await expect(page.getByRole("alertdialog")).toBeVisible();
  await page.getByRole("button", { name: "Cancel", exact: true }).click();
  await expect(page.locator("[data-component]")).toHaveCount(1);
});
test("examples and export fit large and minimum desktop windows", async ({
  page,
}) => {
  await mkdir(artifacts, { recursive: true });
  await page.screenshot({ path: resolve(artifacts, "empty.png") });
  await page.getByRole("button", { name: "Examples", exact: true }).click();
  await page
    .getByRole("button", { name: /Inverting amplifier An op-amp/ })
    .click();
  await expect(page.locator("[data-component]")).toHaveCount(4);
  await page.waitForTimeout(180);
  await page.screenshot({ path: resolve(artifacts, "editor.png") });
  await page.getByRole("button", { name: /Export LaTeX/ }).click();
  await page.waitForTimeout(200);
  await page.screenshot({ path: resolve(artifacts, "export.png") });
  await page.setViewportSize({ width: 1000, height: 640 });
  await page.waitForTimeout(200);
  await page.screenshot({ path: resolve(artifacts, "compact.png") });
  const overflow = await page.evaluate(
    () => document.documentElement.scrollWidth > innerWidth,
  );
  expect(overflow).toBe(false);
  await expect(
    page.getByRole("button", { name: "Save .tex", exact: true }),
  ).toBeVisible();
});
test("typing into a field undoes as one step and keeps the selection", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Resistor", exact: true }).click();
  await clickGrid(page, 8, 8);
  await page.keyboard.press("Escape");
  await clickGrid(page, 8, 8);
  const value = page.getByLabel("Component value");
  await value.fill("");
  await value.pressSequentially("47 kΩ");
  await value.blur();
  await page.getByLabel("Component reference").fill("RLOAD");
  await page.getByLabel("Component reference").blur();
  const undoButton = page.getByRole("button", {
    name: "Undo (⌘Z)",
    exact: true,
  });
  await undoButton.click();
  await expect(page.getByLabel("Component reference")).toHaveValue("R1");
  await expect(value).toHaveValue("47 kΩ");
  await undoButton.click();
  await expect(value).toHaveValue("1 kΩ");
  await page.getByRole("button", { name: "Redo (⇧⌘Z)", exact: true }).click();
  await expect(value).toHaveValue("47 kΩ");
});
test("the status bar switches symbol style and shows the pointer position", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Resistor", exact: true }).click();
  await clickGrid(page, 8, 8);
  await page.keyboard.press("Escape");
  await expect(page.getByLabel("Pointer position")).toHaveText("x 8, y 8");
  const toggle = page.getByRole("button", { name: "American symbols" });
  await toggle.click();
  await expect(
    page.getByRole("button", { name: "European symbols" }),
  ).toBeVisible();
  await expect(page.getByLabel("Symbol style")).toHaveValue("european");
  await page.getByRole("button", { name: /Export LaTeX/ }).click();
  await expect(page.getByLabel("Generated LaTeX")).toHaveValue(
    /\[european, voltage dir=RP\]/,
  );
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Undo (⌘Z)", exact: true }).click();
  await expect(
    page.getByRole("button", { name: "American symbols" }),
  ).toBeVisible();
});
test("the browser version restores the last drawing after a reload", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Resistor", exact: true }).click();
  await clickGrid(page, 8, 8);
  await page.keyboard.press("Escape");
  await page.getByLabel("Project name").fill("Bench supply");
  await page.getByLabel("Project name").blur();
  await page.reload();
  await expect(page.locator("[data-component]")).toHaveCount(1);
  await expect(
    page.getByRole("status").filter({ hasText: "Restored" }),
  ).toHaveText("Restored your last drawing.");
  await expect(page.getByText("Bench supply").first()).toBeVisible();
  await expect(page.getByText("Edited", { exact: true })).toBeVisible();
  await page
    .getByRole("button", { name: "New circuit (⌘N)", exact: true })
    .click();
  await page
    .getByRole("button", { name: "Discard changes", exact: true })
    .click();
  await expect(page.locator("[data-component]")).toHaveCount(0);
  await page.waitForTimeout(700);
  await page.reload();
  await expect(page.locator("[data-component]")).toHaveCount(0);
  await expect(page.getByText("Nothing leaves your browser")).toBeVisible();
});
test("LaTeX labels are previewed as math on the canvas", async ({ page }) => {
  await page.getByRole("button", { name: "Label (T)", exact: true }).click();
  await clickGrid(page, 6, 6);
  await page.getByLabel("Annotation label format").selectOption("latex");
  await page.getByLabel("Annotation text").fill("$v_{out}$");
  const label = page.locator("[data-annotation]");
  await expect(label.locator("svg path").first()).toBeAttached();
  await expect(label.locator("svg")).toHaveAttribute("aria-label", "$v_{out}$");
  await page.getByLabel("Annotation text").fill("$v_{out}");
  await expect(label.locator("text.math-error")).toHaveText(/\$v_\{out\}/);
  await page.getByRole("button", { name: /Export LaTeX/ }).click();
  await expect(page.getByLabel("Generated LaTeX")).toHaveValue(
    /\{\$v_\{out\}\}/,
  );
});
const gridPoint = async (page: Page, x: number, y: number) => {
  const box = (await page.getByTestId("canvas").boundingBox())!;
  return { x: box.x + 75 + 20 * x, y: box.y + 65 + 20 * y };
};
async function dragGrid(
  page: Page,
  from: [number, number],
  to: [number, number],
) {
  const a = await gridPoint(page, ...from),
    b = await gridPoint(page, ...to);
  await page.mouse.move(a.x, a.y);
  await page.mouse.down();
  await page.mouse.move((a.x + b.x) / 2, (a.y + b.y) / 2, { steps: 4 });
  await page.mouse.move(b.x, b.y, { steps: 4 });
  await page.mouse.up();
}
async function place(page: Page, part: string, x: number, y: number) {
  await page.getByRole("button", { name: part, exact: true }).click();
  await clickGrid(page, x, y);
  await page.keyboard.press("Escape");
}
const inspector = (page: Page) =>
  page.getByRole("complementary", {
    name: "Properties",
  });
test("box select, copy, paste, and undo a multi-delete", async ({
  page,
  context,
}) => {
  await context.grantPermissions(["clipboard-read", "clipboard-write"]);
  await place(page, "Resistor", 8, 8);
  await place(page, "Resistor", 16, 8);
  await wire(page, [
    [11, 8],
    [13, 8],
  ]);
  await dragGrid(page, [3, 4], [22, 12]);
  await expect(inspector(page).getByText("3 items selected")).toBeVisible();
  await expect(
    inspector(page).getByText("2 components, 1 wire", { exact: true }),
  ).toBeVisible();
  await page.keyboard.press("ControlOrMeta+C");
  await expect(page.locator(".status-message")).toHaveText("Copied 3 items.");
  await page.keyboard.press("ControlOrMeta+V");
  await expect(page.locator("[data-component]")).toHaveCount(4);
  await expect(page.locator("[data-wire]")).toHaveCount(2);
  await expect(page.getByText("R4", { exact: true }).first()).toBeAttached();
  await page.keyboard.press("ControlOrMeta+A");
  await expect(inspector(page).getByText("6 items selected")).toBeVisible();
  await page.keyboard.press("Delete");
  await expect(page.locator("[data-component]")).toHaveCount(0);
  await expect(page.locator("[data-wire]")).toHaveCount(0);
  await page.keyboard.press("ControlOrMeta+Z");
  await expect(page.locator("[data-component]")).toHaveCount(4);
  await expect(page.locator("[data-wire]")).toHaveCount(2);
});
test("shift-click, drag, and nudge several parts together", async ({
  page,
}) => {
  await place(page, "Resistor", 8, 8);
  await place(page, "Capacitor", 16, 8);
  await clickGrid(page, 8, 8);
  await page.keyboard.down("Shift");
  await clickGrid(page, 16, 8);
  await expect(inspector(page).getByText("2 items selected")).toBeVisible();
  await clickGrid(page, 16, 8);
  await page.keyboard.up("Shift");
  await expect(
    inspector(page).getByRole("heading", { name: "Resistor" }),
  ).toBeVisible();
  await page.keyboard.down("Shift");
  await clickGrid(page, 16, 8);
  await page.keyboard.up("Shift");
  await dragGrid(page, [8, 8], [8, 11]);
  await expect(inspector(page).getByText("2 items selected")).toBeVisible();
  await page.keyboard.press("ArrowRight");
  await page.getByRole("button", { name: "Rotate", exact: true }).click();
  await page.keyboard.press("Escape");
  await clickGrid(page, 17, 11);
  await expect(page.getByLabel("Component X position")).toHaveValue("17");
  await expect(page.getByLabel("Component Y position")).toHaveValue("11");
  await expect(
    page.getByRole("button", { name: "90°", exact: true }),
  ).toBeVisible();
  // The drag, the nudge, and the rotation are separate undo steps.
  await page.keyboard.press("Escape");
  for (let i = 0; i < 3; i++) await page.keyboard.press("ControlOrMeta+Z");
  await clickGrid(page, 16, 8);
  await expect(page.getByLabel("Component X position")).toHaveValue("16");
});
test("drag a wire segment sideways", async ({ page }) => {
  await page.getByRole("button", { name: "Wire (W)", exact: true }).click();
  for (const [x, y] of [
    [4, 4],
    [10, 4],
    [10, 10],
  ])
    await clickGrid(page, x, y);
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-wire]")).toHaveCount(1);
  await clickGrid(page, 7, 4);
  await expect(page.locator(".bend-handle")).toHaveCount(1);
  await expect(page.locator("[data-segment]")).toHaveCount(2);
  await dragGrid(page, [10, 7], [13, 7]);
  await expect(page.locator(".bend-handle")).toHaveCount(2);
  await page.keyboard.press("ControlOrMeta+Z");
  await expect(page.locator(".bend-handle")).toHaveCount(1);
});
test("new parts place, connect, and export voltage and current labels", async ({
  page,
}) => {
  await page.getByPlaceholder("Find a component…").fill("pot");
  await place(page, "Potentiometer", 10, 8);
  await page.getByPlaceholder("Find a component…").fill("");
  await place(page, "VCC rail", 10, 2);
  await wire(page, [
    [10, 2],
    [10, 6],
  ]);
  await expect(page.locator("[data-wire]")).toHaveCount(1);
  await clickGrid(page, 10, 8);
  await page.getByLabel("Voltage label").fill("v_R");
  await page.getByLabel("Current label").fill("i_R");
  await page.getByRole("button", { name: "Reverse current direction" }).click();
  await expect(page.locator(".flow-labels text")).toHaveCount(4);
  await page.getByRole("button", { name: /Export LaTeX/ }).click();
  const latex = page.getByLabel("Generated LaTeX");
  await expect(latex).toHaveValue(
    /to\[pR, v_<=\{v\\_R\}, i<\^=\{i\\_R\}, name=RV1\]/,
  );
  await expect(latex).toHaveValue(/\\draw \(RV1\.wiper\) \|- \(3,-1\.8\);/);
  await expect(latex).toHaveValue(/\\node\[vcc, rotate=0\]/);
});
test("export the drawing as SVG, PNG, and PDF files", async ({ page }) => {
  await page.getByRole("button", { name: "Examples", exact: true }).click();
  await page.getByRole("button", { name: /Common-emitter amplifier/ }).click();
  await page.getByRole("button", { name: /Export LaTeX/ }).click();
  await page.getByRole("tab", { name: "Image" }).click();
  const preview = page.getByAltText("Preview of the exported image");
  await expect(preview).toBeVisible();
  await mkdir(artifacts, { recursive: true });
  const save = async (format: string) => {
    await page.getByRole("button", { name: format, exact: true }).click();
    const download = page.waitForEvent("download");
    await page
      .getByRole("button", { name: `Save .${format.toLowerCase()}` })
      .click();
    const file = resolve(artifacts, (await download).suggestedFilename());
    await (await download).saveAs(file);
    return readFile(file);
  };
  const svg = (await save("SVG")).toString();
  expect(svg).toMatch(/^<svg xmlns="http:\/\/www.w3.org\/2000\/svg"/);
  expect(svg).toContain('class="wire-line"');
  // LaTeX labels are drawn as paths; nothing interactive is left behind.
  expect(svg).toMatch(/aria-label="\$V_\{CC\}\$"[^>]*><g/);
  expect(svg).not.toMatch(/data-component|component-hit|<title>/);
  const [, width, height] = svg.match(/width="(\d+)" height="(\d+)"/)!;

  await page.getByRole("button", { name: "PNG", exact: true }).click();
  await page.getByLabel("Resolution").selectOption("3");
  const png = await save("PNG");
  expect([...png.subarray(0, 8)]).toEqual([
    0x89, 0x50, 0x4e, 0x47, 0x0d, 0x0a, 0x1a, 0x0a,
  ]);
  const size = await page.evaluate(
    async (bytes) => {
      const bitmap = await createImageBitmap(
        new Blob([new Uint8Array(bytes)], { type: "image/png" }),
      );
      return [bitmap.width, bitmap.height];
    },
    [...png],
  );
  expect(size).toEqual([Number(width) * 3, Number(height) * 3]);

  const pdf = await save("PDF");
  expect(pdf.subarray(0, 5).toString()).toBe("%PDF-");
  // Vector text in the embedded font, not a picture of the drawing.
  expect(pdf.toString("latin1")).toContain("/FontFile2");
  expect(pdf.toString("latin1")).not.toContain("/Subtype /Image");
});
test("wires route around parts unless auto-route is off", async ({ page }) => {
  const resistor = async (x: number, y: number) => {
    await page.getByRole("button", { name: "Resistor", exact: true }).click();
    await clickGrid(page, x, y);
    await page.keyboard.press("Escape");
  };
  const straightThrough = async (y: number) => {
    await page.getByRole("button", { name: "Wire (W)", exact: true }).click();
    await clickGrid(page, 4, y);
    await clickGrid(page, 16, y);
    await page.keyboard.press("Enter");
  };
  const corners = async (index: number) =>
    (
      (await page
        .locator("[data-wire] .wire-line")
        .nth(index)
        .getAttribute("d")) ?? ""
    )
      .split(/[ML]/)
      .filter(Boolean).length;
  await resistor(10, 6);
  await resistor(10, 12);
  // Drawn straight through the first resistor, the wire goes around it.
  await straightThrough(6);
  await expect(page.locator("[data-wire]")).toHaveCount(1);
  expect(await corners(0)).toBe(4);
  // With auto-route off, it runs straight through the second.
  await page.getByRole("button", { name: "Auto-route on" }).click();
  await straightThrough(12);
  await expect(page.locator("[data-wire]")).toHaveCount(2);
  expect(await corners(1)).toBe(2);
  // The choice is a preference: it survives a reload.
  await page.reload();
  await expect(
    page.getByRole("button", { name: "Auto-route off" }),
  ).toBeVisible();
});
test("dark mode themes the workspace but not the exports", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.getByRole("button", { name: "Examples", exact: true }).click();
  await page.getByRole("button", { name: /Common-emitter amplifier/ }).click();
  const color = (selector: string, property: string) =>
    page
      .locator(selector)
      .first()
      .evaluate(
        (element, name) => getComputedStyle(element).getPropertyValue(name),
        property,
      );
  const luminance = (rgb: string) => {
    const [r, g, b] = rgb.match(/\d+/g)!.map(Number);
    return 0.2126 * r + 0.7152 * g + 0.0722 * b;
  };
  // Dark paper, light schematic strokes.
  expect(
    luminance(await color(".drawing-area", "background-color")),
  ).toBeLessThan(40);
  expect(luminance(await color(".drawing-canvas", "color"))).toBeGreaterThan(
    200,
  );
  expect(luminance(await color(".grid-dot", "fill"))).toBeLessThan(90);

  await page.getByRole("button", { name: /Export LaTeX/ }).click();
  await page.getByRole("tab", { name: "Image" }).click();
  await expect(
    page.getByAltText("Preview of the exported image"),
  ).toBeVisible();
  expect(await color(".image-preview", "background-color")).toBe(
    "rgb(255, 255, 255)",
  );
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save .svg" }).click();
  await mkdir(artifacts, { recursive: true });
  const file = resolve(artifacts, "dark-mode.svg");
  await (await download).saveAs(file);
  const svg = (await readFile(file)).toString();
  expect(svg).toContain('color="#000000"');
  expect(svg).not.toMatch(/var\(--|currentColor/);
});
