import type { ListResponse, User } from "./types";

export const API_URL = (process.env.NEXT_PUBLIC_API_URL || "http://localhost:4000/api").replace(/\/$/, "");
const TOKEN_KEY = "crm_access_token";
const USER_KEY = "crm_user";

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  return localStorage.getItem(TOKEN_KEY);
}
export function setSession(token: string, user: User) {
  localStorage.setItem(TOKEN_KEY, token);
  localStorage.setItem(USER_KEY, JSON.stringify(user));
}
export function clearSession() {
  localStorage.removeItem(TOKEN_KEY);
  localStorage.removeItem(USER_KEY);
}
export function getStoredUser(): User | null {
  if (typeof window === "undefined") return null;
  try { const r = localStorage.getItem(USER_KEY); return r ? JSON.parse(r) : null; } catch { return null; }
}

export class ApiError extends Error { status: number; constructor(msg: string, status: number) { super(msg); this.status = status; } }

function errorMessage(data: any, fallback: string): string {
  if (!data) return fallback;
  if (typeof data === "string") return data;
  if (data.message) return Array.isArray(data.message) ? data.message.join(", ") : String(data.message);
  if (data.error) return typeof data.error === "string" ? data.error : JSON.stringify(data.error);
  if (Array.isArray(data.errors)) return data.errors.map((e: any) => e.message || e).join(", ");
  return fallback;
}

export async function api<T = any>(path: string, options: RequestInit = {}): Promise<T> {
  const token = getToken();
  const res = await fetch(`${API_URL}${path.startsWith("/") ? path : "/" + path}`, {
    ...options,
    headers: {
      "Content-Type": "application/json",
      ...(token ? { Authorization: `Bearer ${token}` } : {}),
      ...(options.headers || {}),
    },
  });
  const text = await res.text();
  let data: any = null;
  try { data = text ? JSON.parse(text) : null; } catch { data = text; }
  if (!res.ok) {
    if (res.status === 401 && typeof window !== "undefined" && !path.includes("/auth/login")) {
      clearSession();
      if (window.location.pathname !== "/login") window.location.href = "/login";
    }
    throw new ApiError(errorMessage(data, `Request failed (${res.status})`), res.status);
  }
  // Some backends wrap payloads in { data: ... } for single records; lists keep their shape.
  return data as T;
}

export function qs(params: Record<string, string | number | undefined | null>): string {
  const p = new URLSearchParams();
  Object.entries(params).forEach(([k, v]) => { if (v !== undefined && v !== null && v !== "") p.set(k, String(v)); });
  const s = p.toString();
  return s ? `?${s}` : "";
}

/** Normalize a list response that may be {data,total,page,pageSize} or a bare array. */
export function normalizeList<T>(res: any): ListResponse<T> {
  if (Array.isArray(res)) return { data: res, total: res.length, page: 1, pageSize: res.length || 10 };
  if (res && Array.isArray(res.data)) return { data: res.data, total: res.total ?? res.data.length, page: res.page ?? 1, pageSize: res.pageSize ?? res.data.length ?? 10 };
  if (res && Array.isArray(res.items)) return { data: res.items, total: res.total ?? res.items.length, page: res.page ?? 1, pageSize: res.pageSize ?? 10 };
  return { data: [], total: 0, page: 1, pageSize: 10 };
}

/** Unwrap a single record that may be {data:{...}} or the record itself. */
export function unwrap<T = any>(res: any): T {
  if (res && typeof res === "object" && "data" in res && res.data && typeof res.data === "object" && !Array.isArray(res.data)) return res.data as T;
  return res as T;
}

export async function fetchAll<T = any>(resource: string): Promise<T[]> {
  try {
    const res = await api<any>(`/${resource}${qs({ page: 1, pageSize: 100 })}`);
    return normalizeList<T>(res).data;
  } catch { return []; }
}

/** Archive helper: try PATCH {archived:true}, fall back to POST /:id/archive. */
export async function archiveRecord(resource: string, id: string): Promise<void> {
  try {
    await api(`/${resource}/${id}`, { method: "PATCH", body: JSON.stringify({ archived: true }) });
  } catch (e: any) {
    if (e?.status === 400 || e?.status === 404 || e?.status === 405) {
      await api(`/${resource}/${id}/archive`, { method: "PATCH", body: JSON.stringify({}) });
    } else throw e;
  }
}
