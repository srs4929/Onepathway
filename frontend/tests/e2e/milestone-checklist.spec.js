import { test, expect } from "@playwright/test";
import { student } from "../helpers/students";

test("checklists automatically update status, survive reload and roll back failed saves", async ({
  page,
}) => {
  const goalId = "f54ded4c-06dc-4c11-baa2-4f0a4ec584aa";
  const deadline = new Date(Date.now() + 56 * 86400000)
    .toISOString()
    .slice(0, 10);
  const ids = [
    "8ad74f1a-4433-44a3-a537-27832bd60801",
    "8ad74f1a-4433-44a3-a537-27832bd60802",
    "8ad74f1a-4433-44a3-a537-27832bd60803",
    "8ad74f1a-4433-44a3-a537-27832bd60804",
  ];
  const milestone = (id, title, description, titles, start) => ({
    id,
    title,
    description,
    estimated_hours: 3,
    deadline,
    completion_criteria: ["Create a short example and explain it"],
    resource_ids: [],
    status: "pending",
    completed: false,
    tasks: titles.map((title, i) => ({
      id: ids[start + i],
      title,
      completed: false,
    })),
  });
  let stored = {
    goal_id: goalId,
    input: {
      entry: "explore",
      topic: "Public Speaking",
      outcome: "project",
      specific_goal: "Create a short recorded presentation",
      skill_level: "beginner",
      weekly_hours: 4,
      target_deadline: deadline,
      duration_weeks: null,
      saved_direction_id: null,
    },
    plan: {
      title: "Make a short presentation",
      description: "Practise and record a short talk.",
      start_date: new Date().toISOString().slice(0, 10),
      completion_criteria: ["Record a short presentation"],
      resources: [],
      resource_status: "No learning links are attached.",
      assumptions: [],
      milestones: [
        milestone(
          "0dfb96fc-9685-4c4a-9e71-3d1a4a5ffdc1",
          "Prepare your talk",
          "Read a short guide. Write an introduction.",
          ["Read a short guide.", "Write an introduction."],
          0,
        ),
        milestone(
          "0dfb96fc-9685-4c4a-9e71-3d1a4a5ffdc2",
          "Record your talk",
          "Practise the talk. Record one version.",
          ["Practise the talk.", "Record one version."],
          2,
        ),
      ],
    },
    feasibility: {
      status: "Feasible",
      remaining_estimated_hours: 6,
      available_capacity: 32,
      weekly_hours: 4,
      weeks_until_deadline: 8,
      total_estimated_hours: 6,
      issues: [],
      notes: [],
      suggestions: [],
      milestone_checks: [],
    },
    can_save: true,
    resources: {},
    saved_direction: null,
    status: "active",
    progress: { completed: 0, total: 2 },
  };
  const saves = [];
  let failNextSave = false;
  const refresh = (data) => ({
    ...data,
    progress: {
      completed: data.plan.milestones.filter((m) => m.completed).length,
      total: data.plan.milestones.length,
    },
  });
  await page.addInitScript((profile) => {
    localStorage.setItem("onepath.student", JSON.stringify(profile));
    localStorage.setItem("onepath.studentId", profile.id);
  }, student);
  await page.route("**/api/goals/**", async (route) => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/options"))
      return route.fulfill({
        json: {
          outcomes: [],
          skill_levels: [],
          saved_directions: [],
          examples: {},
          topic_examples: [],
          today: new Date().toISOString().slice(0, 10),
        },
      });
    if (path.endsWith("/validate")) {
      const data = route.request().postDataJSON();
      return route.fulfill({
        json: refresh({ ...stored, input: data.input, plan: data.plan }),
      });
    }
    if (path.endsWith("/save")) {
      if (failNextSave) {
        failNextSave = false;
        return route.fulfill({
          status: 503,
          json: { detail: "Your checklist could not be saved. Try again." },
        });
      }
      const data = route.request().postDataJSON();
      saves.push(data);
      stored = refresh({ ...stored, input: data.input, plan: data.plan });
      return route.fulfill({ status: 201, json: stored });
    }
    if (path.endsWith(`/students/${student.id}`))
      return route.fulfill({ json: { goals: [stored] } });
    throw Error(`Unexpected request ${path}`);
  });
  await page.goto("/#goals");
  await page
    .getByRole("heading", { name: "Your goal workspace", exact: true })
    .waitFor();
  await expect(page.getByRole("checkbox")).toHaveCount(4);
  await expect(
    page.getByRole("heading", {
      name: "What you'll be able to do",
      exact: true,
    }),
  ).toHaveCount(2);
  await expect(
    page.getByText("Read a short guide. Write an introduction.", {
      exact: true,
    }),
  ).toHaveCount(0);
  const first = () =>
    page.getByRole("region", {
      name: "Tasks for Prepare your talk",
      exact: true,
    });
  const status = () =>
    page.getByRole("combobox", {
      name: "Status for Prepare your talk",
      exact: true,
    });
  async function task(label, checked) {
    const response = page.waitForResponse(
      (r) => r.url().endsWith("/api/goals/save") && r.status() === 201,
    );
    await page
      .getByRole("checkbox", { name: label, exact: true })
      .setChecked(checked);
    await response;
    await expect(
      page.getByRole("checkbox", { name: label, exact: true }),
    ).toBeEnabled();
  }
  await task("Read a short guide.", true);
  await expect(
    first().getByText("1 of 2 completed", { exact: true }),
  ).toBeVisible();
  await expect(status()).toHaveValue("in_progress");
  await page.reload();
  await expect(
    page.getByRole("checkbox", { name: "Read a short guide.", exact: true }),
  ).toBeChecked();
  await expect(
    first().getByText("1 of 2 completed", { exact: true }),
  ).toBeVisible();
  await task("Read a short guide.", false);
  await page.reload();
  await expect(
    page.getByRole("checkbox", { name: "Read a short guide.", exact: true }),
  ).not.toBeChecked();
  await task("Read a short guide.", true);
  await task("Write an introduction.", true);
  await expect(
    first().getByText("2 of 2 completed", { exact: true }),
  ).toBeVisible();
  await expect(status()).toHaveValue("completed");
  expect(stored.progress.completed).toBe(1);
  await task("Read a short guide.", false);
  await page.reload();
  await expect(status()).toHaveValue("in_progress");
  expect(stored.progress.completed).toBe(0);
  await expect(first().getByText("1 of 2 completed", { exact: true })).toBeVisible();
  await task("Write an introduction.", false);
  await expect(status()).toHaveValue("pending");
  expect(saves[0].plan.milestones[0].status).toBe("in_progress");
  expect(saves[0].plan.milestones[0].completed).toBe(false);
  failNextSave = true;
  const failed = page.waitForResponse(
    (r) => r.url().endsWith("/api/goals/save") && r.status() === 503,
  );
  await page
    .getByRole("checkbox", { name: "Practise the talk.", exact: true })
    .check();
  await failed;
  await expect(
    page.getByRole("checkbox", { name: "Practise the talk.", exact: true }),
  ).not.toBeChecked();
  await expect(page.getByRole("alert")).toContainText(
    "Your checklist could not be saved",
  );
  expect(stored.plan.milestones[1].tasks[0].completed).toBe(false);
  await page.getByRole("button", { name: "Edit my plan", exact: true }).click();
  await page.getByRole("button", { name: "Edit step", exact: true }).first().click();
  await page.getByRole("checkbox", { name: "Read a short guide.", exact: true }).check();
  await page.getByRole("checkbox", { name: "Write an introduction.", exact: true }).check();
  await page.getByRole("button", { name: "Save step", exact: true }).click();
  await expect(status()).toHaveValue("completed");
  await page.getByRole("button", { name: "Edit step", exact: true }).first().click();
  await page.getByRole("checkbox", { name: "Read a short guide.", exact: true }).uncheck();
  await page.getByRole("checkbox", { name: "Write an introduction.", exact: true }).uncheck();
  await page.getByRole("button", { name: "Save step", exact: true }).click();
  await expect(status()).toHaveValue("pending");
  await page.setViewportSize({ width: 390, height: 844 });
  expect(
    await page.evaluate(
      () => document.documentElement.scrollWidth > innerWidth,
    ),
  ).toBe(false);
});
