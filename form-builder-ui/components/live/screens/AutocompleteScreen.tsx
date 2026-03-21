import { useEffect, useMemo, useState } from "react";
import ScreenLayout from "@/components/live/common/ScreenLayout";
import NavigationButtons from "@/components/live/common/NavigationButtons";
import RegionDropdown from "@/components/live/common/RegionDropdown";
import Select from "@/components/live/ui/Select";
import type { LiveOption } from "@/lib/live-types";
import type { LiveScreenProps } from "@/components/live/screens/common";

export default function AutocompleteScreen({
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
  const required = Boolean(screen.required);
  const [query, setQuery] = useState("");
  const [selectedValue, setSelectedValue] = useState<string>(String((answers[answerId] as string) || ""));

  const options = useMemo(() => (screen.options || []) as LiveOption[], [screen.options]);
  const isComplete = !required || Boolean(selectedValue);

  useEffect(() => {
    setSelectedValue(String((answers[answerId] as string) || ""));
  }, [answers, answerId]);

  const filteredOptions = useMemo(() => {
    const normalized = query.trim().toLowerCase();
    if (!normalized) return options;
    return options.filter((option) => option.label.toLowerCase().includes(normalized));
  }, [options, query]);

  if (screen.id === "home_state") {
    return (
      <ScreenLayout
        title={screen.title}
        helpText={screen.help_text}
        showBack={showBack}
        onBack={onBack}
        progress={progress}
        sectionLabel={sectionLabel}
      >
        <RegionDropdown value={selectedValue} onChange={setSelectedValue} />
        <NavigationButtons
          onNext={() => onSubmit({ [answerId]: selectedValue })}
          isNextDisabled={!isComplete}
          isNextLoading={loading}
          showBack={showBack}
          onBack={onBack}
        />
      </ScreenLayout>
    );
  }

  return (
    <ScreenLayout
      title={screen.title}
      helpText={screen.help_text}
      showBack={showBack}
      onBack={onBack}
      progress={progress}
      sectionLabel={sectionLabel}
    >
      <div className="space-y-4">
        <input
          value={query}
          onChange={(event) => setQuery(event.target.value)}
          placeholder="Type to filter options"
          className="live-input px-4 py-3 rounded-xl"
        />
        <Select
          id={answerId}
          options={filteredOptions}
          value={selectedValue}
          onChange={(event) => setSelectedValue(event.target.value)}
          required={required}
        />
      </div>

      <NavigationButtons
        onNext={() => onSubmit({ [answerId]: selectedValue })}
        isNextDisabled={!isComplete}
        isNextLoading={loading}
        showBack={showBack}
        onBack={onBack}
      />
    </ScreenLayout>
  );
}
