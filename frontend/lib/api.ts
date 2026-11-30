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

async function authFetch(path: string, init?: RequestInit): Promise<Response> {
  const headers = new Headers(init?.headers);
  const token = getToken();
  if (token && !headers.has("Authorization")) {
    headers.set("Authorization", `Bearer ${token}`);
  }

  const response = await fetch(getApiUrl(path), { ...init, headers });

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

/**
 * Pesan error ramah pengguna untuk semua layar yang memanggil API.
 * `action` melengkapi kalimat, mis. "menyusun checklist".
 */
export function apiErrorMessage(error: unknown, action: string): string {
  if (error instanceof ApiError) {
    if (error.status === 429) {
      return `Terlalu banyak permintaan. Tunggu sekitar satu menit, lalu coba ${action} lagi.`;
    }
    if (error.status === 502 || error.status === 503 || error.status === 504) {
      return `Server sedang dinyalakan ulang (bisa sampai 1 menit setelah lama tidak dipakai). Coba ${action} lagi sebentar lagi.`;
    }
    if (error.status >= 500) {
      return `Server sedang bermasalah saat ${action}. Coba lagi sebentar lagi.`;
    }
  }
  if (error instanceof TypeError) {
    return "Tidak dapat terhubung ke server. Periksa koneksi internet Anda, lalu coba lagi.";
  }
  return `Gagal ${action}. Periksa koneksi lalu coba lagi.`;
}
