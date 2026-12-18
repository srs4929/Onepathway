import { test, expect } from "@playwright/test";

test("theme toggle switches and persists dark mode", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "light" });
  await page.goto("/");
  await page.evaluate(() => localStorage.removeItem("onepath.theme"));
  await page.reload();

  const toggle = page.getByRole("button", { name: "Switch to dark mode" });
  await expect(toggle).toBeVisible();
  await toggle.click();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("button", { name: "Switch to light mode" })).toBeVisible();

  await page.reload();
  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
});

test("dark mode keeps landing text and illustration labels visible", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/");
  await page.evaluate(() => localStorage.setItem("onepath.theme", "dark"));
  await page.reload();

  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator(".op-interest-chips")).toBeVisible();
  await expect(page.locator(".op-map")).toBeVisible();
  await expect(page.locator(".op-map svg text").first()).toBeVisible();
});

test("dark mode keeps direction finder blocks readable", async ({ page }) => {
  await page.emulateMedia({ colorScheme: "dark" });
  await page.goto("/#example-directions");
  await page.evaluate(() => localStorage.setItem("onepath.theme", "dark"));
  await page.reload();

  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.getByRole("heading", { level: 1 })).toBeVisible();
  await expect(page.locator(".direction-finder")).toBeVisible();
  await expect(page.locator(".discovery-stage-nav")).toBeVisible();
  await expect(page.locator(".discovery-stage-panel").first()).toBeVisible();
});

for (const width of [1440, 900, 390, 320]) {
  test(`landing layout, artwork and links at ${width}px`, async ({ page }, testInfo) => {
    const errors = [];
    page.on("pageerror", error => errors.push(error.message));
    page.on("console", message => { if (message.type() === "error") errors.push(message.text()); });
    await page.setViewportSize({ width, height: 1000 });
    await page.goto("/");
    await expect(page.getByRole("heading", { level: 1 })).toContainText("You need a way to explore it.");
    await expect(page.locator(".op-journey-stop")).toHaveCount(4);
    await expect(page.locator(".op-feature-name")).toHaveText(["Direction Finder", "Goal Builder", "Opportunity Finder", "Progress & Recovery"]);
    await expect(page.getByText("Upcoming", { exact: true })).toHaveCount(0);
    await expect(page.getByRole("link", { name: "Discover my directions" })).toHaveAttribute("href", "#register");
    await expect(page.getByRole("link", { name: "Start exploring", exact: true })).toHaveAttribute("href", "#register");
    await expect(page.getByRole("link", { name: "Explore an example" })).toHaveAttribute("href", "#example");
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.screenshot({ path: testInfo.outputPath(`landing-${width}.png`), fullPage: true });
    await page.getByRole("link", { name: "Start exploring", exact: true }).click();
    await expect(page).toHaveURL(/#register$/);
    await expect(page.getByLabel("Full name")).toBeVisible();
    expect(errors).toEqual([]);
  });
}

test("interest notes support multiple choices and keyboard interaction without saving", async ({ page }) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.goto("/");
  const design = page.getByRole("button", { name: "Designing things" });
  await expect(design).toHaveAttribute("aria-pressed", "true");
  await design.focus();
  await page.keyboard.press("Space");
  await page.getByRole("button", { name: "Understanding people" }).click();
  await expect(page.getByText("Not sure yet? That is a starting point, too.")).toBeVisible();
  await page.getByRole("button", { name: "Protecting nature" }).click();
  await page.getByRole("button", { name: "Telling stories" }).click();
  await expect(page.getByText("2 sparks of curiosity. No need to narrow it down.")).toBeVisible();
  await page.reload();
  await expect(design).toHaveAttribute("aria-pressed", "true");
  const style = await page.locator(".op-map-route").first().evaluate(el => getComputedStyle(el).animationName);
  expect(style).toBe("none");
});

test("header navigation and all landing CTAs keep existing destinations", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("link", { name: "Explore OnePath" }).click();
  await expect(page.getByRole("heading", { name: "From 'what if?' to your next step." })).toBeInViewport();
  await expect.poll(() => page.evaluate(() => scrollY)).toBeGreaterThan(100);
  await page.getByRole("link", { name: "Login", exact: true }).click();
  await expect(page).toHaveURL(/#login$/);
  await expect(page.getByLabel("Email")).toBeVisible();
  await page.getByRole("link", { name: "Explore OnePath" }).click();
  await expect(page).toHaveURL(/#landing$/);
  await expect(page.getByRole("heading", { name: "From 'what if?' to your next step." })).toBeInViewport();
  await page.getByRole("link", { name: "OnePath home" }).first().click();
  await page.getByRole("link", { name: "Register", exact: true }).click();
  await expect(page).toHaveURL(/#register$/);
  await page.getByRole("link", { name: "OnePath home" }).first().click();
  await page.getByRole("link", { name: "Discover my directions" }).click();
  await expect(page).toHaveURL(/#register$/);
  await page.getByRole("link", { name: "OnePath home" }).first().click();
  await page.getByRole("link", { name: "Explore an example" }).click();
  await expect(page).toHaveURL(/#example$/);
  await expect(page.getByRole("button", { name: "Overview", exact: true })).toBeVisible();
});