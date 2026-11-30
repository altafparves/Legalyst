"use client";

import { useEffect } from "react";
import { usePathname, useRouter } from "next/navigation";

import { consumeSessionExpired, useAuthToken } from "@/lib/token";

const PUBLIC_APP_PATHS = new Set(["/"]);

/** Redirects unauthenticated users from protected `(app)` routes to `/login`. */
export function RequireAuth({ children }: { children: React.ReactNode }) {
  const pathname = usePathname();
  const router = useRouter();
  const { token, hydrated } = useAuthToken();

  const isPublic = PUBLIC_APP_PATHS.has(pathname);

  useEffect(() => {
    if (!isPublic && hydrated && !token) {
      const expired = consumeSessionExpired();
      router.replace(expired ? "/login?expired=1" : "/login");
    }
  }, [isPublic, hydrated, token, router]);

  if (isPublic) return <>{children}</>;
  if (!hydrated || !token) return null;
  return <>{children}</>;
}

/** Redirects already-authenticated users away from `/login` and `/register`. */
export function RedirectIfAuthed({ children }: { children: React.ReactNode }) {
  const router = useRouter();
  const { token, hydrated } = useAuthToken();

  useEffect(() => {
    if (hydrated && token) {
      router.replace("/onboarding");
    }
  }, [hydrated, token, router]);

  if (!hydrated || token) return null;
  return <>{children}</>;
}
