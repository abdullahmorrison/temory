import type { Page } from "@playwright/test";
import { addActivity, addPerson, confirmDelete, editor, expect, follow, link, test } from "./helpers";

const button = (page: Page, name: string | RegExp) =>
  page
    .getByRole("button", { name, exact: typeof name === "string" })
    .filter({ visible: true })
    .first();
const dialog = (page: Page, name: string) => page.getByRole("dialog", { name });

/** Opens the Add sheet from the schedule's header and picks a kind. */
async function startAdding(page: Page, kind: "Something I'm doing" | "Something in someone's life") {
  await page.goto("/schedule");
  await button(page, "Add to schedule").click();
  await dialog(page, "Add to schedule")
    .getByRole("link", { name: new RegExp(kind) })
    .click();
  await expect(page).toHaveURL(/\/schedule\/new\?kind=/);
}

/** Picks from a toolbar sheet, then closes it. */
async function pick(page: Page, tool: string, sheet: string, name: string | RegExp) {
  await button(page, tool).click();
  await dialog(page, sheet).getByRole("checkbox", { name }).click();
  if (await dialog(page, sheet).isVisible()) await dialog(page, sheet).getByRole("button", { name: "Done" }).click();
}

test("a plan is written like a journal entry, with who and what, and shows this week", async ({ page }) => {
  await addPerson(page, "Sam");
  await addActivity(page, "Chess");
  await startAdding(page, "Something I'm doing");
  await page.getByRole("textbox", { name: "What's the plan?" }).fill("Chess night. Sam brings the board.");
  await pick(page, "Who", "Who's coming", "Sam");
  await pick(page, "Doing", "Doing", "Chess");
  await button(page, "Save").click();
  await expect(page).toHaveURL(/\/schedule\/\d+$/);
  await expect(page.getByText("Chess night. Sam brings the board.").filter({ visible: true })).toBeVisible();
  await expect(link(page, "SA Sam")).toBeVisible();
  await expect(link(page, "Chess")).toBeVisible();

  await page.goto("/schedule");
  await expect(page.getByRole("region", { name: "This week" }).getByRole("link", { name: /Chess night/ })).toBeVisible();
});

test("something in someone's life needs whose it is and opens in their colour", async ({ page }) => {
  await addPerson(page, "Priya");
  await startAdding(page, "Something in someone's life");
  await dialog(page, "Whose life is it in?").getByRole("button", { name: "Done" }).click();
  await page.getByPlaceholder("What's happening?").fill("Job interview");
  await button(page, "Save").click();
  await expect(page.getByText("Whose life is it in? Add someone.")).toBeVisible();

  await button(page, "Whose life is it in?").click();
  await dialog(page, "Whose life is it in?").getByRole("checkbox", { name: "Priya" }).click();
  await button(page, "Save").click();
  await expect(page).toHaveURL(/\/schedule\/\d+$/);
  await expect(page.getByRole("heading", { name: "Job interview" })).toBeVisible();
  await expect(link(page, "See profile")).toBeVisible();
});

test("an item can repeat, be edited and be deleted", async ({ page }) => {
  await startAdding(page, "Something I'm doing");
  await page.getByRole("textbox", { name: "What's the plan?" }).fill("Brunch");
  await pick(page, "Repeats", "Repeats", /^Every \w+day$/);
  await button(page, "Save").click();
  await expect(page).toHaveURL(/\/schedule\/\d+$/);
  const brunch = new URL(page.url()).pathname;
  await expect(page.getByText(/^Every \w+day$/).filter({ visible: true })).toHaveCount(2); // the card and the chip

  await follow(page, "Edit", `${brunch}/edit`);
  await page.getByRole("textbox", { name: "What's the plan?" }).fill("Late brunch");
  await button(page, "Save").click();
  await expect(page).toHaveURL(brunch);
  await expect(page.getByText("Late brunch").filter({ visible: true }).first()).toBeVisible();

  await follow(page, "Edit", `${brunch}/edit`);
  await confirmDelete(page, "Delete Late brunch");
  await expect(page).toHaveURL("/schedule");
  await expect(link(page, /Late brunch/)).toHaveCount(0);
  await expect(page.getByText("Nothing coming up.").filter({ visible: true })).toBeVisible();
});

test("a day picked on the calendar can be added to", async ({ page }) => {
  await page.goto("/schedule");
  await page.locator("[aria-current=date]").filter({ visible: true }).click();
  await button(page, /^Add to \w+day$/).click();
  await dialog(page, "Add to schedule")
    .getByRole("link", { name: /Something I'm doing/ })
    .click();
  await expect(page).toHaveURL(/\/schedule\/new\?kind=plan&date=\d{4}-\d{2}-\d{2}$/);
});

test("a plan that just happened is logged into the journal and shows on the plan", async ({ page }) => {
  await addPerson(page, "Sam");
  const d = new Date(Date.now() - 86_400_000);
  const yesterday = `${d.getFullYear()}-${String(d.getMonth() + 1).padStart(2, "0")}-${String(d.getDate()).padStart(2, "0")}`;
  await page.goto(`/schedule/new?kind=plan&date=${yesterday}`);
  await page.getByRole("textbox", { name: "What's the plan?" }).fill("Pickleball");
  await pick(page, "Who", "Who's coming", "Sam");
  await button(page, "Save").click();
  await expect(page).toHaveURL(/\/schedule\/\d+$/);
  const plan = page.url();

  await page.goto("/schedule");
  const just = page.getByRole("region", { name: "Just happened" }).filter({ visible: true });
  await just.getByRole("link", { name: "Log Pickleball" }).click();
  await expect(page).toHaveURL(/\/write\?event=\d+/);
  await expect(button(page, "Unlink Pickleball")).toBeVisible();
  await editor(page).fill("Won two of three");
  await button(page, "Save").click();

  await expect(page).toHaveURL(/\/schedule$/);
  await expect(page.getByRole("region", { name: "Just happened" })).toHaveCount(0);
  await page.goto(plan);
  await expect(page.getByRole("link", { name: /Won two of three/ }).filter({ visible: true })).toBeVisible();
});
