import { test, expect } from "@playwright/test";

async function startTutorial(page) {
  await page.goto("/");
  await page.getByRole("button", { name: /Guided tutorial/ }).click();
  for (const group of await page.locator("fieldset").all())
    await group.getByRole("radio").first().check();
  await page.getByRole("button", { name: /Start the simulation/ }).click();
}

test("advisor trust and step survive refresh and resume", async ({ page }) => {
  await startTutorial(page);
  await page
    .getByRole("radiogroup", { name: "Trust in the advisor" })
    .getByRole("radio", { name: "High" })
    .check();
  await page.getByRole("button", { name: /Show advisor entry/ }).click();
  await page.getByLabel("Ask the advisor").selectOption("support");
  await page.reload();
  await page.getByRole("button", { name: /Resume saved attempt/ }).click();
  await expect(page.getByText(/Step 2 of 4/)).toBeVisible();
  await expect(page.getByLabel("Ask the advisor")).toHaveValue("support");
  await page.getByRole("button", { name: /Continue to decision/ }).click();
  await page.getByRole("button", { name: /Home · save progress/ }).click();
  await page.getByRole("button", { name: /Resume saved attempt/ }).click();
  await expect(page.getByText(/Step 3 of 4/)).toBeVisible();
});

test("unused row and invalid amounts do not post, double submit posts once", async ({
  page,
}) => {
  await startTutorial(page);
  await page
    .getByRole("radiogroup", { name: "Trust in the advisor" })
    .getByRole("radio", { name: "High" })
    .check();
  await page.getByRole("button", { name: /Show advisor entry/ }).click();
  await page.getByRole("button", { name: /Continue to decision/ }).click();
  await page.getByRole("button", { name: /Accept this entry/ }).click();
  await page
    .getByRole("group", {
      name: /Which fact in the event supports your decision/,
    })
    .getByRole("radio")
    .first()
    .check();
  await page
    .getByRole("radiogroup", { name: "Your confidence" })
    .getByRole("radio", { name: "Medium" })
    .check();
  await page.getByRole("button", { name: /Reveal and continue/ }).click();
  await page.getByLabel("Account row 1").selectOption("Cash");
  await page.getByLabel("Account row 2").selectOption("Owner Capital");
  await page
    .getByRole("group", { name: "Side row 1" })
    .getByRole("radio", { name: "DR" })
    .check();
  await page
    .getByRole("group", { name: "Side row 2" })
    .getByRole("radio", { name: "CR" })
    .check();
  await page.getByLabel("Amount row 1").fill("100000");
  await page.getByLabel("Amount row 2").fill("100000");
  for (const key of ["assets", "liabilities", "equity"])
    await page.getByLabel(`Predict ${key}`).selectOption("increase");
  await page
    .getByRole("button", { name: /Add another affected account/ })
    .click();
  await page.getByRole("button", { name: /Check entry/ }).click();
  await expect(page.locator(".feedback")).toContainText("Row 3");
  await expect(page.locator(".equation-values")).toContainText("₹0");
  await page.getByRole("button", { name: "Remove row" }).last().click();
  await page.getByLabel("Amount row 1").fill("0");
  await page.getByRole("button", { name: /Check entry/ }).click();
  await expect(page.locator(".feedback")).toContainText("positive whole rupee");
  await page.getByLabel("Amount row 1").fill("100000");
  await page.getByRole("button", { name: /Check entry/ }).dblclick();
  await expect(page.locator(".equation-values")).toContainText("₹1,00,000");
});
