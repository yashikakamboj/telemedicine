import type { ReactNode } from "react";
import type { InputHTMLAttributes } from "react";

interface CheckboxProps extends InputHTMLAttributes<HTMLInputElement> {
  label: ReactNode;
  id: string;
  className?: string;
}

export default function Checkbox({ label, id, disabled, className = "", ...props }: CheckboxProps) {
  return (
    <label
      htmlFor={id}
      className={`flex items-start gap-3 ${
        disabled ? "cursor-not-allowed opacity-70" : "cursor-pointer"
      } ${className}`.trim()}
    >
      <input
        id={id}
        type="checkbox"
        aria-required={props.required}
        style={{ accentColor: "var(--live-accent)" }}
        className={`h-5 w-5 rounded border border-[var(--live-border-strong)] transition-all mt-0.5 checked:border-[var(--live-accent)] focus:outline-none focus:ring-2 focus:ring-[var(--live-border-strong)] ${
          disabled ? "cursor-not-allowed opacity-60" : "cursor-pointer"
        }`}
        disabled={disabled}
        {...props}
      />
      <span className="text-base text-[var(--live-text)] leading-snug select-none flex-1">{label}</span>
    </label>
  );
}
