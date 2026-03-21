"use client";

import Link from "next/link";
import { CircleUserRound } from "lucide-react";
import { useEffect, useMemo, useState } from "react";
import { fetchPatientMe } from "@/lib/live-api";

export interface PatientProfile {
  id?: string;
  email?: string;
  phone?: string;
  status?: string;
  name?: string;
  first_name?: string;
  last_name?: string;
  full_name?: string;
  avatar_url?: string;
  profile_picture_url?: string;
}

interface PatientAuthControlProps {
  loginHref?: string;
  loginLabel?: string;
  onSignOut?: () => void;
  profileFallback?: PatientProfile | null;
}

const AUTH_STORAGE_PREFIX = "form_live_auth_";

function getStoredAuthTokens(): string[] {
  if (typeof window === "undefined") return [];

  const seen = new Set<string>();
  for (let index = 0; index < window.localStorage.length; index += 1) {
    const key = window.localStorage.key(index);
    if (!key || !key.startsWith(AUTH_STORAGE_PREFIX)) continue;

    const token = window.localStorage.getItem(key)?.trim();
    if (!token || seen.has(token)) continue;
    seen.add(token);
  }

  return Array.from(seen);
}

function clearStoredAuthTokens(): void {
  if (typeof window === "undefined") return;

  const keys: string[] = [];
  for (let index = 0; index < window.localStorage.length; index += 1) {
    const key = window.localStorage.key(index);
    if (key?.startsWith(AUTH_STORAGE_PREFIX)) keys.push(key);
  }

  keys.forEach((key) => window.localStorage.removeItem(key));
}

function firstNonEmpty(values: Array<string | undefined>): string {
  for (const value of values) {
    const normalized = value?.trim();
    if (normalized) return normalized;
  }
  return "";
}

function deriveNameFromEmail(email?: string): string {
  const raw = email?.split("@")[0] || "";
  return raw.replace(/[._-]+/g, " ").trim();
}

function mergeProfile(base: PatientProfile | null, incoming: PatientProfile | null): PatientProfile | null {
  if (!base && !incoming) return null;
  return {
    ...(base || {}),
    ...(incoming || {})
  };
}

export default function PatientAuthControl({
  loginHref = "/forms",
  loginLabel = "Login",
  onSignOut,
  profileFallback = null
}: PatientAuthControlProps) {
  const [profile, setProfile] = useState<PatientProfile | null>(profileFallback);
  const [isProfileModalOpen, setIsProfileModalOpen] = useState(false);

  useEffect(() => {
    let cancelled = false;

    const hydrateAuthState = async () => {
      if (!cancelled) setProfile(profileFallback || null);

      const tokens = getStoredAuthTokens();
      if (!tokens.length) return;

      for (const token of tokens) {
        try {
          const patient = await fetchPatientMe(token);
          if (cancelled) return;
          setProfile((previous) => mergeProfile(previous, patient));
          return;
        } catch {
          // Continue trying other stored tokens.
        }
      }

      clearStoredAuthTokens();
      if (!cancelled) setProfile(profileFallback || null);
    };

    hydrateAuthState().catch(() => undefined);

    return () => {
      cancelled = true;
    };
  }, [profileFallback]);

  useEffect(() => {
    if (!isProfileModalOpen) return;

    const onKeydown = (event: KeyboardEvent) => {
      if (event.key === "Escape") setIsProfileModalOpen(false);
    };

    window.addEventListener("keydown", onKeydown);
    return () => window.removeEventListener("keydown", onKeydown);
  }, [isProfileModalOpen]);

  const patientName = useMemo(() => {
    if (!profile) return "";
    return firstNonEmpty([
      profile.name,
      profile.full_name,
      [profile.first_name, profile.last_name].filter(Boolean).join(" "),
      deriveNameFromEmail(profile.email)
    ]);
  }, [profile]);
  const patientEmail = profile?.email?.trim() || "Not provided";
  const patientPhone = profile?.phone?.trim() || "Not provided";
  const patientAvatar = firstNonEmpty([profile?.avatar_url, profile?.profile_picture_url]);
  const avatarInitial = (patientName || patientEmail || "P").charAt(0).toUpperCase();

  const handleSignOut = () => {
    clearStoredAuthTokens();
    setProfile(null);
    setIsProfileModalOpen(false);
    onSignOut?.();
  };

  if (!profile) {
    return (
      <Link
        href={loginHref}
        className="inline-flex items-center gap-2 rounded-full border border-[#dedfe3] bg-white px-5 py-2 text-sm text-[#2b2d32] transition hover:border-[#c8cad0]"
      >
        <CircleUserRound className="h-4 w-4" />
        {loginLabel}
      </Link>
    );
  }

  return (
    <>
      <button
        type="button"
        onClick={() => setIsProfileModalOpen(true)}
        className="inline-flex items-center gap-2 rounded-full border border-[#dedfe3] bg-white px-3 py-2 text-sm text-[#2b2d32] transition hover:border-[#c8cad0]"
      >
        <span className="inline-flex h-8 w-8 items-center justify-center overflow-hidden rounded-full border border-[#d9dce3] bg-[#f3f4f8] text-xs font-semibold text-[#2f3340]">
          {patientAvatar ? (
            // eslint-disable-next-line @next/next/no-img-element
            <img src={patientAvatar} alt="Patient profile" className="h-full w-full object-cover" />
          ) : (
            avatarInitial
          )}
        </span>
        <span className="hidden max-w-[160px] truncate sm:inline">{patientName || "Profile"}</span>
      </button>

      {isProfileModalOpen ? (
        <div className="fixed inset-0 z-50 flex items-center justify-center p-4">
          <button
            type="button"
            aria-label="Close profile modal"
            className="absolute inset-0 bg-black/35"
            onClick={() => setIsProfileModalOpen(false)}
          />
          <div className="relative z-10 w-full max-w-md rounded-2xl border border-[#dfe3ea] bg-white p-5 shadow-[0_24px_64px_rgba(17,24,39,0.24)]">
            <div className="flex items-center gap-3">
              <span className="inline-flex h-12 w-12 items-center justify-center overflow-hidden rounded-full border border-[#d9dce3] bg-[#f3f4f8] text-sm font-semibold text-[#2f3340]">
                {patientAvatar ? (
                  // eslint-disable-next-line @next/next/no-img-element
                  <img src={patientAvatar} alt="Patient profile" className="h-full w-full object-cover" />
                ) : (
                  avatarInitial
                )}
              </span>
              <div>
                <p className="text-base font-semibold text-[#22242a]">{patientName || "Patient"}</p>
                <p className="text-xs text-[#6a707b]">Profile details</p>
              </div>
            </div>

            <div className="mt-5 space-y-2 rounded-xl border border-[#eaedf3] bg-[#f9fafc] p-4 text-sm text-[#2e323b]">
              <p>
                <span className="mr-1 text-[#68707e]">Name:</span>
                {patientName || "Not provided"}
              </p>
              <p>
                <span className="mr-1 text-[#68707e]">Email:</span>
                {patientEmail}
              </p>
              <p>
                <span className="mr-1 text-[#68707e]">Phone:</span>
                {patientPhone}
              </p>
            </div>

            <div className="mt-4 flex items-center justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsProfileModalOpen(false)}
                className="rounded-full border border-[#d9dee6] bg-white px-4 py-2 text-sm text-[#303440]"
              >
                Close
              </button>
              <button
                type="button"
                onClick={handleSignOut}
                className="rounded-full bg-[#1f2024] px-4 py-2 text-sm font-semibold text-white"
              >
                Sign out
              </button>
            </div>
          </div>
        </div>
      ) : null}
    </>
  );
}
