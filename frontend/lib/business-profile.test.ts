import { describe, expect, it, vi } from "vitest";

vi.mock("@/lib/api", () => {
  class ApiError extends Error {
    constructor(public status: number, message: string) {
      super(message);
    }
  }
  return { ApiError, apiFetch: vi.fn() };
});

import { ApiError, apiFetch } from "@/lib/api";
import { fetchBusinessProfile, kbliLine, profileFromApi, profileToApiBody } from "@/lib/business-profile";

const base = {
  business_name: "Dapur Mak Nyuss",
  description: "Keripik",
  location: null,
  kbli_code: "10794",
  kbli_title: "Keripik",
  business_scale: "mikro" as const,
};

describe("business profile helpers", () => {
  it("maps API response and turns null location into undefined", () => {
    expect(profileFromApi(base)).toEqual({
      description: "Keripik",
      kbli: { code: "10794", title: "Keripik" },
      businessName: "Dapur Mak Nyuss",
      location: undefined,
      scale: "mikro",
    });
    expect(profileFromApi({ ...base, location: "Sleman" }).location).toBe("Sleman");
  });

  it("omits business_name and location when absent", () => {
    const body = profileToApiBody({ description: "x", kbli: { code: "1", title: "t" } });
    expect(body).toEqual({ description: "x", kbli_code: "1", business_scale: "mikro", is_manual_override: false });
  });

  it("returns null on 404", async () => {
    vi.mocked(apiFetch).mockRejectedValueOnce(new ApiError(404, "nope"));
    expect(await fetchBusinessProfile()).toBeNull();
  });
});

describe("kbliLine", () => {
  it("drops the location part when missing", () => {
    const base = { description: "x", kbli: { code: "10794", title: "t" } };
    expect(kbliLine(base)).toBe("Kode jenis usaha (KBLI): 10794 · Skala mikro");
    expect(kbliLine({ ...base, location: "Sleman" })).toBe("Kode jenis usaha (KBLI): 10794 · Skala mikro · Sleman");
  });
});
