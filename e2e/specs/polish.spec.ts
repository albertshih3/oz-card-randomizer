import { expect, test } from "@playwright/test";

test("About links are underlined by default", async ({ page }) => {
  await page.goto("/about");
  const links = page.locator(
    'a[href^="mailto:"], a[href="https://ozboosterpacks.albertshih.org/"]',
  );
  await expect(links.first()).toBeVisible();
  const count = await links.count();
  expect(count).toBeGreaterThan(0);
  for (let i = 0; i < count; i++) {
    await expect(links.nth(i)).toHaveCSS("text-decoration-line", "underline");
  }
});

test("Generate pack stays on one line on desktop", async ({ page }) => {
  await page.setViewportSize({ width: 1280, height: 800 });
  await page.goto("/");
  const button = page.getByRole("button", {
    name: "Generate pack",
    exact: true,
  });
  await expect(button).toBeVisible();
  await expect(button).toHaveCSS("white-space", "nowrap");
  const metrics = await button.evaluate((el) => ({
    height: el.getBoundingClientRect().height,
    scrollWidth: el.scrollWidth,
    clientWidth: el.clientWidth,
  }));
  expect(metrics.height).toBeLessThanOrEqual(60);
  expect(metrics.scrollWidth).toBeLessThanOrEqual(metrics.clientWidth);
});

test("feedback failure hides raw server text", async ({ page }) => {
  await page.route("**/api/feedback", (route) =>
    route.fulfill({
      status: 500,
      json: { error: "Resend exploded: raw provider detail" },
    }),
  );
  await page.goto("/");
  await page.getByRole("button", { name: "Feedback" }).click();
  await page
    .getByPlaceholder("Tell me what's on your mind...")
    .fill("The generator works great.");
  await page.getByRole("button", { name: "Send", exact: true }).click();
  await expect(page.getByRole("alert")).toHaveText(
    "Your feedback could not be sent. Please try again.",
  );
  await expect(page.getByText(/Resend exploded/)).toHaveCount(0);
});

test("feedback message field is marked required", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: "Feedback" }).click();
  const textarea = page.getByPlaceholder("Tell me what's on your mind...");
  await expect(textarea).toHaveAttribute("aria-required", "true");
  const label = page.locator("label", { hasText: "Message" });
  await expect(label).toContainText("*");
});

test("navbar links show a solid 2px primary focus ring", async ({ page }) => {
  await page.goto("/about");
  const link = page.getByRole("link", { name: "Usage", exact: true }).first();
  await expect(link).toBeVisible();
  await link.focus();
  // Trigger keyboard focus-visible state if programmatic focus did not.
  await page.keyboard.press("Tab");
  await page.keyboard.press("Shift+Tab");
  await expect(link).toHaveCSS("outline-width", "2px");
  await expect(link).toHaveCSS("outline-style", "solid");
  await expect(link).toHaveCSS("outline-color", "rgb(16, 47, 84)");
});
