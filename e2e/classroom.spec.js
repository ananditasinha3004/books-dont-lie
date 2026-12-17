import { test, expect } from "@playwright/test";
import { makeCase } from "../src/lib/cases.js";
test("tutorial, recovery, hints, report and download", async ({ page }) => {
  await page.goto("/");
  const click = (name) => page.getByRole("button", { name }).click();
  const quiz = async () => {
    for (const group of await page.getByRole("group").all())
      await group.getByRole("radio").first().check();
  };
  await click(/Guided tutorial/);
  await quiz();
  await click(/Start the simulation/);
  for (const [i, e] of makeCase().events.entries()) {
    await expect(page.getByRole("heading", { name: e.title })).toBeVisible();
    if (i < 3) await click(/Use a hint/);
    if (i === 0) {
      await page.reload();
      await click(/Resume saved/);
      await expect(page.getByRole("status")).toContainText("2 / 3");
    }
    if (i === 3)
      await expect(page.getByText("No hints remaining")).toBeVisible();
    if (e.audit) await click(e.audit.valid ? /Accept/ : /Reject/);
    if (e.solution) {
      if (e.solution.length > 2) await click(/Add another/);
      for (const [j, line] of e.solution.entries()) {
        await page
          .getByLabel("Account row " + (j + 1))
          .selectOption(line.account);
        await page
          .getByRole("button", {
            name: line.side === "credit" ? "CR" : "DR",
            exact: true,
          })
          .nth(j)
          .click();
        await page
          .getByLabel("Amount row " + (j + 1))
          .fill(String(line.amount));
      }
      await click(/Check entry/);
    } else await click(/Pay the bank only/);
    await click(/Continue to/);
  }
  await quiz();
  await click(/See my learning report/);
  await expect(page.getByText(/3 of 3 hints used/)).toBeVisible();
  const download = page.waitForEvent("download");
  await click(/Export summary/);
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
