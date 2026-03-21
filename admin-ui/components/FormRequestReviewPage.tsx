"use client";

import Link from "next/link";
import { useRouter } from "next/navigation";
import { useCallback, useEffect, useMemo, useState } from "react";
import {
  approveFormRequest,
  DASHBOARD_TOKEN_STORAGE_KEY,
  fetchCatalog,
  fetchDashboardMe,
  fetchFormRequest,
  getErrorMessage,
  runFormRequestAi,
  updateFormRequest,
  type CatalogPayload,
  type DashboardUser,
  type FormRequestDetail
} from "@/lib/dashboard-api";

interface ReviewDraft {
  hpi: string;
  pmh: string;
  contraindications: string;
  messageToPatient: string;
  assessmentPlan: string;
  serviceType: string;
  pharmacy: string;
  preferredMedication: string;
  preferredPlan: string;
  promoCode: string;
  insurance: boolean;
  starterPack: boolean;
  sendReview: boolean;
  orderMedication: string;
}

function formatDate(value?: string): string {
  if (!value) return "-";
  const date = new Date(value);
  if (Number.isNaN(date.getTime())) return value;
  return date.toLocaleString();
}

function toBool(value: unknown): boolean {
  if (typeof value === "boolean") return value;
  if (typeof value === "string") return ["true", "yes", "1", "sending"].includes(value.toLowerCase());
  if (typeof value === "number") return value === 1;
  return false;
}

export default function FormRequestReviewPage({ id }: { id: string }) {
  const router = useRouter();
  const [token, setToken] = useState("");
  const [user, setUser] = useState<DashboardUser | null>(null);
  const [detail, setDetail] = useState<FormRequestDetail | null>(null);
  const [catalog, setCatalog] = useState<CatalogPayload | null>(null);
  const [reviewDraft, setReviewDraft] = useState<ReviewDraft | null>(null);
  const [loading, setLoading] = useState(true);
  const [actionLoading, setActionLoading] = useState<string | null>(null);
  const [message, setMessage] = useState("");
  const [errorMessage, setErrorMessage] = useState("");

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
      const [me, requestDetail, cat] = await Promise.all([
        fetchDashboardMe(token),
        fetchFormRequest(token, id),
        fetchCatalog(token)
      ]);
      setUser(me);
      setDetail(requestDetail);
      setCatalog(cat);
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [id, token]);

  useEffect(() => {
    if (!token) return;
    loadPage().catch(() => undefined);
  }, [token, loadPage]);

  useEffect(() => {
    if (!detail) {
      setReviewDraft(null);
      return;
    }

    const formData = (detail.form_data || {}) as Record<string, unknown>;
    const consultantReview =
      ((detail.derived_data || {}).consultant_review as Record<string, unknown>) ||
      ((formData.consultant_review as Record<string, unknown>) || {});

    setReviewDraft({
      hpi: String(consultantReview.hpi || formData.ic_hpi || ""),
      pmh: String(consultantReview.pmh || formData.ic_pmh || ""),
      contraindications: String(detail.contraindications || formData.contraindications || ""),
      messageToPatient: String(detail.message_to_patient || formData.message_to_patient || ""),
      assessmentPlan: String(detail.clinical_notes || formData.ic_assessment_and_plan || ""),
      serviceType: String(consultantReview.service_type || formData.service_type || ""),
      pharmacy: String(consultantReview.pharmacy || formData.preferred_pharmacy || ""),
      preferredMedication: String(consultantReview.preferred_medication || formData.selected_medication_slug || ""),
      preferredPlan: String(consultantReview.preferred_plan || formData.selected_plan_type || ""),
      promoCode: String(consultantReview.promo_code || formData.promo_code || ""),
      insurance: toBool(consultantReview.insurance || formData.insurance || false),
      starterPack: toBool(consultantReview.starter_pack || formData.starter_pack || false),
      sendReview: toBool(consultantReview.send_review || formData.send_review || false),
      orderMedication: String(consultantReview.order_medication || formData.selected_medication_slug || "")
    });
  }, [detail]);

  const medications = useMemo(() => (catalog?.medications || []).map((m) => m.name), [catalog]);
  const packages = useMemo(() => catalog?.packages || [], [catalog]);
  const pharmacies = useMemo(() => (catalog?.pharmacies || []).map((p) => p.name), [catalog]);

  const runAction = async (key: string, action: () => Promise<void>, successText: string) => {
    setActionLoading(key);
    setErrorMessage("");
    setMessage("");
    try {
      await action();
      setMessage(successText);
      await loadPage();
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setActionLoading(null);
    }
  };

  const saveReview = async (status?: "in_review" | "reviewed") => {
    if (!reviewDraft) return;
    await runAction(
      "save",
      async () => {
        await updateFormRequest(token, id, {
          status,
          clinical_notes: reviewDraft.assessmentPlan,
          message_to_patient: reviewDraft.messageToPatient,
          contraindications: reviewDraft.contraindications,
          derived_data: {
            consultant_review: {
              hpi: reviewDraft.hpi,
              pmh: reviewDraft.pmh,
              service_type: reviewDraft.serviceType,
              pharmacy: reviewDraft.pharmacy,
              preferred_medication: reviewDraft.preferredMedication,
              preferred_plan: reviewDraft.preferredPlan,
              promo_code: reviewDraft.promoCode,
              insurance: reviewDraft.insurance,
              starter_pack: reviewDraft.starterPack,
              send_review: reviewDraft.sendReview,
              order_medication: reviewDraft.orderMedication
            }
          }
        });
      },
      status === "reviewed" ? "Saved and marked for follow-up" : "Review saved"
    );
  };

  const saveAndApprove = async () => {
    await saveReview("in_review");
    await runAction("approve", async () => approveFormRequest(token, id), "Form request approved");
  };

  return (
    <main className="min-h-screen bg-[#f5f7fb] text-slate-900">
      <div className="mx-auto max-w-[1500px] p-4 sm:p-6 lg:p-8">
        <header className="mb-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
          <div className="flex flex-wrap items-start justify-between gap-3">
            <div>
              <p className="text-xs uppercase tracking-[0.16em] text-slate-500">Consultant Review</p>
              <h1 className="text-2xl font-semibold">{detail?.patient_email || "Patient"}</h1>
              <p className="text-sm text-slate-600">Submitted {formatDate(detail?.submitted_at)} · Status {detail?.status || "pending"}</p>
            </div>
            <div className="flex flex-wrap items-center gap-2">
              <Link href="/dashboard" className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm">
                Back to Dashboard
              </Link>
              <button
                type="button"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                onClick={() => runAction("ai", async () => runFormRequestAi(token, id), "AI analysis completed")}
                disabled={actionLoading === "ai"}
              >
                Run AI
              </button>
              <button
                type="button"
                className="rounded-xl border border-slate-300 bg-white px-3 py-2 text-sm"
                onClick={() => saveReview()}
                disabled={actionLoading === "save"}
              >
                Save Review
              </button>
              <button
                type="button"
                className="rounded-xl border border-amber-300 bg-amber-50 px-3 py-2 text-sm text-amber-800"
                onClick={() => saveReview("reviewed")}
                disabled={actionLoading === "save"}
              >
                Follow-up
              </button>
              <button
                type="button"
                className="rounded-xl bg-slate-900 px-3 py-2 text-sm text-white"
                onClick={saveAndApprove}
                disabled={actionLoading === "approve" || actionLoading === "save"}
              >
                Approve
              </button>
            </div>
          </div>
          <div className="mt-2 text-xs text-slate-500">Reviewer: {user?.email || "-"}</div>
        </header>

        {message ? <p className="mb-3 rounded-xl border border-emerald-200 bg-emerald-50 px-3 py-2 text-sm text-emerald-700">{message}</p> : null}
        {errorMessage ? <p className="mb-3 rounded-xl border border-rose-200 bg-rose-50 px-3 py-2 text-sm text-rose-700">{errorMessage}</p> : null}

        {loading || !detail || !reviewDraft ? (
          <section className="rounded-2xl border border-slate-200 bg-white p-6 text-sm text-slate-600">Loading review workspace...</section>
        ) : (
          <section className="grid gap-4 xl:grid-cols-[1.35fr_1fr]">
            <article className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">HPI</label>
                <textarea className="min-h-48 w-full rounded-xl border border-slate-300 p-3 text-sm" value={reviewDraft.hpi} onChange={(e) => setReviewDraft((c) => (c ? { ...c, hpi: e.target.value } : c))} />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">PMH</label>
                <textarea className="min-h-40 w-full rounded-xl border border-slate-300 p-3 text-sm" value={reviewDraft.pmh} onChange={(e) => setReviewDraft((c) => (c ? { ...c, pmh: e.target.value } : c))} />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Contraindications</label>
                <textarea className="min-h-24 w-full rounded-xl border border-slate-300 p-3 text-sm" value={reviewDraft.contraindications} onChange={(e) => setReviewDraft((c) => (c ? { ...c, contraindications: e.target.value } : c))} />
              </div>
            </article>

            <article className="space-y-4 rounded-2xl border border-slate-200 bg-white p-4 shadow-sm">
              <div className="grid gap-3 md:grid-cols-2">
                <label className="text-sm">
                  <span className="mb-1 block text-slate-600">Service Type</span>
                  <input className="w-full rounded-xl border border-slate-300 px-3 py-2" value={reviewDraft.serviceType} onChange={(e) => setReviewDraft((c) => (c ? { ...c, serviceType: e.target.value } : c))} />
                </label>
                <label className="text-sm">
                  <span className="mb-1 block text-slate-600">Pharmacy</span>
                  <select className="w-full rounded-xl border border-slate-300 px-3 py-2" value={reviewDraft.pharmacy} onChange={(e) => setReviewDraft((c) => (c ? { ...c, pharmacy: e.target.value } : c))}>
                    <option value="">Select</option>
                    {pharmacies.map((name) => <option key={name} value={name}>{name}</option>)}
                  </select>
                </label>
                <label className="text-sm">
                  <span className="mb-1 block text-slate-600">Preferred Medication</span>
                  <input className="w-full rounded-xl border border-slate-300 px-3 py-2" value={reviewDraft.preferredMedication} onChange={(e) => setReviewDraft((c) => (c ? { ...c, preferredMedication: e.target.value } : c))} />
                </label>
                <label className="text-sm">
                  <span className="mb-1 block text-slate-600">Plan</span>
                  <input className="w-full rounded-xl border border-slate-300 px-3 py-2" value={reviewDraft.preferredPlan} onChange={(e) => setReviewDraft((c) => (c ? { ...c, preferredPlan: e.target.value } : c))} placeholder={packages[0]?.name || "Plan"} />
                </label>
                <label className="text-sm md:col-span-2">
                  <span className="mb-1 block text-slate-600">Promo Code</span>
                  <input className="w-full rounded-xl border border-slate-300 px-3 py-2" value={reviewDraft.promoCode} onChange={(e) => setReviewDraft((c) => (c ? { ...c, promoCode: e.target.value } : c))} />
                </label>
                <label className="text-sm md:col-span-2">
                  <span className="mb-1 block text-slate-600">Order Medication</span>
                  <select className="w-full rounded-xl border border-slate-300 px-3 py-2" value={reviewDraft.orderMedication} onChange={(e) => setReviewDraft((c) => (c ? { ...c, orderMedication: e.target.value } : c))}>
                    <option value="">Select medication</option>
                    {medications.map((med) => <option key={med} value={med}>{med}</option>)}
                  </select>
                </label>
              </div>

              <div className="grid gap-3 sm:grid-cols-3 rounded-xl border border-slate-200 bg-slate-50 p-3">
                <label className="inline-flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={reviewDraft.starterPack} onChange={(e) => setReviewDraft((c) => (c ? { ...c, starterPack: e.target.checked } : c))} /> Starter
                </label>
                <label className="inline-flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={reviewDraft.insurance} onChange={(e) => setReviewDraft((c) => (c ? { ...c, insurance: e.target.checked } : c))} /> Insurance
                </label>
                <label className="inline-flex items-center gap-2 text-sm">
                  <input type="checkbox" checked={reviewDraft.sendReview} onChange={(e) => setReviewDraft((c) => (c ? { ...c, sendReview: e.target.checked } : c))} /> Send review
                </label>
              </div>

              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Message to Patient</label>
                <textarea className="min-h-28 w-full rounded-xl border border-slate-300 p-3 text-sm" value={reviewDraft.messageToPatient} onChange={(e) => setReviewDraft((c) => (c ? { ...c, messageToPatient: e.target.value } : c))} />
              </div>
              <div>
                <label className="mb-1 block text-sm font-medium text-slate-700">Assessment & Plan</label>
                <textarea className="min-h-36 w-full rounded-xl border border-slate-300 p-3 text-sm" value={reviewDraft.assessmentPlan} onChange={(e) => setReviewDraft((c) => (c ? { ...c, assessmentPlan: e.target.value } : c))} />
              </div>
            </article>
          </section>
        )}
      </div>
    </main>
  );
}
