"use client";

import { useEffect } from "react";
import Link from "next/link";
import { useRouter } from "next/navigation";

import { useBusinessProfile } from "@/components/business-profile-provider";
import { ChecklistError, ChecklistLoading } from "@/components/checklist-status";
import { DisclaimerBanner } from "@/components/disclaimer-banner";
import { Screen } from "@/components/screen";
import { TopBar } from "@/components/top-bar";
import { buttonVariants } from "@/components/ui/button";
import { Chip } from "@/components/ui/chip";
import { Icon } from "@/components/ui/icon";
import { kbliLine } from "@/lib/business-profile";
import { TRACK_TAG, groupObligations } from "@/lib/checklist-groups";
import { progressPercent } from "@/lib/progress-percent";
import { useChecklist } from "@/lib/use-checklist";

const MOCK = !process.env.NEXT_PUBLIC_API_BASE_URL;

export default function Home() {
  const router = useRouter();
  const { profile, ready } = useBusinessProfile();
  const { status, obligations, errorMessage, done, retry } = useChecklist(
    profile?.kbli.code,
    profile?.description,
  );

  useEffect(() => {
    if (ready && !profile) router.replace("/onboarding");
  }, [ready, profile, router]);

  if (!profile) return <Screen><TopBar variant="brand" /></Screen>;

  const doneCount = obligations.filter((o) => done.has(o.obligation_id)).length;
  const percent = progressPercent(doneCount, obligations.length);
  const next = groupObligations(obligations, done).todo.slice(0, 3);

  return (
    <Screen>
      <TopBar variant="brand" />
      <section className="space-y-sm">
        <p className="truncate text-label uppercase text-text-secondary">
          {MOCK && "CONTOH · "}
          {profile.businessName || "Usaha Anda"}
        </p>
        <h1 className="text-h1">Yang perlu Anda urus</h1>
        <p className="text-body-2 text-text-secondary">{kbliLine(profile)}</p>
      </section>

      {status === "loading" && <ChecklistLoading />}
      {status === "error" && <ChecklistError message={errorMessage} onRetry={retry} />}

      {status === "done" && (
        <>
          <section className="space-y-md rounded-lg bg-bg-surface p-lg shadow-sheet">
            <p className="text-label uppercase text-text-secondary">Kemajuan</p>
            <p className="text-subtitle-1">
              {doneCount} dari {obligations.length} kewajiban selesai
            </p>
            <div
              role="progressbar"
              aria-label="Kemajuan kewajiban"
              aria-valuemin={0}
              aria-valuemax={100}
              aria-valuenow={percent}
              className="h-2 overflow-hidden rounded-pill bg-bg-sunken"
            >
              <div className="h-full rounded-pill bg-bg-brand" style={{ width: `${percent}%` }} />
            </div>
            <Link href="/dashboard" className={buttonVariants({ className: "w-full" })}>
              Lihat checklist
            </Link>
          </section>

          <div className="grid grid-cols-2 gap-md">
            <Link
              href="/tanya"
              className="flex min-h-24 flex-col justify-between gap-sm rounded-lg border border-border-subtle bg-bg-surface p-lg"
            >
              <Icon name="forum" className="text-text-brand" />
              <span className="text-body-2-semibold">Tanya soal aturan</span>
            </Link>
            <Link
              href="/documents"
              className="flex min-h-24 flex-col justify-between gap-sm rounded-lg border border-border-subtle bg-bg-surface p-lg"
            >
              <Icon name="description" className="text-text-brand" />
              <span className="text-body-2-semibold">Dokumen siap dibuat</span>
            </Link>
          </div>

          {next.length > 0 && (
            <section className="space-y-md">
              <h2 className="text-h3">Berikutnya</h2>
              <ul className="space-y-md">
                {next.map((o) => (
                  <li
                    key={o.obligation_id}
                    className="space-y-sm rounded-lg border border-border-subtle bg-bg-surface p-lg"
                  >
                    <Chip tone="neutral">{TRACK_TAG[o.track]}</Chip>
                    <p className="text-body-1-semibold">{o.title}</p>
                    <p className="line-clamp-1 text-body-2 text-text-secondary">{o.requirement_text}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}
        </>
      )}
      <DisclaimerBanner />
    </Screen>
  );
}
