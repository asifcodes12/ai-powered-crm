"use client";
import React from "react";
import { label } from "@/lib/types";

export const btn =
  "inline-flex items-center justify-center gap-2 rounded-full px-4 py-2 text-sm font-semibold transition disabled:cursor-not-allowed disabled:opacity-50";
export const btnPrimary = `${btn} bg-brand-600 text-white shadow-sm shadow-orange-600/20 hover:bg-brand-700`;
export const btnSecondary = `${btn} border border-stone-200 bg-white text-stone-700 hover:border-orange-200 hover:bg-orange-50 hover:text-brand-700`;
export const btnDanger = `${btn} bg-red-600 text-white hover:bg-red-700`;
export const btnSmall =
  "inline-flex items-center justify-center rounded-full px-2.5 py-1.5 text-xs font-semibold transition disabled:opacity-50";
export const inputCls =
  "w-full rounded-2xl border border-stone-200 bg-white px-3.5 py-2.5 text-sm text-stone-900 shadow-sm outline-none transition placeholder:text-stone-400 focus:border-brand-500 focus:ring-4 focus:ring-orange-100";
export const cardCls = "rounded-[24px] border border-stone-200/80 bg-white p-5 shadow-card";

export function initials(name?: string | null): string {
  const parts = String(name || "?").trim().split(/\s+/).filter(Boolean);
  return (parts[0]?.[0] || "?") + (parts.length > 1 ? parts[parts.length - 1][0] : "");
}

export function Avatar({ name, size = "md" }: { name?: string | null; size?: "sm" | "md" | "lg" }) {
  const cls = size === "lg" ? "h-12 w-12 text-sm" : size === "sm" ? "h-8 w-8 text-[11px]" : "h-10 w-10 text-xs";
  return (
    <span
      aria-hidden="true"
      className={`inline-flex shrink-0 items-center justify-center rounded-full bg-gradient-to-br from-brand-500 to-brand-700 font-bold uppercase text-white shadow-sm shadow-orange-600/20 ${cls}`}
    >
      {initials(name)}
    </span>
  );
}

export function LogoMark({ compact = false }: { compact?: boolean }) {
  return (
    <span className="inline-flex items-center gap-2.5">
      <span className="flex h-9 w-9 items-center justify-center rounded-full bg-ink text-sm font-black text-white shadow-sm">
        C
      </span>
      {!compact && (
        <span className="leading-tight">
          <span className="block text-[15px] font-extrabold tracking-tight text-stone-950">CRM Sales</span>
          <span className="block text-[11px] font-medium text-stone-500">Sales workspace</span>
        </span>
      )}
    </span>
  );
}

export function Field({ label: l, error, children }: { label: string; error?: string; children: React.ReactNode }) {
  return (
    <label className="block">
      <span className="mb-1.5 block text-sm font-semibold text-stone-700">{l}</span>
      {children}
      {error && <span className="mt-1 block text-xs font-medium text-red-600">{error}</span>}
    </label>
  );
}

export function Badge({ value }: { value?: string | null }) {
  const v = (value || "").toUpperCase();
  const tone =
    ["WON", "CONVERTED", "QUALIFIED", "COMPLETED", "ADMIN"].includes(v)
      ? "bg-emerald-50 text-emerald-700 ring-emerald-200"
      : ["LOST", "CANCELLED", "HIGH"].includes(v)
        ? "bg-red-50 text-red-700 ring-red-200"
        : ["PENDING", "NEW", "NEW_OPPORTUNITY", "MEDIUM", "PROPOSAL", "NEGOTIATION"].includes(v)
          ? "bg-orange-50 text-brand-700 ring-orange-200"
          : "bg-stone-100 text-stone-700 ring-stone-200";
  const dot =
    ["WON", "CONVERTED", "QUALIFIED", "COMPLETED", "ADMIN"].includes(v)
      ? "bg-emerald-500"
      : ["LOST", "CANCELLED", "HIGH"].includes(v)
        ? "bg-red-500"
        : ["PENDING", "NEW", "NEW_OPPORTUNITY", "MEDIUM", "PROPOSAL", "NEGOTIATION"].includes(v)
          ? "bg-brand-500"
          : "bg-stone-400";
  return (
    <span className={`inline-flex items-center gap-1.5 rounded-full px-2.5 py-1 text-xs font-semibold ring-1 ring-inset ${tone}`}>
      <span className={`h-1.5 w-1.5 rounded-full ${dot}`} />
      {label(value)}
    </span>
  );
}

export function Loading({ text = "Loading…" }: { text?: string }) {
  return (
    <div className="flex items-center justify-center gap-3 rounded-[24px] border border-stone-200/80 bg-white px-4 py-12 text-sm font-medium text-stone-500 shadow-card">
      <span className="h-5 w-5 animate-spin rounded-full border-2 border-orange-200 border-t-brand-600" />
      {text}
    </div>
  );
}

export function Empty({ text }: { text: string }) {
  return (
    <div className="rounded-[24px] border border-dashed border-orange-200 bg-orange-50/50 px-4 py-12 text-center text-sm font-medium text-stone-500">
      {text}
    </div>
  );
}

export function ErrorBox({ message, onRetry }: { message: string; onRetry?: () => void }) {
  return (
    <div className="rounded-[20px] border border-red-200 bg-red-50 px-4 py-3 text-sm text-red-700">
      <p>{message}</p>
      {onRetry && (
        <button onClick={onRetry} className="mt-2 font-semibold underline">
          Try again
        </button>
      )}
    </div>
  );
}

export function Modal({ title, onClose, children }: { title: string; onClose: () => void; children: React.ReactNode }) {
  return (
    <div className="fixed inset-0 z-50 flex items-start justify-center overflow-y-auto bg-stone-950/45 p-4 backdrop-blur-[2px]" role="dialog" aria-modal="true">
      <div className="mt-8 w-full max-w-lg rounded-[26px] bg-white shadow-lift">
        <div className="flex items-center justify-between border-b border-stone-100 px-6 py-5">
          <h2 className="text-base font-extrabold tracking-tight text-stone-950">{title}</h2>
          <button onClick={onClose} aria-label="Close" className="flex h-8 w-8 items-center justify-center rounded-full bg-stone-100 text-stone-500 transition hover:bg-orange-100 hover:text-brand-700">
            ✕
          </button>
        </div>
        <div className="px-6 py-5">{children}</div>
      </div>
    </div>
  );
}

export function Confirm({
  title,
  message,
  confirmLabel = "Delete",
  busy,
  onCancel,
  onConfirm,
}: {
  title: string;
  message: string;
  confirmLabel?: string;
  busy?: boolean;
  onCancel: () => void;
  onConfirm: () => void;
}) {
  return (
    <Modal title={title} onClose={onCancel}>
      <p className="text-sm leading-relaxed text-stone-600">{message}</p>
      <div className="mt-6 flex justify-end gap-2">
        <button className={btnSecondary} onClick={onCancel} disabled={busy}>
          Cancel
        </button>
        <button className={btnDanger} onClick={onConfirm} disabled={busy}>
          {busy ? "Working…" : confirmLabel}
        </button>
      </div>
    </Modal>
  );
}

export function Pagination({
  page,
  pageSize,
  total,
  onPage,
}: {
  page: number;
  pageSize: number;
  total: number;
  onPage: (p: number) => void;
}) {
  const pages = Math.max(1, Math.ceil(total / pageSize));
  if (total === 0) return null;
  return (
    <div className="mt-4 flex flex-wrap items-center justify-between gap-3 rounded-[20px] border border-stone-200/80 bg-white px-4 py-3 text-sm text-stone-600 shadow-card">
      <span>
        Showing {(page - 1) * pageSize + 1}–{Math.min(page * pageSize, total)} of {total}
      </span>
      <div className="flex items-center gap-2">
        <button className={btnSecondary} disabled={page <= 1} onClick={() => onPage(page - 1)}>
          Previous
        </button>
        <span className="px-2 font-medium">
          Page {page} of {pages}
        </span>
        <button className={btnSecondary} disabled={page >= pages} onClick={() => onPage(page + 1)}>
          Next
        </button>
      </div>
    </div>
  );
}

export function PageHeader({ title, subtitle, action }: { title: string; subtitle?: string; action?: React.ReactNode }) {
  return (
    <div className="mb-6 flex flex-wrap items-end justify-between gap-4">
      <div>
        <p className="mb-1 text-xs font-bold uppercase tracking-[0.18em] text-brand-600">CRM Sales</p>
        <h1 className="text-3xl font-extrabold tracking-tight text-stone-950 sm:text-4xl">{title}</h1>
        {subtitle && <p className="mt-2 max-w-2xl text-sm leading-relaxed text-stone-500">{subtitle}</p>}
      </div>
      {action}
    </div>
  );
}

export function TableWrap({ children }: { children: React.ReactNode }) {
  return (
    <div className="crm-scroll overflow-x-auto rounded-[24px] border border-stone-200/80 bg-white shadow-card">
      <table className="min-w-full divide-y divide-stone-100 text-sm">{children}</table>
    </div>
  );
}
export const thCls = "bg-stone-50/80 px-4 py-3.5 text-left text-[11px] font-bold uppercase tracking-[0.12em] text-stone-500";
export const tdCls = "px-4 py-3.5 align-middle text-stone-700";
