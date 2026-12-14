import { expect, test, type Locator, type Page } from "@playwright/test";

const TOTALS = { activeUsers: 0, sessions: 0, packGenerations: 0, exports: 0 };
const SUMMARY = { days: 30, series: [], current: TOTALS, prior: TOTALS };

async function expectMinTarget(locator: Locator) {
  const box = await locator.boundingBox();
  expect(box, "target should be visible").not.toBeNull();
  expect(box!.width).toBeGreaterThanOrEqual(44);
  expect(box!.height).toBeGreaterThanOrEqual(44);
}

async function setup(page: Page) {
  await page.route("**/api/analytics/summary*", (route) =>
    route.fulfill({ json: SUMMARY }),
  );
  await page.addInitScript(() =>
    localStorage.setItem("oz-admin-tutorial-v1", "completed"),
  );
}

test.describe("mobile admin touch targets", () => {
  test.use({ viewport: { width: 390, height: 844 } });

  test("view toggles, edit buttons, and range chips are at least 44px", async ({
    page,
  }) => {
    await setup(page);
    await page.goto("/admin");
    await expect(page.getByRole("button", { name: "List view" })).toBeVisible();

    for (const name of ["Table view", "Grid view", "List view"]) {
      await expectMinTarget(page.getByRole("button", { name }));
    }

    await expectMinTarget(page.getByRole("button", { name: /^Edit / }).first());

    await page.goto("/admin/categories");
    await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
    await expectMinTarget(page.getByRole("button", { name: /^Edit / }).first());

    await page.goto("/admin/analytics");
    for (const label of ["7d", "30d", "90d"]) {
      await expectMinTarget(page.getByRole("button", { name: label }));
    }
  });
});
