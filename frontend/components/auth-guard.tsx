"use client";

import { useEffect } from "react";
import { useRouter } from "next/navigation";

import { consumeSessionExpired, useAuthToken } from "@/lib/token";

/** Redirects unauthenticated users from protected `(app)` routes to `/login`. */
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { token, hydrated } = useAuthToken();

  useEffect(() => {
    if (hydrated && !token) {
      const expired = consumeSessionExpired();
      router.replace(expired ? "/login?expired=1" : "/login");
    }
  }, [hydrated, token, router]);

  if (!hydrated || !token) return null;
  return <>{children}</>;
}

/** Redirects already-authenticated users away from `/login` and `/register`. */
export function RedirectIfAuthed({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { token, hydrated } = useAuthToken();

  useEffect(() => {
    if (hydrated && token) {
      router.replace("/");
    }
  }, [hydrated, token, router]);

  if (!hydrated || token) return null;
  return <>{children}</>;
}
