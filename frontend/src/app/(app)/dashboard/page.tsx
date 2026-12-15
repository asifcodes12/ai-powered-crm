"use client";
import Link from "next/link";
import { useCallback, useEffect, useMemo, useState } from "react";
import { api, normalizeList, qs, unwrap } from "@/lib/api";
import { DEAL_STAGES, fmtDate, fmtMoney, label } from "@/lib/types";
import { Avatar, Badge, btnPrimary, btnSecondary, cardCls, Empty, ErrorBox, inputCls, Loading } from "@/components/ui";

function num(...vals: any[]): number {
  for (const v of vals) { const n = Number(v); if (v !== undefined && v !== null && !isNaN(n)) return n; }
  return 0;
}
const STATUS_ORDER = ["NEW", "CONTACTED", "QUALIFIED", "CONVERTED", "LOST"];
const STATUS_COLORS: Record<string, string> = { NEW: "#f97316", CONTACTED: "#fb923c", QUALIFIED: "#ea580c", CONVERTED: "#16a34a", LOST: "#292524" };

export default function DashboardPage() {
  const [from, setFrom] = useState(""); const [to, setTo] = useState("");
  const [data, setData] = useState<any>(null); const [deals, setDeals] = useState<any[]>([]); const [tasks, setTasks] = useState<any[]>([]);
  const [loading, setLoading] = useState(true); const [error, setError] = useState("");
  const load = useCallback(async (f = from, t = to) => {
    setLoading(true); setError("");
    try {
      const [dashboardRes, dealsRes, tasksRes] = await Promise.all([
        api(`/dashboard${qs({ from: f || undefined, to: t || undefined })}`),
        api(`/deals${qs({ page: 1, pageSize: 100 })}`).catch(() => ({ data: [] })),
        api(`/tasks${qs({ page: 1, pageSize: 5, status: "PENDING" })}`).catch(() => ({ data: [] })),
      ]);
      setData(unwrap(dashboardRes)); setDeals(normalizeList<any>(dealsRes).data); setTasks(normalizeList<any>(tasksRes).data);
    } catch (e: any) { setError(e?.message || "Failed to load dashboard."); } finally { setLoading(false); }
  }, [from, to]);
  useEffect(() => { load("", ""); /* initial load only */ }, []); // eslint-disable-line

  const d = data || {};
  const totalLeads = num(d.totalLeads); const openDeals = num(d.openDeals?.count);
  const pipelineValue = num(d.openDeals?.pipelineValue); const wonValue = num(d.wonDeals?.value); const wonCount = num(d.wonDeals?.count);
  const pendingTasks = num(d.pendingTasks, d.tasks?.pending); const overdueTasks = num(d.overdueTasks, d.tasks?.overdue);
  const statusRows = STATUS_ORDER.map((status) => ({ status, count: num(d.leadsByStatus?.[status]) }));
  const statusTotal = statusRows.reduce((s, r) => s + r.count, 0);
  const donutBackground = useMemo(() => {
    if (!statusTotal) return "#f5f5f4"; let cursor = 0;
    return `conic-gradient(${statusRows.filter((r) => r.count > 0).map((r) => { const start = cursor; cursor += (r.count / statusTotal) * 100; return `${STATUS_COLORS[r.status]} ${start}% ${cursor}%`; }).join(", ")})`;
  }, [statusRows, statusTotal]);
  const stageRows = DEAL_STAGES.map((stage) => ({ stage, count: num(d.dealsByStage?.[stage]?.count), value: num(d.dealsByStage?.[stage]?.value) }));
  const maxStageValue = Math.max(1, ...stageRows.map((r) => r.value));
  const highlightedStage = stageRows.reduce((best, r) => (r.value > best.value ? r : best), stageRows[0]);
  const snapshotDeals = [...deals].filter((deal) => !(deal.archived || deal.isArchived)).sort((a, b) => num(b.value ?? b.amount) - num(a.value ?? a.amount)).slice(0, 28);
  const maxDealValue = Math.max(1, ...snapshotDeals.map((deal) => num(deal.value ?? deal.amount)));
  const reps: any[] = Array.isArray(d.perRep) ? d.perRep : [];
  const maxRepPipeline = Math.max(1, ...reps.map((r) => num(r.pipelineValue)));
  const metrics = [
    { label: "Total leads", value: String(totalLeads), note: "In selected period" },
    { label: "Open pipeline", value: fmtMoney(pipelineValue), note: `${openDeals} open deal${openDeals === 1 ? "" : "s"}` },
    { label: "Won value", value: fmtMoney(wonValue), note: `${wonCount} won deal${wonCount === 1 ? "" : "s"}` },
    { label: "Pending tasks", value: String(pendingTasks), note: `${overdueTasks} overdue` },
  ];

  return (
    <div id="analytics">
      <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
        <div><h1 className="text-3xl font-extrabold tracking-tight text-stone-950 sm:text-4xl">CRM Overview</h1><p className="mt-2 text-sm text-stone-500">Updated from your live sales data.</p></div>
        <div className="flex flex-wrap items-end gap-2">
          <label className="text-xs font-bold uppercase tracking-wide text-stone-500">From<input type="date" className={`${inputCls} mt-1 w-40`} value={from} onChange={(e) => setFrom(e.target.value)} /></label>
          <label className="text-xs font-bold uppercase tracking-wide text-stone-500">To<input type="date" className={`${inputCls} mt-1 w-40`} value={to} onChange={(e) => setTo(e.target.value)} /></label>
          <button className={btnSecondary} onClick={() => load()} disabled={loading}>Apply filter</button>
          <button className={btnSecondary} onClick={() => { setFrom(""); setTo(""); load("", ""); }} disabled={loading}>Clear</button>
          <Link href="/leads" className={btnPrimary}>+ New Lead</Link>
        </div>
      </div>
      {loading ? <Loading text="Loading dashboard…" /> : error ? <ErrorBox message={error} onRetry={() => load()} /> : (<>
        <div className="mb-5 grid grid-cols-2 gap-3 lg:grid-cols-4">
          {metrics.map((m) => <section key={m.label} className="rounded-[22px] border border-stone-200/80 bg-white px-5 py-4 shadow-card"><p className="text-xs font-bold uppercase tracking-[0.14em] text-stone-500">{m.label}</p><p className="mt-2 text-2xl font-extrabold tracking-tight text-stone-950">{m.value}</p><p className="mt-1 text-xs font-medium text-stone-500">{m.note}</p></section>)}
        </div>
        <div className="grid grid-cols-1 gap-5 xl:grid-cols-12">
          <section className={`${cardCls} xl:col-span-4`}>
            <div className="flex items-start justify-between gap-3"><div><h2 className="font-extrabold tracking-tight text-stone-950">Sales Deal Snapshot</h2><p className="mt-4 text-4xl font-extrabold tracking-tight text-stone-950">{openDeals} <span className="text-sm font-semibold text-stone-500">open deals</span></p></div><Link href="/deals" className="rounded-full bg-orange-50 px-3 py-1.5 text-xs font-bold text-brand-700 hover:bg-orange-100">View deals</Link></div>
            <div className="mt-5 space-y-1.5 text-xs font-medium text-stone-500">
              <p><span className="mr-2 inline-block h-2 w-2 rounded-full bg-brand-600" />Pipeline {fmtMoney(pipelineValue)}</p>
              <p><span className="mr-2 inline-block h-2 w-2 rounded-full bg-stone-400" />Won {fmtMoney(wonValue)}</p>
              <p><span className="mr-2 inline-block h-2 w-2 rounded-full bg-ink" />Overdue tasks {overdueTasks}</p>
            </div>
            {snapshotDeals.length === 0 ? <p className="mt-8 text-sm text-stone-500">No deals yet. Create a deal to see the snapshot.</p> : (
              <div className="mt-7 flex h-32 items-end gap-1" aria-label="Deal values snapshot">
                {snapshotDeals.map((deal) => { const value = num(deal.value ?? deal.amount); const color = deal.stage === "WON" ? "bg-stone-400" : deal.stage === "LOST" ? "bg-ink" : "bg-brand-600"; return <span key={deal.id} title={`${deal.title || "Deal"} · ${fmtMoney(value)} · ${label(deal.stage)}`} className={`min-w-1 flex-1 rounded-t-full ${color}`} style={{ height: `${Math.max(8, (value / maxDealValue) * 100)}%` }} />; })}
              </div>)}
            <p className="mt-3 text-xs text-stone-400">Each bar is one current deal, sized by value.</p>
          </section>

          <section className={`${cardCls} xl:col-span-3`}>
            <div className="flex items-start justify-between gap-3"><h2 className="font-extrabold tracking-tight text-stone-950">Leads by Status</h2><Link href="/leads" className="rounded-full bg-orange-50 px-3 py-1.5 text-xs font-bold text-brand-700 hover:bg-orange-100">View leads</Link></div>
            <div className="mx-auto mt-7 flex h-44 w-44 items-center justify-center rounded-full" style={{ background: donutBackground }}><div className="flex h-28 w-28 flex-col items-center justify-center rounded-full bg-white text-center shadow-inner"><span className="text-3xl font-extrabold text-stone-950">{statusTotal}</span><span className="text-xs font-semibold text-stone-500">Total leads</span></div></div>
            <ul className="mt-6 space-y-2 text-sm">{statusRows.map((r) => <li key={r.status} className="flex items-center justify-between gap-3"><span className="flex items-center gap-2 text-stone-600"><span className="h-2.5 w-2.5 rounded-full" style={{ background: STATUS_COLORS[r.status] }} />{label(r.status)}</span><span className="font-bold text-stone-950">{r.count}</span></li>)}</ul>
          </section>

          <section className={`${cardCls} xl:col-span-5 xl:row-span-2`}>
            <div className="flex items-start justify-between gap-3"><div><h2 className="font-extrabold tracking-tight text-stone-950">Pipeline by Representative</h2><p className="mt-1 text-sm text-stone-500">Open pipeline, won value and workload by team member.</p></div><Link href="/tasks" className="rounded-full bg-orange-50 px-3 py-1.5 text-xs font-bold text-brand-700 hover:bg-orange-100">View tasks</Link></div>
            {reps.length === 0 ? <div className="mt-6"><Empty text="No representative data for this period." /></div> : (
              <div className="mt-6 space-y-5">{reps.map((rep) => (
                <div key={rep.userId || rep.email || rep.name} className="rounded-[20px] bg-stone-50 p-4">
                  <div className="flex flex-wrap items-center justify-between gap-3"><div className="flex items-center gap-3"><Avatar name={rep.name} /><div><p className="font-bold text-stone-950">{rep.name}</p><p className="text-xs text-stone-500">{rep.email}</p></div></div><div className="text-right"><p className="font-extrabold text-stone-950">{fmtMoney(num(rep.pipelineValue))}</p><p className="text-xs text-stone-500">open pipeline</p></div></div>
                  <div className="mt-4 h-2.5 overflow-hidden rounded-full bg-orange-100"><div className="h-full rounded-full bg-brand-600" style={{ width: `${Math.max(num(rep.pipelineValue) ? 6 : 0, (num(rep.pipelineValue) / maxRepPipeline) * 100)}%` }} /></div>
                  <div className="mt-4 grid grid-cols-2 gap-3 text-sm sm:grid-cols-4">
                    <p><span className="block text-xs text-stone-500">Leads</span><strong>{num(rep.totalLeads)}</strong></p>
                    <p><span className="block text-xs text-stone-500">Open deals</span><strong>{num(rep.openDeals)}</strong></p>
                    <p><span className="block text-xs text-stone-500">Won</span><strong>{fmtMoney(num(rep.wonValue))}</strong></p>
                    <p><span className="block text-xs text-stone-500">Tasks</span><strong>{num(rep.pendingTasks)} pending</strong></p>
                  </div>
                </div>))}
              </div>)}
            <div className="mt-6 grid grid-cols-3 gap-3 rounded-[20px] bg-orange-50 p-4 text-center">
              <p><span className="block text-lg font-extrabold text-stone-950">{fmtMoney(pipelineValue)}</span><span className="text-xs font-semibold text-stone-500">Pipeline</span></p>
              <p><span className="block text-lg font-extrabold text-stone-950">{fmtMoney(wonValue)}</span><span className="text-xs font-semibold text-stone-500">Won</span></p>
              <p><span className="block text-lg font-extrabold text-stone-950">{pendingTasks}</span><span className="text-xs font-semibold text-stone-500">Pending tasks</span></p>
            </div>
            <h3 className="mt-7 font-extrabold tracking-tight text-stone-950">Recent pending tasks</h3>
            {tasks.length === 0 ? <p className="mt-3 text-sm text-stone-500">No pending tasks.</p> : (
              <ul className="mt-3 divide-y divide-stone-100">{tasks.map((task) => <li key={task.id} className="flex flex-wrap items-center justify-between gap-3 py-3"><div><p className="text-sm font-bold text-stone-900">{task.title}</p><p className="text-xs text-stone-500">Due {fmtDate(task.dueDate)}</p></div><Badge value={task.priority || task.status} /></li>)}</ul>)}
          </section>

          <section className={`${cardCls} xl:col-span-7`}>
            <div className="flex flex-wrap items-start justify-between gap-3">
              <div><h2 className="font-extrabold tracking-tight text-stone-950">Revenue Performance</h2><p className="mt-1 text-sm text-stone-500">Deal value by pipeline stage, from current records.</p><p className="mt-4 text-3xl font-extrabold tracking-tight text-stone-950">{fmtMoney(pipelineValue + wonValue)}</p><p className="text-xs font-medium text-stone-500">Open pipeline + won value</p></div>
              <div className="flex rounded-full bg-orange-50 p-1 text-xs font-bold text-stone-500"><span className="rounded-full bg-brand-600 px-3 py-1.5 text-white">By stage</span><span className="px-3 py-1.5">Current</span></div>
            </div>
            <div className="mt-8 grid grid-cols-3 items-end gap-3 sm:grid-cols-6 sm:gap-4" aria-label="Deal value by stage">
              {stageRows.map((r) => { const highlighted = r.stage === highlightedStage?.stage && r.value > 0; return (
                <div key={r.stage} className="flex min-w-0 flex-col items-center">
                  <span className={`mb-2 rounded-full px-2 py-1 text-[11px] font-bold ${highlighted ? "bg-brand-600 text-white" : "bg-orange-50 text-brand-700"}`}>{fmtMoney(r.value)}</span>
                  <div className="flex h-44 w-full items-end justify-center"><div title={`${label(r.stage)} · ${r.count} deal${r.count === 1 ? "" : "s"} · ${fmtMoney(r.value)}`} className={`w-full max-w-16 rounded-t-[18px] ${highlighted ? "bg-gradient-to-t from-brand-700 to-brand-500" : "bg-orange-100"}`} style={{ height: `${Math.max(10, (r.value / maxStageValue) * 100)}%` }} /></div>
                  <p className="mt-3 text-center text-xs font-semibold leading-tight text-stone-600">{label(r.stage)}</p><p className="text-[11px] text-stone-400">{r.count} deal{r.count === 1 ? "" : "s"}</p>
                </div>); })}
            </div>
          </section>

          <section className="relative overflow-hidden rounded-[24px] bg-gradient-to-br from-brand-500 via-brand-600 to-brand-800 p-6 text-white shadow-card xl:col-span-5">
            <div className="absolute -right-10 -top-10 h-40 w-40 rounded-full bg-white/15 blur-2xl" />
            <div className="relative flex h-full flex-col justify-between gap-8">
              <div><p className="text-xs font-bold uppercase tracking-[0.2em] text-orange-100">AI assistant</p><h2 className="mt-3 max-w-sm text-2xl font-extrabold leading-tight tracking-tight">Lead summaries and email drafts, ready when you are.</h2><p className="mt-3 max-w-md text-sm leading-6 text-orange-50">Open a lead to generate an AI summary or an editable sales email draft. Nothing is sent automatically.</p></div>
              <Link href="/leads" className="inline-flex w-fit rounded-full bg-white px-5 py-2.5 text-sm font-bold text-brand-700 shadow-sm transition hover:bg-orange-50">Open leads</Link>
            </div>
          </section>
        </div>
      </>)}
    </div>
  );
}
