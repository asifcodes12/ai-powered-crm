"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, fetchAll, normalizeList, qs, unwrap } from "@/lib/api";
import { fmtDate, fmtMoney, nameOf } from "@/lib/types";
import { Badge, btnSecondary, Confirm, Empty, ErrorBox, Loading, PageHeader } from "@/components/ui";
import ContactForm from "@/components/ContactForm";

export default function ContactDetailPage() {
  const { id } = useParams<{ id: string }>(); const router = useRouter();
  const [contact, setContact] = useState<any>(null); const [deals, setDeals] = useState<any[]>([]);
  const [tasks, setTasks] = useState<any[]>([]); const [companies, setCompanies] = useState<any[]>([]);
  const [loading, setLoading] = useState(true); const [error, setError] = useState(""); const [notice, setNotice] = useState("");
  const [showEdit, setShowEdit] = useState(false); const [confirmDelete, setConfirmDelete] = useState(false); const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const c = unwrap<any>(await api(`/contacts/${id}`)); setContact(c);
      const [d, t] = await Promise.all([
        api(`/deals${qs({ contactId: id, page: 1, pageSize: 50 })}`).then((r) => normalizeList<any>(r).data).catch(() => c.deals || []),
        api(`/tasks${qs({ contactId: id, page: 1, pageSize: 50 })}`).then((r) => normalizeList<any>(r).data).catch(() => c.tasks || []),
      ]);
      setDeals(d.length ? d : (c.deals || [])); setTasks(t.length ? t : (c.tasks || []));
    } catch (e: any) { setError(e?.message || "Failed to load contact."); } finally { setLoading(false); }
  }, [id]);
  useEffect(() => { load(); fetchAll("companies").then(setCompanies); }, [load]);
  async function doDelete() { setBusy(true);
    try { await api(`/contacts/${id}`, { method: "DELETE" }); router.push("/contacts"); }
    catch (e: any) { setError(e?.message || "Delete failed."); setBusy(false); } }
  if (loading) return <Loading text="Loading contact…" />;
  if (error && !contact) return <ErrorBox message={error} onRetry={load} />;
  if (!contact) return <Empty text="Contact not found." />;
  const companyName = nameOf(contact.company) !== "—" ? nameOf(contact.company) : (companies.find((x) => x.id === contact.companyId)?.name || "—");
  const info: [string, string][] = [["Email", contact.email || "—"], ["Phone", contact.phone || "—"],
    ["Job title", contact.jobTitle || contact.title || "—"], ["Company", companyName],
    ["Created", fmtDate(contact.createdAt)], ["Updated", fmtDate(contact.updatedAt)]];
  return (<div>
    <Link href="/contacts" className="inline-flex rounded-full border border-stone-200 bg-white px-3.5 py-1.5 text-sm font-bold text-brand-700 shadow-sm transition hover:border-orange-200 hover:bg-orange-50">← Back to contacts</Link>
    <div className="mt-2"><PageHeader title={contact.name || "Contact"} subtitle={contact.email || undefined} action={<div className="flex gap-2">
      <button className={btnSecondary} onClick={() => setShowEdit(true)}>Edit</button>
      <button className="rounded-full bg-red-600 px-4 py-2 text-sm font-semibold text-white shadow-sm transition hover:bg-red-700" onClick={() => setConfirmDelete(true)}>Delete</button>
    </div>} /></div>
    {notice && <p className="mb-4 rounded-2xl border border-emerald-200 bg-emerald-50 px-4 py-3 text-sm font-medium text-emerald-800">{notice}</p>}
    {error && <div className="mb-4"><ErrorBox message={error} /></div>}
    <div className="grid grid-cols-1 gap-6 lg:grid-cols-3">
      <section className="rounded-[24px] border border-stone-200/80 bg-white p-5 shadow-card">
        <h2 className="mb-3 font-semibold">Details</h2>
        <dl className="space-y-2 text-sm">{info.map(([k, v]) => (
          <div key={k} className="flex justify-between gap-3"><dt className="text-stone-500">{k}</dt><dd className="text-right font-medium">{v}</dd></div>))}</dl>
        {contact.companyId || contact.company?.id ? (
          <Link href={`/companies/${contact.companyId || contact.company.id}`} className="mt-4 inline-flex rounded-full bg-orange-50 px-3.5 py-1.5 text-sm font-bold text-brand-700 transition hover:bg-orange-100">View company →</Link>) : null}
        {contact.notes ? <p className="mt-4 whitespace-pre-wrap rounded-lg bg-stone-50 p-3 text-sm">{contact.notes}</p> : null}
      </section>
      <div className="space-y-6 lg:col-span-2">
        <section className="rounded-[24px] border border-stone-200/80 bg-white p-5 shadow-card">
          <h2 className="mb-3 font-semibold">Related deals</h2>
          {deals.length === 0 ? <p className="text-sm text-stone-500">No deals linked to this contact.</p> : (
            <ul className="divide-y divide-stone-100 text-sm">{deals.map((d) => (
              <li key={d.id} className="flex items-center justify-between py-2">
                <span className="font-medium">{d.title || d.name || "Deal"}</span>
                <span className="flex items-center gap-3">{fmtMoney(d.value ?? d.amount)} <Badge value={d.stage} /></span></li>))}</ul>)}
        </section>
        <section className="rounded-[24px] border border-stone-200/80 bg-white p-5 shadow-card">
          <h2 className="mb-3 font-semibold">Related tasks</h2>
          {tasks.length === 0 ? <p className="text-sm text-stone-500">No tasks linked to this contact.</p> : (
            <ul className="divide-y divide-stone-100 text-sm">{tasks.map((t) => (
              <li key={t.id} className="flex items-center justify-between py-2">
                <span className="font-medium">{t.title || "Task"}<span className="block text-xs font-normal text-stone-500">Due {fmtDate(t.dueDate)}</span></span>
                <Badge value={t.status} /></li>))}</ul>)}
        </section>
      </div>
    </div>
    {showEdit && <ContactForm initial={contact} companies={companies} onClose={() => setShowEdit(false)} onSaved={() => { setShowEdit(false); setNotice("Contact updated."); load(); }} />}
    {confirmDelete && <Confirm title="Delete contact" message="Delete this contact permanently?" busy={busy} onCancel={() => setConfirmDelete(false)} onConfirm={doDelete} />}
  </div>);
}
