"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { DEAL_STAGES, label } from "@/lib/types";
import { btnPrimary, btnSecondary, Field, inputCls, Modal } from "./ui";

export default function DealForm({ initial, leads, companies, contacts, users, onClose, onSaved }: {
  initial?: any; leads: any[]; companies: any[]; contacts: any[]; users: any[]; onClose: () => void; onSaved: () => void;
}) {
  const [v, setV] = useState({
    title: initial?.title || initial?.name || "",
    value: initial?.value ?? initial?.amount ?? "",
    stage: initial?.stage || "NEW_OPPORTUNITY",
    leadId: initial?.leadId || initial?.lead?.id || "",
    companyId: initial?.companyId || initial?.company?.id || "",
    contactId: initial?.contactId || initial?.contact?.id || "",
    ownerId: initial?.assignedToId || initial?.ownerId || initial?.owner?.id || "",
    expectedCloseDate: (initial?.expectedCloseDate || initial?.closeDate || "").slice(0, 10),
    notes: initial?.notes || initial?.description || "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: any) => setV({ ...v, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!String(v.title).trim()) errs.title = "Deal title is required.";
    if (v.value !== "" && (isNaN(Number(v.value)) || Number(v.value) < 0)) errs.value = "Enter a valid amount (0 or more).";
    setErrors(errs); if (Object.keys(errs).length) return;
    setBusy(true); setError("");
    const body: any = { title: String(v.title).trim(), stage: v.stage };
    if (v.value !== "") body.value = Number(v.value);
    if (v.leadId) body.leadId = v.leadId;
    if (v.companyId) body.companyId = v.companyId;
    if (v.contactId) body.contactId = v.contactId;
    if (v.ownerId) body.assignedToId = v.ownerId;
    if (v.expectedCloseDate) body.expectedCloseDate = new Date(v.expectedCloseDate).toISOString();
    if (v.notes) body.notes = String(v.notes).trim();
    try {
      if (initial?.id) await api(`/deals/${initial.id}`, { method: "PATCH", body: JSON.stringify(body) });
      else await api("/deals", { method: "POST", body: JSON.stringify(body) });
      onSaved();
    } catch (err: any) { setError(err?.message || "Could not save deal."); }
    finally { setBusy(false); }
  }
  const sel = (items: any[], empty: string) => (<>
    <option value="">{empty}</option>
    {items.map((i) => <option key={i.id} value={i.id}>{i.name || i.title || i.email}</option>)}
  </>);
  return (
    <Modal title={initial?.id ? "Edit deal" : "New deal"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Title *" error={errors.title}><input className={inputCls} value={v.title} onChange={set("title")} /></Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Value (USD)" error={errors.value}><input className={inputCls} type="number" min="0" step="any" value={v.value} onChange={set("value")} /></Field>
          <Field label="Stage"><select className={inputCls} value={v.stage} onChange={set("stage")}>
            {DEAL_STAGES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></Field>
          <Field label="Lead"><select className={inputCls} value={v.leadId} onChange={set("leadId")}>{sel(leads, "No lead")}</select></Field>
          <Field label="Company"><select className={inputCls} value={v.companyId} onChange={set("companyId")}>{sel(companies, "No company")}</select></Field>
          <Field label="Contact"><select className={inputCls} value={v.contactId} onChange={set("contactId")}>{sel(contacts, "No contact")}</select></Field>
          <Field label="Assigned to"><select className={inputCls} value={v.ownerId} onChange={set("ownerId")}>{sel(users, "Unassigned")}</select></Field>
          <Field label="Expected close date"><input className={inputCls} type="date" value={v.expectedCloseDate} onChange={set("expectedCloseDate")} /></Field>
        </div>
        <Field label="Notes"><textarea className={inputCls} rows={3} value={v.notes} onChange={set("notes")} /></Field>
        {error && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className={btnSecondary} onClick={onClose} disabled={busy}>Cancel</button>
          <button className={btnPrimary} disabled={busy}>{busy ? "Saving…" : initial?.id ? "Save changes" : "Create deal"}</button>
        </div>
      </form>
    </Modal>
  );
}
