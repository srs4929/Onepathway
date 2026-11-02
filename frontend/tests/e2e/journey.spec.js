import { test, expect } from "@playwright/test";
import { student, mockProfiles, register } from "../helpers/students";

test("landing explains four connected stages and example stays separate from storage and API", async ({
  page,
}) => {
  const calls = await mockProfiles(page);
  await page.goto("/");
  await expect(page.getByRole("heading", { level: 1 })).toContainText(
    "You don't need your whole future figured out.",
  );
  await expect(page.locator(".op-journey-stop")).toHaveCount(4);
  await page.getByRole("link", { name: "Explore an example" }).click();
  await expect(
    page.getByRole("heading", { name: "Alex Morgan" }),
  ).toBeVisible();
  await page.getByRole("link", { name: "Skip to content" }).focus();
  await page.keyboard.press("Enter");
  await expect(page).toHaveURL(/#example$/);
  await expect(page.locator("main")).toBeFocused();
  await page.getByRole("button", { name: "Progress", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Progress Tracking", exact: true })).toBeVisible();
  await expect(page.getByText("Explore your next step", { exact: true })).toBeVisible();
  expect(calls).toHaveLength(0);
  expect(
    await page.evaluate(() => localStorage.getItem("onepath.studentId")),
  ).toBeNull();
});

test("registration, dashboard navigation, refresh and logout", async ({
  page,
}) => {
  const calls = await mockProfiles(page);
  await page.goto("/");
  await page
    .getByRole("link", { name: "Discover my directions" })
    .first()
    .click();
  await expect(page).toHaveURL(/#register$/);
  await page.getByLabel("Full name").fill("Demo Student");
  await page.getByLabel("Email").fill("DEMO@EXAMPLE.COM");
  await page.getByRole("button", { name: "Create my profile" }).click();
  await expect(
    page.getByRole("heading", { name: "Demo Student", exact: true }),
  ).toBeVisible();
  expect(calls[0].data.email).toBe("demo@example.com");
  expect(
    await page.evaluate(() => localStorage.getItem("onepath.studentId")),
  ).toBe(student.id);
  await page.reload();
  await expect(
    page.getByRole("heading", { name: "Demo Student", exact: true }),
  ).toBeVisible();
  await page.getByRole("link", { name: "OnePath home" }).first().click();
  await page.getByRole("link", { name: "My dashboard" }).click();
  await expect(page).toHaveURL(/#dashboard$/);
  await page.getByRole("button", { name: "Log out" }).click();
  await expect(page).toHaveURL(/#landing$/);
  expect(
    await page.evaluate(() => localStorage.getItem("onepath.studentId")),
  ).toBeNull();
  expect(
    await page.evaluate(() => localStorage.getItem("onepath.student")),
  ).toBeNull();
  await page.goto("/#dashboard");
  await expect(page).toHaveURL(/#login$/);
});

test("duplicate registration links to login; login restores original profile", async ({
  page,
}) => {
  const calls = await mockProfiles(page);
  await register(page);
  await page.getByRole("button", { name: "Log out" }).click();
  await page.goto("/#register");
  await page.getByLabel("Full name").fill("Different Name");
  await page.getByLabel("Email").fill("demo@example.com");
  await page.getByRole("button", { name: "Create my profile" }).click();
  await expect(page.getByRole("alert")).toContainText("already registered");
  await page.getByRole("link", { name: "Go to Login" }).click();
  await page.getByLabel("Email").fill("DEMO@EXAMPLE.COM");
  await page.getByRole("button", { name: "Continue to dashboard" }).click();
  await expect(
    page.getByRole("heading", { name: "Demo Student", exact: true }),
  ).toBeVisible();
  expect(calls.at(-1).url).toMatch(/login$/);
  expect(calls.at(-1).data).toEqual({ email: "demo@example.com" });
});

test("unknown login never registers; invalid email is blocked in browser", async ({
  page,
}) => {
  const calls = await mockProfiles(page);
  await page.goto("/#login");
  await page.getByLabel("Email").fill("not-an-email");
  await page.getByRole("button", { name: "Continue to dashboard" }).click();
  expect(calls).toHaveLength(0);
  await page.getByLabel("Email").fill("missing@example.com");
  await page.getByRole("button", { name: "Continue to dashboard" }).click();
  await expect(page.getByRole("alert")).toContainText("No profile exists");
  expect(calls).toHaveLength(1);
  expect(calls[0].url).toMatch(/login$/);
  await page
    .getByRole("link", { name: "Create a profile", exact: false })
    .click();
  await expect(page).toHaveURL(/#register$/);
});

test("network failure shows recoverable error and re-enables form", async ({
  page,
}) => {
  await page.route("**/api/students/login", (route) => route.abort());
  await page.goto("/#login");
  await page.getByLabel("Email").fill("demo@example.com");
  await page.getByRole("button", { name: "Continue to dashboard" }).click();
  await expect(page.getByRole("alert")).toContainText(
    "could not reach OnePath",
  );
  await expect(
    page.getByRole("button", { name: "Continue to dashboard" }),
  ).toBeEnabled();
});

test("corrupted cached profile falls back to login", async ({ page }) => {
  await page.goto("/");
  await page.evaluate(() =>
    localStorage.setItem("onepath.student", "broken json"),
  );
  await page.goto("/#dashboard");
  await expect(page).toHaveURL(/#login$/);
});

test("mobile pages fit viewport and all navigation remains usable", async ({
  page,
}) => {
  await page.setViewportSize({ width: 375, height: 812 });
  for (const route of ["landing", "register", "login", "example"]) {
    await page.goto("/#" + route);
    await expect(page.locator("h1")).toBeVisible();
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= window.innerWidth,
      ),
    ).toBe(true);
  }
});
