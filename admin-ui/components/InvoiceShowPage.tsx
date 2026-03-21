"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useState } from "react";
import {
  DASHBOARD_TOKEN_STORAGE_KEY,
  fetchDashboardMe,
  fetchInvoice,
  getErrorMessage,
  updateInvoice,
  type InvoiceDetail
} from "@/lib/dashboard-api";

function formatDate(value?: string): string {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
}

function formatCurrency(cents?: number, currency = "usd"): string {
  const value = Number(cents || 0) / 100;
  try {
    return new Intl.NumberFormat("en-US", { style: "currency", currency: currency.toUpperCase() }).format(value);
  } catch {
    return `$${value.toFixed(2)}`;
  }
}

function statusClasses(status: string): string {
  const normalized = status.toLowerCase();
  if (["paid", "fulfilled", "active"].includes(normalized)) return "border-emerald-200 bg-emerald-50 text-emerald-700";
  if (["pending", "open", "draft"].includes(normalized)) return "border-amber-200 bg-amber-50 text-amber-700";
  if (["failed", "canceled", "refunded", "partial_refunded"].includes(normalized)) return "border-rose-200 bg-rose-50 text-rose-700";
  return "border-slate-200 bg-slate-50 text-slate-700";
}

function humanKey(input: string): string {
  return input
    .replace(/_/g, " ")
    .replace(/([a-z])([A-Z])/g, "$1 $2")
    .replace(/\s+/g, " ")
    .trim()
    .replace(/^\w/, (c) => c.toUpperCase());
}

function primitive(value: unknown): string {
  if (value === null || value === undefined || value === "") return "-";
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
}

function isPlainObject(value: unknown): value is Record<string, unknown> {
  return Boolean(value) && typeof value === "object" && !Array.isArray(value);
}

function renderStructured(value: unknown, depth = 0): React.ReactNode {
  if (!isPlainObject(value) && !Array.isArray(value)) {
    return <span className="font-medium text-slate-900">{primitive(value)}</span>;
  }

  if (Array.isArray(value)) {
    if (!value.length) return <span className="text-slate-500">No items</span>;
    return (
      <div className="space-y-2">
        {value.map((entry, index) => (
          <div key={`arr-${depth}-${index}`} className="rounded-lg border border-slate-200 bg-white p-2">
            {renderStructured(entry, depth + 1)}
          </div>
        ))}
      </div>
    );
  }

  const entries = Object.entries(value);
  if (!entries.length) return <span className="text-slate-500">No fields</span>;

  return (
    <div className="space-y-2">
      {entries.map(([key, entry]) => (
        <div key={`${depth}-${key}`} className="grid gap-2 rounded-lg border border-slate-200 bg-white p-2 md:grid-cols-[220px_1fr]">
          <p className="text-xs font-medium uppercase tracking-[0.08em] text-slate-500">{humanKey(key)}</p>
          <div className="text-sm text-slate-700">{renderStructured(entry, depth + 1)}</div>
        </div>
      ))}
    </div>
  );
}

function payloadSection(title: string, value: unknown): React.ReactNode {
  if (value === null || value === undefined || value === "") {
    return (
      <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm xl:col-span-2">
        <h2 className="mb-2 text-lg font-semibold">{title}</h2>
        <p className="text-sm text-slate-500">No data available.</p>
      </article>
    );
  }

  return (
    <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm xl:col-span-2">
      <h2 className="mb-2 text-lg font-semibold">{title}</h2>
      <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">{renderStructured(value)}</div>
      <details className="mt-3 rounded-xl border border-slate-200 bg-white p-3">
        <summary className="cursor-pointer text-sm font-medium text-slate-700">View raw JSON</summary>
        <pre className="mt-2 max-h-[340px] overflow-auto rounded-lg border border-slate-200 bg-slate-50 p-3 text-xs text-slate-700">
          {JSON.stringify(value, null, 2)}
        </pre>
      </details>
    </article>
  );
}

export default function InvoiceShowPage({ id }: { id: string }) {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(true);
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [invoice, setInvoice] = useState<InvoiceDetail | null>(null);
  const [editMode, setEditMode] = useState(false);
  const [draftStatus, setDraftStatus] = useState("pending");
  const [draftAmountDueCents, setDraftAmountDueCents] = useState("0");
  const [draftDueAt, setDraftDueAt] = useState("");
  const [draftBillingSnapshot, setDraftBillingSnapshot] = useState("{}");
  const [draftProcessorPayload, setDraftProcessorPayload] = useState("{}");

  useEffect(() => {
    const stored = window.localStorage.getItem(DASHBOARD_TOKEN_STORAGE_KEY) || "";
    if (!stored) {
      router.push("/dashboard");
      return;
    }
    setToken(stored);
  }, [router]);

  const loadPage = useCallback(async () => {
    if (!token) return;
    setLoading(true);
    setErrorMessage("");
    setMessage("");
    try {
      await fetchDashboardMe(token);
      const data = await fetchInvoice(token, id);
      setInvoice(data);
      setDraftStatus(data.status || "pending");
      setDraftAmountDueCents(String(data.amount_due_cents || 0));
      setDraftDueAt(data.due_at ? new Date(data.due_at).toISOString().slice(0, 16) : "");
      setDraftBillingSnapshot(JSON.stringify(data.billing_snapshot || {}, null, 2));
      setDraftProcessorPayload(JSON.stringify(data.processor_payload || {}, null, 2));
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [id, token]);

  useEffect(() => {
    loadPage().catch(() => undefined);
  }, [loadPage]);

  const canEdit = invoice ? ["draft", "open", "pending"].includes(invoice.status) : false;

  const saveEdits = async () => {
    if (!token || !invoice) return;

    const amountDue = Number(draftAmountDueCents);
    if (!Number.isFinite(amountDue) || amountDue < 0) {
      setErrorMessage("Amount due must be a valid non-negative number.");
      return;
    }

    let billingSnapshot: Record<string, unknown> = {};
    let processorPayload: Record<string, unknown> = {};
    try {
      billingSnapshot = draftBillingSnapshot.trim() ? JSON.parse(draftBillingSnapshot) : {};
      processorPayload = draftProcessorPayload.trim() ? JSON.parse(draftProcessorPayload) : {};
      if (!isPlainObject(billingSnapshot) || !isPlainObject(processorPayload)) {
        setErrorMessage("Billing Snapshot and Processor Payload must be JSON objects.");
        return;
      }
    } catch {
      setErrorMessage("Billing Snapshot or Processor Payload contains invalid JSON.");
      return;
    }

    setSaving(true);
    setErrorMessage("");
    setMessage("");
    try {
      const updated = await updateInvoice(token, invoice.id, {
        status: draftStatus,
        amount_due_cents: Math.round(amountDue),
        due_at: draftDueAt ? new Date(draftDueAt).toISOString() : undefined,
        billing_snapshot: billingSnapshot,
        processor_payload: processorPayload
      });
      setInvoice(updated);
      setEditMode(false);
      setMessage("Invoice updated.");
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#f5f7fb] text-slate-900">
      <div className="mx-auto max-w-[1420px] p-4 sm:p-6 lg:p-8">
        <header className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-[0.16em] text-slate-500">Invoice Review</p>
              <h1 className="text-2xl font-semibold">{invoice?.number || "Invoice"}</h1>
              <p className="text-sm text-slate-600">Created {formatDate(invoice?.created_at)}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link href="/dashboard/invoices" className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">Back to Invoices</Link>
              <button type="button" className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" onClick={() => loadPage()}>
                Refresh
              </button>
            </div>
          </div>
        </header>

        {message ? <p className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{message}</p> : null}
        {errorMessage ? <p className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{errorMessage}</p> : null}

        {loading || !invoice ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">Loading invoice details...</section>
        ) : (
          <section className="grid gap-4 xl:grid-cols-[1.25fr_1fr]">
            <article className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <h2 className="text-lg font-semibold">Invoice Summary</h2>
              <div className="flex flex-wrap gap-2">
                {canEdit ? (
                  editMode ? (
                    <>
                      <button type="button" className="rounded-xl bg-slate-900 px-3 py-2 text-sm text-white" onClick={saveEdits} disabled={saving}>
                        {saving ? "Saving..." : "Save Changes"}
                      </button>
                      <button
                        type="button"
                        className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                        onClick={() => {
                          setEditMode(false);
                          if (invoice) {
                            setDraftStatus(invoice.status || "pending");
                            setDraftAmountDueCents(String(invoice.amount_due_cents || 0));
                            setDraftDueAt(invoice.due_at ? new Date(invoice.due_at).toISOString().slice(0, 16) : "");
                            setDraftBillingSnapshot(JSON.stringify(invoice.billing_snapshot || {}, null, 2));
                            setDraftProcessorPayload(JSON.stringify(invoice.processor_payload || {}, null, 2));
                          }
                        }}
                        disabled={saving}
                      >
                        Cancel
                      </button>
                    </>
                  ) : (
                    <button type="button" className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" onClick={() => setEditMode(true)}>
                      Edit Invoice
                    </button>
                  )
                ) : (
                  <p className="text-sm text-slate-500">Invoice editing is locked after payment processing.</p>
                )}
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs uppercase tracking-[0.12em] text-slate-500">Status</p>
                  {editMode ? (
                    <select className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm" value={draftStatus} onChange={(event) => setDraftStatus(event.target.value)}>
                      <option value="draft">draft</option>
                      <option value="open">open</option>
                      <option value="pending">pending</option>
                    </select>
                  ) : (
                    <span className={`mt-1 inline-flex rounded-full border px-2 py-0.5 text-xs ${statusClasses(invoice.status)}`}>{invoice.status}</span>
                  )}
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs uppercase tracking-[0.12em] text-slate-500">Currency</p>
                  <p className="font-medium text-slate-900">{(invoice.currency || "usd").toUpperCase()}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs uppercase tracking-[0.12em] text-slate-500">Amount Due</p>
                  {editMode ? (
                    <input type="number" min={0} className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm" value={draftAmountDueCents} onChange={(event) => setDraftAmountDueCents(event.target.value)} />
                  ) : (
                    <p className="font-semibold text-slate-900">{formatCurrency(invoice.amount_due_cents, invoice.currency || "usd")}</p>
                  )}
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs uppercase tracking-[0.12em] text-slate-500">Amount Paid</p>
                  <p className="font-semibold text-slate-900">{formatCurrency(invoice.amount_paid_cents, invoice.currency || "usd")}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs uppercase tracking-[0.12em] text-slate-500">Refunded</p>
                  <p className="font-semibold text-slate-900">{formatCurrency(invoice.refunded_cents || 0, invoice.currency || "usd")}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs uppercase tracking-[0.12em] text-slate-500">Due Date</p>
                  {editMode ? (
                    <input type="datetime-local" className="mt-1 w-full rounded-lg border border-slate-300 bg-white px-2 py-1.5 text-sm" value={draftDueAt} onChange={(event) => setDraftDueAt(event.target.value)} />
                  ) : (
                    <p className="font-medium text-slate-900">{formatDate(invoice.due_at)}</p>
                  )}
                </div>
              </div>

              <div className="grid gap-3 md:grid-cols-2">
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs uppercase tracking-[0.12em] text-slate-500">Paid At</p>
                  <p className="font-medium text-slate-900">{formatDate(invoice.paid_at)}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-xs uppercase tracking-[0.12em] text-slate-500">Fulfilled At</p>
                  <p className="font-medium text-slate-900">{formatDate(invoice.fulfilled_at)}</p>
                </div>
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 md:col-span-2">
                  <p className="text-xs uppercase tracking-[0.12em] text-slate-500">Processor Invoice ID</p>
                  <p className="font-medium text-slate-900">{invoice.external_processor_id || "-"}</p>
                </div>
              </div>
            </article>

            <article className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <h2 className="text-lg font-semibold">Links & Patient</h2>
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
                <p className="text-slate-600">Patient</p>
                <p className="font-medium text-slate-900">{invoice.patient_name || invoice.patient_email || "Unknown patient"}</p>
                <p className="text-slate-600">{invoice.patient_email || "-"}</p>
                <p className="text-slate-600">{invoice.patient_phone || "-"}</p>
                {invoice.patient_id ? (
                  <Link href={`/dashboard/patients/${invoice.patient_id}`} className="mt-2 inline-flex rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-xs text-slate-700">
                    Open Patient Profile
                  </Link>
                ) : null}
              </div>

              <div className="grid gap-2">
                {invoice.order_id ? <Link href={`/dashboard/orders/${invoice.order_id}`} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700">Open Linked Order</Link> : null}
                {invoice.form_request_id ? <Link href={`/dashboard/form-requests/${invoice.form_request_id}`} className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm text-slate-700">Open Linked Form Request</Link> : null}
              </div>

              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
                <p><span className="text-slate-600">Subscription:</span> <span className="font-medium text-slate-900">{invoice.subscription_id || "-"}</span></p>
                <p><span className="text-slate-600">Canceled at:</span> <span className="font-medium text-slate-900">{formatDate(invoice.canceled_at)}</span></p>
              </div>
            </article>

            {editMode ? (
              <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm xl:col-span-2">
                <h2 className="mb-2 text-lg font-semibold">Billing Snapshot (Editable JSON)</h2>
                <textarea
                  className="min-h-[220px] w-full rounded-xl border border-slate-300 p-3 font-mono text-xs"
                  value={draftBillingSnapshot}
                  onChange={(event) => setDraftBillingSnapshot(event.target.value)}
                />
              </article>
            ) : (
              payloadSection("Billing Snapshot", invoice.billing_snapshot)
            )}

            {editMode ? (
              <article className="rounded-2xl border border-slate-200 bg-white p-4 shadow-sm xl:col-span-2">
                <h2 className="mb-2 text-lg font-semibold">Processor Payload (Editable JSON)</h2>
                <textarea
                  className="min-h-[220px] w-full rounded-xl border border-slate-300 p-3 font-mono text-xs"
                  value={draftProcessorPayload}
                  onChange={(event) => setDraftProcessorPayload(event.target.value)}
                />
              </article>
            ) : (
              payloadSection("Processor Payload", invoice.processor_payload)
            )}
          </section>
        )}
      </div>
    </main>
  );
}
