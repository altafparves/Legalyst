import { ApiError, apiFetch } from "@/lib/api";

export type SelectedKbli = { code: string; title: string };

export type BusinessProfile = {
  description: string;
  kbli: SelectedKbli;
  businessName?: string;
  location?: string;
  scale?: "mikro" | "kecil";
};

export type BusinessProfileResponse = {
  business_name: string;
  description: string;
  location: string | null;
  kbli_code: string;
  kbli_title: string;
  business_scale: "mikro" | "kecil";
};

export function profileFromApi(r: BusinessProfileResponse): BusinessProfile {
  return {
    description: r.description,
    kbli: { code: r.kbli_code, title: r.kbli_title },
    businessName: r.business_name,
    location: r.location ?? undefined,
    scale: r.business_scale,
  };
}

/** The only place that builds the profile upsert body. */
export function profileToApiBody(p: BusinessProfile, isManualOverride = false) {
  return {
    ...(p.businessName ? { business_name: p.businessName } : {}),
    ...(p.location ? { location: p.location } : {}),
    description: p.description,
    kbli_code: p.kbli.code,
    business_scale: p.scale ?? "mikro",
    is_manual_override: isManualOverride,
  };
}

export async function fetchBusinessProfile(): Promise<BusinessProfile | null> {
  try {
    return profileFromApi(await apiFetch<BusinessProfileResponse>("/api/v1/business-profile"));
  } catch (e) {
    if (e instanceof ApiError && e.status === 404) return null;
    throw e;
  }
}

export function kbliLine(p: BusinessProfile) {
  return `Kode jenis usaha (KBLI): ${p.kbli.code} · Skala mikro${p.location ? ` · ${p.location}` : ""}`;
}
