import { test, expect, type Page } from "@playwright/test";
import { mkdir, readFile } from "node:fs/promises";
import { resolve } from "node:path";
import type { Circuit } from "../src/core/model";

const artifacts = resolve("test-results/qa");
const components = (page: Page) => page.locator("[data-component]:not(.ghost)");
async function gridPosition(page: Page, x: number, y: number) {
  const bounds = (await page.getByTestId("canvas").boundingBox())!;
  return { x: bounds.x + 75 + 20 * x, y: bounds.y + 65 + 20 * y };
}
async function hoverGrid(page: Page, x: number, y: number) {
  const p = await gridPosition(page, x, y);
  await page.mouse.move(p.x, p.y);
}
async function clickGrid(page: Page, x: number, y: number) {
  await hoverGrid(page, x, y);
  await page.mouse.click(
    (await gridPosition(page, x, y)).x,
    (await gridPosition(page, x, y)).y,
  );
}
async function drawWire(
  page: Page,
  from: [number, number],
  to: [number, number],
) {
  await page.getByRole("button", { name: "Wire (W)", exact: true }).click();
  await clickGrid(page, ...from);
  await hoverGrid(page, ...to);
  await page.keyboard.press("Enter");
  await page.keyboard.press("Escape");
}
async function savedDocument(page: Page) {
  const event = page.waitForEvent("download");
  await page
    .getByRole("button", { name: "Save project (⌘S)", exact: true })
    .click();
  const path = (await (await event).path())!;
  return { doc: JSON.parse(await readFile(path, "utf8")) as Circuit, path };
}
async function startDrag(
  page: Page,
  from: [number, number],
  to: [number, number],
) {
  await hoverGrid(page, ...from);
  await page.mouse.down();
  await hoverGrid(page, ...to);
}

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("preview, cancel, insert, undo, reopen and export a component in a wire", async ({
  page,
}) => {
  await drawWire(page, [2, 12], [28, 12]);
  await page.getByRole("button", { name: "Resistor", exact: true }).click();
  await hoverGrid(page, 15, 12);
  await expect(page.locator("[data-insertion-terminal]")).toHaveCount(2);
  await expect(page.locator(".canvas-hint")).toContainText("Click to insert");
  await expect(page.locator(".wire-line").first()).toHaveAttribute(
    "d",
    "M40,240 L240,240",
  );
  await expect(page.locator(".wire-line").last()).toHaveAttribute(
    "d",
    "M360,240 L560,240",
  );
  await mkdir(artifacts, { recursive: true });
  await page.screenshot({ path: resolve(artifacts, "insertion-preview.png") });
  await page.keyboard.press("Escape");
  await expect(page.locator("[data-wire]")).toHaveCount(1);
  await expect(components(page)).toHaveCount(0);
  await page.getByRole("button", { name: "Resistor", exact: true }).click();
  await clickGrid(page, 15, 12);
  await page.keyboard.press("Escape");
  await expect(components(page)).toHaveCount(1);
  await expect(page.locator("[data-wire]")).toHaveCount(2);
  await page.getByRole("button", { name: "Undo (⌘Z)", exact: true }).click();
  await expect(components(page)).toHaveCount(0);
  await expect(page.locator("[data-wire]")).toHaveCount(1);
  await page.getByRole("button", { name: "Redo (⇧⌘Z)", exact: true }).click();
  const { doc, path } = await savedDocument(page);
  expect(doc.wires[0].end).toEqual({
    type: "terminal",
    componentId: doc.components[0].id,
    terminal: "a",
  });
  expect(doc.wires[1].start).toEqual({
    type: "terminal",
    componentId: doc.components[0].id,
    terminal: "b",
  });
  await page
    .getByRole("button", { name: "New circuit (⌘N)", exact: true })
    .click();
  const chooser = page.waitForEvent("filechooser");
  await page
    .getByRole("button", { name: "Open project (⌘O)", exact: true })
    .click();
  await (await chooser).setFiles(path);
  await expect(components(page)).toHaveCount(1);
  await expect(page.locator("[data-wire]")).toHaveCount(2);
  await page.getByRole("button", { name: /Export LaTeX/ }).click();
  const code = await page.getByLabel("Generated LaTeX").inputValue();
  expect(code).toContain("\\draw (0.6,-3.6) -- (3.6,-3.6);");
  expect(code).toContain("\\draw (5.4,-3.6) -- (8.4,-3.6);");
  expect(code).not.toContain("\\draw (0.6,-3.6) -- (8.4,-3.6);");
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Save .tex", exact: true }).click();
  await (await download).saveAs(resolve(artifacts, "ui-inserted-resistor.tex"));
});

test("misalignment blocks placement until R aligns the component", async ({
  page,
}) => {
  await drawWire(page, [15, 2], [15, 25]);
  await page.getByRole("button", { name: "Capacitor", exact: true }).click();
  await hoverGrid(page, 15, 12);
  await expect(page.locator(".canvas-hint")).toHaveText("Press R to align.");
  await clickGrid(page, 15, 12);
  await expect(components(page)).toHaveCount(0);
  await expect(page.locator("[data-wire]")).toHaveCount(1);
  await page.keyboard.press("r");
  await expect(page.locator("[data-insertion-terminal]")).toHaveCount(2);
  await clickGrid(page, 15, 12);
  await page.keyboard.press("Escape");
  const { doc } = await savedDocument(page);
  expect(doc.components[0].rotation).toBe(90);
  expect(doc.wires).toHaveLength(2);
});

test("drag insertion cancels cleanly and preserves connected movement afterward", async ({
  page,
}) => {
  await drawWire(page, [2, 14], [28, 14]);
  await page.getByRole("button", { name: "Resistor", exact: true }).click();
  await clickGrid(page, 15, 5);
  await page.keyboard.press("Escape");
  await startDrag(page, [15, 5], [15, 14]);
  await expect(page.locator(".canvas-hint")).toContainText("Release to insert");
  await page.keyboard.press("Escape");
  await page.mouse.up();
  expect((await savedDocument(page)).doc.components[0].position).toEqual({
    x: 15,
    y: 5,
  });
  await startDrag(page, [15, 5], [15, 14]);
  await page.mouse.up();
  const inserted = (await savedDocument(page)).doc;
  expect(inserted.components).toHaveLength(1);
  expect(inserted.wires).toHaveLength(2);
  await page.getByRole("button", { name: "Undo (⌘Z)", exact: true }).click();
  const undone = (await savedDocument(page)).doc;
  expect(undone.wires).toHaveLength(1);
  expect(undone.components[0].position).toEqual({ x: 15, y: 5 });
  await page.getByRole("button", { name: "Redo (⇧⌘Z)", exact: true }).click();
  await startDrag(page, [15, 14], [15, 9]);
  await page.mouse.up();
  const moved = (await savedDocument(page)).doc;
  expect(moved.components[0].position).toEqual({ x: 15, y: 9 });
  expect(moved.wires).toHaveLength(2);
  expect(moved.wires[0].end).toEqual(inserted.wires[0].end);
  expect(moved.wires[1].start).toEqual(inserted.wires[1].start);
});

test("junction insertion is blocked for palette placement and drag", async ({
  page,
}) => {
  await drawWire(page, [2, 14], [28, 14]);
  await page.keyboard.press("j");
  await clickGrid(page, 15, 14);
  await page.keyboard.press("Escape");
  await page.getByRole("button", { name: "Resistor", exact: true }).click();
  await clickGrid(page, 15, 14);
  await expect(page.locator(".canvas-hint")).toContainText("junction");
  await expect(components(page)).toHaveCount(0);
  await clickGrid(page, 15, 5);
  await page.keyboard.press("Escape");
  await startDrag(page, [15, 5], [15, 14]);
  await expect(page.locator("[data-insertion-terminal]")).toHaveCount(0);
  await expect(page.locator(".canvas-hint")).toContainText("junction");
  await page.mouse.up();
  const { doc } = await savedDocument(page);
  expect(doc.components[0].position).toEqual({ x: 15, y: 5 });
  expect(doc.junctions).toHaveLength(1);
  expect(doc.wires).toHaveLength(2);
});

test("rotate during drag, then insert with a single undo", async ({ page }) => {
  await drawWire(page, [15, 2], [15, 25]);
  await page.getByRole("button", { name: "Diode", exact: true }).click();
  await clickGrid(page, 7, 12);
  await page.keyboard.press("Escape");
  await startDrag(page, [7, 12], [15, 12]);
  await expect(page.locator(".canvas-hint")).toHaveText("Press R to align.");
  await page.keyboard.press("r");
  await expect(page.locator("[data-insertion-terminal]")).toHaveCount(2);
  await page.keyboard.press("m");
  await page.mouse.up();
  const { doc } = await savedDocument(page);
  expect(doc.components[0]).toMatchObject({
    rotation: 90,
    mirrored: true,
    position: { x: 15, y: 12 },
  });
  expect(doc.wires[0].end).toMatchObject({ terminal: "b" });
  await page.getByRole("button", { name: "Undo (⌘Z)", exact: true }).click();
  const original = (await savedDocument(page)).doc;
  expect(original.components[0]).toMatchObject({
    rotation: 0,
    mirrored: false,
    position: { x: 7, y: 12 },
  });
  expect(original.wires).toHaveLength(1);
});

test("insertion preview fits the minimum Mac window", async ({ page }) => {
  await page.setViewportSize({ width: 1000, height: 640 });
  await drawWire(page, [2, 10], [19, 10]);
  await page.getByRole("button", { name: "Resistor", exact: true }).click();
  await hoverGrid(page, 10, 10);
  await expect(page.locator("[data-insertion-terminal]")).toHaveCount(2);
  await mkdir(artifacts, { recursive: true });
  await page.screenshot({ path: resolve(artifacts, "insertion-compact.png") });
  const hint = (await page.locator(".canvas-hint").boundingBox())!;
  const canvas = (await page.getByTestId("canvas").boundingBox())!;
  expect(hint.x + hint.width).toBeLessThanOrEqual(canvas.x + canvas.width);
});
