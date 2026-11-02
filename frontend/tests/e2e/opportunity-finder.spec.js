import { test, expect } from "@playwright/test";
import { mockProfiles, register } from "../helpers/students";

test.use({ viewport: { width: 375, height: 812 } });

const row = { id: "pathway-1", title: "Join a campus civic survey team", involves: "Help a campus team document local student needs.", relevance: "This connects your social impact interest with practical investigation.", readiness: "Ready now", brings: [], preparation: [], evidence: [{ field: "interest", value: "social impact" }], get_started: ["Ask a campus group about a small volunteer task."], first_move: "Draft three questions about campus accessibility.", gains: ["Interview experience"], weekly_hours: 2, duration_weeks: 3 };

test("pathways load, save, dismiss, restore and transfer only a draft to Goal Builder", async ({ page }) => {
  await mockProfiles(page);
  let saved = []; let dismissed = false; let generated = false; let generations = 0;
  await page.route("**/api/goals/**", route => route.fulfill({ json: route.request().url().includes("/options") ? { outcomes: [{ id: "custom", label: "Other" }], skill_levels: [], today: "2026-11-02", saved_directions: [], examples: {}, topic_examples: [] } : { goals: [] } }));
  await page.route("**/api/opportunity-finder/**", async route => {
    const url = route.request().url();
    if (url.endsWith("/generate")) { generations++; generated = true; }
    if (url.endsWith("/save")) saved = [row];
    if (url.endsWith("/dismiss")) { dismissed = true; saved = []; }
    return route.fulfill({ json: { recommendations: generated && !dismissed ? [{ ...row, saved: saved.length > 0 }] : [], saved, stale: !generated, workload: { available_weekly_hours: 6, goal_commitment_hours: 2, remaining_weekly_hours: 4 }, skill_levels: [] } });
  });
  await register(page);
  await page.getByRole("button", { name: "Toggle navigation", exact: true }).click();
  await page.getByRole("button", { name: "Opportunities", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Opportunity Finder", exact: true })).toBeVisible();
  await expect(page.getByRole("complementary", { name: "OnePath guide" })).toBeVisible();
  await page.getByRole("button", { name: "Find my opportunities" }).click();
  await expect(page.getByRole("heading", { name: row.title })).toBeVisible();
  await expect(page.getByRole("complementary", { name: "OnePath guide" })).toContainText("Here are some ways");
  await page.getByRole("button", { name: "Explore pathway", exact: true }).click();
  await expect(page.getByRole("heading", { name: "What you already bring" })).toHaveCount(0);
  await expect(page.getByRole("heading", { name: "What you may need to strengthen" })).toHaveCount(0);
  await page.getByRole("button", { name: "Save for later", exact: true }).click();
  await expect(page.getByRole("button", { name: "Saved", exact: true })).toBeDisabled();
  await page.reload();
  await expect(page.getByRole("heading", { name: row.title })).toBeVisible();
  expect(generations).toBe(1);
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.getByRole("button", { name: "Turn into a goal" }).click();
  await expect(page).toHaveURL(/#goals$/);
  await expect(page.getByRole("textbox", { name: "What would you like to achieve?" })).toHaveValue(new RegExp(row.first_move));
  await page.getByRole("button", { name: "Toggle navigation", exact: true }).click();
  await page.getByRole("button", { name: "Opportunities", exact: true }).click();
  await page.getByRole("button", { name: "Not interested" }).click();
  await expect(page.getByRole("heading", { name: row.title })).toHaveCount(0);
  await page.reload();
  await expect(page.getByRole("heading", { name: row.title })).toHaveCount(0);
});

test("failed generation shows retry and no fabricated pathways", async ({ page }) => {
  await mockProfiles(page);
  await page.route("**/api/opportunity-finder/**", route => route.fulfill(route.request().method() === "POST" ? { status: 503, json: { detail: { message: "We could not generate reliable pathways. Please retry." } } } : { json: { recommendations: [], saved: [], stale: true, workload: {}, skill_levels: [] } }));
  await register(page);
  await page.getByRole("button", { name: "Toggle navigation", exact: true }).click();
  await page.getByRole("button", { name: "Opportunities", exact: true }).click();
  await expect(page.getByRole("complementary", { name: "OnePath guide" })).toBeVisible();
  await page.getByRole("button", { name: "Find my opportunities" }).click();
  await expect(page.getByRole("alert")).toContainText("could not generate reliable pathways");
  await expect(page.getByRole("button", { name: "Retry", exact: true })).toBeVisible();
  await expect(page.locator(".pathway-card")).toHaveCount(0);
});


test("guide stays visible during generation and repeated clicks send one request", async ({ page }) => {
  await mockProfiles(page);
  let generations = 0;
  let finish;
  const pending = new Promise(resolve => { finish = resolve; });
  await page.route("**/api/opportunity-finder/**", async route => {
    if (route.request().url().endsWith("/generate")) {
      generations++;
      await pending;
      return route.fulfill({ json: { recommendations: [row], saved: [], stale: false, generated: true, skill_levels: [] } });
    }
    return route.fulfill({ json: { recommendations: [], saved: [], stale: true, generated: false, skill_levels: [] } });
  });
  await register(page);
  await page.getByRole("button", { name: "Toggle navigation", exact: true }).click();
  await page.getByRole("button", { name: "Opportunities", exact: true }).click();
  const guide = page.getByRole("complementary", { name: "OnePath guide" });
  await expect(guide).toContainText("Want to discover opportunities");
  expect(generations).toBe(0);
  await expect(page.locator(".pathway-group")).toHaveCount(0);
  await page.getByRole("button", { name: "Find my opportunities" }).click();
  await expect(guide).toContainText("Finding opportunities that fit what you already bring");
  const button = page.getByRole("button", { name: "Finding opportunities...", exact: true });
  await expect(button).toBeDisabled();
  await button.evaluate(el => { el.click(); el.click(); });
  expect(generations).toBe(1);
  finish();
  await expect(page.getByRole("heading", { name: row.title })).toBeVisible();
  await expect(guide).toContainText("Here are some ways");
});

test("goal handoff includes preparation and evidence without saving a goal", async ({ page }) => {
  await mockProfiles(page);
  const prepared = { ...row, readiness: "A small step away", preparation: [{ skill: "Survey design", why: "Write clearer questions.", practice: "Draft and peer-review five questions.", hours: 2 }], brings: ["Writing"] };
  await page.route("**/api/opportunity-finder/**", route => route.fulfill({ json: { recommendations: [prepared], saved: [], stale: false, generated: true, skill_levels: [] } }));
  const goalWrites = [];
  await page.route("**/api/goals/**", route => {
    if (route.request().method() === "POST") goalWrites.push(route.request().url());
    return route.fulfill({ json: route.request().url().includes("/options") ? { outcomes: [{ id: "custom", label: "Other" }], skill_levels: [], today: "2026-11-02", saved_directions: [], examples: {}, topic_examples: [] } : { goals: [] } });
  });
  await register(page);
  await page.getByRole("button", { name: "Toggle navigation", exact: true }).click();
  await page.getByRole("button", { name: "Opportunities", exact: true }).click();
  await page.getByRole("button", { name: "Explore pathway", exact: true }).click();
  await expect(page.getByRole("heading", { name: "What you may need to strengthen" })).toBeVisible();
  await page.getByRole("button", { name: "Turn into a goal" }).click();
  const input = page.getByRole("textbox", { name: "What would you like to achieve?" });
  await expect(input).toHaveValue(/Preparation: Survey design/);
  await expect(input).toHaveValue(/Profile evidence: interest: social impact/);
  expect(goalWrites).toEqual([]);
});

test("internal evidence references stay out of cached, saved and goal-handoff text", async ({ page }) => {
  await mockProfiles(page);
  const token = "e_1234567890abcdef1234";
  const other = "e_abcdef1234567890abcd";
  const cached = { ...row,
    title: `${row.title} [${token}]`,
    involves: `${row.involves} (${token})`,
    relevance: `Connect your interests (${token}, ${other}) with community work.`,
    first_move: `Draft three questions (${token}).`,
    brings: [`Python (${token})`],
    preparation: [{ skill: "Interviewing", why: `Ask clearer questions (${token}).`, practice: `Practise with a peer (${token}).`, hours: 1 }],
    get_started: [`Ask a campus group (${token}).`],
    gains: [`Interview experience (${token})`],
    evidence: [{ field: "interest", value: `social impact (${token})` }],
    evidence_ids: [token], brings_ids: [other],
  };
  await page.route("**/api/goals/**", route => route.fulfill({ json: route.request().url().includes("/options")
    ? { outcomes: [{ id: "custom", label: "Other" }], skill_levels: [], saved_directions: [], examples: {}, topic_examples: [] }
    : { goals: [] } }));
  await page.route("**/api/opportunity-finder/**", route => route.fulfill({ json: { recommendations: [cached], saved: [cached], generated: true, stale: false, skill_levels: [] } }));
  await register(page);
  await page.getByRole("button", { name: "Toggle navigation", exact: true }).click();
  await page.getByRole("button", { name: "Opportunities", exact: true }).click();
  await expect(page.getByRole("heading", { name: row.title, exact: true })).toBeVisible();
  await page.getByRole("button", { name: "Explore pathway", exact: true }).click();
  await expect(page.locator("body")).not.toContainText(/e_[0-9a-f]{20}/i);
  await expect(page.getByText("Connect your interests with community work.", { exact: true }).first()).toBeVisible();
  await page.getByRole("button", { name: "Saved for later (1)", exact: true }).click();
  await page.getByRole("button", { name: "Explore pathway", exact: true }).click();
  await expect(page.locator("body")).not.toContainText(/e_[0-9a-f]{20}/i);
  await page.getByRole("button", { name: "Turn into a goal", exact: true }).click();
  const goal = page.getByRole("textbox", { name: "What would you like to achieve?" });
  await expect(goal).toHaveValue(/Draft three questions/);
  expect(await goal.inputValue()).not.toMatch(/e_[0-9a-f]{20}/i);
});

test("shared text cleanup preserves operational identifiers and unchanged text", async ({ page }) => {
  await page.goto("/");
  const result = await page.evaluate(async () => {
    const { cleanStudentData } = await import("/src/services/api.js");
    const id = "e_1234567890abcdef1234";
    const input = { id, goal_id: id, evidence_ids: [id], text: `Your interest (${id}).`, nested: [{ message: `Try Python [${id}].` }], signed_text: "  Keep  these spaces.\n", subjects: ["computer science "] };
    return { before: JSON.stringify(input), after: cleanStudentData(input), unchanged: JSON.stringify(input) };
  });
  expect(result.before).toBe(result.unchanged);
  expect(result.after.id).toBe("e_1234567890abcdef1234");
  expect(result.after.goal_id).toBe(result.after.id);
  expect(result.after.evidence_ids).toEqual([result.after.id]);
  expect(result.after.text).toBe("Your interest.");
  expect(result.after.nested[0].message).toBe("Try Python.");
  expect(result.after.signed_text).toBe("  Keep  these spaces.\n");
  expect(result.after.subjects).toEqual(["computer science "]);
});