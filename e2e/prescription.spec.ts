import { expect, test } from "@playwright/test";
import { demoSignIn, PATIENT } from "./helpers/demo";

test("a doctor writes a prescription, reuses a saved medicine by typing two letters, and prints it in Marathi", async ({ page }) => {
  test.setTimeout(60_000);
  await demoSignIn(page);
  await page.goto(`/patients/${PATIENT}`);

  const panel = page.locator("#prescriptions");
  await panel.getByRole("button", { name: "Write prescription" }).click();
  const dialog = page.getByRole("dialog", { name: "Write prescription" });

  // A new medicine, typed in full.
  const first = dialog.getByRole("listitem", { name: "Medicine 1" });
  await first.getByRole("combobox", { name: "Medicine 1", exact: true }).fill("Doxinate");
  await first.getByRole("combobox", { name: "Type 1" }).selectOption("tab");
  await first.getByRole("combobox", { name: "When to take 1" }).selectOption("n");
  await first.getByRole("combobox", { name: "Food 1" }).selectOption("after_food");
  await first.getByRole("textbox", { name: "Days 1" }).fill("10");
  await expect(first.getByRole("textbox", { name: "Qty 1" })).toHaveValue("10");

  // A saved medicine, picked after two letters; its last schedule fills in.
  await dialog.getByRole("button", { name: "Add medicine" }).click();
  const second = dialog.getByRole("listitem", { name: "Medicine 2" });
  await second.getByRole("combobox", { name: "Medicine 2", exact: true }).fill("fo");
  await page.getByRole("option", { name: /Folic acid 5 mg/ }).click();
  await expect(second.getByRole("combobox", { name: "Medicine 2", exact: true })).toHaveValue("Folic acid 5 mg");
  await expect(second.getByRole("combobox", { name: "When to take 2" })).toHaveValue("m");

  await dialog.getByRole("checkbox", { name: "Drink plenty of water" }).check();
  await dialog.getByRole("checkbox", { name: "CBC" }).check();
  await dialog.getByRole("combobox", { name: "Patient copy in" }).selectOption("mr");
  await dialog.getByRole("button", { name: "Save and print" }).click();

  await page.waitForURL(/\/prescriptions\/rx-/);
  const rx = page.locator("article");
  await expect(rx).toHaveAttribute("lang", "mr");
  await expect(rx).toContainText("Doxinate");
  await expect(rx).toContainText("गोळी (Tab.)");
  await expect(rx).toContainText("रात्री");
  await expect(rx).toContainText("जेवणानंतर");
  await expect(rx).toContainText("10 दिवस");
  await expect(rx).toContainText("पाणी भरपूर पिणे");
  await expect(rx).toContainText("CBC");

  // The same Rx prints in English too.
  await page.getByRole("link", { name: "English" }).click();
  await expect(rx).toContainText("After food");

  // Next time, "Do" is enough to find the medicine typed in full above.
  await page.goto(`/patients/${PATIENT}`);
  await panel.getByRole("button", { name: "Write prescription" }).click();
  await page.getByRole("dialog").getByRole("combobox", { name: "Medicine 1", exact: true }).fill("do");
  await expect(page.getByRole("option", { name: /Doxinate/ })).toBeVisible();
});
