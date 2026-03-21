import { useEffect, useMemo, useState } from "react";
import ScreenLayout from "@/components/live/common/ScreenLayout";
import NavigationButtons from "@/components/live/common/NavigationButtons";
import Input from "@/components/live/ui/Input";
import Select from "@/components/live/ui/Select";
import Checkbox from "@/components/live/ui/Checkbox";
import CheckboxGroup from "@/components/live/common/CheckboxGroup";
import RegionDropdown from "@/components/live/common/RegionDropdown";
import type { LiveField, LiveOption } from "@/lib/live-types";
import type { LiveScreenProps } from "@/components/live/screens/common";

function flattenFields(items: Array<LiveField | LiveField[]>): LiveField[] {
  const result: LiveField[] = [];

  for (const item of items || []) {
    if (Array.isArray(item)) {
      result.push(...flattenFields(item));
      continue;
    }

    result.push(item);

    if (item.type === "medication_details_group" && Array.isArray(item.fields)) {
      result.push(...flattenFields(item.fields));
    }
  }

  return result;
}

export default function CompositeScreen({
  screen,
  answers,
  onSubmit,
  showBack,
  onBack,
  progress,
  sectionLabel,
  loading
}: LiveScreenProps) {
  const allFields = useMemo(() => flattenFields((screen.fields || []) as Array<LiveField | LiveField[]>), [screen.fields]);

  const [localAnswers, setLocalAnswers] = useState<Record<string, unknown>>({});
  const [errors, setErrors] = useState<Record<string, string>>({});

  useEffect(() => {
    const snapshot: Record<string, unknown> = {};
    allFields.forEach((field) => {
      snapshot[field.id] = answers[field.id];
    });
    setLocalAnswers(snapshot);
    setErrors({});
  }, [answers, allFields]);

  const setFieldValue = (fieldId: string, value: unknown) => {
    setLocalAnswers((previous) => ({ ...previous, [fieldId]: value }));
    setErrors((previous) => {
      const next = { ...previous };
      delete next[fieldId];
      return next;
    });
  };

  const validate = (): boolean => {
    const nextErrors: Record<string, string> = {};

    allFields.forEach((field) => {
      if (!field.required) return;

      const value = localAnswers[field.id];
      if (field.type === "checkbox" || field.type === "consent_item") {
        if (value !== true) nextErrors[field.id] = "This field is required.";
        return;
      }

      if (Array.isArray(value)) {
        if (value.length === 0) nextErrors[field.id] = "This field is required.";
        return;
      }

      if (value === undefined || value === null || String(value).trim() === "") {
        nextErrors[field.id] = "This field is required.";
      }
    });

    setErrors(nextErrors);
    return Object.keys(nextErrors).length === 0;
  };

  const isComplete = allFields
    .filter((field) => field.required)
    .every((field) => {
      const value = localAnswers[field.id];
      if (field.type === "checkbox" || field.type === "consent_item") return value === true;
      if (Array.isArray(value)) return value.length > 0;
      return !(value === undefined || value === null || String(value).trim() === "");
    });

  return (
    <ScreenLayout
      title={screen.title}
      helpText={screen.help_text}
      showBack={showBack}
      onBack={onBack}
      progress={progress}
      sectionLabel={sectionLabel}
    >
      <div className="space-y-5">
        {allFields.map((field) => {
          const value = localAnswers[field.id];
          const error = errors[field.id];

          if (field.type === "single_select") {
            if (field.id === "state" || field.id.endsWith("_state") || field.id.includes(".state")) {
              return (
                <div key={field.id}>
                  <label className="block text-sm font-medium mb-2">{field.label || "State"}</label>
                  <RegionDropdown
                    value={String(value || "")}
                    onChange={(nextValue) => setFieldValue(field.id, nextValue)}
                  />
                  {error ? <p className="mt-2 text-sm text-red-500">{error}</p> : null}
                </div>
              );
            }

            return (
              <Select
                key={field.id}
                id={field.id}
                label={field.label}
                help_text={field.help_text}
                options={(field.options || []) as LiveOption[]}
                value={String(value || "")}
                onChange={(event) => setFieldValue(field.id, event.target.value)}
                error={error}
              />
            );
          }

          if (field.type === "multi_select") {
            return (
              <div key={field.id}>
                <CheckboxGroup
                  id={field.id}
                  label={field.label}
                  help_text={field.help_text}
                  options={(field.options || []) as LiveOption[]}
                  selectedValues={Array.isArray(value) ? (value as string[]) : []}
                  onChange={(nextValues) => setFieldValue(field.id, nextValues)}
                />
                {error ? <p className="mt-2 text-sm text-red-500">{error}</p> : null}
              </div>
            );
          }

          if (field.type === "checkbox" || field.type === "consent_item") {
            return (
              <div key={field.id} className="p-5 bg-white border border-[var(--live-border)] rounded-2xl shadow-sm">
                <Checkbox
                  id={field.id}
                  label={field.label || field.id}
                  checked={value === true}
                  onChange={(event) => setFieldValue(field.id, event.target.checked)}
                />
                {error ? <p className="mt-2 text-sm text-red-500">{error}</p> : null}
              </div>
            );
          }

          if (field.type === "number") {
            return (
              <Input
                key={field.id}
                id={field.id}
                type="text"
                inputMode="decimal"
                label={field.label}
                help_text={field.help_text}
                placeholder={field.placeholder}
                suffix={field.suffix}
                value={String(value || "")}
                onChange={(event) => {
                  const next = event.target.value;
                  if (/^\d*(\.\d*)?$/.test(next)) setFieldValue(field.id, next);
                }}
                error={error}
              />
            );
          }

          if (field.type === "date") {
            return (
              <Input
                key={field.id}
                id={field.id}
                type="date"
                label={field.label}
                help_text={field.help_text}
                value={String(value || "")}
                onChange={(event) => setFieldValue(field.id, event.target.value)}
                error={error}
              />
            );
          }

          return (
            <Input
              key={field.id}
              id={field.id}
              type={field.type === "password" ? "password" : field.type === "email" ? "email" : "text"}
              label={field.label}
              help_text={field.help_text}
              placeholder={field.placeholder}
              value={String(value || "")}
              onChange={(event) => setFieldValue(field.id, event.target.value)}
              error={error}
            />
          );
        })}
      </div>

      <NavigationButtons
        onNext={() => {
          if (!validate()) return;
          onSubmit(localAnswers);
        }}
        isNextDisabled={!isComplete}
        isNextLoading={loading}
        showBack={showBack}
        onBack={onBack}
      />
    </ScreenLayout>
  );
}
