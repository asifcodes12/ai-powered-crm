"use client";
import React, { createContext, useContext, useEffect, useState } from "react";
import { api, clearSession, getStoredUser, getToken, setSession, unwrap } from "./api";
import type { User } from "./types";

interface AuthCtx { user: User | null; loading: boolean; login: (email: string, password: string) => Promise<User>; logout: () => void }
const Ctx = createContext<AuthCtx>({ user: null, loading: true, login: async () => { throw new Error("not ready"); }, logout: () => {} });
export const useAuth = () => useContext(Ctx);
export const isAdmin = (u: User | null) => !!u && String(u.role).toUpperCase() === "ADMIN";

export function AuthProvider({ children }: { children: React.ReactNode }) {
  const [user, setUser] = useState<User | null>(null);
  const [loading, setLoading] = useState(true);

  useEffect(() => {
    const token = getToken();
    if (!token) { setLoading(false); return; }
    setUser(getStoredUser());
    api("/auth/me")
      .then((res) => { const u = unwrap<User>(res); setUser(u); const t = getToken(); if (t) setSession(t, u); })
      .catch(() => { clearSession(); setUser(null); })
      .finally(() => setLoading(false));
  }, []);

  async function login(email: string, password: string): Promise<User> {
    const res: any = await api("/auth/login", { method: "POST", body: JSON.stringify({ email, password }) });
    const payload = res?.accessToken ? res : unwrap<any>(res);
    const token = payload?.accessToken || payload?.token;
    const u: User = payload?.user;
    if (!token || !u) throw new Error("Unexpected login response from server.");
    setSession(token, u);
    setUser(u);
    return u;
  }
  function logout() { clearSession(); setUser(null); }
  return <Ctx.Provider value={{ user, loading, login, logout }}>{children}</Ctx.Provider>;
}
