import { useEffect, useState } from "react";
import ScreenLayout from "@/components/live/common/ScreenLayout";
import NavigationButtons from "@/components/live/common/NavigationButtons";
import SingleSelectButtonGroup from "@/components/live/common/SingleSelectButtonGroup";
import type { LiveCatalogMedication, LiveScreen } from "@/lib/live-types";

interface MedicationChoiceScreenProps {
  screen: LiveScreen;
  medications: LiveCatalogMedication[];
  answers: Record<string, unknown>;
  progress: number;
  sectionLabel: string;
  showBack: boolean;
  onBack: () => void;
  loading?: boolean;
  onSubmit: (payload: Record<string, unknown>) => void;
}

function normalizeSelectedMedicationIds(answers: Record<string, unknown>): string[] {
  const fromArray = answers.selected_medication_ids || answers.medication_ids;
  if (Array.isArray(fromArray)) {
    return fromArray.map((entry) => String(entry || "").trim()).filter(Boolean);
  }

  const single = String((answers.selected_medication_id as string) || (answers.medication_id as string) || "").trim();
  return single ? [single] : [];
}

export default function MedicationChoiceScreen({
  screen,
  medications,
  answers,
  progress,
  sectionLabel,
  showBack,
  onBack,
  loading,
  onSubmit
}: MedicationChoiceScreenProps) {
  const [selectedMedicationIds, setSelectedMedicationIds] = useState<string[]>(normalizeSelectedMedicationIds(answers));
  const isMultiSelect = screen.type === "multi_select";

  useEffect(() => {
    setSelectedMedicationIds(normalizeSelectedMedicationIds(answers));
  }, [answers]);

  const options = medications.map((medication) => ({
    value: medication.id,
    label: medication.name
  }));

  const selectedMedicationId = selectedMedicationIds[0] || "";
  const isComplete = options.length === 0 || selectedMedicationIds.length > 0;

  return (
    <ScreenLayout
      title={screen.title || "Choose your medication"}
      helpText={screen.help_text || "Select your preferred medication."}
      showBack={showBack}
      onBack={onBack}
      progress={progress}
      sectionLabel={sectionLabel}
    >
      {options.length > 0 ? (
        isMultiSelect ? (
          <div className="space-y-2">
            {options.map((option) => {
              const checked = selectedMedicationIds.includes(option.value);
              return (
                <label
                  key={option.value}
                  className={`flex items-center gap-3 rounded-xl border p-3 cursor-pointer transition-colors ${
                    checked
                      ? "border-[var(--live-accent)]/40 bg-[var(--live-surface-muted)]"
                      : "border-[var(--live-border)] bg-white hover:border-[var(--live-accent)]/30"
                  }`}
                >
                  <input
                    type="checkbox"
                    checked={checked}
                    onChange={(event) => {
                      const isChecked = event.target.checked;
                      setSelectedMedicationIds((previous) => {
                        if (isChecked) return Array.from(new Set([ ...previous, option.value ]));
                        return previous.filter((id) => id !== option.value);
                      });
                    }}
                  />
                  <span className="text-sm text-neutral-800">{option.label}</span>
                </label>
              );
            })}
          </div>
        ) : (
          <SingleSelectButtonGroup
            options={options}
            selectedValue={selectedMedicationId}
            onSelect={(value) => setSelectedMedicationIds(value ? [value] : [])}
          />
        )
      ) : (
        <div className="live-surface p-4 text-sm live-muted">
          No medications are assigned to this form yet.
        </div>
      )}

      <NavigationButtons
        onNext={() => {
          const selected = medications.filter((item) => selectedMedicationIds.includes(item.id));
          onSubmit({
            selected_medication_id: selectedMedicationIds[0] || null,
            medication_id: selectedMedicationIds[0] || null,
            selected_medication_ids: selectedMedicationIds,
            medication_ids: selectedMedicationIds,
            selected_medication_slug: selected[0]?.slug || null,
            selected_medication_name: selected[0]?.name || null,
            selected_medication_slugs: selected.map((item) => item.slug),
            selected_medication_names: selected.map((item) => item.name)
          });
        }}
        isNextDisabled={!isComplete}
        isNextLoading={loading}
        showBack={showBack}
        onBack={onBack}
      />
    </ScreenLayout>
  );
}
