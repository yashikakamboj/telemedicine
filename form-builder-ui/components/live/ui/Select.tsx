import { forwardRef } from "react";
import type { SelectHTMLAttributes } from "react";
import type { LiveOption } from "@/lib/live-types";

interface SelectProps extends SelectHTMLAttributes<HTMLSelectElement> {
  id: string;
  label?: string;
  help_text?: string;
  error?: string;
  options: LiveOption[];
}

const Select = forwardRef<HTMLSelectElement, SelectProps>(
  ({ id, label, help_text, error, options, ...props }, ref) => {
    return (
      <div className="w-full">
        {label ? <label className="block font-semibold mb-3 text-[var(--live-text)] text-sm">{label}</label> : null}
        {help_text ? <p className="text-sm -mt-2 mb-3 text-[var(--live-muted)]">{help_text}</p> : null}

        <div className="relative">
          <select
            id={id}
            ref={ref}
            className={`live-input px-4 py-3 rounded-xl appearance-none ${
              error
                ? "border-red-300 focus:border-red-400 focus:ring-4 focus:ring-red-50"
                : ""
            } outline-none text-[#0F172A]`}
            {...props}
          >
            <option value="" disabled>
              Select...
            </option>
            {options.map((option) => (
              <option key={option.value} value={option.value}>
                {option.label}
              </option>
            ))}
          </select>
          <div className="pointer-events-none absolute inset-y-0 right-0 flex items-center pr-5 text-[var(--live-muted)]">
            <svg className="fill-current h-5 w-5" xmlns="http://www.w3.org/2000/svg" viewBox="0 0 20 20">
              <path d="M9.293 12.95l.707.707L15.657 8l-1.414-1.414L10 10.828 5.757 6.586 4.343 8z" />
            </svg>
          </div>
        </div>
        {error ? <p className="mt-2 text-sm text-red-500">{error}</p> : null}
      </div>
    );
  }
);

Select.displayName = "Select";

export default Select;
