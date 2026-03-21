import { useEffect, useMemo, useState } from "react";
import { Elements, PaymentElement, useElements, useStripe } from "@stripe/react-stripe-js";
import { loadStripe } from "@stripe/stripe-js";
import ScreenLayout from "@/components/live/common/ScreenLayout";
import Button from "@/components/live/ui/Button";
import Input from "@/components/live/ui/Input";
import NavigationButtons from "@/components/live/common/NavigationButtons";
import type { LiveScreen } from "@/lib/live-types";

const STRIPE_PUBLISHABLE_KEY = process.env.NEXT_PUBLIC_STRIPE_PUBLISHABLE_KEY || "";
const stripePromise = STRIPE_PUBLISHABLE_KEY ? loadStripe(STRIPE_PUBLISHABLE_KEY) : null;

interface CheckoutAccountScreenProps {
  screen: LiveScreen;
  progress: number;
  sectionLabel: string;
  showBack: boolean;
  onBack: () => void;
  loading?: boolean;
  authCompleted: boolean;
  paymentCompleted: boolean;
  setupIntent?: {
    setup_intent_id: string;
    client_secret: string;
    customer_id: string;
    status: string;
  } | null;
  onAuthenticate: (payload: {
    mode: "auto" | "login" | "register";
    email: string;
    phone?: string;
    password: string;
    password_confirmation?: string;
  }) => Promise<void>;
  onCreateSetupIntent: () => Promise<void>;
  onConfirmSetupIntent: (setupIntentId: string) => Promise<void>;
  onSubmit: (payload: Record<string, unknown>) => void;
}

interface ScreenField {
  id?: string;
  type?: string;
  label?: string;
  required?: boolean;
  links?: Array<{
    label?: string;
    url?: string;
  }>;
}

function flattenScreenFields(rawFields: unknown): ScreenField[] {
  const queue = Array.isArray(rawFields) ? [ ...rawFields ] : [];
  const fields: ScreenField[] = [];

  while (queue.length > 0) {
    const entry = queue.shift();

    if (Array.isArray(entry)) {
      queue.push(...entry);
      continue;
    }

    if (!entry || typeof entry !== "object") continue;
    const field = entry as ScreenField & { fields?: unknown };
    fields.push(field);

    if (Array.isArray(field.fields)) {
      queue.push(...field.fields);
    }
  }

  return fields;
}

function StripeSetupIntentForm({
  clientSecret,
  loading,
  onConfirmSetupIntent
}: {
  clientSecret: string;
  loading?: boolean;
  onConfirmSetupIntent: (setupIntentId: string) => Promise<void>;
}) {
  const stripe = useStripe();
  const elements = useElements();
  const [processing, setProcessing] = useState(false);
  const [errorMessage, setErrorMessage] = useState("");

  const saveCard = async () => {
    if (!stripe || !elements) return;

    setProcessing(true);
    setErrorMessage("");

    try {
      const submitResult = await elements.submit();
      if (submitResult.error) {
        throw new Error(submitResult.error.message || "Please check your card details and try again.");
      }

      const confirmResult = await stripe.confirmSetup({
        elements,
        clientSecret,
        redirect: "if_required"
      });

      if (confirmResult.error) {
        throw new Error(confirmResult.error.message || "We could not save your card. Please try again.");
      }

      const setupIntentId = confirmResult.setupIntent?.id || "";
      if (!setupIntentId) {
        throw new Error("We could not complete card setup. Please try again.");
      }

      await onConfirmSetupIntent(setupIntentId);
    } catch (error) {
      setErrorMessage(error instanceof Error ? error.message : "We could not save your card. Please try again.");
    } finally {
      setProcessing(false);
    }
  };

  return (
    <div className="space-y-3">
      <div className="live-surface p-3">
        <PaymentElement options={{ layout: "tabs" }} />
      </div>

      {errorMessage ? (
        <div className="rounded-xl border border-red-200 bg-red-50 p-3 text-xs text-red-700">{errorMessage}</div>
      ) : null}

      <Button onClick={saveCard} disabled={!stripe || !elements} isLoading={loading || processing}>
        Save card securely
      </Button>
    </div>
  );
}

export default function CheckoutAccountScreen({
  screen,
  progress,
  sectionLabel,
  showBack,
  onBack,
  loading,
  authCompleted,
  paymentCompleted,
  setupIntent,
  onAuthenticate,
  onCreateSetupIntent,
  onConfirmSetupIntent,
  onSubmit
}: CheckoutAccountScreenProps) {
  const [mode, setMode] = useState<"auto" | "login" | "register">("auto");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [passwordConfirmation, setPasswordConfirmation] = useState("");
  const [consentAnswers, setConsentAnswers] = useState<Record<string, boolean>>({});

  const consentFields = useMemo(
    () =>
      flattenScreenFields(screen.fields).filter((field) => {
        const type = (field.type || "").toLowerCase();
        return (type === "consent_item" || type === "checkbox") && field.id;
      }),
    [screen.fields]
  );

  const requiredConsentIds = useMemo(
    () => consentFields.filter((field) => field.required).map((field) => String(field.id)),
    [consentFields]
  );

  useEffect(() => {
    setConsentAnswers((previous) => {
      const next: Record<string, boolean> = {};

      consentFields.forEach((field) => {
        const fieldId = String(field.id);
        next[fieldId] = previous[fieldId] || false;
      });

      return next;
    });
  }, [consentFields]);

  const canAuthSubmit =
    email.trim().length > 0 &&
    password.length >= 8 &&
    (mode !== "register" || passwordConfirmation.length >= 8);
  const canUseStripeElements = Boolean(stripePromise && setupIntent?.client_secret);
  const requiredConsentsAccepted = requiredConsentIds.every((fieldId) => consentAnswers[fieldId] === true);

  return (
    <ScreenLayout
      title={screen.title || "Create Your Account"}
      helpText={screen.help_text || "Login/register and save card to complete your order."}
      showBack={showBack}
      onBack={onBack}
      progress={progress}
      sectionLabel={sectionLabel}
    >
      <div className="space-y-4">
        <div className="live-surface p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base text-[#0F172A]">1) Patient login or registration</h3>
            <span className={`text-xs ${authCompleted ? "text-emerald-700" : "text-[var(--live-muted)]"}`}>
              {authCompleted ? "Completed" : "Pending"}
            </span>
          </div>

          {!authCompleted ? (
            <>
              <div className="flex flex-wrap gap-2">
                {[
                  { key: "auto", label: "Auto" },
                  { key: "login", label: "Login" },
                  { key: "register", label: "Register" }
                ].map((entry) => (
                  <button
                    key={entry.key}
                    type="button"
                    onClick={() => setMode(entry.key as "auto" | "login" | "register")}
                    className={`live-chip ${mode === entry.key ? "live-chip-active" : ""}`}
                  >
                    {entry.label}
                  </button>
                ))}
              </div>

              <Input id="checkout_email" label="Email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} />
              <Input id="checkout_phone" label="Phone" value={phone} onChange={(event) => setPhone(event.target.value)} />
              <Input
                id="checkout_password"
                label={mode === "login" ? "Password" : "Create password"}
                type="password"
                value={password}
                onChange={(event) => setPassword(event.target.value)}
              />
              {mode === "register" ? (
                <Input
                  id="checkout_password_confirmation"
                  label="Confirm password"
                  type="password"
                  value={passwordConfirmation}
                  onChange={(event) => setPasswordConfirmation(event.target.value)}
                />
              ) : null}

              <Button
                onClick={() =>
                  onAuthenticate({
                    mode,
                    email: email.trim(),
                    phone: phone.trim() || undefined,
                    password,
                    password_confirmation: mode === "register" ? passwordConfirmation : undefined
                  })
                }
                disabled={!canAuthSubmit}
                isLoading={loading}
              >
                Authenticate
              </Button>
            </>
          ) : (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700">
              Patient authentication completed. Use page-level sign out to switch accounts.
            </div>
          )}
        </div>

        <div className="live-surface p-4 space-y-3">
          <div className="flex items-center justify-between">
            <h3 className="text-base text-[#0F172A]">2) Add your payment card</h3>
            <span className={`text-xs ${paymentCompleted ? "text-emerald-700" : "text-[var(--live-muted)]"}`}>
              {paymentCompleted ? "Completed" : "Pending"}
            </span>
          </div>

          <p className="text-xs live-muted">Set up your card securely to continue.</p>
          <p className="text-xs live-muted">
            We do not charge your card until your submission is approved by a consultant.
          </p>

          {!STRIPE_PUBLISHABLE_KEY ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-700">
              Card setup is temporarily unavailable. Please refresh the page or try again shortly.
            </div>
          ) : null}

          {!paymentCompleted ? (
            <div className="flex flex-wrap gap-2">
              <Button onClick={onCreateSetupIntent} isLoading={loading} disabled={!authCompleted}>
                Add card & payment info
              </Button>
            </div>
          ) : null}

          {setupIntent && !paymentCompleted ? (
            <div className="live-banner live-banner-info text-xs">
              Enter your card details below. Your card information is processed securely by Stripe.
            </div>
          ) : null}

          {authCompleted && !paymentCompleted && setupIntent && canUseStripeElements ? (
            <Elements key={setupIntent.setup_intent_id} stripe={stripePromise} options={{ clientSecret: setupIntent.client_secret }}>
              <StripeSetupIntentForm clientSecret={setupIntent.client_secret} loading={loading} onConfirmSetupIntent={onConfirmSetupIntent} />
            </Elements>
          ) : null}

          {authCompleted && !paymentCompleted && setupIntent && !canUseStripeElements ? (
            <div className="rounded-xl border border-amber-200 bg-amber-50 p-3 text-xs text-amber-700">
              Secure card form could not load. Please refresh and try again.
            </div>
          ) : null}

          {paymentCompleted ? (
            <div className="rounded-xl border border-emerald-200 bg-emerald-50 p-3 text-xs text-emerald-700">
              Payment information is already on file. You can continue.
            </div>
          ) : null}
        </div>

        {consentFields.length > 0 ? (
          <div className="live-surface p-4 space-y-3">
            <div className="flex items-center justify-between">
              <h3 className="text-base text-[#0F172A]">3) Confirm required consents</h3>
              <span className={`text-xs ${requiredConsentsAccepted ? "text-emerald-700" : "text-[var(--live-muted)]"}`}>
                {requiredConsentsAccepted ? "Completed" : "Pending"}
              </span>
            </div>

            {consentFields.map((field) => {
              const fieldId = String(field.id);
              const links = Array.isArray(field.links) ? field.links : [];
              return (
                <label key={fieldId} className="flex items-start gap-3 rounded-xl border border-[var(--live-border)] bg-white px-3 py-2">
                  <input
                    type="checkbox"
                    className="mt-1 h-4 w-4 rounded border-[var(--live-border-strong)]"
                    style={{ accentColor: "var(--live-accent)" }}
                    checked={Boolean(consentAnswers[fieldId])}
                    onChange={(event) =>
                      setConsentAnswers((previous) => ({
                        ...previous,
                        [fieldId]: event.target.checked
                      }))
                    }
                  />
                  <span className="text-xs text-[var(--live-text)]">
                    {field.label || "I agree"}
                    {field.required ? <span className="ml-1 text-[#dc2626]">*</span> : null}
                    {links.length > 0 ? (
                      <span className="ml-1">
                        {links.map((link, index) => (
                          <span key={`${fieldId}-link-${index}`}>
                            {index > 0 ? ", " : " "}
                            <a
                              href={link.url || "#"}
                              target="_blank"
                              rel="noreferrer"
                              className="text-[var(--live-primary)] underline decoration-transparent hover:decoration-current"
                            >
                              {link.label || "Read policy"}
                            </a>
                          </span>
                        ))}
                      </span>
                    ) : null}
                  </span>
                </label>
              );
            })}
          </div>
        ) : null}
      </div>

      <NavigationButtons
        onNext={() =>
          onSubmit({
            email: email.trim(),
            phone: phone.trim() || null,
            setup_intent_id: setupIntent?.setup_intent_id || null,
            ...consentAnswers
          })
        }
        isNextDisabled={!authCompleted || !paymentCompleted || !requiredConsentsAccepted}
        isNextLoading={loading}
        showBack={showBack}
        onBack={onBack}
        nextLabel="Continue"
      />
    </ScreenLayout>
  );
}
