import { expect, test } from "@playwright/test";
import { API_BASE_URL, apiLoad, apiToken, apiUnloadIfStored, auth, freeLocations, loginUI, uniqueId } from "./helpers";

test.describe("Auditor restrictions", () => {
  test("auditor is read-only in the UI", async ({ page, request }) => {
    const tech = await apiToken(request, "technician");
    const [code] = await freeLocations(request, tech);
    const pallet = uniqueId("AUD");
    expect((await apiLoad(request, tech, { pallet_number: pallet, location: code })).status()).toBe(201);
    try {
      await loginUI(page, "auditor");
      const nav = page.getByRole("navigation", { name: "Main navigation" });
      await expect(nav.getByRole("link", { name: "Auditor dashboard" })).toBeVisible();
      await expect(nav.getByRole("link", { name: "User management" })).toHaveCount(0);
      await expect(nav.getByRole("link", { name: "Shuttle" })).toBeVisible();

      await page.goto("/warehouse");
      await expect(page.getByTestId("warehouse-grid")).toBeVisible();
      await expect(page.getByRole("button", { name: "Load pallet", exact: true })).toHaveCount(0);
      await page.getByTestId(`location-${code}`).click();
      const panel = page.getByTestId("location-panel");
      await expect(panel.getByTestId("pallet-pallet-number")).toHaveText(pallet);
      await expect(panel.getByRole("button", { name: /Unload/ })).toHaveCount(0);
      await expect(panel).toContainText("Read-only access");

      // Shuttle status is visible to auditors, read-only.
      await nav.getByRole("link", { name: "Shuttle" }).click();
      await expect(page.getByTestId("shuttle-identifier")).toHaveText(/\S+/);
      await expect(page.getByTestId("shuttle-battery")).toHaveText(/^\d{1,3}%$/);
      await expect(page.getByTestId("shuttle-readonly-note")).toBeVisible();
      await expect(page.getByText("Admin: update shuttle")).toHaveCount(0);
      await expect(page.getByLabel("Battery percentage")).toHaveCount(0);

      await page.goto("/users");
      await expect(page).toHaveURL(/\/unauthorized$/);
      await expect(page.getByRole("heading", { name: "Access denied" })).toBeVisible();
    } finally {
      await apiUnloadIfStored(request, tech, code, pallet);
    }
  });

  test("auditor is blocked by the API from stock operations, shuttle changes and user admin", async ({ request }) => {
    const token = await apiToken(request, "auditor");
    const res = await apiLoad(request, token, { pallet_number: uniqueId("AUD"), location: "E5" });
    expect(res.status()).toBe(403);
    expect((await request.post(`${API_BASE_URL}/api/locations/B2/unload/`, { headers: auth(token) })).status()).toBe(403);
    expect((await request.get(`${API_BASE_URL}/api/users/`, { headers: auth(token) })).status()).toBe(403);
    const shuttles = await request.get(`${API_BASE_URL}/api/shuttles/`, { headers: auth(token) });
    expect(shuttles.status()).toBe(200);
    const shuttleId = (await shuttles.json())[0].id;
    expect((await request.patch(`${API_BASE_URL}/api/shuttles/${shuttleId}/`, { headers: auth(token), data: { battery_percent: 1 } })).status()).toBe(403);
    expect((await request.get(`${API_BASE_URL}/api/auditor/dashboard/`, { headers: auth(token) })).status()).toBe(200);
  });
});

test.describe("Technician restrictions", () => {
  test("technician can operate stock and view shuttle but not admin or auditor pages", async ({ page, request }) => {
    await loginUI(page, "technician");
    const nav = page.getByRole("navigation", { name: "Main navigation" });
    await expect(nav.getByRole("link", { name: "Shuttle" })).toBeVisible();
    await expect(nav.getByRole("link", { name: "Auditor dashboard" })).toHaveCount(0);
    await expect(nav.getByRole("link", { name: "User management" })).toHaveCount(0);

    await nav.getByRole("link", { name: "Shuttle" }).click();
    await expect(page.getByTestId("shuttle-identifier")).toHaveText(/\S+/);
    await expect(page.getByTestId("shuttle-status")).toBeVisible();
    await expect(page.getByTestId("shuttle-battery")).toHaveText(/^\d{1,3}%$/);
    await expect(page.getByText("Admin: update shuttle")).toHaveCount(0);
    await expect(page.getByTestId("shuttle-readonly-note")).toBeVisible();

    for (const path of ["/users", "/auditor"]) {
      await page.goto(path);
      await expect(page).toHaveURL(/\/unauthorized$/);
    }

    const token = await apiToken(request, "technician");
    expect((await request.get(`${API_BASE_URL}/api/auditor/dashboard/`, { headers: auth(token) })).status()).toBe(403);
    expect((await request.get(`${API_BASE_URL}/api/users/`, { headers: auth(token) })).status()).toBe(403);
    expect((await request.get(`${API_BASE_URL}/api/shuttles/`, { headers: auth(token) })).status()).toBe(200);
  });
});
