"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  createOrder,
  DASHBOARD_TOKEN_STORAGE_KEY,
  dispatchOrder,
  fetchCatalog,
  fetchDashboardMe,
  fetchOrder,
  fetchPatients,
  getErrorMessage,
  updateOrder,
  type CatalogPayload,
  type OrderDetail,
  type OrderUpsertPayload,
  type PatientRecord
} from "@/lib/dashboard-api";

type Mode = "create" | "edit";

type ItemType = "package" | "medication" | "addon";

interface EditableItem {
  local_id: string;
  id?: string;
  package_id?: string;
  medication_id?: string;
  parent_order_item_id?: string;
  item_type: ItemType;
  is_primary: boolean;
  title_snapshot: string;
  sku_snapshot: string;
  quantity: number;
  unit_price_cents: number;
  discount_cents: number;
  metadata: Record<string, unknown>;
}

interface OrderFormState {
  patient_id: string;
  pharmacy_id: string;
  status: string;
  fulfillment_status: string;
  currency: string;
  placed_at: string;
  metadata_json: string;
  discount_code: string;
  state_code: string;
  auto_dispatch: boolean;
  items: EditableItem[];
}

const ORDER_STATUSES = ["draft", "placed", "submitted_to_pharmacy", "fulfilled", "canceled"];
const FULFILLMENT_STATUSES = ["pending", "accepted", "shipped", "delivered", "exception"];

function money(cents: number): string {
  return `$${(Number(cents || 0) / 100).toFixed(2)}`;
}

function nowIsoLocal(): string {
  const d = new Date();
  const pad = (n: number) => String(n).padStart(2, "0");
  return `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}T${pad(d.getHours())}:${pad(d.getMinutes())}`;
}

function safeJsonObject(raw: string): Record<string, unknown> {
  if (!raw.trim()) return {};
  const parsed = JSON.parse(raw);
  return parsed && typeof parsed === "object" && !Array.isArray(parsed) ? (parsed as Record<string, unknown>) : {};
}

function itemLocalId(): string {
  return `item-${Math.random().toString(36).slice(2, 10)}`;
}

function defaultItem(): EditableItem {
  return {
    local_id: itemLocalId(),
    item_type: "medication",
    is_primary: false,
    title_snapshot: "",
    sku_snapshot: "",
    quantity: 1,
    unit_price_cents: 0,
    discount_cents: 0,
    metadata: {}
  };
}

function defaultFormState(): OrderFormState {
  return {
    patient_id: "",
    pharmacy_id: "",
    status: "draft",
    fulfillment_status: "pending",
    currency: "usd",
    placed_at: nowIsoLocal(),
    metadata_json: "{}",
    discount_code: "",
    state_code: "",
    auto_dispatch: false,
    items: [defaultItem()]
  };
}

function fromOrderDetail(detail: OrderDetail): OrderFormState {
  const placed = detail.placed_at ? new Date(detail.placed_at) : null;
  const placedLocal = placed && !Number.isNaN(placed.getTime()) ? `${placed.getFullYear()}-${String(placed.getMonth() + 1).padStart(2, "0")}-${String(placed.getDate()).padStart(2, "0")}T${String(placed.getHours()).padStart(2, "0")}:${String(placed.getMinutes()).padStart(2, "0")}` : nowIsoLocal();

  return {
    patient_id: detail.patient_id || "",
    pharmacy_id: detail.pharmacy_id || "",
    status: detail.status || "draft",
    fulfillment_status: detail.fulfillment_status || "pending",
    currency: "usd",
    placed_at: placedLocal,
    metadata_json: JSON.stringify(detail.metadata || {}, null, 2),
    discount_code: "",
    state_code: "",
    auto_dispatch: false,
    items: (detail.order_items || []).map((item) => ({
      local_id: itemLocalId(),
      id: item.id,
      package_id: item.package_id,
      medication_id: item.medication_id,
      parent_order_item_id: item.parent_order_item_id,
      item_type: (item.item_type as ItemType) || "addon",
      is_primary: Boolean(item.is_primary),
      title_snapshot: item.title_snapshot || "",
      sku_snapshot: item.sku_snapshot || "",
      quantity: Number(item.quantity || 1),
      unit_price_cents: Number(item.unit_price_cents || 0),
      discount_cents: Number(item.discount_cents || 0),
      metadata: (item.metadata as Record<string, unknown>) || {}
    }))
  };
}

export default function OrderWorkbenchPage({ mode, id }: { mode: Mode; id?: string }) {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(mode === "edit");
  const [saving, setSaving] = useState(false);
  const [sending, setSending] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [catalog, setCatalog] = useState<CatalogPayload | null>(null);
  const [patients, setPatients] = useState<PatientRecord[]>([]);
  const [orderDetail, setOrderDetail] = useState<OrderDetail | null>(null);
  const [form, setForm] = useState<OrderFormState>(defaultFormState());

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
    try {
      await fetchDashboardMe(token);
      const [cat, pts, detail] = await Promise.all([
        fetchCatalog(token),
        fetchPatients(token, { per_page: 200 }),
        mode === "edit" && id ? fetchOrder(token, id) : Promise.resolve(null)
      ]);
      setCatalog(cat);
      setPatients(pts);
      if (detail) {
        setOrderDetail(detail);
        setForm(fromOrderDetail(detail));
      } else {
        setOrderDetail(null);
        setForm(defaultFormState());
      }
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [id, mode, token]);

  useEffect(() => {
    loadPage().catch(() => undefined);
  }, [loadPage]);

  const medications = useMemo(() => catalog?.medications || [], [catalog]);
  const packages = useMemo(() => catalog?.packages || [], [catalog]);
  const pharmacies = useMemo(() => catalog?.pharmacies || [], [catalog]);

  const patientById = useMemo(() => new Map(patients.map((p) => [p.id, p])), [patients]);
  const pharmacyById = useMemo(() => new Map(pharmacies.map((p) => [p.id, p])), [pharmacies]);

  const selectedPatient = form.patient_id ? patientById.get(form.patient_id) : undefined;

  const subtotalCents = useMemo(
    () => form.items.reduce((sum, item) => sum + Math.max((Number(item.unit_price_cents) || 0) * Math.max(Number(item.quantity) || 1, 1), 0), 0),
    [form.items]
  );

  const itemDiscountCents = useMemo(
    () => form.items.reduce((sum, item) => sum + Math.max(Number(item.discount_cents) || 0, 0), 0),
    [form.items]
  );

  const estimatedTotalCents = Math.max(subtotalCents - itemDiscountCents, 0);

  const pageTitle = mode === "create" ? "Create Order" : "Order Review";

  const setItem = (localId: string, updater: (item: EditableItem) => EditableItem) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((item) => (item.local_id === localId ? updater(item) : item))
    }));
  };

  const ensureSinglePrimary = (localId: string, next: boolean) => {
    setForm((prev) => ({
      ...prev,
      items: prev.items.map((item) => {
        if (item.local_id === localId) return { ...item, is_primary: next };
        if (next && item.is_primary) return { ...item, is_primary: false };
        return item;
      })
    }));
  };

  const applyMedication = (localId: string, medicationId: string) => {
    const medication = medications.find((m) => m.id === medicationId);
    setItem(localId, (item) => ({
      ...item,
      medication_id: medicationId || undefined,
      package_id: item.item_type === "package" ? item.package_id : undefined,
      title_snapshot: medication?.name || item.title_snapshot || "",
      item_type: item.item_type === "package" ? "package" : "medication"
    }));
  };

  const applyPackage = (localId: string, packageId: string) => {
    const pkg = packages.find((p) => p.id === packageId);
    setItem(localId, (item) => ({
      ...item,
      package_id: packageId || undefined,
      item_type: "package",
      title_snapshot: pkg?.name || item.title_snapshot || "",
      unit_price_cents: Number(pkg?.base_price_cents || item.unit_price_cents || 0)
    }));
    if (pkg?.pharmacy && !form.pharmacy_id) {
      const match = pharmacies.find((p) => p.name === pkg.pharmacy);
      if (match) setForm((prev) => ({ ...prev, pharmacy_id: match.id }));
    }
  };

  const addItem = () => {
    setForm((prev) => ({ ...prev, items: [...prev.items, defaultItem()] }));
  };

  const removeItem = (localId: string) => {
    setForm((prev) => {
      const next = prev.items.filter((item) => item.local_id !== localId);
      return { ...prev, items: next.length ? next : [defaultItem()] };
    });
  };

  const toPayload = (): OrderUpsertPayload => {
    const metadata = safeJsonObject(form.metadata_json);
    return {
      patient_id: form.patient_id || undefined,
      pharmacy_id: form.pharmacy_id || undefined,
      status: form.status,
      fulfillment_status: form.fulfillment_status,
      currency: form.currency || "usd",
      placed_at: form.placed_at ? new Date(form.placed_at).toISOString() : undefined,
      metadata,
      discount_code: form.discount_code || undefined,
      state_code: form.state_code || undefined,
      auto_dispatch: form.auto_dispatch,
      items: form.items.map((item) => ({
        id: item.id,
        package_id: item.package_id || undefined,
        medication_id: item.medication_id || undefined,
        parent_order_item_id: item.parent_order_item_id || undefined,
        item_type: item.item_type,
        is_primary: item.is_primary,
        sku_snapshot: item.sku_snapshot || undefined,
        title_snapshot: item.title_snapshot || undefined,
        quantity: Math.max(Number(item.quantity) || 1, 1),
        unit_price_cents: Math.max(Number(item.unit_price_cents) || 0, 0),
        discount_cents: Math.max(Number(item.discount_cents) || 0, 0),
        total_cents: Math.max((Number(item.unit_price_cents) || 0) * Math.max(Number(item.quantity) || 1, 1) - (Number(item.discount_cents) || 0), 0),
        metadata: item.metadata
      }))
    };
  };

  const validateBeforeSave = (): string | null => {
    if (!form.patient_id) return "Select a patient.";
    if (!form.items.length) return "Add at least one order item.";
    if (form.items.some((item) => !item.title_snapshot.trim())) return "Every order item needs a title.";
    if (form.items.some((item) => (Number(item.quantity) || 0) <= 0)) return "Quantity must be greater than zero.";
    return null;
  };

  const handleSave = async () => {
    if (!token) return;
    const validationError = validateBeforeSave();
    if (validationError) {
      setErrorMessage(validationError);
      return;
    }

    setSaving(true);
    setMessage("");
    setErrorMessage("");
    try {
      const payload = toPayload();
      if (mode === "create") {
        const created = await createOrder(token, payload);
        setMessage("Order created.");
        router.replace(`/dashboard/orders/${created.id}`);
        return;
      }

      if (!id) return;
      const updated = await updateOrder(token, id, payload);
      setOrderDetail(updated);
      setForm(fromOrderDetail(updated));
      setMessage("Order updated.");
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const handleSendToPharmacy = async (force = false) => {
    if (!token || !id) return;
    const ok = window.confirm(force ? "Send this order to pharmacy again and bypass idempotency checks?" : "Send this order to pharmacy now?");
    if (!ok) return;

    setSending(true);
    setMessage("");
    setErrorMessage("");
    try {
      await dispatchOrder(token, id, { force });
      setMessage(force ? "Order re-dispatch queued." : "Order dispatch queued.");
      const refreshed = await fetchOrder(token, id);
      setOrderDetail(refreshed);
      setForm(fromOrderDetail(refreshed));
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setSending(false);
    }
  };

  if (loading) {
    return (
      <main className="min-h-screen bg-[#f5f7fb] p-6">
        <section className="mx-auto max-w-[1400px] rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">Loading order workspace...</section>
      </main>
    );
  }

  return (
    <main className="min-h-screen bg-[#f5f7fb] text-slate-900">
      <div className="mx-auto max-w-[1480px] p-4 sm:p-6 lg:p-8">
        <header className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-[0.16em] text-slate-500">Order Management</p>
              <h1 className="text-2xl font-semibold">{pageTitle}</h1>
              <p className="text-sm text-slate-600">
                {mode === "create" ? "Create and review an order before dispatching to pharmacy." : `Status: ${form.status} · Fulfillment: ${form.fulfillment_status}`}
              </p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link href="/dashboard/orders" className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">Back to Orders</Link>
              <button type="button" className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" onClick={handleSave} disabled={saving}>
                {saving ? "Saving..." : mode === "create" ? "Create Order" : "Save Changes"}
              </button>
              {mode === "edit" && id ? (
                <>
                  <button type="button" className="rounded-xl bg-slate-900 px-3 py-2 text-sm text-white" onClick={() => handleSendToPharmacy(false)} disabled={sending}>
                    {sending ? "Queueing..." : "Review & Send to Pharmacy"}
                  </button>
                  <button type="button" className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" onClick={() => handleSendToPharmacy(true)} disabled={sending}>
                    Send Again
                  </button>
                </>
              ) : null}
            </div>
          </div>
        </header>

        {message ? <p className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{message}</p> : null}
        {errorMessage ? <p className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{errorMessage}</p> : null}

        <section className="grid gap-4 xl:grid-cols-[1.4fr_1fr]">
          <article className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-lg font-semibold">Order Details</h2>
            <div className="grid gap-3 md:grid-cols-2">
              <label className="text-sm">
                <span className="mb-1 block text-slate-600">Patient</span>
                <select
                  className="w-full rounded-xl border border-slate-300 px-3 py-2"
                  value={form.patient_id}
                  onChange={(event) => setForm((prev) => ({ ...prev, patient_id: event.target.value }))}
                >
                  <option value="">Select patient</option>
                  {patients.map((patient) => {
                    const name = [patient.first_name, patient.last_name].filter(Boolean).join(" ").trim();
                    return (
                      <option key={patient.id} value={patient.id}>
                        {name || patient.email} {name ? `(${patient.email})` : ""}
                      </option>
                    );
                  })}
                </select>
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-slate-600">Pharmacy</span>
                <select className="w-full rounded-xl border border-slate-300 px-3 py-2" value={form.pharmacy_id} onChange={(event) => setForm((prev) => ({ ...prev, pharmacy_id: event.target.value }))}>
                  <option value="">Select pharmacy</option>
                  {pharmacies.map((pharmacy) => (
                    <option key={pharmacy.id} value={pharmacy.id}>{pharmacy.name}</option>
                  ))}
                </select>
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-slate-600">Order Status</span>
                <select className="w-full rounded-xl border border-slate-300 px-3 py-2" value={form.status} onChange={(event) => setForm((prev) => ({ ...prev, status: event.target.value }))}>
                  {ORDER_STATUSES.map((status) => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-slate-600">Fulfillment Status</span>
                <select className="w-full rounded-xl border border-slate-300 px-3 py-2" value={form.fulfillment_status} onChange={(event) => setForm((prev) => ({ ...prev, fulfillment_status: event.target.value }))}>
                  {FULFILLMENT_STATUSES.map((status) => (
                    <option key={status} value={status}>{status}</option>
                  ))}
                </select>
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-slate-600">Placed At</span>
                <input type="datetime-local" className="w-full rounded-xl border border-slate-300 px-3 py-2" value={form.placed_at} onChange={(event) => setForm((prev) => ({ ...prev, placed_at: event.target.value }))} />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-slate-600">State Code (pricing)</span>
                <input className="w-full rounded-xl border border-slate-300 px-3 py-2 uppercase" value={form.state_code} maxLength={2} onChange={(event) => setForm((prev) => ({ ...prev, state_code: event.target.value.toUpperCase() }))} placeholder="CA" />
              </label>
              <label className="text-sm md:col-span-2">
                <span className="mb-1 block text-slate-600">Promo / Discount Code</span>
                <input className="w-full rounded-xl border border-slate-300 px-3 py-2" value={form.discount_code} onChange={(event) => setForm((prev) => ({ ...prev, discount_code: event.target.value }))} placeholder="Optional" />
              </label>
            </div>

            <div>
              <label className="mb-1 block text-sm font-medium text-slate-700">Order Metadata (JSON)</label>
              <textarea className="min-h-28 w-full rounded-xl border border-slate-300 p-3 font-mono text-xs" value={form.metadata_json} onChange={(event) => setForm((prev) => ({ ...prev, metadata_json: event.target.value }))} />
            </div>
          </article>

          <article className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
            <h2 className="text-lg font-semibold">Review</h2>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
              <p className="text-slate-600">Patient</p>
              <p className="font-medium text-slate-900">{selectedPatient ? ([selectedPatient.first_name, selectedPatient.last_name].filter(Boolean).join(" ").trim() || selectedPatient.email) : "Not selected"}</p>
              <p className="text-slate-600">{selectedPatient?.email || "-"}</p>
              <p className="text-slate-600">{selectedPatient?.phone || "-"}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
              <p className="text-slate-600">Pharmacy</p>
              <p className="font-medium text-slate-900">{form.pharmacy_id ? (pharmacyById.get(form.pharmacy_id)?.name || "Unknown pharmacy") : "Not selected"}</p>
            </div>
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
              <p className="text-slate-600">Pricing Snapshot</p>
              <p>Subtotal: <span className="font-semibold">{money(subtotalCents)}</span></p>
              <p>Item discounts: <span className="font-semibold">{money(itemDiscountCents)}</span></p>
              <p>Estimated total: <span className="font-semibold">{money(estimatedTotalCents)}</span></p>
            </div>

            {orderDetail?.dispatches?.length ? (
              <div className="rounded-xl border border-slate-200 bg-slate-50 p-3 text-sm">
                <p className="mb-2 text-slate-600">Dispatch History</p>
                <div className="space-y-2">
                  {orderDetail.dispatches.map((dispatch, index) => (
                    <div key={`${dispatch.status}-${dispatch.external_order_id || "na"}-${index}`} className="rounded-lg border border-slate-200 bg-white px-2 py-1">
                      <p className="font-medium text-slate-900">{dispatch.status}</p>
                      <p className="text-xs text-slate-600">{dispatch.external_order_id ? `External: ${dispatch.external_order_id}` : "No external order id yet"}</p>
                      <p className="text-xs text-slate-600">{dispatch.dispatched_at ? new Date(dispatch.dispatched_at).toLocaleString() : "Not dispatched yet"}</p>
                      {dispatch.last_error ? <p className="text-xs text-rose-700">{dispatch.last_error}</p> : null}
                    </div>
                  ))}
                </div>
              </div>
            ) : null}
          </article>
        </section>

        <section className="mt-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="mb-3 flex items-center justify-between">
            <h2 className="text-lg font-semibold">Order Items</h2>
            <button type="button" className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" onClick={addItem}>Add Item</button>
          </div>

          <div className="space-y-3">
            {form.items.map((item) => {
              const rowTotal = Math.max((Number(item.unit_price_cents) || 0) * Math.max(Number(item.quantity) || 1, 1) - (Number(item.discount_cents) || 0), 0);
              return (
                <article key={item.local_id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <div className="grid gap-3 md:grid-cols-6">
                    <label className="text-sm">
                      <span className="mb-1 block text-slate-600">Type</span>
                      <select className="w-full rounded-xl border border-slate-300 px-3 py-2" value={item.item_type} onChange={(event) => setItem(item.local_id, (current) => ({ ...current, item_type: event.target.value as ItemType }))}>
                        <option value="package">Package</option>
                        <option value="medication">Medication</option>
                        <option value="addon">Add-on</option>
                      </select>
                    </label>

                    <label className="text-sm md:col-span-2">
                      <span className="mb-1 block text-slate-600">Package</span>
                      <select className="w-full rounded-xl border border-slate-300 px-3 py-2" value={item.package_id || ""} onChange={(event) => applyPackage(item.local_id, event.target.value)}>
                        <option value="">None</option>
                        {packages.map((pkg) => (
                          <option key={pkg.id} value={pkg.id}>{pkg.name}</option>
                        ))}
                      </select>
                    </label>

                    <label className="text-sm md:col-span-2">
                      <span className="mb-1 block text-slate-600">Medication</span>
                      <select className="w-full rounded-xl border border-slate-300 px-3 py-2" value={item.medication_id || ""} onChange={(event) => applyMedication(item.local_id, event.target.value)}>
                        <option value="">None</option>
                        {medications.map((med) => (
                          <option key={med.id} value={med.id}>{med.name}</option>
                        ))}
                      </select>
                    </label>

                    <label className="inline-flex items-end gap-2 text-sm">
                      <input type="checkbox" checked={item.is_primary} onChange={(event) => ensureSinglePrimary(item.local_id, event.target.checked)} /> Primary
                    </label>

                    <label className="text-sm md:col-span-2">
                      <span className="mb-1 block text-slate-600">Title</span>
                      <input className="w-full rounded-xl border border-slate-300 px-3 py-2" value={item.title_snapshot} onChange={(event) => setItem(item.local_id, (current) => ({ ...current, title_snapshot: event.target.value }))} />
                    </label>

                    <label className="text-sm">
                      <span className="mb-1 block text-slate-600">SKU</span>
                      <input className="w-full rounded-xl border border-slate-300 px-3 py-2" value={item.sku_snapshot} onChange={(event) => setItem(item.local_id, (current) => ({ ...current, sku_snapshot: event.target.value }))} />
                    </label>

                    <label className="text-sm">
                      <span className="mb-1 block text-slate-600">Qty</span>
                      <input type="number" min={1} className="w-full rounded-xl border border-slate-300 px-3 py-2" value={item.quantity} onChange={(event) => setItem(item.local_id, (current) => ({ ...current, quantity: Math.max(Number(event.target.value) || 1, 1) }))} />
                    </label>

                    <label className="text-sm">
                      <span className="mb-1 block text-slate-600">Unit Price (cents)</span>
                      <input type="number" min={0} className="w-full rounded-xl border border-slate-300 px-3 py-2" value={item.unit_price_cents} onChange={(event) => setItem(item.local_id, (current) => ({ ...current, unit_price_cents: Math.max(Number(event.target.value) || 0, 0) }))} />
                    </label>

                    <label className="text-sm">
                      <span className="mb-1 block text-slate-600">Discount (cents)</span>
                      <input type="number" min={0} className="w-full rounded-xl border border-slate-300 px-3 py-2" value={item.discount_cents} onChange={(event) => setItem(item.local_id, (current) => ({ ...current, discount_cents: Math.max(Number(event.target.value) || 0, 0) }))} />
                    </label>

                    <div className="text-sm">
                      <span className="mb-1 block text-slate-600">Row total</span>
                      <div className="rounded-xl border border-slate-300 bg-white px-3 py-2 font-medium text-slate-900">{money(rowTotal)}</div>
                    </div>
                  </div>

                  <div className="mt-3 flex justify-end">
                    <button type="button" className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-sm text-rose-700" onClick={() => removeItem(item.local_id)}>Remove item</button>
                  </div>
                </article>
              );
            })}
          </div>
        </section>
      </div>
    </main>
  );
}
