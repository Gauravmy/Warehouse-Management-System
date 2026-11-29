import { expect, test } from "@playwright/test";
import { creds, loginUI } from "./helpers";

test.describe("Authentication", () => {
  for (const [role, label] of [
    ["admin", "Admin"],
    ["auditor", "Auditor"],
    ["technician", "Technician"],
  ] as const) {
    test(`${role} can sign in and sees the ${label} role`, async ({ page }) => {
      await loginUI(page, role);
      await expect(page.getByTestId("current-role")).toHaveText(label);
      await expect(page).toHaveURL(/\/dashboard$/);
      await expect(page.getByRole("heading", { name: "Dashboard" })).toBeVisible();
    });
  }

  test("wrong password is rejected with a clear message", async ({ page }) => {
    await page.goto("/login");
    await page.getByLabel("Username").fill(creds("technician").username);
    await page.getByLabel("Password").first().fill("definitely-not-the-password");
    await page.getByRole("button", { name: "Sign in" }).click();
    await expect(page.getByTestId("login-error")).toContainText("Invalid username or password");
    await expect(page).toHaveURL(/\/login$/);
  });

  test("unauthenticated users are redirected to login, and sign-out works", async ({ page }) => {
    await page.goto("/warehouse");
    await expect(page).toHaveURL(/\/login$/);
    await loginUI(page, "technician");
    // returns to the page that was originally requested
    await expect(page).toHaveURL(/\/warehouse$/);
    await page.getByRole("button", { name: "Sign out" }).click();
    await expect(page).toHaveURL(/\/login$/);
    await page.goto("/dashboard");
    await expect(page).toHaveURL(/\/login$/);
  });
});
