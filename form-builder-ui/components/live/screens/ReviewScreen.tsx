import ScreenLayout from "@/components/live/common/ScreenLayout";
import NavigationButtons from "@/components/live/common/NavigationButtons";
import type { LiveScreenProps } from "@/components/live/screens/common";

function formatAnswer(value: unknown): string {
  if (value === undefined || value === null || value === "") return "Not answered";
  if (Array.isArray(value)) return value.join(", ");
  if (typeof value === "boolean") return value ? "Yes" : "No";
  return String(value);
}

export default function ReviewScreen({
  screen,
  answers,
  onSubmit,
  showBack,
  onBack,
  progress,
  sectionLabel,
  loading
}: LiveScreenProps) {
  const entries = Object.entries(answers).filter(([key]) => !key.startsWith("__"));

  return (
    <ScreenLayout
      title={screen.title || "Review"}
      helpText={screen.help_text || "Please review your answers before continuing."}
      showBack={showBack}
      onBack={onBack}
      progress={progress}
      sectionLabel={sectionLabel}
    >
      <div className="w-full text-left space-y-3 mb-8">
        {entries.map(([key, value]) => (
          <div key={key} className="live-surface p-4">
            <p className="text-xs uppercase tracking-wide live-muted mb-1">{key}</p>
            <p className="text-[#1e293b]">{formatAnswer(value)}</p>
          </div>
        ))}
      </div>

      <NavigationButtons
        onNext={() => onSubmit({})}
        isNextLoading={loading}
        nextLabel={screen.cta_primary?.label || "Continue"}
        showBack={showBack}
        onBack={onBack}
      />
    </ScreenLayout>
  );
}
