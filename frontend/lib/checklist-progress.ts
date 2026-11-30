"use client";

import { useCallback, useMemo, useSyncExternalStore } from "react";

const STORAGE_PREFIX = "legalyst_checklist_done:";
const SERVER_SNAPSHOT = "__server__";

const memoryFallback = new Map<string, string>();
const listeners = new Set<() => void>();

function storageKey(kode: string): string {
  return `${STORAGE_PREFIX}${kode}`;
}

function readRaw(kode: string | undefined): string {
  if (!kode) return "[]";
  const key = storageKey(kode);
  try {
    return localStorage.getItem(key) ?? "[]";
  } catch {
    return memoryFallback.get(key) ?? "[]";
  }
}

function writeRaw(kode: string, value: string): void {
  const key = storageKey(kode);
  memoryFallback.set(key, value);
  try {
    localStorage.setItem(key, value);
  } catch {
    // storage unavailable (private mode); memoryFallback dipakai
  }
  listeners.forEach((listener) => listener());
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  return () => {
    listeners.delete(listener);
  };
}

function parseIds(raw: string): Set<string> {
  if (!raw || raw === SERVER_SNAPSHOT) return new Set();
  try {
    const parsed = JSON.parse(raw) as unknown;
    if (!Array.isArray(parsed)) return new Set();
    return new Set(parsed.filter((item): item is string => typeof item === "string"));
  } catch {
    return new Set();
  }
}

/** Menyimpan progres checklist (ID kewajiban yang dicentang) per kode KBLI di localStorage. */
export function useChecklistProgress(kode: string | undefined) {
  const raw = useSyncExternalStore(
    subscribe,
    () => readRaw(kode),
    () => SERVER_SNAPSHOT,
  );

  const done = useMemo(() => parseIds(raw), [raw]);

  const toggle = useCallback(
    (id: string) => {
      if (!kode) return;
      const next = parseIds(readRaw(kode));
      if (next.has(id)) next.delete(id);
      else next.add(id);
      writeRaw(kode, JSON.stringify([...next]));
    },
    [kode],
  );

  return { done, toggle };
}
