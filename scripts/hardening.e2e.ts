import { test, expect, type Page } from "@playwright/test";
import { readFile } from "node:fs/promises";

const clickGrid = async (page: Page, x: number, y: number) =>
  page
    .getByTestId("canvas")
    .click({ position: { x: 75 + 20 * x, y: 65 + 20 * y } });
async function place(page: Page, part: string, x: number, y: number) {
  await page.getByRole("button", { name: part, exact: true }).click();
  await clickGrid(page, x, y);
  await page.keyboard.press("Escape");
}
async function latexLabel(page: Page, text: string) {
  await page.getByRole("button", { name: "Label (T)", exact: true }).click();
  await clickGrid(page, 6, 6);
  await page.getByLabel("Annotation label format").selectOption("latex");
  await page.getByLabel("Annotation text").fill(text);
}
const zoomText = (page: Page) => page.locator(".zoom-value");

test.beforeEach(async ({ page }) => {
  await page.goto("/");
});

test("LaTeX labels can't carry links or scripts onto the canvas", async ({
  page,
}) => {
  await latexLabel(
    page,
    '$\\mmlToken{mi}[href="javascript:window.__probe=1" style="fill:red" id="x"]{Z}$',
  );
  const label = page.locator("[data-annotation]");
  await expect(label.locator("svg path").first()).toBeAttached();
  await expect(page.locator("[data-testid=canvas] a")).toHaveCount(0);
  await expect(page.locator("[data-testid=canvas] [href]")).toHaveCount(0);
  await expect(page.locator("[data-testid=canvas] [style*=red]")).toHaveCount(
    0,
  );
  // Clicking the label with the wire tool used to follow the link.
  await page.getByRole("button", { name: "Wire (W)", exact: true }).click();
  await label.locator("svg").click();
  expect(await page.evaluate(() => "__probe" in window)).toBe(false);
});

test("LaTeX labels preview symbols from MathJax's extra font files", async ({
  page,
}) => {
  await latexLabel(page, "$\\mathbb{R}\\ \\ell\\ \\mathcal{L}$ é");
  const label = page.locator("[data-annotation]");
  await expect(label.locator("svg path").first()).toBeAttached();
  await expect(label.locator("text.math-error")).toHaveCount(0);
});

test("label fields stop at the length a project file may hold", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Label (T)", exact: true }).click();
  await clickGrid(page, 6, 6);
  const field = page.getByLabel("Annotation text");
  await field.fill("x".repeat(10_050));
  expect((await field.inputValue()).length).toBe(10_000);
  await page.getByRole("button", { name: /Export LaTeX/ }).click();
  await expect(page.getByLabel("Generated LaTeX")).toHaveValue(/x{10000}\}/);
});

test("an autosaved drawing that can't be read is kept for the user", async ({
  page,
}) => {
  await page.evaluate(() => {
    const doc = {
      version: 1,
      title: "Long notes",
      components: [],
      wires: [],
      junctions: [],
      annotations: [
        {
          id: "a1",
          position: { x: 2, y: 2 },
          text: "x".repeat(10_001),
          labelMode: "text",
        },
      ],
    };
    localStorage.setItem(
      "circuit-studio:autosave:older-tab",
      JSON.stringify({ doc, path: null, dirty: true, savedAt: Date.now() }),
    );
    // Reload as a newly opened tab, which adopts the latest drawing.
    sessionStorage.clear();
  });
  await page.reload();
  const banner = page.getByRole("alert").filter({ hasText: "restored" });
  await expect(banner).toContainText(
    "Your last drawing couldn’t be restored: A label has invalid data.",
  );
  // Editing doesn't overwrite the copy.
  await place(page, "Resistor", 8, 8);
  await page.waitForTimeout(700);
  const download = page.waitForEvent("download");
  await banner.getByRole("button", { name: "Save a copy" }).click();
  const file = await (await download).path();
  expect(JSON.parse(await readFile(file, "utf8")).title).toBe("Long notes");
  await expect(banner).toHaveCount(0);
  expect(
    await page.evaluate(() =>
      Object.keys(localStorage).filter((k) => k.includes("older-tab")),
    ),
  ).toEqual([]);
});

test("two open tabs keep their own drawings", async ({ page, context }) => {
  await place(page, "Resistor", 8, 8);
  await page.waitForTimeout(700);
  const second = await context.newPage();
  await second.goto("/");
  await expect(second.locator("[data-component]")).toHaveCount(0);
  await place(second, "Capacitor", 8, 8);
  await place(second, "Capacitor", 14, 8);
  await second.waitForTimeout(700);
  await page.reload();
  await expect(page.locator("[data-component]")).toHaveCount(1);
  // A tab opened after the first one closes picks up its drawing.
  await page.evaluate(() => dispatchEvent(new PageTransitionEvent("pagehide")));
  await page.close();
  const third = await context.newPage();
  await third.goto("/");
  await expect(third.locator("[data-component]")).toHaveCount(1);
  await expect(second.locator("[data-component]")).toHaveCount(2);
});

test("a phone-width window keeps the canvas usable", async ({ page }) => {
  await page.setViewportSize({ width: 375, height: 812 });
  await page.getByRole("button", { name: "Examples", exact: true }).click();
  await page
    .getByRole("button", { name: /Inverting amplifier An op-amp/ })
    .click();
  await page.waitForTimeout(250);
  const canvas = (await page.getByTestId("canvas").boundingBox())!;
  expect(canvas.width).toBeGreaterThan(300);
  expect(canvas.height).toBeGreaterThan(200);
  await expect(zoomText(page)).toHaveText(/^[1-9]\d*%$/);
  await page.getByRole("button", { name: /Export LaTeX/ }).click();
  await page.waitForTimeout(250);
  expect(
    (await page.getByTestId("canvas").boundingBox())!.height,
  ).toBeGreaterThan(150);
  await expect(zoomText(page)).toHaveText(/^[1-9]\d*%$/);
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
});

test("opening and closing a panel keeps the zoom the user chose", async ({
  page,
}) => {
  await page.getByRole("button", { name: "Examples", exact: true }).click();
  await page
    .getByRole("button", { name: /Inverting amplifier An op-amp/ })
    .click();
  await page.waitForTimeout(250);
  await page.getByRole("button", { name: "Zoom in", exact: true }).click();
  await page.getByRole("button", { name: "Zoom in", exact: true }).click();
  await page.waitForTimeout(150);
  const chosen = await zoomText(page).textContent();
  await page.getByRole("button", { name: /Export LaTeX/ }).click();
  await page.waitForTimeout(250);
  await expect(zoomText(page)).toHaveText(chosen!);
  await page.keyboard.press("Escape");
  await page.waitForTimeout(250);
  await expect(zoomText(page)).toHaveText(chosen!);
  // Fit hands sizing back to the window.
  await zoomText(page).click();
  await page.waitForTimeout(150);
  const fitted = await zoomText(page).textContent();
  await page.getByRole("button", { name: /Export LaTeX/ }).click();
  await page.waitForTimeout(250);
  await expect(zoomText(page)).not.toHaveText(fitted!);
});
