import { expect, type Page, test } from "@playwright/test";
import { checkProduct } from "@/lib/checks/check-product";
import { admin, setShopPrice, signIn, SHOP, uniqueGtin } from "./helpers";

// The fixture shop answers on both hosts, which Dipp names as two shops.
const SHOP_B = SHOP.replace("127.0.0.1", "localhost");

/** Sign in as a new user, create a list, add `url` and open the item. */
async function trackItem(page: Page, email: string, url: string) {
  await signIn(page, email);
  await page.getByRole("button", { name: "New wishlist" }).first().click();
  await page.getByLabel("Name").fill("Running");
  await page.getByRole("button", { name: "Create list" }).click();
  await page.getByLabel("Add an item").fill(url);
  await page.getByRole("button", { name: "Add item" }).click();
  const row = page.getByRole("main").getByRole("listitem").filter({ hasText: "Trail runner" });
  await row.getByRole("link", { name: "Trail runner", exact: true }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Trail runner" })).toBeVisible();
}

async function addShop(page: Page, url: string) {
  const prices = page.getByRole("region", { name: "Prices overview" });
  await prices.getByRole("button", { name: "Add another shop" }).click();
  await prices.getByLabel("Link to the same product at another shop").fill(url);
  await prices.getByRole("button", { name: "Check link" }).click();
  // The form closes on every answer but an error; reading a page waits out the shop's 5s rate limit.
  await expect(prices.getByLabel("Link to the same product at another shop")).toBeHidden({ timeout: 20_000 });
}

const productId = async (url: string) => {
  const { data } = await admin().from("products").select("id").eq("url", url).single();
  return data!.id;
};

test.beforeEach(async () => {
  await setShopPrice(389);
});

test("a shop with the same barcode is shared; others are confirmed or refused", async ({ page, browser }) => {
  const stamp = Date.now();
  const gtin = uniqueGtin();
  const shopA = `${SHOP}/products/runner-${stamp}?gtin=${gtin}&name=Trail+runner`;
  const shopB = `${SHOP_B}/products/runner-${stamp}-b?gtin=${gtin}&name=Trail+runner`;
  await trackItem(page, `e2e-shops-${stamp}@example.com`, shopA);

  const prices = page.getByRole("region", { name: "Prices overview" });
  await expect(prices.getByRole("listitem")).toHaveCount(1);
  await expect(prices.getByText("Lowest", { exact: true })).toHaveCount(0);
  await expect(page.getByText("Tracked since", { exact: false })).toBeVisible();

  // Criterion 10: same barcode, linked right away for everyone
  await addShop(page, shopB);
  await expect(prices.getByRole("status")).toHaveText(
    "localhost added: its barcode matches. Everyone tracking this product can see it now.",
  );
  await expect(prices.getByRole("listitem")).toHaveCount(2);
  await expect(page.getByText("Lowest price across your shops, tracked since", { exact: false })).toBeVisible();

  // Criterion 12: a barcode that belongs to another product is refused
  await addShop(page, `${SHOP_B}/products/other-${stamp}?gtin=${uniqueGtin()}&name=Road+shoe`);
  const mismatch = prices.getByRole("alertdialog", { name: "This looks like a different product" });
  await expect(mismatch).toContainText("Road shoe");
  await mismatch.getByRole("button", { name: "Cancel" }).click();
  await expect(prices.getByRole("listitem")).toHaveCount(2);

  // Criterion 11: no barcode, "No" adds nothing, "Yes" adds a private shop
  const noBarcode = `${SHOP_B}/products/plain-${stamp}?name=Trail+runner`;
  await addShop(page, noBarcode);
  const confirm = prices.getByRole("alertdialog", { name: "Is this the same product?" });
  await expect(confirm).toContainText("This page has no barcode, so we can't match it ourselves.");
  await confirm.getByRole("button", { name: "No, don't add it" }).click();
  await expect(confirm).toBeHidden();
  await expect(prices.getByRole("listitem")).toHaveCount(2);

  await addShop(page, noBarcode);
  await confirm.getByRole("button", { name: "Yes, same product" }).click();
  await expect(prices.getByRole("status")).toHaveText("localhost added. Its price now counts for your alert.");
  await expect(prices.getByRole("listitem")).toHaveCount(3);
  await expect(prices.getByText("Confirmed by you, only you see this")).toBeVisible();

  // A second user tracking Shop A sees Shop B too, but not the confirmed shop
  const other = await browser.newContext();
  const otherPage = await other.newPage();
  await trackItem(otherPage, `e2e-shops-other-${stamp}@example.com`, shopA);
  const otherPrices = otherPage.getByRole("region", { name: "Prices overview" });
  await expect(otherPrices.getByRole("listitem")).toHaveCount(2);
  await expect(otherPrices.getByRole("link", { name: "View at localhost" })).toHaveAttribute("href", shopB);

  // Criterion 14: hide the shared shop, undo, then remove the confirmed one
  const sharedRow = prices
    .getByRole("listitem")
    .filter({ has: page.getByRole("link", { name: "View at localhost" }) })
    .filter({ hasNotText: "Confirmed by you" });
  await sharedRow.getByRole("button", { name: "Options for localhost" }).click();
  await page.getByRole("menuitem", { name: "Hide shop" }).click();
  await expect(page.getByText("Hid localhost")).toBeVisible();
  await expect(prices.getByRole("listitem")).toHaveCount(2);
  // Hidden for this user only
  await otherPage.reload();
  await expect(otherPrices.getByRole("listitem")).toHaveCount(2);

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(prices.getByRole("listitem")).toHaveCount(3);

  const confirmedRow = prices.getByRole("listitem").filter({ hasText: "Confirmed by you" });
  await confirmedRow.getByRole("button", { name: "Options for localhost" }).click();
  await page.getByRole("menuitem", { name: "Remove shop" }).click();
  await expect(page.getByText("Removed localhost")).toBeVisible();
  await expect(prices.getByRole("listitem")).toHaveCount(2);
  await expect(prices.getByText("Confirmed by you, only you see this")).toHaveCount(0);

  await other.close();
});

test("the alert follows the lowest counted price across shops", async ({ page }) => {
  const stamp = Date.now();
  const gtin = uniqueGtin();
  const shopA = `${SHOP}/products/runner-${stamp}?gtin=${gtin}&name=Trail+runner`;
  const shopB = `${SHOP_B}/products/runner-${stamp}-b?gtin=${gtin}&name=Trail+runner`;
  const soldOut = `${SHOP_B}/products/runner-${stamp}-c?gtin=${gtin}&name=Trail+runner&stock=out`;
  await setShopPrice(409, new URL(shopB).pathname);
  await trackItem(page, `e2e-shop-alert-${stamp}@example.com`, shopA);

  await addShop(page, shopB);
  await expect(page.getByRole("region", { name: "Prices overview" }).getByRole("listitem")).toHaveCount(2);
  await addShop(page, soldOut);
  const prices = page.getByRole("region", { name: "Prices overview" });
  await expect(prices.getByRole("listitem")).toHaveCount(3);
  await expect(prices.getByText("Out of stock")).toBeVisible();

  await expect(page.getByText("Lowest of 2 shops: 127.0.0.1")).toBeVisible();
  await page.getByLabel("Notify me when the price is at or below").fill("299");
  await expect(page.getByText("That's €90 (23%) below today's lowest price: €389 at 127.0.0.1.")).toBeVisible();
  await expect(
    page.getByText("Watches the lowest current price across 2 shops with a current price.", { exact: false }),
  ).toBeVisible();
  await page.getByRole("button", { name: "Save alert" }).click();
  await expect(page.getByText("Alert saved")).toBeVisible();

  const db = admin();
  // Criterion 20: an out-of-stock shop below the target doesn't fire it
  await setShopPrice(199, new URL(soldOut).pathname);
  expect(await checkProduct(db, await productId(soldOut))).toMatchObject({ status: "checked", notifications: 0 });

  // Shop B drops below the target while Shop A stays above it
  await setShopPrice(279, new URL(shopB).pathname);
  const shopBId = await productId(shopB);
  expect(await checkProduct(db, shopBId)).toMatchObject({ status: "checked", price: 279, notifications: 1 });
  const { data: notification } = await db
    .from("notifications")
    .select("price, product_id")
    .eq("product_id", shopBId)
    .single();
  expect(notification).toMatchObject({ price: 279, product_id: shopBId });

  await page.reload();
  await expect(page.getByText("Lowest of 2 shops: localhost")).toBeVisible();
  await expect(page.getByRole("link", { name: "Buy at localhost" })).toHaveAttribute("href", shopB);

  // Criterion 24: the notification names the shop
  await page.goto("/alerts");
  await expect(page.getByText("Trail runner hit your target and is now €279 at localhost")).toBeVisible();
});

test("adding a shop below the target fires the alert right away", async ({ page }) => {
  const stamp = Date.now();
  const gtin = uniqueGtin();
  const shopA = `${SHOP}/products/runner-${stamp}?gtin=${gtin}&name=Trail+runner`;
  const shopB = `${SHOP_B}/products/runner-${stamp}-b?gtin=${gtin}&name=Trail+runner`;
  await setShopPrice(279, new URL(shopB).pathname);
  await trackItem(page, `e2e-shop-add-alert-${stamp}@example.com`, shopA);

  await page.getByLabel("Notify me when the price is at or below").fill("299");
  await page.getByRole("button", { name: "Save alert" }).click();
  await expect(page.getByText("Alert saved")).toBeVisible();

  // No check runs: linking the shop evaluates the alert against the new lowest price.
  await addShop(page, shopB);
  const shopBId = await productId(shopB);
  const { data: notifications } = await admin()
    .from("notifications")
    .select("kind, price, product_id")
    .eq("product_id", shopBId);
  expect(notifications).toEqual([{ kind: "target", price: 279, product_id: shopBId }]);

  await page.goto("/alerts");
  await expect(page.getByText("Trail runner hit your target and is now €279 at localhost")).toBeVisible();
});

test("undoing an item's removal brings back its confirmed and hidden shops", async ({ page }) => {
  const stamp = Date.now();
  const gtin = uniqueGtin();
  const shopA = `${SHOP}/products/runner-${stamp}?gtin=${gtin}&name=Trail+runner`;
  await trackItem(page, `e2e-shop-undo-${stamp}@example.com`, shopA);
  const prices = page.getByRole("region", { name: "Prices overview" });

  // A shared shop, hidden for this user
  await addShop(page, `${SHOP_B}/products/runner-${stamp}-b?gtin=${gtin}&name=Trail+runner`);
  await expect(prices.getByRole("listitem")).toHaveCount(2);
  await prices
    .getByRole("listitem")
    .filter({ has: page.getByRole("link", { name: "View at localhost" }) })
    .getByRole("button", { name: "Options for localhost" })
    .click();
  await page.getByRole("menuitem", { name: "Hide shop" }).click();
  await expect(prices.getByRole("listitem")).toHaveCount(1);

  // A confirmed shop
  await addShop(page, `${SHOP_B}/products/plain-${stamp}?name=Trail+runner`);
  await prices.getByRole("button", { name: "Yes, same product" }).click();
  await expect(prices.getByRole("listitem")).toHaveCount(2);

  const itemId = page.url().split("/items/")[1];
  const offers = async () => {
    const { data } = await admin().from("item_offers").select("kind").eq("item_id", itemId).order("kind");
    return data!.map((offer) => offer.kind);
  };
  expect(await offers()).toEqual(["confirmed", "hidden"]);

  await page.getByRole("button", { name: "Remove from list" }).click();
  await expect(page.getByText("Removed from Running. Its alert is off.")).toBeVisible();
  expect(await offers()).toEqual([]);

  await page.getByRole("button", { name: "Undo" }).click();
  await expect(page.getByText("Removed from Running.")).toBeHidden();
  expect(await offers()).toEqual(["confirmed", "hidden"]);
  await page.reload();
  await expect(prices.getByRole("listitem")).toHaveCount(2);
  await expect(prices.getByText("Confirmed by you, only you see this")).toBeVisible();
});
