"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  addPatientWeight,
  DASHBOARD_TOKEN_STORAGE_KEY,
  createPatient,
  createPatientAddress,
  deletePatientAddress,
  fetchDashboardMe,
  fetchPatient,
  getErrorMessage,
  setPrimaryPatientAddress,
  updatePatientAddress,
  updatePatient,
  type PatientDetail
} from "@/lib/dashboard-api";
import { US_STATES, normalizeUsStateCode, usStateLabel } from "@/lib/us-states";

type Mode = "create" | "edit";

interface PatientFormState {
  first_name: string;
  last_name: string;
  email: string;
  phone: string;
  status: "active" | "inactive" | "archived";
  date_of_birth: string;
  password: string;
  password_confirmation: string;
  address_line1: string;
  address_line2: string;
  city: string;
  state_code: string;
  postal_code: string;
  country_code: string;
}

interface WeightEntryFormState {
  logged_on: string;
  weight_lbs: string;
  source: string;
  notes: string;
}

interface AddressFormState {
  address_type: string;
  line1: string;
  line2: string;
  city: string;
  state_code: string;
  postal_code: string;
  country_code: string;
  is_primary: boolean;
}

function defaultFormState(): PatientFormState {
  return {
    first_name: "",
    last_name: "",
    email: "",
    phone: "",
    status: "active",
    date_of_birth: "",
    password: "",
    password_confirmation: "",
    address_line1: "",
    address_line2: "",
    city: "",
    state_code: "",
    postal_code: "",
    country_code: "US"
  };
}

function defaultWeightEntryState(): WeightEntryFormState {
  return {
    logged_on: new Date().toISOString().slice(0, 10),
    weight_lbs: "",
    source: "consultant",
    notes: ""
  };
}

function defaultAddressFormState(): AddressFormState {
  return {
    address_type: "shipping",
    line1: "",
    line2: "",
    city: "",
    state_code: "",
    postal_code: "",
    country_code: "US",
    is_primary: false
  };
}

function normalizeUsZip(value: string): string {
  const normalized = (value || "").trim();
  return normalized;
}

function validUsZip(value: string): boolean {
  return /^\d{5}(-\d{4})?$/.test(normalizeUsZip(value));
}

function toFormState(detail: PatientDetail): PatientFormState {
  const profile = (detail.profile_data || {}) as Record<string, unknown>;
  const primaryAddress = (detail.addresses || []).find((address) => address.is_primary) || detail.addresses?.[0];

  return {
    first_name: String(profile.first_name || detail.first_name || ""),
    last_name: String(profile.last_name || detail.last_name || ""),
    email: detail.email || "",
    phone: detail.phone || "",
    status: (detail.status as PatientFormState["status"]) || "active",
    date_of_birth: detail.date_of_birth ? String(detail.date_of_birth).slice(0, 10) : "",
    password: "",
    password_confirmation: "",
    address_line1: primaryAddress?.line1 || "",
    address_line2: primaryAddress?.line2 || "",
    city: primaryAddress?.city || "",
    state_code: primaryAddress?.state_code || "",
    postal_code: primaryAddress?.postal_code || "",
    country_code: primaryAddress?.country_code || "US"
  };
}

export default function PatientProfilePage({ mode, id }: { mode: Mode; id?: string }) {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [loading, setLoading] = useState(mode === "edit");
  const [saving, setSaving] = useState(false);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");
  const [patient, setPatient] = useState<PatientDetail | null>(null);
  const [form, setForm] = useState<PatientFormState>(defaultFormState());
  const [weightEntry, setWeightEntry] = useState<WeightEntryFormState>(defaultWeightEntryState());
  const [addressForm, setAddressForm] = useState<AddressFormState>(defaultAddressFormState());
  const [editingAddressId, setEditingAddressId] = useState<string | null>(null);

  useEffect(() => {
    const stored = window.localStorage.getItem(DASHBOARD_TOKEN_STORAGE_KEY) || "";
    if (!stored) {
      router.push("/dashboard");
      return;
    }
    setToken(stored);
  }, [router]);

  const loadPatient = useCallback(async () => {
    if (!token || mode !== "edit" || !id) return;

    setLoading(true);
    setErrorMessage("");

    try {
      await fetchDashboardMe(token);
      const detail = await fetchPatient(token, id);
      setPatient(detail);
      setForm(toFormState(detail));
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [token, mode, id]);

  useEffect(() => {
    loadPatient().catch(() => undefined);
  }, [loadPatient]);

  const pageTitle = useMemo(() => {
    if (mode === "create") return "Add New Patient";
    const full = [form.first_name, form.last_name].filter(Boolean).join(" ").trim();
    return full || patient?.email || "Patient Profile";
  }, [mode, form.first_name, form.last_name, patient?.email]);

  const handleSave = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!token) return;

    if (!form.email.trim()) {
      setErrorMessage("Email is required.");
      return;
    }

    if (mode === "create" && form.password && form.password !== form.password_confirmation) {
      setErrorMessage("Password confirmation does not match.");
      return;
    }

    const createState = normalizeUsStateCode(form.state_code);
    const createZip = normalizeUsZip(form.postal_code);
    if (mode === "create" && form.address_line1 && (!createState || !validUsZip(createZip))) {
      setErrorMessage("Use a valid US state and ZIP code (12345 or 12345-6789).");
      return;
    }

    setSaving(true);
    setMessage("");
    setErrorMessage("");

    const payload = {
      email: form.email.trim(),
      phone: form.phone.trim() || undefined,
      status: form.status,
      date_of_birth: form.date_of_birth || undefined,
      password: form.password || undefined,
      password_confirmation: form.password_confirmation || undefined,
      profile_data: {
        first_name: form.first_name.trim(),
        last_name: form.last_name.trim()
      },
      address: mode === "create" && form.address_line1 && form.city && form.state_code && form.postal_code
        ? {
            address_type: "shipping",
            line1: form.address_line1,
            line2: form.address_line2 || undefined,
            city: form.city,
            state_code: createState,
            postal_code: createZip,
            country_code: "US"
          }
        : undefined
    };

    try {
      if (mode === "create") {
        const created = await createPatient(token, payload);
        setMessage("Patient created successfully.");
        router.push(`/dashboard/patients/${created.id}`);
        return;
      }

      if (!id) return;
      const updated = await updatePatient(token, id, payload);
      setPatient(updated);
      setForm(toFormState(updated));
      setMessage("Patient profile updated.");
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const resetAddressForm = () => {
    setAddressForm(defaultAddressFormState());
    setEditingAddressId(null);
  };

  const handleAddressSubmit = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!token || !id || mode !== "edit") return;
    if (!addressForm.line1 || !addressForm.city || !addressForm.state_code || !addressForm.postal_code) {
      setErrorMessage("Address line, city, state and postal code are required.");
      return;
    }
    const normalizedState = normalizeUsStateCode(addressForm.state_code);
    const normalizedZip = normalizeUsZip(addressForm.postal_code);
    if (!normalizedState || !validUsZip(normalizedZip)) {
      setErrorMessage("Use a valid US state and ZIP code (12345 or 12345-6789).");
      return;
    }

    setSaving(true);
    setMessage("");
    setErrorMessage("");
    try {
      const payload = {
        address_type: addressForm.address_type,
        line1: addressForm.line1,
        line2: addressForm.line2 || undefined,
        city: addressForm.city,
        state_code: normalizedState,
        postal_code: normalizedZip,
        country_code: "US",
        is_primary: addressForm.is_primary
      };

      if (editingAddressId) {
        await updatePatientAddress(token, id, editingAddressId, payload);
      } else {
        await createPatientAddress(token, id, payload);
      }

      const refreshed = await fetchPatient(token, id);
      setPatient(refreshed);
      setForm(toFormState(refreshed));
      resetAddressForm();
      setMessage(editingAddressId ? "Address updated." : "Address added.");
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const beginEditAddress = (address: NonNullable<PatientDetail["addresses"]>[number]) => {
    setEditingAddressId(address.id || null);
    setAddressForm({
      address_type: address.address_type || "shipping",
      line1: address.line1 || "",
      line2: address.line2 || "",
      city: address.city || "",
      state_code: address.state_code || "",
      postal_code: address.postal_code || "",
      country_code: address.country_code || "US",
      is_primary: Boolean(address.is_primary)
    });
  };

  const handleSetPrimaryAddress = async (addressId: string) => {
    if (!token || !id || mode !== "edit") return;
    setSaving(true);
    setMessage("");
    setErrorMessage("");
    try {
      await setPrimaryPatientAddress(token, id, addressId);
      const refreshed = await fetchPatient(token, id);
      setPatient(refreshed);
      setForm(toFormState(refreshed));
      setMessage("Primary address updated.");
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const handleDeleteAddress = async (addressId: string) => {
    if (!token || !id || mode !== "edit") return;
    if (!window.confirm("Delete this address?")) return;
    setSaving(true);
    setMessage("");
    setErrorMessage("");
    try {
      await deletePatientAddress(token, id, addressId);
      const refreshed = await fetchPatient(token, id);
      setPatient(refreshed);
      setForm(toFormState(refreshed));
      if (editingAddressId === addressId) resetAddressForm();
      setMessage("Address deleted.");
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  const handleAddWeight = async (event: React.FormEvent) => {
    event.preventDefault();
    if (!token || !id || mode !== "edit") return;

    const weight = Number(weightEntry.weight_lbs);
    if (!weightEntry.logged_on || Number.isNaN(weight) || weight <= 0) {
      setErrorMessage("Valid date and weight are required.");
      return;
    }

    setSaving(true);
    setMessage("");
    setErrorMessage("");

    try {
      await addPatientWeight(token, id, {
        logged_on: weightEntry.logged_on,
        weight_lbs: weight,
        source: weightEntry.source || undefined,
        notes: weightEntry.notes || undefined
      });
      const refreshed = await fetchPatient(token, id);
      setPatient(refreshed);
      setForm(toFormState(refreshed));
      setWeightEntry(defaultWeightEntryState());
      setMessage("Weight entry added.");
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setSaving(false);
    }
  };

  return (
    <main className="min-h-screen bg-[#f5f7fb] text-slate-900">
      <div className="mx-auto max-w-[1150px] p-4 sm:p-6 lg:p-8">
        <header className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-[0.16em] text-slate-500">Patient Profile</p>
              <h1 className="text-2xl font-semibold">{pageTitle}</h1>
              <p className="text-sm text-slate-600">{mode === "create" ? "Create patient account and profile" : `${patient?.email || "-"} · ${patient?.status || "-"}`}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link href="/dashboard/patients" className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
                Back to Patients
              </Link>
            </div>
          </div>
        </header>

        {message ? <p className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{message}</p> : null}
        {errorMessage ? <p className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{errorMessage}</p> : null}

        {loading ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">Loading patient profile...</section>
        ) : (
          <form className="space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm" onSubmit={handleSave}>
            <div className="grid gap-4 md:grid-cols-2">
              <label className="text-sm">
                <span className="mb-1 block text-slate-600">First name</span>
                <input className="w-full rounded-xl border border-slate-300 px-3 py-2" value={form.first_name} onChange={(e) => setForm((c) => ({ ...c, first_name: e.target.value }))} />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-slate-600">Last name</span>
                <input className="w-full rounded-xl border border-slate-300 px-3 py-2" value={form.last_name} onChange={(e) => setForm((c) => ({ ...c, last_name: e.target.value }))} />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-slate-600">Email</span>
                <input type="email" required className="w-full rounded-xl border border-slate-300 px-3 py-2" value={form.email} onChange={(e) => setForm((c) => ({ ...c, email: e.target.value }))} />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-slate-600">Phone</span>
                <input className="w-full rounded-xl border border-slate-300 px-3 py-2" value={form.phone} onChange={(e) => setForm((c) => ({ ...c, phone: e.target.value }))} />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-slate-600">Date of birth</span>
                <input type="date" className="w-full rounded-xl border border-slate-300 px-3 py-2" value={form.date_of_birth} onChange={(e) => setForm((c) => ({ ...c, date_of_birth: e.target.value }))} />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-slate-600">Status</span>
                <select className="w-full rounded-xl border border-slate-300 px-3 py-2" value={form.status} onChange={(e) => setForm((c) => ({ ...c, status: e.target.value as PatientFormState["status"] }))}>
                  <option value="active">Active</option>
                  <option value="inactive">Inactive</option>
                  <option value="archived">Archived</option>
                </select>
              </label>
            </div>

            {mode === "create" ? (
            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <h2 className="mb-3 text-sm font-semibold text-slate-800">Primary Address</h2>
              <div className="grid gap-4 md:grid-cols-2">
                <label className="text-sm md:col-span-2">
                  <span className="mb-1 block text-slate-600">Line 1</span>
                  <input className="w-full rounded-xl border border-slate-300 px-3 py-2" value={form.address_line1} onChange={(e) => setForm((c) => ({ ...c, address_line1: e.target.value }))} />
                </label>
                <label className="text-sm md:col-span-2">
                  <span className="mb-1 block text-slate-600">Line 2</span>
                  <input className="w-full rounded-xl border border-slate-300 px-3 py-2" value={form.address_line2} onChange={(e) => setForm((c) => ({ ...c, address_line2: e.target.value }))} />
                </label>
                <label className="text-sm">
                  <span className="mb-1 block text-slate-600">City</span>
                  <input className="w-full rounded-xl border border-slate-300 px-3 py-2" value={form.city} onChange={(e) => setForm((c) => ({ ...c, city: e.target.value }))} />
                </label>
                <label className="text-sm">
                  <span className="mb-1 block text-slate-600">State</span>
                  <input
                    list="us-states-list"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                    placeholder="Search state"
                    value={form.state_code}
                    onChange={(e) => setForm((c) => ({ ...c, state_code: e.target.value }))}
                  />
                </label>
                <label className="text-sm">
                  <span className="mb-1 block text-slate-600">Postal code</span>
                  <input
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                    placeholder="12345 or 12345-6789"
                    value={form.postal_code}
                    onChange={(e) => setForm((c) => ({ ...c, postal_code: e.target.value }))}
                  />
                </label>
                <label className="text-sm">
                  <span className="mb-1 block text-slate-600">Country</span>
                  <input className="w-full rounded-xl border border-slate-300 bg-slate-100 px-3 py-2" value="US" readOnly />
                </label>
              </div>
            </div>
            ) : null}

            <div className="rounded-xl border border-slate-200 bg-slate-50 p-4">
              <h2 className="mb-3 text-sm font-semibold text-slate-800">Password</h2>
              <div className="grid gap-4 md:grid-cols-2">
                <label className="text-sm">
                  <span className="mb-1 block text-slate-600">{mode === "create" ? "Set password" : "Reset password (optional)"}</span>
                  <input type="password" className="w-full rounded-xl border border-slate-300 px-3 py-2" value={form.password} onChange={(e) => setForm((c) => ({ ...c, password: e.target.value }))} />
                </label>
                <label className="text-sm">
                  <span className="mb-1 block text-slate-600">Password confirmation</span>
                  <input type="password" className="w-full rounded-xl border border-slate-300 px-3 py-2" value={form.password_confirmation} onChange={(e) => setForm((c) => ({ ...c, password_confirmation: e.target.value }))} />
                </label>
              </div>
            </div>

            <div className="flex justify-end">
              <button type="submit" disabled={saving} className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
                {saving ? "Saving..." : mode === "create" ? "Create Patient" : "Save Changes"}
              </button>
            </div>
          </form>
        )}

        {mode === "edit" && patient ? (
          <section className="mt-4 space-y-4 rounded-2xl border border-slate-200 bg-white p-5 shadow-sm">
            <div className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4">
              <div className="flex items-center justify-between">
                <h2 className="text-lg font-semibold text-slate-900">Addresses</h2>
                <span className="text-sm text-slate-500">{(patient.addresses || []).filter((x) => x.active !== false).length} active</span>
              </div>

              <form className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 md:grid-cols-3" onSubmit={handleAddressSubmit}>
                <label className="text-sm">
                  <span className="mb-1 block text-slate-600">Type</span>
                  <select className="w-full rounded-xl border border-slate-300 px-3 py-2" value={addressForm.address_type} onChange={(e) => setAddressForm((c) => ({ ...c, address_type: e.target.value }))}>
                    <option value="shipping">Shipping</option>
                    <option value="billing">Billing</option>
                    <option value="home">Home</option>
                    <option value="other">Other</option>
                  </select>
                </label>
                <label className="text-sm md:col-span-2">
                  <span className="mb-1 block text-slate-600">Line 1</span>
                  <input className="w-full rounded-xl border border-slate-300 px-3 py-2" value={addressForm.line1} onChange={(e) => setAddressForm((c) => ({ ...c, line1: e.target.value }))} required />
                </label>
                <label className="text-sm md:col-span-3">
                  <span className="mb-1 block text-slate-600">Line 2</span>
                  <input className="w-full rounded-xl border border-slate-300 px-3 py-2" value={addressForm.line2} onChange={(e) => setAddressForm((c) => ({ ...c, line2: e.target.value }))} />
                </label>
                <label className="text-sm">
                  <span className="mb-1 block text-slate-600">City</span>
                  <input className="w-full rounded-xl border border-slate-300 px-3 py-2" value={addressForm.city} onChange={(e) => setAddressForm((c) => ({ ...c, city: e.target.value }))} required />
                </label>
                <label className="text-sm">
                  <span className="mb-1 block text-slate-600">State</span>
                  <input
                    list="us-states-list"
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                    placeholder="Search state"
                    value={addressForm.state_code}
                    onChange={(e) => setAddressForm((c) => ({ ...c, state_code: e.target.value }))}
                    required
                  />
                </label>
                <label className="text-sm">
                  <span className="mb-1 block text-slate-600">Postal code</span>
                  <input
                    className="w-full rounded-xl border border-slate-300 px-3 py-2"
                    placeholder="12345 or 12345-6789"
                    value={addressForm.postal_code}
                    onChange={(e) => setAddressForm((c) => ({ ...c, postal_code: e.target.value }))}
                    required
                  />
                </label>
                <label className="text-sm">
                  <span className="mb-1 block text-slate-600">Country</span>
                  <input className="w-full rounded-xl border border-slate-300 bg-slate-100 px-3 py-2" value="US" readOnly />
                </label>
                <label className="inline-flex items-center gap-2 text-sm self-end">
                  <input type="checkbox" checked={addressForm.is_primary} onChange={(e) => setAddressForm((c) => ({ ...c, is_primary: e.target.checked }))} />
                  Set as primary
                </label>
                <div className="md:col-span-3 flex justify-end gap-2">
                  {editingAddressId ? (
                    <button type="button" onClick={resetAddressForm} className="rounded-xl border border-slate-300 bg-white px-4 py-2 text-sm">
                      Cancel
                    </button>
                  ) : null}
                  <button type="submit" disabled={saving} className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
                    {saving ? "Saving..." : editingAddressId ? "Update Address" : "Add Address"}
                  </button>
                </div>
              </form>

              <div className="space-y-2">
                {(patient.addresses || []).filter((x) => x.active !== false).map((address) => (
                  <div key={address.id} className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-slate-200 bg-white px-3 py-2">
                    <div className="text-sm text-slate-700">
                      <div className="font-medium text-slate-900">
                        {(address.address_type || "address").toUpperCase()} {address.is_primary ? "· Primary" : ""}
                      </div>
                      <div>{address.line1}{address.line2 ? `, ${address.line2}` : ""}, {address.city}, {usStateLabel(address.state_code || "")} {address.postal_code}, US</div>
                    </div>
                    <div className="flex flex-wrap gap-2">
                      {!address.is_primary && address.id ? (
                        <button type="button" onClick={() => handleSetPrimaryAddress(address.id!)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm">
                          Set Primary
                        </button>
                      ) : null}
                      <button type="button" onClick={() => beginEditAddress(address)} className="rounded-lg border border-slate-300 bg-white px-3 py-1.5 text-sm">
                        Edit
                      </button>
                      {address.id ? (
                        <button type="button" onClick={() => handleDeleteAddress(address.id!)} className="rounded-lg border border-rose-300 bg-rose-50 px-3 py-1.5 text-sm text-rose-700">
                          Delete
                        </button>
                      ) : null}
                    </div>
                  </div>
                ))}
                {(patient.addresses || []).filter((x) => x.active !== false).length === 0 ? (
                  <p className="text-sm text-slate-500">No addresses yet.</p>
                ) : null}
              </div>
            </div>

            <div className="flex items-center justify-between">
              <h2 className="text-lg font-semibold text-slate-900">Weight History</h2>
              <span className="text-sm text-slate-500">{(patient.weight_entries || []).length} entries</span>
            </div>

            <form className="grid gap-3 rounded-xl border border-slate-200 bg-slate-50 p-4 md:grid-cols-4" onSubmit={handleAddWeight}>
              <label className="text-sm">
                <span className="mb-1 block text-slate-600">Date</span>
                <input type="date" className="w-full rounded-xl border border-slate-300 px-3 py-2" value={weightEntry.logged_on} onChange={(e) => setWeightEntry((c) => ({ ...c, logged_on: e.target.value }))} required />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-slate-600">Weight (lbs)</span>
                <input type="number" step="0.1" min="1" className="w-full rounded-xl border border-slate-300 px-3 py-2" value={weightEntry.weight_lbs} onChange={(e) => setWeightEntry((c) => ({ ...c, weight_lbs: e.target.value }))} required />
              </label>
              <label className="text-sm">
                <span className="mb-1 block text-slate-600">Source</span>
                <select className="w-full rounded-xl border border-slate-300 px-3 py-2" value={weightEntry.source} onChange={(e) => setWeightEntry((c) => ({ ...c, source: e.target.value }))}>
                  <option value="consultant">Consultant</option>
                  <option value="patient_reported">Patient reported</option>
                  <option value="device_sync">Device sync</option>
                  <option value="in_clinic">In clinic</option>
                  <option value="other">Other</option>
                </select>
              </label>
              <label className="text-sm md:col-span-4">
                <span className="mb-1 block text-slate-600">Notes</span>
                <input className="w-full rounded-xl border border-slate-300 px-3 py-2" value={weightEntry.notes} onChange={(e) => setWeightEntry((c) => ({ ...c, notes: e.target.value }))} />
              </label>
              <div className="md:col-span-4 flex justify-end">
                <button type="submit" disabled={saving} className="rounded-xl bg-slate-900 px-4 py-2 text-sm font-medium text-white disabled:opacity-60">
                  {saving ? "Adding..." : "Add Weight Entry"}
                </button>
              </div>
            </form>

            <div className="overflow-hidden rounded-xl border border-slate-200">
              <table className="min-w-full text-sm">
                <thead className="bg-slate-50 text-slate-600">
                  <tr>
                    <th className="px-3 py-2 text-left font-medium">Date</th>
                    <th className="px-3 py-2 text-left font-medium">Weight (lbs)</th>
                    <th className="px-3 py-2 text-left font-medium">Source</th>
                    <th className="px-3 py-2 text-left font-medium">Notes</th>
                  </tr>
                </thead>
                <tbody>
                  {(patient.weight_entries || []).map((entry) => (
                    <tr key={entry.id} className="border-t border-slate-100">
                      <td className="px-3 py-2">{entry.logged_on}</td>
                      <td className="px-3 py-2">{entry.weight_lbs}</td>
                      <td className="px-3 py-2">{entry.source || "-"}</td>
                      <td className="px-3 py-2">{entry.notes || "-"}</td>
                    </tr>
                  ))}
                  {!(patient.weight_entries || []).length ? (
                    <tr>
                      <td colSpan={4} className="px-3 py-4 text-center text-slate-500">No weight entries yet.</td>
                    </tr>
                  ) : null}
                </tbody>
              </table>
            </div>
          </section>
        ) : null}
        <datalist id="us-states-list">
          {US_STATES.map((state) => (
            <option key={state.code} value={`${state.code} - ${state.name}`} />
          ))}
        </datalist>
      </div>
    </main>
  );
}
