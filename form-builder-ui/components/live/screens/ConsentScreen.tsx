import { useEffect, useState } from "react";
import ScreenLayout from "@/components/live/common/ScreenLayout";
import NavigationButtons from "@/components/live/common/NavigationButtons";
import Checkbox from "@/components/live/ui/Checkbox";
import type { LiveScreenProps } from "@/components/live/screens/common";

interface ConsentItem {
  id: string;
  label: string;
  required?: boolean;
  links?: Array<{ label: string; url: string }>;
}

function renderConsentLabel(item: ConsentItem) {
  if (!item.links || item.links.length === 0) return item.label;

  let parts: Array<string | JSX.Element> = [item.label];
  item.links.forEach((link, index) => {
    const nextParts: Array<string | JSX.Element> = [];
    parts.forEach((part) => {
      if (typeof part !== "string") {
        nextParts.push(part);
        return;
      }

      const split = part.split(link.label);
      split.forEach((chunk, chunkIndex) => {
        nextParts.push(chunk);
        if (chunkIndex < split.length - 1) {
          nextParts.push(
            <a
              key={`${link.url}-${index}-${chunkIndex}`}
              href={link.url}
              target="_blank"
              rel="noopener noreferrer"
              className="text-primary font-semibold hover:underline"
              onClick={(event) => event.stopPropagation()}
            >
              {link.label}
            </a>
          );
        }
      });
    });
    parts = nextParts;
  });

  return <span>{parts}</span>;
}

export default function ConsentScreen({
  screen,
  answers,
  onSubmit,
  showBack,
  onBack,
  progress,
  sectionLabel,
  loading
}: LiveScreenProps) {
  const items = ((screen.items || screen.consent_items || []) as ConsentItem[]).filter((item) => item?.id);
  const [local, setLocal] = useState<Record<string, boolean>>({});

  useEffect(() => {
    const snapshot: Record<string, boolean> = {};
    items.forEach((item) => {
      snapshot[item.id] = Boolean(answers[item.id]);
    });
    setLocal(snapshot);
  }, [answers, items]);

  const isComplete = items.filter((item) => item.required).every((item) => local[item.id]);

  return (
    <ScreenLayout
      title={screen.title}
      helpText={screen.help_text}
      showBack={showBack}
      onBack={onBack}
      progress={progress}
      sectionLabel={sectionLabel}
    >
      <div className="w-full space-y-4 mb-8 text-left">
        {items.map((item) => (
          <div
            key={item.id}
            className="p-5 bg-white border border-[var(--live-border)] rounded-2xl shadow-sm cursor-pointer hover:border-[var(--live-accent)]/45 transition-colors"
            onClick={() => setLocal((previous) => ({ ...previous, [item.id]: !previous[item.id] }))}
          >
            <Checkbox
              id={item.id}
              label={renderConsentLabel(item)}
              checked={Boolean(local[item.id])}
              onChange={(event) => setLocal((previous) => ({ ...previous, [item.id]: event.target.checked }))}
            />
          </div>
        ))}
      </div>

      <NavigationButtons
        onNext={() => onSubmit(local)}
        isNextDisabled={!isComplete}
        isNextLoading={loading}
        showBack={showBack}
        onBack={onBack}
      />
    </ScreenLayout>
  );
}
