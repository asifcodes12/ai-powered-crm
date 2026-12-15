"use client";
import { useCallback, useEffect, useState } from "react";
import { api, archiveRecord, fetchAll, normalizeList, qs, unwrap } from "@/lib/api";
import { DEAL_STAGES, fmtDate, fmtMoney, label, nameOf } from "@/lib/types";
import { Avatar, Badge, btnPrimary, btnSecondary, btnSmall, Confirm, Empty, ErrorBox, inputCls, Loading, Modal, PageHeader, Pagination } from "@/components/ui";
import DealForm from "@/components/DealForm";
const PAGE_SIZE = 100;
export default function DealsPage() {
  const [rows, setRows] = useState<any[]>([]); const [total, setTotal] = useState(0); const [page, setPage] = useState(1);
  const [search, setSearch] = useState(""); const [stage, setStage] = useState("");
  const [leads, setLeads] = useState<any[]>([]); const [companies, setCompanies] = useState<any[]>([]);
  const [contacts, setContacts] = useState<any[]>([]); const [users, setUsers] = useState<any[]>([]);
  const [loading, setLoading] = useState(true); const [error, setError] = useState(""); const [notice, setNotice] = useState("");
  const [showForm, setShowForm] = useState(false); const [editing, setEditing] = useState<any>(null);
  const [deleting, setDeleting] = useState<any>(null); const [archiving, setArchiving] = useState<any>(null);
  const [busy, setBusy] = useState(false); const [stageBusy, setStageBusy] = useState("");
  const [historyDeal, setHistoryDeal] = useState<any>(null); const [history, setHistory] = useState<any[]>([]);
  const [historyLoading, setHistoryLoading] = useState(false); const [historyError, setHistoryError] = useState("");
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try { const l = normalizeList<any>(await api(`/deals${qs({ page, pageSize: PAGE_SIZE, search: search || undefined, stage: stage || undefined })}`)); setRows(l.data); setTotal(l.total); }
    catch (e: any) { setError(e?.message || "Failed to load deals."); } finally { setLoading(false); }
  }, [page, search, stage]);
  useEffect(() => { const t = setTimeout(load, search ? 350 : 0); return () => clearTimeout(t); }, [load, search]);
  useEffect(() => { fetchAll("leads").then(setLeads); fetchAll("companies").then(setCompanies); fetchAll("contacts").then(setContacts); fetchAll("users").then(setUsers); }, []);
  const nameFrom = (list: any[], id: any, nested: any) => nameOf(nested) !== "—" ? nameOf(nested) : (list.find((x) => x.id === id)?.name || list.find((x) => x.id === id)?.title || "—");
  async function changeStage(deal: any, next: string) {
    setStageBusy(deal.id); setError("");
    try { await api(`/deals/${deal.id}`, { method: "PATCH", body: JSON.stringify({ stage: next }) }); setNotice(`Deal moved to ${label(next)}.`); load(); }
    catch (e: any) { setError(e?.message || "Could not change stage."); } finally { setStageBusy(""); }
  }
  async function openHistory(deal: any) {
    setHistoryDeal(deal); setHistory([]); setHistoryError(""); setHistoryLoading(true);
    try { const detail = unwrap<any>(await api(`/deals/${deal.id}`)); setHistoryDeal(detail); setHistory(Array.isArray(detail?.stageHistory) ? detail.stageHistory : []); }
    catch (e: any) { setHistoryError(e?.message || "Could not load stage history."); } finally { setHistoryLoading(false); }
  }
  async function doDelete() { if (!deleting) return; setBusy(true);
    try { await api(`/deals/${deleting.id}`, { method: "DELETE" }); setDeleting(null); setNotice("Deal deleted."); load(); }
    catch (e: any) { setError(e?.message || "Delete failed."); } finally { setBusy(false); } }
  async function doArchive() { if (!archiving) return; setBusy(true);
    try { await archiveRecord("deals", archiving.id); setArchiving(null); setNotice("Deal archived."); load(); }
    catch (e: any) { setError(e?.message || "Archive failed."); } finally { setBusy(false); } }
  return (<div>
    <PageHeader title="Deals" subtitle="Your sales pipeline, stage by stage. Use the stage menu on any card to move a deal."
      action={<button className={btnPrimary} onClick={() => { setEditing(null); setShowForm(true); }}>+ New deal</button>} />
    {notice && <p className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">{notice}</p>}
    <div className="mb-5 grid grid-cols-1 gap-3 rounded-[24px] border border-stone-200/80 bg-white p-4 shadow-card sm:grid-cols-3">
      <input className={inputCls} placeholder="Search deals…" value={search} onChange={(e) => { setSearch(e.target.value); setPage(1); }} />
      <select className={inputCls} value={stage} onChange={(e) => { setStage(e.target.value); setPage(1); }} aria-label="Filter by stage">
        <option value="">All stages</option>{DEAL_STAGES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
      </select>
      <button className={btnSecondary} onClick={() => { setSearch(""); setStage(""); setPage(1); }}>Clear filters</button>
    </div>
    {loading ? <Loading text="Loading deals…" /> : error && rows.length === 0 ? <ErrorBox message={error} onRetry={load} /> : (<>
      {error && <div className="mb-4"><ErrorBox message={error} /></div>}
      {rows.length === 0 ? <Empty text="No deals found. Create your first deal." /> : (<>
        <div className="crm-scroll -mx-1 overflow-x-auto px-1 pb-3">
          <div className="grid min-w-[1180px] grid-cols-6 gap-4">
            {DEAL_STAGES.map((stageName) => {
              const columnDeals = rows.filter((d) => (d.stage || "NEW_OPPORTUNITY") === stageName);
              const columnTotal = columnDeals.reduce((sum, d) => sum + Number(d.value ?? d.amount ?? 0), 0);
              return (
                <section key={stageName} className="rounded-[24px] border border-stone-200/80 bg-stone-50/80 p-3">
                  <header className="px-1 pb-3">
                    <div className="flex items-center justify-between gap-2">
                      <h2 className="text-sm font-extrabold tracking-tight text-stone-950">{label(stageName)}</h2>
                      <span className="rounded-full bg-white px-2 py-0.5 text-xs font-bold text-stone-500 shadow-sm">{columnDeals.length}</span>
                    </div>
                    <p className="mt-1 text-xs font-semibold text-brand-700">{fmtMoney(columnTotal)}</p>
                  </header>
                  <div className="space-y-3">
                    {columnDeals.length === 0 ? (
                      <p className="rounded-2xl border border-dashed border-stone-200 bg-white/70 px-3 py-6 text-center text-xs font-medium text-stone-400">No deals</p>
                    ) : columnDeals.map((d) => {
                      const companyName = nameFrom(companies, d.companyId, d.company);
                      const ownerName = nameFrom(users, d.ownerId || d.assignedToId, d.owner || d.assignedTo);
                      return (
                        <article key={d.id} className="rounded-[20px] border border-stone-200/80 bg-white p-4 shadow-card transition hover:-translate-y-0.5 hover:shadow-lift">
                          <div className="flex items-start gap-3">
                            <span className="flex h-10 w-10 shrink-0 items-center justify-center rounded-2xl bg-orange-100 text-xs font-black uppercase text-brand-700">
                              {(companyName || d.title || "D").slice(0, 2)}
                            </span>
                            <div className="min-w-0">
                              <button className="text-left text-sm font-extrabold leading-snug text-stone-950 hover:text-brand-700" onClick={() => openHistory(d)}>{d.title || d.name || "—"}</button>
                              <p className="mt-1 truncate text-xs text-stone-500">{companyName}</p>
                              {d.archived || d.isArchived ? <p className="mt-1 text-xs font-semibold text-stone-400">Archived</p> : null}
                            </div>
                          </div>
                          <div className="mt-4 flex items-end justify-between gap-2">
                            <p className="text-lg font-extrabold tracking-tight text-stone-950">{fmtMoney(d.value ?? d.amount)}</p>
                            <Badge value={d.stage} />
                          </div>
                          <dl className="mt-3 space-y-1.5 text-xs text-stone-500">
                            <div className="flex justify-between gap-2"><dt>Lead</dt><dd className="truncate text-right font-semibold text-stone-700">{nameFrom(leads, d.leadId, d.lead)}</dd></div>
                            <div className="flex justify-between gap-2"><dt>Contact</dt><dd className="truncate text-right font-semibold text-stone-700">{nameFrom(contacts, d.contactId, d.contact)}</dd></div>
                            <div className="flex justify-between gap-2"><dt>Close</dt><dd className="text-right font-semibold text-stone-700">{fmtDate(d.expectedCloseDate || d.closeDate)}</dd></div>
                          </dl>
                          <div className="mt-4 flex items-center gap-2 border-t border-stone-100 pt-3">
                            <Avatar name={ownerName} size="sm" />
                            <span className="min-w-0 flex-1 truncate text-xs font-bold text-stone-700">{ownerName}</span>
                          </div>
                          <label className="mt-3 block text-[11px] font-bold uppercase tracking-wide text-stone-400">
                            Move to stage
                            <select className="mt-1 block w-full rounded-full border border-stone-200 bg-white px-3 py-2 text-xs font-semibold normal-case tracking-normal text-stone-700 outline-none focus:border-brand-500 focus:ring-4 focus:ring-orange-100" value={d.stage || "NEW_OPPORTUNITY"}
                              disabled={stageBusy === d.id} onChange={(e) => changeStage(d, e.target.value)} aria-label="Change stage">
                              {DEAL_STAGES.map((s) => <option key={s} value={s}>{label(s)}</option>)}
                            </select>
                          </label>
                          <div className="mt-3 flex flex-wrap gap-1">
                            <button className={`${btnSmall} bg-orange-100 text-brand-700 hover:bg-orange-200`} onClick={() => openHistory(d)}>History</button>
                            <button className={`${btnSmall} bg-stone-100 hover:bg-stone-200`} onClick={() => { setEditing(d); setShowForm(true); }}>Edit</button>
                            <button className={`${btnSmall} bg-amber-100 text-amber-800 hover:bg-amber-200`} onClick={() => setArchiving(d)}>Archive</button>
                            <button className={`${btnSmall} bg-red-100 text-red-700 hover:bg-red-200`} onClick={() => setDeleting(d)}>Delete</button>
                          </div>
                        </article>
                      );
                    })}
                  </div>
                </section>
              );
            })}
          </div>
        </div>
        {total > PAGE_SIZE && <Pagination page={page} pageSize={PAGE_SIZE} total={total} onPage={setPage} />}
      </>)}
    </>)}
    {showForm && <DealForm initial={editing} leads={leads} companies={companies} contacts={contacts} users={users}
      onClose={() => setShowForm(false)} onSaved={() => { setShowForm(false); setNotice(editing ? "Deal updated." : "Deal created."); load(); }} />}
    {historyDeal && <Modal title={`Stage history — ${historyDeal.title || historyDeal.name || "Deal"}`} onClose={() => setHistoryDeal(null)}>
      {historyLoading ? <Loading text="Loading stage history…" /> : historyError ? <ErrorBox message={historyError} onRetry={() => openHistory(historyDeal)} /> :
        history.length === 0 ? <Empty text="No stage history recorded for this deal yet." /> : (
        <ol className="space-y-3">{history.map((h: any, i: number) => (
          <li key={h.id || i} className="flex gap-3">
            <div className="flex flex-col items-center"><span className="mt-1 h-2.5 w-2.5 rounded-full bg-brand-600" />{i < history.length - 1 && <span className="w-px flex-1 bg-stone-200" />}</div>
            <div className="pb-1">
              <p className="text-sm text-stone-800">{h.fromStage ? <>{label(h.fromStage)} <span className="text-stone-400">→</span> <span className="font-semibold">{label(h.toStage)}</span></> : <>Deal created in <span className="font-semibold">{label(h.toStage)}</span></>}</p>
              <p className="text-xs text-stone-500">{fmtDate(h.createdAt)}{h.changedBy?.name ? ` · by ${h.changedBy.name}` : ""}</p>
            </div>
          </li>))}</ol>)}
      <div className="mt-5 flex justify-end"><button className={btnSecondary} onClick={() => setHistoryDeal(null)}>Close</button></div>
    </Modal>}
    {deleting && <Confirm title="Delete deal" message={`Delete “${deleting.title || deleting.name || "this deal"}” permanently?`} busy={busy} onCancel={() => setDeleting(null)} onConfirm={doDelete} />}
    {archiving && <Confirm title="Archive deal" confirmLabel="Archive" message={`Archive “${archiving.title || archiving.name || "this deal"}”?`} busy={busy} onCancel={() => setArchiving(null)} onConfirm={doArchive} />}
  </div>);
}
