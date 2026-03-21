import { useEffect, useState } from "react";
import ScreenLayout from "@/components/live/common/ScreenLayout";
import Input from "@/components/live/ui/Input";
import NavigationButtons from "@/components/live/common/NavigationButtons";
import type { LiveScreenProps } from "@/components/live/screens/common";

function parseDate(value: string): Date | null {
  const raw = value.trim();
  if (!raw) return null;

  if (/^\d{4}-\d{2}-\d{2}$/.test(raw)) {
    const [year, month, day] = raw.split("-").map(Number);
    const date = new Date(year, month - 1, day);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  if (/^\d{2}\/\d{2}\/\d{4}$/.test(raw)) {
    const [month, day, year] = raw.split("/").map(Number);
    const date = new Date(year, month - 1, day);
    return Number.isNaN(date.getTime()) ? null : date;
  }

  return null;
}

function formatDateToIso(value: string): string {
  const parsed = parseDate(value);
  if (!parsed) return "";
  const yyyy = parsed.getFullYear();
  const mm = String(parsed.getMonth() + 1).padStart(2, "0");
  const dd = String(parsed.getDate()).padStart(2, "0");
  return `${yyyy}-${mm}-${dd}`;
}

export default function TextScreen({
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

  const isDobField = screen.id.endsWith("dob") || screen.id.includes(".dob");

  const validate = (candidate: string): boolean => {
    if (screen.required && !candidate.trim()) {
      setError("This field is required.");
      return false;
    }

    if (!candidate.trim()) {
      setError("");
      return true;
    }

    const validation = screen.validation || {};
    if (validation.pattern) {
      const regex = new RegExp(validation.pattern);
      if (!regex.test(candidate)) {
        setError(validation.error || "Enter a valid value.");
        return false;
      }
    }

    if (isDobField || validation.min_age !== undefined || validation.max_age !== undefined) {
      const parsed = parseDate(candidate);
      if (!parsed) {
        setError(validation.error || "Enter date as MM/DD/YYYY.");
        return false;
      }

      const today = new Date();
      today.setHours(0, 0, 0, 0);
      if (parsed > today) {
        setError("Date cannot be in the future.");
        return false;
      }

      let age = today.getFullYear() - parsed.getFullYear();
      const monthDelta = today.getMonth() - parsed.getMonth();
      if (monthDelta < 0 || (monthDelta === 0 && today.getDate() < parsed.getDate())) {
        age -= 1;
      }

      if (validation.min_age !== undefined && age < validation.min_age) {
        setError(validation.error || `Minimum age is ${validation.min_age}.`);
        return false;
      }

      if (validation.max_age !== undefined && age > validation.max_age) {
        setError(validation.error || `Maximum age is ${validation.max_age}.`);
        return false;
      }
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
          onSubmit({ [screen.id]: value });
        }}
        className="w-full space-y-8"
      >
        {screen.multiline ? (
          <div className="w-full">
            <label className="text-sm leading-none font-medium select-none mb-2 text-[var(--live-text)] block" htmlFor={screen.id}>
              {screen.label || screen.title}
              {screen.required ? <span className="text-[var(--live-accent)] ml-1">*</span> : null}
            </label>
            <textarea
              id={screen.id}
              value={value}
              rows={screen.rows || 4}
              onChange={(event) => setValue(event.target.value)}
              onBlur={() => validate(value)}
              placeholder={screen.placeholder}
              className={`live-input px-4 py-3 rounded-xl resize-none ${
                error
                  ? "border-red-400 focus:border-red-500 focus:ring-4 focus:ring-red-100"
                  : ""
              } outline-none`}
            />
            {error ? <p className="mt-2 text-sm font-medium text-red-500">{error}</p> : null}
          </div>
        ) : (
          <Input
            id={screen.id}
            type={isDobField ? "date" : "text"}
            label={screen.label || screen.title}
            help_text={screen.help_text}
            placeholder={isDobField ? "" : screen.placeholder}
            value={isDobField ? formatDateToIso(value) : value}
            onChange={(event) => {
              if (isDobField) {
                const iso = event.target.value;
                if (!iso) {
                  setValue("");
                  return;
                }
                const [yyyy, mm, dd] = iso.split("-");
                setValue(`${mm}/${dd}/${yyyy}`);
                return;
              }
              setValue(event.target.value);
            }}
            onBlur={() => validate(value)}
            error={error || undefined}
            required={Boolean(screen.required)}
          />
        )}

        <NavigationButtons
          onNext={() => {
            if (!validate(value)) return;
            onSubmit({ [screen.id]: value });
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
