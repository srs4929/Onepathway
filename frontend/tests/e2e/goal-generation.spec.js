import { test, expect } from "@playwright/test";

test("dark mode keeps Goal Builder step numbers visible", async ({ page }) => {
  await page.addInitScript(() => localStorage.setItem("onepath.theme", "dark"));
  await page.route("**/api/goals/options", (route) =>
    route.fulfill({
      json: {
        today: new Date().toISOString().slice(0, 10),
        saved_directions: [],
        examples: {},
        topic_examples: [],
        outcomes: [{ id: "project", label: "Complete a practical project" }],
        skill_levels: [{ id: "beginner", label: "Basic knowledge", description: "Understands basic concepts." }],
      },
    }),
  );
  await page.goto("/#example-goals");

  await expect(page.locator("html")).toHaveAttribute("data-theme", "dark");
  await expect(page.locator(".goal-step-nav i").first()).toHaveCSS("color", "rgb(23, 32, 25)");
  await expect(page.locator(".goal-step-nav i").first()).toHaveCSS("background-color", "rgb(182, 202, 141)");
  await expect(page.locator(".goal-step-nav i").nth(1)).toHaveCSS("color", "rgb(237, 243, 233)");
  await expect(page.locator(".goal-step-nav i").nth(1)).toHaveCSS("background-color", "rgb(52, 74, 61)");
});

test("AI failure shows Retry and resubmits unchanged answers without saving", async ({
  page,
}) => {
  const requests = [];
  const unexpected = [];
  const deadline = new Date(Date.now() + 56 * 86400000)
    .toISOString()
    .slice(0, 10);
  await page.route("**/api/goals/**", async (route) => {
    const url = new URL(route.request().url());
    if (url.pathname.endsWith("/options"))
      return route.fulfill({
        json: {
          today: new Date().toISOString().slice(0, 10),
          saved_directions: [],
          examples: {},
          topic_examples: [],
          outcomes: [
            {
              id: "custom",
              label: "Achieve another specific outcome within this direction",
            },
          ],
          skill_levels: [
            {
              id: "beginner",
              label: "Basic knowledge",
              description: "Understands basic concepts.",
            },
          ],
        },
      });
    if (url.pathname.endsWith("/clarify"))
      return route.fulfill({
        json: {
          needs_clarification: true,
          question: "What would you like to work on first?",
          choices: ["Prepare application materials"],
        },
      });
    if (url.pathname.endsWith("/generate")) {
      requests.push(route.request().postDataJSON());
      return route.fulfill({
        status: 503,
        json: {
          detail: {
            code: "ai_generation_failed",
            message: "We couldn't generate your goal plan right now.",
            description:
              "The AI service may be temporarily unavailable. Please try again later.",
          },
        },
      });
    }
    unexpected.push(url.pathname);
    return route.fulfill({
      status: 500,
      json: { detail: "Unexpected request" },
    });
  });
  await page.goto("/#example-goals");
  await page.getByRole("button", { name: "Other", exact: true }).click();
  await page
    .getByLabel("Your direction or skill", { exact: true })
    .fill("Marketing");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page.getByRole("button",{name:"Other",exact:true}).click();
  await page.getByLabel("What would you like to achieve?").fill("I want to have a job");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(
    page.getByText(
      "Add one concrete task or deliverable to your goal above so we can build a useful plan.",
    ),
  ).toBeVisible();
  await expect(
    page.getByText("What would you like to work on first?", { exact: true }),
  ).toHaveCount(0);
  await page
    .getByLabel("What would you like to achieve?")
    .fill(
      "Prepare a tailored CV and two application responses for marketing internships",
    );
  // The second clarification response represents the student's now-specific answer.
  await page.route("**/api/goals/clarify?**", (route) =>
    route.fulfill({ json: { needs_clarification: false } }),
  );
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await page
    .getByRole("button", {
      name: "Basic knowledge Understands basic concepts.",
    })
    .click();
  await page.getByLabel("Hours available per week").fill("4");
  await page.getByLabel("Target deadline", { exact: true }).fill(deadline);
  await page
    .getByRole("button", { name: "Generate My Plan", exact: true })
    .click();
  await expect(page.getByRole("alert")).toContainText(
    "We couldn't generate your goal plan right now.",
  );
  await expect(page.getByRole("alert")).toContainText(
    "The AI service may be temporarily unavailable. Please try again later.",
  );
  await expect(
    page.getByRole("button", { name: "Save Goal", exact: true }),
  ).toHaveCount(0);
  await expect(
    page.getByRole("heading", { name: "Your personalized plan", exact: true }),
  ).toHaveCount(0);
  await expect(page.getByText("Your goal",{exact:true})).toHaveCount(0);
  await expect(page.getByLabel("Hours available per week")).toHaveValue("4");
  await expect(page.getByLabel("Target deadline", { exact: true })).toHaveValue(
    deadline,
  );
  await page.getByRole("button", { name: "Retry", exact: true }).click();
  await expect.poll(() => requests.length).toBe(2);
  expect(requests[1]).toEqual(requests[0]);
  expect(requests[1].input).toMatchObject({
    topic: "Marketing",
    skill_level: "beginner",
    weekly_hours: 4,
    target_deadline: deadline,
    specific_goal:
      "Prepare a tailored CV and two application responses for marketing internships",
  });
  expect(unexpected).toEqual([]);
});

test("direction options and Other accept input without a dropdown", async ({
  page,
}) => {
  await page.route("**/api/goals/options", (route) =>
    route.fulfill({
      json: {
        today: new Date().toISOString().slice(0, 10),
        saved_directions: [],
        examples: {},
        topic_examples: [
          { name: "Graphic Design", example: "an annotated poster" },
        ],
        outcomes: [{ id: "project", label: "Complete a practical project" }],
        skill_levels: [],
      },
    }),
  );
  await page.goto("/#example-goals");
  await expect(page.locator("datalist,select")).toHaveCount(0);
  await page
    .getByRole("button", { name: "Graphic Design", exact: true })
    .click();
  await expect(page.getByText("Selected focus:")).toContainText(
    "Graphic Design",
  );
  await page.getByRole("button", { name: "Other", exact: true }).click();
  await page.getByLabel("Your direction or skill").fill("Ceramic art");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("textbox")).toHaveCount(0);
  await expect(page.getByRole("button",{name:"Continue",exact:true})).toBeDisabled();
  await page.getByRole("button",{name:"Complete a practical project",exact:true}).click();
  await expect(page.getByRole("button",{name:"Complete a practical project",exact:true})).toHaveAttribute("aria-pressed","true");
  await expect(page.getByRole("textbox")).toHaveCount(0);
  await page.getByRole("button",{name:"Continue",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Let's make a plan that fits your life."})).toBeVisible();
  await page.getByRole("button",{name:"Back",exact:true}).click();
  await expect(page.getByRole("button",{name:"Complete a practical project",exact:true})).toHaveAttribute("aria-pressed","true");
  await page.getByRole("button",{name:"Back",exact:true}).click();
  await expect(page.getByLabel("Your direction or skill")).toHaveValue(
    "Ceramic art",
  );
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
});
