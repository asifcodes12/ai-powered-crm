"use client";
import Link from "next/link";
import { usePathname, useRouter } from "next/navigation";
import { useEffect, useState } from "react";
import { isAdmin, useAuth } from "@/lib/auth";
import { label } from "@/lib/types";
import { Avatar, Loading, LogoMark } from "@/components/ui";

const PRIMARY_NAV = [
  { href: "/dashboard", label: "Dashboard" },
  { href: "/leads", label: "Leads" },
  { href: "/deals", label: "Deals" },
  { href: "/companies", label: "Customer" },
  { href: "/dashboard#analytics", label: "Analytics", match: "/dashboard" },
];

const SECONDARY_NAV = [
  { href: "/contacts", label: "Contacts" },
  { href: "/tasks", label: "Tasks" },
];

export default function AppLayout({ children }: { children: React.ReactNode }) {
  const { user, loading, logout } = useAuth();
  const router = useRouter();
  const pathname = usePathname();
  const [open, setOpen] = useState(false);

  useEffect(() => {
    if (!loading && !user) router.replace("/login");
  }, [loading, user, router]);

  if (loading || !user) {
    return (
      <div className="mx-auto flex min-h-screen max-w-7xl items-center px-4">
        <div className="w-full">
          <Loading text="Checking your session…" />
        </div>
      </div>
    );
  }

  const secondary = isAdmin(user) ? [...SECONDARY_NAV, { href: "/users", label: "Users" }] : SECONDARY_NAV;
  const isActive = (href: string, match?: string) => {
    const base = match || href.split("#")[0];
    return pathname === base || pathname.startsWith(base + "/");
  };

  return (
    <div className="min-h-screen">
      <div className="mx-auto max-w-[1440px] px-3 pb-10 pt-3 sm:px-5 lg:px-8">
        <header className="sticky top-3 z-40 rounded-[26px] border border-stone-200/80 bg-white/95 px-4 py-3 shadow-card backdrop-blur">
          <div className="flex items-center justify-between gap-4">
            <Link href="/dashboard" aria-label="CRM Sales dashboard" className="shrink-0">
              <LogoMark />
            </Link>

            <nav aria-label="Primary" className="hidden items-center rounded-full bg-stone-100 p-1 lg:flex">
              {PRIMARY_NAV.map((item) => {
                const active = item.label === "Analytics" ? false : isActive(item.href, item.match);
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    className={`rounded-full px-5 py-2.5 text-sm font-semibold transition ${
                      active ? "bg-ink text-white shadow-sm" : "text-stone-500 hover:bg-white hover:text-stone-950"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
            </nav>

            <div className="flex items-center gap-2 sm:gap-3">
              <div className="hidden items-center gap-3 md:flex">
                <Avatar name={user.name} />
                <div className="hidden leading-tight xl:block">
                  <p className="max-w-40 truncate text-sm font-bold text-stone-950">{user.name}</p>
                  <p className="max-w-40 truncate text-xs text-stone-500">{label(user.role)}</p>
                </div>
              </div>
              <button
                onClick={() => {
                  logout();
                  router.push("/login");
                }}
                className="hidden rounded-full border border-stone-200 bg-white px-4 py-2 text-sm font-semibold text-stone-700 transition hover:border-orange-200 hover:bg-orange-50 hover:text-brand-700 sm:block"
              >
                Logout
              </button>
              <button
                className="rounded-full bg-ink px-4 py-2 text-sm font-semibold text-white lg:hidden"
                onClick={() => setOpen((v) => !v)}
                aria-expanded={open}
              >
                Menu
              </button>
            </div>
          </div>

          {open && (
            <nav aria-label="Mobile" className="mt-4 grid grid-cols-2 gap-2 border-t border-stone-100 pt-4 lg:hidden">
              {[...PRIMARY_NAV, ...secondary].map((item) => {
                const active = item.label === "Analytics" ? false : isActive(item.href, (item as any).match);
                return (
                  <Link
                    key={item.label}
                    href={item.href}
                    onClick={() => setOpen(false)}
                    className={`rounded-2xl px-4 py-3 text-sm font-semibold ${
                      active ? "bg-ink text-white" : "bg-stone-100 text-stone-700"
                    }`}
                  >
                    {item.label}
                  </Link>
                );
              })}
              <button
                onClick={() => {
                  logout();
                  router.push("/login");
                }}
                className="rounded-2xl bg-orange-50 px-4 py-3 text-left text-sm font-semibold text-brand-700"
              >
                Logout · {user.name}
              </button>
            </nav>
          )}
        </header>

        <div className="mt-4 hidden items-center justify-between gap-4 px-1 lg:flex">
          <p className="text-xs font-medium text-stone-500">
            {user.email} · {label(user.role)}
          </p>
          <nav aria-label="Workspace" className="flex items-center gap-1 rounded-full border border-stone-200/80 bg-white p-1 shadow-sm">
            {secondary.map((item) => (
              <Link
                key={item.href}
                href={item.href}
                className={`rounded-full px-4 py-1.5 text-xs font-bold transition ${
                  isActive(item.href) ? "bg-brand-600 text-white" : "text-stone-500 hover:bg-orange-50 hover:text-brand-700"
                }`}
              >
                {item.label}
              </Link>
            ))}
          </nav>
        </div>

        <main className="mt-6 rounded-[30px] border border-white/70 bg-white/45 p-4 shadow-card sm:p-6 lg:p-8">{children}</main>
      </div>
    </div>
  );
}
