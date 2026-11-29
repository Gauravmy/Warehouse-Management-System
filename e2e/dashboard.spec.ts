import { expect, test } from "@playwright/test";
import { apiLoad, apiToken, apiUnloadIfStored, freeLocations, loginUI, uniqueId, warehouseState } from "./helpers";

test.describe("Dashboard statistics", () => {
  test("auditor dashboard shows correct current statistics and a 7-day history", async ({ page, request }) => {
    const token = await apiToken(request, "auditor");
    const { summary } = await warehouseState(request, token);

    await loginUI(page, "auditor");
    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "Auditor dashboard" }).click();
    await expect(page.getByRole("heading", { name: "Auditor dashboard" })).toBeVisible();

    await expect(page.getByTestId("stat-capacity-value")).toHaveText("24");
    await expect(page.getByTestId("stat-occupied-value")).toHaveText(String(summary.occupied));
    await expect(page.getByTestId("stat-free-value")).toHaveText(String(summary.free));
    const occPct = Math.round((summary.occupied * 1000) / 24) / 10;
    const freePct = Math.round((summary.free * 1000) / 24) / 10;
    await expect(page.getByTestId("stat-occupancy-value")).toHaveText(`${occPct}%`);
    await expect(page.getByTestId("stat-free-capacity-value")).toHaveText(`${freePct}%`);

    await expect(page.getByTestId("occupancy-chart")).toBeVisible();
    await expect(page.getByTestId("free-capacity-chart")).toBeVisible();
    await expect(page.getByTestId("occupancy-chart").locator(".recharts-area-dots circle")).toHaveCount(7);

    await page.getByText("Table", { exact: true }).click();
    const rows = page.getByTestId("history-table").locator("tbody tr");
    await expect(rows).toHaveCount(7);
    await expect(rows.last()).toContainText("Live");
    await expect(page.getByText("How the history is built")).toBeVisible();
  });

  test("statistics update across sessions within five seconds", async ({ page, request }) => {
    const tech = await apiToken(request, "technician");
    const [code] = await freeLocations(request, tech);
    await loginUI(page, "admin");
    await page.goto("/auditor");
    const before = Number(await page.getByTestId("stat-occupied-value").textContent());
    const pallet = uniqueId("LIVE");
    // A different session (technician via API) loads a pallet...
    expect((await apiLoad(request, tech, { pallet_number: pallet, location: code })).status()).toBe(201);
    try {
      // ...and the admin's open page reflects it without a reload.
      await expect(page.getByTestId("stat-occupied-value")).toHaveText(String(before + 1), { timeout: 5_000 });
      await expect(page.getByTestId("auditor-pallets-table")).toContainText(pallet, { timeout: 5_000 });
      await page.goto("/warehouse");
      await expect(page.getByTestId(`location-${code}`)).toHaveAttribute("data-state", "OCCUPIED");
      await apiUnloadIfStored(request, tech, code, pallet);
      await expect(page.getByTestId(`location-${code}`)).toHaveAttribute("data-state", "FREE", { timeout: 5_000 });
    } finally {
      await apiUnloadIfStored(request, tech, code, pallet);
    }
  });
});
