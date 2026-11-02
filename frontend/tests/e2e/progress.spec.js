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
  const state = () => ({ goal, difficulty, suggestion, activity: activity(), feasibility: goal.feasibility, warnings: [],
    milestones: goal.plan.milestones.map(m => ({ ...m, display_status: m.completed ? "Completed" : "In Progress", completed_tasks: m.tasks.filter(t=>t.completed).length, total_tasks: 1, task_percentage: m.tasks[0].completed ? 100 : 0 })),
    summary: { percentage: goal.plan.milestones[0].tasks.filter(t=>t.completed).length / goal.plan.milestones[0].tasks.length * 100, completed_milestones: goal.plan.milestones[0].completed ? 1 : 0, total_milestones: 1, remaining_milestones: goal.plan.milestones[0].completed ? 0 : 1, completed_tasks: goal.plan.milestones[0].tasks[0].completed ? 1 : 0, total_tasks: 1, remaining_estimated_hours: goal.plan.milestones[0].completed ? 0 : goal.plan.milestones[0].estimated_hours } });
  await page.addInitScript(profile => {
    localStorage.setItem("onepath.student", JSON.stringify(profile));
    localStorage.setItem("onepath.studentId", profile.id);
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
      suggestion = { id: "62b58bdf-6463-4ac0-a355-83264b43bec8", proposal: { understanding: "You have limited time.", adjustments: [{ title: "Make the next step smaller", explanation: "Keep your outline short.", affected_milestones: [goal.plan.milestones[0].id], proposed_changes: "Reduce optional detail", reason: "Leave room for classes", workload_impact: "One hour less" }], trade_offs: ["Less detail in the first outline"], cautions: ["Time estimates may change"], proposed_plan: { deadline: date, milestones: structuredClone(goal.plan.milestones).map(m => ({ ...m, estimated_hours: 2 })) } }, validation: { valid: true, feasibility: { ...goal.feasibility, remaining_estimated_hours: 2 } } };
      return route.fulfill({ json: state() });
    }
    if (path.endsWith("/progress/validate")) return route.fulfill({ json: { valid: true, feasibility: { ...goal.feasibility, remaining_estimated_hours: 2 } } });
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
  const taskCheck=page.locator(".pd-task-list").getByRole("checkbox",{name:"Write an outline",exact:true});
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
  await expect(page.getByText("We couldn't generate recovery suggestions right now. Please try again later.")).toBeVisible();
  failAI=false;
  await page.getByRole("button", { name: "Create my recovery plan", exact: true }).click();
  await expect(page.getByRole("heading", { name: "A possible way forward" })).toBeVisible();
  expect(aiCalls).toBe(2);
  expect(goal.plan.milestones[0].estimated_hours).toBe(3);
  await page.reload();
  await expect(page.getByRole("heading", { name: "A possible way forward" })).toBeVisible();
  expect(aiCalls).toBe(2);
  await page.getByRole("button", { name: "Edit Plan", exact: true }).click();
  await page.getByLabel("Estimated time (hours)").fill("1");
  await expect(page.getByRole("button", { name: "Accept Changes" })).toBeDisabled();
  await page.getByRole("button", { name: "Validate edits" }).click();
  await expect(page.getByRole("button", { name: "Accept Changes" })).toBeEnabled();
  await page.getByRole("button", { name: "Reject Suggestions" }).click();
  expect(goal.plan.milestones[0].estimated_hours).toBe(3);
  await page.getByRole("button", { name: "Create my recovery plan" }).click();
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
