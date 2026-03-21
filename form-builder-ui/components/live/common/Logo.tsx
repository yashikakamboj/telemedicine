interface LogoProps {
  className?: string;
  size?: "sm" | "md" | "lg" | "xl";
}

export default function Logo({ className = "", size = "xl" }: LogoProps) {
  const sizeClasses = {
    sm: "text-base",
    md: "text-lg",
    lg: "text-xl",
    xl: "text-xl"
  };

  return <span className={`font-semibold tracking-tight text-[#0F172A] ${sizeClasses[size]} ${className}`}>Zappy</span>;
}
