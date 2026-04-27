import { test, expect } from "@playwright/test";
import { resetApp } from "./helpers.js";

test.beforeEach(async ({ page }) => {
  await resetApp(page);
});

test("quiet-seed demo archives a visible Sovereignty Brief", async ({ page }, testInfo) => {
  await page.getByRole("button", { name: /sovereignty brief/i }).click();
  await page.getByRole("button", { name: /run demo/i }).click();

  await expect(page.getByText("quiet-seed-user@local")).toBeVisible();
  await expect(page.getByText("accepted")).toBeVisible();
  await expect(page.getByText("signed-plan.json")).toBeVisible();
  await expect(page.getByText("resulting-summary.md")).toBeVisible();

  await page.screenshot({
    path: testInfo.outputPath("quiet-seed-ui-path.png"),
    fullPage: true,
  });
});
