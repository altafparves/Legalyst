"use client";

import { useEffect, useState } from "react";

import { fetchMe } from "@/lib/auth";
import { useAuthToken } from "@/lib/token";

export type CurrentUserState = {
  email: string | null;
  status: "loading" | "done" | "error";
};

const apiConfigured = Boolean(process.env.NEXT_PUBLIC_API_BASE_URL);

type Result = { token: string; email: string | null; failed: boolean };

/**
 * Email akun yang sedang masuk, dari GET /auth/me.
 * Mode mock (tanpa NEXT_PUBLIC_API_BASE_URL) atau belum masuk: `{ email: null, status: "done" }`.
 * Diambil ulang setiap token berubah; tidak ada cache di luar state hook ini.
 */
export function useCurrentUser(): CurrentUserState {
  const { token, hydrated } = useAuthToken();
  const [result, setResult] = useState<Result | null>(null);

  useEffect(() => {
    if (!apiConfigured || !token) return;
    let cancelled = false;
    fetchMe().then(
      (user) => {
        if (!cancelled) setResult({ token, email: user.email, failed: false });
      },
      () => {
        if (!cancelled) setResult({ token, email: null, failed: true });
      },
    );
    return () => {
      cancelled = true;
    };
  }, [token]);

  if (!apiConfigured) return { email: null, status: "done" };
  if (!hydrated) return { email: null, status: "loading" };
  if (!token) return { email: null, status: "done" };
  if (!result || result.token !== token) return { email: null, status: "loading" };
  return { email: result.email, status: result.failed ? "error" : "done" };
}
