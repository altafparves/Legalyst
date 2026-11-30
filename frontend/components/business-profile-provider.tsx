"use client";

import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useMemo,
  useState,
  useSyncExternalStore,
} from "react";

import { fetchBusinessProfile, type BusinessProfile } from "@/lib/business-profile";
import { useAuthToken } from "@/lib/token";

export type { BusinessProfile, SelectedKbli } from "@/lib/business-profile";

type BusinessProfileContextValue = {
  profile: BusinessProfile | null;
  /** false selama render server/hidrasi, sebelum sessionStorage terbaca. */
  hydrated: boolean;
  /** hydrated and no API profile fetch pending, so "no profile" is final. */
  ready: boolean;
  setProfile: (profile: BusinessProfile | null) => void;
};

const STORAGE_KEY = "legalyst_business_profile";
const SERVER_SNAPSHOT = "__server__";

// Profil disimpan di sessionStorage agar bertahan saat refresh. Bila storage
// tidak tersedia (mode privat), nilai disimpan di memori selama tab terbuka.
let memoryFallback: string | null = null;
const listeners = new Set<() => void>();

function readRaw(): string | null {
  try {
    return sessionStorage.getItem(STORAGE_KEY);
  } catch {
    return memoryFallback;
  }
}

function writeRaw(value: string | null) {
  memoryFallback = value;
  try {
    if (value === null) sessionStorage.removeItem(STORAGE_KEY);
    else sessionStorage.setItem(STORAGE_KEY, value);
  } catch {
    // storage tidak tersedia; memoryFallback dipakai
  }
  listeners.forEach((l) => l());
}

function subscribe(listener: () => void) {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function parse(raw: string | null): BusinessProfile | null {
  if (!raw || raw === SERVER_SNAPSHOT) return null;
  try {
    return JSON.parse(raw) as BusinessProfile;
  } catch {
    return null;
  }
}

const BusinessProfileContext = createContext<BusinessProfileContextValue | null>(null);

const apiConfigured = Boolean(process.env.NEXT_PUBLIC_API_BASE_URL);

export function BusinessProfileProvider({ children }: { children: React.ReactNode }) {
  const raw = useSyncExternalStore(subscribe, readRaw, () => SERVER_SNAPSHOT);
  const profile = useMemo(() => parse(raw), [raw]);
  const hydrated = raw !== SERVER_SNAPSHOT;
  const { token, hydrated: authHydrated } = useAuthToken();
  const [settledFor, setSettledFor] = useState<string | null>(null);
  const ready =
    hydrated && authHydrated && (Boolean(profile) || !apiConfigured || !token || settledFor === token);

  const setProfile = useCallback((next: BusinessProfile | null) => {
    writeRaw(next ? JSON.stringify(next) : null);
  }, []);

  useEffect(() => {
    if (!apiConfigured || !hydrated || !authHydrated || !token || profile) return;
    let cancelled = false;
    fetchBusinessProfile()
      .then((data) => {
        if (!cancelled && data) writeRaw(JSON.stringify(data));
      })
      .catch(() => {
        // 404 (no saved profile yet) or transient error; user can still fill /onboarding
      })
      .finally(() => {
        if (!cancelled) setSettledFor(token);
      });
    return () => {
      cancelled = true;
    };
  }, [hydrated, authHydrated, token, profile]);

  return (
    <BusinessProfileContext.Provider value={{ profile, hydrated, ready, setProfile }}>
      {children}
    </BusinessProfileContext.Provider>
  );
}

export function useBusinessProfile() {
  const ctx = useContext(BusinessProfileContext);
  if (!ctx) {
    throw new Error("useBusinessProfile must be used inside BusinessProfileProvider");
  }
  return ctx;
}
