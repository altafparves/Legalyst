"use client";

import { useEffect, useState } from "react";
import { apiErrorMessage } from "@/lib/api";
import { useChecklistProgress } from "@/lib/checklist-progress";
import { clearCache, readCache, writeCache } from "@/lib/query-cache";
import { fetchChecklist, type Obligation, type ObligationTrack, type TrackStatus } from "@/lib/compliance";

type Payload = Pick<Loaded, "obligations" | "trackStatus">;
type Loaded = { key: string; obligations: Obligation[]; trackStatus: Partial<Record<ObligationTrack, TrackStatus>> };

export function useChecklist(kode: string | undefined, description: string | undefined) {
  const [attempt, setAttempt] = useState(0);
  const [loaded, setLoaded] = useState<Loaded | null>(null);
  const [failed, setFailed] = useState<{ key: string; message: string } | null>(null);
  const { done, toggle } = useChecklistProgress(kode);
  const key = `${kode}|${description}|${attempt}`;
  const cacheKey = `checklist|${kode}|mikro|${(description ?? "").trim()}`;
  // A saved result for this exact KBLI + description is shown right away without calling the API.
  const hit = kode && attempt === 0 && typeof window !== "undefined" ? readCache<Payload>(cacheKey) : undefined;

  useEffect(() => {
    if (!kode || hit) return;
    let cancelled = false;
    fetchChecklist(kode, "mikro", description).then(
      (r) => {
        if (cancelled) return;
        writeCache<Payload>(cacheKey, { obligations: r.obligations, trackStatus: r.trackStatus });
        setLoaded({ key, obligations: r.obligations, trackStatus: r.trackStatus });
      },
      (e) => !cancelled && setFailed({ key, message: apiErrorMessage(e, "menyusun checklist") }),
    );
    return () => {
      cancelled = true;
    };
  }, [kode, description, key, cacheKey, hit]);

  const status = hit || loaded?.key === key ? "done" : failed?.key === key ? "error" : "loading";
  const data = hit ?? loaded;
  return {
    status: status as "loading" | "done" | "error",
    obligations: data?.obligations ?? [],
    trackStatus: data?.trackStatus ?? {},
    errorMessage: failed?.message ?? "",
    done,
    toggle,
    retry: () => {
      clearCache(cacheKey);
      setAttempt((n) => n + 1);
    },
  };
}
