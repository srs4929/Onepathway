import { expect } from "@playwright/test";

export const student = {
  id: "fb2e28c8-89e7-43ed-9f31-71a7e11ba803",
  full_name: "Demo Student",
  email: "demo@example.com",
  university: "Demo University",
  academic_year: "2",
};

export async function mockProfiles(page) {
  let saved = null;
  const calls = [];
  await page.route("**/api/students/*", async (route) => {
    const request = route.request();
    const data = request.postDataJSON();
    calls.push({ url: request.url(), data });
    if (request.url().endsWith("/register")) {
      if (saved)
        return route.fulfill({
          status: 409,
          json: { detail: "This email is already registered. Please log in." },
        });
      saved = student;
      return route.fulfill({ status: 201, json: student });
    }
    if (!saved || data.email !== student.email)
      return route.fulfill({
        status: 404,
        json: {
          detail:
            "No profile exists for this email. Please register to start your journey.",
        },
      });
    return route.fulfill({ status: 200, json: saved });
  });
  return calls;
}
export async function register(page) {
  await page.goto("/#register");
  await page.getByLabel("Full name").fill("Demo Student");
  await page.getByLabel("Email").fill("DEMO@EXAMPLE.COM");
  await page.getByLabel("University").fill("Demo University");
  await page.getByLabel("Academic year").selectOption("2");
  await page.getByRole("button", { name: "Create my profile" }).click();
  await expect(page).toHaveURL(/#dashboard$/);
}
