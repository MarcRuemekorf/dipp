import { expect, test } from "@playwright/test";
import { checkProduct } from "@/lib/checks/check-product";
import { admin, setShopPrice, signIn, SHOP } from "./helpers";

test("add an item, set a target alert, and see it trigger", async ({ page }) => {
  const email = `e2e-${Date.now()}@example.com`;
  const productUrl = `${SHOP}/products/chair-${Date.now()}`;
  await setShopPrice(389);

  await signIn(page, email);

  // Create a list
  await page.getByRole("button", { name: "New wishlist" }).first().click();
  await page.getByLabel("Name").fill("Home office");
  await page.getByRole("button", { name: "Create list" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Home office" })).toBeVisible();

  // Add item: name and price come from the shop's JSON-LD
  await page.getByLabel("Add an item").fill(productUrl);
  await page.getByRole("button", { name: "Add item" }).click();
  const row = page.getByRole("listitem").filter({ hasText: "Ergonomic desk chair" });
  await expect(row).toContainText("€389");
  await expect(row).toContainText("127.0.0.1");

  // Set a target price alert
  await row.getByRole("link", { name: "Ergonomic desk chair", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Ergonomic desk chair" })).toBeVisible();
  await page.getByLabel("Notify me when the price is at or below").fill("299");
  await page.getByRole("button", { name: "Save alert" }).click();
  await expect(page.getByText("Alert saved")).toBeVisible();

  // The shop drops its price; run the same check the scheduled job runs
  await setShopPrice(299);
  const db = admin();
  const { data: product } = await db.from("products").select("id").eq("url", productUrl).single();
  const outcome = await checkProduct(db, product!.id);
  expect(outcome).toMatchObject({ status: "checked", price: 299, notifications: 1 });

  // The alert shows up, unread
  await page.goto("/alerts");
  await expect(page.getByText("hit your target and is now €299")).toBeVisible();
  await expect(page.getByRole("img", { name: "Unread" })).toBeVisible();
  await expect(page.getByRole("link", { name: /Alerts/ })).toContainText("1");

  // A second check at the same price must not notify again
  expect(await checkProduct(db, product!.id)).toMatchObject({ notifications: 0 });

  await page.getByRole("button", { name: "Mark all as read" }).click();
  await expect(page.getByRole("img", { name: "Unread" })).toHaveCount(0);
});

test("signed-out visitors are sent to the login page", async ({ page }) => {
  await page.goto("/alerts");
  await expect(page).toHaveURL(/\/login\?next=%2Falerts/);
  await expect(page.getByRole("heading", { name: "Sign in" })).toBeVisible();
});
