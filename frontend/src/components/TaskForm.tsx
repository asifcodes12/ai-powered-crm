"use client";
import { useState } from "react";
import { api } from "@/lib/api";
import { label, PRIORITIES, TASK_STATUSES } from "@/lib/types";
import { btnPrimary, btnSecondary, Field, inputCls, Modal } from "./ui";

export default function TaskForm({ initial, leads, deals, contacts, companies, users, onClose, onSaved }: {
  initial?: any; leads: any[]; deals: any[]; contacts: any[]; companies?: any[]; users: any[]; onClose: () => void; onSaved: () => void;
}) {
  const [v, setV] = useState({
    title: initial?.title || "", description: initial?.description || initial?.notes || "",
    status: initial?.status || "PENDING", priority: initial?.priority || "MEDIUM",
    dueDate: (initial?.dueDate || "").slice(0, 16),
    assignedToId: initial?.assignedToId || initial?.ownerId || initial?.assignedTo?.id || initial?.owner?.id || "",
    leadId: initial?.leadId || initial?.lead?.id || "", dealId: initial?.dealId || initial?.deal?.id || "",
    contactId: initial?.contactId || initial?.contact?.id || "",
  });
  const [errors, setErrors] = useState<Record<string, string>>({});
  const [error, setError] = useState(""); const [busy, setBusy] = useState(false);
  const set = (k: string) => (e: any) => setV({ ...v, [k]: e.target.value });

  async function submit(e: React.FormEvent) {
    e.preventDefault();
    const errs: Record<string, string> = {};
    if (!v.title.trim()) errs.title = "Task title is required.";
    setErrors(errs); if (Object.keys(errs).length) return;
    setBusy(true); setError("");
    const body: any = { title: v.title.trim(), status: v.status, priority: v.priority };
    if (v.description) body.description = v.description.trim();
    if (v.dueDate) body.dueDate = new Date(v.dueDate).toISOString();
    if (v.assignedToId) body.assignedToId = v.assignedToId;
    if (v.leadId) body.leadId = v.leadId;
    if (v.dealId) body.dealId = v.dealId;
    if (v.contactId) body.contactId = v.contactId;
    try {
      if (initial?.id) await api(`/tasks/${initial.id}`, { method: "PATCH", body: JSON.stringify(body) });
      else await api("/tasks", { method: "POST", body: JSON.stringify(body) });
      onSaved();
    } catch (err: any) { setError(err?.message || "Could not save task."); }
    finally { setBusy(false); }
  }
  const sel = (items: any[], empty: string) => (<>
    <option value="">{empty}</option>
    {items.map((i) => <option key={i.id} value={i.id}>{i.name || i.title || i.email}</option>)}
  </>);
  return (
    <Modal title={initial?.id ? "Edit task" : "New task"} onClose={onClose}>
      <form onSubmit={submit} className="space-y-4" noValidate>
        <Field label="Title *" error={errors.title}><input className={inputCls} value={v.title} onChange={set("title")} /></Field>
        <Field label="Description"><textarea className={inputCls} rows={3} value={v.description} onChange={set("description")} /></Field>
        <div className="grid grid-cols-1 gap-4 sm:grid-cols-2">
          <Field label="Due date"><input className={inputCls} type="datetime-local" value={v.dueDate} onChange={set("dueDate")} /></Field>
          <Field label="Assigned to"><select className={inputCls} value={v.assignedToId} onChange={set("assignedToId")}>{sel(users, "Unassigned")}</select></Field>
          <Field label="Status"><select className={inputCls} value={v.status} onChange={set("status")}>
            {TASK_STATUSES.map((s) => <option key={s} value={s}>{label(s)}</option>)}</select></Field>
          <Field label="Priority"><select className={inputCls} value={v.priority} onChange={set("priority")}>
            {PRIORITIES.map((s) => <option key={s} value={s}>{s}</option>)}</select></Field>
          <Field label="Lead"><select className={inputCls} value={v.leadId} onChange={set("leadId")}>{sel(leads, "No lead")}</select></Field>
          <Field label="Deal"><select className={inputCls} value={v.dealId} onChange={set("dealId")}>{sel(deals, "No deal")}</select></Field>
          <Field label="Contact"><select className={inputCls} value={v.contactId} onChange={set("contactId")}>{sel(contacts, "No contact")}</select></Field>
        </div>
        {error && <p className="rounded-2xl bg-red-50 px-4 py-3 text-sm text-red-700">{error}</p>}
        <div className="flex justify-end gap-2">
          <button type="button" className={btnSecondary} onClick={onClose} disabled={busy}>Cancel</button>
          <button className={btnPrimary} disabled={busy}>{busy ? "Saving…" : initial?.id ? "Save changes" : "Create task"}</button>
        </div>
      </form>
    </Modal>
  );
}
