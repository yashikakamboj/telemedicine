import { Loader2 } from "lucide-react";
import type { ButtonHTMLAttributes, ReactNode } from "react";

interface ButtonProps extends ButtonHTMLAttributes<HTMLButtonElement> {
  variant?: "primary" | "secondary" | "ghost";
  size?: "md" | "lg";
  isLoading?: boolean;
  children: ReactNode;
  className?: string;
}

export default function Button({
  children,
  variant = "primary",
  size = "md",
  isLoading = false,
  className = "",
  disabled,
  ...props
}: ButtonProps) {
  const baseClasses =
    "inline-flex items-center justify-center font-semibold rounded-2xl transition-all duration-200 focus:outline-none focus-visible:ring-4 disabled:opacity-50 disabled:cursor-not-allowed";

  const sizeClasses = {
    md: "py-2.5 px-6 text-[0.95rem]",
    lg: "py-3.5 px-8 text-base"
  };

  const variantClasses = {
    primary: "live-btn-primary focus-visible:ring-4 focus-visible:ring-[color:var(--live-border-strong)]",
    secondary: "live-btn-secondary focus-visible:ring-4 focus-visible:ring-[color:var(--live-border)]",
    ghost: "text-[var(--live-text)] hover:enabled:bg-[var(--live-surface-muted)] hover:enabled:text-[var(--live-primary)] focus-visible:ring-4 focus-visible:ring-[color:var(--live-border)]"
  };

  return (
    <button
      className={`${baseClasses} ${sizeClasses[size]} ${variantClasses[variant]} ${className}`}
      disabled={disabled || isLoading}
      {...props}
    >
      {isLoading ? <Loader2 className="w-4 h-4 mr-2 animate-spin" /> : null}
      {children}
    </button>
  );
}
