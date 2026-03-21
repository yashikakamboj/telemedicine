import { motion } from "framer-motion";
import { ArrowRight } from "lucide-react";

interface NavigationButtonsProps {
  onNext: () => void;
  isNextDisabled?: boolean;
  isNextLoading?: boolean;
  nextLabel?: string;
  nextButtonType?: "button" | "submit";
  showBack?: boolean;
  onBack?: () => void;
}

export default function NavigationButtons({
  onNext,
  isNextDisabled,
  isNextLoading,
  nextLabel = "Continue",
  nextButtonType = "button",
  showBack,
  onBack
}: NavigationButtonsProps) {
  return (
    <div className="mt-12">
      <motion.div
        initial={{ opacity: 0, y: 10 }}
        animate={{ opacity: 1, y: 0 }}
        transition={{ delay: 0.2, duration: 0.35 }}
        className="flex justify-center items-center"
      >
        <motion.button
          onClick={nextButtonType === "button" ? onNext : undefined}
          type={nextButtonType}
          disabled={isNextDisabled || isNextLoading}
          whileHover={!isNextDisabled && !isNextLoading ? { scale: 1.02 } : {}}
          whileTap={!isNextDisabled && !isNextLoading ? { scale: 0.98 } : {}}
          className={`px-6 sm:px-8 py-3 sm:py-4 rounded-2xl transition-all duration-300 flex items-center gap-2 ${
            isNextDisabled || isNextLoading
              ? "bg-slate-200 text-slate-500 cursor-not-allowed"
              : "text-white bg-[linear-gradient(135deg,var(--live-primary)_0%,var(--live-primary-strong)_100%)] shadow-[0_14px_34px_rgba(12,12,14,0.24)] hover:shadow-[0_24px_52px_rgba(12,12,14,0.28)]"
          }`}
        >
          {isNextLoading ? (
            <svg className="animate-spin h-5 w-5" xmlns="http://www.w3.org/2000/svg" fill="none" viewBox="0 0 24 24">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path
                className="opacity-75"
                fill="currentColor"
                d="M4 12a8 8 0 018-8V0C5.373 0 0 5.373 0 12h4z"
              />
            </svg>
          ) : null}
          <span className="text-base sm:text-lg">{nextLabel}</span>
          {!isNextLoading ? <ArrowRight className="w-5 h-5" /> : null}
        </motion.button>
      </motion.div>

      {showBack && onBack ? (
        <div className="mt-5 text-center">
          <button
            onClick={onBack}
            className="text-sm text-[var(--live-muted)] hover:text-[var(--live-text)] transition-colors"
            type="button"
          >
            Back
          </button>
        </div>
      ) : null}
    </div>
  );
}
