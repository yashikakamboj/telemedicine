import { Check, Info, X } from "lucide-react";
import { motion } from "framer-motion";
import { Label } from "@/components/live/ui/label";
import type { LiveOption } from "@/lib/live-types";

interface CheckboxGroupProps {
  id: string;
  label?: string;
  help_text?: string;
  options: LiveOption[];
  selectedValues: string[];
  onChange: (values: string[]) => void;
  exclusiveValue?: string;
  exclusiveLabel?: string;
  variant?: "default" | "pills";
}

export default function CheckboxGroup({
  label,
  help_text,
  options,
  selectedValues,
  onChange,
  exclusiveValue,
  exclusiveLabel,
  variant = "pills"
}: CheckboxGroupProps) {
  const handleChange = (value: string, checked: boolean) => {
    let nextValues: string[];

    if (exclusiveValue && value === exclusiveValue) {
      nextValues = checked ? [exclusiveValue] : [];
    } else {
      nextValues = selectedValues.filter((item) => item !== exclusiveValue);
      if (checked) {
        nextValues.push(value);
      } else {
        nextValues = nextValues.filter((item) => item !== value);
      }
    }

    onChange(nextValues);
  };

  const mergedOptions = [...options];
  if (exclusiveValue && exclusiveLabel) {
    mergedOptions.push({ value: exclusiveValue, label: exclusiveLabel });
  }

  const sortedOptions = [...mergedOptions];
  if (exclusiveValue) {
    const idx = sortedOptions.findIndex((item) => item.value === exclusiveValue);
    if (idx >= 0) {
      const [match] = sortedOptions.splice(idx, 1);
      sortedOptions.unshift(match);
    }
  }

  if (variant === "pills") {
    return (
      <div>
        {label ? <Label className="text-xl sm:text-2xl text-neutral-900">{label}</Label> : null}
        {help_text ? (
          <p className="text-sm leading-relaxed text-neutral-600 mt-2 mb-4 flex items-start gap-2">
            <Info className="w-4 h-4 mt-0.5 flex-shrink-0 text-[var(--live-accent)]" />
            {help_text}
          </p>
        ) : null}

        <div className="flex flex-wrap gap-2.5 mt-3">
          {sortedOptions.map((option, index) => {
            const isChecked = selectedValues.includes(option.value);
            const isExclusive = exclusiveValue === option.value;

            return (
              <motion.button
                key={option.value}
                type="button"
                initial={{ opacity: 0, scale: 0.9 }}
                animate={{ opacity: 1, scale: 1 }}
                transition={{ delay: index * 0.03, duration: 0.2 }}
                onClick={() => handleChange(option.value, !isChecked)}
                whileTap={{ scale: 0.95 }}
                className={`pill-button relative min-h-[48px] px-4 py-3 rounded-xl border-2 transition-all duration-300 text-center focus:outline-none focus-visible:ring-4 focus-visible:ring-[var(--live-border)] text-sm sm:text-base ${
                  isExclusive
                    ? isChecked
                      ? "border-[var(--live-accent)] bg-[var(--live-surface-muted)] text-[var(--live-primary)] shadow-md font-medium"
                      : "border-[var(--live-border)] bg-[var(--live-surface-muted)] text-[var(--live-primary)] hover:border-[var(--live-accent)] hover:shadow-sm"
                    : isChecked
                      ? "border-[var(--live-accent)] bg-[var(--live-surface-muted)] text-[var(--live-primary)] shadow-md font-medium"
                      : "border-[var(--live-border)] bg-white text-[var(--live-text)] hover:border-[var(--live-accent)]/40 hover:shadow-md hover:scale-[1.02]"
                }`}
              >
                <div className="flex items-center gap-2 justify-center">
                  {isChecked ? (
                    <motion.div
                      initial={{ scale: 0, rotate: -180 }}
                      animate={{ scale: 1, rotate: 0 }}
                      transition={{ type: "spring", stiffness: 300, damping: 20 }}
                    >
                      {isExclusive ? (
                        <X className="w-4 h-4" strokeWidth={2.5} />
                      ) : (
                        <Check className="w-4 h-4" strokeWidth={2.5} />
                      )}
                    </motion.div>
                  ) : null}
                  <span className="leading-relaxed">{option.label}</span>
                </div>
              </motion.button>
            );
          })}
        </div>
      </div>
    );
  }

  return (
    <div>
      {label ? <Label className="mb-3 text-xl sm:text-2xl text-neutral-900">{label}</Label> : null}
      {help_text ? (
        <p className="text-sm leading-relaxed text-neutral-600 mb-4 flex items-start gap-2">
          <Info className="w-4 h-4 mt-0.5 flex-shrink-0 text-[var(--live-accent)]" />
          {help_text}
        </p>
      ) : null}

      <div className="space-y-4">
        {sortedOptions.map((option, index) => {
          const isChecked = selectedValues.includes(option.value);

          return (
            <motion.button
              key={option.value}
              type="button"
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              transition={{ delay: index * 0.06, duration: 0.3 }}
              onClick={() => handleChange(option.value, !isChecked)}
              className={`w-full py-5 sm:py-[18px] px-5 sm:px-6 rounded-xl sm:rounded-2xl border-2 transition-all duration-300 text-left group ${
                isChecked
                  ? "border-[var(--live-accent)] bg-[var(--live-surface-muted)] shadow-md"
                  : "border-[var(--live-border)] bg-white hover:border-[var(--live-accent)]/30 hover:shadow-md"
              }`}
            >
              <div className="flex items-center justify-between gap-4">
                <span className={`text-base sm:text-lg leading-relaxed ${isChecked ? "text-[var(--live-primary)] font-medium" : "text-[var(--live-text)]"}`}>
                  {option.label}
                </span>
                {isChecked ? (
                  <div className="w-6 h-6 rounded-full bg-[var(--live-primary)] flex items-center justify-center flex-shrink-0 shadow-md">
                    <Check className="w-4 h-4 text-white" strokeWidth={3} />
                  </div>
                ) : (
                  <div className="w-6 h-6 rounded-full border-2 border-[var(--live-border)] group-hover:border-[var(--live-accent)]/50" />
                )}
              </div>
            </motion.button>
          );
        })}
      </div>
    </div>
  );
}
