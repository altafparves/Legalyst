import { profileToApiBody, type BusinessProfile } from "@/lib/business-profile";
import { apiFetch, apiFetchBlob } from "@/lib/api";
import { buildSamplePdf, buildZip } from "@/lib/sample-files";

export type DocumentType =
  | "surat_pernyataan_mandiri_oss"
  | "komitmen_sanitasi_pirt"
  | "surat_ikrar_halal";

export type DocumentGenStatus = "pending" | "ready" | "failed";

export type GeneratedDocument = {
  id: DocumentType;
  /** Judul singkat sesuai Figma, mis. "Surat Pernyataan Mandiri". */
  title: string;
  /** Jalur kewajiban untuk baris meta, mis. "OSS-RBA". */
  tag: string;
  /** Penerbit standar, dicetak di PDF contoh. */
  issuer: string;
  /** Deskripsi singkat untuk PDF contoh; {kbli} diganti kode KBLI terpilih. */
  desc: string;
  filename: string;
  status?: DocumentGenStatus;
};

export const DOCUMENTS: GeneratedDocument[] = [
  {
    id: "surat_pernyataan_mandiri_oss",
    title: "Surat Pernyataan Mandiri",
    tag: "OSS-RBA",
    issuer: "Standar BKPM / OSS-RBA",
    desc: "Format baku pernyataan pemenuhan tata ruang dan lingkungan hidup untuk terbitnya NIB. Sudah terisi KBLI {kbli}.",
    filename: "surat-pernyataan-mandiri.pdf",
  },
  {
    id: "komitmen_sanitasi_pirt",
    title: "Komitmen Sanitasi dan Higienitas",
    tag: "PIRT",
    issuer: "Standar Dinas Kesehatan",
    desc: "Draft komitmen tata letak dapur dan SOP kebersihan produksi untuk usaha KBLI {kbli}.",
    filename: "komitmen-sanitasi-pirt.pdf",
  },
  {
    id: "surat_ikrar_halal",
    title: "Surat Ikrar Bebas Bahan Kritis",
    tag: "Halal",
    issuer: "Standar BPJPH Kemenag",
    desc: "Pernyataan mandiri bebas bahan haram/najis untuk pendaftaran sertifikasi halal (self-declare).",
    filename: "ikrar-halal-self-declare.pdf",
  },
];

export const ZIP_FILENAME = "dokumen-kepatuhan-legalyst.zip";

export const isDocumentsApiConfigured = Boolean(process.env.NEXT_PUBLIC_API_BASE_URL);
const stubDelay = (ms: number) => new Promise((resolve) => setTimeout(resolve, ms));

export type KbliInfo = { code: string; title: string };

type BackendDocumentItem = {
  id: number;
  business_profile_id: number;
  document_type: string;
  title: string;
  issuer: string;
  status: DocumentGenStatus;
  file_url: string;
  created_at: string;
};

type DocumentListResponse = {
  documents: BackendDocumentItem[];
  disclaimer: string;
};

export function formatBytes(bytes: number): string {
  if (bytes < 1024) return `${bytes} B`;
  const kb = bytes / 1024;
  if (kb < 1024) return `${Math.round(kb)} KB`;
  return `${(kb / 1024).toFixed(1)} MB`;
}

function saveBlob(blob: Blob, filename: string) {
  const url = URL.createObjectURL(blob);
  const link = document.createElement("a");
  link.href = url;
  link.download = filename;
  document.body.appendChild(link);
  link.click();
  link.remove();
  URL.revokeObjectURL(url);
}

function samplePdf(doc: GeneratedDocument, kbli: KbliInfo): Uint8Array {
  return buildSamplePdf({
    title: doc.title,
    issuer: doc.issuer,
    kbliCode: kbli.code,
    kbliTitle: kbli.title,
    body: doc.desc.replace("{kbli}", kbli.code),
  });
}

function asBlob(bytes: Uint8Array, type: string): Blob {
  return new Blob([bytes as BlobPart], { type });
}

export type DocumentStatusItem = { id: DocumentType; status: DocumentGenStatus };

function isDocumentType(value: string): value is DocumentType {
  return DOCUMENTS.some((d) => d.id === value);
}

function toStatusList(res: DocumentListResponse): DocumentStatusItem[] {
  return res.documents.flatMap((item) =>
    isDocumentType(item.document_type) ? [{ id: item.document_type, status: item.status }] : [],
  );
}

/** Menimpa `status` per id dengan urutan `docs` tetap; id yang tidak dikenal diabaikan. */
export function mergeStatuses(docs: GeneratedDocument[], list: DocumentStatusItem[]): GeneratedDocument[] {
  const byId = new Map(list.map((item) => [item.id, item.status]));
  return docs.map((doc) => (byId.has(doc.id) ? { ...doc, status: byId.get(doc.id) } : doc));
}

/** Hanya dokumen yang dikembalikan backend; dokumen yang tidak berlaku untuk KBLI ini (mis. P-IRT untuk restoran) disembunyikan. */
export function onlyReturned(docs: GeneratedDocument[], list: DocumentStatusItem[]): GeneratedDocument[] {
  const ids = new Set(list.map((item) => item.id));
  return mergeStatuses(docs, list).filter((doc) => ids.has(doc.id));
}

/**
 * Menyinkronkan profil usaha aktif ke backend lalu memicu pembuatan 3 draf dokumen.
 * Tanpa NEXT_PUBLIC_API_BASE_URL, langsung mengembalikan daftar dokumen contoh yang siap.
 */
export async function syncAndGenerateDocuments(profile: BusinessProfile): Promise<GeneratedDocument[]> {
  if (!isDocumentsApiConfigured) {
    return DOCUMENTS.map((doc) => ({ ...doc, status: "ready" as const }));
  }

  await apiFetch("/api/v1/business-profile", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify(profileToApiBody(profile)),
  });

  const res = await apiFetch<DocumentListResponse>("/api/v1/documents/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kbli_code: profile.kbli.code }),
  });
  return onlyReturned(DOCUMENTS, toStatusList(res));
}

/** GET /api/v1/documents: status terbaru tiap dokumen milik profil usaha ini. */
export async function listDocuments(): Promise<DocumentStatusItem[]> {
  if (!isDocumentsApiConfigured) {
    return DOCUMENTS.map((doc) => ({ id: doc.id, status: "ready" as const }));
  }
  return toStatusList(await apiFetch<DocumentListResponse>("/api/v1/documents"));
}

/** Membuat ulang satu dokumen yang gagal (POST /api/v1/documents/generate dengan satu tipe). */
export async function retryDocument(id: DocumentType, kbliCode: string): Promise<void> {
  if (!isDocumentsApiConfigured) {
    await stubDelay(800);
    return;
  }
  await apiFetch<DocumentListResponse>("/api/v1/documents/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ document_types: [id], kbli_code: kbliCode }),
  });
}

/** Mengunduh satu dokumen PDF dan mengembalikan label ukuran berkasnya. */
export async function downloadDocument(doc: GeneratedDocument, kbli: KbliInfo): Promise<string> {
  if (!isDocumentsApiConfigured) {
    await stubDelay(1200);
    const bytes = samplePdf(doc, kbli);
    saveBlob(asBlob(bytes, "application/pdf"), doc.filename);
    return formatBytes(bytes.byteLength);
  }

  const { blob, filename, sizeBytes } = await apiFetchBlob(
    `/api/v1/documents/download/${doc.id}`,
  );
  saveBlob(blob, filename ?? `${doc.id}-${kbli.code}.pdf`);
  return formatBytes(sizeBytes);
}

/** Mengunduh bundel .zip berisi seluruh dokumen kepatuhan. */
export async function downloadAllDocuments(kbli: KbliInfo): Promise<void> {
  if (!isDocumentsApiConfigured) {
    await stubDelay(1800);
    const zip = buildZip(
      DOCUMENTS.map((doc) => ({ name: doc.filename, data: samplePdf(doc, kbli) })),
    );
    saveBlob(asBlob(zip, "application/zip"), ZIP_FILENAME);
    return;
  }

  const { blob, filename } = await apiFetchBlob("/api/v1/documents/download-zip");
  saveBlob(blob, filename ?? `dokumen-kepatuhan-${kbli.code}.zip`);
}
