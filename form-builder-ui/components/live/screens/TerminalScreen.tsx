import { CheckCircle2 } from "lucide-react";
import { interpolateText } from "@/lib/string-interpolator";
import Button from "@/components/live/ui/Button";
import type { LiveScreenProps } from "@/components/live/screens/common";

export default function TerminalScreen({
  screen,
  answers,
  calculations,
  onSubmit,
  showBack,
  onBack,
  loading
}: LiveScreenProps) {
  const title = interpolateText(screen.title || "Done", calculations, answers);
  const body = interpolateText(screen.body || "Your submission is complete.", calculations, answers);

  return (
    <div className="text-center w-full flex flex-col items-center py-16">
      <div className="mb-8">
        <CheckCircle2 className="w-24 h-24 text-[#10b981]" />
      </div>
      <h2 className="text-4xl sm:text-5xl font-semibold mb-5 text-[#0F172A] leading-tight -tracking-wider">{title}</h2>
      <p className="text-lg sm:text-xl live-muted mb-8 w-full max-w-2xl">{body}</p>

      {screen.cta_primary?.url ? (
        <Button
          size="lg"
          onClick={() => {
            const targetUrl = screen.cta_primary?.url;
            if (!targetUrl) return;
            if (screen.cta_primary?.open_in_new_tab) {
              window.open(targetUrl, "_blank", "noopener,noreferrer");
              return;
            }
            window.location.href = targetUrl;
          }}
          className="mt-3"
        >
          {screen.cta_primary?.label || "Continue"}
        </Button>
      ) : (
        <Button size="lg" onClick={() => onSubmit({})} isLoading={loading}>
          Finish
        </Button>
      )}

      {showBack ? (
        <Button variant="ghost" onClick={onBack} className="mt-5">
          Back
        </Button>
      ) : null}
    </div>
  );
}
