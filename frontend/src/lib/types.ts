export type Role = "ADMIN" | "SALES_REPRESENTATIVE" | string;
export interface User { id: string; name: string; email: string; role: Role; isActive?: boolean; active?: boolean; createdAt?: string }
export interface ListResponse<T> { data: T[]; total: number; page: number; pageSize: number }
export type AnyRecord = Record<string, any>;

export const LEAD_STATUSES = ["NEW","CONTACTED","QUALIFIED","CONVERTED","LOST"] as const;
export const PRIORITIES = ["LOW","MEDIUM","HIGH"] as const;
export const LEAD_SOURCES = ["WEBSITE","REFERRAL","SOCIAL_MEDIA","OTHER"] as const;
export const DEAL_STAGES = ["NEW_OPPORTUNITY","IN_DISCUSSION","PROPOSAL","NEGOTIATION","WON","LOST"] as const;
export const TASK_STATUSES = ["PENDING","COMPLETED","CANCELLED"] as const;
export const ACTIVITY_TYPES = ["NOTE","CALL","EMAIL","MEETING"] as const;

export function label(v?: string | null): string {
  if (!v) return "—";
  return v.replace(/_/g, " ").toLowerCase().replace(/\b\w/g, (c) => c.toUpperCase());
}
export function fmtDate(v?: string | null): string {
  if (!v) return "—";
  const d = new Date(v);
  return isNaN(d.getTime()) ? String(v) : d.toLocaleString(undefined, { dateStyle: "medium", timeStyle: "short" });
}
export function fmtMoney(v: any): string {
  const n = Number(v ?? 0);
  return isNaN(n) ? "—" : n.toLocaleString(undefined, { style: "currency", currency: "USD", maximumFractionDigits: 0 });
}
export function nameOf(v: any): string {
  if (!v) return "—";
  if (typeof v === "string") return v;
  return v.name || v.title || v.email || v.id || "—";
}
