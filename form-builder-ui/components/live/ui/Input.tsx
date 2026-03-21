import { Info } from "lucide-react";
import { forwardRef, useState } from "react";
import type { InputHTMLAttributes } from "react";
import { Label } from "@/components/live/ui/label";

interface InputProps extends InputHTMLAttributes<HTMLInputElement> {
  id: string;
  label?: string;
  help_text?: string;
  error?: string;
  suffix?: string;
}

const Input = forwardRef<HTMLInputElement, InputProps>(
  ({ id, label, help_text, error, suffix, type = "text", ...props }, ref) => {
    const isPassword = type === "password";
    const [showPassword, setShowPassword] = useState(false);
    const inputType = isPassword ? (showPassword ? "text" : "password") : type;

    return (
      <div className="w-full">
        {label ? (
          <Label htmlFor={id} className="mb-2 text-[var(--live-text)]">
            {label}
            {props.required ? <span className="text-[var(--live-accent)] ml-1">*</span> : null}
          </Label>
        ) : null}
        {help_text ? (
          <p className="text-sm text-[var(--live-muted)] mb-3 flex items-start gap-2">
            <Info className="w-4 h-4 mt-0.5 flex-shrink-0 text-[var(--live-accent)]" />
            {help_text}
          </p>
        ) : null}

        <div className="relative">
          <input
            id={id}
            ref={ref}
            type={inputType}
            aria-required={props.required}
            aria-invalid={Boolean(error)}
            {...props}
            className={`live-input w-full py-3 sm:py-[18px] px-4 sm:px-6 rounded-xl sm:rounded-2xl ${
              suffix || isPassword ? "pr-16" : ""
            } ${
              error
                ? "border-red-400 focus:border-red-500 focus:ring-red-100"
                : ""
            }`}
          />

          {suffix && !isPassword ? (
            <span className="absolute inset-y-0 right-0 flex items-center pr-5 pointer-events-none font-medium text-[var(--live-muted)] text-sm">
              {suffix}
            </span>
          ) : null}

          {isPassword ? (
            <button
              type="button"
              className="absolute inset-y-0 right-0 flex items-center px-4 text-sm font-semibold text-[var(--live-accent)]"
              onClick={() => setShowPassword((previous) => !previous)}
              aria-label={showPassword ? "Hide password" : "Show password"}
            >
              {showPassword ? "Hide" : "Show"}
            </button>
          ) : null}
        </div>

        {error ? <p className="mt-2 text-sm font-medium text-red-500">{error}</p> : null}
      </div>
    );
  }
);

Input.displayName = "Input";

export default Input;
