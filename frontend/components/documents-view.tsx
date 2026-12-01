"use client";

import { useEffect, useState } from "react";
import Link from "next/link";

import { useBusinessProfile } from "@/components/business-profile-provider";
import { DisclaimerBanner } from "@/components/disclaimer-banner";
import { DocumentRow, type DocumentRowState, type DownloadState } from "@/components/document-row";
import { Screen } from "@/components/screen";
import { TopBar } from "@/components/top-bar";
import { Button, buttonVariants } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Icon } from "@/components/ui/icon";
import { apiErrorDetail, apiErrorMessage } from "@/lib/api";
import { clearCache, readCache, writeCache } from "@/lib/query-cache";
import {
  DOCUMENTS,
  downloadAllDocuments,
  downloadDocument,
  isDocumentsApiConfigured,
  listDocuments,
  mergeStatuses,
  retryDocument,
  syncAndGenerateDocuments,
  type DocumentType,
  type GeneratedDocument,
} from "@/lib/documents";

type GenState = "loading" | "done" | "error";

const MOCK = !isDocumentsApiConfigured;
const POLL_MS = 2000;
const POLL_MAX = 15;

function rowState(doc: GeneratedDocument): DocumentRowState {
  if (doc.status === "pending") return "dibuat";
  if (doc.status === "failed") return "gagal";
  return "siap";
}

const NEXT_STEPS = (
  <ol className="space-y-md text-body-1">
    <li>1. Cetak dan tanda tangani. Tempel meterai Rp10.000.</li>
    <li>
      2. Unggah ke OSS di{" "}
      <a href="https://oss.go.id" target="_blank" rel="noreferrer" className="-my-3 inline-block py-3 text-text-brand underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-accent">
        oss.go.id<span className="sr-only"> (tab baru)</span>
      </a>
      .
    </li>
    <li>
      3. Untuk halal, lanjut ke SiHalal di{" "}
      <a
        href="https://ptsp.halal.go.id"
        target="_blank"
        rel="noreferrer"
        className="-my-3 inline-block py-3 text-text-brand underline underline-offset-4 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-border-accent"
      >
        ptsp.halal.go.id<span className="sr-only"> (tab baru)</span>
      </a>
      .
    </li>
  </ol>
);

export function DocumentsView() {
  const { profile, ready } = useBusinessProfile();
  const [genState, setGenState] = useState<GenState>("loading");
  const [genError, setGenError] = useState("");
  const [genDetail, setGenDetail] = useState("");
  const [attempt, setAttempt] = useState(0);
  const [docs, setDocs] = useState<GeneratedDocument[]>(DOCUMENTS);
  const [downloads, setDownloads] = useState<Partial<Record<DocumentType, DownloadState>>>({});
  const [zipState, setZipState] = useState<DownloadState>("idle");
  const [pollRun, setPollRun] = useState(0);

  const docsKey = profile
    ? `documents|${JSON.stringify([profile.kbli.code, profile.description, profile.businessName, profile.location, profile.scale])}`
    : "";

  // Show a saved list immediately (state derived during render, not in an effect).
  const [seededKey, setSeededKey] = useState("");
  if (docsKey && attempt === 0 && seededKey !== docsKey) {
    setSeededKey(docsKey);
    const cached = readCache<GeneratedDocument[]>(docsKey);
    if (cached) {
      setDocs(cached);
      setGenState("done");
    }
  }

  // Generate once per profile (and on "Coba lagi"). A finished list for the same profile is
  // reused from the cache, so reopening this tab makes no API calls.
  useEffect(() => {
    if (!profile) return;
    if (attempt === 0 && readCache<GeneratedDocument[]>(docsKey)) return;
    let cancelled = false;
    syncAndGenerateDocuments(profile).then(
      (result) => {
        if (cancelled) return;
        if (result.every((d) => d.status === "ready")) writeCache(docsKey, result);
        setDocs(result);
        setGenState("done");
        setPollRun((n) => n + 1);
      },
      (error) => {
        if (cancelled) return;
        setGenError(apiErrorMessage(error, "memuat dokumen"));
        setGenDetail(apiErrorDetail(error));
        setGenState("error");
      },
    );
    return () => {
      cancelled = true;
    };
  }, [profile, attempt, docsKey]);

  const hasPending = docs.some((d) => d.status === "pending");

  // While any row is "Sedang dibuat", poll GET /documents every 2s, at most 15 times.
  useEffect(() => {
    if (!hasPending || genState !== "done") return;
    let cancelled = false;
    let count = 0;
    let timer: ReturnType<typeof setTimeout>;

    const tick = async () => {
      count += 1;
      try {
        const list = await listDocuments();
        if (cancelled) return;
        setDocs((prev) => mergeStatuses(prev, list));
        if (list.every((item) => item.status !== "pending")) return;
      } catch {
        // transient error: keep polling until the limit
      }
      if (cancelled) return;
      if (count >= POLL_MAX) {
        setDocs((prev) => prev.map((d) => (d.status === "pending" ? { ...d, status: "failed" } : d)));
        return;
      }
      timer = setTimeout(tick, POLL_MS);
    };
    timer = setTimeout(tick, POLL_MS);
    return () => {
      cancelled = true;
      clearTimeout(timer);
    };
  }, [hasPending, genState, pollRun]);

  if (!ready) {
    return (
      <Screen>
        <TopBar variant="brand" />
      </Screen>
    );
  }

  if (!profile) {
    return (
      <Screen>
        <TopBar variant="brand" />
        <div className="space-y-md">
          <h1 className="text-h2">Dokumen masih kosong</h1>
          <p className="text-body-1 text-text-secondary">
            Ceritakan usaha Anda dan pilih kode jenis usaha (KBLI) dulu, lalu draf dokumen akan terisi otomatis.
          </p>
          <Link href="/onboarding" className={buttonVariants({ className: "w-full" })}>
            Cari jenis usaha
          </Link>
        </div>
      </Screen>
    );
  }

  const kbli = profile.kbli;
  const failedCount = docs.filter((d) => d.status === "failed").length;
  const allReady = docs.every((d) => rowState(d) === "siap");

  async function handleDownload(doc: GeneratedDocument) {
    if (downloads[doc.id] === "loading") return;
    setDownloads((prev) => ({ ...prev, [doc.id]: "loading" }));
    try {
      await downloadDocument(doc, kbli);
      setDownloads((prev) => ({ ...prev, [doc.id]: "done" }));
    } catch {
      // A 401 clears the session in apiFetch and the auth guard redirects to /login.
      setDownloads((prev) => ({ ...prev, [doc.id]: "error" }));
    }
  }

  async function handleRetry(doc: GeneratedDocument) {
    setDocs((prev) => prev.map((d) => (d.id === doc.id ? { ...d, status: "pending" } : d)));
    try {
      await retryDocument(doc.id, kbli.code);
      if (MOCK) {
        setDocs((prev) => prev.map((d) => (d.id === doc.id ? { ...d, status: "ready" } : d)));
        return;
      }
      setPollRun((n) => n + 1);
    } catch {
      setDocs((prev) => prev.map((d) => (d.id === doc.id ? { ...d, status: "failed" } : d)));
    }
  }

  async function handleDownloadAll() {
    if (zipState === "loading") return;
    setZipState("loading");
    try {
      await downloadAllDocuments(kbli);
      setZipState("done");
    } catch {
      setZipState("error");
    }
  }

  const intro =
    genState === "error"
      ? "Kami belum bisa menampilkan dokumen Anda saat ini."
      : genState === "loading" || hasPending
      ? "Kami sedang menyiapkan dokumen Anda. Biasanya selesai dalam beberapa detik."
      : failedCount > 0
        ? "Dokumen ini sudah terisi dari profil usaha Anda."
        : "Dokumen ini sudah terisi dari profil usaha Anda. Unduh, cetak, lalu tanda tangani.";

  return (
    <Screen>
      <TopBar variant="brand" />
      <section className="space-y-sm">
        <p className="truncate text-label uppercase text-text-secondary">
          {MOCK && "CONTOH · "}
          {profile.businessName || "Usaha Anda"}
        </p>
        <h1 className="text-h1">Buat dokumen</h1>
        <p className="text-body-1 text-text-secondary" aria-live="polite">
          {intro}
        </p>
      </section>

      {genState === "error" && (
        <div role="alert" className="space-y-md rounded-lg border border-red-200 bg-red-50 p-lg text-red-900">
          <h2 className="flex items-center gap-sm text-subtitle-1">
            <Icon name="error" />
            Gagal memuat dokumen
          </h2>
          <p className="text-body-1">{genError}</p>
          {genDetail && (
            <details className="text-body-2">
              <summary className="cursor-pointer">Detail teknis</summary>
              <p className="mt-sm break-words font-mono">{genDetail}</p>
            </details>
          )}
          <Button
            type="button"
            className="w-full"
            onClick={() => {
              clearCache(docsKey);
              setGenState("loading");
              setAttempt((n) => n + 1);
            }}
          >
            Coba lagi
          </Button>
        </div>
      )}

      {genState === "done" && failedCount > 0 && (
        <div role="alert" className="space-y-sm rounded-lg border border-red-200 bg-red-50 p-lg text-red-900">
          <p className="flex items-center gap-sm text-subtitle-1">
            <Icon name="error" />
            {failedCount === 1 ? "Satu dokumen gagal dibuat" : `${failedCount} dokumen gagal dibuat`}
          </p>
          <p className="text-body-1">
            Pembuatan dokumen ini tidak berhasil. Tekan Coba lagi di barisnya. Dokumen lain tetap bisa diunduh.
          </p>
        </div>
      )}

      {genState === "done" && allReady && (
        <p className="flex items-center gap-md">
          <Chip tone="success" icon="check" className="normal-case">
            Selesai
          </Chip>
          <span className="text-body-1-semibold">{docs.length} dokumen siap diunduh</span>
        </p>
      )}

      {genState !== "error" && (
        <ul className="divide-y divide-border-subtle border-b border-border-subtle lg:grid lg:grid-cols-3 lg:gap-lg lg:divide-y-0 lg:border-b-0" aria-busy={genState === "loading"}>
          {docs.map((doc) => (
            <DocumentRow
              key={doc.id}
              title={doc.title}
              meta={`${doc.tag} · PDF${MOCK ? " · Contoh" : ""}`}
              state={genState === "loading" ? "dibuat" : rowState(doc)}
              downloadState={downloads[doc.id] ?? "idle"}
              onDownload={() => handleDownload(doc)}
              onRetry={() => handleRetry(doc)}
            />
          ))}
        </ul>
      )}

      {genState === "done" && allReady && (
        <>
          <div className="space-y-sm">
            <Button
              type="button"
              variant="outline"
              className="w-full rounded-lg border-2 lg:w-fit lg:px-2xl"
              onClick={handleDownloadAll}
              disabled={zipState === "loading"}
              aria-busy={zipState === "loading"}
            >
              {zipState === "loading" ? "Menyiapkan ZIP" : zipState === "done" ? "Unduh semua lagi (.ZIP)" : "Unduh semua (.ZIP)"}
              <Icon name={zipState === "loading" ? "progress_activity" : "folder_zip"} className={zipState === "loading" ? "animate-spin text-[20px]" : "text-[20px]"} />
            </Button>
            {zipState === "error" && (
              <p role="alert" className="text-body-2 text-text-danger">
                Gagal menyiapkan ZIP. Coba lagi sebentar lagi.
              </p>
            )}
          </div>

          <section className="space-y-md rounded-lg bg-bg-sunken p-xl lg:p-2xl">
            <h2 className="text-h3">Langkah berikutnya</h2>
            {NEXT_STEPS}
          </section>
        </>
      )}

      <DisclaimerBanner />
    </Screen>
  );
}
