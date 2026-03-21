import { motion, useSpring } from "framer-motion";
import { useEffect, useState } from "react";

interface ProgressBarProps {
  progress: number;
}

export default function ProgressBar({ progress }: ProgressBarProps) {
  const [displayProgress, setDisplayProgress] = useState(0);
  const springProgress = useSpring(displayProgress, {
    stiffness: 40,
    damping: 25,
    mass: 1.2
  });

  useEffect(() => {
    setDisplayProgress(Math.max(0, Math.min(100, progress || 0)));
  }, [progress]);

  return (
    <div className="w-full mb-10">
      <div
        className="w-full h-2 bg-[var(--live-border)] rounded-full overflow-hidden shadow-inner"
        role="progressbar"
        aria-valuenow={Math.round(displayProgress)}
        aria-valuemin={0}
        aria-valuemax={100}
      >
        <motion.div
          className="h-full bg-[linear-gradient(90deg,var(--live-primary)_0%,var(--live-accent)_100%)]"
          style={{ width: `${springProgress}%` }}
          initial={{ width: "0%" }}
          animate={{ width: `${displayProgress}%` }}
          transition={{ type: "spring", stiffness: 40, damping: 25, mass: 1.2 }}
        />
      </div>
    </div>
  );
}
