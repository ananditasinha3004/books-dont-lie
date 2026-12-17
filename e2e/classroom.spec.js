import { test, expect } from "@playwright/test";
import { makeCase, seedFor, balances } from "../src/lib/cases.js";
async function play(page, scenario, demo) {
  const click = (name) => page.getByRole("button", { name }).click();
  async function quiz(kind) {
    for (const [i, q] of scenario.assessments[kind].entries()) {
      const wrong = demo ? kind === "pre" && i >= 3 : kind === "post" && i >= 2;
      await page
        .locator("fieldset")
        .nth(i)
        .getByRole("radio")
        .nth((q.correct + Number(wrong)) % 4)
        .check();
    }
  }
  if (demo) {
    await page.getByLabel("Lesson language").selectOption("hi");
    await expect(page.locator("legend").first()).toContainText("मालिक");
    await page.getByRole("radio").first().check();
    await page.getByLabel("Lesson language").selectOption("hinglish");
    await expect(page.getByRole("radio").first()).toBeChecked();
    await page.getByLabel("Lesson language").selectOption("en");
  }
  await quiz("pre");
  const states = balances(scenario.events, scenario.accounts, "coordinate");
  await click(/Start the simulation/);
  for (const [i, e] of scenario.events.entries()) {
    await expect(page.getByRole("heading", { name: e.title })).toBeVisible();
    if (i < 3) await click(/Use a hint/);
    if (demo && i === 0) {
      await page.reload();
      await click(/Resume saved/);
      await expect(page.getByRole("status")).toContainText("2 / 3");
    }
    if (i === 3)
      await expect(page.getByText("No hints remaining")).toBeVisible();
    if (e.audit) {
      await page
        .getByLabel("Line to investigate")
        .selectOption(e.audit.valid ? "none" : String(e.audit.wrongLines[0]));
      await page
        .getByLabel("Evidence and reason")
        .fill("I compared each account and amount with the event evidence.");
      await click(e.audit.valid ? /Accept/ : /Reject/);
      await page.getByText("Reveal advisor’s reasoning").click();
    }
    if (e.solution) {
      for (const key of ["assets", "liabilities", "equity"]) {
        const delta = states[i][key] - (states[i - 1]?.[key] || 0);
        await page
          .getByLabel("Predict " + key)
          .selectOption(
            delta > 0 ? "increase" : delta < 0 ? "decrease" : "unchanged",
          );
      }
      if (!demo && i === 0) {
        await click(/Check entry/);
        await click(/Check entry/);
        await click(/Show me the correct/);
      }
      while ((await page.getByLabel(/Account row/).count()) < e.solution.length)
        await click(/Add another/);
      for (const [j, line] of e.solution.entries()) {
        await page
          .getByLabel("Account row " + (j + 1))
          .selectOption(line.account);
        await page
          .getByRole("group", { name: `Side row ${j + 1}` })
          .getByRole("radio", { name: line.side === "credit" ? "CR" : "DR" })
          .check();
        await page
          .getByLabel("Amount row " + (j + 1))
          .fill(String(line.amount));
      }
      await click(/Check entry/);
      if (i === 0) {
        await expect(
          page.locator(".equation-values .delta").first(),
        ).toBeVisible();
        await click(/Undo entry/);
        await click(/Check entry/);
      }
    } else {
      await click(new RegExp(e.choices[2].title));
      await expect(page.getByRole("table")).toBeVisible();
    }
    expect(
      await page.evaluate(
        () => document.documentElement.scrollWidth <= innerWidth,
      ),
    ).toBeTruthy();
    await click(/Continue to/);
  }
  await quiz("post");
  await click(/See my learning report/);
  await expect(page.getByText(/3 of 3 hints used/)).toBeVisible();
}
test("scripted demo, tutorial recovery and download", async ({ page }) => {
  await page.goto("/");
  await page.getByRole("button", { name: /Guided tutorial/ }).click();
  await play(page, makeCase(), true);
  await expect(page.locator(".completion-metrics")).toContainText("3/5");
  await expect(page.locator(".completion-metrics")).toContainText("5/5");
  if (process.env.APP_DEMO) await page.waitForTimeout(6000);
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: /Export summary/ }).click();
  expect((await download).suggestedFilename()).toMatch(/csv$/);
});
test("classroom keys and optional reporting", async ({ request }) => {
  const post = (data) => request.post("/classroom", { data });
  const keys = await (await post({ action: "create" })).json();
  const seat = { code: keys.code, seat: 12 };
  expect((await post({ action: "join", ...seat })).ok()).toBeTruthy();
  expect((await post({ action: "dashboard", ...seat })).status()).toBe(400);
  await post({
    action: "submit",
    ...seat,
    record: {
      preScore: 2,
      postScore: 4,
      hintsUsed: 2,
      errors: { wrong_side: 2 },
      crisisChoice: "bank",
    },
  });
  expect(
    (await (await post({ action: "dashboard", ...keys })).json()).results,
  ).toHaveLength(1);
});

test("instructor creates a room and reviews submitted class data", async ({
  page,
  request,
}) => {
  await page.goto("/");
  await page
    .getByRole("button", { name: /Instructor mode/i })
    .first()
    .click();
  await page.getByLabel("Class difficulty").selectOption("guided");
  await page.getByLabel(/Allow worked/).check();
  await page.getByRole("button", { name: "Create a new class" }).click();
  await expect(page.getByLabel("Class code")).not.toHaveValue("");
  const code = await page.getByLabel("Class code").inputValue();
  await page.emulateMedia({ media: "print" });
  await expect(page.locator(".worksheet")).toBeVisible();
  await expect(page.getByLabel("Private instructor key")).toBeHidden();
  await page.emulateMedia({ media: "screen" });
  const student = await page.context().newPage();
  await student.goto("/");
  await student.getByRole("button", { name: /Join class/ }).click();
  await student.getByLabel("Class code").fill(code);
  await student.getByLabel(/Anonymous seat/).fill("18");
  await student.getByRole("button", { name: /Join and start/ }).click();
  const scenario = makeCase(seedFor(code, 18), null, "guided");
  await play(student, scenario, false);
  await expect(student.getByText("Review these concepts")).toBeVisible();
  await student.getByRole("button", { name: /Share summary/ }).click();
  await expect(student.getByText("Shared with your instructor.")).toBeVisible();
  await page.getByRole("button", { name: /Open or refresh dashboard/ }).click();
  await expect(
    page.getByRole("region", { name: "Class summary" }),
  ).toContainText(
    "Rejected at least one AI proposal: " +
      (scenario.events.some((e) => e.audit && !e.audit.valid) ? "100%" : "0%"),
  );
  await page.getByRole("button", { name: "Projector mode" }).click();
  await expect(
    page.getByRole("button", { name: "Exit projector mode" }),
  ).toBeVisible();
  const download = page.waitForEvent("download");
  await page.getByRole("button", { name: "Export class CSV" }).click();
  expect((await download).suggestedFilename()).toBe("class-summary.csv");
});
test("sandbox balances, theme and shortcuts", async ({ page }) => {
  await page.goto("/");
  await expect(page.locator(".theme")).toBeVisible();
  await page.keyboard.press("Alt+m");
  await expect(page.locator("html")).toHaveClass("dark");
  await page.getByRole("button", { name: /Free practice/ }).click();
  await page.getByLabel("Account row 1").selectOption("Cash");
  await page.getByLabel("Account row 2").selectOption("Owner Capital");
  for (const i of [1, 2])
    await page.getByLabel("Amount row " + i).fill("12500");
  await page.keyboard.press("Alt+Enter");
  await expect(page.getByRole("status")).toContainText("must match");
  await page.getByRole("radio", { name: "CR" }).last().check();
  await page.keyboard.press("Alt+Enter");
  await expect(page.locator(".equation-values")).toContainText("₹12,500");
  await page.keyboard.press("Alt+z");
  await expect(page.locator(".equation-values")).not.toContainText("₹12,500");
});
test("practice restarts with fresh predictions and language support", async ({
  page,
}) => {
  await page.goto("/");
  await page.getByRole("button", { name: "New practice case" }).click();
  for (const f of await page.locator("fieldset").all())
    await f.getByRole("radio").first().check();
  await page.getByRole("button", { name: /Start the simulation/ }).click();
  await page.getByLabel("Lesson language").selectOption("hi");
  await expect(page.locator(".event-story")).toContainText("मालिक");
  await page.getByLabel("Lesson language").selectOption("hinglish");
  await expect(page.locator(".event-story")).toContainText("Owner ne");
  page.once("dialog", (d) => d.accept());
  await page.getByRole("button", { name: "New case" }).click();
  await expect(page.getByRole("radio", { checked: true })).toHaveCount(0);
  await expect(page.locator("fieldset")).toHaveCount(5);
});

test("mixed case with offsets, charges and rescheduling", async ({ page }) => {
  const seed = 3 ** 9 - 1;
  await page.addInitScript(
    (value) => {
      const random = Math.random;
      Math.random = () => (location.pathname === "/" ? value : random());
    },
    (seed + 0.5) / 1000000,
  );
  await page.goto("/");
  await page.getByRole("button", { name: "New practice case" }).click();
  await play(page, makeCase(seed), false);
  await expect(page.getByText("Concept review")).toBeVisible();
});
