import {
  addActivity,
  addPerson,
  confirmDelete,
  expect,
  field,
  follow,
  link,
  test,
} from "./helpers";

test("a plan with someone and an activity shows this week and opens", async ({
  page,
}) => {
  await addPerson(page, "Sam");
  await addActivity(page, "Chess");
  await page.goto("/schedule");
  await follow(page, "Add to schedule", "/schedule/new");
  await follow(page, /Something I'm doing/, "/schedule/new?kind=plan");
  await field(page, "What's the plan?").fill("Chess night");
  await page.getByRole("button", { name: "someone" }).click();
  await page.keyboard.type("Sam");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "activity" }).click();
  await page.keyboard.type("Chess");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Add to schedule" }).click();
  await expect(page).toHaveURL(/\/schedule\/\d+$/);
  await expect(
    page.getByRole("heading", { name: "Chess night" }),
  ).toBeVisible();
  await expect(link(page, /Sam Acquaintance/)).toBeVisible();
  await expect(link(page, /^Chess$/)).toBeVisible();

  await page.goto("/schedule");
  const week = page.getByRole("region", { name: "This week" });
  await expect(week.getByText("Today")).toBeVisible();
  await expect(week.getByRole("link", { name: /Chess night/ })).toBeVisible();
});

test("something in someone's life needs whose it is and shows their name", async ({
  page,
}) => {
  await addPerson(page, "Priya");
  await page.goto("/schedule/new?kind=theirs");
  await field(page, "What's happening?").fill("Job interview");
  await page.getByRole("button", { name: "Add to schedule" }).click();
  await expect(
    page.getByText("Whose life is it in? Add someone."),
  ).toBeVisible();

  await page.getByRole("button", { name: "someone" }).click();
  await page.keyboard.type("Priya");
  await page.keyboard.press("Enter");
  await page.getByRole("button", { name: "Add to schedule" }).click();
  await expect(page).toHaveURL(/\/schedule\/\d+$/);
  await expect(
    page.getByRole("paragraph").filter({ hasText: "In Priya's life" }),
  ).toBeVisible();
});

test("an item can be edited and deleted", async ({ page }) => {
  await page.goto("/schedule/new?kind=plan");
  await field(page, "What's the plan?").fill("Brunch");
  await page.getByRole("radio", { name: "Every week" }).click();
  await page.getByRole("button", { name: "Add to schedule" }).click();
  await expect(page).toHaveURL(/\/schedule\/\d+$/);
  const brunch = new URL(page.url()).pathname;
  await expect(page.getByText(/All day · Every week/)).toBeVisible();

  await follow(page, "Edit", `${brunch}/edit`);
  await field(page, "What's the plan?").fill("Late brunch");
  await page.getByRole("button", { name: "Save" }).click();
  await expect(page).toHaveURL(brunch);
  await expect(
    page.getByRole("heading", { name: "Late brunch" }),
  ).toBeVisible();

  await follow(page, "Edit", `${brunch}/edit`);
  await confirmDelete(page, "Delete Late brunch");
  await expect(page).toHaveURL("/schedule");
  await expect(link(page, /Late brunch/)).toHaveCount(0);
  await expect(
    page.getByText("Nothing planned yet.").filter({ visible: true }),
  ).toBeVisible();
});

test("picking a day on the calendar shows just that day", async ({ page }) => {
  await page.goto("/schedule");
  const today = page.locator("[aria-current=date]").filter({ visible: true });
  await today.click();
  await expect(page.getByText("Nothing on this day.")).toBeVisible();
  await follow(
    page,
    "Add to schedule",
    /\/schedule\/new\?date=\d{4}-\d{2}-\d{2}$/,
  );
});
