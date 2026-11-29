import { expect, type APIRequestContext, type Page } from "@playwright/test";

export type RoleKey = "admin" | "auditor" | "technician";

export const API_BASE_URL = (process.env.API_BASE_URL || process.env.VITE_API_BASE_URL || "http://127.0.0.1:8000").replace(/\/+$/, "");

const ENV: Record<RoleKey, [string, string, string]> = {
  admin: ["EVAL_ADMIN_USERNAME", "EVAL_ADMIN_PASSWORD", "admin"],
  auditor: ["EVAL_AUDITOR_USERNAME", "EVAL_AUDITOR_PASSWORD", "auditor"],
  technician: ["EVAL_TECHNICIAN_USERNAME", "EVAL_TECHNICIAN_PASSWORD", "technician"],
};

export function creds(role: RoleKey): { username: string; password: string } {
  const [userVar, passVar, fallback] = ENV[role];
  const password = process.env[passVar];
  if (!password) throw new Error(`Set ${passVar} (and ${userVar}) before running the end-to-end tests.`);
  return { username: process.env[userVar] || fallback, password };
}

export function uniqueId(prefix = "E2E"): string {
  return `${prefix}-${Date.now().toString(36).toUpperCase()}${Math.floor(Math.random() * 1296).toString(36).toUpperCase()}`;
}

export async function loginUI(page: Page, role: RoleKey | { username: string; password: string }) {
  const c = typeof role === "string" ? creds(role) : role;
  await page.goto("/login");
  await page.getByLabel("Username").fill(c.username);
  await page.getByLabel("Password", { exact: false }).first().fill(c.password);
  await page.getByRole("button", { name: "Sign in" }).click();
  await expect(page).not.toHaveURL(/\/login$/);
  await expect(page.getByTestId("current-username")).toHaveText(c.username);
}

export async function apiToken(request: APIRequestContext, role: RoleKey): Promise<string> {
  const res = await request.post(`${API_BASE_URL}/api/auth/login/`, { data: creds(role) });
  expect(res.status(), `API login for ${role}`).toBe(200);
  return (await res.json()).token as string;
}

export function auth(token: string) {
  return { Authorization: `Token ${token}` };
}

export interface ApiLocation {
  code: string;
  state: "FREE" | "OCCUPIED" | "TRANSFER";
  pallet: { pallet_number: string } | null;
}

export async function warehouseState(request: APIRequestContext, token: string) {
  const res = await request.get(`${API_BASE_URL}/api/warehouse/`, { headers: auth(token) });
  expect(res.status()).toBe(200);
  return (await res.json()) as { locations: ApiLocation[]; summary: { occupied: number; free: number; capacity: number } };
}

/** Free storage locations, most-recently-unlikely-to-be-used first (E5 → B1). */
export async function freeLocations(request: APIRequestContext, token: string): Promise<string[]> {
  const state = await warehouseState(request, token);
  const free = state.locations.filter((l) => l.state === "FREE").map((l) => l.code);
  if (free.length < 3) throw new Error("The warehouse needs at least 3 free locations for the e2e tests.");
  return free.reverse();
}

export async function apiLoad(
  request: APIRequestContext,
  token: string,
  data: { pallet_number: string; location: string; barcode?: string; product_name?: string; quantity?: number },
) {
  return request.post(`${API_BASE_URL}/api/pallets/load/`, {
    headers: auth(token),
    data: { barcode: "4006381333931", product_name: "E2E test goods", quantity: 5, ...data },
  });
}

export async function apiUnloadIfStored(request: APIRequestContext, token: string, code: string, palletNumber: string) {
  const state = await warehouseState(request, token);
  const loc = state.locations.find((l) => l.code === code);
  if (loc?.pallet?.pallet_number === palletNumber) {
    await request.post(`${API_BASE_URL}/api/locations/${code}/unload/`, { headers: auth(token), data: { pallet_number: palletNumber } });
  }
}
