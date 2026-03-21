import { motion } from "framer-motion";

interface SectionIndicatorProps {
  label: string;
  currentStep?: number;
  totalSteps?: number;
  className?: string;
}

export default function SectionIndicator({ label, className = "" }: SectionIndicatorProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -5 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.25 }}
      className={`flex items-center justify-between ${className}`}
    >
      <span className="live-chip">{label}</span>
    </motion.div>
  );
}
