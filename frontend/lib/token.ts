"use client";

import { useSyncExternalStore } from "react";

export const TOKEN_KEY = "legalyst_token";
const EXPIRED_KEY = "legalyst_session_expired";
const SERVER_SNAPSHOT = "__server__";

export function markSessionExpired(): void {
  if (typeof window === "undefined") return;
  try {
    sessionStorage.setItem(EXPIRED_KEY, "1");
  } catch {
    // ignore
  }
}

export function consumeSessionExpired(): boolean {
  if (typeof window === "undefined") return false;
  try {
    const had = sessionStorage.getItem(EXPIRED_KEY) === "1";
    sessionStorage.removeItem(EXPIRED_KEY);
    return had;
  } catch {
    return false;
  }
}

const listeners = new Set<() => void>();

function notify() {
  listeners.forEach((listener) => listener());
}

export function getToken(): string | null {
  if (typeof window === "undefined") return null;
  try {
    return localStorage.getItem(TOKEN_KEY);
  } catch {
    return null;
  }
}

export function setToken(token: string): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.setItem(TOKEN_KEY, token);
  } catch {
    // storage unavailable (private mode)
  }
  notify();
}

export function clearToken(): void {
  if (typeof window === "undefined") return;
  try {
    localStorage.removeItem(TOKEN_KEY);
  } catch {
    // storage unavailable (private mode); nothing to clear
  }
  notify();
}

function subscribe(listener: () => void): () => void {
  listeners.add(listener);
  if (typeof window === "undefined") {
    return () => {
      listeners.delete(listener);
    };
  }
  const onStorage = (event: StorageEvent) => {
    if (event.key === null || event.key === TOKEN_KEY) {
      listener();
    }
  };
  window.addEventListener("storage", onStorage);
  return () => {
    listeners.delete(listener);
    window.removeEventListener("storage", onStorage);
  };
}

function readSnapshot(): string {
  return getToken() ?? "";
}

/** Reactive JWT token hook (SSR-safe via useSyncExternalStore). */
export function useAuthToken(): { token: string | null; hydrated: boolean } {
  const raw = useSyncExternalStore(subscribe, readSnapshot, () => SERVER_SNAPSHOT);
  if (raw === SERVER_SNAPSHOT) {
    return { token: null, hydrated: false };
  }
  return { token: raw || null, hydrated: true };
}
