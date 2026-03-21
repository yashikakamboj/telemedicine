import type { LiveScreen } from "@/lib/live-types";

export interface LiveScreenProps<T extends LiveScreen = LiveScreen> {
  screen: T;
  answers: Record<string, unknown>;
  calculations: Record<string, unknown>;
  onSubmit: (answers?: Record<string, unknown>) => void;
  showBack: boolean;
  onBack: () => void;
  progress: number;
  sectionLabel: string;
  loading?: boolean;
}
