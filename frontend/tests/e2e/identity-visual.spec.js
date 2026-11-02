import { test, expect } from "@playwright/test";

for (const mode of ["login", "register"]) {
  for (const width of [1440, 900, 390, 320]) {
    test(`${mode} illustration and form at ${width}px`, async ({ page }, testInfo) => {
      const errors = [];
      page.on("pageerror", error => errors.push(error.message));
      await page.setViewportSize({ width, height: 900 });
      await page.goto(`/#${mode}`);
      await expect(page.getByRole("img", { name: "A universe of possibilities" })).toBeVisible();
      await expect(page.locator(".identity-aside h1, .identity-aside .journey")).toHaveCount(0);
      await expect(page.getByLabel("Email")).toBeVisible();
      if (mode === "register") await expect(page.getByLabel("Full name")).toBeVisible();
      expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
      const art = await page.locator(".identity-universe").boundingBox();
      const form = await page.locator(".form-card").boundingBox();
      if (width <= 700) {
        expect(art.height).toBeLessThanOrEqual(200);
        expect(form.y).toBeLessThan(470);
      } else {
        expect(art.x + art.width).toBeLessThanOrEqual(form.x);
        expect(art.width).toBeGreaterThan(250);
      }
      await page.screenshot({ path: testInfo.outputPath(`${mode}-${width}.png`), fullPage: true });
      expect(errors).toEqual([]);
      await page.getByRole("link", { name: "Explore an example", exact: true }).click();
      await expect(page).toHaveURL(/#example$/);
      if (width <= 700) await page.getByRole("button", { name: "Toggle navigation" }).click();
      await expect(page.getByRole("button", { name: "Overview", exact: true })).toBeVisible();
    });
  }
}