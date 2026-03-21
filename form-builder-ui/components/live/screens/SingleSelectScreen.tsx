import { useEffect, useMemo, useState } from "react";
import ScreenLayout from "@/components/live/common/ScreenLayout";
import NavigationButtons from "@/components/live/common/NavigationButtons";
import RegionDropdown from "@/components/live/common/RegionDropdown";
import SingleSelectButtonGroup from "@/components/live/common/SingleSelectButtonGroup";
import Select from "@/components/live/ui/Select";
import type { LiveOption } from "@/lib/live-types";
import type { LiveScreenProps } from "@/components/live/screens/common";

const DROPDOWN_THRESHOLD = 15;

export default function SingleSelectScreen({
  screen,
  answers,
  onSubmit,
  showBack,
  onBack,
  progress,
  sectionLabel,
  loading
}: LiveScreenProps) {
  const answerId = screen.field_id || screen.id;
  const options = (screen.options || []) as LiveOption[];
  const required = Boolean(screen.required);
  const autoAdvance = screen.auto_advance !== false;
  const [selectedValue, setSelectedValue] = useState<string>(String((answers[answerId] as string) || ""));

  useEffect(() => {
    setSelectedValue(String((answers[answerId] as string) || ""));
  }, [answers, answerId]);

  const [isStateRestricted, setIsStateRestricted] = useState(screen.id === "home_state" && selectedValue === "AL");

  const renderAsDropdown = options.length > DROPDOWN_THRESHOLD;
  const isComplete = !required || Boolean(selectedValue);

  const handleSelect = (value: string) => {
    setSelectedValue(value);
    const payload: Record<string, unknown> = {
      [answerId]: value
    };
    if (answerId !== screen.id) payload[screen.id] = value;

    const restricted = screen.id === "home_state" && value === "AL";
    setIsStateRestricted(restricted);
    if (restricted) return;

    if (autoAdvance && !renderAsDropdown) {
      onSubmit(payload);
      return;
    }
  };

  const stateBlock = useMemo(() => {
    if (!isStateRestricted) return null;
    return (
      <div className="rounded-3xl border border-rose-200 bg-rose-50 px-5 py-4 text-sm text-rose-600 shadow-inner shadow-rose-100/60 mb-8">
        We are currently unable to service patients in Alabama.
      </div>
    );
  }, [isStateRestricted]);

  return (
    <ScreenLayout
      title={screen.title}
      helpText={screen.help_text}
      showBack={showBack}
      onBack={onBack}
      progress={progress}
      sectionLabel={sectionLabel}
    >
      {screen.id === "home_state" ? (
        <div className="space-y-4">
          <RegionDropdown value={selectedValue} onChange={handleSelect} placeholder="Select your state" />
          {stateBlock}
          <NavigationButtons
            onNext={() => onSubmit({ [answerId]: selectedValue })}
            isNextDisabled={!selectedValue || isStateRestricted}
            isNextLoading={loading}
            showBack={showBack}
            onBack={onBack}
          />
        </div>
      ) : renderAsDropdown ? (
        <div>
          <Select
            id={answerId}
            options={options}
            value={selectedValue}
            onChange={(event) => handleSelect(event.target.value)}
            required={required}
          />
          <NavigationButtons
            onNext={() => onSubmit({ [answerId]: selectedValue })}
            isNextDisabled={!isComplete}
            isNextLoading={loading}
            showBack={showBack}
            onBack={onBack}
          />
        </div>
      ) : (
        <div>
          <SingleSelectButtonGroup options={options} selectedValue={selectedValue} onSelect={handleSelect} />
          {!autoAdvance ? (
            <NavigationButtons
              onNext={() => onSubmit({ [answerId]: selectedValue })}
              isNextDisabled={!isComplete}
              isNextLoading={loading}
              showBack={showBack}
              onBack={onBack}
            />
          ) : showBack ? (
            <div className="w-full flex justify-center mt-7">
              <button
                type="button"
                onClick={onBack}
                className="text-sm live-muted hover:text-[var(--live-text)]"
              >
                Back
              </button>
            </div>
          ) : null}
        </div>
      )}
    </ScreenLayout>
  );
}
