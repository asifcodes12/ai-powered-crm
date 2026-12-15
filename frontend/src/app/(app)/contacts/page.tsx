"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, fetchAll, normalizeList, qs } from "@/lib/api";
import { fmtDate, nameOf } from "@/lib/types";
import { Avatar, btnPrimary, btnSecondary, btnSmall, Confirm, Empty, ErrorBox, inputCls, Loading, PageHeader, Pagination, TableWrap, tdCls, thCls } from "@/components/ui";
import ContactForm from "@/components/ContactForm";
const PAGE_SIZE = 10;
export default function ContactsPage() {
  const [rows, setRows] = useState<any[]>([]); const [total, setTotal] = useState(0); const [page, setPage] = useState(1);
  const [search, setSearch] = useState(""); const [companyId, setCompanyId] = useState(""); const [companies, setCompanies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true); const [error, setError] = useState(""); const [notice, setNotice] = useState("");
  const [showForm, setShowForm] = useState(false); const [editing, setEditing] = useState<any>(null);
  const [deleting, setDeleting] = useState<any>(null); const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { const l = normalizeList<any>(await api(`/contacts${qs({ page, pageSize: PAGE_SIZE, search: search || undefined, companyId: companyId || undefined })}`)); setRows(l.data); setTotal(l.total); }
    catch (e: any) { setError(e?.message || "Failed to load contacts."); } finally { setLoading(false); }
  }, [page, search, companyId]);
  useEffect(() => { const t = setTimeout(load, search ? 350 : 0); return () => clearTimeout(t); }, [load, search]);
  useEffect(() => { fetchAll("companies").then(setCompanies); }, []);
  async function doDelete() { if (!deleting) return; setBusy(true);
    try { await api(`/contacts/${deleting.id}`, { method: "DELETE" }); setDeleting(null); setNotice("Contact deleted."); load(); }
    catch (e: any) { setError(e?.message || "Delete failed."); } finally { setBusy(false); } }
  return (<div>
    <PageHeader title="Contacts" subtitle="People at your customer companies."
      action={<button className={btnPrimary} onClick={() => { setEditing(null); setShowForm(true); }}>+ New contact</button>} />
    {notice && <p className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">{notice}</p>}
    <div className="mb-4 grid grid-cols-1 gap-3 rounded-[24px] border border-stone-200/80 bg-white p-4 shadow-card sm:grid-cols-3">
      <input className={inputCls} placeholder="Search contacts…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
      <select className={inputCls} value={companyId} onChange={(e) => { setCompanyId(e.target.value); setPage(1); }} aria-label="Filter by company">
        <option value="">All companies</option>{companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
      </select>
      <button className={btnSecondary} onClick={() => { setSearch(""); setCompanyId(""); setPage(1); }}>Clear filters</button>
    </div>
    {loading ? <Loading text="Loading contacts…" /> : error ? <ErrorBox message={error} onRetry={load} /> :
      rows.length === 0 ? <Empty text="No contacts found. Create your first contact." /> : (<>
        <TableWrap><thead><tr><th className={thCls}>Name</th><th className={thCls}>Email</th><th className={thCls}>Phone</th><th className={thCls}>Job title</th><th className={thCls}>Company</th><th className={thCls}>Created</th><th className={thCls}>Actions</th></tr></thead>
        <tbody className="divide-y divide-stone-100">{rows.map((c) => (
          <tr key={c.id} className="hover:bg-orange-50/60">
            <td className={tdCls}><div className="flex items-center gap-3"><Avatar name={c.name || c.email} size="sm" /><Link href={`/contacts/${c.id}`} className="font-bold text-stone-950 hover:text-brand-700">{c.name || [c.firstName, c.lastName].filter(Boolean).join(" ") || "—"}</Link></div></td>
            <td className={tdCls}>{c.email || "—"}</td><td className={tdCls}>{c.phone || "—"}</td>
            <td className={tdCls}>{c.jobTitle || c.title || "—"}</td>
            <td className={tdCls}>{nameOf(c.company) !== "—" ? nameOf(c.company) : (companies.find((x) => x.id === c.companyId)?.name || "—")}</td>
            <td className={tdCls}>{fmtDate(c.createdAt)}</td>
            <td className={tdCls}><div className="flex flex-wrap gap-1">
              <Link href={`/contacts/${c.id}`} className={`${btnSmall} bg-stone-100 hover:bg-stone-200`}>View</Link>
              <button className={`${btnSmall} bg-stone-100 hover:bg-stone-200`} onClick={() => { setEditing(c); setShowForm(true); }}>Edit</button>
              <button className={`${btnSmall} bg-red-100 text-red-700 hover:bg-red-200`} onClick={() => setDeleting(c)}>Delete</button>
            </div></td></tr>))}</tbody></TableWrap>
        <Pagination page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage} /></>)}
    {showForm && <ContactForm initial={editing} companies={companies} onClose={() => setShowForm(false)} onSaved={() => { setShowForm(false); setNotice(editing ? "Contact updated." : "Contact created."); load(); }} />}
    {deleting && <Confirm title="Delete contact" message={`Delete “${deleting.name || "this contact"}” permanently?`} busy={busy} onCancel={() => setDeleting(null)} onConfirm={doDelete} />}
  </div>);
}
