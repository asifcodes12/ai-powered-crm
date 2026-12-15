"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { btnPrimary, btnSecondary, Field, inputCls, Modal } from "./ui";

export default function CompanyForm({ initial, onClose, onSaved }: { initial?: any; onClose: () => void; onSaved: () => void }) {
  const [v, setV] = useState({
    name: initial?.name || "", industry: initial?.industry || "", website: initial?.website || "",
    email: initial?.email || "", phone: initial?.phone || "", address: initial?.address || "", notes: initial?.notes || initial?.description || "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: any) => setV({ ...v, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!v.name.trim()) errs.name = "Company name is required.";
    if (v.email && !/^\S+@\S+\.\S+$/.test(v.email)) errs.email = "Enter a valid email.";
    setErrors(errs); if (Object.keys(errs).length) return;
    setBusy(true); setError("");
    const body: any = { name: v.name.trim() };
    (["industry", "website", "email", "phone", "address", "notes"] as const).forEach((k) => { if (v[k].trim()) body[k] = v[k].trim(); });
    try {
      if (initial?.id) await api(`/companies/${initial.id}`, { method: "PATCH", body: JSON.stringify(body) });
      else await api("/companies", { method: "POST", body: JSON.stringify(body) });
      onSaved();
    } catch (err: any) { setError(err?.message || "Could not save company."); }
    finally { setBusy(false); }
  }
  return (
    <Modal title={initial?.id ? "Edit company" : "New company"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Name *" error={errors.name}><input className={inputCls} value={v.name} onChange={set("name")} /></Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Industry"><input className={inputCls} value={v.industry} onChange={set("industry")} /></Field>
          <Field label="Website"><input className={inputCls} value={v.website} onChange={set("website")} placeholder="https://…" /></Field>
          <Field label="Email" error={errors.email}><input className={inputCls} type="email" value={v.email} onChange={set("email")} /></Field>
          <Field label="Phone"><input className={inputCls} value={v.phone} onChange={set("phone")} /></Field>
        </div>
        <Field label="Address"><input className={inputCls} value={v.address} onChange={set("address")} /></Field>
        <Field label="Notes"><textarea className={inputCls} rows={3} value={v.notes} onChange={set("notes")} /></Field>
        {error && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className={btnSecondary} onClick={onClose} disabled={busy}>Cancel</button>
          <button className={btnPrimary} disabled={busy}>{busy ? "Saving…" : initial?.id ? "Save changes" : "Create company"}</button>
        </div>
      </form>
    </Modal>
  );
}
