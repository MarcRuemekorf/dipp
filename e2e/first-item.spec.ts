import { expect, test } from "@playwright/test";
import { setShopPrice, signIn, SHOP } from "./helpers";

test("start from one link, then search, re-add and remove it with undo", async ({ page }) => {
  await setShopPrice(389);
  await signIn(page, `e2e-first-${Date.now()}@example.com`);

  // A new user gets one panel that starts a list from a link
  await expect(page.getByText("Nothing tracked yet")).toBeVisible();
  await expect(page.getByRole("heading", { name: "Start with one product you want" })).toBeVisible();
  const productUrl = `${SHOP}/products/chair-${Date.now()}`;
  await page.getByLabel("Product link").fill(productUrl);
  await page.getByRole("button", { name: "Add item" }).click();
  await expect(page.getByText("Ergonomic desk chair added. We'll check its price every few hours.")).toBeVisible();
  await expect(page.getByRole("link", { name: /My wishlist/ })).toContainText("1 item");

  // Header search: live results, and Enter still opens the results page
  const search = page.getByRole("searchbox", { name: "Search all lists" });
  await search.fill("chair");
  const results = page.getByRole("region", { name: "Search results" });
  await expect(results.getByRole("link", { name: /Ergonomic desk chair/ })).toContainText("My wishlist");
  await search.press("Enter");
  await expect(page).toHaveURL(/\/search\?q=chair$/);
  await search.fill("zzzz");
  await expect(results).toContainText("No items match “zzzz”. Search looks at item and shop names in all your lists.");
  await page.goto("/search?q=zzzz");
  await expect(page.getByRole("main")).toContainText("No items match “zzzz”.");

  // Adding the same link again explains itself
  await page.goto("/");
  await page.getByRole("link", { name: /My wishlist/ }).click();
  await page.getByLabel("Add an item").fill(productUrl);
  await page.getByRole("button", { name: "Add item" }).click();
  const error = page.getByRole("alert").filter({ hasText: "Already on this list" });
  await expect(error).toContainText("Ergonomic desk chair from 127.0.0.1 is already here.");

  // Remove on the item's page: it stays open, with an undo
  await page.getByRole("link", { name: "Ergonomic desk chair", exact: true }).click();
  await page.getByRole("button", { name: "Remove from list" }).click();
  await expect(page.getByText("Removed from My wishlist. Its alert is off.")).toBeVisible();
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByRole("button", { name: "Remove from list" })).toBeEnabled();

  // Removing again and leaving keeps it removed
  await page.getByRole("button", { name: "Remove from list" }).click();
  await expect(page.getByText("Removed from My wishlist. Its alert is off.")).toBeVisible();
  await page.getByRole("link", { name: "My wishlist" }).click();
  await expect(page.getByRole("heading", { name: "This list is empty" })).toBeVisible();
});
