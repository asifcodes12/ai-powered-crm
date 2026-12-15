"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, normalizeList, qs } from "@/lib/api";
import { fmtDate } from "@/lib/types";
import { btnPrimary, btnSecondary, btnSmall, Confirm, Empty, ErrorBox, inputCls, Loading, PageHeader, Pagination, TableWrap, tdCls, thCls } from "@/components/ui";
import CompanyForm from "@/components/CompanyForm";
const PAGE_SIZE = 10;
export default function CompaniesPage() {
  const [rows, setRows] = useState<any[]>([]); const [total, setTotal] = useState(0); const [page, setPage] = useState(1);
  const [search, setSearch] = useState(""); const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  const [notice, setNotice] = useState(""); const [showForm, setShowForm] = useState(false); const [editing, setEditing] = useState<any>(null);
  const [deleting, setDeleting] = useState<any>(null); const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { const l = normalizeList<any>(await api(`/companies${qs({ page, pageSize: PAGE_SIZE, search: search || undefined })}`)); setRows(l.data); setTotal(l.total); }
    catch (e: any) { setError(e?.message || "Failed to load companies."); } finally { setLoading(false); }
  }, [page, search]);
  useEffect(() => { const t = setTimeout(load, search ? 350 : 0); return () => clearTimeout(t); }, [load, search]);
  async function doDelete() { if (!deleting) return; setBusy(true);
    try { await api(`/companies/${deleting.id}`, { method: "DELETE" }); setDeleting(null); setNotice("Company deleted."); load(); }
    catch (e: any) { setError(e?.message || "Delete failed."); } finally { setBusy(false); } }
  return (<div>
    <PageHeader title="Companies" subtitle="Accounts your team is selling to."
      action={<button className={btnPrimary} onClick={() => { setEditing(null); setShowForm(true); }}>+ New company</button>} />
    {notice && <p className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">{notice}</p>}
    <div className="mb-4 flex gap-3 rounded-[24px] border border-stone-200/80 bg-white p-4 shadow-card">
      <input className={inputCls} placeholder="Search companies…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
      <button className={btnSecondary} onClick={() => { setSearch(""); setPage(1); }}>Clear</button>
    </div>
    {loading ? <Loading text="Loading companies…" /> : error ? <ErrorBox message={error} onRetry={load} /> :
      rows.length === 0 ? <Empty text="No companies found. Create your first company." /> : (<>
        <TableWrap><thead><tr><th className={thCls}>Name</th><th className={thCls}>Industry</th><th className={thCls}>Website</th><th className={thCls}>Email</th><th className={thCls}>Phone</th><th className={thCls}>Created</th><th className={thCls}>Actions</th></tr></thead>
        <tbody className="divide-y divide-stone-100">{rows.map((c) => (
          <tr key={c.id} className="hover:bg-orange-50/60">
            <td className={tdCls}><div className="flex items-center gap-3"><span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-orange-100 text-xs font-black uppercase text-brand-700">{String(c.name || "C").slice(0, 2)}</span><Link href={`/companies/${c.id}`} className="font-bold text-stone-950 hover:text-brand-700">{c.name}</Link></div></td>
            <td className={tdCls}>{c.industry || "—"}</td><td className={tdCls}>{c.website || "—"}</td>
            <td className={tdCls}>{c.email || "—"}</td><td className={tdCls}>{c.phone || "—"}</td><td className={tdCls}>{fmtDate(c.createdAt)}</td>
            <td className={tdCls}><div className="flex flex-wrap gap-1">
              <Link href={`/companies/${c.id}`} className={`${btnSmall} bg-stone-100 hover:bg-stone-200`}>View</Link>
              <button className={`${btnSmall} bg-stone-100 hover:bg-stone-200`} onClick={() => { setEditing(c); setShowForm(true); }}>Edit</button>
              <button className={`${btnSmall} bg-red-100 text-red-700 hover:bg-red-200`} onClick={() => setDeleting(c)}>Delete</button>
            </div></td></tr>))}</tbody></TableWrap>
        <Pagination page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage} /></>)}
    {showForm && <CompanyForm initial={editing} onClose={() => setShowForm(false)} onSaved={() => { setShowForm(false); setNotice(editing ? "Company updated." : "Company created."); load(); }} />}
    {deleting && <Confirm title="Delete company" message={`Delete “${deleting.name}” permanently?`} busy={busy} onCancel={() => setDeleting(null)} onConfirm={doDelete} />}
  </div>);
}
