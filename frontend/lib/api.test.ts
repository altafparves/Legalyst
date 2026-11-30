import { describe, expect, it } from "vitest";

import { ApiError, REQUEST_TIMEOUT_MS, apiErrorDetail, apiErrorMessage, classifyApiError } from "./api";

describe("classifyApiError", () => {
  it("separates network, timeout and HTTP statuses", () => {
    expect(classifyApiError(new TypeError("Failed to fetch"))).toBe("network");
    expect(classifyApiError(new DOMException("x", "TimeoutError"))).toBe("timeout");
    expect(classifyApiError(new ApiError(401, ""))).toBe("session");
    expect(classifyApiError(new ApiError(429, ""))).toBe("rate");
    for (const s of [502, 503, 504]) expect(classifyApiError(new ApiError(s, ""))).toBe("unavailable");
    expect(classifyApiError(new ApiError(500, ""))).toBe("server");
    expect(classifyApiError(new ApiError(404, ""))).toBe("client");
    expect(classifyApiError(new ApiError(422, ""))).toBe("client");
  });
});

describe("apiErrorMessage", () => {
  it("does not blame the internet for server-side statuses", () => {
    expect(apiErrorMessage(new ApiError(500, ""), "memuat dokumen")).not.toMatch(/koneksi internet/i);
    expect(apiErrorMessage(new ApiError(404, ""), "memuat dokumen")).toContain("404");
  });
  it("tells network and timeout apart", () => {
    expect(apiErrorMessage(new TypeError("Failed to fetch"), "memuat dokumen")).toContain("menghubungi server");
    expect(apiErrorMessage(new DOMException("x", "TimeoutError"), "memuat dokumen")).toContain("terlalu lama");
    expect(apiErrorMessage(new ApiError(401, ""), "memuat dokumen")).toContain("Sesi");
  });
});

describe("apiErrorDetail", () => {
  it("exposes status and backend detail for debugging", () => {
    const d = apiErrorDetail(new ApiError(500, "API request failed with status 500: boom"));
    expect(d).toContain("500");
    expect(d).toContain("boom");
    expect(apiErrorDetail(new TypeError("Failed to fetch"))).toContain("Failed to fetch");
  });
});

describe("REQUEST_TIMEOUT_MS", () => {
  it("leaves room for a cold start (about 60 s) plus an AI answer (about 20 s)", () => {
    expect(REQUEST_TIMEOUT_MS).toBeGreaterThanOrEqual(90_000);
  });
});

describe("apiErrorDetail labels", () => {
  it("labels only real network failures as Jaringan", () => {
    expect(apiErrorDetail(new TypeError("Failed to fetch"))).toBe("Jaringan: Failed to fetch");
    expect(apiErrorDetail(new Error("boom"))).toBe("Kesalahan: boom");
  });
});
