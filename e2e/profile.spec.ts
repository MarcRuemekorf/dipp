import { expect, test } from "@playwright/test";
import { admin, signIn } from "./helpers";

test("set a name, change email settings, share under that name, then delete the account", async ({ page, browser }) => {
  const email = `e2e-profile-${Date.now()}@example.com`;
  await signIn(page, email);

  // The account menu leads to the profile page
  await page.getByRole("button", { name: "Account", exact: true }).click();
  await page.getByRole("menuitem", { name: "Profile and settings" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Profile and settings" })).toBeVisible();
  await expect(page.getByRole("textbox", { name: "Email" })).toHaveValue(email);
  await expect(page.getByRole("textbox", { name: "Email" })).not.toBeEditable();

  // Save a name; the header avatar and menu pick it up
  await page.getByLabel("Name").fill("Marc Ruemekorf");
  await page.getByRole("button", { name: "Save changes" }).click();
  await expect(page.getByText("Changes saved")).toBeVisible();
  await expect(page.getByRole("button", { name: "Account", exact: true })).toHaveText("MR");
  await page.getByRole("button", { name: "Account", exact: true }).click();
  await expect(page.getByRole("menu")).toContainText("Marc Ruemekorf");
  await page.keyboard.press("Escape");

  // Notification settings live here now; Alerts links to them
  const digest = page.getByRole("switch", { name: "Daily digest" });
  await expect(digest).not.toBeChecked();
  await digest.click();
  await expect(digest).toBeChecked();
  await page.goto("/alerts");
  await page.getByRole("link", { name: "Email settings" }).click();
  await expect(page).toHaveURL(/\/profile#notifications$/);
  await expect(page.getByRole("switch", { name: "Daily digest" })).toBeChecked();

  // A shared list shows the owner's name to guests
  await page.goto("/");
  await page.getByRole("button", { name: "New wishlist" }).first().click();
  await page.getByLabel("Name").fill("Home office");
  await page.getByRole("button", { name: "Create list" }).click();
  await page.getByRole("button", { name: "Share list" }).click();
  const dialog = page.getByRole("dialog", { name: "Share Home office" });
  await dialog.getByRole("switch", { name: "Anyone with the link can view" }).click();
  const link = await dialog.getByLabel("Share link").inputValue();
  await dialog.getByRole("button", { name: "Done" }).click();

  const guest = await browser.newPage();
  await guest.goto(link);
  await expect(guest.getByText("Marc Ruemekorf's wishlist", { exact: true })).toBeVisible();
  await expect(guest).toHaveTitle(/^Marc Ruemekorf's wishlist: Home office/);

  // Delete the account: signed out, the user and the shared link are gone
  await page.goto("/profile");
  await page.getByRole("button", { name: "Delete account" }).click();
  const confirm = page.getByRole("alertdialog", { name: "Delete your Dipp account?" });
  await expect(confirm).toContainText("This deletes your 1 wishlist, 0 items");
  await confirm.getByRole("button", { name: "Delete account" }).click();
  await expect(page).toHaveURL(/\/login/);

  const { data } = await admin().auth.admin.listUsers({ perPage: 1000 });
  expect(data.users.some((u) => u.email === email)).toBe(false);
  await guest.reload();
  await expect(guest.getByRole("heading", { level: 1, name: "Home office" })).toHaveCount(0);
  await guest.close();
});
