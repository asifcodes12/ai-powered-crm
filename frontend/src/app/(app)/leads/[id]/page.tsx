"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, archiveRecord, fetchAll, normalizeList, qs, unwrap } from "@/lib/api";
import { ACTIVITY_TYPES, fmtDate, fmtMoney, label, nameOf } from "@/lib/types";
import { Badge, btnPrimary, btnSecondary, Confirm, Empty, ErrorBox, Field, inputCls, Loading, PageHeader } from "@/components/ui";
import LeadForm from "@/components/LeadForm";

async function tryAi(paths: string[]): Promise<any> {
  let last: any = null;
  for (const p of paths) {
    try { return unwrap(await api(p, { method: "POST", body: JSON.stringify({}) })); }
    catch (e: any) { last = e; if (e?.status !== 404 && e?.status !== 405) throw e; }
  }
  throw last || new Error("AI endpoint not available.");
}

export default function LeadDetailPage() {
  const { id } = useParams<{ id: string }>();
  const router = useRouter();
  const [lead, setLead] = useState<any>(null);
  const [deals, setDeals] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]);
  const [activities, setActivities] = useState<any[]>([]);
  const [users, setUsers] = useState<any[]>([]); const [companies, setCompanies] = useState<any[]>([]); const [contacts, setContacts] = useState<any[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [notice, setNotice] = useState("");
  const [showEdit, setShowEdit] = useState(false);
  const [confirm, setConfirm] = useState<"" | "delete" | "archive">("");
  const [busy, setBusy] = useState(false);

  const [actType, setActType] = useState("NOTE");
  const [actTitle, setActTitle] = useState("");
  const [actDesc, setActDesc] = useState("");
  const [actError, setActError] = useState("");
  const [actBusy, setActBusy] = useState(false);

  const [summary, setSummary] = useState("");
  const [summaryBusy, setSummaryBusy] = useState(false);
  const [summaryError, setSummaryError] = useState("");
  const [draftSubject, setDraftSubject] = useState("");
  const [draftBody, setDraftBody] = useState("");
  const [draftBusy, setDraftBusy] = useState(false);
  const [draftError, setDraftError] = useState("");
  const [copied, setCopied] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const l = unwrap<any>(await api(`/leads/${id}`));
      setLead(l);
      setSummary(l.aiSummary || l.summary || "");
      const [d, t, a] = await Promise.all([
        api(`/deals${qs({ leadId: id, page: 1, pageSize: 50 })}`).then((r) => normalizeList<any>(r).data).catch(() => l.deals || []),
        api(`/tasks${qs({ leadId: id, page: 1, pageSize: 50 })}`).then((r) => normalizeList<any>(r).data).catch(() => l.tasks || []),
        api(`/activities${qs({ leadId: id, page: 1, pageSize: 50 })}`).then((r) => normalizeList<any>(r).data).catch(() => l.activities || []),
      ]);
      setDeals(d.length ? d : (l.deals || []));
      setTasks(t.length ? t : (l.tasks || []));
      setActivities(a.length ? a : (l.activities || []));
    } catch (e: any) { setError(e?.message || "Failed to load lead."); }
    finally { setLoading(false); }
  }, [id]);

  useEffect(() => { load(); fetchAll("users").then(setUsers); fetchAll("companies").then(setCompanies); fetchAll("contacts").then(setContacts); }, [load]);

  async function addActivity(e: React.FormEvent) {
    e.preventDefault();
    if (!actDesc.trim()) { setActError("Description is required."); return; }
    setActBusy(true); setActError("");
    try {
      await api("/activities", { method: "POST", body: JSON.stringify({ type: actType, title: actTitle.trim() || label(actType), description: actDesc.trim(), leadId: id }) });
      setActTitle(""); setActDesc(""); setNotice("Activity added."); load();
    } catch (err: any) { setActError(err?.message || "Could not add activity."); }
    finally { setActBusy(false); }
  }

  async function generateSummary() {
    setSummaryBusy(true); setSummaryError("");
    try {
      const res = await tryAi([`/ai/leads/${id}/summary`]);
      const text = typeof res === "string" ? res : (res?.summary || res?.aiSummary || res?.text || res?.content || "");
      if (!text) throw new Error("AI returned an empty summary.");
      setSummary(text);
    } catch (e: any) { setSummaryError(e?.message || "Could not generate summary."); }
    finally { setSummaryBusy(false); }
  }

  async function generateDraft() {
    setDraftBusy(true); setDraftError(""); setCopied("");
    try {
      const res = await tryAi([`/ai/leads/${id}/email-draft`]);
      const subject = res?.subject || res?.draft?.subject || "";
      const body = res?.body || res?.draft?.body || res?.email || res?.text || (typeof res === "string" ? res : "");
      if (!subject && !body) throw new Error("AI returned an empty draft.");
      setDraftSubject(subject); setDraftBody(body);
    } catch (e: any) { setDraftError(e?.message || "Could not generate email draft."); }
    finally { setDraftBusy(false); }
  }

  async function copyDraft() {
    const text = `Subject: ${draftSubject}\n\n${draftBody}`;
    try { await navigator.clipboard.writeText(text); setCopied("Copied to clipboard."); }
    catch { setCopied("Copy failed — select the text and copy manually."); }
  }

  async function doConfirm() {
    setBusy(true);
    try {
      if (confirm === "delete") { await api(`/leads/${id}`, { method: "DELETE" }); router.push("/leads"); return; }
      await archiveRecord("leads", id); setConfirm(""); setNotice("Lead archived."); load();
    } catch (e: any) { setError(e?.message || "Action failed."); }
    finally { setBusy(false); }
  }

  if (loading) return <Loading text="Loading lead…" />;
  if (error && !lead) return <ErrorBox message={error} onRetry={load} />;
  if (!lead) return <Empty text="Lead not found." />;

  const info: [string, string][] = [
    ["Email", lead.email || "—"], ["Phone", lead.phone || "—"],
    ["Company", lead.companyName || nameOf(lead.company)],
    ["Source", label(lead.source)], ["Priority", label(lead.priority)],
    ["Assigned to", nameOf(lead.owner || lead.assignedTo) !== "—" ? nameOf(lead.owner || lead.assignedTo) : (users.find((u) => u.id === (lead.ownerId || lead.assignedToId))?.name || "—")],
    ["Created", fmtDate(lead.createdAt)], ["Updated", fmtDate(lead.updatedAt)],
    ["Archived", lead.archived || lead.isArchived ? "Yes" : "No"],
  ];

  return (
    <div>
      <Link href="/leads" className="inline-flex rounded-full border border-stone-200 bg-white px-3.5 py-1.5 text-sm font-bold text-brand-700 shadow-sm transition hover:border-orange-200 hover:bg-orange-50">← Back to leads</Link>
      <div className="mt-2">
        <PageHeader title={lead.name || "Lead"} subtitle={lead.email || undefined}
          action={<div className="flex flex-wrap gap-2">
            <button className={btnSecondary} onClick={() => setShowEdit(true)}>Edit</button>
            <button className={btnSecondary} onClick={() => setConfirm("archive")}>Archive</button>
            <button className="rounded-full bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700" onClick={() => setConfirm("delete")}>Delete</button>
          </div>} />
      </div>
      {notice && <p className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">{notice}</p>}
      {error && <div className="mb-4"><ErrorBox message={error} /></div>}

      <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
        <section className="rounded-[24px] border border-stone-200/80 bg-white p-5 shadow-card">
          <div className="mb-3 flex items-center gap-2"><h2 className="font-semibold">Details</h2><Badge value={lead.status} /></div>
          <dl className="space-y-2 text-sm">
            {info.map(([k, v]) => <div key={k} className="flex justify-between gap-3"><dt className="text-stone-500">{k}</dt><dd className="text-right font-medium text-stone-800">{v}</dd></div>)}
          </dl>
          {lead.notes || lead.description ? <p className="mt-4 whitespace-pre-wrap rounded-lg bg-stone-50 p-3 text-sm text-stone-700">{lead.notes || lead.description}</p> : null}
        </section>

        <div className="space-y-6 lg:col-span-2">
          <section className="rounded-[24px] border border-stone-200/80 bg-white p-5 shadow-card">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-semibold">AI summary</h2>
              <button className={btnPrimary} onClick={generateSummary} disabled={summaryBusy}>
                {summaryBusy ? "Generating…" : summary ? "Regenerate summary" : "Generate summary"}
              </button>
            </div>
            {summaryError && <p className="mt-3 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{summaryError}</p>}
            {summary ? <p className="mt-3 whitespace-pre-wrap text-sm leading-relaxed text-stone-700">{summary}</p>
              : <p className="mt-3 text-sm text-stone-500">No summary yet. Generate one to get a quick AI overview of this lead.</p>}
          </section>

          <section className="rounded-[24px] border border-stone-200/80 bg-white p-5 shadow-card">
            <div className="flex items-center justify-between gap-3">
              <h2 className="font-semibold">AI email draft</h2>
              <button className={btnPrimary} onClick={generateDraft} disabled={draftBusy}>
                {draftBusy ? "Generating…" : draftBody ? "Regenerate draft" : "Generate draft"}
              </button>
            </div>
            <p className="mt-1 text-sm text-stone-500">Draft only — review and edit it, then copy it into your email client. Nothing is sent from here.</p>
            {draftError && <p className="mt-3 rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{draftError}</p>}
            {(draftSubject || draftBody) && (
              <div className="mt-4 space-y-3">
                <Field label="Subject"><input className={inputCls} value={draftSubject} onChange={(e) => setDraftSubject(e.target.value)} /></Field>
                <Field label="Body"><textarea className={inputCls} rows={8} value={draftBody} onChange={(e) => setDraftBody(e.target.value)} /></Field>
                <div className="flex items-center gap-3">
                  <button className={btnSecondary} onClick={copyDraft}>Copy draft</button>
                  {copied && <span className="text-sm text-green-700">{copied}</span>}
                </div>
              </div>
            )}
          </section>

          <section className="rounded-[24px] border border-stone-200/80 bg-white p-5 shadow-card">
            <h2 className="mb-3 font-semibold">Related deals</h2>
            {deals.length === 0 ? <p className="text-sm text-stone-500">No deals linked to this lead.</p> : (
              <ul className="divide-y divide-stone-100 text-sm">
                {deals.map((d) => <li key={d.id} className="flex items-center justify-between py-2">
                  <span className="font-medium">{d.title || d.name || "Deal"}</span>
                  <span className="flex items-center gap-3">{fmtMoney(d.value ?? d.amount)} <Badge value={d.stage} /></span></li>)}
              </ul>
            )}
            <h2 className="mb-3 mt-6 font-semibold">Related tasks</h2>
            {tasks.length === 0 ? <p className="text-sm text-stone-500">No tasks linked to this lead.</p> : (
              <ul className="divide-y divide-stone-100 text-sm">
                {tasks.map((t) => <li key={t.id} className="flex items-center justify-between py-2">
                  <span className="font-medium">{t.title || "Task"}<span className="block text-xs font-normal text-stone-500">Due {fmtDate(t.dueDate)}</span></span>
                  <Badge value={t.status} /></li>)}
              </ul>
            )}
          </section>

          <section className="rounded-[24px] border border-stone-200/80 bg-white p-5 shadow-card">
            <h2 className="mb-3 font-semibold">Activities</h2>
            {activities.length === 0 ? <p className="mb-4 text-sm text-stone-500">No activities yet.</p> : (
              <ul className="mb-5 space-y-3 text-sm">
                {activities.map((a) => (
                  <li key={a.id} className="rounded-lg bg-stone-50 p-3">
                    <div className="flex items-center justify-between gap-2"><span className="font-medium">{a.title || a.subject || label(a.type)}</span><Badge value={a.type} /></div>
                    {a.description || a.notes ? <p className="mt-1 whitespace-pre-wrap text-stone-600">{a.description || a.notes}</p> : null}
                    <p className="mt-1 text-xs text-stone-400">{fmtDate(a.createdAt)}{a.user?.name || a.createdBy?.name ? ` · ${a.user?.name || a.createdBy?.name}` : ""}</p>
                  </li>
                ))}
              </ul>
            )}
            <form onSubmit={addActivity} className="space-y-3 border-t border-stone-100 pt-4" noValidate>
              <h3 className="text-sm font-semibold">Add activity</h3>
              <div className="grid grid-cols-1 gap-3 sm:grid-cols-3">
                <Field label="Type"><select className={inputCls} value={actType} onChange={(e) => setActType(e.target.value)}>
                  {ACTIVITY_TYPES.map((t) => <option key={t} value={t}>{label(t)}</option>)}</select></Field>
                <div className="sm:col-span-2"><Field label="Title"><input className={inputCls} value={actTitle} onChange={(e) => setActTitle(e.target.value)} placeholder="e.g. Called the lead" /></Field></div>
              </div>
              <Field label="Description *"><textarea className={inputCls} rows={3} value={actDesc} onChange={(e) => setActDesc(e.target.value)} /></Field>
              {actError && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{actError}</p>}
              <button className={btnPrimary} disabled={actBusy}>{actBusy ? "Adding…" : "Add activity"}</button>
            </form>
          </section>
        </div>
      </div>

      {showEdit && <LeadForm initial={lead} users={users} companies={companies} contacts={contacts} onClose={() => setShowEdit(false)}
        onSaved={() => { setShowEdit(false); setNotice("Lead updated."); load(); }} />}
      {confirm && <Confirm title={confirm === "delete" ? "Delete lead" : "Archive lead"}
        confirmLabel={confirm === "delete" ? "Delete" : "Archive"}
        message={confirm === "delete" ? "Delete this lead permanently?" : "Archive this lead?"}
        busy={busy} onCancel={() => setConfirm("")} onConfirm={doConfirm} />}
    </div>
  );
}
