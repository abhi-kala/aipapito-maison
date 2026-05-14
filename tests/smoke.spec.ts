// Playwright smoke test scaffold. Run with `pnpm dlx playwright test`.
// Wire Supabase test fixtures in playwright.config.ts before flipping to green.

import { test, expect } from "@playwright/test";

test.describe("luxury-campaign-studio smoke", () => {
  test("root renders sign-in for anonymous", async ({ page }) => {
    await page.goto("/");
    await expect(page.getByRole("heading", { name: /Luxury Campaign Studio/i })).toBeVisible();
    await expect(page.getByRole("button", { name: /Sign in with Google/i })).toBeVisible();
  });

  // Wired-up later by US-010 in prd.json.
  test.skip("active member reaches dashboard", async () => {
    // Inject test fixture session cookie, then:
    // await page.goto("/dashboard");
    // await expect(page.getByText("Welcome back")).toBeVisible();
  });

  test.skip("inactive member sees upsell, gallery still readable", async () => {
    // Flip fixture to inactive, ensure /generate shows the upsell
    // and /gallery still renders rows.
  });
});
