import { ArrowRight } from "lucide-react";
import { motion } from "framer-motion";
import { interpolateText } from "@/lib/string-interpolator";
import type { LiveScreenProps } from "@/components/live/screens/common";

export default function InterstitialScreen({
  screen,
  answers,
  calculations,
  onSubmit,
  loading
}: LiveScreenProps) {
  const title = interpolateText(screen.title || screen.headline || "", calculations, answers);
  const body = interpolateText(screen.body || screen.help_text || "", calculations, answers);

  return (
    <motion.div
      initial={{ opacity: 0 }}
      animate={{ opacity: 1 }}
      exit={{ opacity: 0 }}
      transition={{ duration: 0.3 }}
      className="live-page flex items-center justify-center p-6 md:p-8"
    >
      <div className="w-full max-w-2xl text-center">
        <motion.h2
          initial={{ opacity: 0, y: 20 }}
          animate={{ opacity: 1, y: 0 }}
          transition={{ duration: 0.35 }}
          className="text-4xl md:text-5xl mb-4 text-neutral-900"
        >
          {title || "One more step"}
        </motion.h2>

        {body ? <p className="text-neutral-600 text-lg mb-10">{body}</p> : null}

        <motion.button
          onClick={() => onSubmit({})}
          disabled={loading}
          whileHover={!loading ? { scale: 1.01 } : {}}
          whileTap={!loading ? { scale: 0.98 } : {}}
          className="group text-white px-10 py-5 rounded-2xl flex items-center gap-3 bg-[linear-gradient(135deg,var(--live-primary)_0%,var(--live-primary-strong)_100%)] shadow-[0_16px_38px_rgba(12,12,14,0.24)] mx-auto"
        >
          <span className="font-semibold text-lg">{loading ? "Loading..." : "Continue"}</span>
          <ArrowRight className="w-5 h-5 group-hover:translate-x-1 transition-transform duration-300" />
        </motion.button>
      </div>
    </motion.div>
  );
}
