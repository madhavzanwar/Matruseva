import { expect, test } from "@playwright/test";
import { demoSignIn, PATIENT } from "./helpers/demo";

const shift = (iso: string, days: number) => {
  const [y, m, d] = iso.split("-").map(Number);
  const date = new Date(Date.UTC(y, m - 1, d + days));
  return date.toISOString().slice(0, 10);
};

test("a doctor moves one ANC schedule item for a patient, then restores the standard dates", async ({ page }) => {
  await demoSignIn(page);
  await page.goto(`/patients/${PATIENT}`);

  const row = page.getByRole("row").filter({ has: page.getByRole("button", { name: /^Change dates for OGTT/ }) });
  await expect(row).toHaveCount(1);
  await expect(row).not.toContainText("Edited");
  const before = (await row.getByRole("cell").nth(1).innerText()).trim();

  await row.getByRole("button", { name: /^Change dates for OGTT/ }).click();
  const dialog = page.getByRole("dialog", { name: /^Change dates: OGTT/ });
  const from = dialog.getByLabel("From");
  const to = dialog.getByLabel("To");
  const oldFrom = await from.inputValue();
  const oldTo = await to.inputValue();

  // Moving the start keeps the window's length.
  await from.fill(shift(oldFrom, 7));
  await expect(to).toHaveValue(shift(oldTo, 7));
  await expect(dialog).toContainText(/Week \d+ of pregnancy/);

  // An end before the start is refused by the date field; nothing is saved.
  await to.fill(shift(oldFrom, 3));
  await dialog.getByRole("button", { name: "Save dates" }).click();
  expect(await to.evaluate((el: HTMLInputElement) => el.validity.rangeUnderflow)).toBe(true);
  await expect(dialog).toBeVisible();

  await to.fill(shift(oldTo, 7));
  await dialog.getByRole("button", { name: "Save dates" }).click();
  await expect(dialog).toBeHidden();
  await expect(page.getByText("Schedule dates updated")).toBeVisible();
  await expect(row).toContainText("Edited");
  await expect(row.getByRole("cell").nth(1)).not.toHaveText(before);

  // The change survives a reload, and the standard window can be restored.
  await page.reload();
  await expect(row).toContainText("Edited");
  await row.getByRole("button", { name: /^Change dates for OGTT/ }).click();
  await expect(dialog.getByLabel("From")).toHaveValue(shift(oldFrom, 7));
  await dialog.getByRole("button", { name: "Use standard dates" }).click();
  await expect(page.getByText("Standard dates restored")).toBeVisible();
  await expect(row).not.toContainText("Edited");
  await expect(row.getByRole("cell").nth(1)).toHaveText(before);
});
