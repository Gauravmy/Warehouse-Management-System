import { expect, test } from "@playwright/test";
import { API_BASE_URL, apiLoad, apiToken, apiUnloadIfStored, auth, freeLocations, loginUI, uniqueId, warehouseState } from "./helpers";

test.describe("Loading and unloading", () => {
  test("technician loads a pallet and then unloads it", async ({ page, request }) => {
    const token = await apiToken(request, "technician");
    const [code] = await freeLocations(request, token);
    const before = (await warehouseState(request, token)).summary;
    const pallet = uniqueId("LOAD");

    await loginUI(page, "technician");
    await page.goto("/warehouse");
    await expect(page.getByTestId("stat-occupied-value")).toHaveText(String(before.occupied));

    try {
      await page.getByRole("button", { name: "Load pallet", exact: true }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel("Pallet number").fill(pallet);
      await dialog.getByLabel("Barcode").fill("5012345678900");
      await dialog.getByLabel("Product name").fill("E2E bearings");
      await dialog.getByLabel("Quantity").fill("12");
      await dialog.getByLabel("Destination location").selectOption(code);
      await dialog.getByRole("button", { name: "Load pallet" }).click();
      await expect(dialog).toBeHidden();

      const cell = page.getByTestId(`location-${code}`);
      await expect(cell).toHaveAttribute("data-state", "OCCUPIED");
      await expect(cell).toContainText(pallet);
      await expect(page.getByTestId("stat-occupied-value")).toHaveText(String(before.occupied + 1));
      await expect(page.getByTestId("stat-free-value")).toHaveText(String(before.free - 1));

      // Backend really stored it
      const after = await warehouseState(request, token);
      expect(after.locations.find((l) => l.code === code)?.pallet?.pallet_number).toBe(pallet);

      // Unload through the confirmation dialog
      await cell.click();
      const panel = page.getByTestId("location-panel");
      await expect(panel.getByTestId("pallet-pallet-number")).toHaveText(pallet);
      await panel.getByRole("button", { name: "Unload pallet" }).click();
      const confirm = page.getByRole("dialog");
      await expect(confirm).toContainText(pallet);
      await confirm.getByRole("button", { name: "Confirm unload" }).click();
      await expect(confirm).toBeHidden();
      await expect(cell).toHaveAttribute("data-state", "FREE");
      await expect(page.getByTestId("stat-occupied-value")).toHaveText(String(before.occupied));

      // Movement recorded on the dashboard
      await page.getByRole("link", { name: "Dashboard" }).click();
      const movements = page.getByTestId("movements-table");
      await expect(movements).toContainText(pallet);
      await expect(movements).toContainText(`${code} → A1`);
    } finally {
      await apiUnloadIfStored(request, token, code, pallet);
    }
  });

  test("duplicate pallet numbers are rejected", async ({ page, request }) => {
    const token = await apiToken(request, "technician");
    const [first, second] = await freeLocations(request, token);
    const pallet = uniqueId("DUP");
    expect((await apiLoad(request, token, { pallet_number: pallet, location: first })).status()).toBe(201);
    try {
      // Backend rule (case-insensitive)
      const res = await apiLoad(request, token, { pallet_number: pallet.toLowerCase(), location: second });
      expect(res.status()).toBe(409);
      expect((await res.json()).error.code).toBe("duplicate_pallet");

      // UI surfaces the rejection
      await loginUI(page, "technician");
      await page.goto("/warehouse");
      await page.getByRole("button", { name: "Load pallet", exact: true }).click();
      const dialog = page.getByRole("dialog");
      await dialog.getByLabel("Pallet number").fill(pallet);
      await dialog.getByLabel("Barcode").fill("4006381333931");
      await dialog.getByLabel("Product name").fill("Duplicate attempt");
      await dialog.getByLabel("Quantity").fill("1");
      await dialog.getByLabel("Destination location").selectOption(second);
      await dialog.getByRole("button", { name: "Load pallet" }).click();
      await expect(dialog.getByTestId("load-error")).toContainText("already in the warehouse");
      await expect(dialog).toBeVisible();
      await expect(page.getByTestId(`location-${second}`)).toHaveAttribute("data-state", "FREE");
    } finally {
      await apiUnloadIfStored(request, token, first, pallet);
    }
  });

  test("loading into an occupied location is rejected", async ({ page, request }) => {
    const token = await apiToken(request, "technician");
    const [code] = await freeLocations(request, token);
    const winner = uniqueId("OCC");
    const loser = uniqueId("OCC");

    await loginUI(page, "technician");
    await page.goto("/warehouse");
    await page.getByTestId(`location-${code}`).click();
    await page.getByTestId("location-panel").getByRole("button", { name: `Load pallet into ${code}` }).click();
    const dialog = page.getByRole("dialog");
    await expect(dialog.getByLabel("Destination location")).toHaveValue(code);
    await dialog.getByLabel("Pallet number").fill(loser);
    await dialog.getByLabel("Barcode").fill("4006381333931");
    await dialog.getByLabel("Product name").fill("Too late");
    await dialog.getByLabel("Quantity").fill("3");

    // Another session takes the location while the dialog is open.
    expect((await apiLoad(request, token, { pallet_number: winner, location: code })).status()).toBe(201);
    try {
      await dialog.getByRole("button", { name: "Load pallet" }).click();
      await expect(dialog.getByText(/already occupied|is not free/).first()).toBeVisible();
      await expect(dialog).toBeVisible();

      // Backend rejects it directly as well
      const res = await apiLoad(request, token, { pallet_number: loser, location: code });
      expect(res.status()).toBe(409);
      expect((await res.json()).error.code).toBe("location_occupied");
      const state = await warehouseState(request, token);
      expect(state.locations.find((l) => l.code === code)?.pallet?.pallet_number).toBe(winner);
    } finally {
      await apiUnloadIfStored(request, token, code, winner);
    }
  });

  test("invalid load input is rejected in the UI and by the API", async ({ page, request }) => {
    await loginUI(page, "technician");
    await page.goto("/warehouse");
    await page.getByRole("button", { name: "Load pallet", exact: true }).click();
    const dialog = page.getByRole("dialog");
    await dialog.getByRole("button", { name: "Load pallet" }).click();
    await expect(dialog.getByText("Pallet number is required.")).toBeVisible();
    await expect(dialog.getByText("Barcode is required.")).toBeVisible();
    await expect(dialog.getByText("Product name is required.")).toBeVisible();
    await expect(dialog.getByText("Quantity is required.")).toBeVisible();
    await expect(dialog.getByText("Choose a destination location.")).toBeVisible();
    await dialog.getByLabel("Quantity").fill("0");
    await dialog.getByLabel("Barcode").fill("ab c");
    await dialog.getByRole("button", { name: "Load pallet" }).click();
    await expect(dialog.getByText("Quantity must be at least 1.")).toBeVisible();
    await expect(dialog.getByText(/Barcode must be 6-32/)).toBeVisible();

    const token = await apiToken(request, "technician");
    for (const bad of [{ quantity: -1 }, { quantity: 1.5 }, { barcode: "!!" }, { pallet_number: "" }, { location: "A1" }, { location: "F9" }]) {
      const res = await request.post(`${API_BASE_URL}/api/pallets/load/`, {
        headers: auth(token),
        data: { pallet_number: uniqueId("BAD"), barcode: "4006381333931", product_name: "x", quantity: 1, location: "E5", ...bad },
      });
      expect(res.status(), JSON.stringify(bad)).toBe(400);
    }
  });
});
