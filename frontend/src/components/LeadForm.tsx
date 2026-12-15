"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { LEAD_SOURCES, LEAD_STATUSES, PRIORITIES } from "@/lib/types";
import { btnPrimary, btnSecondary, Field, inputCls, Modal } from "./ui";

export interface LeadFormValues {
  name: string; email: string; phone: string; companyName: string;
  status: string; source: string; priority: string; ownerId: string; notes: string; companyId: string; contactId: string;
}
export function leadToForm(l: any): LeadFormValues {
  return {
    name: l?.name || [l?.firstName, l?.lastName].filter(Boolean).join(" ") || "",
    email: l?.email || "", phone: l?.phone || "",
    companyName: l?.companyName || l?.company?.name || "",
    status: l?.status || "NEW", source: l?.source || "WEBSITE", priority: l?.priority || "MEDIUM",
    ownerId: l?.assignedToId || l?.ownerId || l?.owner?.id || l?.assignedTo?.id || "",
    notes: l?.notes || l?.description || "",
    companyId: l?.companyId || l?.company?.id || "",
    contactId: l?.contactId || l?.contact?.id || "",
  };
}

export default function LeadForm({ initial, users, companies = [], contacts = [], onClose, onSaved }: {
  initial?: any; users: any[]; companies?: any[]; contacts?: any[]; onClose: () => void; onSaved: () => void;
}) {
  const [v, setV] = useState<LeadFormValues>(leadToForm(initial));
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState("");
  const [busy, setBusy] = useState(false);
  const set = (k: keyof LeadFormValues) => (e: any) => setV({ ...v, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!v.name.trim()) errs.name = "Name is required.";
    if (!/^\S+@\S+\.\S+$/.test(v.email)) errs.email = "A valid email is required.";
    setErrors(errs);
    if (Object.keys(errs).length) return;
    setBusy(true); setError("");
    const body: any = { name: v.name.trim(), status: v.status, source: v.source, priority: v.priority };
    if (v.email) body.email = v.email.trim();
    if (v.phone) body.phone = v.phone.trim();
    if (v.companyName) body.companyName = v.companyName.trim();
    if (v.ownerId) body.assignedToId = v.ownerId;
    if (v.companyId) body.companyId = v.companyId;
    if (v.contactId) body.contactId = v.contactId;
    if (v.notes) body.notes = v.notes.trim();
    try {
      if (initial?.id) await api(`/leads/${initial.id}`, { method: "PATCH", body: JSON.stringify(body) });
      else await api("/leads", { method: "POST", body: JSON.stringify(body) });
      onSaved();
    } catch (err: any) { setError(err?.message || "Could not save lead."); }
    finally { setBusy(false); }
  }

  return (
    <Modal title={initial?.id ? "Edit lead" : "New lead"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Name *" error={errors.name}><input className={inputCls} value={v.name} onChange={set("name")} placeholder="Full name" /></Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Email *" error={errors.email}><input className={inputCls} type="email" value={v.email} onChange={set("email")} /></Field>
          <Field label="Phone"><input className={inputCls} value={v.phone} onChange={set("phone")} /></Field>
        </div>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Company">
            <select className={inputCls} value={v.companyId} onChange={set("companyId")}>
              <option value="">No company</option>
              {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
          <Field label="Contact">
            <select className={inputCls} value={v.contactId} onChange={set("contactId")}>
              <option value="">No contact</option>
              {contacts.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
            </select>
          </Field>
        </div>
        <Field label="Company name (if not listed)"><input className={inputCls} value={v.companyName} onChange={set("companyName")} /></Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-3">
          <Field label="Status"><select className={inputCls} value={v.status} onChange={set("status")}>{LEAD_STATUSES.map((s) => <option key={s} value={s}>{s.replace(/_/g, " ")}</option>)}</select></Field>
          <Field label="Source"><select className={inputCls} value={v.source} onChange={set("source")}>{LEAD_SOURCES.map((s) => <option key={s} value={s}>{s.replace(/_/g, " ")}</option>)}</select></Field>
          <Field label="Priority"><select className={inputCls} value={v.priority} onChange={set("priority")}>{PRIORITIES.map((s) => <option key={s} value={s}>{s}</option>)}</select></Field>
        </div>
        <Field label="Assigned to">
          <select className={inputCls} value={v.ownerId} onChange={set("ownerId")}>
            <option value="">Unassigned</option>
            {users.map((u) => <option key={u.id} value={u.id}>{u.name} ({u.email})</option>)}
          </select>
        </Field>
        <Field label="Notes"><textarea className={inputCls} rows={3} value={v.notes} onChange={set("notes")} /></Field>
        {error && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className={btnSecondary} onClick={onClose} disabled={busy}>Cancel</button>
          <button className={btnPrimary} disabled={busy}>{busy ? "Saving…" : initial?.id ? "Save changes" : "Create lead"}</button>
        </div>
      </form>
    </Modal>
  );
}
