import { afterEach, describe, expect, it, vi } from "vitest";

afterEach(() => {
  vi.unstubAllEnvs();
  vi.unstubAllGlobals();
  vi.resetModules();
});

describe("fetchMe", () => {
  it("returns the signed-in email from GET /auth/me", async () => {
    vi.stubEnv("NEXT_PUBLIC_API_BASE_URL", "http://api.test");
    const fetchMock = vi.fn().mockResolvedValue(
      new Response(JSON.stringify({ id: 1, email: "bu.sari@contoh.id", created_at: "2026-11-30T00:00:00Z" }), {
        status: 200,
        headers: { "Content-Type": "application/json" },
      }),
    );
    vi.stubGlobal("fetch", fetchMock);

    const { fetchMe } = await import("@/lib/auth");
    await expect(fetchMe()).resolves.toEqual({ email: "bu.sari@contoh.id" });
    expect(fetchMock).toHaveBeenCalledWith("http://api.test/auth/me", expect.anything());
  });
});
