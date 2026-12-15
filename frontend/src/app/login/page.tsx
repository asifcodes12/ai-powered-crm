"use client";
import { useState } from "react";
import { useRouter } from "next/navigation";
import { useAuth } from "@/lib/auth";
import { Avatar, btnPrimary, btnSecondary, Field, inputCls, LogoMark } from "@/components/ui";

const TEST_ACCOUNTS = [
  { label: "Asif Ali · Admin", email: "admin@crm.local", password: "Admin123!" },
  { label: "Ahmed Khan · Sales Representative", email: "rep@crm.local", password: "Rep123!" },
];

export default function LoginPage() {
  const { login } = useAuth();
  const router = useRouter();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!/^\S+@\S+\.\S+$/.test(email)) errs.email = "Enter a valid email address.";
    if (!password) errs.password = "Password is required.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true); setError("");
    try { await login(email.trim(), password); router.push("/dashboard"); }
    catch (err: any) { setError(err?.message || "Login failed. Check the backend is running."); }
    finally { setBusy(false); }
  }

  return (
    <main className="mx-auto flex min-h-screen max-w-6xl items-center px-4 py-8 sm:px-6">
      <div className="grid w-full overflow-hidden rounded-[32px] border border-stone-200/80 bg-white shadow-lift lg:grid-cols-[1.05fr_0.95fr]">
        <section className="relative overflow-hidden bg-ink px-7 py-10 text-white sm:px-10 lg:px-12 lg:py-14">
          <div className="absolute -right-24 -top-24 h-72 w-72 rounded-full bg-brand-600/30 blur-3xl" />
          <div className="absolute -bottom-32 -left-20 h-72 w-72 rounded-full bg-brand-500/20 blur-3xl" />
          <div className="relative">
            <div className="inline-flex rounded-full bg-white px-3 py-2"><LogoMark /></div>
            <p className="mt-14 text-xs font-bold uppercase tracking-[0.22em] text-orange-300">Sales workspace</p>
            <h1 className="mt-4 max-w-md text-4xl font-extrabold leading-tight tracking-tight sm:text-5xl">
              Every lead, deal and follow-up in one place.
            </h1>
            <p className="mt-5 max-w-md text-sm leading-7 text-stone-300">
              Track your pipeline, qualify prospects, automate follow-ups and use AI summaries and email drafts from the lead record.
            </p>
            <div className="mt-10 grid max-w-md grid-cols-3 gap-3 text-center">
              {["Leads", "Pipeline", "AI drafts"].map((item) => (
                <div key={item} className="rounded-2xl border border-white/10 bg-white/5 px-3 py-4">
                  <p className="text-sm font-bold">{item}</p>
                </div>
              ))}
            </div>
          </div>
        </section>

        <section className="px-7 py-10 sm:px-10 lg:px-12 lg:py-14">
          <p className="text-xs font-bold uppercase tracking-[0.2em] text-brand-600">Welcome back</p>
          <h2 className="mt-3 text-3xl font-extrabold tracking-tight text-stone-950">Sign in to CRM Sales</h2>
          <p className="mt-2 text-sm leading-6 text-stone-500">Use your team account to manage leads, deals and tasks.</p>
          <form onSubmit={submit} className="mt-8 space-y-4" noValidate>
            <Field label="Email" error={errors.email}>
              <input className={inputCls} type="email" value={email} onChange={(e) => setEmail(e.target.value)} placeholder="you@company.com" autoComplete="email" />
            </Field>
            <Field label="Password" error={errors.password}>
              <input className={inputCls} type="password" value={password} onChange={(e) => setPassword(e.target.value)} placeholder="••••••••" autoComplete="current-password" />
            </Field>
            {error && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
            <button className={`${btnPrimary} w-full py-3`} disabled={busy}>{busy ? "Signing in…" : "Sign in"}</button>
          </form>

          <div className="mt-8 rounded-[24px] border border-orange-100 bg-orange-50/70 p-4">
            <p className="text-xs font-bold uppercase tracking-[0.16em] text-brand-700">Test accounts</p>
            <div className="mt-3 space-y-2">
              {TEST_ACCOUNTS.map((account) => (
                <div key={account.email} className="flex flex-wrap items-center justify-between gap-3 rounded-2xl bg-white px-3 py-3 shadow-sm">
                  <div className="flex items-center gap-3">
                    <Avatar name={account.label} size="sm" />
                    <span className="text-sm text-stone-600">
                      <span className="block font-bold text-stone-900">{account.label}</span>
                      <span className="font-mono text-xs">{account.email} / {account.password}</span>
                    </span>
                  </div>
                  <button type="button" className={btnSecondary} onClick={() => { setEmail(account.email); setPassword(account.password); setError(""); }}>Use</button>
                </div>
              ))}
            </div>
          </div>
        </section>
      </div>
    </main>
  );
}
