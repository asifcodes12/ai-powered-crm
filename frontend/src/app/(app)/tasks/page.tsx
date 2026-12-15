"use client";
import { useCallback, useEffect, useState } from "react";
import { api, fetchAll, normalizeList, qs } from "@/lib/api";
import { fmtDate, label, nameOf, TASK_STATUSES } from "@/lib/types";
import { Badge, btnPrimary, btnSecondary, btnSmall, Confirm, Empty, ErrorBox, inputCls, Loading, PageHeader, Pagination, TableWrap, tdCls, thCls } from "@/components/ui";
import TaskForm from "@/components/TaskForm";
const PAGE_SIZE = 10;
type View = "all" | "upcoming" | "overdue";
export default function TasksPage() {
  const [rows, setRows] = useState<any[]>([]); const [total, setTotal] = useState(0); const [page, setPage] = useState(1);
  const [search, setSearch] = useState(""); const [status, setStatus] = useState(""); const [view, setView] = useState<View>("all");
  const [leads, setLeads] = useState<any[]>([]); const [deals, setDeals] = useState<any[]>([]);
  const [contacts, setContacts] = useState<any[]>([]); const [companies, setCompanies] = useState<any[]>([]); const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true); const [error, setError] = useState(""); const [notice, setNotice] = useState("");
  const [showForm, setShowForm] = useState(false); const [editing, setEditing] = useState<any>(null);
  const [deleting, setDeleting] = useState<any>(null); const [busy, setBusy] = useState(false); const [actionBusy, setActionBusy] = useState("");
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const l = normalizeList<any>(await api(`/tasks${qs({ page, pageSize: PAGE_SIZE, search: search || undefined, status: status || undefined, upcoming: view === "upcoming" ? "true" : undefined, overdue: view === "overdue" ? "true" : undefined })}`));
      setRows(l.data); setTotal(l.total);
    } catch (e: any) { setError(e?.message || "Failed to load tasks."); } finally { setLoading(false); }
  }, [page, search, status, view]);
  useEffect(() => { const t = setTimeout(load, search ? 350 : 0); return () => clearTimeout(t); }, [load, search]);
  useEffect(() => { fetchAll("leads").then(setLeads); fetchAll("deals").then(setDeals); fetchAll("contacts").then(setContacts); fetchAll("companies").then(setCompanies); fetchAll("users").then(setUsers); }, []);
  const linked = (t: any) => {
    const parts: string[] = [];
    const find = (list: any[], id: any, nested: any) => nameOf(nested) !== "—" ? nameOf(nested) : list.find((x) => x.id === id)?.name || list.find((x) => x.id === id)?.title;
    const l = find(leads, t.leadId, t.lead); if (l) parts.push(`Lead: ${l}`);
    const d = find(deals, t.dealId, t.deal); if (d) parts.push(`Deal: ${d}`);
    const c = find(contacts, t.contactId, t.contact); if (c) parts.push(`Contact: ${c}`);
    const co = find(companies, t.companyId, t.company); if (co) parts.push(`Company: ${co}`);
    return parts.join(" · ") || "—";
  };
  async function setTaskStatus(t: any, next: string) {
    setActionBusy(t.id + next); setError("");
    try { await api(`/tasks/${t.id}`, { method: "PATCH", body: JSON.stringify({ status: next }) }); setNotice(`Task marked ${label(next).toLowerCase()}.`); load(); }
    catch (e: any) { setError(e?.message || "Could not update task."); } finally { setActionBusy(""); }
  }
  async function doDelete() { if (!deleting) return; setBusy(true);
    try { await api(`/tasks/${deleting.id}`, { method: "DELETE" }); setDeleting(null); setNotice("Task deleted."); load(); }
    catch (e: any) { setError(e?.message || "Delete failed."); } finally { setBusy(false); } }
  const isOverdue = (t: any) => t.status === "PENDING" && t.dueDate && new Date(t.dueDate).getTime() < Date.now();
  return (<div>
    <PageHeader title="Tasks" subtitle="Follow-ups and to-dos for the team."
      action={<button className={btnPrimary} onClick={() => { setEditing(null); setShowForm(true); }}>+ New task</button>} />
    {notice && <p className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">{notice}</p>}
    <div className="mb-4 flex flex-wrap gap-2">
      {(["all", "upcoming", "overdue"] as View[]).map((v) => (
        <button key={v} onClick={() => { setView(v); setPage(1); }}
          className={view === v ? btnPrimary : btnSecondary}>{v === "all" ? "All tasks" : label(v)}</button>
      ))}
    </div>
    <div className="mb-4 grid grid-cols-1 gap-3 rounded-[24px] border border-stone-200/80 bg-white p-4 shadow-card sm:grid-cols-3">
      <input className={inputCls} placeholder="Search tasks…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
      <select className={inputCls} value={status} onChange={(e) => { setStatus(e.target.value); setPage(1); }} aria-label="Filter by status">
        <option value="">All statuses</option>{TASK_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
      </select>
      <button className={btnSecondary} onClick={() => { setSearch(""); setStatus(""); setView("all"); setPage(1); }}>Clear filters</button>
    </div>
    {loading ? <Loading text="Loading tasks…" /> : error && rows.length === 0 ? <ErrorBox message={error} onRetry={load} /> : (<>
      {error && <div className="mb-4"><ErrorBox message={error} /></div>}
      {rows.length === 0 ? <Empty text={view === "overdue" ? "No overdue tasks. Nice work." : view === "upcoming" ? "No upcoming tasks." : "No tasks found. Create your first task."} /> : (<>
        <TableWrap><thead><tr><th className={thCls}>Title</th><th className={thCls}>Due</th><th className={thCls}>Status</th><th className={thCls}>Priority</th><th className={thCls}>Assigned to</th><th className={thCls}>Linked to</th><th className={thCls}>Actions</th></tr></thead>
        <tbody className="divide-y divide-stone-100">{rows.map((t) => (
          <tr key={t.id} className="hover:bg-orange-50/60">
            <td className={tdCls}><span className="font-medium text-stone-900">{t.title}</span>
              {t.description ? <span className="block text-xs text-stone-500">{t.description}</span> : null}</td>
            <td className={tdCls}><span className={isOverdue(t) ? "font-medium text-red-600" : ""}>{fmtDate(t.dueDate)}{isOverdue(t) ? " (overdue)" : ""}</span></td>
            <td className={tdCls}><Badge value={t.status} /></td>
            <td className={tdCls}><Badge value={t.priority} /></td>
            <td className={tdCls}>{nameOf(t.assignedTo || t.owner) !== "—" ? nameOf(t.assignedTo || t.owner) : (users.find((u) => u.id === (t.assignedToId || t.ownerId))?.name || "—")}</td>
            <td className={tdCls}>{linked(t)}</td>
            <td className={tdCls}><div className="flex flex-wrap gap-1">
              {t.status === "PENDING" && <>
                <button className={`${btnSmall} bg-green-100 text-green-800 hover:bg-green-200`} disabled={!!actionBusy} onClick={() => setTaskStatus(t, "COMPLETED")}>Complete</button>
                <button className={`${btnSmall} bg-stone-100 hover:bg-stone-200`} disabled={!!actionBusy} onClick={() => setTaskStatus(t, "CANCELLED")}>Cancel</button>
              </>}
              {t.status !== "PENDING" && (
                <button className={`${btnSmall} bg-stone-100 hover:bg-stone-200`} disabled={!!actionBusy} onClick={() => setTaskStatus(t, "PENDING")}>Reopen</button>)}
              <button className={`${btnSmall} bg-stone-100 hover:bg-stone-200`} onClick={() => { setEditing(t); setShowForm(true); }}>Edit</button>
              <button className={`${btnSmall} bg-red-100 text-red-700 hover:bg-red-200`} onClick={() => setDeleting(t)}>Delete</button>
            </div></td></tr>))}</tbody></TableWrap>
        <Pagination page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage} /></>)}
    </>)}
    {showForm && <TaskForm initial={editing} leads={leads} deals={deals} contacts={contacts} companies={companies} users={users}
      onClose={() => setShowForm(false)} onSaved={() => { setShowForm(false); setNotice(editing ? "Task updated." : "Task created."); load(); }} />}
    {deleting && <Confirm title="Delete task" message={`Delete “${deleting.title}” permanently?`} busy={busy} onCancel={() => setDeleting(null)} onConfirm={doDelete} />}
  </div>);
}
