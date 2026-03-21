import { useEffect, useState } from "react";
import ScreenLayout from "@/components/live/common/ScreenLayout";
import Input from "@/components/live/ui/Input";
import NavigationButtons from "@/components/live/common/NavigationButtons";
import type { LiveScreenProps } from "@/components/live/screens/common";

export default function NumberScreen({
  screen,
  answers,
  onSubmit,
  showBack,
  onBack,
  progress,
  sectionLabel,
  loading
}: LiveScreenProps) {
  const [value, setValue] = useState<string>(String((answers[screen.id] as string) || ""));
  const [error, setError] = useState<string>("");

  useEffect(() => {
    setValue(String((answers[screen.id] as string) || ""));
    setError("");
  }, [answers, screen.id]);

  const validate = (candidate: string): boolean => {
    if (screen.required && !candidate.trim()) {
      setError("This field is required.");
      return false;
    }

    if (!candidate.trim()) {
      setError("");
      return true;
    }

    const parsed = Number(candidate);
    if (Number.isNaN(parsed)) {
      setError("Please enter a valid number.");
      return false;
    }

    if (screen.min !== undefined && parsed < Number(screen.min)) {
      setError(`Value must be at least ${screen.min}.`);
      return false;
    }

    if (screen.max !== undefined && parsed > Number(screen.max)) {
      setError(`Value must be no more than ${screen.max}.`);
      return false;
    }

    setError("");
    return true;
  };

  const isComplete = !screen.required || Boolean(value.trim());

  return (
    <ScreenLayout
      title={screen.title}
      helpText={screen.help_text}
      showBack={showBack}
      onBack={onBack}
      progress={progress}
      sectionLabel={sectionLabel}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!validate(value)) return;
          onSubmit({ [screen.id]: Number(value) });
        }}
        className="w-full space-y-8"
      >
        <Input
          id={screen.id}
          type="text"
          inputMode="decimal"
          value={value}
          onChange={(event) => {
            const next = event.target.value;
            if (/^\d*(\.\d*)?$/.test(next)) setValue(next);
          }}
          onBlur={() => validate(value)}
          placeholder={screen.placeholder}
          suffix={screen.suffix}
          error={error || undefined}
        />

        <NavigationButtons
          onNext={() => {
            if (!validate(value)) return;
            onSubmit({ [screen.id]: Number(value) });
          }}
          isNextDisabled={!isComplete}
          isNextLoading={loading}
          nextButtonType="submit"
          showBack={showBack}
          onBack={onBack}
        />
      </form>
    </ScreenLayout>
  );
}
