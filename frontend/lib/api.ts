import { clearToken, getToken, markSessionExpired } from "@/lib/token";

const apiBaseUrl = process.env.NEXT_PUBLIC_API_BASE_URL;

export class ApiError extends Error {
  constructor(
    public status: number,
    message: string,
  ) {
    super(message);
    this.name = "ApiError";
  }
}

export function getApiUrl(path: string): string {
  if (!apiBaseUrl) {
    throw new Error("NEXT_PUBLIC_API_BASE_URL is not configured");
  }

  return new URL(path, `${apiBaseUrl.replace(/\/$/, "")}/`).toString();
}

/** Longest we wait for the API: a cold-started free-tier server (about 60 s) plus an AI answer (about 20 s). */
export const REQUEST_TIMEOUT_MS = 120_000;

function withTimeout(signal?: AbortSignal | null): AbortSignal {
  const timeout = AbortSignal.timeout(REQUEST_TIMEOUT_MS);
  return signal && typeof AbortSignal.any === "function" ? AbortSignal.any([signal, timeout]) : (signal ?? timeout);
}

async function authFetch(path: string, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers);
  const token = getToken();
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(getApiUrl(path), { ...init, headers, signal: withTimeout(init?.signal) });

  if (!response.ok) {
    if (response.status === 401 && !path.startsWith("/auth/")) {
      markSessionExpired();
      clearToken();
    }
    let detail = "";
    try {
      const body = (await response.json()) as { detail?: unknown };
      if (typeof body.detail === "string") detail = `: ${body.detail}`;
    } catch {
      // non-JSON error body; keep the generic message
    }
    throw new ApiError(
      response.status,
      `API request failed with status ${response.status}${detail}`,
    );
  }

  return response;
}

export async function apiFetch<T>(path: string, init?: RequestInit): Promise<T> {
  const response = await authFetch(path, init);
  return response.json() as Promise<T>;
}

export type BlobResult = {
  blob: Blob;
  filename: string | null;
  sizeBytes: number;
};

function parseDispositionFilename(header: string | null): string | null {
  if (!header) return null;
  const match = header.match(/filename\*?=(?:UTF-8'')?["']?([^"';]+)["']?/i);
  return match ? decodeURIComponent(match[1].trim()) : null;
}

export async function apiFetchBlob(path: string, init?: RequestInit): Promise<BlobResult> {
  const response = await authFetch(path, init);
  const blob = await response.blob();
  const filename = parseDispositionFilename(response.headers.get("Content-Disposition"));
  return { blob, filename, sizeBytes: blob.size };
}

export type ApiErrorKind = "network" | "timeout" | "session" | "rate" | "unavailable" | "server" | "client";

/** Sorts a failed API call into something the user can act on. */
export function classifyApiError(error: unknown): ApiErrorKind {
  if (error instanceof ApiError) {
    if (error.status === 401) return "session";
    if (error.status === 429) return "rate";
    if (error.status === 502 || error.status === 503 || error.status === 504) return "unavailable";
    if (error.status >= 500) return "server";
    return "client";
  }
  if (error instanceof DOMException && error.name === "TimeoutError") return "timeout";
  if (error instanceof TypeError) return "network";
  return "client";
}

/** Technical one-liner for a "Detail teknis" section, e.g. "HTTP 500: detail" or "Jaringan: Failed to fetch". */
export function apiErrorDetail(error: unknown): string {
  if (error instanceof ApiError) return error.message.replace(/^API request failed with status /, "HTTP ");
  if (error instanceof Error) {
    const kind = classifyApiError(error);
    const label = kind === "timeout" ? "Waktu habis" : kind === "network" ? "Jaringan" : "Kesalahan";
    return `${label}: ${error.message}`;
  }
  return "Kesalahan tidak dikenal";
}

/**
 * Pesan error ramah pengguna untuk semua layar yang memanggil API.
 * `action` melengkapi kalimat, mis. "menyusun checklist".
 */
export function apiErrorMessage(error: unknown, action: string): string {
  if (error instanceof ApiError && error.status === 0 && error.message) return error.message;
  const status = error instanceof ApiError ? error.status : 0;
  switch (classifyApiError(error)) {
    case "rate":
      return `Terlalu banyak permintaan. Tunggu sekitar satu menit, lalu coba ${action} lagi.`;
    case "unavailable":
      return `Server sedang dinyalakan ulang (bisa sampai 1 menit setelah lama tidak dipakai). Coba ${action} lagi sebentar lagi.`;
    case "server":
      return `Server sedang bermasalah saat ${action}. Coba lagi sebentar lagi.`;
    case "timeout":
      return `Server terlalu lama merespons. Coba ${action} lagi sebentar lagi.`;
    case "session":
      return "Sesi Anda berakhir. Masuk kembali lalu coba lagi.";
    case "network":
      return "Tidak dapat menghubungi server. Periksa koneksi internet Anda atau coba lagi sebentar lagi.";
    default:
      if (status === 0) return `Gagal ${action}. Coba lagi sebentar lagi.`;
      return `Permintaan tidak bisa diproses (kode ${status}). Coba ${action} lagi atau hubungi kami jika terus terjadi.`;
  }
}
