"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  createPackage,
  DASHBOARD_TOKEN_STORAGE_KEY,
  fetchCatalog,
  fetchDashboardMe,
  fetchPackage,
  getErrorMessage,
  updatePackage,
  type CatalogPayload,
  type PackageDetail
} from "@/lib/dashboard-api";

type Mode = "create" | "edit";

type PackageItemDraft = {
  local_id: string;
  id?: string;
  item_type: string;
  title: string;
  sku: string;
  quantity: number;
  is_primary: boolean;
  position: number;
  medication_id?: string;
  unit_price_cents: number;
};

type PackageFormState = {
  name: string;
  service_type: string;
  starter_package: boolean;
  active: boolean;
  pharmacy_id: string;
  items: PackageItemDraft[];
};

function localId(): string {
  return `pkg-item-${Math.random().toString(36).slice(2, 10)}`;
}

function money(cents: number): string {
  return `$${(Number(cents || 0) / 100).toFixed(2)}`;
}

function defaultItem(position = 0): PackageItemDraft {
  return {
    local_id: localId(),
    item_type: "medication",
    title: "",
    sku: "",
    quantity: 1,
    is_primary: position === 0,
    position,
    medication_id: undefined,
    unit_price_cents: 0
  };
}

function defaultForm(): PackageFormState {
  return {
    name: "",
    service_type: "weight_loss",
    starter_package: false,
    active: true,
    pharmacy_id: "",
    items: [defaultItem(0)]
  };
}

function fromPackage(detail: PackageDetail): PackageFormState {
  const items = (detail.items || []).map((item, index) => ({
    local_id: localId(),
    id: item.id,
    item_type: item.item_type || "medication",
    title: item.title || item.medication?.name || "",
    sku: item.sku || "",
    quantity: Number(item.quantity || 1),
    is_primary: Boolean(item.is_primary),
    position: Number(item.position || index),
    medication_id: item.medication_id,
    unit_price_cents: Number(item.unit_price_cents || 0)
  }));

  return {
    name: detail.name || "",
    service_type: detail.service_type || "weight_loss",
    starter_package: Boolean(detail.starter_package),
    active: detail.active !== false,
    pharmacy_id: detail.pharmacy_id || "",
    items: items.length ? items : [defaultItem(0)]
  };
}

export default function PackageShowPage({ mode, id }: { mode: Mode; id?: string }) {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(mode === "edit");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [catalog, setCatalog] = useState<CatalogPayload | null>(null);
  const [record, setRecord] = useState<PackageDetail | null>(null);
  const [form, setForm] = useState<PackageFormState>(defaultForm());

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
      const [catalogData, packageData] = await Promise.all([
        fetchCatalog(token),
        mode === "edit" && id ? fetchPackage(token, id) : Promise.resolve(null)
      ]);

      setCatalog(catalogData);
      if (packageData) {
        setRecord(packageData);
        setForm(fromPackage(packageData));
      } else {
        setRecord(null);
        setForm(defaultForm());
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

  const pharmacies = useMemo(() => catalog?.pharmacies || [], [catalog]);
  const medications = useMemo(() => catalog?.medications || [], [catalog]);

  const pharmacyById = useMemo(() => {
    const map = new Map<string, NonNullable<CatalogPayload["pharmacies"]>[number]>();
    pharmacies.forEach((pharmacy) => map.set(pharmacy.id, pharmacy));
    return map;
  }, [pharmacies]);

  const medicationById = useMemo(() => {
    const map = new Map<string, NonNullable<CatalogPayload["medications"]>[number]>();
    medications.forEach((medication) => map.set(medication.id, medication));
    return map;
  }, [medications]);

  const selectedPharmacy = form.pharmacy_id ? pharmacyById.get(form.pharmacy_id) : undefined;

  const availableMedications = useMemo(() => {
    if (!selectedPharmacy?.medication_ids?.length) return medications;
    const allowed = new Set(selectedPharmacy.medication_ids);
    return medications.filter((medication) => allowed.has(medication.id));
  }, [medications, selectedPharmacy]);

  const invalidMedicationNames = useMemo(() => {
    if (!selectedPharmacy?.medication_ids?.length) return [];
    const allowed = new Set(selectedPharmacy.medication_ids);
    return form.items
      .filter((item) => item.medication_id && !allowed.has(item.medication_id))
      .map((item) => medicationById.get(item.medication_id || "")?.name || "Unknown medication");
  }, [form.items, medicationById, selectedPharmacy]);

  const calculatedBasePriceCents = useMemo(
    () =>
      form.items.reduce(
        (sum, item) => sum + (Math.max(Number(item.quantity) || 1, 1) * Math.max(Number(item.unit_price_cents) || 0, 0)),
        0
      ),
    [form.items]
  );

  const saveRecord = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!token) return;

    if (!form.name.trim()) {
      setErrorMessage("Package name is required.");
      return;
    }

    if (!form.pharmacy_id) {
      setErrorMessage("Pharmacy is required.");
      return;
    }

    const normalizedItems = form.items
      .filter((item) => item.title.trim() || item.medication_id)
      .map((item, index) => ({
        id: item.id,
        item_type: item.item_type || "medication",
        title: item.title.trim() || medicationById.get(item.medication_id || "")?.name || "Package item",
        sku: item.sku.trim() || undefined,
        quantity: Math.max(Number(item.quantity) || 1, 1),
        is_primary: Boolean(item.is_primary),
        position: index,
        medication_id: item.medication_id || undefined,
        unit_price_cents: Math.max(Number(item.unit_price_cents) || 0, 0)
      }));

    if (!normalizedItems.length) {
      setErrorMessage("Add at least one medication/item in the package.");
      return;
    }

    setSaving(true);
    setErrorMessage("");
    setMessage("");

    try {
      if (mode === "create") {
        const created = await createPackage(token, {
          name: form.name.trim(),
          service_type: form.service_type.trim() || "weight_loss",
          base_price_cents: calculatedBasePriceCents,
          starter_package: form.starter_package,
          active: form.active,
          pharmacy_id: form.pharmacy_id,
          items: normalizedItems
        });

        setMessage("Package created.");
        router.push(`/dashboard/packages/${created.id}`);
        return;
      }

      if (!id) return;
      const updated = await updatePackage(token, id, {
        name: form.name.trim(),
        service_type: form.service_type.trim() || "weight_loss",
        base_price_cents: calculatedBasePriceCents,
        starter_package: form.starter_package,
        active: form.active,
        pharmacy_id: form.pharmacy_id,
        items: normalizedItems
      });

      setRecord(updated);
      setForm(fromPackage(updated));
      setMessage("Package updated.");
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const setItem = (localIdValue: string, updater: (current: PackageItemDraft) => PackageItemDraft) => {
    setForm((current) => ({
      ...current,
      items: current.items.map((item) => (item.local_id === localIdValue ? updater(item) : item))
    }));
  };

  const addItem = () => {
    setForm((current) => ({
      ...current,
      items: [...current.items, defaultItem(current.items.length)]
    }));
  };

  const removeItem = (localIdValue: string) => {
    setForm((current) => {
      const nextItems = current.items.filter((item) => item.local_id !== localIdValue);
      return {
        ...current,
        items: nextItems.length ? nextItems : [defaultItem(0)]
      };
    });
  };

  const setPrimaryItem = (localIdValue: string, isPrimary: boolean) => {
    setForm((current) => ({
      ...current,
      items: current.items.map((item) => {
        if (item.local_id === localIdValue) return { ...item, is_primary: isPrimary };
        if (isPrimary && item.is_primary) return { ...item, is_primary: false };
        return item;
      })
    }));
  };

  const handlePharmacyChange = (nextPharmacyId: string) => {
    const nextPharmacy = pharmacyById.get(nextPharmacyId);
    const allowedMedicationIds = new Set(nextPharmacy?.medication_ids || []);
    let clearedCount = 0;

    setForm((current) => {
      const nextItems = current.items.map((item) => {
        if (!item.medication_id) return item;
        if (!allowedMedicationIds.size || allowedMedicationIds.has(item.medication_id)) return item;

        clearedCount += 1;
        return {
          ...item,
          medication_id: undefined,
          title: item.item_type === "medication" ? "" : item.title
        };
      });

      return {
        ...current,
        pharmacy_id: nextPharmacyId,
        items: nextItems
      };
    });

    if (clearedCount > 0) {
      setErrorMessage("");
      setMessage(`${clearedCount} medication item(s) were cleared because they are not available in the selected pharmacy.`);
    }
  };

  const title = mode === "create" ? "Create Package" : record?.name || "Package";

  return (
    <main className="min-h-screen bg-[#f5f7fb] text-slate-900">
      <div className="mx-auto max-w-[1420px] p-4 sm:p-6 lg:p-8">
        <header className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-[0.16em] text-slate-500">Catalog</p>
              <h1 className="text-2xl font-semibold">{title}</h1>
              <p className="text-sm text-slate-600">Attach package medications from the global medication listing and a pharmacy.</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link href="/dashboard/catalog" className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">Back to Catalog</Link>
              <button type="button" className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm" onClick={() => loadPage()}>
                Refresh
              </button>
            </div>
          </div>
        </header>

        {message ? <p className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{message}</p> : null}
        {errorMessage ? <p className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{errorMessage}</p> : null}

        {loading ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">Loading package details...</section>
        ) : (
          <form className="grid gap-4 xl:grid-cols-[1.05fr_1.4fr]" onSubmit={saveRecord}>
            <article className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <h2 className="text-lg font-semibold">Package Details</h2>

              <label className="text-sm">
                <span className="mb-1 block text-xs uppercase tracking-wide text-slate-500">Package Name</span>
                <input
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  value={form.name}
                  onChange={(event) => setForm((current) => ({ ...current, name: event.target.value }))}
                  placeholder="Semaglutide Starter"
                />
              </label>

              <div className="grid gap-3 md:grid-cols-2">
                <label className="text-sm">
                  <span className="mb-1 block text-xs uppercase tracking-wide text-slate-500">Service Type</span>
                  <input
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                    value={form.service_type}
                    onChange={(event) => setForm((current) => ({ ...current, service_type: event.target.value }))}
                    placeholder="weight_loss"
                  />
                </label>

                <label className="text-sm">
                  <span className="mb-1 block text-xs uppercase tracking-wide text-slate-500">Base Price (cents)</span>
                  <input
                    className="w-full rounded-lg border border-slate-300 px-3 py-2"
                    value={calculatedBasePriceCents}
                    readOnly
                  />
                  <p className="mt-1 text-xs text-slate-500">{money(calculatedBasePriceCents)} (auto-calculated from items)</p>
                </label>
              </div>

              <label className="text-sm">
                <span className="mb-1 block text-xs uppercase tracking-wide text-slate-500">Pharmacy</span>
                <select
                  className="w-full rounded-lg border border-slate-300 px-3 py-2"
                  value={form.pharmacy_id}
                  onChange={(event) => handlePharmacyChange(event.target.value)}
                >
                  <option value="">Select pharmacy</option>
                  {pharmacies.map((pharmacy) => (
                    <option key={pharmacy.id} value={pharmacy.id}>{pharmacy.name}</option>
                  ))}
                </select>
              </label>

              {selectedPharmacy ? (
                <div className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                  <p className="text-sm font-semibold text-slate-900">{selectedPharmacy.name}</p>
                  <p className="text-xs text-slate-600">
                    {selectedPharmacy.fulfillment_mode || "manual"} · {(selectedPharmacy.states || []).length} states · {(selectedPharmacy.medication_ids || []).length} medications
                  </p>
                  {selectedPharmacy.thumbnail_url ? (
                    <img src={selectedPharmacy.thumbnail_url} alt={selectedPharmacy.name} className="mt-2 h-14 w-14 rounded-md border border-slate-200 object-cover" />
                  ) : null}
                </div>
              ) : null}

              <div className="grid gap-2 sm:grid-cols-2">
                <label className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.active}
                    onChange={(event) => setForm((current) => ({ ...current, active: event.target.checked }))}
                  />
                  Active
                </label>
                <label className="inline-flex items-center gap-2 rounded-lg border border-slate-200 bg-slate-50 px-3 py-2 text-sm">
                  <input
                    type="checkbox"
                    checked={form.starter_package}
                    onChange={(event) => setForm((current) => ({ ...current, starter_package: event.target.checked }))}
                  />
                  Starter package
                </label>
              </div>

              <button type="submit" className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white" disabled={saving}>
                {saving ? "Saving..." : mode === "create" ? "Create Package" : "Save Package"}
              </button>
            </article>

            <article className="space-y-3 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="flex flex-wrap items-center justify-between gap-2">
                <h2 className="text-lg font-semibold">Package Medications</h2>
                <button type="button" className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm" onClick={addItem}>
                  Add medication
                </button>
              </div>

              {invalidMedicationNames.length ? (
                <p className="rounded-lg border border-amber-200 bg-amber-50 px-3 py-2 text-xs text-amber-700">
                  Some selected medications are not available in the chosen pharmacy: {Array.from(new Set(invalidMedicationNames)).join(", ")}
                </p>
              ) : null}

              <div className="space-y-3">
                {form.items.map((item, index) => {
                  const medication = item.medication_id ? medicationById.get(item.medication_id) : undefined;
                  return (
                    <div key={item.local_id} className="rounded-xl border border-slate-200 bg-slate-50 p-3">
                      <div className="grid gap-3 md:grid-cols-[1.6fr_1fr_1fr_1fr]">
                        <label className="text-sm md:col-span-2">
                          <span className="mb-1 block text-xs uppercase tracking-wide text-slate-500">Medication</span>
                          <select
                            className="w-full rounded-lg border border-slate-300 px-3 py-2"
                            value={item.medication_id || ""}
                            onChange={(event) => {
                              const nextMedicationId = event.target.value || undefined;
                              const nextMedication = nextMedicationId ? medicationById.get(nextMedicationId) : undefined;
                              setItem(item.local_id, (current) => ({
                                ...current,
                                medication_id: nextMedicationId,
                                title: nextMedication?.name || current.title
                              }));
                            }}
                          >
                            <option value="">Select medication</option>
                            {availableMedications.map((option) => (
                              <option key={option.id} value={option.id}>{option.name}</option>
                            ))}
                          </select>
                        </label>

                        <label className="text-sm">
                          <span className="mb-1 block text-xs uppercase tracking-wide text-slate-500">Qty</span>
                          <input
                            type="number"
                            min={1}
                            className="w-full rounded-lg border border-slate-300 px-3 py-2"
                            value={item.quantity}
                            onChange={(event) => setItem(item.local_id, (current) => ({ ...current, quantity: Math.max(Number(event.target.value || 1), 1) }))}
                          />
                        </label>

                        <label className="text-sm">
                          <span className="mb-1 block text-xs uppercase tracking-wide text-slate-500">Price (cents)</span>
                          <input
                            type="number"
                            min={0}
                            className="w-full rounded-lg border border-slate-300 px-3 py-2"
                            value={item.unit_price_cents}
                            onChange={(event) => setItem(item.local_id, (current) => ({ ...current, unit_price_cents: Math.max(Number(event.target.value || 0), 0) }))}
                          />
                        </label>

                        <label className="text-sm md:col-span-2">
                          <span className="mb-1 block text-xs uppercase tracking-wide text-slate-500">Title</span>
                          <input
                            className="w-full rounded-lg border border-slate-300 px-3 py-2"
                            value={item.title}
                            onChange={(event) => setItem(item.local_id, (current) => ({ ...current, title: event.target.value }))}
                            placeholder="Medication display title"
                          />
                        </label>

                        <label className="text-sm">
                          <span className="mb-1 block text-xs uppercase tracking-wide text-slate-500">SKU</span>
                          <input
                            className="w-full rounded-lg border border-slate-300 px-3 py-2"
                            value={item.sku}
                            onChange={(event) => setItem(item.local_id, (current) => ({ ...current, sku: event.target.value }))}
                            placeholder="Optional SKU"
                          />
                        </label>

                        <label className="text-sm">
                          <span className="mb-1 block text-xs uppercase tracking-wide text-slate-500">Item Type</span>
                          <select
                            className="w-full rounded-lg border border-slate-300 px-3 py-2"
                            value={item.item_type}
                            onChange={(event) => setItem(item.local_id, (current) => ({ ...current, item_type: event.target.value || "medication" }))}
                          >
                            <option value="medication">medication</option>
                            <option value="addon">addon</option>
                          </select>
                        </label>
                      </div>

                      <div className="mt-3 flex flex-wrap items-center justify-between gap-2">
                        <label className="inline-flex items-center gap-2 text-sm text-slate-700">
                          <input
                            type="checkbox"
                            checked={item.is_primary}
                            onChange={(event) => setPrimaryItem(item.local_id, event.target.checked)}
                          />
                          Primary item
                        </label>
                        <button type="button" className="rounded-lg border border-rose-300 bg-white px-3 py-1.5 text-sm text-rose-600" onClick={() => removeItem(item.local_id)}>
                          Remove
                        </button>
                      </div>

                      {medication?.thumbnail_url ? (
                        <div className="mt-2 flex items-center gap-2 text-xs text-slate-600">
                          <img src={medication.thumbnail_url} alt={medication.name} className="h-10 w-10 rounded border border-slate-200 object-cover" />
                          <span>{medication.name}</span>
                        </div>
                      ) : medication?.name ? <p className="mt-2 text-xs text-slate-600">{medication.name}</p> : null}

                      <p className="mt-1 text-xs text-slate-500">Item #{index + 1}</p>
                    </div>
                  );
                })}
              </div>
            </article>
          </form>
        )}
      </div>
    </main>
  );
}
