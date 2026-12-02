import { expect, test, type Page } from "@playwright/test";
import { signIn, SHOP } from "./helpers";

async function newList(page: Page, name: string) {
  await page.goto("/");
  await page.getByRole("button", { name: "New wishlist" }).first().click();
  await page.getByLabel("Name").fill(name);
  await page.getByRole("button", { name: "Create list" }).click();
  await expect(page.getByRole("heading", { level: 1, name })).toBeVisible();
}

async function addItem(page: Page, name: string) {
  await page.getByLabel("Add an item").fill(`${SHOP}/products/${Date.now()}?name=${encodeURIComponent(name)}`);
  await page.getByRole("button", { name: "Add item" }).click();
  // fetchProduct waits 5 s between requests to the same shop
  await expect(page.getByRole("link", { name, exact: true })).toBeVisible({ timeout: 15_000 });
}

/** Item names as listed, top to bottom. */
const rowsIn = (page: Page) => page.locator("ul li a[href^='/items/']:not([href$='#alert'])");

test("reorder, move, remove with undo, and rename a list", async ({ page }) => {
  await signIn(page, `e2e-manage-${Date.now()}@example.com`);
  await newList(page, "Birthday ideas");
  await newList(page, "Home office");
  for (const name of ["Desk chair", "Monitor", "Keyboard"]) await addItem(page, name);

  // New items go to the end, and "My order" is the default sort
  await expect(rowsIn(page)).toHaveText(["Desk chair", "Monitor", "Keyboard"]);

  // Keyboard: arrow up on the handle, focus stays on it for the next press
  await page.getByRole("button", { name: /^Reorder Keyboard/ }).focus();
  await page.keyboard.press("ArrowUp");
  await expect(rowsIn(page)).toHaveText(["Desk chair", "Keyboard", "Monitor"]);
  await page.keyboard.press("ArrowUp");
  await expect(rowsIn(page)).toHaveText(["Keyboard", "Desk chair", "Monitor"]);
  await expect(page.getByText("Moved Keyboard to position 1 of 3")).toBeAttached();

  // Row menu: move to top; the order is saved
  await page.getByRole("button", { name: "Options for Monitor" }).click();
  await page.getByRole("menuitem", { name: "Move to top" }).click();
  await expect(rowsIn(page)).toHaveText(["Monitor", "Keyboard", "Desk chair"]);
  await page.reload();
  await expect(rowsIn(page)).toHaveText(["Monitor", "Keyboard", "Desk chair"]);

  // Drag and drop: Desk chair onto the top half of Monitor
  await page
    .getByRole("button", { name: /^Reorder Desk chair/ })
    .dragTo(page.getByRole("listitem").filter({ hasText: "Monitor" }), { targetPosition: { x: 300, y: 5 } });
  await expect(rowsIn(page)).toHaveText(["Desk chair", "Monitor", "Keyboard"]);

  // Remove, then undo: the item comes back in its place
  await page.getByRole("button", { name: "Options for Monitor" }).click();
  await page.getByRole("menuitem", { name: "Remove from list" }).click();
  await expect(rowsIn(page)).toHaveText(["Desk chair", "Keyboard"]);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(rowsIn(page)).toHaveText(["Desk chair", "Monitor", "Keyboard"]);

  // Select two and move them to another list, then undo
  await page.getByRole("checkbox", { name: "Select Desk chair" }).click();
  await page.getByRole("checkbox", { name: "Select Keyboard" }).click();
  const bar = page.getByRole("region", { name: "Selected items" });
  await expect(bar).toContainText("2 items selected");
  await bar.getByRole("button", { name: "Move to list" }).click();
  await page.getByRole("menuitem", { name: "Birthday ideas" }).click();
  await expect(page.getByText("Moved 2 items to Birthday ideas")).toBeVisible();
  await expect(rowsIn(page)).toHaveText(["Monitor"]);
  await expect(bar).toHaveCount(0);
  await page.getByRole("button", { name: "Undo" }).click();
  await expect(rowsIn(page)).toHaveText(["Desk chair", "Monitor", "Keyboard"]);

  // Move one for real via the row submenu
  await page.getByRole("button", { name: "Options for Keyboard" }).click();
  await page.getByRole("menuitem", { name: "Move to list" }).click();
  await page.getByRole("menuitem", { name: "Birthday ideas" }).click();
  await expect(rowsIn(page)).toHaveText(["Desk chair", "Monitor"]);

  // Rename
  await page.getByRole("button", { name: "List options" }).click();
  await page.getByRole("menuitem", { name: "Rename list" }).click();
  await page.getByLabel("List name").fill("Study");
  await page.getByRole("button", { name: "Save name" }).click();
  await expect(page.getByRole("heading", { level: 1, name: "Study" })).toBeVisible();

  await page.goto("/");
  await page.getByRole("link", { name: /Birthday ideas/ }).click();
  await expect(rowsIn(page)).toHaveText(["Keyboard"]);
});
