import { test, expect } from "@playwright/test";
import fixture from "../helpers/direction-result.js";
import { student } from "../helpers/students";

for (const width of [1280, 375]) {
  test(`direction results, actual contribution bars, compare and save at ${width}px`, async ({ page }) => {
    await page.setViewportSize({ width, height: 900 });
    const saved = [];
    await page.route("**/api/directions/**", async (route) => {
      const path = new URL(route.request().url()).pathname;
      if (path.endsWith("/options")) return route.fulfill({json: { discovery: {} }});
      if (path.includes("/students/")) return route.fulfill({json: {finder_data: fixture, saved_directions: saved, experiments: []}});
      if (path.endsWith("/saved")) {
        const id = route.request().postDataJSON().direction_id;
        const d = fixture.result.recommendations.find((row) => row.id === id);
        const row = {id, direction_key: id, name: d.name, domain: d.domain};
        saved.push(row);
        return route.fulfill({status: 201, json: row});
      }
      throw new Error(`Unexpected request ${path}`);
    });
    await page.addInitScript((profile) => {
      localStorage.setItem("onepath.studentId", profile.id);
      localStorage.setItem("onepath.student", JSON.stringify(profile));
    }, student);
    await page.goto("/#dashboard");
    await page.getByRole("button", {name: "Discover Directions", exact: true}).click();
    const cards = page.locator(".finder-result-card");
    await expect(cards).toHaveCount(fixture.result.recommendations.length);
    const first = fixture.result.recommendations[0];
    await expect(cards.first()).toContainText(first.name);
    await expect(cards.first()).toContainText("Best Match");
    for (let i = 0; i < fixture.result.recommendations.length; i++) {
      const score = fixture.result.recommendations[i].heuristic_points;
      const circle = cards.nth(i).getByRole("meter", {name: "Total profile alignment", exact: true});
      await expect(circle).toBeVisible();
      await expect(circle).toHaveAttribute("aria-valuenow", String(score));
      await expect(circle).toContainText(score.toFixed(1));
    }
    for (let i = 0; i < fixture.result.recommendations.length; i++) {
      await expect(cards.nth(i).locator(".finder-explanations > section")).toHaveCount(2);
      await expect(cards.nth(i).getByRole("heading", {name: "Why it matches you", exact: true})).toBeVisible();
      await expect(cards.nth(i).getByRole("heading", {name: "What this direction involves", exact: true})).toBeVisible();
      await expect(cards.nth(i).getByLabel("OnePath guide")).toBeVisible();
      await expect(cards.nth(i)).not.toContainText("What you could explore next");
      await expect(cards.nth(i).locator(".experiment-card, .finder-path")).toHaveCount(0);
    }
    await expect(cards.first().locator(".finder-match-details details")).toHaveCount(0);
    for (let i = 0; i < fixture.result.recommendations.length; i++) {
      const row = fixture.result.recommendations[i];
      const strengths = cards.nth(i).getByRole("region", {name: "Your existing skills and experience", exact: true});
      const gaps = cards.nth(i).getByRole("region", {name: "Skills to develop", exact: true});
      await expect(strengths).toBeVisible();
      await expect(gaps).toBeVisible();
      for (const strength of row.strengths) await expect(strengths).toContainText(strength);
      for (const skill of row.skill_gaps) await expect(gaps).toContainText(skill);
    }
    for (const [key, value] of Object.entries(first.criteria)) {
      if (value === 0) continue;
      const labels = {topics:"Topics", scenarios:"Scenarios", activities:"Activities", "work style":"Work style", "skills bonus":"Skills bonus", "experience bonus":"Experience bonus", "dislike adjustment":"Dislike penalty"};
      await expect(cards.first().getByRole("meter", {name: labels[key], exact: true})).toBeVisible();
      await expect(cards.first().getByRole("meter", {name: labels[key], exact: true})).toHaveAttribute("aria-valuenow", String(value));
    }
    for (let i = 0; i < 2; i++) {
      await cards.nth(i).getByRole("button", {name:"Compare direction", exact:true}).click();
      await cards.nth(i).getByRole("button", {name:"Save direction", exact:true}).click();
    }
    await expect(page.locator(".finder-comparison-grid article")).toHaveCount(2);
    await expect(page.locator(".finder-saved-tag")).toHaveCount(2);
    expect(await page.evaluate(() => document.documentElement.scrollWidth <= innerWidth)).toBe(true);
    await page.reload();
    await expect(page.locator(".finder-saved-tag")).toHaveCount(2);
  });
}

test("subject input preserves keyboard spaces and comma-separated multi-word subjects", async ({ page }) => {
  await page.addInitScript(profile => {
    localStorage.setItem("onepath.studentId", profile.id);
    localStorage.setItem("onepath.student", JSON.stringify(profile));
  }, student);
  await page.route("**/api/directions/**", route => route.fulfill({ json:
    route.request().url().endsWith("/options")
      ? { discovery: {} }
      : { finder_data: null, saved_directions: [], experiments: [] }
  }));
  await page.goto("/#directions");
  const subjects = page.getByRole("textbox", { name: "Subjects you enjoy learning about" });
  await subjects.fill("computer");
  await subjects.press("Space");
  await expect(subjects).toHaveValue("computer ");
  await subjects.pressSequentially("science,");
  await subjects.press("Space");
  await expect(subjects).toHaveValue("computer science, ");
  await subjects.pressSequentially("social psychology");
  await expect(subjects).toHaveValue("computer science, social psychology");
  await subjects.press("End");
  await subjects.press("Space");
  await subjects.press("Backspace");
  await expect(subjects).toHaveValue("computer science, social psychology");
});