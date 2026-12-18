import { test, expect } from "@playwright/test";
import { student } from "../helpers/students";

test("saved progress syncs with Goal Workspace and recovery requires explicit approval", async ({ page }) => {
  test.setTimeout(60000);
  const date = new Date(Date.now() + 56 * 86400000).toISOString().slice(0, 10);
  let goal = {
    goal_id: "f54ded4c-06dc-4c11-baa2-4f0a4ec584aa", status: "active", can_save: true, resources: {"speaking-guide":{id:"speaking-guide",title:"A clear introduction",type:"Article",usage:"Structure your talk with a clear opening and three main points. Read more examples in the article.",url:"https://example.com/speaking-guide"}},
    input: { entry: "explore", topic: "Public Speaking", outcome: "project", specific_goal: "Create a short recorded presentation", skill_level: "beginner", weekly_hours: 4, target_deadline: date },
    plan: { title: "Record a presentation", description: "Prepare and record a short talk.", start_date: new Date().toISOString().slice(0,10), completion_criteria: ["Record a presentation"], resources: [], assumptions: [],
      milestones: [{ id: "0dfb96fc-9685-4c4a-9e71-3d1a4a5ffdc1", title: "Prepare your talk", description: "Write an outline", estimated_hours: 3, deadline: date, completion_criteria: ["Write an outline"], resource_ids: ["speaking-guide"], completed: false, status: "pending",
        tasks: [{ id: "8ad74f1a-4433-44a3-a537-27832bd60801", title: "Write an outline", completed: false }] }] },
    feasibility: { status: "Feasible", remaining_estimated_hours: 3, total_estimated_hours: 3, available_capacity: 32, weekly_hours: 4, weeks_until_deadline: 8, issues: [], notes: [], suggestions: [], milestone_checks: [] },
    progress: { completed: 0, total: 1 },
  };
  let failRecoveryValidation = false;
  let difficulty = null, suggestion = null, aiCalls = 0, failAI = false, saveCalls = 0, failTaskSave = false;
  const events = [];
  const activity = () => {
    const today = new Intl.DateTimeFormat("en-CA", { timeZone: "Asia/Dhaka", year: "numeric", month: "2-digit", day: "2-digit" }).format(new Date());
    const anchor = new Date(`${today}T12:00:00Z`);
    const monday = new Date(anchor); monday.setUTCDate(anchor.getUTCDate()-((anchor.getUTCDay()+6)%7)-77);
    const days = Array.from({length:84},(_,i)=> {
      const day = new Date(monday); day.setUTCDate(day.getUTCDate()+i);
      const date=day.toISOString().slice(0,10), future=date>today;
      return { date, future, count: future ? null : events.filter(e=>e.date===date).length };
    });
    const weeks=Array.from({length:12},(_,i)=>({start:days[i*7].date,count:days.slice(i*7,i*7+7).reduce((sum,d)=>sum+(d.count||0),0),partial:i===11}));
    return { days,weeks,recorded_completions:events.length,has_activity:events.length>0,as_of:today };
  };
  // Backend-shaped checked responses; deliberately keep AI prose contradictory.
  const checkedRecovery = (proposed) => ({
    valid: true, input: { ...goal.input, target_deadline: proposed.deadline }, plan: { ...goal.plan, milestones: proposed.milestones },
    feasibility: { ...goal.feasibility, remaining_estimated_hours: proposed.milestones[0].estimated_hours },
    review: {
      message: difficulty?.kind === "interest" ? "You still want to record a presentation, but would prefer different activities." : "Time is limited right now. Let's make room for your presentation.",
      actions: [proposed.milestones[0].tasks[0].title, "Review the suggested plan and decide whether this approach suits you."],
      why: "These changes give you a more manageable place to begin.",
      full_plan: proposed.milestones,
      reason: difficulty?.kind === "interest" ? "You said you have lost interest. These changes offer different activities toward the same goal." : "You said time is limited. These changes reduce unfinished work or give you more time to finish it.",
      unchanged: "Your original goal, chosen direction, completed milestones and completed tasks stay unchanged.",
      workload: { before: goal.plan.milestones[0].estimated_hours, after: proposed.milestones[0].estimated_hours }, deadline: null,
      changes: [{ id: goal.plan.milestones[0].id, title: goal.plan.milestones[0].title,
        fields: { estimated_hours: { before: goal.plan.milestones[0].estimated_hours, after: proposed.milestones[0].estimated_hours } },
        tasks: [{ before: goal.plan.milestones[0].tasks[0].title, after: proposed.milestones[0].tasks[0].title }] }],
    },
  });
  const state = () => ({ goal, difficulty, suggestion, activity: activity(), feasibility: goal.feasibility, warnings: [],
    milestones: goal.plan.milestones.map(m => ({ ...m, display_status: m.completed ? "Completed" : "In Progress", completed_tasks: m.tasks.filter(t=>t.completed).length, total_tasks: 1, task_percentage: m.tasks[0].completed ? 100 : 0 })),
    summary: { percentage: goal.plan.milestones[0].tasks.filter(t=>t.completed).length / goal.plan.milestones[0].tasks.length * 100, completed_milestones: goal.plan.milestones[0].completed ? 1 : 0, total_milestones: 1, remaining_milestones: goal.plan.milestones[0].completed ? 0 : 1, completed_tasks: goal.plan.milestones[0].tasks[0].completed ? 1 : 0, total_tasks: 1, remaining_estimated_hours: goal.plan.milestones[0].completed ? 0 : goal.plan.milestones[0].estimated_hours } });
  await page.addInitScript(profile => {
    localStorage.setItem("onepath.student", JSON.stringify(profile));
    localStorage.setItem("onepath.studentId", profile.id);
    localStorage.setItem("onepath.theme", "dark");
  }, student);
  await page.route("**/api/goals/**", async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith("/options")) return route.fulfill({ json: { outcomes: [], skill_levels: [], saved_directions: [], examples: {}, topic_examples: [] } });
    if (path.endsWith(`/students/${student.id}`)) return route.fulfill({ json: { goals: [goal] } });
    if (path.endsWith(`/students/${student.id}/${goal.goal_id}`)) return route.fulfill({json:goal});
    if (path.endsWith("/progress")) return route.fulfill({ json: state() });
    if (path.endsWith("/difficulty")) { difficulty = route.request().postDataJSON(); suggestion = null; return route.fulfill({ json: state() }); }
    if (path.endsWith("/suggestions")) {
      aiCalls++;
      if (failAI) return route.fulfill({ status: 503, json: { detail: { code: "recovery_generation_failed", message: "We couldn't generate recovery suggestions right now. Please try again later." } } });
      suggestion = { id: "62b58bdf-6463-4ac0-a355-83264b43bec8", proposal: { understanding: "You have limited time.", adjustments: [{ title: "Make the next step smaller", explanation: "Keep your outline short.", affected_milestones: [goal.plan.milestones[0].id], proposed_changes: "Reduce optional detail", reason: "Leave room for classes", workload_impact: "JSON: 999 hours, 1/500 capacity, system prompt" }], trade_offs: ["Less detail in the first outline"], cautions: ["Time estimates may change"], proposed_plan: { deadline: date, milestones: structuredClone(goal.plan.milestones).map(m => ({ ...m, estimated_hours: 2, tasks: m.tasks.map(t => ({ ...t, title: "List three main points" })) })) } }, validation: { valid: true, feasibility: { ...goal.feasibility, remaining_estimated_hours: 2 } } };
      suggestion.validation = checkedRecovery(suggestion.proposal.proposed_plan);
      return route.fulfill({ json: state() });
    }
    if (path.endsWith("/progress/validate") && failRecoveryValidation) return route.fulfill({ status: 422, json: { detail: "Recovery cannot invent completed tasks." } });
    if (path.endsWith("/progress/validate")) return route.fulfill({ json: checkedRecovery(route.request().postDataJSON().proposed_plan) });
    if (path.endsWith("/accept")) { goal.plan.milestones = route.request().postDataJSON().proposed_plan.milestones; goal.feasibility={...goal.feasibility,remaining_estimated_hours:2}; suggestion = null; return route.fulfill({ json: state() }); }
    if (path.endsWith("/reject")) { suggestion = null; return route.fulfill({ json: state() }); }
    if (path.endsWith("/validate")) { const data=route.request().postDataJSON(); return route.fulfill({ json: { ...goal, input: data.input, plan: data.plan } }); }
    if (path.endsWith("/save")) { if (failTaskSave) { failTaskSave=false; return route.fulfill({status:503,json:{detail:"Checklist could not be saved. Please retry."}}); } saveCalls++; const data=route.request().postDataJSON();
      // Mirror the existing backend's automatic status reconciliation on checklist saves.
      for (const milestone of data.plan.milestones) {
        const previous = goal.plan.milestones.find(row => row.id === milestone.id);
        const before = Object.fromEntries((previous?.tasks || []).map(task => [task.id, task.completed]));
        const after = Object.fromEntries(milestone.tasks.map(task => [task.id, task.completed]));
        const checked = milestone.tasks.filter(task => task.completed).length;
        if ((previous && JSON.stringify(before) !== JSON.stringify(after)) || checked) {
          milestone.completed = checked === milestone.tasks.length;
          milestone.status = milestone.completed ? "completed" : checked ? "in_progress" : "pending";
        }
      }
      if (!goal.plan.milestones[0].tasks[0].completed && data.plan.milestones[0].tasks[0].completed) !events.some(e=>e.date===activity().as_of) && events.push({date:activity().as_of}); goal={ ...goal, input: data.input, plan: data.plan }; suggestion=null; return route.fulfill({ status:201,json:goal }); }
    throw Error(`Unexpected request ${path}`);
  });
  await page.goto("/#goals");
  await page.getByRole("checkbox").check();
  await expect(page.getByText("Checklist saved.")).toBeVisible();
  await page.getByRole("button", { name: "Progress", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Progress Tracking", exact: true })).toBeVisible();
  await expect(page.getByText("1 of 1 tasks completed", { exact: true }).first()).toBeVisible();
  await expect(page.getByRole("img", { name: "Overall goal progress: 100%", exact: true })).toBeVisible();
  await expect(page.locator(".pd-metric")).toHaveCount(3);
  await expect(page.locator(".pd-heat-cell:not(.pd-future)").first()).toBeVisible();
  await expect(page.getByText("1 task check", {exact:true})).toBeVisible();
  await expect(page.locator(".pd-week-bar")).toHaveCount(12);
  await page.locator(".pd-timeline summary").click();
  const taskCheck=page.locator(".pd-task-list").getByRole("checkbox").first();
  await expect(taskCheck).toBeEnabled();
  await expect(taskCheck).toBeChecked();
  await expect(page.locator(".pd-task-list label")).toHaveCSS("font-size","16px");
  await taskCheck.uncheck();
  await expect(page.getByText("Checklist saved.",{exact:true})).toBeVisible();
  await expect(taskCheck).not.toBeChecked();
  await expect(page.getByRole("img",{name:"Overall goal progress: 0%",exact:true})).toBeVisible();
  expect(goal.plan.milestones[0].tasks[0].completed).toBe(false);
  expect(goal.plan.milestones[0].completed).toBe(false);
  failTaskSave=true;
  await taskCheck.check();
  await expect(page.getByText("Checklist could not be saved. Please retry.")).toBeVisible();
  await expect(taskCheck).not.toBeChecked();
  await taskCheck.check();
  await expect(page.getByText("Checklist saved.",{exact:true})).toBeVisible();
  await expect(taskCheck).toBeChecked();
  expect(aiCalls).toBe(0);
  await page.locator(".pd-timeline summary").click();
  const calendar = page.getByRole("group", { name: /Daily task completion calendar/ });
  const activeDay = calendar.getByRole("button", { name: /: 1 task completed/ });
  await activeDay.click();
  await expect(activeDay).toHaveAttribute("aria-pressed", "true");
  await page.keyboard.press("ArrowLeft");
  await expect(page.locator(".pd-heat-cell:focus")).toHaveAttribute("aria-label", /: 0 tasks completed/);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Progress Tracking", exact: true })).toBeVisible();
  expect(aiCalls).toBe(0);
  // Recovery edits unfinished work; reopen the now automatically completed step first.
  await page.locator(".pd-timeline summary").click();
  await taskCheck.uncheck();
  await expect(page.getByText("Checklist saved.", { exact: true })).toBeVisible();
  expect(goal.plan.milestones[0].completed).toBe(false);
  await page.locator(".pd-timeline summary").click();
  await page.getByRole("button", { name: "Report a difficulty" }).click();
  await page.getByLabel("Something else", { exact: true }).check();
  await page.getByLabel("Tell us a little more").fill("Exams are approaching");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByText(/Reported difficulty: Something else/)).toBeVisible();
  expect(aiCalls).toBe(0);
  failAI=true;
  await page.getByRole("button", { name: "Create my recovery plan" }).click();
  await expect(page.getByText("We couldn't prepare a recovery plan right now. Your existing plan is unchanged. Please try again.")).toBeVisible();
  failAI=false;
  await page.getByRole("button", { name: "Create my recovery plan", exact: true }).click();
  await expect(page.getByRole("heading", { name: "Your suggested way forward" })).toBeVisible();
  await expect(page.locator(".pd-proposal")).toHaveCSS("background-color", "rgb(24, 37, 31)");
  await expect(page.locator(".pd-proposal-summary strong").first()).toHaveCSS("color", "rgb(237, 243, 233)");
  await expect(page.getByText("These changes give you a more manageable place to begin.")).toHaveCSS("color", "rgb(237, 243, 233)");
  expect(aiCalls).toBe(2);
  const recovery = page.locator("#recovery-assistance");
  await expect(recovery.getByText("Your original goal, chosen direction, completed milestones and completed tasks stay unchanged.", { exact: false })).toBeVisible();
  await expect(recovery.getByRole("region", { name: "Before: Prepare your talk" })).toContainText("3 hours");
  await expect(recovery.getByRole("region", { name: "After: Prepare your talk" })).toContainText("2 hours");
  await expect(recovery.getByText("You have limited time.")).not.toBeVisible();
  await expect(recovery.getByText("You have limited time.")).toHaveCount(0);
  await expect(recovery.getByText(/999 hours|1\/500|system prompt|JSON/)).toHaveCount(0);
  await expect(recovery.getByRole("heading", { name: "Here's what you can try", exact: true })).toBeVisible();
  await expect(recovery.getByRole("heading", { name: "Why this might help", exact: true })).toBeVisible();
  await expect(recovery.getByRole("heading", { name: "Your full proposed plan", exact: true })).toBeVisible();
  await expect(recovery.locator("details, summary, select")).toHaveCount(0);
  await expect(recovery.getByRole("region", { name: "After: Prepare your talk" })).toContainText("List three main points");
  await expect(recovery.getByText("Goal finish date", { exact: true })).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
  await page.setViewportSize({ width: 1440, height: 1050 });
  expect(goal.plan.milestones[0].estimated_hours).toBe(3);
  await page.reload();
  await expect(page.getByRole("heading", { name: "Your suggested way forward" })).toBeVisible();
  expect(aiCalls).toBe(2);
  await page.getByRole("button", { name: "Edit Plan", exact: true }).click();
  await page.getByLabel("Estimated time (hours)").fill("1");
  await expect(page.getByRole("button", { name: "Accept Changes" })).toBeDisabled();
  await expect(page.locator(".pd-recovery-comparison")).toHaveCount(0);
  failRecoveryValidation = true;
  await page.getByRole("button", { name: "Validate edits" }).click();
  await expect(page.getByText("We couldn't check or save this recovery plan. Your existing plan is unchanged. Please review it and try again.")).toBeVisible();
  await expect(page.getByText("Recovery cannot invent completed tasks.")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Accept Changes" })).toBeDisabled();
  expect(goal.plan.milestones[0].estimated_hours).toBe(3);
  failRecoveryValidation = false;
  await page.getByRole("button", { name: "Validate edits" }).click();
  await expect(page.getByRole("button", { name: "Accept Changes" })).toBeEnabled();
  await page.getByRole("button", { name: "Reject Suggestions" }).click();
  expect(goal.plan.milestones[0].estimated_hours).toBe(3);
  await page.getByRole("button", { name: "Update difficulty" }).click();
  await page.getByLabel("Other priorities", { exact: true }).check();
  await expect(page.getByLabel("I still have 4 hours each week for this goal.")).not.toBeChecked();
  await page.getByLabel("What other priorities need your time?").fill("Exams are approaching, but my saved hours still fit.");
  await page.getByLabel("I still have 4 hours each week for this goal.").check();
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  expect(difficulty.availability_confirmed).toBe(true);
  await page.getByRole("button", { name: "Update difficulty" }).click();
  await page.getByLabel("Lost interest", { exact: true }).check();
  await page.getByLabel("I no longer want this goal", { exact: true }).check();
  await page.setViewportSize({ width: 390, height: 844 });
  await page.locator(".pd-interest-choices").screenshot({ path: "test-results/interest-choices-mobile.png" });
  await page.setViewportSize({ width: 1440, height: 1050 });
  await page.locator(".pd-interest-choices").screenshot({ path: "test-results/interest-choices-desktop.png" });
  const aiBeforeGoalChoice = aiCalls;
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("button", { name: "Create my recovery plan", exact: true })).toHaveCount(0);
  await expect(page.getByText("You don't have to keep pursuing a goal you no longer want. Take time to explore what matters to you now.")).toBeVisible();
  await expect(page.getByRole("link", { name: "edit your goal in Goal Workspace" })).toHaveAttribute("href", "#goals");
  expect(aiCalls).toBe(aiBeforeGoalChoice);
  expect(goal.plan.milestones[0].estimated_hours).toBe(3);
  await page.getByRole("button", { name: "Update difficulty" }).click();
  await page.getByLabel("I still want the goal, but not these activities", { exact: true }).check();
  await page.getByLabel("What topic or activity would you enjoy trying?").fill("List the main points before writing a full outline");
  await page.getByRole("button", { name: "Continue", exact: true }).click();
  await expect(page.getByRole("link", { name: "return to direction exploration" })).toHaveAttribute("href", "#directions");
  await page.getByRole("button", { name: "Create my recovery plan" }).click();
  await expect(page.getByText("You still want to record a presentation, but would prefer different activities.")).toBeVisible();
  await page.getByRole("button", { name: "Accept Changes" }).click();
  await expect(page.getByText("Changes saved. Goal Workspace and Progress Tracking now use your updated plan.")).toBeVisible();
  expect(goal.plan.milestones[0].estimated_hours).toBe(2);
  await page.locator(".pd-timeline summary").click();
  await taskCheck.check();
  await expect(page.getByText("Checklist saved.", { exact: true })).toBeVisible();
  expect(goal.plan.milestones[0].completed).toBe(true);
  expect(goal.plan.milestones[0].tasks[0].completed).toBe(true);
  await page.setViewportSize({width:390,height:844});
  await expect(page.getByRole("heading", { name: "Small steps add up" })).toBeVisible();
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.screenshot({path:"test-results/progress-mobile.png",fullPage:true});
  await page.setViewportSize({width:1440,height:1050});
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.screenshot({path:"test-results/progress-desktop.png",fullPage:true});
  await page.getByRole("button", { name: "Goal Workspace", exact: true }).click();
  await expect(page.getByRole("checkbox")).toBeChecked();
  await expect(page.getByText(/2 hours.*Target:/)).toBeVisible();
  const aiBeforeManual = aiCalls;
  const savesBeforeManual = saveCalls;
  await page.getByRole("button", {name:"Edit my plan",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Your learning plan",exact:true})).toBeVisible();
  await expect(page.locator(".learning-plan details")).toHaveCount(0);
  await expect(page.getByRole("heading",{name:"Your learning plan",exact:true})).toHaveCSS("font-size","32px");
  await expect(page.getByRole("complementary",{name:"OnePath guide",exact:true})).toHaveCount(0);
  const stepResources=page.locator(".lp-step").first().getByRole("region",{name:"Resources for this step",exact:true});
  await expect(stepResources.getByRole("heading",{name:"Resources for this step",exact:true})).toBeVisible();
  await expect(stepResources.getByText("A clear introduction",{exact:true})).toBeVisible();
  await expect(stepResources.getByText("Article",{exact:true})).toBeVisible();
  await expect(stepResources.getByText("Structure your talk with a clear opening and three main points.",{exact:true})).toBeVisible();
  await expect(stepResources.getByText("Read more examples in the article.",{exact:true})).toHaveCount(0);
  await expect(stepResources.getByRole("link",{name:/Open resource: A clear introduction/})).toHaveAttribute("target","_blank");
  await expect(stepResources.getByText("You can use your own resources too.",{exact:true})).toBeVisible();
  await page.getByRole("button",{name:"Edit goal details",exact:true}).click();
  await page.getByRole("textbox",{name:"What you'll be able to do for your goal",exact:true}).focus();
  await expect(page.getByRole("complementary",{name:"OnePath guide",exact:true})).toContainText("Think about something you can demonstrate yourself");
  await page.getByLabel("Goal title",{exact:true}).fill("My revised presentation");
  await page.getByRole("textbox",{name:"Goal description",exact:true}).fill("Practise a concise talk for a student audience.");
  await page.getByLabel("Hours per week",{exact:true}).fill("6");
  await page.getByRole("button",{name:"Save details",exact:true}).click();
  const firstStep=page.locator(".lp-step").first();
  await firstStep.getByRole("button",{name:"Edit step",exact:true}).click();
  await expect(firstStep.getByRole("complementary",{name:"OnePath guide",exact:true})).toContainText("Start with one small action.");
  await firstStep.getByRole("textbox",{name:"What you'll be able to do",exact:true}).fill("Explain three main points in your own words");
  await expect(firstStep.getByRole("complementary",{name:"OnePath guide",exact:true})).toContainText("Think about something you can demonstrate yourself");
  await page.screenshot({path:"test-results/learning-plan-guide-editor.png",fullPage:true});
  await firstStep.getByLabel("Target date",{exact:true}).focus();
  await expect(firstStep.getByRole("complementary",{name:"OnePath guide",exact:true})).toContainText("Leave room for classes, rest and unexpected work");
  await expect(page.getByRole("button",{name:"Save my plan",exact:true})).toBeDisabled();
  await firstStep.getByRole("textbox",{name:"Milestone description",exact:true}).fill("Write three points and try them out loud.");
  await firstStep.getByRole("button",{name:"+ Add a task",exact:true}).click();
  await firstStep.getByLabel("Task 2 action").fill("Practise the opening once");
  await firstStep.getByRole("button",{name:"Save step",exact:true}).click();
  await expect(firstStep.getByText("Practise the opening once",{exact:true})).toBeVisible();
  await expect(firstStep.locator(".lp-task-list label > span").first()).toHaveCSS("font-size","16px");
  await page.getByRole("button",{name:"+ Add a step",exact:true}).click();
  await expect(page.locator(".lp-step")).toHaveCount(2);
  await expect(page.getByRole("button",{name:"Move Prepare your talk down"})).toBeEnabled();
  await page.getByRole("button",{name:"Move Prepare your talk down"}).click();
  await expect(page.locator(".lp-step").first().getByRole("heading",{name:"New milestone",exact:true})).toBeVisible();
  await page.getByRole("button",{name:"Move Prepare your talk up"}).click();
  await firstStep.getByLabel("Status for Prepare your talk").selectOption("completed");
  await firstStep.getByLabel("Status for Prepare your talk").selectOption("pending");
  await expect(page.getByRole("button",{name:"Save my plan",exact:true})).toBeEnabled();
  await expect(page.locator(".lp-save-status")).toHaveText("Unsaved changes");
  expect(saveCalls).toBe(savesBeforeManual);
  expect(goal.plan.title).toBe("Record a presentation");
  expect(aiCalls).toBe(aiBeforeManual);
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.screenshot({path:"test-results/learning-plan-desktop.png",fullPage:true});
  await page.setViewportSize({width:390,height:844});
  expect(await page.evaluate(()=>document.documentElement.scrollWidth<=window.innerWidth)).toBe(true);
  await expect(page.locator(".lp-step")).toHaveCount(2);
  await expect(firstStep.getByText("Practise the opening once",{exact:true})).toBeVisible();
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.screenshot({path:"test-results/learning-plan-mobile.png",fullPage:true});
  await page.setViewportSize({width:1440,height:1050});
  await page.getByRole("button",{name:"Save my plan",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Your goal workspace",exact:true})).toBeVisible();
  expect(goal.plan.title).toBe("My revised presentation");
  expect(goal.input.weekly_hours).toBe(6);
  expect(goal.plan.milestones[0].tasks[0].completed).toBe(true);
  expect(goal.plan.milestones[0].description).toBe("Write three points and try them out loud.");
  expect(goal.plan.milestones).toHaveLength(2);
  expect(goal.plan.milestones[0].completion_criteria).toEqual(["Explain three main points in your own words"]);
  expect(aiCalls).toBe(aiBeforeManual);
  await page.getByRole("button",{name:"Edit my plan",exact:true}).click();
  await firstStep.getByRole("button",{name:"Edit step",exact:true}).click();
  await firstStep.getByLabel("Step name",{exact:true}).fill("Unsaved step title");
  await firstStep.getByRole("button",{name:"Cancel step changes",exact:true}).click();
  await expect(firstStep.getByRole("heading",{name:"Prepare your talk",exact:true})).toBeVisible();
  await firstStep.getByRole("button",{name:"Edit step",exact:true}).click();
  await firstStep.getByRole("button",{name:"Remove Practise the opening once",exact:true}).click();
  await firstStep.getByRole("button",{name:"Save step",exact:true}).click();
  await page.locator(".lp-step").last().getByRole("button",{name:"Remove step",exact:true}).click();
  expect(goal.plan.milestones).toHaveLength(2);
  expect(goal.plan.milestones[0].tasks).toHaveLength(2);
  await page.getByRole("button",{name:"Cancel",exact:true}).click();
  await expect(page.getByRole("heading",{name:"My revised presentation",exact:true})).toBeVisible();
  expect(goal.plan.title).toBe("My revised presentation");
  expect(aiCalls).toBe(aiBeforeManual);

});


test("visual states, grouped warnings and empty history use saved backend values", async ({ page }) => {
  const today = new Date(); today.setUTCHours(12,0,0,0);
  const iso = offset => { const d=new Date(today); d.setUTCDate(d.getUTCDate()+offset); return d.toISOString().slice(0,10); };
  const monday = new Date(today); monday.setUTCDate(today.getUTCDate()-((today.getUTCDay()+6)%7)-77);
  const days=Array.from({length:84},(_,i)=>{const d=new Date(monday);d.setUTCDate(d.getUTCDate()+i);const date=d.toISOString().slice(0,10);return {date,count:date>iso(0)?null:0,future:date>iso(0)};});
  [1,2,4,6].forEach((count,i)=>{days[65+i].count=count;});
  const weeks=Array.from({length:12},(_,i)=>({start:days[i*7].date,count:days.slice(i*7,i*7+7).reduce((n,d)=>n+(d.count||0),0),partial:i===11}));
  const milestones=[
    ["a","Explore the fundamentals","Completed",true,2,2,-10],
    ["b","Try a small project","In Progress",false,1,3,7],
    ["c","Review your first draft","Overdue",false,0,2,-1],
    ["d","Share what you learned","Pending",false,0,2,14],
  ].map(([id,title,display_status,completed,checked,estimated_hours,offset])=>({id,title,display_status,completed,estimated_hours,deadline:iso(offset),tasks:[0,1].map(i=>({id:`${id}-${i}`,title:`${title}: task ${i+1}`,completed:i<checked})),completed_tasks:checked,total_tasks:2,task_percentage:checked*50,description:"Details stay tucked away until you need them."}));
  const readingTask="Read beginner-level material covering supervised vs. unsupervised learning, basic linear algebra, probability, and Python fundamentals for data science (variables, lists, functions, pandas basics).";
  const quizTask="Take short quizzes to confirm understanding.";
  milestones[1].description=`${readingTask} ${quizTask}`;
  milestones[1].tasks[0].title=readingTask;
  milestones[1].tasks[1].title=quizTask;
  const goal={goal_id:"visual",plan:{title:"Build confidence with practical design",description:"A small portfolio project",milestones},input:{topic:"Product design",target_deadline:iso(14),specific_goal:"Create a small portfolio project"}};
  const state={goal,milestones,summary:{percentage:37.5,completed_milestones:1,total_milestones:4,completed_tasks:3,total_tasks:8,remaining_estimated_hours:7},feasibility:{status:"Not feasible",remaining_estimated_hours:7,available_capacity:6},difficulty:null,suggestion:null,
    activity:{days,weeks,recorded_completions:13,has_activity:true},warnings:[{kind:"overdue",milestone_id:"c",title:"Milestone overdue",message:"Your first draft is overdue."},{kind:"schedule",milestone_id:"c",title:"Schedule at risk",message:"This same milestone needs a new date."}]};
  let posts=0;
  await page.addInitScript(profile=>{localStorage.setItem("onepath.student",JSON.stringify(profile));localStorage.setItem("onepath.studentId",profile.id);sessionStorage.setItem("onepath.dashboardSection","progress");},student);
  await page.route("**/api/goals/**",async route=>{
    if(route.request().method()==="POST") posts++;
    const path=new URL(route.request().url()).pathname;
    if(path.endsWith(`/students/${student.id}`)) return route.fulfill({json:{goals:[goal,{...goal,goal_id:"no-history",plan:{...goal.plan,title:"Goal with undated checks"}}]}});
    if(path.includes("no-history")) return route.fulfill({json:{...state,goal:{...goal,goal_id:"no-history"},activity:{...state.activity,days:days.map(d=>({...d,count:d.future?null:0})),weeks:weeks.map(w=>({...w,count:0})),recorded_completions:0,has_activity:false}}});
    return route.fulfill({json:state});
  });
  await page.setViewportSize({width:1440,height:1100});
  await page.goto("/#dashboard");
  await expect(page.getByRole("img",{name:"Overall goal progress: 37.5%"})).toBeVisible();
  await page.getByRole("button",{name:"Recovery assistance",exact:true}).click();
  await expect(page.getByRole("heading",{name:"Need a different approach?",exact:true})).toBeFocused();
  await page.getByRole("button",{name:"Create my recovery plan",exact:true}).click();
  await expect(page.getByRole("group",{name:"What's making progress difficult?"})).toBeVisible();
  expect(posts).toBe(0);
  await page.getByRole("button",{name:"Report a difficulty",exact:true}).click();
  await expect(page.locator(".pd-state-completed")).toHaveCount(1);
  await expect(page.locator(".pd-state-active")).toHaveCount(1);
  await expect(page.locator(".pd-state-overdue")).toHaveCount(1);
  await expect(page.locator(".pd-state-pending")).toHaveCount(1);
  await expect(page.locator(".pd-timeline details[open]")).toHaveCount(0);
  await page.locator(".pd-state-active summary").click();
  await expect(page.locator(".pd-state-active input[type=checkbox]")).toHaveCount(2);
  await expect(page.locator(".pd-state-active input[type=checkbox]").first()).toBeChecked();
  await expect(page.locator(".pd-state-active input[type=checkbox]").first()).toBeEnabled();
  const expanded=page.locator(".pd-state-active .pd-milestone-details");
  await expect(expanded.getByText(`${readingTask} ${quizTask}`,{exact:true})).toHaveCount(0);
  await expect(expanded.getByText(readingTask,{exact:true})).toBeVisible();
  await expect(expanded.getByText(quizTask,{exact:true})).toBeVisible();
  await expect(expanded.locator(".pd-task-label").first()).toHaveCSS("font-size","16px");
  await expect(expanded.locator(".pd-task-label").first()).toHaveCSS("text-decoration-line","none");
  await page.setViewportSize({width:390,height:844});
  const taskBounds=await expanded.locator(".pd-task-label").first().boundingBox();
  expect(taskBounds.width).toBeGreaterThan(150);
  expect(taskBounds.x+taskBounds.width).toBeLessThanOrEqual(390);
  await expect(expanded.getByText(quizTask,{exact:true})).toBeVisible();
  await page.screenshot({path:"test-results/progress-long-checklist-mobile.png",fullPage:true});
  await page.setViewportSize({width:1440,height:1100});
  await page.locator(".pd-state-active summary").click();
  await page.locator(".pd-attention summary").click();
  await expect(page.locator(".pd-attention li")).toHaveCount(1);
  await page.getByRole("button",{name:"View milestone",exact:true}).click();
  await expect(page.locator("#progress-c")).toHaveAttribute("open","");
  await page.locator("#progress-c summary").click();
  await page.locator(".pd-attention summary").click();
  for (const level of [1,2,3,4]) await expect(page.locator(`button.pd-intensity-${level}`)).toHaveCount(1);
  await expect(page.getByRole("meter",{name:"Work remaining",exact:true})).toHaveAttribute("aria-valuenow","7");
  await expect(page.getByRole("meter",{name:"Time available",exact:true})).toHaveAttribute("aria-valuenow","6");
  await page.evaluate(()=>window.scrollTo(0,0));
  await page.screenshot({path:"test-results/progress-visual-states.png",fullPage:true});
  await page.getByLabel("Active goal").selectOption("no-history");
  await expect(page.getByText("No trend yet. Your next steps will show up here.")).toBeVisible();
  await expect(page.locator(".pd-heat-cell.pd-intensity-0")).toHaveCount(days.filter(d=>!d.future).length);
  await expect(page.locator(".pd-week-bar").first()).toHaveCSS("height","0px");
  expect(posts).toBe(0);
});


test("task breakdown keeps unchanged hours and dates out of the diff and protects completed work", async ({ page }) => {
  const date = new Date(Date.now() + 56 * 86400000).toISOString().slice(0, 10);
  const taskTitle = "Research your audience and collect examples and write a detailed introduction";
  const step = { id: "remaining-step", title: "Prepare your talk", description: "Prepare an introduction", estimated_hours: 3, deadline: date,
    completed: false, status: "in_progress", completion_criteria: ["Create an introduction"], resource_ids: [],
    tasks: [{ id: "done-task", title: "Choose a topic", completed: true }, { id: "hard-task", title: taskTitle, completed: false }, { id: "optional-task", title: "Write an optional appendix", completed: false }] };
  const done = { ...step, id: "done-step", title: "Pick your format", completed: true, status: "completed", tasks: [{ id: "done-format", title: "Choose a format", completed: true }] };
  const finalStep = { ...step, id: "record-step", title: "Record your talk", tasks: [{ id: "record-final", title: "Record a short presentation", completed: false }] };
  const goal = { goal_id: "breakdown-goal", status: "active", input: { topic: "Public speaking", specific_goal: "Record a presentation", weekly_hours: 4, target_deadline: date },
    plan: { title: "Record a presentation", description: "Prepare a short talk", milestones: [done, step, finalStep] } };
  const feasibility = { status: "Feasible", weekly_hours: 4, remaining_estimated_hours: 6, available_capacity: 32, issues: [], notes: [] };
  const proposed = { deadline: date, milestones: [done, { ...step, tasks: [step.tasks[0], { ...step.tasks[1], title: "Choose your audience" }, { id: "new-task", title: "List two examples", completed: false }] }, finalStep] };
  let suggestion = null, requests = 0;
  const state = () => ({ goal, feasibility, warnings: [], activity: { days: [], weeks: [] }, difficulty: { kind: "difficult" }, suggestion,
    milestones: goal.plan.milestones.map(m => ({ ...m, display_status: m.completed ? "Completed" : "In Progress", completed_tasks: m.tasks.filter(t => t.completed).length, total_tasks: m.tasks.length })),
    summary: { percentage: 40, completed_milestones: 1, total_milestones: 3, completed_tasks: 2, total_tasks: 5, remaining_estimated_hours: 6 } });
  await page.addInitScript(profile => { localStorage.setItem("onepath.student", JSON.stringify(profile)); localStorage.setItem("onepath.studentId", profile.id); sessionStorage.setItem("onepath.dashboardSection", "progress"); }, student);
  await page.route("**/api/goals/**", async route => {
    const path = new URL(route.request().url()).pathname;
    if (path.endsWith(`/students/${student.id}`)) return route.fulfill({ json: { goals: [goal] } });
    if (path.endsWith("/suggestions")) {
      requests++;
      if (requests === 1) return route.fulfill({ status: 422, json: { detail: { code: "recovery_no_improvement", message: "Internal validation details must not appear" } } });
      suggestion = { id: "suggestion", proposal: { understanding: "JSON system prompt 999 hours", proposed_plan: proposed }, validation: {
        valid: true, input: goal.input, plan: { ...goal.plan, milestones: proposed.milestones }, feasibility,
        review: { message: "The next task feels challenging. A smaller starting point can help.", actions: ["Choose your audience", "List two examples"], why: "Smaller actions give you a manageable place to begin.", full_plan: proposed.milestones, reason: "These smaller actions keep you working toward the same goal.", unchanged: "Your original goal, chosen direction, completed milestones and completed tasks stay unchanged.", workload: null, deadline: null, outcome_warnings: ["Prepare your talk may no longer cover creating an introduction."],
          changes: [{ id: step.id, title: step.title, fields: {}, tasks: [{ before: taskTitle, after: "Choose your audience" }, { before: null, after: "List two examples" }, { before: "Write an optional appendix", after: null }] }] },
      } };
    }
    return route.fulfill({ json: state() });
  });
  await page.goto("/#dashboard");
  await page.getByRole("button", { name: "Create my recovery plan", exact: true }).click();
  await expect(page.getByText("We couldn't find a helpful adjustment that fits your plan. Your existing plan is unchanged. Try describing what feels difficult in more detail.")).toBeVisible();
  await expect(page.getByText("Internal validation details must not appear")).toHaveCount(0);
  await expect(page.getByRole("button", { name: "Accept Changes" })).toHaveCount(0);
  expect(goal.plan.milestones[1].tasks[1].title).toBe(taskTitle);
  await page.getByRole("button", { name: "Create my recovery plan", exact: true }).click();
  const recovery = page.locator("#recovery-assistance");
  await expect(recovery.locator(".pd-proposal-card")).toHaveCount(1);
  await expect(recovery.getByRole("region", { name: "After: Prepare your talk" }).getByText("Choose your audience", { exact: true })).toBeVisible();
  const taskChanges = recovery.getByRole("region", { name: "Task changes: Prepare your talk" });
  await expect(taskChanges.getByText("List two examples", { exact: true })).toHaveCount(1);
  await expect(taskChanges.getByText("Write an optional appendix", { exact: true })).toHaveCount(1);
  await expect(recovery.locator(".pd-recovery-comparison")).not.toContainText("List two examples");
  await expect(recovery.getByText("New activity", { exact: true })).toHaveCount(0);
  await expect(recovery.getByText("Removed from the plan", { exact: true })).toHaveCount(0);
  await expect(recovery.getByRole("alert")).toContainText("Check learning outcomes before accepting");
  await expect(recovery.locator(".pd-recovery-full-plan > ol > li > h4:first-of-type")).toHaveText([/^1\./, /^2\./, /^3\./]);
  await expect(recovery.locator(".pd-proposal-summary")).toHaveCount(0);
  await expect(recovery.getByText("Your deadline stays the same.", { exact: true })).toBeVisible();
  await expect(recovery.getByText("Your estimated workload stays the same.", { exact: true })).toBeVisible();
  await expect(recovery.locator("details, summary, select")).toHaveCount(0);
  await expect(recovery.getByText(/JSON|999 hours|system prompt/)).toHaveCount(0);
  await page.setViewportSize({ width: 390, height: 844 });
  await recovery.screenshot({ path: "test-results/recovery-card-mobile.png" });
  await page.setViewportSize({ width: 1440, height: 1100 });
  await recovery.screenshot({ path: "test-results/recovery-card-desktop.png" });
  await page.getByRole("button", { name: "Edit Plan", exact: true }).click();
  await expect(recovery.locator("details, summary, select")).toHaveCount(0);
  await expect(recovery.locator(".goal-milestone-number")).toHaveText(["2", "3"]);
  await expect(recovery.getByLabel("Task 1 action", { exact: true }).first()).toBeDisabled();
  await expect(recovery.getByRole("button", { name: "Remove task", exact: true }).first()).toBeDisabled();
  expect(goal.plan.milestones[0].completed).toBe(true);
  expect(goal.plan.milestones[1].tasks[0].completed).toBe(true);
  await page.setViewportSize({ width: 390, height: 844 });
  expect(await page.evaluate(() => document.documentElement.scrollWidth <= window.innerWidth)).toBe(true);
});


test("optional deadline changes explain priorities and keep confirmed availability unchanged", async ({ page }) => {
  const before = new Date(Date.now() + 56 * 86400000).toISOString().slice(0, 10);
  const after = new Date(Date.now() + 58 * 86400000).toISOString().slice(0, 10);
  const step = { id: "project-step", title: "Finish the presentation", description: "Record the final version", estimated_hours: 3, deadline: before, completed: false,
    status: "pending", tasks: [{ id: "record-task", title: "Record the final presentation", completed: false }], completion_criteria: ["Record the presentation"] };
  const goal = { goal_id: "optional-extension", status: "active", input: { topic: "Public speaking", specific_goal: "Record a presentation", weekly_hours: 5, target_deadline: before },
    plan: { title: "Record a presentation", description: "Prepare a short talk", milestones: [step] } };
  const changedStep = { ...step, deadline: after };
  const reason = "Since you have other responsibilities right now, giving yourself 2 extra days may make the remaining work easier to manage. This is optional: the estimated work already fits before your original finish date at your saved weekly hours.";
  const availability = "You confirmed 5 hours each week for this goal. This suggestion keeps that availability unchanged.";
  const state = { goal, warnings: [], activity: { days: [], weeks: [] }, difficulty: { kind: "priorities", description: "Exams are approaching", availability_confirmed: true },
    feasibility: { status: "Feasible", remaining_estimated_hours: 3, available_capacity: 40 },
    milestones: [{ ...step, display_status: "Pending", completed_tasks: 0, total_tasks: 1 }], summary: { percentage: 0, completed_milestones: 0, total_milestones: 1, completed_tasks: 0, total_tasks: 1, remaining_estimated_hours: 3 },
    suggestion: { id: "optional-suggestion", proposal: { proposed_plan: { deadline: after, milestones: [changedStep] } }, validation: {
      valid: true, input: { ...goal.input, target_deadline: after }, plan: { ...goal.plan, milestones: [changedStep] }, feasibility: { status: "Feasible", weekly_hours: 5, remaining_estimated_hours: 3, available_capacity: 41.43 },
      review: { message: "Other responsibilities also need your time.", actions: ["Give yourself 2 extra days to finish the remaining work."], why: reason, availability_note: availability,
        workload: null, deadline: { before, after, days_change: 2, required_for_current_scope: false }, unchanged: "Your completed work and original goal stay unchanged.", full_plan: [changedStep],
        changes: [{ id: step.id, title: step.title, reason: "This suggested step date keeps the unfinished work within the proposed goal timeline.", fields: { deadline: { before, after } }, tasks: [] }] },
    } },
  };
  let writes = 0;
  await page.addInitScript(profile => { localStorage.setItem("onepath.student", JSON.stringify(profile)); localStorage.setItem("onepath.studentId", profile.id); sessionStorage.setItem("onepath.dashboardSection", "progress"); }, student);
  await page.route("**/api/goals/**", async route => {
    if (route.request().method() === "POST") writes++;
    const path = new URL(route.request().url()).pathname;
    return route.fulfill({ json: path.endsWith(`/students/${student.id}`) ? { goals: [goal] } : state });
  });
  await page.goto("/#dashboard");
  const recovery = page.locator("#recovery-assistance");
  await expect(recovery.getByText("Optional goal finish date", { exact: false })).toBeVisible();
  await expect(recovery.getByText(reason, { exact: true })).toBeVisible();
  await expect(recovery.getByText(availability, { exact: true })).toBeVisible();
  await expect(recovery.locator(".pd-recovery-try")).toContainText("Give yourself 2 extra days to finish the remaining work.");
  await expect(recovery.locator(".pd-change-reason")).toContainText("suggested step date");
  await expect(recovery.locator(".pd-recovery-try")).not.toContainText("Review the suggested plan");
  await expect(recovery.locator("details, select")).toHaveCount(0);
  expect(writes).toBe(0);
  expect(goal.input.target_deadline).toBe(before);
  expect(goal.input.weekly_hours).toBe(5);
});
