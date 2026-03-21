import { Calendar } from "lucide-react";
import { useEffect, useState } from "react";
import ScreenLayout from "@/components/live/common/ScreenLayout";
import Input from "@/components/live/ui/Input";
import NavigationButtons from "@/components/live/common/NavigationButtons";
import type { LiveScreenProps } from "@/components/live/screens/common";

function toIso(value: string): string {
  if (!value) return "";
  if (/^\d{4}-\d{2}-\d{2}$/.test(value)) return value;
  if (/^\d{2}\/\d{2}\/\d{4}$/.test(value)) {
    const [mm, dd, yyyy] = value.split("/");
    return `${yyyy}-${mm}-${dd}`;
  }
  return "";
}

function toDisplay(iso: string): string {
  if (!iso) return "";
  const [yyyy, mm, dd] = iso.split("-");
  return `${mm}/${dd}/${yyyy}`;
}

export default function DateScreen({
  screen,
  answers,
  onSubmit,
  showBack,
  onBack,
  progress,
  sectionLabel,
  loading
}: LiveScreenProps) {
  const [isoValue, setIsoValue] = useState<string>(toIso(String((answers[screen.id] as string) || "")));

  useEffect(() => {
    setIsoValue(toIso(String((answers[screen.id] as string) || "")));
  }, [answers, screen.id]);

  const isComplete = !screen.required || Boolean(isoValue);

  return (
    <ScreenLayout
      title={screen.title}
      helpText={screen.help_text}
      showBack={showBack}
      onBack={onBack}
      progress={progress}
      sectionLabel={sectionLabel}
    >
      <form
        onSubmit={(event) => {
          event.preventDefault();
          if (!isoValue && screen.required) return;
          onSubmit({ [screen.id]: toDisplay(isoValue) });
        }}
        className="w-full space-y-8"
      >
        <div className="relative">
          <Input
            id={screen.id}
            type="date"
            value={isoValue}
            onChange={(event) => setIsoValue(event.target.value)}
            className="pr-12"
          />
          <Calendar className="absolute right-4 top-1/2 transform -translate-y-1/2 h-5 w-5 text-[#64748B] pointer-events-none" />
        </div>

        <NavigationButtons
          onNext={() => onSubmit({ [screen.id]: toDisplay(isoValue) })}
          isNextDisabled={!isComplete}
          isNextLoading={loading}
          nextButtonType="submit"
          showBack={showBack}
          onBack={onBack}
        />
      </form>
    </ScreenLayout>
  );
}
