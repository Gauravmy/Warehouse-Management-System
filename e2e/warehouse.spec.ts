import { expect, test } from "@playwright/test";
import { apiLoad, apiToken, apiUnloadIfStored, freeLocations, loginUI, uniqueId } from "./helpers";

test.describe("Warehouse map", () => {
  test("renders the 5x5 grid with A1 as transfer point and text state labels", async ({ page }) => {
    await loginUI(page, "auditor");
    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Warehouse map" }).click();
    const grid = page.getByTestId("warehouse-grid");
    await expect(grid).toBeVisible();

    for (const c of ["A", "B", "C", "D", "E"]) {
      for (const r of [1, 2, 3, 4, 5]) {
        await expect(page.getByTestId(`location-${c}${r}`)).toBeVisible();
      }
    }
    await expect(grid.getByRole("gridcell")).toHaveCount(25);

    const a1 = page.getByTestId("location-A1");
    await expect(a1).toHaveAttribute("data-state", "TRANSFER");
    await expect(a1).toContainText("Transfer");
    await expect(grid.locator('[data-state="TRANSFER"]')).toHaveCount(1);

    // Every storage cell shows a text indicator, not only a colour.
    const storage = grid.locator('[data-state="FREE"], [data-state="OCCUPIED"]');
    await expect(storage).toHaveCount(24);
    for (const cell of await storage.all()) {
      await expect(cell).toContainText(/Free|Occupied/);
    }
    // Free = green, occupied = red background.
    const free = grid.locator('[data-state="FREE"]').first();
    await expect(free).toHaveCSS("background-color", "rgb(220, 252, 231)");
  });

  test("selecting an occupied location shows the pallet information", async ({ page, request }) => {
    const token = await apiToken(request, "technician");
    const [code] = await freeLocations(request, token);
    const pallet = uniqueId("VIEW");
    expect((await apiLoad(request, token, { pallet_number: pallet, location: code, product_name: "Inspection widgets", quantity: 42 })).status()).toBe(201);
    try {
      await loginUI(page, "auditor");
      await page.goto("/warehouse");
      const cell = page.getByTestId(`location-${code}`);
      await expect(cell).toHaveAttribute("data-state", "OCCUPIED");
      await expect(cell).toHaveCSS("background-color", "rgb(254, 226, 226)");
      await cell.click();
      const panel = page.getByTestId("location-panel");
      await expect(panel.getByTestId("selected-location-code")).toHaveText(code);
      await expect(panel.getByTestId("pallet-pallet-number")).toHaveText(pallet);
      await expect(panel.getByTestId("pallet-product")).toHaveText("Inspection widgets");
      await expect(panel.getByTestId("pallet-quantity")).toHaveText("42");
      await expect(panel.getByTestId("pallet-barcode")).toHaveText("4006381333931");

      // Full pallet details page
      await panel.getByRole("link", { name: "Pallet details" }).click();
      await expect(page.getByRole("heading", { name: `Pallet ${pallet}` })).toBeVisible();
      await expect(page.getByTestId("movements-table")).toContainText(`A1 → ${code}`);
    } finally {
      await apiUnloadIfStored(request, token, code, pallet);
    }
  });
});
