"use client";
import Link from "next/link";
import { useCallback, useEffect, useState } from "react";
import { api, archiveRecord, fetchAll, normalizeList, qs } from "@/lib/api";
import { fmtDate, LEAD_SOURCES, LEAD_STATUSES, label, nameOf } from "@/lib/types";
import { Avatar, Badge, btnPrimary, btnSecondary, btnSmall, Confirm, Empty, ErrorBox, inputCls, Loading, PageHeader, Pagination, TableWrap, tdCls, thCls } from "@/components/ui";
import LeadForm from "@/components/LeadForm";

const PAGE_SIZE = 10;

export default function LeadsPage() {
  const [rows, setRows] = useState<any[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [search, setSearch] = useState("");
  const [status, setStatus] = useState("");
  const [source, setSource] = useState("");
  const [ownerId, setOwnerId] = useState("");
  const [users, setUsers] = useState<any[]>([]); const [companies, setCompanies] = useState<any[]>([]); const [contacts, setContacts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showForm, setShowForm] = useState(false);
  const [editing, setEditing] = useState<any>(null);
  const [deleting, setDeleting] = useState<any>(null);
  const [archiving, setArchiving] = useState<any>(null);
  const [busy, setBusy] = useState(false);

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const res = await api(`/leads${qs({ page, pageSize: PAGE_SIZE, search: search || undefined, status: status || undefined, source: source || undefined, assignedToId: ownerId || undefined })}`);
      const list = normalizeList<any>(res);
      setRows(list.data); setTotal(list.total);
    } catch (e: any) { setError(e?.message || "Failed to load leads."); }
    finally { setLoading(false); }
  }, [page, search, status, source, ownerId]);

  useEffect(() => { const t = setTimeout(load, search ? 350 : 0); return () => clearTimeout(t); }, [load, search]);
  useEffect(() => { fetchAll("users").then(setUsers); fetchAll("companies").then(setCompanies); fetchAll("contacts").then(setContacts); }, []);

  async function doDelete() {
    if (!deleting) return; setBusy(true);
    try { await api(`/leads/${deleting.id}`, { method: "DELETE" }); setDeleting(null); setNotice("Lead deleted."); load(); }
    catch (e: any) { setError(e?.message || "Delete failed."); }
    finally { setBusy(false); }
  }
  async function doArchive() {
    if (!archiving) return; setBusy(true);
    try { await archiveRecord("leads", archiving.id); setArchiving(null); setNotice("Lead archived."); load(); }
    catch (e: any) { setError(e?.message || "Archive failed."); }
    finally { setBusy(false); }
  }

  const resetPage = (fn: (v: string) => void) => (e: any) => { fn(e.target.value); setPage(1); };

  return (
    <div>
      <PageHeader title="Leads" subtitle="Track prospects from first contact to conversion."
        action={<button className={btnPrimary} onClick={() => { setEditing(null); setShowForm(true); }}>+ New lead</button>} />
      {notice && <p className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">{notice}</p>}

      <div className="mb-4 grid grid-cols-1 gap-3 rounded-[24px] border border-stone-200/80 bg-white p-4 shadow-card sm:grid-cols-2 lg:grid-cols-5">
        <input className={inputCls} placeholder="Search name, email, company…" value={search} onChange={resetPage(setSearch)} />
        <select className={inputCls} value={status} onChange={resetPage(setStatus)} aria-label="Filter by status">
          <option value="">All statuses</option>{LEAD_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
        </select>
        <select className={inputCls} value={source} onChange={resetPage(setSource)} aria-label="Filter by source">
          <option value="">All sources</option>{LEAD_SOURCES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
        </select>
        <select className={inputCls} value={ownerId} onChange={resetPage(setOwnerId)} aria-label="Filter by assignee">
          <option value="">All assignees</option>{users.map((u) => <option key={u.id} value={u.id}>{u.name}</option>)}
        </select>
        <button className={btnSecondary} onClick={() => { setSearch(""); setStatus(""); setSource(""); setOwnerId(""); setPage(1); }}>Clear filters</button>
      </div>

      {loading ? <Loading text="Loading leads…" /> : error ? <ErrorBox message={error} onRetry={load} /> :
        rows.length === 0 ? <Empty text="No leads found. Create your first lead with “New lead”." /> : (
          <>
            <TableWrap>
              <thead><tr>
                <th className={thCls}>Name</th><th className={thCls}>Company</th><th className={thCls}>Status</th>
                <th className={thCls}>Source</th><th className={thCls}>Priority</th><th className={thCls}>Assigned to</th>
                <th className={thCls}>Created</th><th className={thCls}>Actions</th>
              </tr></thead>
              <tbody className="divide-y divide-stone-100">
                {rows.map((l) => (
                  <tr key={l.id} className="hover:bg-orange-50/60">
                    <td className={tdCls}><div className="flex items-center gap-3"><Avatar name={l.name || l.email} size="sm" /><div><Link href={`/leads/${l.id}`} className="font-bold text-stone-950 hover:text-brand-700">{l.name || [l.firstName, l.lastName].filter(Boolean).join(" ") || "—"}</Link>
                      <div className="text-xs text-stone-500">{l.email || ""} {l.archived || l.isArchived ? "· Archived" : ""}</div></div></div></td>
                    <td className={tdCls}>{l.companyName || nameOf(l.company)}</td>
                    <td className={tdCls}><Badge value={l.status} /></td>
                    <td className={tdCls}>{label(l.source)}</td>
                    <td className={tdCls}><Badge value={l.priority} /></td>
                    <td className={tdCls}>{nameOf(l.owner || l.assignedTo) !== "—" ? nameOf(l.owner || l.assignedTo) : (users.find((u) => u.id === (l.ownerId || l.assignedToId))?.name || "—")}</td>
                    <td className={tdCls}>{fmtDate(l.createdAt)}</td>
                    <td className={tdCls}><div className="flex flex-wrap gap-1">
                      <Link href={`/leads/${l.id}`} className={`${btnSmall} bg-stone-100 hover:bg-stone-200`}>View</Link>
                      <button className={`${btnSmall} bg-stone-100 hover:bg-stone-200`} onClick={() => { setEditing(l); setShowForm(true); }}>Edit</button>
                      <button className={`${btnSmall} bg-amber-100 text-amber-800 hover:bg-amber-200`} onClick={() => setArchiving(l)}>Archive</button>
                      <button className={`${btnSmall} bg-red-100 text-red-700 hover:bg-red-200`} onClick={() => setDeleting(l)}>Delete</button>
                    </div></td>
                  </tr>
                ))}
              </tbody>
            </TableWrap>
            <Pagination page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage} />
          </>
        )}

      {showForm && <LeadForm initial={editing} users={users} companies={companies} contacts={contacts} onClose={() => setShowForm(false)}
        onSaved={() => { setShowForm(false); setNotice(editing ? "Lead updated." : "Lead created."); load(); }} />}
      {deleting && <Confirm title="Delete lead" message={`Delete “${deleting.name || "this lead"}” permanently?`} busy={busy}
        onCancel={() => setDeleting(null)} onConfirm={doDelete} />}
      {archiving && <Confirm title="Archive lead" confirmLabel="Archive" message={`Archive “${archiving.name || "this lead"}”? It will be marked archived.`} busy={busy}
        onCancel={() => setArchiving(null)} onConfirm={doArchive} />}
    </div>
  );
}
