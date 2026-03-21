import { useState } from "react";
import ScreenLayout from "@/components/live/common/ScreenLayout";
import Button from "@/components/live/ui/Button";
import Input from "@/components/live/ui/Input";
import type { LiveScreen } from "@/lib/live-types";

interface PaymentGateScreenProps {
  screen: LiveScreen;
  progress: number;
  sectionLabel: string;
  showBack: boolean;
  onBack: () => void;
  loading?: boolean;
  setupIntent?: {
    setup_intent_id: string;
    client_secret: string;
    customer_id: string;
    status: string;
  } | null;
  onCreateSetupIntent: () => void;
  onConfirmSetupIntent: (setupIntentId: string) => void;
}

export default function PaymentGateScreen({
  screen,
  progress,
  sectionLabel,
  showBack,
  onBack,
  loading,
  setupIntent,
  onCreateSetupIntent,
  onConfirmSetupIntent
}: PaymentGateScreenProps) {
  const [manualSetupIntentId, setManualSetupIntentId] = useState("");

  return (
    <ScreenLayout
      title={screen.title || "Add payment method"}
      helpText={screen.help_text || "Set up your payment method to continue."}
      showBack={showBack}
      onBack={onBack}
      progress={progress}
      sectionLabel={sectionLabel}
    >
      <div className="space-y-4">
        <div className="live-surface p-4">
          <p className="text-sm live-muted">
            Start secure card setup, then confirm once your card has been added.
          </p>
          <p className="text-sm live-muted mt-2">
            We do not charge your card until your submission is approved by a consultant.
          </p>
        </div>

        <div className="flex flex-wrap gap-2">
          <Button onClick={onCreateSetupIntent} isLoading={loading}>
            Add card & payment info
          </Button>
          <Button
            variant="secondary"
            onClick={() => onConfirmSetupIntent(manualSetupIntentId || setupIntent?.setup_intent_id || "")}
            isLoading={loading}
            disabled={!manualSetupIntentId && !setupIntent?.setup_intent_id}
          >
            Confirm card setup
          </Button>
        </div>

        <Input
          id="payment_setup_intent_id"
          label="Confirmation code"
          placeholder="Paste the code here"
          value={manualSetupIntentId}
          onChange={(event) => setManualSetupIntentId(event.target.value)}
          help_text="If you completed card setup in another window, paste the confirmation code here."
        />

        {setupIntent ? (
          <div className="live-banner live-banner-info text-sm space-y-1">
            Your secure card form is ready.
          </div>
        ) : null}
      </div>
    </ScreenLayout>
  );
}
