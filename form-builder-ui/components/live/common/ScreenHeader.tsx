import { motion } from "framer-motion";
import BackButton from "@/components/live/common/BackButton";
import Logo from "@/components/live/common/Logo";
import SectionIndicator from "@/components/live/common/SectionIndicator";
import ProgressBar from "@/components/live/ui/ProgressBar";

interface ScreenHeaderProps {
  onBack?: () => void;
  sectionLabel?: string;
  progressPercentage?: number;
  className?: string;
}

export default function ScreenHeader({
  onBack,
  sectionLabel,
  progressPercentage,
  className = ""
}: ScreenHeaderProps) {
  return (
    <motion.div
      initial={{ opacity: 0, y: -10 }}
      animate={{ opacity: 1, y: 0 }}
      transition={{ duration: 0.3 }}
      className={`mb-2 ${className}`}
    >
      <div className="mb-4 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <BackButton onClick={onBack} />
          <Logo />
        </div>

        {sectionLabel ? <SectionIndicator label={sectionLabel} /> : null}
      </div>

      {progressPercentage !== undefined ? <ProgressBar progress={progressPercentage} /> : null}
    </motion.div>
  );
}
