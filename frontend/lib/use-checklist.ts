"use client";

import { useEffect, useState } from "react";
import { useChecklistProgress } from "@/lib/checklist-progress";
import { fetchChecklist, type Obligation, type ObligationTrack, type TrackStatus } from "@/lib/compliance";

type Loaded = { key: string; obligations: Obligation[]; trackStatus: Partial<Record<ObligationTrack, TrackStatus>> };

export function useChecklist(kode: string | undefined, description: string | undefined) {
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failedKey, setFailedKey] = useState<string | null>(null);
  const { done, toggle } = useChecklistProgress(kode);
  const key = `${kode}|${description}|${attempt}`;

  useEffect(() => {
    if (!kode) return;
    let cancelled = false;
    fetchChecklist(kode, "mikro", description).then(
      (r) => !cancelled && setLoaded({ key, obligations: r.obligations, trackStatus: r.trackStatus }),
      () => !cancelled && setFailedKey(key),
    );
    return () => {
      cancelled = true;
    };
  }, [kode, description, key]);

  const status = loaded?.key === key ? "done" : failedKey === key ? "error" : "loading";
  return {
    status: status as "loading" | "done" | "error",
    obligations: loaded?.obligations ?? [],
    trackStatus: loaded?.trackStatus ?? {},
    done,
    toggle,
    retry: () => setAttempt((n) => n + 1),
  };
}
