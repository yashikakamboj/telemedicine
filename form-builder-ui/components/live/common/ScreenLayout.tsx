import { motion } from "framer-motion";
import type { ReactNode } from "react";
import ScreenHeader from "@/components/live/common/ScreenHeader";

interface ScreenLayoutProps {
  title?: string;
  helpText?: string;
  children?: ReactNode;
  showHeader?: boolean;
  progress?: number;
  sectionLabel?: string;
  showBack?: boolean;
  onBack?: () => void;
}

export default function ScreenLayout({
  title,
  helpText,
  children,
  showHeader = true,
  progress,
  sectionLabel,
  showBack,
  onBack
}: ScreenLayoutProps) {
  return (
    <div className="w-full">
      <div className="w-full">
        {showHeader ? (
          <ScreenHeader
            onBack={showBack ? onBack : undefined}
            sectionLabel={sectionLabel}
            progressPercentage={progress}
          />
        ) : null}

        {title ? (
          <div className="mb-7 text-center">
            <motion.h1
              initial={{ opacity: 0, y: 10 }}
              animate={{ opacity: 1, y: 0 }}
              className="text-2xl sm:text-3xl md:text-4xl live-heading mb-3 sm:mb-4 leading-tight tracking-tight"
              style={{ letterSpacing: "-0.02em" }}
            >
              {title}
            </motion.h1>
            {helpText ? (
              <motion.p
                initial={{ opacity: 0 }}
                animate={{ opacity: 1 }}
                transition={{ delay: 0.1 }}
                className="text-base sm:text-lg live-muted"
                style={{ lineHeight: "1.65" }}
              >
                {helpText}
              </motion.p>
            ) : null}
          </div>
        ) : null}

        <div className="w-full">{children}</div>
      </div>
    </div>
  );
}
