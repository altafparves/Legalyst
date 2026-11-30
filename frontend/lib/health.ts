import { apiFetch } from "@/lib/api";

/** GET /health then GET /health/db; true only when both report ok. */
export async function fetchHealth(): Promise<boolean> {
  try {
    await apiFetch("/health");
    const db = await apiFetch<{ database?: string }>("/health/db");
    return db.database === "ok";
  } catch {
    return false;
  }
}
