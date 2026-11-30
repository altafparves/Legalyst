import { apiFetch, apiFetchBlob } from "@/lib/api";
import { buildSamplePdf, buildZip } from "@/lib/sample-files";

export type DocumentType =
  | "surat_pernyataan_mandiri_oss"
  | "komitmen_sanitasi_pirt"
  | "surat_ikrar_halal";

export type DocumentGenStatus = "pending" | "ready" | "failed";

export type GeneratedDocument = {
  id: DocumentType;
  title: string;
  issuer: string;
  badgeColor: string;
  size: string;
  /** Deskripsi singkat; {kbli} diganti kode KBLI terpilih. */
  desc: string;
  filename: string;
  status?: DocumentGenStatus;
};

export const DOCUMENTS: GeneratedDocument[] = [
  {
    id: "surat_pernyataan_mandiri_oss",
    title: "Surat Pernyataan Mandiri Usaha Mikro (OSS-RBA)",
    issuer: "Standar BKPM / OSS-RBA",
    badgeColor: "bg-blue-50 text-blue-700 border-blue-200",
    size: "PDF",
    desc: "Format baku pernyataan pemenuhan tata ruang dan lingkungan hidup untuk terbitnya NIB. Sudah terisi KBLI {kbli}.",
    filename: "surat-pernyataan-mandiri.pdf",
  },
  {
    id: "komitmen_sanitasi_pirt",
    title: "Formulir Komitmen Higienitas & Sanitasi SPP-IRT",
    issuer: "Standar Dinas Kesehatan",
    badgeColor: "bg-emerald-50 text-emerald-700 border-emerald-200",
    size: "PDF",
    desc: "Draft komitmen tata letak dapur dan SOP kebersihan produksi untuk usaha KBLI {kbli}.",
    filename: "komitmen-sanitasi-pirt.pdf",
  },
  {
    id: "surat_ikrar_halal",
    title: "Surat Ikrar Bebas Bahan Kritis (Halal Self-Declare)",
    issuer: "Standar BPJPH Kemenag",
    badgeColor: "bg-amber-50 text-amber-800 border-amber-200",
    size: "PDF",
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

/**
 * Menyinkronkan profil usaha aktif ke backend lalu memicu pembuatan 3 draf dokumen.
 * Tanpa NEXT_PUBLIC_API_BASE_URL, langsung mengembalikan daftar dokumen stub.
 */
export async function syncAndGenerateDocuments(profile: {
  description: string;
  kbli: KbliInfo;
}): Promise<GeneratedDocument[]> {
  if (!isDocumentsApiConfigured) {
    return DOCUMENTS;
  }

  await apiFetch("/api/v1/business-profile", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({
      description: profile.description,
      kbli_code: profile.kbli.code,
      business_scale: "mikro",
    }),
  });

  const res = await apiFetch<DocumentListResponse>("/api/v1/documents/generate", {
    method: "POST",
    headers: { "Content-Type": "application/json" },
    body: JSON.stringify({ kbli_code: profile.kbli.code }),
  });

  const byType = new Map(res.documents.map((item) => [item.document_type, item]));
  return DOCUMENTS.map((template) => {
    const match = byType.get(template.id);
    if (!match) return template;
    return {
      ...template,
      title: match.title || template.title,
      issuer: match.issuer || template.issuer,
      status: match.status,
    };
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
