import { useState } from "react";
import ScreenLayout from "@/components/live/common/ScreenLayout";
import Button from "@/components/live/ui/Button";
import Input from "@/components/live/ui/Input";
import type { LiveScreen } from "@/lib/live-types";

interface AuthGateScreenProps {
  screen: LiveScreen;
  progress: number;
  sectionLabel: string;
  showBack: boolean;
  onBack: () => void;
  loading?: boolean;
  onSubmit: (payload: {
    mode: "auto" | "login" | "register";
    email: string;
    password: string;
    phone?: string;
    password_confirmation?: string;
  }) => void;
}

export default function AuthGateScreen({
  screen,
  progress,
  sectionLabel,
  showBack,
  onBack,
  loading,
  onSubmit
}: AuthGateScreenProps) {
  const [mode, setMode] = useState<"auto" | "login" | "register">("auto");
  const [email, setEmail] = useState("");
  const [phone, setPhone] = useState("");
  const [password, setPassword] = useState("");
  const [confirmPassword, setConfirmPassword] = useState("");

  const canSubmit = email.trim().length > 0 && password.length > 0 && (mode !== "register" || confirmPassword.length > 0);

  return (
    <ScreenLayout
      title={screen.title || "Save your progress"}
      helpText={screen.help_text || "Login or create account to continue."}
      showBack={showBack}
      onBack={onBack}
      progress={progress}
      sectionLabel={sectionLabel}
    >
      <form
        className="space-y-4"
        onSubmit={(event) => {
          event.preventDefault();
          if (!canSubmit) return;
          onSubmit({
            mode,
            email: email.trim(),
            phone: phone.trim() || undefined,
            password,
            password_confirmation: mode === "register" ? confirmPassword : undefined
          });
        }}
      >
        <div className="live-surface p-4">
          <p className="text-sm live-muted mb-3">Mode</p>
          <div className="flex flex-wrap gap-2">
            {[
              { key: "auto", label: "Auto" },
              { key: "login", label: "Login" },
              { key: "register", label: "Register" }
            ].map((entry) => (
              <button
                key={entry.key}
                type="button"
                onClick={() => setMode(entry.key as "auto" | "login" | "register")}
                className={`live-chip ${mode === entry.key ? "live-chip-active" : ""}`}
              >
                {entry.label}
              </button>
            ))}
          </div>
        </div>

        <Input id="auth_email" label="Email" type="email" value={email} onChange={(event) => setEmail(event.target.value)} required />
        <Input id="auth_password" label="Password" type="password" value={password} onChange={(event) => setPassword(event.target.value)} required />

        {mode !== "login" ? (
          <Input id="auth_phone" label="Phone (optional)" value={phone} onChange={(event) => setPhone(event.target.value)} />
        ) : null}

        {mode === "register" ? (
          <Input
            id="auth_confirm_password"
            label="Confirm password"
            type="password"
            value={confirmPassword}
            onChange={(event) => setConfirmPassword(event.target.value)}
            required
          />
        ) : null}

        <div className="pt-3 flex justify-center">
          <Button type="submit" size="lg" isLoading={loading} disabled={!canSubmit}>
            Continue
          </Button>
        </div>
      </form>
    </ScreenLayout>
  );
}
