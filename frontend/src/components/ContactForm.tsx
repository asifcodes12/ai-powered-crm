"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { btnPrimary, btnSecondary, Field, inputCls, Modal } from "./ui";

export default function ContactForm({ initial, companies, onClose, onSaved }: {
  initial?: any; companies: any[]; onClose: () => void; onSaved: () => void;
}) {
  const [v, setV] = useState({
    name: initial?.name || [initial?.firstName, initial?.lastName].filter(Boolean).join(" ") || "",
    email: initial?.email || "", phone: initial?.phone || "",
    jobTitle: initial?.jobTitle || initial?.title || "",
    companyId: initial?.companyId || initial?.company?.id || "",
    notes: initial?.notes || "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: any) => setV({ ...v, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!v.name.trim()) errs.name = "Name is required.";
    if (v.email && !/^\S+@\S+\.\S+$/.test(v.email)) errs.email = "Enter a valid email.";
    setErrors(errs); if (Object.keys(errs).length) return;
    setBusy(true); setError("");
    const body: any = { name: v.name.trim() };
    if (v.email) body.email = v.email.trim();
    if (v.phone) body.phone = v.phone.trim();
    if (v.jobTitle) body.jobTitle = v.jobTitle.trim();
    if (v.companyId) body.companyId = v.companyId;
    if (v.notes) body.notes = v.notes.trim();
    try {
      if (initial?.id) await api(`/contacts/${initial.id}`, { method: "PATCH", body: JSON.stringify(body) });
      else await api("/contacts", { method: "POST", body: JSON.stringify(body) });
      onSaved();
    } catch (err: any) { setError(err?.message || "Could not save contact."); }
    finally { setBusy(false); }
  }
  return (
    <Modal title={initial?.id ? "Edit contact" : "New contact"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Name *" error={errors.name}><input className={inputCls} value={v.name} onChange={set("name")} /></Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Email" error={errors.email}><input className={inputCls} type="email" value={v.email} onChange={set("email")} /></Field>
          <Field label="Phone"><input className={inputCls} value={v.phone} onChange={set("phone")} /></Field>
        </div>
        <Field label="Job title"><input className={inputCls} value={v.jobTitle} onChange={set("jobTitle")} /></Field>
        <Field label="Company">
          <select className={inputCls} value={v.companyId} onChange={set("companyId")}>
            <option value="">No company</option>
            {companies.map((c) => <option key={c.id} value={c.id}>{c.name}</option>)}
          </select>
        </Field>
        <Field label="Notes"><textarea className={inputCls} rows={3} value={v.notes} onChange={set("notes")} /></Field>
        {error && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className={btnSecondary} onClick={onClose} disabled={busy}>Cancel</button>
          <button className={btnPrimary} disabled={busy}>{busy ? "Saving…" : initial?.id ? "Save changes" : "Create contact"}</button>
        </div>
      </form>
    </Modal>
  );
}
