import { test, expect } from "@playwright/test";
import { resetApp, createProject } from "./helpers.js";

const STORAGE_FLUSH_DELAY_MS = 2_400;

async function widgetGridPosition(card) {
  return card.evaluate((element) => ({
    x: Number(element.getAttribute("data-grid-x")),
    y: Number(element.getAttribute("data-grid-y")),
  }));
}

test.beforeEach(async ({ page }) => {
  await resetApp(page);
});

test("Dashboard widgets can be dragged and persist layout", async ({ page }, testInfo) => {
  test.skip(
    testInfo.project.name === "webkit-mobile",
    "Touch-drag is flaky in emulation; covered by desktop WebKit/Chromium/Firefox."
  );

  await createProject(page, "DND Project");
  await page.getByRole("button", { name: /^dashboard$/i }).click();
  await expect(page.getByText("Project Summary")).toBeVisible();

  const card = page.locator('[data-widget-id="ProjectSummary"]').first();
  const handle = page.locator('[data-widget-handle="ProjectSummary"]').first();

  const before = await card.boundingBox();
  expect(before).toBeTruthy();
  const beforeGrid = await widgetGridPosition(card);

  // Drag far enough to cause a snap to a new grid position.
  const h = await handle.boundingBox();
  expect(h).toBeTruthy();
  await page.mouse.move(h.x + h.width / 2, h.y + h.height / 2);
  await page.mouse.down();
  await page.mouse.move(h.x + h.width / 2 + 520, h.y + h.height / 2 + 160, {
    steps: 12,
  });
  await page.mouse.up();

  await expect
    .poll(async () => {
      const current = await widgetGridPosition(card);
      return Math.abs(current.x - beforeGrid.x) + Math.abs(current.y - beforeGrid.y);
    })
    .toBeGreaterThan(0);

  const after = await card.boundingBox();
  expect(after).toBeTruthy();
  expect(Math.abs(after.x - before.x) + Math.abs(after.y - before.y)).toBeGreaterThan(20);
  const afterGrid = await widgetGridPosition(card);

  // Browser persistence is intentionally debounced to avoid exporting SQLite bytes on
  // every drag tick. Wait for that flush window before asserting reload durability.
  await page.waitForTimeout(STORAGE_FLUSH_DELAY_MS);

  await page.reload();
  await page.getByRole("button", { name: /^dashboard$/i }).click();

  const reloadedCard = page.locator('[data-widget-id="ProjectSummary"]').first();
  await expect(reloadedCard).toHaveAttribute("data-grid-x", String(afterGrid.x));
  await expect(reloadedCard).toHaveAttribute("data-grid-y", String(afterGrid.y));
});
