import type {
  AuditorData,
  DashboardData,
  LoadPalletInput,
  Movement,
  Pallet,
  PalletDetail,
  Role,
  Shuttle,
  User,
  WarehouseState,
} from "./types";

declare const __API_BASE_URL__: string;

export const API_BASE_URL: string = __API_BASE_URL__;
const TOKEN_KEY = "wms.token";

export class ApiError extends Error {
  status: number;
  code: string;
  fields: Record<string, string[]>;

  constructor(status: number, code: string, message: string, fields: Record<string, string[]> = {}) {
    super(message);
    this.status = status;
    this.code = code;
    this.fields = fields;
  }
}

let unauthorizedHandler: (() => void) | null = null;

export function onUnauthorized(handler: (() => void) | null) {
  unauthorizedHandler = handler;
}

export function getToken(): string | null {
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string | null) {
  try {
    if (token) localStorage.setItem(TOKEN_KEY, token);
    else localStorage.removeItem(TOKEN_KEY);
  } catch {
    /* storage unavailable: session lasts for this page only */
  }
}

async function request<T>(method: string, path: string, body?: unknown): Promise<T> {
  const headers: Record<string, string> = { Accept: "application/json" };
  const token = getToken();
  if (token) headers.Authorization = `Token ${token}`;
  if (body !== undefined) headers["Content-Type"] = "application/json";

  let response: Response;
  try {
    response = await fetch(`${API_BASE_URL}/api${path}`, {
      method,
      headers,
      body: body === undefined ? undefined : JSON.stringify(body),
    });
  } catch {
    throw new ApiError(0, "network_error", "Cannot reach the warehouse server. Check your connection and try again.");
  }

  if (response.status === 204) return undefined as T;

  let data: any = null;
  try {
    data = await response.json();
  } catch {
    data = null;
  }

  if (!response.ok) {
    const err = data?.error;
    const apiError = new ApiError(
      response.status,
      err?.code ?? "http_error",
      err?.message ?? data?.detail ?? `Request failed (${response.status}).`,
      err?.fields ?? {},
    );
    if (response.status === 401 && path !== "/auth/login/" && unauthorizedHandler) unauthorizedHandler();
    throw apiError;
  }
  return data as T;
}

export const api = {
  health: () => request<{ status: string }>("GET", "/health/"),
  login: (username: string, password: string) =>
    request<{ token: string; user: User }>("POST", "/auth/login/", { username, password }),
  logout: () => request<void>("POST", "/auth/logout/"),
  me: () => request<User>("GET", "/auth/me/"),

  warehouse: () => request<WarehouseState>("GET", "/warehouse/"),
  dashboard: () => request<DashboardData>("GET", "/dashboard/"),
  auditor: () => request<AuditorData>("GET", "/auditor/dashboard/"),
  pallet: (id: number | string) => request<PalletDetail>("GET", `/pallets/${id}/`),
  pallets: (status: "STORED" | "UNLOADED" | "ALL" = "STORED") => request<Pallet[]>("GET", `/pallets/?status=${status}`),
  movements: (limit = 20) => request<Movement[]>("GET", `/movements/?limit=${limit}`),
  loadPallet: (input: LoadPalletInput) => request<Pallet>("POST", "/pallets/load/", input),
  unloadLocation: (code: string, palletNumber?: string) =>
    request<Pallet>("POST", `/locations/${code}/unload/`, palletNumber ? { pallet_number: palletNumber } : {}),

  shuttles: () => request<Shuttle[]>("GET", "/shuttles/"),
  updateShuttle: (id: number, patch: Partial<Pick<Shuttle, "status" | "battery_percent">>) =>
    request<Shuttle>("PATCH", `/shuttles/${id}/`, patch),

  users: () => request<User[]>("GET", "/users/"),
  createUser: (input: {
    username: string;
    password: string;
    role: Role;
    first_name?: string;
    last_name?: string;
    email?: string;
  }) => request<User>("POST", "/users/", input),
  updateUser: (id: number, patch: Partial<Pick<User, "role" | "is_active" | "first_name" | "last_name" | "email">>) =>
    request<User>("PATCH", `/users/${id}/`, patch),
  setPassword: (id: number, password: string) =>
    request<{ detail: string }>("POST", `/users/${id}/set-password/`, { password }),
};
