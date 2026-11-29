import { expect, test } from "@playwright/test";
import { loginUI, uniqueId } from "./helpers";

test.describe("Admin user management", () => {
  test("admin creates a user, changes role, resets password and deactivates", async ({ page, browser }) => {
    const username = uniqueId("e2e").toLowerCase();
    const firstPassword = `Init-${uniqueId("pw")}`;
    const newPassword = `Reset-${uniqueId("pw")}`;

    await loginUI(page, "admin");
    await page.getByRole("navigation", { name: "Main navigation" }).getByRole("link", { name: "User management" }).click();
    await expect(page.getByTestId("users-table")).toBeVisible();

    // Create
    await page.getByRole("button", { name: "Create user" }).click();
    const create = page.getByRole("dialog");
    await create.getByLabel("Username").fill(username);
    await create.getByLabel("Role").selectOption("TECHNICIAN");
    await create.getByLabel("Initial password").fill(firstPassword);
    await create.getByRole("button", { name: "Create user" }).click();
    await expect(create).toBeHidden();
    const row = page.getByTestId(`user-row-${username}`);
    await expect(row).toBeVisible();

    // The new account can sign in as technician
    const other = await browser.newContext();
    const otherPage = await other.newPage();
    await loginUI(otherPage, { username, password: firstPassword });
    await expect(otherPage.getByTestId("current-role")).toHaveText("Technician");

    // Change role to auditor
    await row.getByLabel(`Role for ${username}`).selectOption("AUDITOR");
    await expect(page.getByText(`${username} is now Auditor.`)).toBeVisible();

    // Reset password
    await row.getByRole("button", { name: `Set password for ${username}` }).click();
    const pw = page.getByRole("dialog");
    await pw.getByLabel("New password").fill(newPassword);
    await pw.getByRole("button", { name: "Save password" }).click();
    await expect(pw).toBeHidden();

    // Old password no longer works, new one does and has the new role
    await otherPage.context().clearCookies();
    await otherPage.evaluate(() => localStorage.clear());
    await otherPage.goto("/login");
    await otherPage.getByLabel("Username").fill(username);
    await otherPage.getByLabel("Password").first().fill(firstPassword);
    await otherPage.getByRole("button", { name: "Sign in" }).click();
    await expect(otherPage.getByTestId("login-error")).toBeVisible();
    await loginUI(otherPage, { username, password: newPassword });
    await expect(otherPage.getByTestId("current-role")).toHaveText("Auditor");

    // Deactivate
    await row.getByRole("button", { name: `Deactivate ${username}` }).click();
    await page.getByRole("dialog").getByRole("button", { name: "Deactivate" }).click();
    await expect(row).toContainText("Deactivated");

    // Deactivated user's open session is ended and they cannot sign in
    await otherPage.goto("/warehouse");
    await expect(otherPage).toHaveURL(/\/login$/);
    await otherPage.getByLabel("Username").fill(username);
    await otherPage.getByLabel("Password").first().fill(newPassword);
    await otherPage.getByRole("button", { name: "Sign in" }).click();
    await expect(otherPage.getByTestId("login-error")).toContainText("Invalid username or password");
    await other.close();
  });

  test("admin can update shuttle values, which persist", async ({ page }) => {
    await loginUI(page, "admin");
    await page.goto("/shuttle");
    const battery = page.getByLabel("Battery percentage");
    const original = await battery.inputValue();
    const target = original === "64" ? "65" : "64";
    await battery.fill(target);
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByTestId("shuttle-battery")).toHaveText(`${target}%`);
    await page.reload();
    await expect(page.getByTestId("shuttle-battery")).toHaveText(`${target}%`);
    await page.getByLabel("Battery percentage").fill(original);
    await page.getByRole("button", { name: "Save" }).click();
    await expect(page.getByTestId("shuttle-battery")).toHaveText(`${original}%`);
  });
});
