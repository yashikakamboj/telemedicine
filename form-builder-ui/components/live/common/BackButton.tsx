import { motion } from "framer-motion";
import { ChevronLeft } from "lucide-react";

interface BackButtonProps {
  onClick?: () => void;
  className?: string;
  ariaLabel?: string;
}

export default function BackButton({
  onClick,
  className = "",
  ariaLabel = "Go back"
}: BackButtonProps) {
  if (!onClick) return null;

  return (
    <motion.button
      onClick={onClick}
      whileTap={{ scale: 0.95 }}
      aria-label={ariaLabel}
      className={`flex items-center justify-center w-9 h-9 rounded-full border border-[var(--live-border)] bg-white hover:bg-[var(--live-surface-muted)] transition-colors focus:outline-none focus-visible:ring-2 focus-visible:ring-[var(--live-border-strong)] ${className}`}
    >
      <ChevronLeft className="w-5 h-5 text-[var(--live-text)]" />
    </motion.button>
  );
}
