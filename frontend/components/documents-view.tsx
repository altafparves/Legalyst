"use client";

import { useEffect, useState } from "react";
import Link from "next/link";
import {
  AlertCircle,
  Archive,
  ArrowRight,
  Building2,
  CheckCircle2,
  Download,
  ExternalLink,
  FileCheck,
  Loader2,
  LogIn,
} from "lucide-react";

import { useBusinessProfile } from "@/components/business-profile-provider";
import { ComplianceStepper } from "@/components/compliance-stepper";
import { DisclaimerBanner } from "@/components/disclaimer-banner";
import { Button, buttonVariants } from "@/components/ui/button";
import { ApiError, apiErrorMessage } from "@/lib/api";
import {
  DOCUMENTS,
  downloadAllDocuments,
  downloadDocument,
  isDocumentsApiConfigured,
  syncAndGenerateDocuments,
  type GeneratedDocument,
} from "@/lib/documents";
import { getToken } from "@/lib/token";
import { cn } from "@/lib/utils";

type DownloadState = "idle" | "loading" | "done" | "error";
type GenState = "loading" | "done" | "error" | "auth";

function Shell({ children }: { children?: React.ReactNode }) {
  return (
    <div className="flex min-h-full flex-col">
      <ComplianceStepper currentStep={3} />
      <div className="mx-auto w-full max-w-(--container-xl) space-y-6 px-4 py-6">{children}</div>
    </div>
  );
}

export function DocumentsView() {
  const { profile, hydrated } = useBusinessProfile();
  const [genState, setGenState] = useState<GenState>(
    isDocumentsApiConfigured ? "loading" : "done",
  );
  const [docs, setDocs] = useState<GeneratedDocument[]>(DOCUMENTS);
  const [sizes, setSizes] = useState<Record<string, string>>({});
  const [states, setStates] = useState<Record<string, DownloadState>>({});
  const [zipState, setZipState] = useState<DownloadState>("idle");
  const [attempt, setAttempt] = useState(0);
  const [genError, setGenError] = useState("");

  const kbliCode = profile?.kbli.code;
  const kbliTitle = profile?.kbli.title;
  const description = profile?.description;
  const hasToken = hydrated ? Boolean(getToken()) : true;

  useEffect(() => {
    if (!hydrated || !kbliCode || !kbliTitle || !description) return;
    if (!isDocumentsApiConfigured || !hasToken) return;

    let cancelled = false;
    syncAndGenerateDocuments({
      description,
      kbli: { code: kbliCode, title: kbliTitle },
    }).then(
      (result) => {
        if (cancelled) return;
        setDocs(result);
        setGenState("done");
      },
      (error) => {
        if (cancelled) return;
        if (error instanceof ApiError && error.status === 401) {
          setGenState("auth");
          return;
        }
        setGenError(apiErrorMessage(error, "menyiapkan draf dokumen"));
        setGenState("error");
      },
    );

    return () => {
      cancelled = true;
    };
  }, [hydrated, kbliCode, kbliTitle, description, hasToken, attempt]);

  if (!hydrated) return <Shell />;

  if (!profile) {
    return (
      <Shell>
        <div className="space-y-3 rounded-xl border border-dashed border-border bg-card p-6 text-center">
          <Building2 className="mx-auto h-8 w-8 text-muted-foreground" aria-hidden />
          <h1 className="text-lg font-bold text-foreground">Profil usaha belum diisi</h1>
          <p className="text-sm text-muted-foreground">
            Pilih kode KBLI dulu agar draft dokumen bisa diisi otomatis sesuai usaha Anda.
          </p>
          <Link
            href="/onboarding"
            className={buttonVariants({ size: "lg", className: "h-12 w-full sm:w-auto" })}
          >
            Isi Profil Usaha
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      </Shell>
    );
  }

  const kbli = profile.kbli;
  const effectiveGenState: GenState =
    isDocumentsApiConfigured && !hasToken ? "auth" : genState;
  const doneCount = docs.filter((d) => states[d.id] === "done").length;

  async function handleDownload(doc: GeneratedDocument) {
    if (states[doc.id] === "loading") return;
    setStates((prev) => ({ ...prev, [doc.id]: "loading" }));
    try {
      const sizeLabel = await downloadDocument(doc, kbli);
      setSizes((prev) => ({ ...prev, [doc.id]: sizeLabel }));
      setStates((prev) => ({ ...prev, [doc.id]: "done" }));
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setGenState("auth");
        return;
      }
      setStates((prev) => ({ ...prev, [doc.id]: "error" }));
    }
  }

  async function handleDownloadAll() {
    if (zipState === "loading") return;
    setZipState("loading");
    try {
      await downloadAllDocuments(kbli);
      setZipState("done");
      setStates(Object.fromEntries(docs.map((d) => [d.id, "done" as const])));
    } catch (error) {
      if (error instanceof ApiError && error.status === 401) {
        setGenState("auth");
        return;
      }
      setZipState("error");
    }
  }

  return (
    <Shell>
      <div className="space-y-1">
        <span className="inline-flex items-center gap-1.5 rounded-full bg-emerald-100 px-2.5 py-1 text-xs font-bold text-emerald-800">
          <CheckCircle2 className="h-3.5 w-3.5 text-emerald-600" aria-hidden />
          Langkah 3: Dokumen Siap Unduh
        </span>
        <h1 className="text-2xl font-bold tracking-tight text-foreground sm:text-3xl">
          Draft Dokumen Kepatuhan Anda
        </h1>
        <p className="text-sm leading-relaxed text-muted-foreground">
          Dokumen berikut diisi otomatis sesuai profil usaha dan KBLI {kbli.code} ({kbli.title}).
        </p>
      </div>

      {effectiveGenState === "auth" && (
        <div className="space-y-3 rounded-xl border border-border bg-card p-6 text-center shadow-xs">
          <LogIn className="mx-auto h-8 w-8 text-primary" aria-hidden />
          <h2 className="text-base font-bold text-foreground">
            Masuk untuk Membuat &amp; Mengunduh Dokumen PDF
          </h2>
          <p className="text-sm text-muted-foreground">
            Pembuatan draf dokumen resmi memerlukan akun aktif agar profil usaha Anda tersimpan
            aman.
          </p>
          <Link
            href="/login"
            className={buttonVariants({ size: "lg", className: "h-12 w-full sm:w-auto" })}
          >
            Masuk ke Akun
            <ArrowRight className="h-4 w-4" aria-hidden />
          </Link>
        </div>
      )}

      {effectiveGenState === "loading" && (
        <div
          className="flex items-center gap-3 rounded-xl border border-border bg-card p-5 shadow-xs"
          aria-live="polite"
        >
          <Loader2 className="h-5 w-5 shrink-0 animate-spin text-primary" aria-hidden />
          <div>
            <p className="text-sm font-semibold text-foreground">
              Menyiapkan draf dokumen kepatuhan...
            </p>
            <p className="text-xs text-muted-foreground">
              Mengisi template PDF sesuai KBLI {kbli.code}.
            </p>
          </div>
        </div>
      )}

      {effectiveGenState === "error" && (
        <div
          role="alert"
          className="flex items-start gap-2.5 rounded-xl border border-destructive/30 bg-destructive/5 p-4 text-sm text-red-800"
        >
          <AlertCircle className="mt-0.5 h-4 w-4 shrink-0" aria-hidden />
          <div className="space-y-2">
            <p>{genError || "Gagal menyiapkan draf dokumen dari server. Periksa koneksi lalu coba lagi."}</p>
            <Button
              type="button"
              variant="outline"
              className="h-12 px-4"
              onClick={() => {
                setGenState("loading");
                setAttempt((n) => n + 1);
              }}
            >
              Coba Lagi
            </Button>
          </div>
        </div>
      )}

      {effectiveGenState === "done" && (
        <>
          <div className="flex items-center gap-3 rounded-xl border border-emerald-200 bg-emerald-50/60 p-4 shadow-xs">
            <div className="flex h-10 w-10 shrink-0 items-center justify-center rounded-full bg-emerald-100 text-emerald-700">
              <FileCheck className="h-5 w-5" aria-hidden />
            </div>
            <div>
              <h2 className="text-sm font-bold text-emerald-950">
                {docs.length} Dokumen Berhasil Dibuat
              </h2>
              <p className="text-xs text-emerald-800" aria-live="polite">
                {doneCount > 0
                  ? `${doneCount} dari ${docs.length} dokumen sudah diunduh.`
                  : "Siap diunduh dalam format PDF."}
              </p>
            </div>
          </div>

          <ul className="space-y-3.5">
            {docs.map((doc) => {
              const state = states[doc.id] ?? "idle";
              const sizeLabel = sizes[doc.id] ?? doc.size;
              return (
                <li
                  key={doc.id}
                  className="space-y-3 rounded-xl border border-border bg-card p-4 shadow-xs transition-colors hover:border-primary/40"
                >
                  <div className="flex items-start justify-between gap-2">
                    <div className="space-y-1">
                      <span
                        className={cn(
                          "inline-block rounded-md border px-2 py-0.5 text-[11px] font-bold",
                          doc.badgeColor,
                        )}
                      >
                        {doc.issuer}
                      </span>
                      <h3 className="text-base font-bold text-foreground">{doc.title}</h3>
                    </div>
                    <span className="shrink-0 font-mono text-xs text-muted-foreground">
                      {sizeLabel}
                    </span>
                  </div>

                  <p className="text-xs leading-relaxed text-muted-foreground sm:text-sm">
                    {doc.desc.replace("{kbli}", kbli.code)}
                  </p>

                  <button
                    type="button"
                    onClick={() => handleDownload(doc)}
                    disabled={state === "loading"}
                    aria-busy={state === "loading"}
                    className={buttonVariants({
                      variant: state === "done" ? "outline" : "default",
                      className: "h-12 w-full gap-2 text-sm font-semibold",
                    })}
                  >
                    {state === "loading" && <Loader2 className="animate-spin" aria-hidden />}
                    {state === "done" && <CheckCircle2 className="text-emerald-600" aria-hidden />}
                    {(state === "idle" || state === "error") && <Download aria-hidden />}
                    <span>
                      {state === "loading"
                        ? "Menyiapkan PDF..."
                        : state === "done"
                          ? "Sudah Diunduh, Unduh Lagi"
                          : state === "error"
                            ? "Coba Unduh Lagi"
                            : "Unduh PDF"}
                    </span>
                  </button>
                  {state === "error" && (
                    <p role="alert" className="flex items-center gap-1.5 text-xs text-red-600">
                      <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden />
                      Gagal menyiapkan dokumen. Coba lagi sebentar lagi.
                    </p>
                  )}
                </li>
              );
            })}
          </ul>

          <div className="space-y-3 rounded-xl border border-border bg-muted/40 p-5">
            <h3 className="flex items-center gap-2 text-sm font-bold text-foreground">
              <span>📋 Langkah Selanjutnya Setelah Mengunduh:</span>
            </h3>
            <ol className="list-inside list-decimal space-y-2 text-xs leading-relaxed text-muted-foreground sm:text-sm">
              <li>
                <strong className="text-foreground">Cetak &amp; Tanda Tangan:</strong> Cetak dokumen
                dan bubuhkan tanda tangan pemilik usaha di atas materai Rp10.000.
              </li>
              <li>
                <strong className="text-foreground">Unggah ke OSS-RBA:</strong> Masuk ke{" "}
                <a
                  href="https://oss.go.id"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-12 items-center gap-0.5 font-semibold text-primary hover:underline"
                >
                  oss.go.id <ExternalLink className="h-3 w-3" aria-hidden />
                </a>{" "}
                dan unggah Surat Pernyataan Mandiri.
              </li>
              <li>
                <strong className="text-foreground">Unggah ke SiHalal:</strong> Masuk ke{" "}
                <a
                  href="https://ptsp.halal.go.id"
                  target="_blank"
                  rel="noreferrer"
                  className="inline-flex min-h-12 items-center gap-0.5 font-semibold text-primary hover:underline"
                >
                  ptsp.halal.go.id <ExternalLink className="h-3 w-3" aria-hidden />
                </a>{" "}
                untuk melampirkan Surat Ikrar Halal Mandiri.
              </li>
            </ol>
          </div>

          <div className="space-y-2 pt-1">
            <button
              type="button"
              onClick={handleDownloadAll}
              disabled={zipState === "loading"}
              aria-busy={zipState === "loading"}
              className={buttonVariants({
                variant: "outline",
                size: "lg",
                className:
                  "h-12 w-full gap-2 border-primary/30 text-sm font-bold text-primary hover:bg-primary/5",
              })}
            >
              {zipState === "loading" ? (
                <Loader2 className="animate-spin" aria-hidden />
              ) : zipState === "done" ? (
                <CheckCircle2 className="text-emerald-600" aria-hidden />
              ) : (
                <Archive aria-hidden />
              )}
              <span>
                {zipState === "loading"
                  ? "Menyiapkan ZIP..."
                  : zipState === "done"
                    ? "ZIP Sudah Diunduh, Unduh Lagi"
                    : "Unduh Semua Dokumen (.ZIP)"}
              </span>
            </button>
            {zipState === "error" && (
              <p role="alert" className="flex items-center gap-1.5 text-xs text-red-600">
                <AlertCircle className="h-3.5 w-3.5 shrink-0" aria-hidden />
                Gagal menyiapkan ZIP. Coba lagi sebentar lagi.
              </p>
            )}
          </div>
        </>
      )}

      <DisclaimerBanner />
    </Shell>
  );
}
