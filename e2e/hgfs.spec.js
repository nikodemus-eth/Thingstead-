import { test, expect } from "@playwright/test";
import { resetApp, createProject } from "./helpers.js";

test.beforeEach(async ({ page }) => {
  await resetApp(page);
});

test("HGFS shaped intent review flow", async ({ page }) => {
  await createProject(page, "Automate UI testing", "team", /hybrid governance/i);

  await expect(page.getByRole("heading", { name: /thingstead hgfs/i })).toBeVisible();

  await page.getByLabel(/idea description/i).fill("Automate UI testing");
  await page.getByLabel(/appetite weeks/i).fill("4");
  await page.getByLabel(/constraints/i).fill("No external SaaS\nBrowser compatibility");
  await page.getByLabel(/^problem$/i).fill("Manual regression testing is too slow.");
  await page.getByLabel(/success criteria/i).fill("80% reduction in manual testing time");
  await page.getByLabel(/basecamp shaping document/i).fill("basecamp/doc/123");
  await page.getByLabel(/jira governance epic/i).fill("JIRA-KEY-101");
  await page.getByRole("button", { name: /shape intent/i }).click();
  await expect(page.getByText(/hgfs intent shaped/i)).toBeVisible();

  await page.getByLabel(/in progress wip limit/i).fill("1");
  await page.getByLabel(/work card/i).fill("Build Playwright harness");
  await page.getByLabel(/^artifact id$/i).fill("artifact/test-suite");
  await page.getByRole("button", { name: /add card/i }).click();
  await page.getByRole("button", { name: /move build playwright harness to in progress/i }).click();

  await page.getByLabel(/work card/i).fill("Generate test scenarios");
  await page.getByRole("button", { name: /add card/i }).click();
  await page.getByRole("button", { name: /move generate test scenarios to in progress/i }).click();
  await expect(page.getByText(/in progress is at its wip limit/i)).toBeVisible();

  await page.getByLabel(/^adapter$/i).fill("ACDS");
  await page.getByLabel(/derivative artifact id/i).fill("artifact/test-suite");
  await page.getByLabel(/input hash/i).fill("b".repeat(64));
  await page.getByLabel(/output hash/i).fill("c".repeat(64));
  await page.getByRole("button", { name: /record receipt/i }).click();
  await expect(page.getByText(/adapter receipt recorded/i)).toBeVisible();

  await page.getByLabel(/^reviewer$/i).fill("human:reviewer");
  await page.getByLabel(/comments/i).fill("Approved after source comparison.");
  await page.getByRole("button", { name: /approve/i }).click();
  await expect(page.getByText(/accepted/i)).toBeVisible();

  await page.getByRole("button", { name: /prepare export/i }).click();
  await expect(page.getByDisplayValue(/"status": "prepared"/i)).toBeVisible();
});
