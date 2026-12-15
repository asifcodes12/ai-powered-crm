"use client";
import { useCallback, useEffect, useState } from "react";
import { useRouter } from "next/navigation";
import { api, normalizeList, qs } from "@/lib/api";
import { isAdmin, useAuth } from "@/lib/auth";
import { fmtDate, label } from "@/lib/types";
import { Avatar, Badge, btnPrimary, btnSecondary, btnSmall, Confirm, Empty, ErrorBox, Field, inputCls, Loading, Modal, PageHeader, Pagination, TableWrap, tdCls, thCls } from "@/components/ui";
const PAGE_SIZE = 10;
const ROLES = ["ADMIN", "SALES_REPRESENTATIVE"];

export default function UsersPage() {
  const { user, loading: authLoading } = useAuth(); const router = useRouter();
  const [rows, setRows] = useState<any[]>([]); const [total, setTotal] = useState(0); const [page, setPage] = useState(1);
  const [search, setSearch] = useState(""); const [loading, setLoading] = useState(true);
  const [error, setError] = useState(""); const [notice, setNotice] = useState("");
  const [showForm, setShowForm] = useState(false); const [editing, setEditing] = useState<any>(null);
  const [deleting, setDeleting] = useState<any>(null); const [busy, setBusy] = useState(false); const [toggleBusy, setToggleBusy] = useState("");

  useEffect(() => { if (!authLoading && user && !isAdmin(user)) router.replace("/dashboard"); }, [authLoading, user, router]);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { const l = normalizeList<any>(await api(`/users${qs({ page, pageSize: PAGE_SIZE, search: search || undefined })}`)); setRows(l.data); setTotal(l.total); }
    catch (e: any) { setError(e?.message || "Failed to load users."); } finally { setLoading(false); }
  }, [page, search]);
  useEffect(() => { const t = setTimeout(load, search ? 350 : 0); return () => clearTimeout(t); }, [load, search]);

  const activeOf = (u: any) => u.isActive ?? u.active ?? true;
  async function toggleActive(u: any) {
    const next = !activeOf(u); setToggleBusy(u.id); setError("");
    try {
      await api(`/users/${u.id}/${next ? "activate" : "deactivate"}`, { method: "PATCH", body: JSON.stringify({}) });
      setNotice(`${u.name} ${next ? "activated" : "deactivated"}.`); load();
    } catch (e: any) { setError(e?.message || "Could not update user status."); }
    finally { setToggleBusy(""); }
  }
  async function doDelete() { if (!deleting) return; setBusy(true);
    try { await api(`/users/${deleting.id}`, { method: "DELETE" }); setDeleting(null); setNotice("User deleted."); load(); }
    catch (e: any) { setError(e?.message || "Delete failed."); } finally { setBusy(false); } }

  if (!authLoading && user && !isAdmin(user)) return <Empty text="Only administrators can manage users. Redirecting…" />;

  return (<div>
    <PageHeader title="Users" subtitle="Team members and their roles (admin only)."
      action={<button className={btnPrimary} onClick={() => { setEditing(null); setShowForm(true); }}>+ New user</button>} />
    {notice && <p className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">{notice}</p>}
    <div className="mb-4 flex gap-3 rounded-[24px] border border-stone-200/80 bg-white p-4 shadow-card">
      <input className={inputCls} placeholder="Search users…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
      <button className={btnSecondary} onClick={() => { setSearch(""); setPage(1); }}>Clear</button>
    </div>
    {loading ? <Loading text="Loading users…" /> : error && rows.length === 0 ? <ErrorBox message={error} onRetry={load} /> : (<>
      {error && <div className="mb-4"><ErrorBox message={error} /></div>}
      {rows.length === 0 ? <Empty text="No users found." /> : (<>
        <TableWrap><thead><tr><th className={thCls}>Name</th><th className={thCls}>Email</th><th className={thCls}>Role</th><th className={thCls}>Status</th><th className={thCls}>Created</th><th className={thCls}>Actions</th></tr></thead>
        <tbody className="divide-y divide-stone-100">{rows.map((u) => (
          <tr key={u.id} className="hover:bg-orange-50/60">
            <td className={tdCls}><div className="flex items-center gap-3"><Avatar name={u.name} size="sm" /><span className="font-bold text-stone-950">{u.name}{user?.id === u.id ? " (you)" : ""}</span></div></td>
            <td className={tdCls}>{u.email}</td>
            <td className={tdCls}><Badge value={u.role} /></td>
            <td className={tdCls}><span className={`inline-flex rounded-full px-2.5 py-0.5 text-xs font-medium ${activeOf(u) ? "bg-green-100 text-green-800" : "bg-red-100 text-red-700"}`}>{activeOf(u) ? "Active" : "Inactive"}</span></td>
            <td className={tdCls}>{fmtDate(u.createdAt)}</td>
            <td className={tdCls}><div className="flex flex-wrap gap-1">
              <button className={`${btnSmall} bg-stone-100 hover:bg-stone-200`} onClick={() => { setEditing(u); setShowForm(true); }}>Edit</button>
              <button className={`${btnSmall} ${activeOf(u) ? "bg-amber-100 text-amber-800 hover:bg-amber-200" : "bg-green-100 text-green-800 hover:bg-green-200"}`}
                disabled={toggleBusy === u.id || user?.id === u.id} onClick={() => toggleActive(u)}>
                {toggleBusy === u.id ? "Working…" : activeOf(u) ? "Deactivate" : "Activate"}</button>
              <button className={`${btnSmall} bg-red-100 text-red-700 hover:bg-red-200`} disabled={user?.id === u.id} onClick={() => setDeleting(u)}>Delete</button>
            </div></td></tr>))}</tbody></TableWrap>
        <Pagination page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage} /></>)}
    </>)}
    {showForm && <UserForm initial={editing} onClose={() => setShowForm(false)}
      onSaved={() => { setShowForm(false); setNotice(editing ? "User updated." : "User created."); load(); }} />}
    {deleting && <Confirm title="Delete user" message={`Delete “${deleting.name}” permanently?`} busy={busy} onCancel={() => setDeleting(null)} onConfirm={doDelete} />}
  </div>);
}

function UserForm({ initial, onClose, onSaved }: { initial?: any; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = useState({ name: initial?.name || "", email: initial?.email || "", password: "", role: initial?.role || "SALES_REPRESENTATIVE" });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: any) => setV({ ...v, [k]: e.target.value });
  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!v.name.trim()) errs.name = "Name is required.";
    if (!/^\S+@\S+\.\S+$/.test(v.email)) errs.email = "Enter a valid email.";
    if (!initial?.id && v.password.length < 8) errs.password = "Password must be at least 8 characters.";
    if (initial?.id && v.password && v.password.length < 8) errs.password = "Password must be at least 8 characters.";
    setErrors(errs); if (Object.keys(errs).length) return;
    setBusy(true); setError("");
    const body: any = { name: v.name.trim(), email: v.email.trim(), role: v.role };
    if (v.password) body.password = v.password;
    try {
      if (initial?.id) await api(`/users/${initial.id}`, { method: "PATCH", body: JSON.stringify(body) });
      else await api("/users", { method: "POST", body: JSON.stringify(body) });
      onSaved();
    } catch (err: any) { setError(err?.message || "Could not save user."); }
    finally { setBusy(false); }
  }
  return (
    <Modal title={initial?.id ? "Edit user" : "New user"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Name *" error={errors.name}><input className={inputCls} value={v.name} onChange={set("name")} /></Field>
        <Field label="Email *" error={errors.email}><input className={inputCls} type="email" value={v.email} onChange={set("email")} /></Field>
        <Field label={initial?.id ? "New password (leave blank to keep)" : "Password *"} error={errors.password}>
          <input className={inputCls} type="password" value={v.password} onChange={set("password")} autoComplete="new-password" /></Field>
        <Field label="Role"><select className={inputCls} value={v.role} onChange={set("role")}>
          {ROLES.map((r) => <option key={r} value={r}>{label(r)}</option>)}</select></Field>
        {error && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className={btnSecondary} onClick={onClose} disabled={busy}>Cancel</button>
          <button className={btnPrimary} disabled={busy}>{busy ? "Saving…" : initial?.id ? "Save changes" : "Create user"}</button>
        </div>
      </form>
    </Modal>
  );
}
