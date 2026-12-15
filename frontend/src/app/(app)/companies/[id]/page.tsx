"use client";
import Link from "next/link";
import { useParams, useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import { api, normalizeList, qs, unwrap } from "@/lib/api";
import { fmtDate, fmtMoney } from "@/lib/types";
import { Badge, btnSecondary, Confirm, Empty, ErrorBox, Loading, PageHeader } from "@/components/ui";
import CompanyForm from "@/components/CompanyForm";

export default function CompanyDetailPage() {
  const { id } = useParams<{ id: string }>(); const router = useRouter();
  const [company, setCompany] = useState<any>(null); const [contacts, setContacts] = useState<any[]>([]);
  const [deals, setDeals] = useState<any[]>([]); const [loading, setLoading] = useState(true);
  const [error, setError] = useState(""); const [notice, setNotice] = useState("");
  const [showEdit, setShowEdit] = useState(false); const [confirmDelete, setConfirmDelete] = useState(false); const [busy, setBusy] = useState(false);
  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const c = unwrap<any>(await api(`/companies/${id}`)); setCompany(c);
      const [ct, d] = await Promise.all([
        api(`/contacts${qs({ companyId: id, page: 1, pageSize: 50 })}`).then((r) => normalizeList<any>(r).data).catch(() => c.contacts || []),
        api(`/deals${qs({ companyId: id, page: 1, pageSize: 50 })}`).then((r) => normalizeList<any>(r).data).catch(() => c.deals || []),
      ]);
      setContacts(ct.length ? ct : (c.contacts || [])); setDeals(d.length ? d : (c.deals || []));
    } catch (e: any) { setError(e?.message || "Failed to load company."); } finally { setLoading(false); }
  }, [id]);
  useEffect(() => { load(); }, [load]);
  async function doDelete() { setBusy(true);
    try { await api(`/companies/${id}`, { method: "DELETE" }); router.push("/companies"); }
    catch (e: any) { setError(e?.message || "Delete failed."); setBusy(false); } }
  if (loading) return <Loading text="Loading company…" />;
  if (error && !company) return <ErrorBox message={error} onRetry={load} />;
  if (!company) return <Empty text="Company not found." />;
  const info: [string, string][] = [["Industry", company.industry || "—"], ["Website", company.website || "—"],
    ["Email", company.email || "—"], ["Phone", company.phone || "—"], ["Address", company.address || "—"],
    ["Created", fmtDate(company.createdAt)], ["Updated", fmtDate(company.updatedAt)]];
  return (<div>
    <Link href="/companies" className="inline-flex rounded-full border border-stone-200 bg-white px-3.5 py-1.5 text-sm font-bold text-brand-700 shadow-sm transition hover:border-orange-200 hover:bg-orange-50">← Back to companies</Link>
    <div className="mt-2"><PageHeader title={company.name} action={<div className="flex gap-2">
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
        {company.notes || company.description ? <p className="mt-4 whitespace-pre-wrap rounded-lg bg-stone-50 p-3 text-sm">{company.notes || company.description}</p> : null}
      </section>
      <div className="space-y-6 lg:col-span-2">
        <section className="rounded-[24px] border border-stone-200/80 bg-white p-5 shadow-card">
          <h2 className="mb-3 font-semibold">Contacts</h2>
          {contacts.length === 0 ? <p className="text-sm text-stone-500">No contacts at this company yet.</p> : (
            <ul className="divide-y divide-stone-100 text-sm">{contacts.map((c) => (
              <li key={c.id} className="flex justify-between py-2">
                <Link href={`/contacts/${c.id}`} className="font-bold text-stone-950 hover:text-brand-700">{c.name}</Link>
                <span className="text-stone-500">{c.jobTitle || c.title || c.email || ""}</span></li>))}</ul>)}
        </section>
        <section className="rounded-[24px] border border-stone-200/80 bg-white p-5 shadow-card">
          <h2 className="mb-3 font-semibold">Deals</h2>
          {deals.length === 0 ? <p className="text-sm text-stone-500">No deals for this company yet.</p> : (
            <ul className="divide-y divide-stone-100 text-sm">{deals.map((d) => (
              <li key={d.id} className="flex items-center justify-between py-2">
                <span className="font-medium">{d.title || d.name || "Deal"}</span>
                <span className="flex items-center gap-3">{fmtMoney(d.value ?? d.amount)} <Badge value={d.stage} /></span></li>))}</ul>)}
        </section>
      </div>
    </div>
    {showEdit && <CompanyForm initial={company} onClose={() => setShowEdit(false)} onSaved={() => { setShowEdit(false); setNotice("Company updated."); load(); }} />}
    {confirmDelete && <Confirm title="Delete company" message="Delete this company permanently?" busy={busy} onCancel={() => setConfirmDelete(false)} onConfirm={doDelete} />}
  </div>);
}
