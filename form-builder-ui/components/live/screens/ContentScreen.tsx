import { CheckCircle2, Sparkles } from "lucide-react";
import { motion } from "framer-motion";
import ScreenLayout from "@/components/live/common/ScreenLayout";
import NavigationButtons from "@/components/live/common/NavigationButtons";
import type { LiveScreenProps } from "@/components/live/screens/common";
import { interpolateText } from "@/lib/string-interpolator";

export default function ContentScreen({
  screen,
  answers,
  calculations,
  onSubmit,
  showBack,
  onBack,
  progress,
  sectionLabel,
  loading
}: LiveScreenProps) {
  const headline = interpolateText(screen.headline || screen.title || "", calculations, answers);
  const body = interpolateText(screen.body || "", calculations, answers);
  const isCelebration = screen.id.includes("complete") || headline.includes("🎉");

  return (
    <ScreenLayout
      title={headline || undefined}
      helpText={body || undefined}
      showBack={showBack}
      onBack={onBack}
      progress={progress}
      sectionLabel={sectionLabel}
    >
      <div className="w-full text-center">
        {isCelebration ? (
          <motion.div
            initial={{ scale: 0, rotate: -180 }}
            animate={{ scale: 1, rotate: 0 }}
            transition={{ delay: 0.15, duration: 0.55, type: "spring", stiffness: 200, damping: 15 }}
            className="inline-flex items-center justify-center mb-6 sm:mb-8"
          >
            <div className="relative">
              <CheckCircle2 className="w-20 h-20 sm:w-24 sm:h-24 text-[#10b981]" strokeWidth={2} />
              <motion.div
                animate={{ scale: [1, 1.2, 1], opacity: [0.5, 1, 0.5] }}
                transition={{ duration: 2, repeat: Infinity, ease: "easeInOut" }}
                className="absolute -top-2 -right-2"
              >
                <Sparkles className="w-6 h-6 text-[#f59e0b]" />
              </motion.div>
            </div>
          </motion.div>
        ) : null}

        <NavigationButtons
          onNext={() => onSubmit({})}
          isNextLoading={loading}
          nextLabel={screen.cta_primary?.label || "Continue"}
          showBack={showBack}
          onBack={onBack}
        />
      </div>
    </ScreenLayout>
  );
}
