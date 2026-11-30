"use client";

import { useEffect, useState } from "react";
import { fetchMe } from "@/lib/auth";

type State = { email: string | null; status: "loading" | "done" | "error" };

// Mock mode (no API base URL) has no account, so email stays null.
export function useCurrentUser(): State {
  const [state, setState] = useState<State>(
    process.env.NEXT_PUBLIC_API_BASE_URL ? { email: null, status: "loading" } : { email: null, status: "done" },
  );
  useEffect(() => {
    if (!process.env.NEXT_PUBLIC_API_BASE_URL) return;
    fetchMe()
      .then((u) => setState({ email: u.email, status: "done" }))
      .catch(() => setState({ email: null, status: "error" }));
  }, []);
  return state;
}
