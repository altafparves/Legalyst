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
            <Link href="/dashboard" className={buttonVariants({ className: "w-full" })}>
              Lihat checklist
            </Link>
          </section>

          {next.length > 0 && (
            <section className="space-y-sm">
              <h2 className="text-h3">Berikutnya</h2>
              <ul className="divide-y divide-border-subtle">
                {next.map((o) => (
                  <li key={o.obligation_id} className="space-y-sm py-md">
                    <Chip tone="neutral">{TRACK_TAG[o.track]}</Chip>
                    <p className="text-body-1-semibold">{o.title}</p>
                    <p className="text-body-2 text-text-secondary">Dasar hukum: {o.source_article}</p>
                  </li>
                ))}
              </ul>
            </section>
          )}

          <Link href="/tanya" className="flex min-h-14 items-center gap-md rounded-lg bg-bg-sunken p-lg">
            <Icon name="forum" className="text-text-brand" />
            <span className="flex-1 text-body-1-semibold">Tanya soal aturan</span>
            <Icon name="chevron_right" />
          </Link>

          <Link href="/documents" className="flex min-h-14 items-center gap-md rounded-lg bg-bg-sunken p-lg">
            <Icon name="description" className="text-text-brand" />
            <span className="flex-1 text-body-1-semibold">Dokumen siap dibuat</span>
            <Icon name="chevron_right" />
          </Link>
        </>
      )}
      <DisclaimerBanner />
    </Screen>
  );
}
