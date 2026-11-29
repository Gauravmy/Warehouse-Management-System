import type { Role } from "../api/types";

export function formatDateTime(value: string | null | undefined): string {
  if (!value) return "—";
  const d = new Date(value);
  if (Number.isNaN(d.getTime())) return "—";
  return d.toLocaleString(undefined, { year: "numeric", month: "short", day: "2-digit", hour: "2-digit", minute: "2-digit" });
}

export function formatTime(value: Date | null): string {
  if (!value) return "—";
  return value.toLocaleTimeString(undefined, { hour: "2-digit", minute: "2-digit", second: "2-digit" });
}

export function formatDay(value: string): string {
  const d = new Date(`${value}T00:00:00`);
  return d.toLocaleDateString(undefined, { weekday: "short", day: "2-digit", month: "short" });
}

export const roleLabel: Record<Role, string> = {
  ADMIN: "Admin",
  AUDITOR: "Auditor",
  TECHNICIAN: "Technician",
};

export const roleColor: Record<Role, string> = {
  ADMIN: "grape",
  AUDITOR: "cyan",
  TECHNICIAN: "orange",
};

/** Client-side mirror of the backend validation rules (the backend remains authoritative). */
export const rules = {
  palletNumber: /^[A-Za-z0-9][A-Za-z0-9._-]{0,31}$/,
  barcode: /^[A-Za-z0-9-]{6,32}$/,
  maxQuantity: 100000,
};
