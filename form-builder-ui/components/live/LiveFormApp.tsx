"use client";

import type { CSSProperties } from "react";
import { ChevronLeft, ChevronRight } from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import AuthGateScreen from "@/components/live/screens/AuthGateScreen";
import PaymentGateScreen from "@/components/live/screens/PaymentGateScreen";
import MedicationChoiceScreen from "@/components/live/screens/MedicationChoiceScreen";
import PlanSelectionScreen from "@/components/live/screens/PlanSelectionScreen";
import CheckoutAccountScreen from "@/components/live/screens/CheckoutAccountScreen";
import FormScreenRenderer from "@/components/live/FormScreenRenderer";
import PatientAuthControl, { type PatientProfile } from "@/components/shared/PatientAuthControl";
import Button from "@/components/live/ui/Button";
import {
  completeSession,
  confirmPaymentSetupIntent,
  createFormSession,
  createPaymentSetupIntent,
  fetchFormDefinition,
  fetchSessionState,
  getErrorMessage,
  submitAuthGate,
  submitSessionAnswers
} from "@/lib/live-api";
import type {
  LiveCatalogMedication,
  LiveCatalogPackage,
  LiveCatalogUpsellItem,
  LiveFormDefinition,
  LiveScreen,
  LiveSessionPayload
} from "@/lib/live-types";

interface LiveFormAppProps {
  slug: string;
  enablePreviewMode?: boolean;
}

const LIVE_THEME_BY_SLUG: Record<string, Record<string, string>> = {
  "weight-loss": {
    "--live-bg-start": "#f6f6f4",
    "--live-bg-end": "#f1f1ef",
    "--live-surface": "#ffffff",
    "--live-surface-muted": "#fbfbfa",
    "--live-border": "#e4e6ea",
    "--live-border-strong": "#d2d7df",
    "--live-text": "#202227",
    "--live-muted": "#5a5d63",
    "--live-accent": "#d09a34",
    "--live-accent-strong": "#b27f25",
    "--live-primary": "#24262b",
    "--live-primary-strong": "#121316",
    "--live-info-bg": "#fff7e8",
    "--live-info-text": "#8a6518",
    "--live-info-border": "#f0dcad"
  },
  "anti-aging": {
    "--live-bg-start": "#f6f5fb",
    "--live-bg-end": "#f1f0f8",
    "--live-surface": "#ffffff",
    "--live-surface-muted": "#fbfbff",
    "--live-border": "#e3e0f1",
    "--live-border-strong": "#d5d0e9",
    "--live-text": "#211f29",
    "--live-muted": "#5c5770",
    "--live-accent": "#8175c9",
    "--live-accent-strong": "#6f64b4",
    "--live-primary": "#31294d",
    "--live-primary-strong": "#241d3f",
    "--live-info-bg": "#f5f2ff",
    "--live-info-text": "#574c90",
    "--live-info-border": "#d8cff7"
  },
  "strength-recovery": {
    "--live-bg-start": "#f4f8fa",
    "--live-bg-end": "#eef4f7",
    "--live-surface": "#ffffff",
    "--live-surface-muted": "#f9fcff",
    "--live-border": "#dce9ef",
    "--live-border-strong": "#c5dbe7",
    "--live-text": "#1e2930",
    "--live-muted": "#52656f",
    "--live-accent": "#33a7d8",
    "--live-accent-strong": "#278fb9",
    "--live-primary": "#173848",
    "--live-primary-strong": "#102633",
    "--live-info-bg": "#eaf8ff",
    "--live-info-text": "#17546d",
    "--live-info-border": "#bfe6f6"
  },
  default: {
    "--live-bg-start": "#f6f6f4",
    "--live-bg-end": "#f1f1ef",
    "--live-surface": "#ffffff",
    "--live-surface-muted": "#fbfbfa",
    "--live-border": "#e4e6ea",
    "--live-border-strong": "#d2d7df",
    "--live-text": "#202227",
    "--live-muted": "#5a5d63",
    "--live-accent": "#d09a34",
    "--live-accent-strong": "#b27f25",
    "--live-primary": "#24262b",
    "--live-primary-strong": "#121316",
    "--live-info-bg": "#fff7e8",
    "--live-info-text": "#8a6518",
    "--live-info-border": "#f0dcad"
  }
};

function sectionLabelForScreen(screenId: string, screenType: string): string {
  const id = screenId.toLowerCase();

  if (id.includes("goal")) return "Your Goals";
  if (id.includes("state") || id.includes("demographics") || id.includes("dob")) return "About You";
  if (id.includes("medical") || id.includes("health") || id.includes("medication")) return "Health History";
  if (id.includes("plan")) return "Plan Selection";
  if (id.includes("account") || id.includes("auth") || id.includes("payment")) return "Account Setup";
  if (id.includes("review")) return "Review & Submit";
  if (id.includes("complete") || screenType === "terminal") return "Complete";

  if (screenType === "interstitial" || screenType === "content") return "Information";
  if (screenType === "consent") return "Terms & Consent";

  return "Questions";
}

function authStorageKey(slug: string): string {
  return `form_live_auth_${slug}`;
}

function asText(value: unknown): string {
  return typeof value === "string" ? value.trim() : "";
}

function firstPresent(values: unknown[]): string {
  for (const value of values) {
    const normalized = asText(value);
    if (normalized) return normalized;
  }
  return "";
}

function answerText(answers: Record<string, unknown>, keys: string[]): string {
  for (const key of keys) {
    const value = answers[key];
    if (typeof value === "string" && value.trim()) return value.trim();
  }
  return "";
}

function renderScreen(
  screen: LiveScreen,
  options: {
    answers: Record<string, unknown>;
    calculations: Record<string, unknown>;
    progress: number;
    sectionLabel: string;
    loading: boolean;
    medications: LiveCatalogMedication[];
    packages: LiveCatalogPackage[];
    upsellItems: LiveCatalogUpsellItem[];
    authCompleted: boolean;
    paymentCompleted: boolean;
    setupIntent: {
      setup_intent_id: string;
      client_secret: string;
      customer_id: string;
      status: string;
    } | null;
    onSubmit: (payload?: Record<string, unknown>) => void;
    onAuthSubmit: (payload: {
      mode: "auto" | "login" | "register";
      email: string;
      phone?: string;
      password: string;
      password_confirmation?: string;
    }) => Promise<void>;
    onCreateSetupIntent: () => Promise<void>;
    onConfirmSetupIntent: (setupIntentId: string) => Promise<void>;
  }
) {
  const {
    answers,
    calculations,
    progress,
    sectionLabel,
    loading,
    medications,
    packages,
    upsellItems,
    authCompleted,
    paymentCompleted,
    setupIntent,
    onSubmit,
    onAuthSubmit,
    onCreateSetupIntent,
    onConfirmSetupIntent
  } = options;

  const id = screen.id.toLowerCase();
  const isMedicationChoiceScreen = id.includes("medication_choice") || id.includes("medication_preference");
  const isPlanSelectionScreen = screen.type === "plan_selection" || id.includes("plan_selection");
  const isCheckoutAccountScreen = id.includes("account_creation") || id.includes("create_password");

  if (screen.type === "auth_gate") {
    return (
      <AuthGateScreen
        screen={screen}
        progress={progress}
        sectionLabel={sectionLabel}
        showBack={false}
        onBack={() => undefined}
        loading={loading}
        onSubmit={onAuthSubmit}
      />
    );
  }

  if (screen.type === "payment_gate") {
    return (
      <PaymentGateScreen
        screen={screen}
        progress={progress}
        sectionLabel={sectionLabel}
        showBack={false}
        onBack={() => undefined}
        loading={loading}
        setupIntent={setupIntent}
        onCreateSetupIntent={onCreateSetupIntent}
        onConfirmSetupIntent={onConfirmSetupIntent}
      />
    );
  }

  if (isMedicationChoiceScreen) {
    return (
      <MedicationChoiceScreen
        screen={screen}
        medications={medications || []}
        answers={answers}
        progress={progress}
        sectionLabel={sectionLabel}
        showBack={false}
        onBack={() => undefined}
        loading={loading}
        onSubmit={onSubmit}
      />
    );
  }

  if (isPlanSelectionScreen) {
    return (
      <PlanSelectionScreen
        screen={screen}
        packages={packages}
        upsellItems={upsellItems}
        answers={answers}
        progress={progress}
        sectionLabel={sectionLabel}
        showBack={false}
        onBack={() => undefined}
        loading={loading}
        onSubmit={onSubmit}
      />
    );
  }

  if (isCheckoutAccountScreen) {
    return (
      <CheckoutAccountScreen
        screen={screen}
        progress={progress}
        sectionLabel={sectionLabel}
        showBack={false}
        onBack={() => undefined}
        loading={loading}
        authCompleted={authCompleted}
        paymentCompleted={paymentCompleted}
        setupIntent={setupIntent}
        onAuthenticate={onAuthSubmit}
        onCreateSetupIntent={onCreateSetupIntent}
        onConfirmSetupIntent={onConfirmSetupIntent}
        onSubmit={onSubmit}
      />
    );
  }

  return (
    <FormScreenRenderer
      screen={screen}
      answers={answers}
      calculations={calculations}
      onSubmit={onSubmit}
      showBack={false}
      onBack={() => undefined}
      progress={progress}
      sectionLabel={sectionLabel}
      loading={loading}
    />
  );
}

export default function LiveFormApp({ slug, enablePreviewMode = false }: LiveFormAppProps) {
  const [form, setForm] = useState<LiveFormDefinition | null>(null);
  const [session, setSession] = useState<LiveSessionPayload | null>(null);
  const [sessionToken, setSessionToken] = useState("");
  const [authToken, setAuthToken] = useState("");

  const [loading, setLoading] = useState(true);
  const [submitting, setSubmitting] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");
  const [infoMessage, setInfoMessage] = useState("");

  const [setupIntent, setSetupIntent] = useState<{
    setup_intent_id: string;
    client_secret: string;
    customer_id: string;
    status: string;
  } | null>(null);

  const [submissionResult, setSubmissionResult] = useState<{
    form_request_id: string;
    status: string;
    submitted_at?: string;
  } | null>(null);

  const [previewScreenIndex, setPreviewScreenIndex] = useState<number | null>(null);

  const currentScreen = session?.current_screen || null;
  const schemaScreens = useMemo(() => form?.schema?.screens ?? [], [form]);

  const catalogPackages: LiveCatalogPackage[] = session?.catalog?.packages || [];
  const catalogMedications = session?.catalog?.medications || [];
  const catalogUpsellItems: LiveCatalogUpsellItem[] = session?.catalog?.upsell_items || [];

  const flowScreenIndex = useMemo(() => {
    if (!currentScreen || !schemaScreens.length) return -1;
    return schemaScreens.findIndex((screen) => screen.id === currentScreen.id);
  }, [currentScreen, schemaScreens]);

  const isPreviewMode = previewScreenIndex !== null;
  const activePreviewIndex = useMemo(() => {
    if (!schemaScreens.length) return 0;
    const fallback = flowScreenIndex >= 0 ? flowScreenIndex : 0;
    if (previewScreenIndex === null) return fallback;
    return Math.max(0, Math.min(schemaScreens.length - 1, previewScreenIndex));
  }, [schemaScreens.length, flowScreenIndex, previewScreenIndex]);

  const activeScreen = useMemo(() => {
    if (isPreviewMode) {
      return schemaScreens[activePreviewIndex] || null;
    }
    return currentScreen;
  }, [isPreviewMode, activePreviewIndex, schemaScreens, currentScreen]);

  useEffect(() => {
    if (!schemaScreens.length) {
      setPreviewScreenIndex(null);
      return;
    }

    if (enablePreviewMode && previewScreenIndex === null) {
      setPreviewScreenIndex(flowScreenIndex >= 0 ? flowScreenIndex : 0);
      return;
    }

    if (previewScreenIndex !== null && previewScreenIndex >= schemaScreens.length) {
      setPreviewScreenIndex(schemaScreens.length - 1);
    }
  }, [enablePreviewMode, schemaScreens.length, previewScreenIndex, flowScreenIndex]);

  const progress = useMemo(() => {
    if (!schemaScreens.length) return 0;

    if (isPreviewMode) {
      return Math.max(0, Math.min(100, Math.round(((activePreviewIndex + 1) / schemaScreens.length) * 100)));
    }

    if (!currentScreen) return session?.flow.completed ? 100 : 0;

    const index = schemaScreens.findIndex((screen) => screen.id === currentScreen.id);
    if (index < 0) return 0;

    return Math.max(0, Math.min(100, Math.round(((index + 1) / schemaScreens.length) * 100)));
  }, [schemaScreens, currentScreen, session?.flow.completed, isPreviewMode, activePreviewIndex]);

  const sectionLabel = useMemo(() => {
    if (!activeScreen) return "Complete";
    return sectionLabelForScreen(activeScreen.id, activeScreen.type);
  }, [activeScreen]);
  const liveThemeVars = useMemo<CSSProperties>(
    () => (LIVE_THEME_BY_SLUG[slug] || LIVE_THEME_BY_SLUG.default) as CSSProperties,
    [slug]
  );

  const gateState = (session?.session?.gate_state || {}) as Record<string, unknown>;
  const authGateState = (gateState.auth || {}) as Record<string, unknown>;
  const paymentGateState = (gateState.payment || {}) as Record<string, unknown>;

  const authCompleted = Boolean(authGateState.completed_at || session?.session?.patient_id || authToken);
  const paymentCompleted = Boolean(paymentGateState.completed_at);

  const patient = session?.auth?.patient;
  const patientRecord = (patient || {}) as Record<string, unknown>;
  const answerRecord = (session?.answers || {}) as Record<string, unknown>;

  const nameFromPatient = firstPresent([
    patientRecord.name,
    patientRecord.full_name,
    [asText(patientRecord.first_name), asText(patientRecord.last_name)].filter(Boolean).join(" ")
  ]);
  const nameFromAnswers = firstPresent([
    answerText(answerRecord, [ "full_name", "fullName", "patient_name", "legal_name", "name" ]),
    [
      answerText(answerRecord, [ "first_name", "firstName", "given_name", "legal_first_name" ]),
      answerText(answerRecord, [ "last_name", "lastName", "family_name", "legal_last_name" ])
    ]
      .filter(Boolean)
      .join(" ")
  ]);

  const patientName = firstPresent([nameFromPatient, nameFromAnswers]);
  const patientEmail = firstPresent([patient?.email, answerText(answerRecord, [ "email", "contact_email" ])]);
  const patientPhone = firstPresent([patient?.phone, answerText(answerRecord, [ "phone", "mobile", "phone_number" ])]);
  const patientAvatarUrl = firstPresent([
    patientRecord.avatar_url,
    patientRecord.profile_picture_url,
    answerText(answerRecord, [ "avatar_url", "profile_picture_url", "profile_photo_url" ])
  ]);
  const derivedNameFromEmail = patientEmail.includes("@")
    ? patientEmail.split("@")[0].replace(/[._-]+/g, " ").trim()
    : "";
  const nameDisplay = patientName || derivedNameFromEmail || "Patient";
  const patientProfileFallback = useMemo<PatientProfile | null>(() => {
    if (!authCompleted) return null;

    return {
      id: typeof patientRecord.id === "string" ? patientRecord.id : undefined,
      name: nameDisplay,
      email: patientEmail || undefined,
      phone: patientPhone || undefined,
      avatar_url: patientAvatarUrl || undefined
    };
  }, [authCompleted, patientRecord.id, nameDisplay, patientEmail, patientPhone, patientAvatarUrl]);

  const persistAuthToken = useCallback(
    (token: string) => {
      setAuthToken(token);
      if (typeof window === "undefined") return;

      if (token) {
        window.localStorage.setItem(authStorageKey(slug), token);
      } else {
        window.localStorage.removeItem(authStorageKey(slug));
      }
    },
    [slug]
  );

  const finalizeIfCompleted = useCallback(
    async (payload: LiveSessionPayload, activeSessionToken: string, activeAuthToken?: string) => {
      if (!payload.flow.completed || payload.current_screen) return;

      const completion = await completeSession(payload.session.id, activeSessionToken, activeAuthToken);
      setSubmissionResult(completion);
      setInfoMessage("Form submission completed.");
    },
    []
  );

  const bootstrap = useCallback(async () => {
    setLoading(true);
    setErrorMessage("");
    setInfoMessage("");
    setSetupIntent(null);
    setSubmissionResult(null);
    setPreviewScreenIndex(null);

    try {
      const initialAuth = typeof window !== "undefined" ? window.localStorage.getItem(authStorageKey(slug)) || "" : "";
      setAuthToken(initialAuth);

      const [formPayload, sessionPayload] = await Promise.all([
        fetchFormDefinition(slug),
        createFormSession(slug, initialAuth || undefined)
      ]);

      setForm(formPayload);
      setSession(sessionPayload);
      setSessionToken(sessionPayload.session_token || "");

      if (sessionPayload.auth?.token) {
        persistAuthToken(sessionPayload.auth.token);
      }

      if (sessionPayload.flow.completed && !sessionPayload.current_screen && sessionPayload.session_token) {
        await finalizeIfCompleted(
          sessionPayload,
          sessionPayload.session_token,
          sessionPayload.auth?.token || initialAuth || undefined
        );
      }
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setLoading(false);
    }
  }, [slug, persistAuthToken, finalizeIfCompleted]);

  useEffect(() => {
    bootstrap().catch(() => undefined);
  }, [bootstrap]);

  const withSubmit = async (action: () => Promise<void>) => {
    setErrorMessage("");
    setInfoMessage("");
    setSubmitting(true);
    try {
      await action();
    } catch (error) {
      setErrorMessage(getErrorMessage(error));
    } finally {
      setSubmitting(false);
    }
  };

  const handleAnswerSubmit = useCallback(
    async (answers: Record<string, unknown> = {}) => {
      if (!session || !sessionToken || !currentScreen) return;

      await withSubmit(async () => {
        const payload = await submitSessionAnswers(
          session.session.id,
          sessionToken,
          currentScreen.id,
          answers,
          authToken || undefined
        );

        setSession(payload);
        if (payload.auth?.token) persistAuthToken(payload.auth.token);

        await finalizeIfCompleted(payload, sessionToken, payload.auth?.token || authToken || undefined);
      });
    },
    [session, sessionToken, currentScreen, authToken, persistAuthToken, finalizeIfCompleted]
  );

  const handleAuthSubmit = useCallback(
    async (payload: {
      mode: "auto" | "login" | "register";
      email: string;
      password: string;
      phone?: string;
      password_confirmation?: string;
    }) => {
      if (!session || !sessionToken) return;

      await withSubmit(async () => {
        const next = await submitAuthGate(session.session.id, sessionToken, payload, authToken || undefined);
        setSession(next);
        const paymentState = ((next.session?.gate_state || {}) as Record<string, unknown>).payment as
          | Record<string, unknown>
          | undefined;
        const hasSavedCard = Boolean(paymentState?.completed_at);

        if (next.auth?.token) {
          persistAuthToken(next.auth.token);
        }
        setInfoMessage(hasSavedCard ? "You are signed in. Payment info is already on file." : "You are signed in.");

        await finalizeIfCompleted(next, sessionToken, next.auth?.token || authToken || undefined);
      });
    },
    [session, sessionToken, authToken, persistAuthToken, finalizeIfCompleted]
  );

  const handleCreateSetupIntent = useCallback(async () => {
    if (!session || !sessionToken) return;

    await withSubmit(async () => {
      const payload = await createPaymentSetupIntent(session.session.id, sessionToken, authToken || undefined);
      setSetupIntent(payload.setup_intent);
      setInfoMessage("Card form is ready. Add your card details to continue.");

      const refreshed = await fetchSessionState(session.session.id, sessionToken, authToken || undefined);
      setSession(refreshed);
    });
  }, [session, sessionToken, authToken]);

  const handleConfirmSetupIntent = useCallback(
    async (setupIntentId: string) => {
      if (!session || !sessionToken) return;
      if (!setupIntentId) {
        setErrorMessage("Please complete card details before continuing.");
        return;
      }

      await withSubmit(async () => {
        const payload = await confirmPaymentSetupIntent(
          session.session.id,
          sessionToken,
          setupIntentId,
          authToken || undefined
        );
        setSession(payload);
        setInfoMessage("Card saved successfully.");

        await finalizeIfCompleted(payload, sessionToken, authToken || undefined);
      });
    },
    [session, sessionToken, authToken, finalizeIfCompleted]
  );

  const handleSignOut = () => {
    persistAuthToken("");
    bootstrap().catch(() => undefined);
  };

  const cyclePreviewScreen = useCallback(
    (direction: -1 | 1) => {
      if (!schemaScreens.length) return;

      setPreviewScreenIndex((previous) => {
        const start = previous ?? activePreviewIndex;
        return (start + direction + schemaScreens.length) % schemaScreens.length;
      });
    },
    [schemaScreens.length, activePreviewIndex]
  );

  const handlePreviewAnswerSubmit = useCallback((answers: Record<string, unknown> = {}) => {
    setSession((previous) => {
      if (!previous) return previous;
      return {
        ...previous,
        answers: {
          ...(previous.answers || {}),
          ...answers
        }
      };
    });
    setInfoMessage("Preview only: answers are shown locally and not submitted.");
  }, []);

  const handlePreviewAuthSubmit = useCallback(
    async (payload: {
      mode: "auto" | "login" | "register";
      email: string;
      password: string;
      phone?: string;
      password_confirmation?: string;
    }) => {
      setSession((previous) => {
        if (!previous) return previous;
        return {
          ...previous,
          auth: {
            ...(previous.auth || {}),
            patient: {
              ...(previous.auth?.patient || {}),
              email: payload.email || previous.auth?.patient?.email,
              phone: payload.phone || previous.auth?.patient?.phone
            }
          }
        };
      });
      setInfoMessage("Preview only: authentication is not submitted.");
    },
    []
  );

  const handlePreviewCreateSetupIntent = useCallback(async () => {
    setSetupIntent((previous) =>
      previous || {
        setup_intent_id: "preview_setup_intent",
        client_secret: "preview_client_secret",
        customer_id: "preview_customer",
        status: "requires_payment_method"
      }
    );
    setInfoMessage("Preview only: payment setup is not submitted.");
  }, []);

  const handlePreviewConfirmSetupIntent = useCallback(async (setupIntentId: string) => {
    void setupIntentId;
    setInfoMessage("Preview only: payment confirmation is not submitted.");
  }, []);

  if (loading) {
    return (
      <main className="live-page flex items-center justify-center p-6" style={liveThemeVars}>
        <div className="w-full max-w-xl live-shell-card p-6 text-center">
          <p className="live-muted">Loading form...</p>
        </div>
      </main>
    );
  }

  if (!form || !session || !sessionToken) {
    return (
      <main className="live-page flex items-center justify-center p-6" style={liveThemeVars}>
        <div className="w-full max-w-xl live-shell-card p-6 space-y-4">
          <h1 className="text-2xl live-heading">Unable to load this form</h1>
          <p className="text-sm live-muted">{errorMessage || "The form may be unpublished or invalid."}</p>
          <Button onClick={() => bootstrap().catch(() => undefined)}>Retry</Button>
        </div>
      </main>
    );
  }

  return (
    <main className="live-page" style={liveThemeVars}>
      <div className="live-brand-row">
        <div className="live-brand-row-inner">
          <p className="live-brand-logo">Telemedicine</p>
          <PatientAuthControl
            loginHref={`/forms/${slug}`}
            profileFallback={patientProfileFallback}
            onSignOut={handleSignOut}
          />
        </div>
      </div>

      <div className="live-shell max-w-4xl">
        <div className="mb-5">
          <div>
            <h1 className="text-xl sm:text-2xl live-heading">{form.name}</h1>
          </div>

          <div className="mt-3 flex flex-wrap items-center gap-2 sm:justify-end">
            <div className="live-surface flex items-center gap-1 px-1 py-1">
              <button
                type="button"
                onClick={() => cyclePreviewScreen(-1)}
                className="rounded-lg px-3 py-2 text-sm text-[var(--live-text)] transition-colors hover:bg-[var(--live-surface-muted)] inline-flex items-center gap-1.5"
                aria-label="Previous screen"
                title="Previous screen"
                disabled={!schemaScreens.length}
              >
                <ChevronLeft className="h-4 w-4" />
                Previous
              </button>
              <button
                type="button"
                onClick={() => cyclePreviewScreen(1)}
                className="rounded-lg px-3 py-2 text-sm text-[var(--live-text)] transition-colors hover:bg-[var(--live-surface-muted)] inline-flex items-center gap-1.5"
                aria-label="Next screen"
                title="Next screen"
                disabled={!schemaScreens.length}
              >
                Next
                <ChevronRight className="h-4 w-4" />
              </button>
            </div>

            <Button variant="secondary" onClick={() => bootstrap().catch(() => undefined)}>
              Restart
            </Button>
          </div>
        </div>

        {isPreviewMode && activeScreen ? (
          <div className="mb-4 live-banner live-banner-info">
            Previewing screen {activePreviewIndex + 1} of {schemaScreens.length}: {activeScreen.title || activeScreen.id}
          </div>
        ) : null}

        {infoMessage ? <div className="mb-4 live-banner live-banner-success">{infoMessage}</div> : null}

        {errorMessage ? <div className="mb-4 live-banner live-banner-danger">{errorMessage}</div> : null}

        {(session.session.warnings || []).length > 0 ? (
          <div className="mb-4 space-y-2">
            {session.session.warnings?.map((warning, index) => (
              <div key={`${warning.field}-${index}`} className="live-banner live-banner-warning">
                <p className="font-medium">{warning.title || warning.type || "Warning"}</p>
                <p>{warning.message || "Please review your response."}</p>
              </div>
            ))}
          </div>
        ) : null}

        <div className="live-shell-card p-4 sm:p-6">
          {isPreviewMode && activeScreen
            ? renderScreen(activeScreen, {
                answers: session.answers || {},
                calculations: session.calculations || {},
                progress,
                sectionLabel,
                loading: false,
                medications: catalogMedications,
                packages: catalogPackages,
                upsellItems: catalogUpsellItems,
                authCompleted,
                paymentCompleted,
                setupIntent,
                onSubmit: handlePreviewAnswerSubmit,
                onAuthSubmit: handlePreviewAuthSubmit,
                onCreateSetupIntent: handlePreviewCreateSetupIntent,
                onConfirmSetupIntent: handlePreviewConfirmSetupIntent
              })
            : null}

          {!isPreviewMode && session.flow.blocking_gate === "auth" ? (
            <AuthGateScreen
              screen={currentScreen || { id: "auth_gate", type: "auth_gate", title: "Authentication required" }}
              progress={progress}
              sectionLabel={sectionLabel}
              showBack={false}
              onBack={() => undefined}
              loading={submitting}
              onSubmit={handleAuthSubmit}
            />
          ) : null}

          {!isPreviewMode && session.flow.blocking_gate === "payment" ? (
            <PaymentGateScreen
              screen={currentScreen || { id: "payment_gate", type: "payment_gate", title: "Payment required" }}
              progress={progress}
              sectionLabel={sectionLabel}
              showBack={false}
              onBack={() => undefined}
              loading={submitting}
              setupIntent={setupIntent}
              onCreateSetupIntent={handleCreateSetupIntent}
              onConfirmSetupIntent={handleConfirmSetupIntent}
            />
          ) : null}

          {!isPreviewMode && !session.flow.blocking_gate && currentScreen
            ? renderScreen(currentScreen, {
                answers: session.answers || {},
                calculations: session.calculations || {},
                progress,
                sectionLabel,
                loading: submitting,
                medications: catalogMedications,
                packages: catalogPackages,
                upsellItems: catalogUpsellItems,
                authCompleted,
                paymentCompleted,
                setupIntent,
                onSubmit: handleAnswerSubmit,
                onAuthSubmit: handleAuthSubmit,
                onCreateSetupIntent: handleCreateSetupIntent,
                onConfirmSetupIntent: handleConfirmSetupIntent
              })
            : null}

          {!isPreviewMode && !session.flow.blocking_gate && !currentScreen && session.flow.completed ? (
            <div className="py-10 text-center space-y-3">
              <h2 className="text-2xl live-heading">Submission complete</h2>
              {submissionResult ? (
                <>
                  <p className="text-sm live-muted">Form Request ID: {submissionResult.form_request_id}</p>
                  <p className="text-sm live-muted">Status: {submissionResult.status}</p>
                </>
              ) : (
                <Button
                  onClick={() =>
                    finalizeIfCompleted(session, sessionToken, authToken || undefined).catch(() => undefined)
                  }
                  isLoading={submitting}
                >
                  Finalize Submission
                </Button>
              )}
            </div>
          ) : null}
        </div>
      </div>
    </main>
  );
}
