import { AlertCircle } from "lucide-react";
import { useEffect, useState } from "react";
import ScreenLayout from "@/components/live/common/ScreenLayout";
import CheckboxGroup from "@/components/live/common/CheckboxGroup";
import Input from "@/components/live/ui/Input";
import NavigationButtons from "@/components/live/common/NavigationButtons";
import type { LiveOption } from "@/lib/live-types";
import type { LiveScreenProps } from "@/components/live/screens/common";

export default function MultiSelectScreen({
  screen,
  answers,
  onSubmit,
  showBack,
  onBack,
  progress,
  sectionLabel,
  loading
}: LiveScreenProps) {
  const [selectedValues, setSelectedValues] = useState<string[]>(
    Array.isArray(answers[screen.id]) ? (answers[screen.id] as string[]) : []
  );

  const otherTextId = screen.other_text_id || "";
  const [otherTextValue, setOtherTextValue] = useState<string>(String((answers[otherTextId] as string) || ""));

  useEffect(() => {
    setSelectedValues(Array.isArray(answers[screen.id]) ? (answers[screen.id] as string[]) : []);
    setOtherTextValue(String((answers[otherTextId] as string) || ""));
  }, [answers, screen.id, otherTextId]);

  const required = Boolean(screen.required);
  const isComplete = !required || selectedValues.length > 0;
  const activeWarnings = (screen.conditional_warnings || []).filter((warning) =>
    selectedValues.includes(String(warning.show_if_value || ""))
  );

  return (
    <ScreenLayout
      title={screen.title}
      helpText={screen.help_text}
      showBack={showBack}
      onBack={onBack}
      progress={progress}
      sectionLabel={sectionLabel}
    >
      <div className="mb-8">
        <CheckboxGroup
          id={screen.id}
          label={screen.label || ""}
          options={(screen.options || []) as LiveOption[]}
          selectedValues={selectedValues}
          onChange={(values) => {
            setSelectedValues(values);
            if (otherTextId && !values.includes("other")) setOtherTextValue("");
          }}
          variant={(screen.options || []).length > 5 ? "pills" : "default"}
        />

        {otherTextId && selectedValues.includes("other") ? (
          <div className="mt-4">
            <Input
              id={otherTextId}
              placeholder={screen.other_text_placeholder || "Please specify"}
              value={otherTextValue}
              onChange={(event) => setOtherTextValue(event.target.value)}
            />
          </div>
        ) : null}

        {activeWarnings.map((warning, index) => (
          <div
            key={`${warning.show_if_value}-${index}`}
            className="mt-4 p-4 rounded-xl bg-red-50 border border-red-200 flex items-start gap-3"
          >
            <AlertCircle className="w-5 h-5 text-red-500 flex-shrink-0 mt-0.5" />
            <div>
              <p className="text-sm font-medium text-red-900">{warning.title || "Important"}</p>
              <p className="text-sm text-red-700 mt-1">{warning.message}</p>
            </div>
          </div>
        ))}
      </div>

      <NavigationButtons
        onNext={() => {
          const payload: Record<string, unknown> = { [screen.id]: selectedValues };
          if (otherTextId) payload[otherTextId] = selectedValues.includes("other") ? otherTextValue : "";
          onSubmit(payload);
        }}
        isNextDisabled={!isComplete}
        isNextLoading={loading}
        showBack={showBack}
        onBack={onBack}
      />
    </ScreenLayout>
  );
}
