import { expect, test } from "@playwright/test";
import { setShopPrice, signIn, SHOP } from "./helpers";

test("share a list by link; guests see items and notes but not alerts", async ({ page, browser }) => {
  const email = `e2e-share-${Date.now()}@example.com`;
  await setShopPrice(389);
  await signIn(page, email);

  await page.getByRole("button", { name: "New wishlist" }).first().click();
  await page.getByLabel("Name").fill("Home office");
  await page.getByRole("button", { name: "Create list" }).click();
  await page.getByLabel("Add an item").fill(`${SHOP}/products/chair-${Date.now()}`);
  await page.getByRole("button", { name: "Add item" }).click();

  // Set an alert and a note on the item
  await page.getByRole("link", { name: "Ergonomic desk chair", exact: true }).click();
  await page.getByLabel("Notify me when the price is at or below").fill("299");
  await page.getByRole("button", { name: "Save alert" }).click();
  await expect(page.getByText("Alert saved")).toBeVisible();
  await page.getByLabel("Note").fill("Black, with headrest");
  await page.getByLabel("Note").blur();
  await expect(page.getByText("Note saved")).toBeVisible();

  // The note shows on the list; sharing is off until switched on
  await page.getByRole("link", { name: "Home office" }).click();
  await expect(page.getByText("Note: Black, with headrest")).toBeVisible();
  await expect(page.getByText("Shared by link")).toHaveCount(0);

  await page.getByRole("button", { name: "Share list" }).click();
  const dialog = page.getByRole("dialog", { name: "Share Home office" });
  await dialog.getByRole("switch", { name: "Anyone with the link can view" }).click();
  const link = await dialog.getByLabel("Share link").inputValue();
  expect(link).toMatch(/\/l\/home-office-[0-9a-f]{20}$/);
  await dialog.getByRole("button", { name: "Done" }).click();
  await expect(page.getByText("Shared by link")).toBeVisible();

  // A signed-out guest opens the link
  const guest = await browser.newPage();
  await guest.goto(link);
  await expect(guest.getByRole("heading", { level: 1, name: "Home office" })).toBeVisible();
  const item = guest.getByRole("listitem").filter({ hasText: "Ergonomic desk chair" });
  await expect(item).toContainText("€389");
  await expect(item).toContainText("Black, with headrest");
  await expect(item.getByRole("link", { name: "View Ergonomic desk chair in the shop" })).toBeVisible();
  await expect(guest.getByText(/Alert at|€299/)).toHaveCount(0);

  // Turning sharing off kills the link
  await page.getByRole("button", { name: "Share list" }).click();
  await dialog.getByRole("switch", { name: "Anyone with the link can view" }).click();
  await expect(dialog.getByLabel("Share link")).toHaveCount(0);
  await dialog.getByRole("button", { name: "Done" }).click();
  await guest.reload();
  await expect(guest.getByRole("heading", { level: 1, name: "Home office" })).toHaveCount(0);
  await guest.close();

  // The overview marks shared lists; this one isn't any more
  await page.goto("/");
  await expect(page.getByText("Shared", { exact: true })).toHaveCount(0);
});
